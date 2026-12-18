const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const {fixture,secret}=require('./rincon-fixture.cjs');

const root = path.resolve(__dirname, '..');
let server, browser, base;
const writer='W'.repeat(43);
const types = { '.html': 'text/html; charset=utf-8', '.css':'text/css', '.js':'text/javascript', '.mjs':'text/javascript', '.png':'image/png', '.webmanifest':'application/manifest+json' };
before(async () => {
  const {createHandler}=await import('../netlify/lib/rincon-sync.mjs');
  const {createEllaHandler}=await import('../netlify/lib/ella-space.mjs');
  const mock=fixture();
  const handleSync=createHandler({getStore:mock.getStore,resolveAccess:()=>({secret,storeName:'fixture'})});
  const handleElla=createEllaHandler({getStore:mock.getStore,resolveAccess:()=>({secret,writer,storeName:'ella-fixture'})});
  server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    // The shared API runs against an isolated in-memory conditional store.
    if(url.pathname==='/api/rincon'||url.pathname==='/api/ella'){
      const chunks=[];for await(const c of req)chunks.push(c);
      const response=await (url.pathname==='/api/ella'?handleElla:handleSync)(new Request(base+req.url,{method:req.method,headers:req.headers,body:req.method==='POST'?Buffer.concat(chunks):undefined}));
      res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));return;
    }
    // Never access the real Netlify stores. Only synthetic GET responses.
    if (url.pathname.startsWith('/api/')) {
      if (req.method !== 'GET') { res.writeHead(405).end(); return; }
      const payload = url.pathname === '/api/capsula' ? { sealed:false, now:Date.now() } : { esposo:[], esposa:[] };
      res.writeHead(200, {'Content-Type':'application/json'}).end(JSON.stringify(payload)); return;
    }
    let file;
    try {
      file = path.resolve(root, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
      if (!file.startsWith(root + path.sep)) throw new Error('invalid path');
      const data = await fs.readFile(file);
      res.writeHead(200, {'Content-Type':types[path.extname(file)] || 'application/octet-stream'}).end(data);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined, args:['--no-sandbox']});
});
after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise(resolve => server.close(resolve));
});
async function open(width, timezoneId='America/Bogota', reducedMotion='reduce') {
  const context = await browser.newContext({ viewport:{width,height:800}, timezoneId, reducedMotion, isMobile:width<500, hasTouch:width<500, serviceWorkers:'block' });
  // Isolate the homepage tests from third-party fonts, scripts and media.
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== base || /\.(m4a|mp3|mp4|jpg|jpeg|png|webp|avif)$/i.test(url.pathname)) return route.abort();
    return route.continue();
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(base + '/', {waitUntil:'domcontentloaded'});
  return { context, page, errors };
}
for (const width of [320,375,390,430,1280]) {
  test('Portada y navegación a ' + width + ' px', async () => {
    const {context,page,errors} = await open(width);
    try {
      await page.getByRole('button',{name:'Abrir mi sorpresa'}).click();
      await page.locator('#content').waitFor({state:'visible'});
      assert.equal(await page.locator('#reasonsGrid .reason-card').count()>0,true);
      assert.equal(await page.locator('#timeline .event').count()>0,true);
      assert.equal(await page.locator('#museoOpenBtn').count(),1);
      assert.equal(await page.locator('a[href="juego.html"]').count(),1);
      assert.equal(await page.locator('a[href="cuatro-meses.html"]').count(),1);
      await page.locator('#cpWrite').waitFor({state:'visible'});
      await page.locator('#dsFolderBtn').click();
      assert.equal(await page.locator('#dsFolderBtn').getAttribute('aria-expanded'),'true');
      await page.locator('#dsFolderBtn').click();
      assert.equal(await page.locator('#dsFolderBtn').getAttribute('aria-expanded'),'false');
      await page.getByRole('button',{name:'Te amo',exact:true}).click();
      await page.locator('#secret').waitFor({state:'visible'});
      const size = await page.evaluate(() => ({scroll:document.documentElement.scrollWidth, viewport:document.documentElement.clientWidth}));
      assert.ok(size.scroll <= size.viewport+1, JSON.stringify(size));
      assert.deepEqual(errors,[]);
    } finally { await context.close(); }
  });
}
test('Solo Spotify: barra accesible, sin canciones locales y sin autoplay anónimo', async () => {
  const {context,page,errors} = await open(390);
  try {
    const toggle = page.locator('.music-header');
    await toggle.focus(); await page.keyboard.press('Enter');
    assert.equal(await toggle.getAttribute('aria-expanded'),'true');
    assert.equal(await page.locator('#audioPlayer').count(),0);
    assert.equal(await page.locator('#spotifyOptions').count(),0);
    assert.equal(await page.locator('#spotifyVolumeRow').isVisible(),false);
    assert.equal(await page.locator('#spotifyEmbed iframe').count(),0);
    await toggle.click();
    assert.equal(await toggle.getAttribute('aria-expanded'),'false');
    assert.deepEqual(errors,[]);
  } finally { await context.close(); }
});
test('Contador: misma fecha de referencia en Bogotá y Tokio', async () => {
  const totals = [];
  for (const tz of ['America/Bogota','Asia/Tokyo']) {
    const {context,page} = await open(390,tz);
    try {
      const total = await page.evaluate(() => ['days','hours','minutes','seconds'].map(id=>Number(document.getElementById(id).textContent)).reduce((a,b,i)=>a+b*[86400,3600,60,1][i],0));
      totals.push(total);
    } finally { await context.close(); }
  }
  assert.ok(Math.abs(totals[0]-totals[1])<30, 'El contador depende de la zona horaria');
});


