// =====================================================
// ✏️ CONFIGURACIÓN DEL JUEGO: cambia aquí lo que quieras
// =====================================================
const CONFIG = {
  lives: 3,        // vidas por nivel (cada corazón roto 💔 atrapado quita una)

  // Niveles: sube la dificultad poco a poco. Agrega o cambia los que quieras.
  //  goal   = puntos para pasar (el corazón dorado vale 2)
  //  seconds= tiempo del nivel
  //  speed  = qué tan rápido caen   |  spawn = (opcional) segundos entre corazones buenos
  //  bad    = % de corazones rotos 💔 (0 a 1)  |  sway = qué tanto zigzaguean
  //  follow = qué tan rápido responde el osito (menos = más "resbaloso")
  levels: [
    {goal:10, seconds:40, speed:1.0,  bad:.10,   sway:1,   follow:14, text:"Calentando motores 🧸"},
    {goal:14, seconds:38, speed:1.2,  bad:.18, sway:1.2, follow:14, text:"¡Aparecen los corazones rotos! 💔"},
    {goal:18, seconds:36, speed:1.45, bad:.26, sway:1.4, follow:12, text:"Más rápido y con más zigzag 🌪️"},
    {goal:21, seconds:35, speed:1.85,  bad:.33, sway:1.7, follow:10, text:"Esto se pone serio, mi niña 😼"},
    {goal:24, seconds:36, speed:1.95, bad:.40, sway:2,   follow:8,  text:"¡Lluvia de corazones! 🌧️💗"},
  //  lives  = (opcional) vidas de ese nivel
  //  boss:true = nivel de JEFE: goal = vida del jefe. Cada corazón 💗 que atrapas le hace daño.
    {boss:true, goal:35, lives:4, seconds:120, speed:1.40, spawn:1.2, bad:0, sway:1.9, follow:10,
     text:"¡JEFE FINAL: el Rey Corazón Roto! 👑💔",
     intro:"¡Viene el jefe final, el Rey Corazón Roto! 👑 Atrapa corazones 💗 para atacarlo y esquiva los 💔 que te lanza. Se enoja más mientras más herido está."}
  ],

  // Mensajes que salen al atrapar cada corazón (en orden, y se repiten)
  messages: [
    "Eres mi persona favorita 💗",
    "Mi esposa hermosa ✨",
    "Te amo demasiado 💖",
    "Me encanta estar a tu lado 🌸",
    "Eres mi tranquilidad 🕊️",
    "Mi niña hermosa 💕",
    "Contigo todo es mejor 🧸",
    "Eres mi familia 🏡",
    "Tus abrazos son mi lugar favorito 🤗",
    "Gracias por existir 🌷",
    "Cada día contigo es un regalo 🎁",
    "Eres lo más bonito que me ha pasado 💫",
    "Mi corazón es tuyo 💝",
    "Contigo me siento en paz 🤍",
    "Te amo, mi vida 💗"
  ],

  // Carta que aparece al abrir el cofre (cada línea es un párrafo)
  letter: [
    "Para mi niña hermosa:",
    "si alguna vez te preguntas qué lugar ocupas en mi corazón, recuerda que hay una parte de mi vida que se volvió mucho más bonita desde que llegaste tú. Te amo muchísimo, mi niña linda. Hoy, mañana y para siempre.",
    "Te amo demasiado, mi vida. 💗"
  ],
  signature: "— Tu osito 🧸",

  // Premio del cofre (cámbialo por lo que quieras regalarle)
  prize: "🎟️ Reclamalo por un abrazo larguísimo y muchos besitos",

  // Texto cuando no alcanza a completar
  loseTime: "Se acabó el tiempo y te faltaron unos corazones, pero tu osito sabe que tú puedes.",
  loseLives: "Te quedaste sin vidas por los corazones rotos 💔, pero tu osito sabe que tú puedes."
};

// =====================================================
// Lógica del juego (versión 3D con Three.js)
// =====================================================
const $ = id => document.getElementById(id);
const W = 360, H = 600;        // el tablero lógico sigue siendo de 360x600
const K = 1/40;                // 40 px del tablero = 1 unidad 3D
const wx = x => (x - W/2) * K;
const wy = y => (H - y) * K;
const FLOOR_Y = .55;
const canvas = $('game');

if (typeof THREE === 'undefined') {
  const p = document.querySelector('#startScreen p');
  if (p) p.textContent = 'No se pudo cargar el modo 3D. Revisa tu internet y recarga la página 💗';
  throw new Error('Three.js no cargó');
}

// Estrellas del fondo (CSS)
(function(){
  const s = $('stars');
  for (let i = 0; i < 70; i++) {
    const e = document.createElement('i');
    e.style.left = Math.random()*100 + '%'; e.style.top = Math.random()*85 + '%';
    e.style.animationDelay = (Math.random()*3).toFixed(2) + 's';
    s.appendChild(e);
  }
})();

// ---------- Escena 3D ----------
const renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.setClearColor(0x000000, 0);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x7a2fa0, 28, 95);
const camera = new THREE.PerspectiveCamera(45, 9/16, .1, 200);

