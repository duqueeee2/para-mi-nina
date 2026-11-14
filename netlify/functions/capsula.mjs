// =====================================================
// ⏳ Cápsula del tiempo — servidor (Netlify Function + Netlify Blobs)
//  · Solo se puede sellar UNA vez en todo el sitio (queda bloqueada para siempre).
//  · El contenido NO sale del servidor hasta que llega la fecha (usa la hora del servidor).
// =====================================================
import { getStore } from '@netlify/blobs';

const MIN_MS   = Number(process.env.CAPSULA_MIN_SEGUNDOS || 120) * 1000;   // mínimo antes de poder abrirla
const MAX_FILE = 5 * 1024 * 1024;                                          // 5 MB por foto/audio
const MAX_FILES = 12, MAX_TEXT = 6000, MAX_TITLE = 80;

const json = (o, status = 200) => new Response(JSON.stringify(o), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
});

export default async (req) => {
  try {
    return await handle(req);
  } catch (e) {
    console.error('capsula error:', e);
    return json({ error: 'server', detail: String((e && e.message) || e).slice(0, 300) }, 500);
  }
};

async function handle(req) {
  const store = getStore({ name: 'capsula', consistency: 'strong' });
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, '');
  const now = Date.now();
  const rec = await store.get('capsule', { type: 'json' });

  // --- Ver el estado ---
  if (req.method === 'GET' && path === '/api/capsula') {
    if (!rec) return json({ sealed: false, now });
    const opened = now >= rec.openAt;
    const out = { sealed: true, now, openAt: rec.openAt, createdAt: rec.createdAt, inside: rec.inside, opened };
    if (opened) Object.assign(out, { title: rec.title, text: rec.text, files: rec.files });   // solo si ya llegó la fecha
    return json(out);
  }

  // --- Subir una foto o audio (antes de sellar) ---
  if (req.method === 'POST' && path === '/api/capsula/file') {
    if (rec) return json({ error: 'sealed' }, 409);
    const kind = url.searchParams.get('kind');
    if (!['image', 'audio'].includes(kind)) return json({ error: 'kind' }, 400);
    const buf = await req.arrayBuffer();
    if (!buf.byteLength) return json({ error: 'empty' }, 400);
    if (buf.byteLength > MAX_FILE) return json({ error: 'too_big' }, 413);
    const id = crypto.randomUUID();
    await store.set('file:' + id, buf, { metadata: {
      kind, name: (url.searchParams.get('name') || '').slice(0, 120),
      type: (req.headers.get('content-type') || 'application/octet-stream').slice(0, 100)
    } });
    return json({ id });
  }

  // --- Sellar la cápsula (una sola vez) ---
  if (req.method === 'POST' && path === '/api/capsula') {
    if (rec) return json({ error: 'sealed' }, 409);
    let b; try { b = await req.json(); } catch (e) { return json({ error: 'json' }, 400); }
    const text = String(b.text || '').trim().slice(0, MAX_TEXT), title = String(b.title || '').trim().slice(0, MAX_TITLE);
    const openAt = Number(b.openAt), ids = Array.isArray(b.files) ? b.files.slice(0, MAX_FILES) : [];
    if (!Number.isFinite(openAt) || openAt < now + MIN_MS - 10000) return json({ error: 'date' }, 400);
    const files = [];
    for (const id of ids) {
      if (typeof id !== 'string' || !/^[\w-]{20,}$/.test(id)) return json({ error: 'file' }, 400);
      const m = await store.getMetadata('file:' + id);
      if (!m) return json({ error: 'file' }, 400);
      files.push({ id, kind: m.metadata.kind, name: m.metadata.name, type: m.metadata.type });
    }
    if (!text && !files.length) return json({ error: 'empty' }, 400);
    const data = { v: 1, title, text, openAt, createdAt: now, files,
      inside: { carta: !!text, fotos: files.filter(f => f.kind === 'image').length, audios: files.filter(f => f.kind === 'audio').length } };
    const res = await store.set('capsule', JSON.stringify(data), { onlyIfNew: true });
    if (res && res.modified === false) return json({ error: 'sealed' }, 409);
    return json({ ok: true, now, openAt, createdAt: now, inside: data.inside });
  }

  // --- Descargar una foto/audio (solo después de la fecha) ---
  const m = path.match(/^\/api\/capsula\/file\/([\w-]+)$/);
  if (req.method === 'GET' && m) {
    if (!rec || now < rec.openAt || !rec.files.some(f => f.id === m[1])) return json({ error: 'locked' }, 403);
    const f = await store.getWithMetadata('file:' + m[1], { type: 'arrayBuffer' });
    if (!f) return json({ error: 'not_found' }, 404);
    return new Response(f.data, { headers: { 'content-type': f.metadata.type || 'application/octet-stream', 'cache-control': 'private, max-age=3600' } });
  }

  // --- Reinicio de emergencia/pruebas: solo con tu clave secreta (variable CAPSULA_CLAVE_ADMIN en Netlify) ---
  if (req.method === 'DELETE' && path === '/api/capsula') {
    const key = process.env.CAPSULA_CLAVE_ADMIN;
    if (!key || url.searchParams.get('clave') !== key) return json({ error: 'forbidden' }, 403);
    const { blobs } = await store.list();
    for (const x of blobs) await store.delete(x.key);
    return json({ ok: true, reiniciada: true });
  }

  return json({ error: 'not_found' }, 404);
}

export const config = { path: ['/api/capsula', '/api/capsula/*'] };