for (const width of [320,390,1280]) {
  test('Menú de historia y accesos directos a '+width+' px', async () => {
    const {context,page,errors} = await open(width);
    try {
      const nav=page.locator('#loveNav'), toggle=page.locator('#loveNavToggle'), menu=page.locator('#loveNavMenu');
      assert.equal(await nav.isVisible(),false);
      await page.getByRole('button',{name:'Abrir mi sorpresa'}).click();
      await nav.waitFor({state:'visible'});
      // Open player, then navigate; navigation must collapse it without touching audio.
      await page.locator('.music-header').click();
      await nav.getByRole('link',{name:'Recuerdos'}).click();
      assert.equal(await page.locator('.music-header').getAttribute('aria-expanded'),'false');
      assert.equal(await page.evaluate(()=>document.activeElement.id),'recuerdos');
      const top=await nav.evaluate(el=>el.getBoundingClientRect().top);
      assert.ok(top>=-1 && top<5,'El menú debe permanecer arriba: '+top);
      await toggle.click();
      assert.equal(await menu.isVisible(),true);
      assert.equal(await toggle.getAttribute('aria-expanded'),'true');
      await page.keyboard.press('Escape');
      assert.equal(await menu.isVisible(),false);
      assert.equal(await page.evaluate(()=>document.activeElement.id),'loveNavToggle');
      await toggle.click();
      await menu.getByRole('link',{name:'Cápsula del tiempo'}).click();
      assert.equal(await menu.isVisible(),false);
      assert.equal(await page.evaluate(()=>document.activeElement.id),'capsula');
      assert.ok(page.url().endsWith('#capsula'));
      await page.locator('#cpWrite').waitFor({state:'visible'});
      assert.deepEqual(errors,[]);
    } finally { await context.close(); }
  });
}


test('Museo diferido: sin descarga inicial y reintento si falla el módulo', async () => {
  const {context,page,errors} = await open(390);
  try {
    assert.equal(await page.locator('script[src="js/museo.js"]').count(),0);
    assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource').some(e=>e.name.endsWith('/js/museo.js'))),false);
    await page.getByRole('button',{name:'Abrir mi sorpresa'}).click();
    let requests=0;
    await page.route('**/js/museo.js',route=>{ requests++; return requests===1?route.abort():route.continue(); });
    await page.locator('#museoOpenBtn').click();
    await page.getByText('No pudimos cargar el museo.',{exact:false}).waitFor({state:'visible'});
    assert.equal(await page.locator('#museoOpenBtn').isEnabled(),true);
    await page.locator('#museoOpenBtn').click();
    await page.locator('#museo.open').waitFor({state:'visible'});
    assert.equal(requests,2);
    await page.locator('#museoBack').click();
    await page.locator('#museo').waitFor({state:'hidden'});
    assert.deepEqual(errors,[]);
  } finally { await context.close(); }
});