function fitCamera(){
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const d = Math.max(16.6 / (2*t), 9.8 / (2*t*camera.aspect));
  camera.position.set(0, 9.4, d);
  camera.lookAt(0, 7.4, 0);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
if (window.ResizeObserver) new ResizeObserver(fitCamera).observe($('stage'));
window.addEventListener('resize', fitCamera);
fitCamera();

scene.add(new THREE.HemisphereLight(0xffe3f0, 0x5a2a80, .95));
const sun = new THREE.DirectionalLight(0xffffff, .85); sun.position.set(4, 12, 14); scene.add(sun);

// Texturas dibujadas con canvas (no hay que subir archivos)
function canvasTex(size, draw){
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
}
const glowTex = canvasTex(64, (g, s) => {
  const gr = g.createRadialGradient(s/2, s/2, 0, s/2, s/2, s/2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.4, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, s, s);
});
const shadowTex = canvasTex(64, (g, s) => {
  const gr = g.createRadialGradient(s/2, s/2, 0, s/2, s/2, s/2);
  gr.addColorStop(0, 'rgba(0,0,0,.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, s, s);
});
const emojiTex = ch => canvasTex(64, (g, s) => {
  g.font = '44px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, s/2, s/2 + 3);
});

// Suelo: jardín morado hasta el horizonte
const floorTex = canvasTex(256, (g, s) => {
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#5b2a82' : '#52237a'; g.fillRect(0, i*s/8, s, s/8); }
  for (let i = 0; i < 500; i++) { g.fillStyle = 'rgba(255,160,210,' + (Math.random()*.12) + ')'; g.fillRect(Math.random()*s, Math.random()*s, 2, 2); }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(4, 14);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 110), new THREE.MeshStandardMaterial({map: floorTex, roughness: 1}));
floor.rotation.x = -Math.PI/2; floor.position.set(0, FLOOR_Y, -45); scene.add(floor);

// Flores del jardín (instanciadas: pocas llamadas de dibujo, va fluido en el celular)
(function buildFlowers(){
  const N = 70, petalCols = [0xff9ac3, 0xffd1e6, 0xfff0b8, 0xe0a070, 0xc080ff, 0xffffff];
  const petalGeo = new THREE.SphereGeometry(.16, 8, 6); petalGeo.scale(.7, 1.25, .4);
  const petals = new THREE.InstancedMesh(petalGeo, new THREE.MeshStandardMaterial({color: 0xffffff, roughness: .6}), N*5);
  const centers = new THREE.InstancedMesh(new THREE.SphereGeometry(.12, 8, 6), new THREE.MeshStandardMaterial({color: 0xffd34d, roughness: .6}), N);
  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(.03, .035, 1, 5), new THREE.MeshStandardMaterial({color: 0x3f8a5a, roughness: .8}), N);
  const d = new THREE.Object3D(), col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const fx = (Math.random()*2 - 1) * 17, fz = -1.5 - Math.random()*28;
    const h = .5 + Math.random()*.9, s = .8 + Math.random()*.9, head = FLOOR_Y + h;
    d.position.set(fx, FLOOR_Y + h/2, fz); d.rotation.set(0, 0, 0); d.scale.set(1, h, 1); d.updateMatrix(); stems.setMatrixAt(i, d.matrix);
    d.position.set(fx, head, fz + .02); d.scale.set(s, s, s); d.updateMatrix(); centers.setMatrixAt(i, d.matrix);
    col.setHex(petalCols[Math.floor(Math.random()*petalCols.length)]);
    for (let k = 0; k < 5; k++) {
      const a = k * Math.PI*2/5;
      d.position.set(fx + Math.cos(a)*.2*s, head + Math.sin(a)*.2*s, fz); d.rotation.set(0, 0, a - Math.PI/2); d.scale.set(s, s, s);
      d.updateMatrix(); petals.setMatrixAt(i*5 + k, d.matrix); petals.setColorAt(i*5 + k, col);
    }
  }
  [petals, centers, stems].forEach(m => { m.instanceMatrix.needsUpdate = true; scene.add(m); });
  if (petals.instanceColor) petals.instanceColor.needsUpdate = true;
})();

// Pétalos, corazones y brillitos flotando de fondo
const floaters = [];
['🌸', '💗', '✨'].forEach(ch => {
  const n = 14, pos = new Float32Array(n*3), sp = [];
  for (let i = 0; i < n; i++) { pos[i*3] = (Math.random() - .5)*18; pos[i*3+1] = Math.random()*16; pos[i*3+2] = -14 + Math.random()*13; sp.push(.25 + Math.random()*.5); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({map: emojiTex(ch), size: .85, transparent: true, depthWrite: false, alphaTest: .05}));
  p.frustumCulled = false; scene.add(p); floaters.push({g, pos, sp, n});
});

// Sombra bajo el osito
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.2), new THREE.MeshBasicMaterial({map: shadowTex, transparent: true, depthWrite: false, fog: false}));
shadow.rotation.x = -Math.PI/2; shadow.position.y = FLOOR_Y + .02; scene.add(shadow);

