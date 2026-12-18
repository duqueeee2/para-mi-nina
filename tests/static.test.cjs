const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, readdirSync, existsSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { spawnSync } = require('node:child_process');
const vm = require('node:vm');
const root = resolve(__dirname,'..');
const read = p => readFileSync(join(root,p),'utf8');

test('Sintaxis de scripts y funciones de Netlify', () => {
  const files = ['data.js','limites.mjs','love-sw.js','netlify/lib/rincon-sync.mjs','netlify/lib/ella-space.mjs','netlify/lib/couple-session.mjs','netlify/lib/couple-api.mjs','netlify/lib/spotify-auth.mjs', ...readdirSync(join(root,'js')).map(x=>'js/'+x), ...readdirSync(join(root,'netlify/functions')).map(x=>'netlify/functions/'+x)];
  for (const file of files.filter(f=>/\.[cm]?js$/.test(f))) {
    const check = spawnSync(process.execPath,['--check',join(root,file)], {encoding:'utf8'});
    assert.equal(check.status,0,file+' '+check.stderr);
  }
});
test('Scripts en línea y referencias locales CSS/JS de las páginas principales', () => {
  for (const file of ['index.html','juego.html','nosotros.html','spotify-connect.html']) {
    const html = read(file);
    for (const [,attrs,body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      if (!/\bsrc=/.test(attrs)) new vm.Script(body,{filename:file});
    }
    for (const [,url] of html.matchAll(/(?:src|href)="([^"]+\.(?:css|js))"/gi)) {
      if (!/^https?:/.test(url)) assert.ok(existsSync(join(root,url)), file+' → '+url);
    }
  }
});
test('El contenido y los puntos de entrada se conservan',()=>{
  const html=read('index.html');
  for (const id of ['content','days','reasonsGrid','timeline','museoOpenBtn','dsFolderBtn','capsula','secret','limites','musicPlayer','spotifyMusic']) assert.ok(html.includes('id="'+id+'"'),id);
  for (const page of ['juego.html','cuatro-meses.html']) assert.ok(html.includes('href="'+page+'"'),page);
  const counts=vm.runInNewContext(read('js/data.js')+'\n({ reasons:loveReasons.length, timeline:timelineEvents.length, playlist:playlist.length })');
  assert.ok(counts.reasons>0 && counts.timeline>0 && counts.playlist>0);
});
test('Fecha del contador es la misma con distintos TZ',()=>{
  const source=read('js/main.js');
  const date=source.match(/const startDate\s*=\s*new Date\(([^)]+)\);/);
  assert.ok(date);
  const expr='console.log(new Date('+date[1]+').getTime())';
  const outputs=['America/Bogota','Asia/Tokyo'].map(TZ=>spawnSync(process.execPath,['-e',expr],{env:{...process.env,TZ},encoding:'utf8'}));
  for (const output of outputs) assert.equal(output.status,0,output.stderr);
  assert.equal(outputs[0].stdout,outputs[1].stdout);
  assert.equal(Number(outputs[0].stdout),Date.parse('2026-08-05T00:00:00-05:00'));
});
test('Reproductor conserva controles, evita precarga y declara estado accesible',()=>{
  const html=read('index.html');
  assert.match(html,/<button[^>]*class="music-header"[^>]*aria-expanded="false"[^>]*aria-controls="musicBody"/);
  assert.match(html,/<div[^>]*id="musicBody"[^>]*\binert\b/);
  assert.doesNotMatch(html,/id="(?:audioPlayer|localMode|spotifyOptions)"/);
  assert.match(html,/<input[^>]*id="spotifyVolume"[^>]*type="range"/);
});


test('La navegación incluye destinos únicos dentro de la sorpresa', () => {
  const html=read('index.html');
  const nav=html.match(/<nav class="love-nav"[\s\S]*?<\/nav>/)[0];
  const targets=[...nav.matchAll(/href="#([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(targets).size,15);
  assert.doesNotMatch(html,/cartasCuando|cuandoGrid|cuandoDialog|Ábreme cuando|valesPareja|voucherGrid|Vales de amor/);
  for (const id of targets) {
    assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1,id);
    assert.match(html,new RegExp('<section[^>]+id="'+id+'"[^>]+tabindex="-1"'));
  }
  assert.match(nav,/aria-expanded="false" aria-controls="loveNavMenu"/);
  assert.match(nav,/id="loveNavMenu" hidden/);
});


test('El módulo del museo no bloquea la carga inicial y las fotos conservan sus fuentes', () => {
  const html=read('index.html'), main=read('js/main.js'), museo=read('js/museo.js');
  assert.doesNotMatch(html,/<script[^>]+src="js\/museo\.js"/);
  assert.match(main,/script\.src = 'js\/museo\.js'/);
  assert.match(main,/button\.addEventListener\('click', openDeferredMuseum\)/);
  assert.match(museo,/img\.src = p\.item\.src/);
  assert.match(museo,/v\.src = p\.item\.src/);
  assert.match(museo,/maxPending = isTouch \|\| LOW \? 2 : 4/);
});


test('Datos históricos de vales conservados y manifiesto instalable con recursos locales',()=>{
  const data=vm.runInNewContext(read('js/data.js')+'\n({ vouchers:romanticVouchers })');
  assert.equal(new Set(data.vouchers.map(v=>v.id)).size,4);
  const manifest=JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.display,'standalone');
  for(const icon of manifest.icons) {
    const png=readFileSync(join(root,icon.src));
    assert.equal(png.readUInt32BE(16),Number(icon.sizes.split('x')[0]));
    assert.equal(png.readUInt32BE(20),Number(icon.sizes.split('x')[1]));
  }
  assert.doesNotMatch(read('love-sw.js'),/caches\.|cache\.put/);
});


test('Orden de lectura: día a día, historia, sorpresas y carta final',()=>{
  const html=read('index.html');
  const main=html.match(/<main id="content"[\s\S]*?<\/main>/)[0];
  const ids=[...main.matchAll(/<section[^>]+id="([^"]+)"[^>]+tabindex="-1"/g)].map(x=>x[1]);
  assert.deepEqual(ids,['tiempoContigo','calendarioPareja','rinconElla','diarioPareja','limites','comienzo','nuestraHistoria','recuerdos','razones','constelacion','diasEspeciales','cuatroMeses','capsula','juegoCorazones','cartaFinal']);
  assert.match(main,/<section[^>]*id="diasEspeciales"[\s\S]*?<\/section>\s*<div class="ds-content" id="dsContent" hidden>/);
  const primary=main.match(/<div class="love-nav-bar">[\s\S]*?<\/div>/)[0];
  assert.match(primary,/href="#calendarioPareja"/);
  assert.equal((main.match(/class="story-chapter"/g)||[]).length,3);
  assert.equal((main.match(/class="love-nav-group"/g)||[]).length,3);
});


test('Las razones conservan sus textos y la sorpresa de cuatro meses está en la carpeta',()=>{
  const html=read('index.html'), main=read('js/main.js');
  assert.match(html,/<ul id="reasonsGrid" class="reasons"/);
  assert.match(main,/icon\.textContent = r\.emoji/);
  assert.match(main,/text\.textContent = r\.text/);
  const folder=html.slice(html.indexOf('id="dsContent"'),html.indexOf('<!-- ================= CÁPSULA DEL TIEMPO'));
  assert.match(folder,/<section[^>]+id="cuatroMeses"/);
  assert.match(folder,/href="cuatro-meses\.html"/);
  assert.match(html,/3 días guardados/);
  assert.match(main,/section\.closest\('#dsContent'\)/);
});