test('Efectos decorativos: se pausan lejos de la pantalla y vuelven al entrar', async () => {
  const {context,page,errors} = await open(390,'America/Bogota','no-preference');
  try {
    await page.getByRole('button',{name:'Abrir mi sorpresa'}).click();
    await page.waitForFunction(()=>document.querySelector('#juegoCorazones').classList.contains('effects-paused'));
    assert.equal(await page.locator('#juegoCorazones .ge-bear').evaluate(e=>getComputedStyle(e).animationPlayState),'paused');
    await page.locator('#loveNavToggle').click();
    await page.locator('#loveNavMenu').getByRole('link',{name:'Minijuego'}).click();
    await page.waitForFunction(()=>!document.querySelector('#juegoCorazones').classList.contains('effects-paused'));
    assert.equal(await page.locator('#juegoCorazones .ge-bear').evaluate(e=>getComputedStyle(e).animationPlayState),'running');
    assert.deepEqual(errors,[]);
  } finally { await context.close(); }
});


async function go(page,name){
  if(name==='Nuestros planes'){
    await page.locator('#loveNav').getByRole('link',{name:'Nuestros planes',exact:true}).click();
    return;
  }
  await page.locator('#loveNavToggle').click();
  await page.locator('#loveNavMenu').getByRole('link',{name}).click();
}
test('Constelación y retiro de Ábreme cuando: consultar recuerdos sin la sección anterior',async()=>{
  const {context,page,errors}=await open(320);
  try {
    await page.getByRole('button',{name:'Abrir mi sorpresa'}).click();
    assert.equal(await page.locator('#cartasCuando').count(),0);
    assert.equal(await page.locator('a[href="#cartasCuando"]').count(),0);
    await go(page,'Constelación');
    assert.ok(await page.locator('#memorySky button').count()>0);
    await page.locator('#memorySky button').first().click();
    assert.match(await page.locator('#starDetail').textContent(),/Empezamos a hablar/);
    assert.equal(await page.locator('#memorySky button').first().getAttribute('aria-pressed'),'true');
    assert.deepEqual(errors,[]);
  } finally {await context.close();}
});
test('Nuestros planes: guardar, recargar, eliminar sin modificar vales anteriores',async()=>{
  const {context,page,errors}=await open(390);
  try {
    await page.getByRole('button',{name:'Abrir mi sorpresa'}).click();
    await go(page,'Nuestros planes');
    await page.getByRole('heading',{name:'Nuestros planes',exact:true}).waitFor();
    assert.match(await page.locator('#nextMonthCount').textContent(),/Falta|Es hoy/);
    await page.locator('#planTitle').fill('Plan ficticio de prueba');
    await page.locator('#planDate').fill('2027-02-10');
    await page.getByRole('button',{name:'Guardar plan'}).click();
    await page.getByText('Plan guardado en este dispositivo.').waitFor();
    assert.equal(await page.locator('#valesPareja, a[href="#valesPareja"]').count(),0);
    await page.evaluate(()=>localStorage.setItem('miNina.vouchers.v1',JSON.stringify(['abrazo'])));
    await page.goto(base+'/');
    await page.getByRole('button',{name:'Abrir mi sorpresa'}).click();
    await go(page,'Nuestros planes');
    assert.match(await page.locator('#planList').textContent(),/Plan ficticio de prueba/);
    await page.getByRole('button',{name:'Quitar plan Plan ficticio de prueba'}).click();
    assert.match(await page.locator('#planList').textContent(),/Todavía no hay planes/);
    assert.equal(await page.locator('#valesPareja, a[href="#valesPareja"]').count(),0);
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('miNina.vouchers.v1'))),['abrazo']);
    assert.deepEqual(errors,[]);
  } finally {await context.close();}
});
test('Diario local: comprimir foto ficticia, guardar y borrar',async()=>{
  const {context,page,errors}=await open(390);
  try {
    await page.getByRole('button',{name:'Abrir mi sorpresa'}).click();
    await go(page,'Diario');
    await page.locator('#diaryTitle').fill('Recuerdo ficticio');
    await page.locator('#diaryText').fill('Solo una prueba automatizada.');
    await page.locator('#diaryPhoto').setInputFiles(path.join(root,'icons/heart-512.png'));
    await page.locator('#diarySave').click();
    await page.getByText('Recuerdo guardado en este dispositivo.').waitFor();
    assert.match(await page.locator('#diaryList img').getAttribute('src'),/^data:image\/jpeg;base64,/);
    await page.goto(base+'/');
    await page.getByRole('button',{name:'Abrir mi sorpresa'}).click();
    await go(page,'Diario');
    assert.match(await page.locator('#diaryList').textContent(),/Recuerdo ficticio/);
    page.once('dialog',d=>d.accept());
    await page.getByRole('button',{name:'Borrar recuerdo'}).click();
    assert.equal(await page.locator('#diaryList article').count(),0);
    assert.deepEqual(errors,[]);
  } finally {await context.close();}
});
test('PWA: manifiesto, worker y aviso sin conexión sin almacenar contenido',async()=>{
  const context=await browser.newContext({serviceWorkers:'allow'});
  try {
    const page=await context.newPage();
    // Avoid external media while allowing the same-origin service worker.
    await page.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
    await page.goto(base+'/',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    const manifest=await page.evaluate(async()=>await (await fetch('manifest.webmanifest')).json());
    assert.equal(manifest.name,'Para mi niña');
    await context.setOffline(true);
    await page.goto(base+'/?offline=1');
    await page.getByRole('heading',{name:'♡ Sin conexión'}).waitFor();
    assert.deepEqual(await page.evaluate(()=>caches.keys()),[]);
    await context.setOffline(false);
  } finally {await context.close();}
});

test('Rincón privado: dos celulares, datos locales separados y foto, cerrar sesión',async()=>{
  const a=await open(390),b=await open(375);
  try{
    for(const {page} of [a,b]){await page.getByRole('button',{name:'Abrir mi sorpresa'}).click();await go(page,'Nuestros planes');}
    await a.page.locator('#planTitle').fill('Solo local');
    await a.page.getByRole('button',{name:'Guardar plan'}).click();
    await a.page.getByText('Plan guardado en este dispositivo.').waitFor();
    await a.page.locator('#syncCode').fill('X'.repeat(43));
    await a.page.locator('#syncConnect').click();
    await a.page.getByText('La clave no es válida.').waitFor();
    for(const {page} of [a,b]){
      await page.locator('#syncCode').fill(secret);
      await page.locator('#syncConnect').click();
      await page.getByText('Rincón compartido conectado.').waitFor();
      assert.equal(await page.locator('#syncCode').inputValue(),'');
    }
    assert.doesNotMatch(await a.page.locator('#planList').textContent(),/Solo local/);
    await a.page.locator('#planTitle').fill('Cita compartida de prueba');
    await a.page.getByRole('button',{name:'Guardar plan'}).click();
    await a.page.getByText('Plan compartido guardado.').waitFor();
    await b.page.locator('#syncRefresh').click();
    await b.page.getByText('Cita compartida de prueba').waitFor();
    for(const {page} of [a,b])assert.equal(await page.locator('#valesPareja, a[href="#valesPareja"]').count(),0);
    await go(a.page,'Diario');
    await a.page.locator('#diaryTitle').fill('Foto de prueba compartida');
    await a.page.locator('#diaryText').fill('Solo datos ficticios.');
    await a.page.locator('#diaryPhoto').setInputFiles(path.join(root,'icons/heart-512.png'));
    await a.page.locator('#diarySave').click();
    await a.page.getByText('Recuerdo compartido guardado.').waitFor();
    await go(b.page,'Nuestros planes');await b.page.locator('#syncRefresh').click();await go(b.page,'Diario');
    await b.page.getByText('Foto de prueba compartida').waitFor();
    assert.match(await b.page.locator('#diaryList img').getAttribute('src'),/^data:image\/jpeg;base64,/);
    b.page.once('dialog',d=>d.accept());await b.page.getByRole('button',{name:'Borrar recuerdo'}).click();
    await b.page.getByText('Recuerdo eliminado para ambos.').waitFor();
    await go(a.page,'Nuestros planes');await a.page.locator('#syncRefresh').click();await a.page.getByText('Rincón actualizado.').waitFor();
    await a.page.locator('#diaryList article').waitFor({state:'detached'});
    assert.equal(await a.page.locator('#diaryList article').count(),0);
    await a.page.locator('#syncLogout').click();await a.page.getByText('Sesión privada cerrada.',{exact:false}).waitFor();
    assert.match(await a.page.locator('#planList').textContent(),/Solo local/);
    assert.doesNotMatch(await a.page.locator('#planList').textContent(),/Cita compartida/);
    assert.equal(await a.page.evaluate(()=>Object.values(localStorage).some(v=>v.includes('Cita compartida'))),false);
    assert.deepEqual(a.errors,[]);assert.deepEqual(b.errors,[]);
  }finally{await a.context.close();await b.context.close();}
});

test('Límites: compartir locales con permiso y sincronizar alta, edición y borrado en dos celulares',async()=>{
  const a=await open(390),b=await open(375);
  const col=(page,side)=>page.locator('#limites .lm-col[data-side="'+side+'"]');
  try{
    for(const {page} of [a,b]){await page.getByRole('button',{name:'Abrir mi sorpresa'}).click();await go(page,'Acuerdos');}
    await col(a.page,'esposo').locator('.lm-write textarea').fill('Acuerdo local ficticio');
    await col(a.page,'esposo').getByRole('button',{name:'Agregar'}).click();
    await a.page.getByText('Límite guardado solo en este dispositivo.').waitFor();
    for(const {page} of [a,b]){
      await go(page,'Nuestros planes');await page.locator('#syncCode').fill(secret);
      await page.locator('#syncConnect').click();await page.getByText('Rincón compartido conectado.').waitFor();
      await go(page,'Acuerdos');
    }
    assert.doesNotMatch(await col(b.page,'esposo').textContent(),/Acuerdo local ficticio/);
    a.page.once('dialog',d=>d.accept());await a.page.locator('#lmImport').click();
    await a.page.getByText('Límites locales compartidos para ambos.').waitFor();
    await b.page.locator('#lmRefresh').click();
    await b.page.getByText('Acuerdo local ficticio').waitFor();
    await col(b.page,'esposa').locator('.lm-write textarea').fill('Acuerdo ficticio B');
    await col(b.page,'esposa').getByRole('button',{name:'Agregar'}).click();
    await b.page.getByText('Límite guardado para ambos.').waitFor();
    await a.page.locator('#lmRefresh').click();await a.page.getByText('Acuerdo ficticio B').waitFor();
    const row=col(a.page,'esposa').locator('.lm-item').filter({hasText:'Acuerdo ficticio B'});
    await row.getByRole('button',{name:'Editar'}).click();
    await col(a.page,'esposa').getByRole('textbox',{name:'Editar límite'}).fill('Acuerdo B editado');
    await col(a.page,'esposa').getByRole('button',{name:'Guardar'}).click();
    await a.page.getByText('Límite actualizado para ambos.').waitFor();
    await b.page.locator('#lmRefresh').click();await b.page.getByText('Acuerdo B editado').waitFor();
    const edited=col(b.page,'esposa').locator('.lm-item').filter({hasText:'Acuerdo B editado'});
    await edited.getByRole('button',{name:'Borrar'}).click();
    await edited.getByRole('button',{name:'¿Seguro?'}).click();
    await b.page.getByText('Límite eliminado para ambos.').waitFor();
    await a.page.locator('#lmRefresh').click();
    await a.page.getByText('Rincón actualizado.').last().waitFor();
    await col(a.page,'esposa').getByText('Acuerdo B editado',{exact:true}).waitFor({state:'detached'});
    assert.doesNotMatch(await col(a.page,'esposa').textContent(),/Acuerdo B editado/);
    await go(a.page,'Nuestros planes');await a.page.locator('#syncLogout').click();await go(a.page,'Acuerdos');
    await a.page.getByText('Acuerdo local ficticio').waitFor();
    assert.equal(await a.page.evaluate(()=>localStorage.getItem('limitesLocal').includes('Acuerdo ficticio B')),false);
    assert.deepEqual(a.errors,[]);assert.deepEqual(b.errors,[]);
  }finally{await a.context.close();await b.context.close();}
});

test('Su rincón: solo ella escribe; el lector ve textos, fotos, dibujos y audios',async()=>{
 const a=await open(390),b=await open(375);
 try{
  for(const {page} of [a,b]){
   await page.getByRole('button',{name:'Abrir mi sorpresa'}).click();await go(page,'Nuestros planes');
   await page.locator('#syncCode').fill(secret);await page.locator('#syncConnect').click();
   await page.getByText('Rincón compartido conectado.').waitFor();await go(page,'Su rincón');
   await page.locator('#ellaStatus').filter({hasText:'Rincón actualizado.'}).waitFor();
   assert.equal(await page.locator('#ellaForm').isVisible(),false);
  }
  await a.page.locator('#ellaKey').fill(secret);await a.page.getByRole('button',{name:'Entrar como autora'}).click();
  await a.page.getByText('La clave de edición no es válida.').waitFor();
  await a.page.locator('#ellaKey').fill(writer);await a.page.getByRole('button',{name:'Entrar como autora'}).click();
  await a.page.getByText('Acceso de autora activado.').waitFor();
  async function publish(kind,title){
   await a.page.locator('#ellaType').selectOption(kind);await a.page.locator('#ellaTitle').fill(title);await a.page.locator('#ellaText').fill('Contenido ficticio');
   if(kind==='photo')await a.page.locator('#ellaPhoto').setInputFiles(path.join(root,'icons/heart-512.png'));
   if(kind==='drawing'){
    const c=a.page.locator('#ellaCanvas');await c.scrollIntoViewIfNeeded();const box=await c.boundingBox();
    await a.page.mouse.move(box.x+20,box.y+20);await a.page.mouse.down();await a.page.mouse.move(box.x+80,box.y+65);await a.page.mouse.up();
   }
   if(kind==='audio')await a.page.locator('#ellaAudio').setInputFiles({name:'prueba.mp3',mimeType:'audio/mpeg',buffer:Buffer.from('ID3fixture')});
   await a.page.locator('#ellaSave').click();await a.page.locator('#ellaEntries').getByText(title,{exact:true}).waitFor();
  }
  await publish('text','Carta ficticia de ella');await publish('photo','Foto ficticia de ella');await publish('drawing','Dibujo ficticio de ella');await publish('audio','Audio ficticio de ella');
  await b.page.locator('#ellaRefresh').click();await b.page.getByText('Carta ficticia de ella').waitFor();
  assert.equal(await b.page.locator('#ellaEntries').getByRole('button',{name:'Editar'}).count(),0);
  await b.page.getByRole('button',{name:'Ver dibujo'}).click();await b.page.locator('#ellaEntries img[alt="Dibujo ficticio de ella"]').waitFor();
  await b.page.getByRole('button',{name:'Escuchar audio'}).click();await b.page.locator('#ellaEntries audio').waitFor();
  const card=a.page.locator('#ellaEntries article').filter({hasText:'Carta ficticia de ella'});
  await card.getByRole('button',{name:'Editar'}).click();await a.page.locator('#ellaTitle').fill('Carta editada');await a.page.locator('#ellaSave').click();
  await a.page.getByText('Carta editada').waitFor();
  await b.page.locator('#ellaRefresh').click();await b.page.getByText('Carta editada').waitFor();
  await a.page.locator('#ellaLock').click();assert.equal(await a.page.locator('#ellaForm').isVisible(),false);
  assert.deepEqual(a.errors,[]);assert.deepEqual(b.errors,[]);
 }finally{await a.context.close();await b.context.close();}
});


test('Menú superior en portada y Spotify compartido con reproductor simulado', async () => {
  const {context,page,errors} = await open(390);
  try {
    const menu = page.locator('#accountMenu');
    await page.getByRole('button',{name:'Menú de perfil'}).click();
    assert.equal(await menu.isVisible(),true);
    assert.equal(await menu.getByRole('link',{name:'Editar perfil'}).getAttribute('href'),'nosotros.html#editar');
    await page.keyboard.press('Escape');
    assert.equal(await menu.isVisible(),false);
    const fakeId='A'.repeat(22);
    let user='Duque0508', playlistId=null, writes=0;
    await context.route('**/api/couple?action=spotify', async route=>{
      if (route.request().method()==='POST') {
        writes++;
        assert.equal(user,'Duque0508'); playlistId=route.request().postDataJSON().playlistId;
      }
      await route.fulfill({json:{user,playlistId,...(user==='AmorMio'?{spotifyAuth:{available:true,linked:false}}:{})}});
    });
    await context.route('https://open.spotify.com/embed/iframe-api/v1', route=>route.fulfill({contentType:'application/javascript',body:
      'window.onSpotifyIframeApiReady({createController(node,opts,cb){const listeners={};const frame=document.createElement("iframe");frame.srcdoc="<p>Playlist ficticia</p>";frame.title="Spotify simulado";node.replaceWith(frame);const c={addListener(k,v){listeners[k]=v},play(){window.fakePlays=(window.fakePlays||0)+1;listeners.playback_started?.();listeners.playback_update?.({data:{isPaused:false,position:30000,duration:120000}})},pause(){listeners.playback_update?.({data:{isPaused:true,position:30000,duration:120000}})},destroy(){window.fakeDestroyed=true;frame.remove()}};cb(c);setTimeout(()=>listeners.ready?.(),0)}});'}));
    await page.reload();
    await page.locator('.music-header').click();
    await page.locator('#spotifyUrl').fill('https://example.com/playlist/'+fakeId);
    await page.getByRole('button',{name:'Guardar playlist'}).click();
    await page.getByText('Pega un enlace válido de una playlist de Spotify.').waitFor();
    assert.equal(writes,0);
    await page.locator('#spotifyUrl').fill('https://open.spotify.com/playlist/'+fakeId+'?si=synthetic');
    await page.getByRole('button',{name:'Guardar playlist'}).click();
    await page.waitForFunction(()=>!document.getElementById('spotifyPlay').disabled);
    assert.equal(playlistId,fakeId);
    assert.equal(await page.locator('#spotifySettings').evaluate(e=>e.open),false);
    for (const width of [390,320]) {
      await page.setViewportSize({width,height:800});
      const measures=await page.locator('#spotifyMusic').evaluate(e=>{
        const frame=e.querySelector('iframe').getBoundingClientRect(), panel=e.getBoundingClientRect();
        return {display:getComputedStyle(e).display,height:panel.height,width:panel.width,frameWidth:frame.width,frameHeight:frame.height};
      });
      assert.equal(measures.display,'block');
      assert.ok(measures.height<405,JSON.stringify(measures));
      assert.ok(measures.frameWidth>=measures.width-2 && measures.frameHeight===152,JSON.stringify(measures));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
    await page.setViewportSize({width:390,height:800});
    await page.locator('.music-header').click();
    await page.getByRole('button',{name:'Abrir mi sorpresa'}).click();
    await page.waitForFunction(()=>window.fakePlays===1);
    await page.getByRole('button',{name:'Pausar',exact:true}).waitFor();
    assert.equal(await page.locator('#spotifyProgress').evaluate(e=>e.style.getPropertyValue('--spotify-progress')),'25%');
    await page.locator('#spotifyPlay').click();
    await page.getByRole('button',{name:'Reproducir',exact:true}).waitFor();
    await page.locator('#loveNav').getByRole('link',{name:'Recuerdos'}).click();
    assert.equal(await page.evaluate(()=>window.fakeDestroyed),undefined);
    assert.equal(await page.locator('#localMode').count(),0);
    user='AmorMio';
    await page.reload();
    await page.locator('.music-header').click();
    await page.locator('#spotifyLink').waitFor();
    assert.equal(await page.locator('#spotifyForm').isVisible(),false);
    assert.equal(await page.locator('#spotifySettings').isVisible(),false);
    assert.equal(await page.locator('#spotifyLink').getAttribute('href'),'https://open.spotify.com/playlist/'+fakeId);
    await page.locator('#spotifyConnection summary').click();
    await page.getByText('La playlist ya está disponible para ti. Conectar tu propia cuenta Premium es opcional.').waitFor();
    assert.equal(await page.locator('#spotifyVolume').isVisible(),false);
    assert.deepEqual(errors,[]);
  } finally { await context.close(); }
});

test('Spotify SDK enlazado: volumen real, inicial 30%, pausa y sin audio local',async()=>{
 const {context,page,errors}=await open(390);
 try{
  const id='A'.repeat(22);
  await context.route('**/api/couple?action=spotify',r=>r.fulfill({json:{user:'Duque0508',playlistId:id,spotifyAuth:{available:true,linked:true,persistent:true}}}));
  await context.route('**/api/couple?action=spotify.auth.token',r=>r.fulfill({json:{accessToken:'synthetic-token'}}));
  await context.route('https://api.spotify.com/v1/me/player/play?**',r=>r.fulfill({status:204,body:''}));
  await context.route('https://sdk.scdn.co/spotify-player.js',r=>r.fulfill({contentType:'application/javascript',body:
    'window.Spotify={Player:class {constructor(o){this.o=o;this.v=o.volume;this.events={};window.testSpotifyVolume=this.v}addListener(k,f){this.events[k]=f}connect(){setTimeout(()=>this.events.ready({device_id:"fake-device"}),0);return Promise.resolve(true)}disconnect(){}activateElement(){return Promise.resolve()}setVolume(v){this.v=v;window.testSpotifyVolume=v;return Promise.resolve()}getVolume(){return Promise.resolve(this.v)}pause(){this.events.player_state_changed({paused:true,position:1000,duration:10000});return Promise.resolve()}resume(){return Promise.resolve()}previousTrack(){return Promise.resolve()}nextTrack(){return Promise.resolve()}}};window.onSpotifyWebPlaybackSDKReady();'}));
  await page.reload();await page.locator('.music-header').click();
  await page.locator('#spotifyVolume').waitFor({state:'visible'});
  await page.waitForFunction(()=>!document.getElementById('spotifyVolume').disabled);
  assert.equal(await page.evaluate(()=>window.testSpotifyVolume),.3);
  await page.locator('#spotifyConnection summary').click();
  await page.getByText('Tu cuenta está vinculada y se recordará aunque cierres sesión.').waitFor();
  await page.locator('#spotifyConnection summary').click();
  await page.locator('#spotifyVolume').fill('22');
  await page.waitForFunction(()=>window.testSpotifyVolume===.22);
  assert.equal(await page.locator('#spotifyVolumeValue').textContent(),'22%');
  assert.equal(await page.locator('#spotifyEmbed iframe').count(),0);
  assert.equal(await page.locator('#audioPlayer').count(),0);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('Rediseño: fechas antes de los formularios y navegación sin tapar el perfil', async () => {
  for (const width of [320,390,1280]) {
    const {context,page,errors}=await open(width);
    try {
      await page.getByRole('button',{name:'Abrir mi sorpresa'}).click();
      await page.locator('#calendarioPareja').scrollIntoViewIfNeeded();
      const layout=await page.evaluate(()=>{
        const rect=s=>document.querySelector(s).getBoundingClientRect();
        const dates=rect('#calendarioPareja .rincon-dates'), sync=rect('#syncPanel'), plan=rect('#planForm');
        const nav=rect('#loveNavToggle'), profile=rect('#accountToggle'), player=rect('#musicPlayer');
        return {datesBottom:dates.bottom,syncTop:sync.top,syncRight:sync.right,planLeft:plan.left,planTop:plan.top,navRight:nav.right,profileLeft:profile.left,playerLeft:player.left,playerRight:player.right,viewport:innerWidth};
      });
      assert.ok(layout.datesBottom<=layout.syncTop+1,JSON.stringify(layout));
      if(width>=1280)assert.ok(layout.syncRight<layout.planLeft,JSON.stringify(layout));
      else assert.ok(layout.planTop>layout.syncTop,JSON.stringify(layout));
      assert.ok(layout.navRight<=layout.profileLeft+1,JSON.stringify(layout));
      assert.ok(layout.playerLeft>=0&&layout.playerRight<=layout.viewport+1,JSON.stringify(layout));
      assert.deepEqual(errors,[]);
    } finally {await context.close()}
  }
});


test('Tarjetas de razones adaptables y acceso directo a cuatro meses guardado', async () => {
  const {context,page,errors} = await open(390);
  try {
    await page.getByRole('button',{name:'Abrir mi sorpresa'}).click();
    const cards=page.locator('#reasonsGrid .reason-card');
    assert.ok(await cards.count()>0);
    assert.equal(await cards.count(),await cards.locator('.emoji').count());
    assert.ok((await cards.first().innerText()).includes('Tus ojos'));
    assert.equal(await page.locator('#reasonsGrid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),2);
    assert.equal(await page.locator('#cuatroMeses').isVisible(),false);
    await page.locator('#loveNavToggle').click();
    await page.locator('#loveNav a[href="#cuatroMeses"]').click();
    assert.equal(await page.locator('#dsFolderBtn').getAttribute('aria-expanded'),'true');
    assert.equal(await page.locator('#cuatroMeses').isVisible(),true);
    assert.equal(await page.locator('#cuatroMeses a').getAttribute('href'),'cuatro-meses.html');
    assert.deepEqual(errors,[]);
  } finally { await context.close(); }
});