// ---------- Modelos 3D ----------
function heartGeo(depth, bevel){
  const s = new THREE.Shape(), N = 64;
  for (let i = 0; i <= N; i++) {
    const t = i/N * Math.PI*2;
    const x = 16*Math.pow(Math.sin(t), 3) / 32;
    const y = (13*Math.cos(t) - 5*Math.cos(2*t) - 2*Math.cos(3*t) - Math.cos(4*t)) / 32;
    if (i) s.lineTo(x, y); else s.moveTo(x, y);
  }
  const g = new THREE.ExtrudeGeometry(s, {depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 1});
  g.center(); return g;
}
const heartGeoSm = heartGeo(.22, .05);
const matGood  = new THREE.MeshStandardMaterial({color: 0xff4f93, roughness: .35, metalness: .1, emissive: 0x601030, emissiveIntensity: .5});
const matGold  = new THREE.MeshStandardMaterial({color: 0xffcc33, roughness: .25, metalness: .6, emissive: 0x806010, emissiveIntensity: .5});
const matBad   = new THREE.MeshStandardMaterial({color: 0x241033, roughness: .4, emissive: 0xff1f3d, emissiveIntensity: .5});
const matSpike = new THREE.MeshStandardMaterial({color: 0x12051f, roughness: .5, emissive: 0x4a0010, emissiveIntensity: .6});
const matHorn  = new THREE.MeshStandardMaterial({color: 0xff2a4a, roughness: .4, emissive: 0x800018, emissiveIntensity: .7});
const matEyeEvil = new THREE.MeshBasicMaterial({color: 0xffe14a});
const matFang  = new THREE.MeshBasicMaterial({color: 0xffffff});
const matMouth = new THREE.MeshBasicMaterial({color: 0x0a0210});
const spikeGeo = new THREE.ConeGeometry(.09, .3, 6), hornGeoSm = new THREE.ConeGeometry(.07, .3, 6);
const eyeEvilGeo = new THREE.BoxGeometry(.2, .075, .05), fangGeo = new THREE.ConeGeometry(.035, .12, 6), mouthGeo = new THREE.BoxGeometry(.38, .1, .05);
const haloOf = (color, op) => new THREE.SpriteMaterial({map: glowTex, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false});
const haloGood = haloOf(0xff7ab2, .55), haloGold = haloOf(0xffd45a, .6), haloBad = haloOf(0xff1f3d, .6);

function makeHeartMesh(h){
  const g = new THREE.Group();
  const m = new THREE.Mesh(heartGeoSm, h.bad ? matBad : h.gold ? matGold : matGood);
  g.add(m);
  if (h.bad) {                                   // corazón malvado: cara enojada, colmillos, cuernos y púas
    const put = (geo, mat, x, y, z, rz) => { const p = new THREE.Mesh(geo, mat); p.position.set(x, y, z); p.rotation.z = rz || 0; m.add(p); return p; };
    put(eyeEvilGeo, matEyeEvil, -.17, .1, .2, -.5); put(eyeEvilGeo, matEyeEvil, .17, .1, .2, .5);        // ojos furiosos
    put(mouthGeo, matMouth, 0, -.1, .2);                                                                    // boca
    put(fangGeo, matFang, -.1, -.17, .2, Math.PI); put(fangGeo, matFang, .1, -.17, .2, Math.PI);          // colmillos
    put(hornGeoSm, matHorn, -.27, .4, 0, .4); put(hornGeoSm, matHorn, .27, .4, 0, -.4);                   // cuernitos
    put(spikeGeo, matSpike, -.5, .12, 0, Math.PI/2); put(spikeGeo, matSpike, .5, .12, 0, -Math.PI/2);     // púas
    put(spikeGeo, matSpike, -.3, -.3, 0, Math.PI*.75); put(spikeGeo, matSpike, .3, -.3, 0, -Math.PI*.75);
  }
  const halo = new THREE.Sprite(h.bad ? haloBad : h.gold ? haloGold : haloGood);
  halo.scale.set(h.bad ? 2.5 : 2.1, h.bad ? 2.5 : 2.1, 1); halo.position.z = -.35; g.add(halo);
  return g;
}

function buildBear(){
  const fur = new THREE.MeshStandardMaterial({color: 0xe2a14a, roughness: .8});
  const light = new THREE.MeshStandardMaterial({color: 0xf6c777, roughness: .8});
  const dark = new THREE.MeshStandardMaterial({color: 0x6b3a1a, roughness: .8});
  const ink = new THREE.MeshBasicMaterial({color: 0x2a1608});
  const pink = new THREE.MeshStandardMaterial({color: 0xff4f93, roughness: .35, emissive: 0x601030, emissiveIntensity: .6});
  const g = new THREE.Group();
  const sph = (r, mat, x, y, z, sx, sy, sz) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat);
    m.position.set(x, y, z); m.scale.set(sx || 1, sy || 1, sz || 1); g.add(m); return m;
  };
  sph(.5, fur, 0, .7, 0, 1, 1.05, .85);          // cuerpo
  sph(.34, light, 0, .62, .3, 1, 1.1, .5);       // pancita
  sph(.46, fur, 0, 1.38, 0);                     // cabeza
  [-1, 1].forEach(s => {
    sph(.17, dark, s*.34, 1.78, 0);              // orejas
    sph(.09, light, s*.34, 1.78, .1);
    sph(.06, ink, s*.17, 1.45, .4);              // ojos
    sph(.16, fur, s*.56, .78, .12);              // brazos
    sph(.2, dark, s*.26, .2, .18, 1, .8, 1.2);   // patitas
  });
  sph(.2, light, 0, 1.27, .38, 1.2, .9, .8);     // hocico
  sph(.065, ink, 0, 1.33, .56);                  // nariz
  const heart = new THREE.Mesh(heartGeo(.22, .05), pink); heart.scale.set(.34, .34, .34); heart.position.set(0, .72, .46); g.add(heart);
  return {group: g, fur};
}
const bearObj = buildBear();
scene.add(bearObj.group);

