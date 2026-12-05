// =====================================================
// 🤍 Actualización de límites — servidor (Netlify Function + Netlify Blobs)
// Guarda dos listas: "esposo" y "esposa". Los dos las ven igual y las pueden
// actualizar desde la página (agregar, editar o borrar).
// =====================================================
import { getStore } from '@netlify/blobs';

const SIDES = ['esposo', 'esposa'];
const MAX_ITEMS = 60, MAX_TEXT = 400;

const json = (o, status = 200) => new Response(JSON.stringify(o), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
});

export default async (req) => {
  try {
    return await handle(req);
  } catch (e) {
    console.error('limites error:', e);
    return json({ error: 'server', detail: String((e && e.message) || e).slice(0, 300) }, 500);
  }
};

async function handle(req) {
  const store = getStore({ name: 'limites', consistency: 'strong' });
  const url = new URL(req.url);
  const data = (await store.get('data', { type: 'json' })) || { esposo: [], esposa: [] };
  for (const s of SIDES) if (!Array.isArray(data[s])) data[s] = [];
  const save = () => store.set('data', JSON.stringify(data));
  const clean = (t) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);

  if (req.method === 'GET') return json(data);

  if (req.method === 'POST') {                       // agregar
    let b; try { b = await req.json(); } catch (e) { return json({ error: 'json' }, 400); }
    const text = clean(b.text);
    if (!SIDES.includes(b.side) || !text) return json({ error: 'datos' }, 400);
    if (data[b.side].length >= MAX_ITEMS) return json({ error: 'lleno' }, 409);
    data[b.side].push({ id: crypto.randomUUID(), text, ts: Date.now() });
    await save();
    return json(data);
  }

  if (req.method === 'PATCH') {                      // editar
    let b; try { b = await req.json(); } catch (e) { return json({ error: 'json' }, 400); }
    const text = clean(b.text);
    const item = SIDES.includes(b.side) && data[b.side].find(x => x.id === b.id);
    if (!item || !text) return json({ error: 'datos' }, 400);
    item.text = text; item.edited = Date.now();
    await save();
    return json(data);
  }

  if (req.method === 'DELETE') {                     // borrar
    const side = url.searchParams.get('side'), id = url.searchParams.get('id');
    if (!SIDES.includes(side)) return json({ error: 'datos' }, 400);
    data[side] = data[side].filter(x => x.id !== id);
    await save();
    return json(data);
  }

  return json({ error: 'not_found' }, 404);
}

export const config = { path: '/api/limites' };
