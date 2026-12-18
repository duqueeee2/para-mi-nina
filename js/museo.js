// =====================================================
// 🏛️ MUSEO 3D DE NUESTROS RECUERDOS
// Lee los álbumes de data.js (const albums) y crea una sala por álbum.
//
// Para personalizar cada cuadro, en data.js agrega a cualquier item:
//   {type:"image", src:"fotos/foto07.jpg", title:"Mi título", text:"Mi descripción"}
// Si no pones title/text, usa la "caption" (si existe) o una frase bonita.
// =====================================================
(function () {
  'use strict';

  const THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';

  // ---------- Medidas del museo ----------
  const HALL = 11;          // medio ancho del hall central
  const T = 0.5;            // grosor de paredes
  const WH = 6.4;           // alto de paredes
  const DOOR_W = 5.2, DOOR_H = 4.5;
  const ROOM_W = 14;        // ancho de cada sala
  const SLOT = 4.6;         // separación entre cuadros
  const LOOK_UP = 0.3, EYE = 1.7, PLAYER_R = 0.45, REACH = 7.5;
  const PAINT_Y = 2.8, WALL_GAP = 0.14, ZL0 = 5.6;

  const DIRS = ['west', 'north', 'east', 'south'];
  const DIR_INFO = {
    north: { theta: Math.PI,      ox: 0,            oz: -(HALL + T), nx: 0,  nz: -1 },
    west:  { theta: -Math.PI / 2, ox: -(HALL + T),  oz: 0,           nx: -1, nz: 0 },
    east:  { theta: Math.PI / 2,  ox: (HALL + T),   oz: 0,           nx: 1,  nz: 0 },
    south: { theta: 0,            ox: 0,            oz: (HALL + T),  nx: 0,  nz: 1 }
  };

  // ---------- Temas por álbum ----------
  const THEMES = {
    recuerdos: {
      icon: '📸', wall: 0xf6e3d6, wain: 0x8b5a44, rail: 0xe2bb5a, ceil: 0xfff7f1,
      floor: ['#7a5a46', '#9a7258'], carpet: ['#8b5a44', '#f2d58a'], frame: 0xe2bb5a,
      glow: 0xffe0c2, floaters: ['🤎', '🌸', '✨', '🌷'],
      lines: [
        'Un recuerdo más de nuestra historia, guardado con cariño.',
        'Cualquier momento contigo es inolvidable.',
        'Así empezamos a escribir nuestra historia.',
        'Contigo hasta el día más simple se vuelve especial.'
      ]
    },
    amor_amistad: {
      icon: '📚', wall: 0xeadcf5, wain: 0x9a78c4, rail: 0xe2bb5a, ceil: 0xf7f0fb,
      floor: ['#8a6a52', '#a08060'], carpet: ['#7d5ba6', '#f2d58a'], frame: 0xe2bb5a,
      glow: 0xffe7c2, floaters: ['🌸', '✨', '💜', '📚'],
      lines: [
        'Un pedacito de ese día tan bonito, guardado para siempre.',
        'Aquí quedó escrito, en una sola imagen, lo felices que fuimos.',
        'Hay días que se vuelven recuerdos favoritos. Este es uno de ellos.',
        'Contigo hasta esperar se siente como un buen plan.',
        'Una sonrisa tuya y todo valió la pena.'
      ]
    },
    me_encanta: {
      icon: '💐', wall: 0xfbdde8, wain: 0xd77ea1, rail: 0xfff3e8, ceil: 0xfff3f7,
      floor: ['#b8926e', '#cfa982'], carpet: ['#d96b98', '#fff3e8'], frame: 0xfff4ec,
      glow: 0xffd6e6, floaters: ['🌸', '🌷', '💗', '🌺', '✨'],
      lines: [
        'Me encanta estar a tu lado, mi vida.',
        'Contigo todo se siente como en casa.',
        'Un momento más que quiero conservar para siempre.',
        'Tu forma de mirarme lo cambia todo.',
        'Cada detalle contigo se vuelve mi favorito.'
      ]
    },
    mas_momentos: {
      icon: '🎃', wall: 0x5a3470, wain: 0x2f1a40, rail: 0xff9a3c, ceil: 0x3a2150,
      floor: ['#3b2a35', '#4b3644'], carpet: ['#ff8a2b', '#2a1535'], frame: 0xff9a3c,
      glow: 0xffb066, floaters: ['🎃', '🦇', '👻', '✨', '🕯️'],
      lines: [
        'Más momentos a tu lado, y cada uno se vuelve mi favorito.',
        'Contigo cualquier plan, hasta el más simple, es especial.',
        'Un recuerdo más para esta colección que no deja de crecer.',
        'Mi niña hermosa, así quiero seguir sumando momentos contigo.',
        'Entre risas y abrazos, otro día para guardar.'
      ]
    }
  };

  const hex = (h, s, l) => new THREE.Color().setHSL(h / 360, s / 100, l / 100).getHex();
  function themeFor(id, i) {
    if (THEMES[id]) return Object.assign({}, THEMES[id]);
    const h = (i * 67 + 300) % 360;
    return {
      icon: '💗', wall: hex(h, 45, 88), wain: hex(h, 38, 56), rail: 0xe2bb5a, ceil: 0xfaf3f7,
      floor: ['#8a6a52', '#a08060'], carpet: ['#' + new THREE.Color(hex(h, 40, 45)).getHexString(), '#f2d58a'],
      frame: 0xe2bb5a, glow: 0xffe7c2, floaters: ['💗', '✨', '🌸'],
      lines: ['Un momento más para guardar contigo.', 'Contigo todo se vuelve un buen recuerdo.']
    };
  }

  const ROMAN = ['I', 'II', 'III', 'IV'];
  function roomTexts(id, album) {
    let desc = '', sub = '';
    if (id === 'recuerdos') {
      sub = 'Desde el primer día';
      desc = 'Aquí empieza todo: nuestro primer recuerdo, el mejor día de mi vida y esos momentos que me hacen sonreír cada vez que los recuerdo. Cada cuadro es un pedacito de nuestra historia, mi niña hermosa.';
    } else if (id === 'amor_amistad') {
      sub = '19 de septiembre de 2026 · Feria del Libro';
      try {
        const ev = timelineEvents.find(e => /amor y amistad/i.test(e.title));
        if (ev) desc = ev.text;
      } catch (e) { /* sin timelineEvents */ }
      if (!desc) desc = 'Un día hermoso de estar juntos en la Feria del Libro, haciendo fila por horas para verte saltar de felicidad con tu libro firmado.';
    } else if (id === 'me_encanta') {
      sub = 'La sala del jardín';
      desc = 'Aquí viven los momentos en los que lo único que quiero es estar a tu lado. Entre flores, sonrisas y detalles, cada cuadro es una razón más para decirte: me encanta estar contigo, mi vida.';
    } else if (id === 'mas_momentos') {
      sub = 'Halloween y más';
      desc = 'Más momentos junto a ti y nuestro Halloween. Cada cuadro es un recuerdo que se siente como un abrazo, mi niña hermosa.';
    } else {
      sub = 'Una sala nueva';
      desc = album.description || 'Una sala llena de momentos que quiero conservar contigo.';
    }
    return { sub: album.subtitle || sub, desc: album.description || desc };
  }

  // ---------- Estado ----------
  let THREE_LOADING = null;
  let built = false, running = false, raf = 0;
  let root, canvas, ui = {};
  let renderer, scene, camera, clock, raycaster, ndc, aniso = 1;
  const colliders = [], occluders = [], pickables = [], paintings = [], rooms = [], floaters = [];
  const matCache = {}, texCache = {};
  const view = { x: 0, z: 8.2, yaw: 0, pitch: 0, bob: 0 };
  const keys = new Set();
  const joy = { x: 0, y: 0, id: null };
  const look = { id: null, sx: 0, sy: 0, lx: 0, ly: 0, t0: 0, moved: false };
  let tween = null, locked = false, detailPainting = null;
  let currentRoom = -2, visited = {}, lookTarget = null, lookTimer = 0, loadTimer = 0, hintTimer = 0, cardTimer = 0;
  let heart, heartGlow, mapBase, mapInfo, isTouch = false, boxGeo, planeGeo;
  // Rendimiento
  let LOW = false, TEX_MAX = 768, hallGroup = null, crect = null, rayTargets = null, hoverPos = null;
  let plock = false, mapTimer = 0, winMat = null, qAcc = 0, qN = 0, qWarm = 3, qSinceUp = 99;
  const Q = { max: 1, min: 0.55, cur: 1 };
  const wallMatCache = {}, decalCache = {}, mv = { f: 0, s: 0 };

  // ---------- Utilidades ----------
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // zona muerta + curva suave del joystick (más control al empujar poquito)
  const joyCurve = v => Math.abs(v) < 0.12 ? 0 : Math.sign(v) * Math.pow((Math.abs(v) - 0.12) / 0.88, 1.35);
  function loadThree() {
    if (window.THREE) return Promise.resolve();
    if (THREE_LOADING) return THREE_LOADING;
    THREE_LOADING = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = THREE_URL;
      const fail = () => { s.remove(); THREE_LOADING = null; rej(new Error('three')); };
      s.onload = () => (window.THREE ? res() : fail());
      s.onerror = fail;
      document.head.appendChild(s);
    });
    return THREE_LOADING;
  }
  function fontsReady() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    const p = Promise.all([
      document.fonts.load('600 48px "Cormorant Garamond"'),
      document.fonts.load('700 48px "Cormorant Garamond"'),
      document.fonts.load('italic 400 28px Lora'),
      document.fonts.load('500 24px Poppins')
    ]).catch(() => {});
    return Promise.race([p, new Promise(r => setTimeout(r, 2500))]);
  }
  function lambert(color, extra) {
    const k = 'L' + color + (extra ? JSON.stringify(extra) : '');
    if (!matCache[k]) matCache[k] = new THREE.MeshLambertMaterial(Object.assign({ color }, extra || {}));
    return matCache[k];
  }
  function basic(color, extra) {
    const k = 'B' + color + (extra ? JSON.stringify(extra) : '');
    if (!matCache[k]) matCache[k] = new THREE.MeshBasicMaterial(Object.assign({ color }, extra || {}));
    return matCache[k];
  }
  function canvasTex(w, h, draw, opts) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    draw(g, w, h);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = aniso;
    if (opts && opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    return t;
  }
  function wrapLines(g, text, maxW) {
    const words = String(text).split(/\s+/), lines = [];
    let line = '';
    words.forEach(w => {
      const test = line ? line + ' ' + w : w;
      if (g.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
    });
    if (line) lines.push(line);
    return lines;
  }
  function fitText(g, text, font, size, maxW, minSize) {
    let s = size;
    do { g.font = font.replace('%s', s); s -= 2; } while (g.measureText(text).width > maxW && s > minSize);
    return s + 2;
  }
  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  const css = n => '#' + new THREE.Color(n).getHexString();

  function glowTexture() {
    if (!texCache.glow) texCache.glow = canvasTex(128, 128, (g, w, h) => {
      const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.45, 'rgba(255,255,255,.4)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, h);
    });
    return texCache.glow;
  }
  function decalMat(color, opacity, additive) {
    return new THREE.MeshBasicMaterial({
      map: glowTexture(), color, transparent: true, opacity, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });
  }
  function emojiSprite(emoji, size) {
    const k = 'emo' + emoji;
    if (!texCache[k]) texCache[k] = canvasTex(96, 96, (g, w, h) => {
      g.font = '64px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(emoji, w / 2, h / 2 + 4);
    });
    if (!matCache[k]) matCache[k] = new THREE.SpriteMaterial({ map: texCache[k], transparent: true, depthWrite: false });
    const s = new THREE.Sprite(matCache[k]);
    s.scale.set(size, size, 1);
    return s;
  }

  // ---------- Texturas procedurales ----------
  function mixHex(a, b, t) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const ch = s => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
    return 'rgb(' + ch(16) + ',' + ch(8) + ',' + ch(0) + ')';
  }
  function parquetTex(c1, c2) {
    return canvasTex(512, 512, (g, w, h) => {
      const rows = 8, rh = h / rows;
      for (let r = 0; r < rows; r++) {
        let x = 0;
        while (x < w) {
          let len = 130 + Math.random() * 150;
          if (w - x - len < 80) len = w - x;
          g.fillStyle = mixHex(c1, c2, Math.random());
          g.fillRect(x, r * rh, len, rh);
          g.strokeStyle = 'rgba(30,15,8,.38)'; g.lineWidth = 2; g.strokeRect(x, r * rh, len, rh);
          g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 1;
          for (let k = 0; k < 4; k++) { const yy = r * rh + 8 + k * 14; g.beginPath(); g.moveTo(x + 4, yy); g.lineTo(x + len - 4, yy + (Math.random() * 4 - 2)); g.stroke(); }
          x += len;
        }
      }
      const sh = g.createLinearGradient(0, 0, 0, h);
      sh.addColorStop(0, 'rgba(255,255,255,.07)'); sh.addColorStop(1, 'rgba(0,0,0,.07)');
      g.fillStyle = sh; g.fillRect(0, 0, w, h);
    }, { repeat: true });
  }
  function stripeTex() {
    if (!texCache.stripe) texCache.stripe = canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(110,80,130,.09)'; g.fillRect(0, 0, 12, h); g.fillRect(64, 0, 12, h);
      g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(24, 0, 3, h); g.fillRect(88, 0, 3, h);
      g.fillStyle = 'rgba(110,80,130,.06)';
      for (let y = 0; y < h; y += 32) { g.beginPath(); g.arc(70, y + 16, 5, 0, 7); g.fill(); }
    }, { repeat: true });
    return texCache.stripe;
  }
  function carpetTex(c1, c2) {
    return canvasTex(256, 1024, (g, w, h) => {
      g.fillStyle = c1; g.fillRect(0, 0, w, h);
      g.strokeStyle = c2; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
      g.lineWidth = 3; g.strokeRect(26, 26, w - 52, h - 52);
      g.fillStyle = c2; g.globalAlpha = .55; g.font = '34px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let y = 80; y < h - 60; y += 96) g.fillText('♥', w / 2, y);
      g.globalAlpha = 1;
    }, { repeat: false });
  }
  function hallFloorTex() {
    return canvasTex(1024, 1024, (g, w, h) => {
      g.fillStyle = '#f8efe9'; g.fillRect(0, 0, w, h);
      g.lineWidth = 1.5;
      for (let i = 0; i < 26; i++) {
        g.strokeStyle = 'rgba(' + (190 + Math.random() * 30 | 0) + ',150,170,' + (0.08 + Math.random() * 0.12) + ')';
        g.beginPath(); const x = Math.random() * w, y = Math.random() * h;
        g.moveTo(x, y); g.bezierCurveTo(x + 120, y + 60 * Math.random(), x + 200, y - 80, x + 300 * Math.random(), y + 200); g.stroke();
      }
      const cx = w / 2, cy = h / 2, pw = 5.2 / 22 * w;
      g.fillStyle = 'rgba(244,196,214,.55)';
      g.fillRect(cx - pw / 2, 0, pw, h); g.fillRect(0, cy - pw / 2, w, pw);
      g.strokeStyle = '#d8b25a'; g.lineWidth = 4;
      g.strokeRect(cx - pw / 2, -4, pw, h + 8); g.strokeRect(-4, cy - pw / 2, w + 8, pw);
      [440, 380, 250, 160].forEach((r, i) => {
        g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2);
        if (i === 1) { g.fillStyle = '#f6d6e2'; g.fill(); }
        if (i === 3) { g.fillStyle = '#fff6ee'; g.fill(); }
        g.strokeStyle = '#d8b25a'; g.lineWidth = i === 0 ? 8 : 4; g.stroke();
      });
      g.strokeStyle = '#e7b6cb'; g.lineWidth = 3;
      for (let k = 0; k < 16; k++) {
        const a = k / 16 * Math.PI * 2;
        g.beginPath(); g.moveTo(cx + Math.cos(a) * 170, cy + Math.sin(a) * 170); g.lineTo(cx + Math.cos(a) * 370, cy + Math.sin(a) * 370); g.stroke();
      }
      g.strokeStyle = '#d8b25a'; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28);
    });
  }
  function windowTex() {
    return canvasTex(256, 512, (g, w, h) => {
      g.beginPath(); g.moveTo(6, h - 6); g.lineTo(6, 134); g.arc(w / 2, 134, w / 2 - 6, Math.PI, 0); g.lineTo(w - 6, h - 6); g.closePath();
      g.save(); g.clip();
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#8f78d6'); gr.addColorStop(.5, '#f3a2c8'); gr.addColorStop(1, '#ffd9a8');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,.9)';
      for (let i = 0; i < 24; i++) g.fillRect(Math.random() * w, Math.random() * h * .5, 2, 2);
      g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(150, 120, 22, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,.35)';
      [[60, 300, 90, 18], [170, 360, 100, 20], [90, 420, 120, 22]].forEach(c => { g.beginPath(); g.ellipse(c[0], c[1], c[2], c[3], 0, 0, 7); g.fill(); });
      g.restore();
      g.strokeStyle = '#fffdf8'; g.lineWidth = 10;
      g.beginPath(); g.moveTo(6, h - 6); g.lineTo(6, 134); g.arc(w / 2, 134, w / 2 - 6, Math.PI, 0); g.lineTo(w - 6, h - 6); g.closePath(); g.stroke();
      g.lineWidth = 6; g.beginPath(); g.moveTo(w / 2, 4); g.lineTo(w / 2, h); g.moveTo(0, 260); g.lineTo(w, 260); g.stroke();
    });
  }
  function signTex(theme, label, title, subtitle) {
    return canvasTex(1024, 256, (g, w, h) => {
      roundRect(g, 6, 6, w - 12, h - 12, 28); g.fillStyle = '#fff8f2'; g.fill();
      g.lineWidth = 8; g.strokeStyle = '#e2bb5a'; g.stroke();
      roundRect(g, 22, 22, w - 44, h - 44, 20); g.lineWidth = 3; g.strokeStyle = css(theme.wain); g.stroke();
      g.textAlign = 'left'; g.textBaseline = 'middle';
      g.font = '84px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
      g.fillStyle = '#000'; g.fillText(theme.icon, 56, h / 2 + 4);
      g.fillStyle = '#c2336f'; g.font = '500 24px Poppins,sans-serif';
      g.fillText(label.toUpperCase(), 190, 62);
      g.fillStyle = '#5a3426';
      const lines = [title];
      g.font = '700 54px "Cormorant Garamond",serif';
      let size = 54;
      if (g.measureText(title).width > w - 250) {
        g.font = '700 40px "Cormorant Garamond",serif'; size = 40;
        const l2 = wrapLines(g, title, w - 250); lines.length = 0; l2.slice(0, 2).forEach(l => lines.push(l));
      }
      lines.forEach((l, i) => g.fillText(l, 190, (lines.length > 1 ? 112 : 128) + i * (size + 2)));
      if (subtitle) { g.fillStyle = '#8b5a44'; g.font = 'italic 400 24px Lora,serif'; g.fillText(subtitle, 190, h - 46); }
    });
  }
  function wallTextTex(theme, label, title, sub, desc) {
    return canvasTex(768, 1024, (g, w, h) => {
      roundRect(g, 8, 8, w - 16, h - 16, 26); g.fillStyle = '#fff8f2'; g.fill();
      g.lineWidth = 10; g.strokeStyle = '#e2bb5a'; g.stroke();
      roundRect(g, 30, 30, w - 60, h - 60, 18); g.lineWidth = 3; g.strokeStyle = css(theme.wain); g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.fillStyle = '#c2336f'; g.font = '500 28px Poppins,sans-serif'; g.fillText(label.toUpperCase(), w / 2, 100);
      g.fillStyle = '#5a3426'; g.font = '700 58px "Cormorant Garamond",serif';
      let y = 180;
      wrapLines(g, title, w - 120).slice(0, 4).forEach(l => { g.fillText(l, w / 2, y); y += 64; });
      g.fillStyle = '#e2bb5a'; g.fillRect(w / 2 - 50, y - 24, 100, 4);
      g.fillStyle = '#8b5a44'; g.font = 'italic 400 28px Lora,serif'; g.fillText(sub, w / 2, y + 24);
      y += 80;
      g.textAlign = 'left'; g.fillStyle = '#6b463a'; g.font = 'italic 400 30px Lora,serif';
      wrapLines(g, desc, w - 130).slice(0, 12).forEach(l => { g.fillText(l, 65, y); y += 42; });
      g.textAlign = 'center'; g.font = '44px "Apple Color Emoji","Segoe UI Emoji",sans-serif'; g.fillText('💗', w / 2, h - 60);
    });
  }
  function plaqueTex(title, sub) {
    return canvasTex(512, 128, (g, w, h) => {
      roundRect(g, 4, 4, w - 8, h - 8, 14); g.fillStyle = '#fffaf4'; g.fill();
      g.lineWidth = 5; g.strokeStyle = '#e2bb5a'; g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#5a3426';
      fitText(g, title, '700 %spx "Cormorant Garamond",serif', 44, w - 50, 22);
      g.fillText(title, w / 2, 52);
      g.fillStyle = '#9a7a6c'; g.font = '500 20px Poppins,sans-serif'; g.fillText(sub, w / 2, 96);
    });
  }
  function placeholderTex(isVideo, caption) {
    const k = 'ph' + (isVideo ? 'v' : 'i');
    if (!texCache[k]) texCache[k] = canvasTex(256, 320, (g, w, h) => {
      g.fillStyle = '#fff3ea'; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,95,158,.18)';
      g.font = '120px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♥', w / 2, h / 2);
      if (isVideo) {
        g.fillStyle = 'rgba(90,52,38,.8)'; g.beginPath(); g.arc(w / 2, h / 2, 46, 0, 7); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w / 2 - 14, h / 2 - 24); g.lineTo(w / 2 + 26, h / 2); g.lineTo(w / 2 - 14, h / 2 + 24); g.fill();
      }
    });
    return texCache[k];
  }

  // ---------- Geometría / colisiones ----------
  function toWorld(f, lx, lz) {
    const c = Math.cos(f.theta), s = Math.sin(f.theta);
    return { x: f.ox + lx * c + lz * s, z: f.oz - lx * s + lz * c };
  }
  function toLocal(f, x, z) {
    const c = Math.cos(f.theta), s = Math.sin(f.theta), dx = x - f.ox, dz = z - f.oz;
    return { x: dx * c - dz * s, z: dx * s + dz * c };
  }
  function addRectCollider(f, cx, cz, hw, hd) {
    const pts = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(p => toWorld(f, cx + p[0], cz + p[1]));
    colliders.push({
      x1: Math.min(...pts.map(p => p.x)), x2: Math.max(...pts.map(p => p.x)),
      z1: Math.min(...pts.map(p => p.z)), z2: Math.max(...pts.map(p => p.z))
    });
  }
  function box(parent, sx, sy, sz, x, y, z, mat, occ) {
    const m = new THREE.Mesh(boxGeo, mat);
    m.scale.set(sx, sy, sz); m.position.set(x, y, z);
    parent.add(m);
    if (occ) occluders.push(m);
    return m;
  }
  function plane(parent, w, h, x, y, z, mat, rotY, rotX) {
    const m = new THREE.Mesh(planeGeo, mat);
    m.scale.set(w, h, 1); m.position.set(x, y, z);
    if (rotY) m.rotation.y = rotY;
    if (rotX) m.rotation.x = rotX;
    parent.add(m);
    return m;
  }
  // Fusiona todas las mallas de un grupo en UNA sola (con colores por vértice): menos draw calls = menos lag
  function bake(g) {
    const parts = [];
    (function walk(o, pm) {
      o.updateMatrix();
      const m = new THREE.Matrix4().multiplyMatrices(pm, o.matrix);
      if (o.isMesh) parts.push({ o, m });
      o.children.forEach(c => walk(c, m));
    })(g, new THREE.Matrix4());
    const geos = parts.map(p => (p.o.geometry.index ? p.o.geometry.toNonIndexed() : p.o.geometry));
    let total = 0; geos.forEach(x => { total += x.attributes.position.count; });
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
    const v = new THREE.Vector3(), nm = new THREE.Matrix3();
    let off = 0;
    parts.forEach((p, i) => {
      const ga = geos[i].attributes.position, gn = geos[i].attributes.normal, c = p.o.material.color;
      nm.getNormalMatrix(p.m);
      for (let k = 0; k < ga.count; k++, off += 3) {
        v.fromBufferAttribute(ga, k).applyMatrix4(p.m); pos[off] = v.x; pos[off + 1] = v.y; pos[off + 2] = v.z;
        v.fromBufferAttribute(gn, k).applyMatrix3(nm).normalize(); nor[off] = v.x; nor[off + 1] = v.y; nor[off + 2] = v.z;
        col[off] = c.r; col[off + 1] = c.g; col[off + 2] = c.b;
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (!bake.mat) bake.mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    return new THREE.Mesh(geo, bake.mat);
  }
  function sharedDecal(color, opacity, additive) {
    const k = color + '_' + opacity + '_' + additive;
    return decalCache[k] || (decalCache[k] = decalMat(color, opacity, additive));
  }

  // Cara de pared (con patrón). axis 'x' = corre a lo largo de x en z=fixed; 'z' = a lo largo de z en x=fixed
  function wallFace(parent, axis, a0, a1, fixed, s, color, y0, y1) {
    y0 = y0 === undefined ? 1.2 : y0; y1 = y1 === undefined ? WH - 0.25 : y1;
    const len = a1 - a0, mid = (a0 + a1) / 2;
    const rep = Math.max(1, Math.round(len / 2.2 * 2) / 2), key = color + '_' + rep;
    let mat = wallMatCache[key];
    if (!mat) {
      const tex = stripeTex().clone(); tex.needsUpdate = true; tex.repeat.set(rep, 1);
      mat = wallMatCache[key] = new THREE.MeshLambertMaterial({ color, map: tex });
    }
    if (axis === 'x') return plane(parent, len, y1 - y0, mid, (y0 + y1) / 2, fixed + s * 0.01, mat, s > 0 ? 0 : Math.PI);
    return plane(parent, len, y1 - y0, fixed + s * 0.01, (y0 + y1) / 2, mid, mat, s > 0 ? Math.PI / 2 : -Math.PI / 2);
  }
  // Molduras (zócalo, riel, cornisa) sobre una pared
  function trims(parent, axis, a0, a1, fixed, s, th) {
    const len = a1 - a0, mid = (a0 + a1) / 2;
    const parts = [
      { thick: 0.1,  h: 1.2,  y: 0.6,      col: th.wain, off: 0.05 },
      { thick: 0.16, h: 0.09, y: 1.26,     col: th.rail, off: 0.08 },
      { thick: 0.3,  h: 0.26, y: WH - 0.13, col: th.rail, off: 0.15 },
      { thick: 0.16, h: 0.24, y: 0.12,     col: th.rail, off: 0.08 }
    ];
    parts.forEach(p => {
      const m = lambert(p.col);
      if (axis === 'x') box(parent, len, p.h, p.thick, mid, p.y, fixed + s * p.off, m);
      else box(parent, p.thick, p.h, len, fixed + s * p.off, p.y, mid, m);
    });
  }

  // ---------- Pintura / cuadro ----------
  function makePainting(room, item, index, total, pos, rotY, big) {
    const th = room.theme;
    const info = describeItem(room, item, index);
    const p = {
      room, item, index, total, big: !!big, title: info.title, text: info.text,
      state: 'idle', aspect: 0.8, tex: null, hover: 0, group: new THREE.Group()
    };
    const g = p.group;
    g.position.set(pos.x, PAINT_Y, pos.z); g.rotation.y = rotY; room.group.add(g);

    const isVid = item.type === 'video';
    p.imgMat = new THREE.MeshBasicMaterial({ map: placeholderTex(isVid), color: 0xffffff });
    p.img = new THREE.Mesh(planeGeo, p.imgMat); p.img.position.z = 0.062; g.add(p.img);
    p.matte = new THREE.Mesh(planeGeo, basic(0xfffaf2)); p.matte.position.z = 0.052; g.add(p.matte);
    p.frame = new THREE.Mesh(boxGeo, lambert(th.frame)); p.frame.position.z = 0; g.add(p.frame);   // marco = 1 sola malla
    p.shadow = new THREE.Mesh(planeGeo, sharedDecal(0x000000, 0.35, false)); p.shadow.position.z = -WALL_GAP + 0.015; g.add(p.shadow);
    p.wash = new THREE.Mesh(planeGeo, sharedDecal(th.glow, 0.38, true)); p.wash.position.z = -WALL_GAP + 0.02; p.wash.visible = !LOW; g.add(p.wash);
    p.hl = new THREE.Mesh(planeGeo, decalMat(0xff7ab2, 0, true)); p.hl.position.z = -WALL_GAP + 0.025; p.hl.visible = false; g.add(p.hl);
    if (!LOW) {
      p.pool = new THREE.Mesh(planeGeo, sharedDecal(th.glow, 0.32, true));
      p.pool.rotation.x = -Math.PI / 2; p.pool.position.set(0, -PAINT_Y + 0.02, 1.9); p.pool.scale.set(4.2, 4.2, 1); g.add(p.pool);
    }
    p.lamp = box(g, 0.9, 0.07, 0.12, 0, 0, 0.35, lambert(th.frame));
    p.plaque = new THREE.Mesh(planeGeo, new THREE.MeshBasicMaterial({ map: plaqueTex(p.title, room.label + ' · ' + (index + 1) + '/' + total) }));
    p.plaque.position.z = 0.03; g.add(p.plaque);

    p.img.userData.painting = p; p.matte.userData.painting = p; p.frame.userData.painting = p;
    pickables.push(p.img, p.matte, p.frame);
    paintings.push(p); room.paintings.push(p);
    layoutPainting(p, p.aspect);
    return p;
  }
  function layoutPainting(p, a) {
    p.aspect = a;
    const maxW = p.big ? 4.0 : 2.9, maxH = p.big ? 3.4 : 3.1;
    let w = maxW, h = w / a;
    if (h > maxH) { h = maxH; w = h * a; }
    p.w = w; p.h = h;
    const m = 0.16, f = 0.13;
    p.img.scale.set(w, h, 1);
    p.matte.scale.set(w + 2 * m, h + 2 * m, 1);
    const W = w + 2 * m, H = h + 2 * m;
    p.frame.scale.set(W + 2 * f, H + 2 * f, 0.1);
    p.shadow.scale.set(W + 1.6, H + 1.6, 1); p.shadow.position.x = 0.1; p.shadow.position.y = -0.1;
    p.wash.scale.set(W + 4.2, H + 4.2, 1);
    p.hl.scale.set(W + 1.0, H + 1.0, 1);
    p.lamp.position.y = H / 2 + f + 0.28;
    p.plaque.scale.set(1.7, 0.425, 1); p.plaque.position.y = -H / 2 - f - 0.42;
  }
  function describeItem(room, item, i) {
    const title = item.title || item.caption || (item.type === 'video' ? 'Un momento en video' : 'Recuerdo ' + (i + 1));
    const text = item.text || item.description || room.theme.lines[i % room.theme.lines.length];
    return { title, text };
  }
  function setPaintingTexture(p, tex, aspect) {
    p.tex = tex; p.imgMat.map = tex; p.imgMat.needsUpdate = true;
    layoutPainting(p, aspect);
    p.group.updateMatrixWorld(true);
  }
  function loadPainting(p) {
    if (p.state !== 'idle') return;
    p.state = 'loading';
    if (p.item.type === 'video') return loadVideoPoster(p);
    const img = new Image();
    img.decoding = 'async';
    let active = true;
    const cleanup = () => {
      active = false; img.onload = img.onerror = null; p.cancelLoad = null;
    };
    p.cancelLoad = () => {
      cleanup(); img.removeAttribute('src'); p.state = 'idle';
    };
    const finish = () => {
      if (!active || p.state !== 'loading') return;
      const s = Math.min(1, TEX_MAX / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(2, Math.round(img.naturalWidth * s)), h = Math.max(2, Math.round(img.naturalHeight * s));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);
      const tex = new THREE.CanvasTexture(c); tex.anisotropy = aniso;
      if (LOW) { tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; }
      cleanup(); p.state = 'ready'; setPaintingTexture(p, tex, w / h);
    };
    img.onload = () => { if (img.decode) img.decode().then(finish, finish); else finish(); };
    img.onerror = () => { if (active) { cleanup(); p.state = 'error'; } };
    img.src = p.item.src;
  }
  function loadVideoPoster(p) {
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'metadata'; v.setAttribute('playsinline', '');
    let done = false, timeout;
    const end = (ok, cancelled = false) => {
      if (done) return; done = true;
      clearTimeout(timeout); p.cancelLoad = null;
      if (!ok && p.state === 'loading') p.state = cancelled ? 'idle' : 'error';
      try { v.removeAttribute('src'); v.load(); } catch (e) { /* nada */ }
    };
    p.cancelLoad = () => end(false, true);
    v.addEventListener('loadedmetadata', () => { if (done) return; try { v.currentTime = Math.min(0.3, (v.duration || 1) / 2); } catch (e) { end(false); } });
    v.addEventListener('seeked', () => {
      if (done || p.state !== 'loading') return end(false);
      const w = v.videoWidth || 320, h = v.videoHeight || 240, s = Math.min(1, TEX_MAX / Math.max(w, h));
      const c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s);
      const g = c.getContext('2d'); g.drawImage(v, 0, 0, c.width, c.height);
      g.fillStyle = 'rgba(40,20,30,.55)'; g.beginPath(); g.arc(c.width / 2, c.height / 2, Math.min(c.width, c.height) * 0.14, 0, 7); g.fill();
      const r = Math.min(c.width, c.height) * 0.07;
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(c.width / 2 - r * .6, c.height / 2 - r); g.lineTo(c.width / 2 + r, c.height / 2); g.lineTo(c.width / 2 - r * .6, c.height / 2 + r); g.fill();
      const tex = new THREE.CanvasTexture(c); tex.anisotropy = aniso;
      if (LOW) { tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; }
      p.state = 'ready'; setPaintingTexture(p, tex, c.width / c.height); end(true);
    });
    v.addEventListener('error', () => end(false));
    timeout = setTimeout(() => end(false), 7000);
    v.src = p.item.src;
  }
  function releasePainting(p) {
    if (p.state === 'loading' && p.cancelLoad) { p.cancelLoad(); return; }
    if (p.state !== 'ready' || !p.tex) return;
    p.tex.dispose(); p.tex = null;
    p.imgMat.map = placeholderTex(p.item.type === 'video'); p.imgMat.needsUpdate = true;
    p.state = 'idle';
  }

  // ---------- Flores y decoración ----------
  const FLOWER_COLORS = [0xff7fae, 0xffc0d6, 0xfff3f7, 0xc9a7ff, 0xffb27a];
  function makeFlower(color, h) {
    const g = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, h, 5), lambert(0x4f9a5a));
    stem.position.y = h / 2; g.add(stem);
    const head = new THREE.Group(); head.position.y = h;
    const pg = makeFlower.pg || (makeFlower.pg = new THREE.SphereGeometry(0.11, 6, 4));
    const cg = makeFlower.cg || (makeFlower.cg = new THREE.SphereGeometry(0.07, 6, 5));
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2, pt = new THREE.Mesh(pg, lambert(color));
      pt.position.set(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12); pt.scale.set(1.2, 0.4, 0.7); pt.rotation.y = -a; head.add(pt);
    }
    const c = new THREE.Mesh(cg, lambert(0xffd24a)); c.position.y = 0.03; head.add(c);
    head.rotation.x = -0.25; g.add(head);
    return g;
  }
  function makePlant(parent, x, z, f) {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.3, 0.75, 10), lambert(0xe9d9cf)); pot.position.y = 0.38; g.add(pot);
    const leaf = [0x5fae6a, 0x4a9a5a, 0x73bd7b];
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34 + Math.random() * 0.1, 0), lambert(leaf[i % 3]));
      s.position.set((Math.random() - .5) * 0.45, 1.0 + Math.random() * 0.9, (Math.random() - .5) * 0.45); g.add(s);
    }
    parent.add(bake(g)); addRectCollider(f, x, z, 0.5, 0.5);
  }
  function makeVase(parent, x, z, f) {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const v = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.2, 0.9, 10), lambert(0xfff3ec)); v.position.y = 0.45; g.add(v);
    for (let i = 0; i < 9; i++) {
      const fl = makeFlower(FLOWER_COLORS[i % 5], 0.9 + Math.random() * 0.7);
      fl.position.set((Math.random() - .5) * 0.5, 0.85, (Math.random() - .5) * 0.5); fl.rotation.z = (Math.random() - .5) * 0.5; fl.rotation.x = (Math.random() - .5) * 0.5; g.add(fl);
    }
    parent.add(bake(g)); addRectCollider(f, x, z, 0.5, 0.5);
  }
  function makePumpkin(parent, x, z, f, s) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.random() * 6;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.5 * s, 12, 9), lambert(0xff8a2b)); b.scale.y = 0.8; b.position.y = 0.4 * s; g.add(b);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s, 0.08 * s, 0.22 * s, 6), lambert(0x4a7a3a)); st.position.y = 0.86 * s; g.add(st);
    const eye = lambert(0xffe08a, { emissive: 0xffc04a });
    [-0.17, 0.17].forEach(ex => { const e = new THREE.Mesh(new THREE.ConeGeometry(0.07 * s, 0.13 * s, 3), eye); e.position.set(ex * s, 0.5 * s, 0.44 * s); g.add(e); });
    const m = new THREE.Mesh(boxGeo, eye); m.scale.set(0.3 * s, 0.07 * s, 0.05); m.position.set(0, 0.3 * s, 0.47 * s); g.add(m);
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff9a3c, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false }));
    gl.scale.set(2.2 * s, 2.2 * s, 1); gl.position.set(0, 0.5 * s, 0.2); g.add(gl);
    parent.add(g); addRectCollider(f, x, z, 0.5 * s, 0.5 * s);
  }
  function makeBench(parent, x, z, f, th) {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    box(g, 2.4, 0.14, 0.8, 0, 0.5, 0, lambert(0x8a6a52));
    box(g, 2.3, 0.14, 0.7, 0, 0.64, 0, lambert(th.wain));
    [-1, 1].forEach(s => box(g, 0.12, 0.45, 0.7, s * 1.0, 0.22, 0, lambert(0x5a4030)));
    parent.add(bake(g)); addRectCollider(f, x, z, 1.25, 0.45);
  }
  function addFloaters(parent, symbols, count, sx, sz0, sz1, h, size, speed) {
    for (let i = 0; i < count; i++) {
      const sp = emojiSprite(symbols[i % symbols.length], size * (0.7 + Math.random() * 0.6));
      sp.position.set((Math.random() - .5) * sx, Math.random() * h, sz0 + Math.random() * (sz1 - sz0));
      parent.add(sp);
      floaters.push({ sp, grp: parent, h, speed: speed * (0.6 + Math.random() * 0.8), ph: Math.random() * 6.28, sway: 0.25 + Math.random() * 0.4 });
    }
  }

  // ---------- Construcción del museo ----------
  function build() {
    boxGeo = new THREE.BoxGeometry(1, 1, 1);
    planeGeo = new THREE.PlaneGeometry(1, 1);
    LOW = isTouch; TEX_MAX = isTouch ? 512 : 768;
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch, precision: isTouch ? 'mediump' : 'highp', powerPreference: 'high-performance' });
    Q.max = Math.min(window.devicePixelRatio || 1, isTouch ? 1.25 : 1.75);
    Q.cur = isTouch ? Math.min(Q.max, 1.0) : Q.max;
    if (isTouch) Q.min = 0.6;
    renderer.setPixelRatio(Q.cur);
    aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1);
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1020);
    scene.fog = new THREE.Fog(0x2b1a33, 24, 70);
    camera = new THREE.PerspectiveCamera(68, 1, 0.2, 95);
    camera.rotation.order = 'YXZ';
    clock = new THREE.Clock();
    raycaster = new THREE.Raycaster(); ndc = new THREE.Vector2();

    scene.add(new THREE.HemisphereLight(0xfff2f7, 0xb58aa5, 1.05));
    const dl = new THREE.DirectionalLight(0xffffff, 0.45); dl.position.set(3, 8, 5); scene.add(dl);

    // Salas: primero "Nuestros recuerdos" (las fotos que antes estaban en la página), luego cada álbum de data.js
    const entries = [];
    if (typeof memories !== 'undefined' && memories.length) {
      entries.push(['recuerdos', {
        title: 'Nuestros recuerdos',
        items: memories.map(m => ({ type: m.video ? 'video' : 'image', src: m.video || m.image, title: m.title, text: m.text }))
      }]);
    }
    if (typeof albums !== 'undefined') Object.keys(albums).forEach(id => entries.push([id, albums[id]]));
    const used = entries.slice(0, 4);   // el hall tiene 4 puertas
    buildHall(used.length);
    used.forEach((e, i) => buildRoom(e[0], e[1], i));
    buildMapBase();
    scene.updateMatrixWorld(true);
    scene.autoUpdate = false;           // la escena es estática: no recalcular matrices cada frame
    rayTargets = pickables.concat(occluders);
    resize();
    try { renderer.compile(scene, camera); } catch (er) { /* nada */ }
  }

  function buildHall(roomCount) {
    const hall = new THREE.Group(); scene.add(hall); hallGroup = hall;
    const f0 = { ox: 0, oz: 0, theta: 0 };
    const th = { wall: 0xf7e4ea, wain: 0xc99ab2, rail: 0xe2bb5a, ceil: 0xfff6f1 };
    const doors = {};
    DIRS.forEach((d, i) => { doors[d] = i < roomCount; });

    // piso mármol + techo
    plane(hall, HALL * 2, HALL * 2, 0, 0, 0, new THREE.MeshLambertMaterial({ map: hallFloorTex(), color: 0xffffff }), 0, -Math.PI / 2);
    plane(hall, HALL * 2, HALL * 2, 0, WH, 0, lambert(th.ceil), 0, Math.PI / 2);

    // paredes
    DIRS.forEach(d => {
      const di = DIR_INFO[d], horiz = di.nz !== 0, fixed = (HALL + T / 2) * (horiz ? di.nz : di.nx);
      const inner = (horiz ? di.nz : di.nx) * HALL, s = -(horiz ? di.nz : di.nx);
      const segs = doors[d] ? [[-(HALL + T), -DOOR_W / 2], [DOOR_W / 2, HALL + T]] : [[-(HALL + T), HALL + T]];
      segs.forEach(sg => {
        const len = sg[1] - sg[0], mid = (sg[0] + sg[1]) / 2;
        if (horiz) { box(hall, len, WH, T, mid, WH / 2, fixed, lambert(th.wall), true); addRectCollider(f0, mid, fixed, len / 2, T / 2); }
        else { box(hall, T, WH, len, fixed, WH / 2, mid, lambert(th.wall), true); addRectCollider(f0, fixed, mid, T / 2, len / 2); }
        const a0 = Math.max(sg[0], -HALL), a1 = Math.min(sg[1], HALL);
        wallFace(hall, horiz ? 'x' : 'z', a0, a1, inner, s, th.wall);
        trims(hall, horiz ? 'x' : 'z', a0, a1, inner, s, th);
        // ventanales
        const wn = (a1 - a0) > 12 ? [-6.5, 0, 6.5] : [(a0 + a1) / 2];
        wn.forEach(al => {
          const wm = winMat || (winMat = new THREE.MeshBasicMaterial({ map: windowTex(), transparent: true }));
          const rot = horiz ? (s > 0 ? 0 : Math.PI) : (s > 0 ? Math.PI / 2 : -Math.PI / 2);
          const px = horiz ? al : inner + s * 0.03, pz = horiz ? inner + s * 0.03 : al;
          plane(hall, 2.2, 4.4, px, 3.4, pz, wm, rot);
        });
      });
      if (doors[d]) { // dintel sobre la puerta
        const hz = (WH - DOOR_H);
        if (horiz) box(hall, DOOR_W, hz, T, 0, DOOR_H + hz / 2, fixed, lambert(th.wall), true);
        else box(hall, T, hz, DOOR_W, fixed, DOOR_H + hz / 2, 0, lambert(th.wall), true);
      }
    });

    // jardín central
    colliders.push({ c: true, x: 0, z: 0, r: 2.95 });
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.9, 0.6, 40), lambert(0xeadad2)); ring.position.y = 0.3; hall.add(ring);
    const gold = new THREE.Mesh(new THREE.TorusGeometry(2.72, 0.07, 6, 48), lambert(0xe2bb5a)); gold.rotation.x = Math.PI / 2; gold.position.y = 0.62; hall.add(gold);
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.55, 0.06, 36), lambert(0x6a8a56)); soil.position.y = 0.6; hall.add(soil);
    const garden = new THREE.Group();
    for (let i = 0; i < 34; i++) {
      const a = Math.random() * Math.PI * 2, r = 1.0 + Math.random() * 1.45;
      const fl = makeFlower(FLOWER_COLORS[i % 5], 0.35 + Math.random() * 0.55);
      fl.position.set(Math.cos(a) * r, 0.62, Math.sin(a) * r); fl.rotation.y = Math.random() * 6; garden.add(fl);
    }
    hall.add(bake(garden));             // 34 flores = 1 sola malla
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 1.9, 20), lambert(0xfdf3ee)); ped.position.y = 1.45; hall.add(ped);
    const pr = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 6, 24), lambert(0xe2bb5a)); pr.rotation.x = Math.PI / 2; pr.position.y = 2.35; hall.add(pr);

    const hs = new THREE.Shape();
    hs.moveTo(0.25, 0.25); hs.bezierCurveTo(0.25, 0.25, 0.2, 0, 0, 0); hs.bezierCurveTo(-0.3, 0, -0.3, 0.35, -0.3, 0.35);
    hs.bezierCurveTo(-0.3, 0.55, -0.1, 0.77, 0.25, 0.95); hs.bezierCurveTo(0.6, 0.77, 0.8, 0.55, 0.8, 0.35);
    hs.bezierCurveTo(0.8, 0.35, 0.8, 0, 0.5, 0); hs.bezierCurveTo(0.35, 0, 0.25, 0.25, 0.25, 0.25);
    const hg = new THREE.ExtrudeGeometry(hs, { depth: 0.25, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.06, bevelSegments: 3 });
    hg.center(); hg.rotateZ(Math.PI);
    heart = new THREE.Mesh(hg, new THREE.MeshLambertMaterial({ color: 0xff5f9e, emissive: 0xc2336f }));
    heart.scale.set(1.5, 1.5, 1.5); heart.position.y = 3.2; hall.add(heart);
    heartGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff7ab2, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false }));
    heartGlow.scale.set(4.2, 4.2, 1); heartGlow.position.y = 3.2; hall.add(heartGlow);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, WH, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffc2dc, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = WH / 2; hall.add(beam);

    // lámpara colgante
    const ch = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.06, 6, 40), lambert(0xe2bb5a)); ch.rotation.x = Math.PI / 2; ch.position.y = 5.5; hall.add(ch);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2, bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), basic(0xfff0c8));
      bulb.position.set(Math.cos(a) * 2.4, 5.5, Math.sin(a) * 2.4); hall.add(bulb);
      const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffe6b0, transparent: true, opacity: .6, blending: THREE.AdditiveBlending, depthWrite: false }));
      gl.scale.set(0.9, 0.9, 1); gl.position.copy(bulb.position); hall.add(gl);
    }
    [0, 1, 2].forEach(i => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, WH - 5.5, 4), lambert(0xe2bb5a)); c.position.set(Math.cos(i * 2.094) * 2.4, 5.5 + (WH - 5.5) / 2, Math.sin(i * 2.094) * 2.4); hall.add(c); });

    // bancas y plantas del hall
    [[-8, 8], [8, 8]].forEach(p => makePlant(hall, p[0], p[1], f0));
    [[-8, -8], [8, -8]].forEach(p => makeVase(hall, p[0], p[1], f0));
    addFloaters(hall, ['🌸', '💗', '🤍', '✨'], (LOW ? 6 : 16), HALL * 1.9, -HALL * 0.95, HALL * 0.95, WH, 0.34, 0.25);
  }

  function buildRoom(id, album, idx) {
    const dir = DIRS[idx], di = DIR_INFO[dir];
    const theme = themeFor(id, idx);
    const items = (album.items || []).slice();
    const n = items.length;
    const back = n >= 3 ? 1 : 0;
    const L = Math.ceil((n - back) / 2), R = n - back - L, M = Math.max(L, R, 1);
    const D = ZL0 + (M - 1) * SLOT + 3.8 + (back ? 1.4 : 0);
    const f = { ox: di.ox, oz: di.oz, theta: di.theta };
    const g = new THREE.Group(); g.position.set(di.ox, 0, di.oz); g.rotation.y = di.theta; scene.add(g);
    const texts = roomTexts(id, album);
    const room = {
      id, album, theme, f, D, group: g, paintings: [], label: 'Sala ' + (ROMAN[idx] || idx + 1),
      title: album.title || ('Sala ' + (idx + 1)), sub: texts.sub, desc: texts.desc, idx
    };
    rooms.push(room);
    const hw = ROOM_W / 2;

    // piso, alfombra y techo
    const ft = parquetTex(theme.floor[0], theme.floor[1]); ft.repeat.set(ROOM_W / 4, (D + T) / 4);
    plane(g, ROOM_W, D + T, 0, 0, (D - T) / 2, new THREE.MeshLambertMaterial({ map: ft }), 0, -Math.PI / 2);
    plane(g, 2.8, D - 1.2, 0, 0.012, D / 2 + 0.1, new THREE.MeshLambertMaterial({ map: carpetTex(theme.carpet[0], theme.carpet[1]), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), 0, -Math.PI / 2);
    plane(g, ROOM_W, D + T, 0, WH, (D - T) / 2, lambert(theme.ceil), 0, Math.PI / 2);
    for (let z = 3; z < D - 1; z += 6) { // luminarias de techo
      plane(g, 2.2, 0.55, 0, WH - 0.02, z, basic(0xfff6e0), 0, Math.PI / 2);
      if (!LOW) { const gl = new THREE.Mesh(planeGeo, sharedDecal(theme.glow, 0.35, true)); gl.rotation.x = -Math.PI / 2; gl.position.set(0, 0.03, z); gl.scale.set(5, 5, 1); g.add(gl); }
    }

    // paredes
    const wmat = lambert(theme.wall);
    box(g, T, WH, D + 2 * T, -(hw + T / 2), WH / 2, D / 2, wmat, true); addRectCollider(f, -(hw + T / 2), D / 2, T / 2, D / 2 + T);
    box(g, T, WH, D + 2 * T, (hw + T / 2), WH / 2, D / 2, wmat, true); addRectCollider(f, (hw + T / 2), D / 2, T / 2, D / 2 + T);
    box(g, ROOM_W + 2 * T, WH, T, 0, WH / 2, D + T / 2, wmat, true); addRectCollider(f, 0, D + T / 2, hw + T, T / 2);
    wallFace(g, 'z', 0, D, -hw, 1, theme.wall); trims(g, 'z', 0, D, -hw, 1, theme);
    wallFace(g, 'z', 0, D, hw, -1, theme.wall); trims(g, 'z', 0, D, hw, -1, theme);
    wallFace(g, 'x', -hw, hw, D, -1, theme.wall); trims(g, 'x', -hw, hw, D, -1, theme);
    // pared de entrada (lado sala)
    [[-hw, -DOOR_W / 2], [DOOR_W / 2, hw]].forEach(sg => { wallFace(g, 'x', sg[0], sg[1], 0, 1, theme.wall); trims(g, 'x', sg[0], sg[1], 0, 1, theme); });
    wallFace(g, 'x', -DOOR_W / 2, DOOR_W / 2, 0, 1, theme.wall, DOOR_H, WH - 0.25);
    box(g, DOOR_W, WH - DOOR_H, 0.2, 0, DOOR_H + (WH - DOOR_H) / 2, 0.1, wmat);

    // marco de la puerta
    const gm = lambert(0xe2bb5a);
    [-1, 1].forEach(s => box(g, 0.3, DOOR_H, T + 0.1, s * (DOOR_W / 2 + 0.15), DOOR_H / 2, -T / 2, gm));
    box(g, DOOR_W + 0.6, 0.3, T + 0.1, 0, DOOR_H + 0.15, -T / 2, gm);
    // carteles de puerta (lado hall y lado sala)
    const sigT = signTex(theme, room.label, room.title, room.sub);
    const sm = new THREE.MeshBasicMaterial({ map: sigT, transparent: true });
    plane(g, 5.2, 1.3, 0, 5.55, -T - 0.04, sm, Math.PI);
    plane(g, 5.2, 1.3, 0, 5.55, 0.24, sm, 0);

    // cartel de texto de la sala (junto a la puerta, pared izquierda)
    const wt = wallTextTex(theme, room.label, room.title, room.sub, room.desc);
    plane(g, 2.7, 3.6, -hw + 0.19, 3.1, 2.3, new THREE.MeshBasicMaterial({ map: wt }), Math.PI / 2);

    // cuadros: pared izquierda → fondo → pared derecha
    const zs = i => ZL0 + i * SLOT;
    let k = 0;
    for (let i = 0; i < L; i++) { makePainting(room, items[k], k, n, { x: -hw + WALL_GAP, z: zs(i) }, Math.PI / 2, false); k++; }
    if (back) { makePainting(room, items[k], k, n, { x: 0, z: D - WALL_GAP }, Math.PI, true); k++; }
    for (let j = 0; j < R; j++) { makePainting(room, items[k], k, n, { x: hw - WALL_GAP, z: zs(M - 1 - j) }, -Math.PI / 2, false); k++; }

    // props por tema
    const bz = [];
    for (let z = 7; z < D - 6; z += 9.2) bz.push(z);
    bz.forEach(z => makeBench(g, 0, z, f, theme));
    if (id === 'me_encanta') {
      [[hw - 1, 1.2], [-hw + 1, D - 1.2], [hw - 1, D - 1.2]].forEach(p => makeVase(g, p[0], p[1], f));
    } else if (id === 'mas_momentos') {
      [[hw - 1.2, 1.4, 1.1], [-hw + 1.2, D - 1.4, 1.2], [hw - 1.2, D - 1.4, 0.9]].forEach(p => makePumpkin(g, p[0], p[1], f, p[2]));
      makePumpkin(g, -hw + 1.3, 7.9, f, 0.8);
    } else {
      [[hw - 1, 1.2], [-hw + 1, D - 1.2], [hw - 1, D - 1.2]].forEach(p => makePlant(g, p[0], p[1], f));
    }
    addFloaters(g, theme.floaters, Math.min(LOW ? 6 : 16, 5 + Math.round(D / 4)), ROOM_W - 1, 0.5, D - 0.5, WH, id === 'mas_momentos' ? 0.5 : 0.34, 0.22);
    room.rect = { x1: -hw, x2: hw, z1: 0, z2: D };
  }

  // ---------- Minimapa ----------
  function buildMapBase() {
    let minX = -HALL - T, maxX = HALL + T, minZ = -HALL - T, maxZ = HALL + T;
    const pts = [];
    rooms.forEach(r => {
      [[-ROOM_W / 2, 0], [ROOM_W / 2, 0], [ROOM_W / 2, r.D + T], [-ROOM_W / 2, r.D + T]].forEach(p => pts.push(toWorld(r.f, p[0], p[1])));
    });
    pts.forEach(p => { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); });
    const S = 256, pad = 14, sc = (S - pad * 2) / Math.max(maxX - minX, maxZ - minZ);
    const ox = (S - (maxX - minX) * sc) / 2 - minX * sc, oz = (S - (maxZ - minZ) * sc) / 2 - minZ * sc;
    mapInfo = { sc, ox, oz, S };
    mapBase = document.createElement('canvas'); mapBase.width = mapBase.height = S;
    const g = mapBase.getContext('2d');
    const rect = (x1, z1, x2, z2, col) => { g.fillStyle = col; g.fillRect(x1 * sc + ox, z1 * sc + oz, (x2 - x1) * sc, (z2 - z1) * sc); };
    rect(-HALL, -HALL, HALL, HALL, '#f4c9da');
    rooms.forEach(r => {
      const a = toWorld(r.f, -ROOM_W / 2, 0), b = toWorld(r.f, ROOM_W / 2, r.D);
      rect(Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z), '#' + new THREE.Color(r.theme.wain).getHexString());
    });
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3; g.strokeRect(-HALL * sc + ox, -HALL * sc + oz, HALL * 2 * sc, HALL * 2 * sc);
    g.font = '22px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('💗', ox, oz);
    rooms.forEach(r => { const c = toWorld(r.f, 0, r.D / 2); g.fillText(r.theme.icon, c.x * sc + ox, c.z * sc + oz); });
  }
  function drawMap() {
    const c = ui.map, g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(mapBase, 0, 0, c.width, c.height);
    const k = c.width / mapInfo.S, px = (view.x * mapInfo.sc + mapInfo.ox) * k, pz = (view.z * mapInfo.sc + mapInfo.oz) * k;
    g.save(); g.translate(px, pz); g.rotate(-view.yaw);
    g.fillStyle = '#fff'; g.strokeStyle = '#c2336f'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 7); g.lineTo(0, 3); g.lineTo(-6, 7); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }

  // ---------- Interfaz ----------
  function ensureDOM() {
    if (root) return;
    root = document.createElement('div'); root.className = 'museo'; root.id = 'museo';
    root.innerHTML = `
      <canvas class="museo-canvas" id="museoCanvas" tabindex="0"></canvas>
      <div class="museo-hud" id="museoHud">
        <button class="museo-exit" id="museoExit" type="button">✕ Salir del museo</button>
        <div class="museo-room" id="museoRoom">Hall principal</div>
        <canvas class="museo-map" id="museoMap" width="256" height="256"></canvas>
        <div class="museo-reticle" id="museoReticle"></div>
        <div class="museo-roomcard" id="museoCard"></div>
        <div class="museo-hint" id="museoHint"></div>
        <div class="museo-joy" id="museoJoy"><i id="museoJoyKnob"></i></div>
      </div>
      <div class="museo-start" id="museoStart">
        <div class="museo-start-card">
          <div class="ms-icon">🏛️</div>
          <h2>Museo de nuestros recuerdos</h2>
          <p class="ms-sub">Un lugar hecho solo para ti, mi niña hermosa. Cada sala es un álbum y cada cuadro guarda un momento nuestro.</p>
          <div class="ms-tips t-pc">
            <div class="ms-tip"><b>🖱️</b><span>Haz clic en la pared o el piso para mirar con el mouse (Esc lo suelta). También puedes arrastrar.</span></div>
            <div class="ms-tip"><b>⌨️</b><span>Camina con W A S D o las flechas, o con la rueda del mouse.</span></div>
            <div class="ms-tip"><b>🖼️</b><span>Haz clic en un cuadro para verlo de cerca y leer su historia.</span></div>
          </div>
          <div class="ms-tips t-touch">
            <div class="ms-tip"><b>🖐️</b><span>Arrastra la pantalla para mirar a tu alrededor.</span></div>
            <div class="ms-tip"><b>🕹️</b><span>Usa el joystick para caminar.</span></div>
            <div class="ms-tip"><b>👆</b><span>Toca un cuadro para verlo de cerca y leer su historia.</span></div>
          </div>
          <button class="btn" id="museoEnter" type="button" disabled>Preparando el museo…</button>
          <div class="ms-load" id="museoLoad"></div>
          <button class="ms-back" id="museoBack" type="button">Volver</button>
        </div>
      </div>
      <div class="museo-detail" id="museoDetail">
        <div class="md-card">
          <button class="md-close" id="mdClose" type="button" aria-label="Cerrar">✕</button>
          <div class="md-media" id="mdMedia"></div>
          <div class="md-body">
            <div class="md-eyebrow" id="mdEyebrow"></div>
            <h3 class="md-title" id="mdTitle"></h3>
            <div class="md-sep"></div>
            <p class="md-text" id="mdText"></p>
            <div class="md-nav">
              <button id="mdPrev" type="button">‹ Anterior</button>
              <span class="md-count" id="mdCount"></span>
              <button id="mdNext" type="button">Siguiente ›</button>
            </div>
          </div>
        </div>
      </div>`;
    document.body.appendChild(root);
    const $ = id => root.querySelector('#' + id);
    canvas = $('museoCanvas');
    ui = {
      hud: $('museoHud'), exit: $('museoExit'), room: $('museoRoom'), map: $('museoMap'), reticle: $('museoReticle'),
      card: $('museoCard'), hint: $('museoHint'), joy: $('museoJoy'), knob: $('museoJoyKnob'),
      start: $('museoStart'), enter: $('museoEnter'), load: $('museoLoad'), back: $('museoBack'),
      detail: $('museoDetail'), media: $('mdMedia'), eyebrow: $('mdEyebrow'), title: $('mdTitle'), text: $('mdText'),
      prev: $('mdPrev'), next: $('mdNext'), count: $('mdCount'), close: $('mdClose')
    };
    isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || (window.matchMedia && matchMedia('(pointer:coarse)').matches);
    if (isTouch) root.classList.add('touch');

    ui.exit.addEventListener('click', closeMuseum);
    ui.back.addEventListener('click', closeMuseum);
    ui.close.addEventListener('click', closeDetail);
    ui.detail.addEventListener('click', e => { if (e.target === ui.detail) closeDetail(); });
    ui.prev.addEventListener('click', () => stepDetail(-1));
    ui.next.addEventListener('click', () => stepDetail(1));
    ui.enter.addEventListener('click', startTour);
    window.addEventListener('resize', () => { if (built) resize(); });
    if (window.ResizeObserver) new ResizeObserver(() => { if (built && root.classList.contains('open')) resize(); }).observe(root);
    window.addEventListener('orientationchange', () => setTimeout(() => { if (built) resize(); }, 250));
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => keys.clear());
    setupPointer();
  }

  function say(msg, ms) {
    ui.hint.textContent = msg; ui.hint.classList.add('show');
    clearTimeout(hintTimer); hintTimer = setTimeout(() => ui.hint.classList.remove('show'), ms || 2600);
  }
  function showRoomCard(room) {
    ui.card.innerHTML = '<small>' + room.label + ' · ' + room.sub + '</small><h4>' + room.title + '</h4><p>' + room.desc + '</p>';
    ui.card.classList.add('show');
    clearTimeout(cardTimer); cardTimer = setTimeout(() => ui.card.classList.remove('show'), LOW ? 5500 : 9000);
  }

  // ---------- Entradas (mouse / touch / teclado) ----------
  function tryLock() {
    if (!running || locked || !canvas.requestPointerLock || plock) return;
    try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (er) { /* nada */ }
  }
  function setupPointer() {
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('pointerdown', e => {
      if (locked || ui.detail.classList.contains('open')) return;
      if (plock) { if (e.button === 0) openCenter(); return; }   // con el mouse "atrapado": clic = abrir el cuadro de la mira
      if (look.id !== null) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      look.id = e.pointerId; look.sx = look.lx = e.clientX; look.sy = look.ly = e.clientY; look.t0 = performance.now(); look.moved = false;
      try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* nada */ }
      canvas.classList.add('drag');
    });
    canvas.addEventListener('pointermove', e => {
      if (e.pointerId === look.id) {
        const dx = e.clientX - look.lx, dy = e.clientY - look.ly;
        look.lx = e.clientX; look.ly = e.clientY;
        if (Math.hypot(e.clientX - look.sx, e.clientY - look.sy) > 7) look.moved = true;
        const sens = e.pointerType === 'mouse' ? 0.0042 : 0.0046;
        if (!locked) { view.yaw += dx * sens; view.pitch = clamp(view.pitch + dy * sens, -1.0, 1.0); }
      } else if (e.pointerType === 'mouse' && look.id === null && !plock) {
        hoverPos = { x: e.clientX, y: e.clientY };   // se procesa 1 vez por frame
      }
    });
    const end = e => {
      if (e.pointerId !== look.id) return;
      look.id = null; canvas.classList.remove('drag');
      if (!look.moved && performance.now() - look.t0 < 500 && e.type === 'pointerup') {
        const handled = onTap(e.clientX, e.clientY);
        if (!handled && e.pointerType === 'mouse') tryLock();
      }
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);

    // mouse atrapado (pointer lock): mirar como en un juego en primera persona
    document.addEventListener('mousemove', e => {
      if (!plock || locked || !running || ui.detail.classList.contains('open')) return;
      if (Math.abs(e.movementX) > 250 || Math.abs(e.movementY) > 250) return;
      view.yaw -= e.movementX * 0.0024;
      view.pitch = clamp(view.pitch - e.movementY * 0.0024, -1.15, 1.15);
    });
    document.addEventListener('pointerlockchange', () => {
      plock = document.pointerLockElement === canvas;
      if (!root) return;
      root.classList.toggle('plock', plock); canvas.classList.toggle('locked', plock);
      if (plock) { hoverPos = null; canvas.classList.remove('point'); paintings.forEach(p => { p.hoverT = 0; }); }
      else if (running && !ui.detail.classList.contains('open')) say('Mouse libre · haz clic para volver a mirar con él', 2400);
    });

    // rueda del mouse = caminar
    canvas.addEventListener('wheel', e => {
      if (!running || locked || ui.detail.classList.contains('open')) return;
      e.preventDefault();
      const d = clamp(-e.deltaY * (e.deltaMode === 1 ? 0.4 : 0.012), -1.6, 1.6);
      view.x += -Math.sin(view.yaw) * d; view.z += -Math.cos(view.yaw) * d; view.bob += Math.abs(d) * 2;
      resolve();
    }, { passive: false });

    // joystick
    const base = ui.joy;
    const setJoy = e => {
      const r = base.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2);
      const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; }
      joy.x = dx; joy.y = dy; ui.knob.style.transform = 'translate(' + dx * 36 + 'px,' + dy * 36 + 'px)';
    };
    base.addEventListener('pointerdown', e => { joy.id = e.pointerId; try { base.setPointerCapture(e.pointerId); } catch (er) { /* nada */ } setJoy(e); e.preventDefault(); });
    base.addEventListener('pointermove', e => { if (e.pointerId === joy.id) setJoy(e); });
    const jend = e => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; ui.knob.style.transform = ''; };
    base.addEventListener('pointerup', jend); base.addEventListener('pointercancel', jend); base.addEventListener('lostpointercapture', jend);
  }
  function onKeyDown(e) {
    if (!root || !root.classList.contains('open')) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') {
      if (ui.detail.classList.contains('open')) closeDetail(); else closeMuseum();
      return;
    }
    if (ui.detail.classList.contains('open')) {
      if (k === 'arrowright') stepDetail(1); else if (k === 'arrowleft') stepDetail(-1);
      return;
    }
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(k)) { keys.add(k); e.preventDefault(); }
    if ((k === 'e' || k === 'enter' || k === ' ') && lookTarget && running) { e.preventDefault(); openDetail(lookTarget.p); }
  }

  // ---------- Interacción con cuadros ----------
  function castAt(x, y) {
    if (!crect) crect = canvas.getBoundingClientRect();
    const r = crect;
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(rayTargets, false);
    if (!hits.length) return null;
    const p = hits[0].object.userData.painting;
    return p ? { p, d: hits[0].distance } : null;
  }
  function castCenter() {
    if (!crect) crect = canvas.getBoundingClientRect();
    return castAt(crect.left + crect.width / 2, crect.top + crect.height / 2);
  }
  function onTap(x, y) {
    if (!running || locked) return false;
    const h = castAt(x, y);
    if (!h) return false;
    if (h.d <= REACH) openDetail(h.p);
    else glideTo(h.p, () => openDetail(h.p));
    return true;
  }
  function openCenter() {
    if (!running || locked) return;
    const h = castCenter();
    if (!h) return;
    if (h.d <= REACH) openDetail(h.p); else glideTo(h.p, () => openDetail(h.p));
  }
  function hoverNow() {
    const pos = hoverPos; hoverPos = null;
    if (!pos || !running || plock) return;
    const h = castAt(pos.x, pos.y);
    canvas.classList.toggle('point', !!h);
    paintings.forEach(p => { p.hoverT = (h && h.p === p) ? 1 : 0; });
  }
  function paintingFrame(p) {
    p.group.updateMatrixWorld(true);
    const pos = new THREE.Vector3(); p.group.getWorldPosition(pos);
    const q = new THREE.Quaternion(); p.group.getWorldQuaternion(q);
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    return { x: pos.x, z: pos.z, nx: n.x, nz: n.z };
  }
  function viewSpot(p) {
    const fr = paintingFrame(p);
    const vf = camera.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect);
    const need = Math.max((p.w + 1.0) / (2 * Math.tan(hf / 2)), (p.h + 1.8) / (2 * Math.tan(vf / 2)));
    const dist = clamp(Math.max(p.big ? 4.2 : 3.6, need), 3.2, 6.3);
    return { x: fr.x + fr.nx * dist, z: fr.z + fr.nz * dist, yaw: Math.atan2(fr.nx, fr.nz) };
  }
  function angDiff(a, b) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }
  function glideTo(p, done) {
    const s = viewSpot(p), dist = Math.hypot(s.x - view.x, s.z - view.z);
    tween = { t: 0, dur: clamp(dist / 9, 0.7, 1.8), x0: view.x, z0: view.z, y0: view.yaw, p0: view.pitch, x1: s.x, z1: s.z, dy: angDiff(view.yaw, s.yaw), p1: LOOK_UP, done };
    locked = true;
  }
  function openDetail(p) {
    detailPainting = p;
    if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (er) { /* nada */ } }
    const it = p.item;
    ui.media.innerHTML = '';
    let el;
    if (it.type === 'video') { el = document.createElement('video'); el.controls = true; el.playsInline = true; el.setAttribute('playsinline', ''); el.autoplay = true; el.src = it.src; }
    else { el = document.createElement('img'); el.alt = p.title; el.decoding = 'async'; el.src = it.src; }
    ui.media.appendChild(el);
    ui.eyebrow.textContent = p.room.label + ' · ' + p.room.title;
    ui.title.textContent = p.title;
    ui.text.textContent = p.text;
    ui.count.textContent = (p.index + 1) + ' / ' + p.total;
    ui.prev.disabled = p.index === 0; ui.next.disabled = p.index === p.total - 1;
    ui.detail.classList.add('open');
    joy.x = joy.y = 0; keys.clear();
  }
  function closeDetail() {
    ui.detail.classList.remove('open');
    const v = ui.media.querySelector('video'); if (v) v.pause();
    ui.media.innerHTML = '';
    if (detailPainting) { const s = viewSpot(detailPainting); view.x = s.x; view.z = s.z; view.yaw = s.yaw; view.pitch = LOOK_UP; }
    detailPainting = null;
  }
  function stepDetail(d) {
    if (!detailPainting) return;
    const list = detailPainting.room.paintings, np = list[detailPainting.index + d];
    if (np) { const v = ui.media.querySelector('video'); if (v) v.pause(); openDetail(np); }
  }

  // ---------- Bucle principal ----------
  function applyRatio() {
    const w = root.clientWidth || window.innerWidth, h = root.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Q.cur); renderer.setSize(w, h, false);
  }
  function resize() {
    if (!renderer || !root) return;
    const w = root.clientWidth, h = root.clientHeight;
    if (w < 2 || h < 2) return;
    applyRatio();
    const asp = w / h;
    camera.aspect = asp;
    // en pantalla vertical el FOV vertical debe crecer para tener ~72° de campo horizontal
    camera.fov = asp >= 1 ? 66 : clamp(2 * Math.atan(Math.tan(36 * Math.PI / 180) / asp) * 180 / Math.PI, 66, 96);
    camera.updateProjectionMatrix();
    crect = canvas.getBoundingClientRect();
  }
  // Resolución adaptable: si el equipo va lento baja la nitidez un poco; si sobra, la vuelve a subir
  function adapt(raw) {
    if (raw > 0.25) return;
    qAcc += raw; qN++; if (qN < 40) return;
    const avg = qAcc / qN; qAcc = 0; qN = 0; qSinceUp++;
    if (qWarm > 0) { qWarm--; return; }
    let r = Q.cur;
    if (avg > 0.024 && r > Q.min) { r = Math.max(Q.min, r - 0.15); if (qSinceUp < 6) Q.max = Math.max(Q.min, r); }
    else if (avg < 0.0185 && r < Q.max) { r = Math.min(Q.max, r + 0.1); qSinceUp = 0; }
    if (Math.abs(r - Q.cur) > 0.01) { Q.cur = r; applyRatio(); }
  }
  // Solo se dibuja el hall + la sala donde estás (+ la de enfrente si se ve por la puerta)
  function updateVisibility() {
    if (hallGroup) hallGroup.visible = true;
    const ri = currentRoom;
    if (ri < 0 || !rooms[ri]) { rooms.forEach(r => { r.group.visible = true; }); return; }
    const l = toLocal(rooms[ri].f, view.x, view.z), all = l.z < 3.5, opp = (ri + 2) % 4;
    rooms.forEach((r, i) => { r.group.visible = all || i === ri || (i === opp && Math.abs(l.x) < 3.6); });
  }
  function resolve() {
    const R = PLAYER_R;
    for (let it = 0; it < 3; it++) {
      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i];
        if (c.c) {
          const dx = view.x - c.x, dz = view.z - c.z, d = Math.hypot(dx, dz), m = c.r + R;
          if (d < m && d > 1e-6) { view.x = c.x + dx / d * m; view.z = c.z + dz / d * m; }
          continue;
        }
        const cx = clamp(view.x, c.x1, c.x2), cz = clamp(view.z, c.z1, c.z2);
        const dx = view.x - cx, dz = view.z - cz, d2 = dx * dx + dz * dz;
        if (d2 < R * R) {
          if (d2 > 1e-8) { const d = Math.sqrt(d2); view.x = cx + dx / d * R; view.z = cz + dz / d * R; }
          else {
            const l = view.x - c.x1, r = c.x2 - view.x, t = view.z - c.z1, b = c.z2 - view.z, mn = Math.min(l, r, t, b);
            if (mn === l) view.x = c.x1 - R; else if (mn === r) view.x = c.x2 + R; else if (mn === t) view.z = c.z1 - R; else view.z = c.z2 + R;
          }
        }
      }
    }
  }
  function roomAt(x, z) {
    if (Math.abs(x) < HALL && Math.abs(z) < HALL) return -1;
    for (let i = 0; i < rooms.length; i++) {
      const r = rooms[i], l = toLocal(r.f, x, z);
      if (Math.abs(l.x) < ROOM_W / 2 && l.z > -T && l.z < r.D + T) return i;
    }
    return currentRoom;
  }
  function frame() {
    raf = requestAnimationFrame(frame);
    const raw = clock.getDelta(), dt = Math.min(raw, 0.05), t = clock.elapsedTime;
    if (ui.detail.classList.contains('open')) return;   // el detalle tapa todo: no gastamos GPU
    adapt(raw);

    if (tween) {
      tween.t += dt; const k = clamp(tween.t / tween.dur, 0, 1), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      view.x = tween.x0 + (tween.x1 - tween.x0) * e; view.z = tween.z0 + (tween.z1 - tween.z0) * e;
      view.yaw = tween.y0 + tween.dy * e; view.pitch = tween.p0 + (tween.p1 - tween.p0) * e;
      if (k >= 1) { const d = tween.done; tween = null; locked = false; if (d) d(); }
    } else {
      let f = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - joyCurve(joy.y);
      let s = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0) + joyCurve(joy.x);
      if (keys.has('arrowleft')) view.yaw += 1.8 * dt;
      if (keys.has('arrowright')) view.yaw -= 1.8 * dt;
      { const g = Math.hypot(f, s); if (g > 1) { f /= g; s /= g; } }
      const k = Math.min(1, dt * 11); mv.f += (f - mv.f) * k; mv.s += (s - mv.s) * k;   // aceleración suave
      f = mv.f; s = mv.s;
      const m = Math.hypot(f, s);
      const spd = (isTouch ? 3.2 : 3.8) * (keys.has('shift') ? 1.6 : 1);
      if (m > 0.02) {
        view.x += (-Math.sin(view.yaw) * f + Math.cos(view.yaw) * s) * spd * dt;
        view.z += (-Math.cos(view.yaw) * f - Math.sin(view.yaw) * s) * spd * dt;
        view.bob += dt * 9 * Math.min(1, m);
      }
      resolve();
    }
    camera.position.set(view.x, EYE + Math.sin(view.bob) * (LOW ? 0.01 : 0.022), view.z);
    camera.rotation.set(view.pitch, view.yaw, 0);

    // animaciones (la escena es estática: solo actualizamos matrices de lo que se mueve)
    if (heart) {
      heart.rotation.y += dt * 0.7; heart.position.y = 3.2 + Math.sin(t * 1.6) * 0.1; heartGlow.position.y = heart.position.y;
      heartGlow.material.opacity = 0.65 + Math.sin(t * 2.2) * 0.15;
      heart.updateMatrixWorld(); heartGlow.updateMatrixWorld();
    }
    for (let i = 0; i < floaters.length; i++) {
      const o = floaters[i]; if (!o.grp.visible) continue;
      o.sp.position.y -= o.speed * dt; o.sp.position.x += Math.sin(t * 0.8 + o.ph) * o.sway * dt;
      if (o.sp.position.y < 0.1) o.sp.position.y = o.h - 0.2;
      o.sp.updateMatrixWorld();
    }
    for (let i = 0; i < paintings.length; i++) {
      const p = paintings[i];
      if (!p.hover && !p.hoverT) continue;
      p.hover += ((p.hoverT || 0) - p.hover) * Math.min(1, dt * 10);
      if (p.hover < 0.01 && !p.hoverT) p.hover = 0;
      p.hl.material.opacity = p.hover * 0.55; p.hl.visible = p.hover > 0.01;
    }
    if (hoverPos) hoverNow();

    // sala actual
    const ri = roomAt(view.x, view.z);
    if (ri !== currentRoom) {
      currentRoom = ri; updateVisibility();
      if (ri === -1) { ui.room.textContent = 'Hall principal'; ui.card.classList.remove('show'); }
      else { const r = rooms[ri]; ui.room.textContent = r.label + ' · ' + r.title; if (!visited[ri]) { visited[ri] = true; showRoomCard(r); } }
    }
    // mira (retícula) + visibilidad de salas
    lookTimer += dt;
    if (lookTimer > (LOW ? 0.3 : 0.15)) {
      lookTimer = 0; updateVisibility();
      const h = castCenter();
      lookTarget = (h && h.d <= REACH) ? h : null;
      ui.reticle.classList.toggle('on', !!lookTarget);
      if (plock) paintings.forEach(p => { p.hoverT = (lookTarget && lookTarget.p === p) ? 1 : 0; });
    }
    // carga perezosa de fotos (solo salas visibles, de a poquitas para no trabar)
    loadTimer += dt;
    if (loadTimer > (LOW ? 0.7 : 0.4)) {
      loadTimer = 0; let started = 0;
      // Límite global, incluyendo peticiones pendientes de cuadros anteriores.
      let pending = paintings.filter(p => p.state === 'loading').length;
      const maxPending = isTouch || LOW ? 2 : 4;
      for (let i = 0; i < paintings.length; i++) {
        const p = paintings[i], fr = p.fr || (p.fr = paintingFrame(p)), d = Math.hypot(fr.x - view.x, fr.z - view.z), vis = p.room.group.visible;
        if (p.state === 'idle' && vis && d < 24 && pending < maxPending && started < (LOW ? 1 : 2)) { loadPainting(p); started++; pending++; }
        else if ((p.state === 'ready' || p.state === 'loading') && (d > 40 || (!vis && d > 26)) && p !== detailPainting) {
          if (p.state === 'loading') pending--;
          releasePainting(p);
        }
      }
    }
    mapTimer += dt; if (mapTimer > (LOW ? 0.2 : 0.1)) { mapTimer = 0; drawMap(); }
    renderer.render(scene, camera);
  }

  // ---------- Abrir / cerrar ----------
  function openMuseum() {
    ensureDOM();
    root.classList.add('open'); root.classList.remove('playing');
    ui.start.classList.remove('hide');
    document.body.style.overflow = 'hidden';
    if (built) { ui.enter.disabled = false; ui.enter.textContent = 'Entrar al museo ✨'; ui.load.textContent = ''; return; }
    ui.enter.disabled = true; ui.enter.textContent = 'Preparando el museo…'; ui.load.textContent = 'Cargando la magia 💗';
    Promise.all([loadThree(), fontsReady()])
      .then(() => new Promise(r => setTimeout(r, 40)))
      .then(() => {
        try { build(); built = true; }
        catch (err) { console.error(err); throw new Error('webgl'); }
        ui.enter.disabled = false; ui.enter.textContent = 'Entrar al museo ✨'; ui.load.textContent = '';
      })
      .catch(err => {
        console.error(err);
        ui.load.textContent = err && err.message === 'webgl'
          ? 'Tu dispositivo no pudo abrir el modo 3D. Prueba con otro navegador 💗'
          : 'No se pudo cargar el modo 3D. Revisa tu internet y vuelve a intentar 💗';
        ui.enter.textContent = 'Reintentar';
        ui.enter.disabled = false; ui.enter.onclick = () => { ui.enter.onclick = null; openMuseum(); };
      });
  }
  function startTour() {
    if (!built || ui.enter.onclick) return;
    ui.start.classList.add('hide'); root.classList.add('playing');
    if (!running) {
      running = true; clock.getDelta();
      if (currentRoom === -2) { view.x = 0; view.z = 8.2; view.yaw = 0; view.pitch = 0; }
      qWarm = 3; qAcc = 0; qN = 0;
      updateVisibility(); resize(); frame();
    }
    say(isTouch ? 'Camina con el joystick · Toca un cuadro para verlo' : 'W A S D para caminar · Clic en el piso para mirar con el mouse · Clic en un cuadro para verlo', 5200);
  }
  function closeMuseum() {
    running = false; cancelAnimationFrame(raf); raf = 0;
    if (ui.detail) { ui.detail.classList.remove('open'); ui.media.innerHTML = ''; }
    if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (er) { /* nada */ } }
    plock = false; hoverPos = null; root.classList.remove('plock');
    paintings.forEach(p => { p.hoverT = 0; releasePainting(p); if (p.state === 'error') p.state = 'idle'; });   // libera memoria de las fotos al salir
    keys.clear(); joy.x = joy.y = 0; mv.f = mv.s = 0; look.id = null; tween = null; locked = false;
    root.classList.remove('open', 'playing');
    document.body.style.overflow = '';
    currentRoom = -2;
  }

  // ---------- Arranque ----------
  function init() {
    const btn = document.getElementById('museoOpenBtn');
    if (btn) btn.addEventListener('click', openMuseum);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.abrirMuseo = openMuseum;
})();