// Jefe final: el Rey Corazón Roto 👑 (corona, capa real, cetro y cara de villano)
const bossMats = [];
const bossGroup = new THREE.Group();
let bossBody, bossScepter, bossPupils = [];
const bossHalo = new THREE.Sprite(haloOf(0xaa22ff, .4));
(function buildBoss(){
  const mk = (color, opts) => { const m = new THREE.MeshStandardMaterial(Object.assign({color, roughness: .5}, opts || {})); m.transparent = true; bossMats.push(m); return m; };
  const add = (geo, mat, x, y, z, rz, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (rz) m.rotation.z = rz; (parent || bossGroup).add(m); return m; };

  // Capa real roja detrás
  const cs = new THREE.Shape();
  cs.moveTo(-1.1, 1.1); cs.lineTo(1.1, 1.1); cs.lineTo(2.5, -1.9); cs.lineTo(1.3, -1.5); cs.lineTo(0, -2.1); cs.lineTo(-1.3, -1.5); cs.lineTo(-2.5, -1.9); cs.lineTo(-1.1, 1.1);
  add(new THREE.ShapeGeometry(cs), mk(0x8a1230, {emissive: 0x2a0008, side: THREE.DoubleSide}), 0, 0, -.9);

  // Cuerpo: el corazón roto
  bossBody = new THREE.Mesh(heartGeo(.5, .12), mk(0x3a1458, {emissive: 0x2a0a40}));
  bossBody.scale.set(2.8, 2.8, 1.5); bossGroup.add(bossBody);

  // Corona de oro con joyas
  const gold = mk(0xffc933, {metalness: .7, roughness: .3, emissive: 0x6a4400});
  const ruby = mk(0xff1f3d, {emissive: 0xff1f3d}), sapph = mk(0x6a4cff, {emissive: 0x4020ff});
  const crown = new THREE.Group(); crown.position.set(0, 1.3, .1); crown.rotation.z = .12; bossGroup.add(crown);
  add(new THREE.CylinderGeometry(.78, .86, .34, 12), gold, 0, 0, 0, 0, crown);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * .36, big = i === 2;
    add(new THREE.ConeGeometry(.15, big ? .62 : .46, 6), gold, x, .17 + (big ? .31 : .23), 0, 0, crown);
    add(new THREE.SphereGeometry(.07, 8, 6), i % 2 ? sapph : ruby, x, .17 + (big ? .64 : .48), 0, 0, crown);
  }
  [[0, .84], [-.45, .7], [.45, .7]].forEach(([x, z], i) => add(new THREE.SphereGeometry(.09, 8, 6), i ? sapph : ruby, x, 0, z, 0, crown));

  // Cara de villano: ojos amarillos con pupila rasgada, cejas furiosas, bigote, sonrisa con colmillos y barbita
  const eyeMat = mk(0xffe14a, {emissive: 0xffaa00}), slit = mk(0x12051f), black = mk(0x12051f), white = mk(0xffffff, {emissive: 0x333333});
  const eyeGeo = new THREE.SphereGeometry(.24, 14, 10);
  [-1, 1].forEach(s => {
    add(eyeGeo, eyeMat, s*.5, .3, .6).scale.set(1.1, .8, .5);
    bossPupils.push(add(new THREE.BoxGeometry(.07, .3, .05), slit, s*.5, .3, .72));
    add(new THREE.BoxGeometry(.68, .17, .12), black, s*.52, .66, .68, s*.5);          // cejas
    add(new THREE.BoxGeometry(.55, .1, .08), black, s*.32, -.12, .64, s*.35);         // bigote
  });
  add(new THREE.BoxGeometry(1.3, .36, .1), black, 0, -.46, .6);                       // boca
  for (let i = -2; i <= 2; i++) add(new THREE.ConeGeometry(.09, .22, 6), white, i*.24, -.35, .66, Math.PI);   // dientes
  [-1, 1].forEach(s => add(new THREE.ConeGeometry(.08, .24, 6), white, s*.5, -.58, .66));                       // colmillos
  add(new THREE.ConeGeometry(.2, .55, 6), black, 0, -.98, .5, Math.PI);               // barbita

  // Cetro con una joya roja
  bossScepter = new THREE.Group(); bossScepter.position.set(2.0, -.2, .5); bossGroup.add(bossScepter);
  add(new THREE.CylinderGeometry(.06, .06, 2.6, 8), gold, 0, 0, 0, 0, bossScepter);
  add(new THREE.SphereGeometry(.24, 12, 10), ruby, 0, 1.45, 0, 0, bossScepter);
  add(new THREE.ConeGeometry(.12, .3, 6), gold, 0, 1.2, 0, Math.PI, bossScepter);

  bossHalo.scale.set(7.5, 7.5, 1); bossHalo.position.z = -1.2; bossGroup.add(bossHalo);
})();
bossGroup.visible = false; scene.add(bossGroup);

// Barra de vida del jefe (HTML sobre el escenario)
const bossBar = document.createElement('div'); bossBar.id = 'bossBar'; bossBar.innerHTML = '<i></i>';
$('stage').appendChild(bossBar);
const bossFill = bossBar.firstChild;

// Chispas (se reciclan, no se crean nuevas cada vez)
const sparkGeo = new THREE.OctahedronGeometry(.1);
const sparkPool = [];
for (let i = 0; i < 90; i++) {
  const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true}));
  m.visible = false; scene.add(m); sparkPool.push({m, used: false});
}
function addSpark(x, y, vx, vy, life, bad){
  const slot = sparkPool.find(s => !s.used); if (!slot) return;
  slot.used = true; slot.m.visible = true; slot.m.material.color.setHex(bad ? 0xff4a6a : 0xffe6f2);
  sparks.push({x, y, vx, vy, life, bad, slot});
}
function freeSpark(p){ p.slot.used = false; p.slot.m.visible = false; }

// Osito girando en la portada
let previewRenderer = null, previewScene, previewCam, previewBear;
try {
  previewRenderer = new THREE.WebGLRenderer({canvas: $('bearPreview'), antialias: true, alpha: true});
  previewRenderer.setPixelRatio(1); previewRenderer.setSize(224, 224, false);
  previewRenderer.outputEncoding = THREE.sRGBEncoding; previewRenderer.setClearColor(0x000000, 0);
  previewScene = new THREE.Scene();
  previewScene.add(new THREE.HemisphereLight(0xffe3f0, 0x5a2a80, 1));
  const pl = new THREE.DirectionalLight(0xffffff, .8); pl.position.set(2, 4, 5); previewScene.add(pl);
  previewBear = buildBear(); previewScene.add(previewBear.group);
  previewCam = new THREE.PerspectiveCamera(30, 1, .1, 50); previewCam.position.set(0, 1.2, 7); previewCam.lookAt(0, 1, 0);
} catch (e) { previewRenderer = null; }

// ---------- Estado ----------
let state = 'idle', score = 0, timeLeft = 40, hearts = [], sparks = [], lv = 0, lives = 3, L = CONFIG.levels[0];
let bear = {x: W/2, y: H - 92}, targetX = W/2, spawnT = 0, last = performance.now(), msgIdx = 0, lastMoveT = 0;
let bearPop = 0, bearHurt = 0;
const keys = {};
let boss = {x: W/2, t: 0, atkT: 1.5, flash: 0, phase: 1, deadT: 0};

let maxLives = 3;
function renderLives(){
  let h = '';
  for (let i = 0; i < maxLives; i++) h += `<span class="${i < lives ? '' : 'lost'}">❤️</span>`;
  $('lives').innerHTML = h;
}
function clearDynamic(){
  hearts.forEach(h => scene.remove(h.mesh)); hearts = [];
  sparks.forEach(freeSpark); sparks = [];
}
function reset(){
  L = CONFIG.levels[lv];
  score = 0; timeLeft = L.seconds; maxLives = L.lives || CONFIG.lives; lives = maxLives; msgIdx = 0;
  clearDynamic(); bearPop = bearHurt = 0;
  bear.x = targetX = W/2; spawnT = 0.3;
  boss = {x: W/2, t: 0, atkT: 2, flash: 0, phase: 1, deadT: 0};
  bossGroup.visible = !!L.boss; bossBar.style.display = L.boss ? 'block' : 'none';
  bossMats.forEach(m => { m.opacity = 1; });
  $('stage').classList.toggle('boss', !!L.boss);
  $('score').textContent = 0; $('goal').textContent = L.goal; $('scoreIcon').textContent = L.boss ? '💥' : '💗';
  $('levelLabel').innerHTML = L.boss ? '👑 <b>JEFE</b>' : 'NIVEL <b>' + (lv + 1) + '</b>';
  renderLives(); updateTime();
}
function show(id){ ['startScreen','loseScreen','levelScreen','winScreen','selectScreen'].forEach(i => $(i).classList.toggle('show', i === id)); }
function start(level){
  if (typeof level === 'number') lv = level;
  reset(); show(null);
  toast(L.text); state = 'playing'; last = performance.now();
  $('reveal').classList.remove('show'); $('chest').className = '';
}

// ---------- Entrada: dedo / mouse / teclado ----------
const _v = new THREE.Vector3();
function worldXFromScreen(px){
  const rect = canvas.getBoundingClientRect();
  const ndc = (px - rect.left) / rect.width * 2 - 1;
  _v.set(ndc, 0, .5).unproject(camera);
  _v.sub(camera.position).normalize();
  const k = -camera.position.z / _v.z;
  return camera.position.x + _v.x * k;
}
function pointerX(e){
  const px = (e.touches ? e.touches[0].clientX : e.clientX);
  targetX = Math.max(32, Math.min(W - 32, W/2 + worldXFromScreen(px) / K));
}
let dragging = false;
canvas.addEventListener('pointerdown', e => { dragging = true; pointerX(e); });
window.addEventListener('pointermove', e => { if (dragging || e.pointerType === 'mouse') pointerX(e); });
window.addEventListener('pointerup', () => dragging = false);
canvas.addEventListener('touchmove', e => { e.preventDefault(); pointerX(e); }, {passive:false});
window.addEventListener('keydown', e => { keys[e.key.toLowerCase()] = true; });
window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

// ---------- Corazones ----------
function pushHeart(h){
  h.mesh = makeHeartMesh(h); h.spin = Math.random()*6.28;
  scene.add(h.mesh); hearts.push(h); return h;
}
function spawn(){
  const h = {
    x: 24 + Math.random()*(W-48), y: -30,
    vy: (85 + Math.random()*60) * L.speed + (L.seconds - timeLeft) * 1.2,
    amp: (8 + Math.random()*14) * L.sway, ph: Math.random()*6.28, bx: 0,
    bad: Math.random() < L.bad,
    gold: false
  };
  h.gold = !h.bad && Math.random() < .14;
  pushHeart(h);
}
function toast(t, bad){
  const el = $('toast'); el.textContent = t; el.classList.toggle('bad', !!bad);
  el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
}
function updateTime(){
  $('timeBar').style.width = Math.max(0, timeLeft / L.seconds * 100) + '%';
  $('timeText').textContent = Math.ceil(Math.max(0, timeLeft)) + 's';
}
function catchBad(h){
  lives--; renderLives(); toast('💔 ¡Cuidado con los corazones rotos!', true);
  const st = $('stage'); st.classList.remove('hit'); void st.offsetWidth; st.classList.add('hit');
  bearHurt = .45;
  for (let i = 0; i < 10; i++) addSpark(h.x, h.y, (Math.random()-.5)*200, -40-Math.random()*100, .6, true);
  if (navigator.vibrate) try { navigator.vibrate([40,30,40]); } catch(e){}
  if (lives <= 0) lose('lives');
}
function catchHeart(h){
  if (h.bad) return catchBad(h);
  score += h.gold ? 2 : 1; $('score').textContent = Math.min(score, L.goal);
  toast((h.gold ? '⭐ ¡Doble! ' : '') + CONFIG.messages[msgIdx++ % CONFIG.messages.length]);
  if (L.boss) boss.flash = .22;
  bearPop = .3;
  for (let i = 0; i < 8; i++) addSpark(h.x, h.y, (Math.random()-.5)*160, -60-Math.random()*120, .6, false);
  if (navigator.vibrate) try { navigator.vibrate(15); } catch(e){}
  if (score >= L.goal) levelDone();
}

// ---------- Jefe ----------
function shoot(x, y, vx, vy){
  pushHeart({x, y, vx, vy, amp: 0, ph: 0, bx: 0, bad: true, gold: false});
}
function bossAttack(){
  const vy = 150 + boss.phase * 32, sx = boss.x, sy = 150, r = Math.random();
  if (r < .4) {                                   // disparo directo al osito
    const t = (bear.y - sy) / vy; shoot(sx, sy, (bear.x - sx) / t, vy);
  } else if (r < .72 || boss.phase === 1) {       // abanico de 3
    [-75, 0, 75].forEach(v => shoot(sx, sy, v, vy));
  } else {                                        // muro con un hueco por donde pasar
    const gap = Math.floor(Math.random() * 6);
    for (let i = 0; i < 7; i++) if (i !== gap && i !== gap + 1) shoot(26 + i*51.3, -20, 0, vy * .75);
    toast('⚠️ ¡Hay un hueco, pasa!', true);
  }
}
function updateBoss(dt){
  boss.t += dt; boss.flash = Math.max(0, boss.flash - dt);
  const pct = 1 - score / L.goal, ph = pct > .66 ? 1 : pct > .33 ? 2 : 3;
  if (ph !== boss.phase) { boss.phase = ph; toast(ph === 2 ? '😡 ¡El jefe se enoja!' : '🔥 ¡Modo furia!', true); }
  boss.x = W/2 + Math.sin(boss.t * (.7 + .35*ph)) * (W/2 - 70);
  boss.atkT -= dt;
  if (boss.atkT <= 0) { bossAttack(); boss.atkT = [0, 1.8, 1.3, .95][ph] * (.85 + Math.random()*.3); }
}

// ---------- Lógica por cuadro ----------
function step(dt, now){
  if (state === 'playing') { timeLeft -= dt; updateTime(); }

  if (keys['arrowleft'] || keys['a']) targetX -= 320*dt;
  if (keys['arrowright'] || keys['d']) targetX += 320*dt;
  targetX = Math.max(32, Math.min(W-32, targetX));
  const prev = bear.x; bear.x += (targetX - bear.x) * Math.min(1, dt*L.follow);
  if (Math.abs(bear.x - prev) > .3) lastMoveT = now;

  if (state === 'playing') {
    spawnT -= dt;
    if (spawnT <= 0) { spawn(); spawnT = L.spawn ? L.spawn * (.8 + Math.random()*.4) : .55 + Math.random()*.5; }
    if (L.boss) updateBoss(dt);
  } else {                                   // jefe derrotado: explosión
    boss.deadT += dt; boss.flash = Math.sin(boss.deadT * 40) > 0 ? 1 : 0;
    for (let i = 0; i < 2; i++) addSpark(boss.x + (Math.random()-.5)*90, 115 + (Math.random()-.5)*70, (Math.random()-.5)*260, -80-Math.random()*160, .8, false);
    if (boss.deadT > 1.7) { win(); return; }
  }

  hearts.forEach(h => {
    h.y += h.vy*dt; h.ph += dt*2.4; h.bx = Math.sin(h.ph)*h.amp;
    if (h.vx) h.x += h.vx*dt;
    const hx = h.x + h.bx, hy = h.y;
    if (state === 'playing' && !h.done && hy > bear.y - 8 && hy < bear.y + 60 && Math.abs(hx - bear.x) < 38) {
      h.done = true; catchHeart({x:hx, y:hy, bad:h.bad, gold:h.gold});
    }
  });
  const keep = [];
  hearts.forEach(h => {
    if (!h.done && h.y < H + 40 && h.x > -60 && h.x < W + 60) keep.push(h); else scene.remove(h.mesh);
  });
  hearts = keep;
  sparks.forEach(p => { p.x += p.vx*dt; p.y += p.vy*dt; p.vy += 300*dt; p.life -= dt; });
  sparks = sparks.filter(p => { if (p.life > 0) return true; freeSpark(p); return false; });

  if (state === 'playing' && timeLeft <= 0) lose('time');
}

// ---------- Dibujo 3D: sincroniza el tablero con la escena ----------
function syncScene(dt, now){
  // Osito
  const moving = now - lastMoveT < 120;
  bearPop = Math.max(0, bearPop - dt); bearHurt = Math.max(0, bearHurt - dt);
  const bg = bearObj.group;
  bg.position.x = wx(bear.x);
  bg.position.y = FLOOR_Y + (moving ? Math.abs(Math.sin(now/90))*.09 : Math.sin(now/300)*.02) + Math.sin(bearPop/.3*Math.PI)*.35;
  bg.rotation.z = Math.max(-.3, Math.min(.3, (bear.x - targetX) * .006));
  bg.rotation.y = Math.max(-.5, Math.min(.5, (targetX - bear.x) * .012));
  bg.scale.set(1 + bearPop*.2, 1 - bearPop*.1, 1 + bearPop*.2);
  bearObj.fur.emissive.setHex(0xff0000); bearObj.fur.emissiveIntensity = bearHurt > 0 ? .8 * bearHurt/.45 : 0;
  shadow.position.x = bg.position.x;

  // Corazones
  matBad.emissiveIntensity = .45 + Math.sin(now/110)*.3;
  haloBad.opacity = .45 + Math.sin(now/110)*.2;
  hearts.forEach(h => {
    const g = h.mesh; g.position.set(wx(h.x + h.bx), wy(h.y), 0);
    const m = g.children[0];
    if (h.bad) { m.rotation.y = Math.sin(now/260 + h.spin) * .7; m.rotation.z = Math.sin(now/90 + h.spin) * .12; }   // se menea enojado, siempre mostrando la cara
    else { m.rotation.y = h.spin + now/420; m.rotation.z = Math.sin(h.ph) * .25; }
    const s = h.bad ? 1.12 + Math.sin(now/110)*.06 : h.gold ? 1.08 + Math.sin(now/150)*.08 : 1;
    m.scale.set(s, s, s);
  });

  // Chispas
  sparks.forEach(p => {
    const m = p.slot.m; m.position.set(wx(p.x), wy(p.y), .4);
    m.material.opacity = Math.max(0, Math.min(1, p.life/.6)); m.rotation.x += dt*6; m.rotation.y += dt*6;
  });

  // Jefe
  if (bossGroup.visible) {
    const dead = state === 'bossdown';
    const alpha = dead ? Math.max(0, 1 - boss.deadT / 1.7) : 1;
    bossGroup.position.set(wx(boss.x), wy(118) + Math.sin(boss.t*3)*.15, -.2);
    bossGroup.rotation.z = Math.sin(boss.t*2)*.07 + (dead ? boss.deadT*3 : 0);
    bossGroup.rotation.y = Math.sin(boss.t*1.3)*.25;
    const bs = (1 + Math.sin(boss.t*8)*.03*boss.phase) * (dead ? alpha : 1);
    bossGroup.scale.set(bs, bs, bs);
    bossMats.forEach(m => { m.opacity = alpha; });
    bossHalo.material.opacity = (.3 + Math.sin(boss.t*5)*.12 + boss.phase*.05) * alpha;
    const tints = [0x3a1458, 0x52114f, 0x7a0f33];
    bossBody.material.color.setHex(tints[boss.phase - 1]);
    bossBody.material.emissive.setHex(boss.flash > 0 ? 0xffffff : boss.phase === 3 ? 0x550010 : 0x2a0a40);
    bossScepter.rotation.z = -.15 + Math.sin(boss.t*2.2)*.08; bossScepter.position.y = -.2 + Math.sin(boss.t*3)*.1;
    const look = Math.max(-1, Math.min(1, (bear.x - boss.x) / 120)) * .08;
    bossPupils.forEach((p, i) => { p.position.x = (i ? .5 : -.5) + look; });
    bossFill.style.width = Math.max(0, (1 - Math.min(score, L.goal) / L.goal) * 100) + '%';
    bossBar.classList.toggle('f3', boss.phase === 3);
  }

  // Fondo vivo: pétalos flotando
  floaters.forEach(f => {
    for (let i = 0; i < f.n; i++) {
      f.pos[i*3+1] += f.sp[i]*dt;
      f.pos[i*3] += Math.sin(now/1000 + i)*dt*.15;
      if (f.pos[i*3+1] > 16.5) { f.pos[i*3+1] = -.5; f.pos[i*3] = (Math.random() - .5)*18; }
    }
    f.g.attributes.position.needsUpdate = true;
  });
}

function frame(now){
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last)/1000); last = now;
  if (state === 'playing' || state === 'bossdown') step(dt, now);
  syncScene(dt, now);
  renderer.render(scene, camera);
  if (previewRenderer && $('startScreen').classList.contains('show')) {
    previewBear.group.rotation.y = Math.sin(now/700) * .6;
    previewBear.group.position.y = Math.sin(now/300) * .04;
    previewRenderer.render(previewScene, previewCam);
  }
}
requestAnimationFrame(frame);

// ---------- Fin ----------
function lose(why){
  state = 'lost';
  $('loseText').textContent = `${why === 'lives' ? CONFIG.loseLives : CONFIG.loseTime} (${L.boss ? 'Jefe' : 'Nivel ' + (lv+1)}: ${Math.min(score, L.goal)}/${L.goal})`;
  show('loseScreen');
}
function levelDone(){
  if (L.boss) {                                  // jefe derrotado
    state = 'bossdown'; hearts.forEach(h => scene.remove(h.mesh)); hearts = []; boss.deadT = 0;
    toast('¡Derrotaste al Rey Corazón Roto! 💖');
    return;
  }
  if (lv >= CONFIG.levels.length - 1) return win();
  state = 'between'; show('levelScreen');
  $('levelTitle').textContent = `¡Nivel ${lv+1} superado!`;
  const nx = CONFIG.levels[lv+1];
  $('levelText').textContent = nx.intro || `Siguiente: ${nx.text} Necesitas ${nx.goal} corazones en ${nx.seconds}s.`;
}

// ---------- Corazón en pixel art (solo para el cofre del premio) ----------
const HEART = [
  ".xx.xx.",
  "xxxxxxx",
  "xxxxxxx",
  ".xxxxx.",
  "..xxx..",
  "...x..."
];
function drawHeart(c, x, y, s, color){
  c.fillStyle = color;
  HEART.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === 'x') c.fillRect(x + i*s, y + j*s, s, s); }));
  c.fillStyle = '#ffffffcc'; c.fillRect(x + s, y + s, s, s);
}

const chestCtx = $('chest').getContext('2d');
function drawChest(open){
  const c = chestCtx, s = 8; c.clearRect(0, 0, 128, 112);
  const r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x*s, y*s, w*s, h*s); };
  r(1,6,14,8,'#b3225f'); r(2,7,12,6,'#ff8fc0'); r(1,10,14,1,'#b3225f');          // cuerpo + banda
  if (open) {
    r(2,6,12,2,'#4a0f2e'); r(3,6,10,1,'#ffd1e6');                                   // interior brillante
    r(1,1,14,4,'#b3225f'); r(2,2,12,2,'#ff8fc0');                                   // tapa levantada
    drawHeart(c, 5*s, 3*s, 5, '#ff4f93'); drawHeart(c, 8.5*s, 4.2*s, 3, '#ffd1e6');
  } else {
    r(1,2,14,5,'#b3225f'); r(2,3,12,3,'#ff8fc0'); r(3,3,3,1,'#ffd1e6');             // tapa cerrada
    r(7,6,2,3,'#ffcc33');                                                           // candado
  }
  r(1,13,14,1,'#7a1744');
}
function win(){
  state = 'won'; unlockSelect(); show('winScreen');
  const ch = $('chest'); drawChest(false); ch.className = '';
  $('letterText').innerHTML = CONFIG.letter.map(t => `<p>${t}</p>`).join('') + `<p class="sign">${CONFIG.signature}</p>`;
  $('prize').textContent = CONFIG.prize;
  setTimeout(() => ch.classList.add('shake'), 400);
  setTimeout(() => { ch.className = 'open'; drawChest(true); heartBurst(); }, 1950);
  setTimeout(() => $('reveal').classList.add('show'), 2900);
}
function heartBurst(){
  const b = $('burst'); b.innerHTML = '';
  const sym = ['💗','💖','💕','✨','🌸','💝'];
  for (let i = 0; i < 36; i++) {
    const sp = document.createElement('span'); const a = Math.random()*Math.PI*2, d = 90 + Math.random()*170;
    sp.textContent = sym[i % sym.length];
    sp.style.setProperty('--dx', Math.cos(a)*d + 'px'); sp.style.setProperty('--dy', Math.sin(a)*d - 40 + 'px');
    sp.style.setProperty('--r', (Math.random()*80-40) + 'deg'); sp.style.animationDelay = (Math.random()*.35) + 's';
    b.appendChild(sp);
  }
}

// ---------- Botones y música ----------
$('playBtn').onclick = () => { start(0); tryMusic(); };
$('retryBtn').onclick = () => start(lv);
$('restartBtn').onclick = () => start(0);
$('nextBtn').onclick = () => start(lv + 1);
$('againBtn').onclick = () => start(0);
const bgm = $('bgm'); let musicOn = true;
function tryMusic(){ if (musicOn) { bgm.volume = .5; bgm.play().catch(() => {}); } }
$('musicBtn').onclick = () => {
  musicOn = !musicOn; $('musicBtn').classList.toggle('off', !musicOn);
  if (musicOn) tryMusic(); else bgm.pause();
};

// ---------- Elegir nivel (se desbloquea al pasarse el juego) ----------
function isUnlocked(){ if (CONFIG.unlockAllLevels) return true; try { return localStorage.getItem('juegoCompletado') === '1'; } catch(e) { return false; } }
function unlockSelect(){ try { localStorage.setItem('juegoCompletado', '1'); } catch(e) {} refreshSelect(); }
function refreshSelect(){ const u = isUnlocked(); document.querySelectorAll('.open-select').forEach(b => b.hidden = !u); }
function openSelect(){
  const grid = $('levelGrid'); grid.innerHTML = '';
  CONFIG.levels.forEach((lvl, i) => {
    const b = document.createElement('button');
    b.className = 'level-card' + (lvl.boss ? ' boss' : '');
    b.innerHTML = `<span class="n">${lvl.boss ? '👑 JEFE' : 'NIVEL ' + (i+1)}</span>
      <span class="t">${lvl.text}</span>
      <span class="d">${lvl.boss ? 'Vida del jefe ' + lvl.goal : lvl.goal + ' corazones'} · ${lvl.seconds}s</span>`;
    b.onclick = () => { start(i); tryMusic(); };
    grid.appendChild(b);
  });
  show('selectScreen');
}
document.querySelectorAll('.open-select').forEach(b => b.onclick = openSelect);
$('selectBack').onclick = () => { state = 'idle'; show('startScreen'); };
refreshSelect();
