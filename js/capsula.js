// =====================================================
// ⏳ CÁPSULA DEL TIEMPO
// Ella escribe (texto, fotos, audios), elige una fecha y la cápsula
// queda sellada hasta ese momento. Solo hay UNA oportunidad.
// Todo se guarda en el navegador de su dispositivo (IndexedDB).
// =====================================================
(function(){
  'use strict';

  // ✏️ Cambia lo que quieras aquí
  const CONFIG = {
    minMinutos: 2,            // mínimo de tiempo antes de poder abrirla
    api: '/api/capsula',      // ruta de la función del servidor (no la cambies)
    horaApertura: 8,          // hora por defecto (8 = 8:00 a. m.) en las fechas especiales
    maxFotos: 8,
    maxAudios: 3,
    maxMBAudio: 5,   
    maxSegGrabacion: 300,     // 5 minutos
    maxCaracteres: 6000,
    fechasEspeciales: [       // botones rápidos (siempre eligen la próxima vez que llega esa fecha)
      {label:'🎂 Mi cumpleaños',      mes:12,  dia:8},
      {label:'💍 Nuestro Dia', mes:8,  dia:5},
      {label:'🎄 Navidad',             mes:12, dia:25}
    ]
  };

  Object.assign(CONFIG, window.CAPSULA_CONFIG || {});
  const $ = id => document.getElementById(id);
  if (!$('capsula')) return;

  const DRAFT_KEY = 'capsulaBorrador', SEEN_KEY = 'capsulaVista';
  const card = $('cpCard');
  const views = {loading:$('cpLoading'), write:$('cpWrite'), locked:$('cpLocked'), ready:$('cpReady'), opened:$('cpOpened'), offline:$('cpOffline')};

  // ---------- Servidor (Netlify Function). La hora la manda el servidor ----------
  let skew = 0, state = null;
  const nowS = () => Date.now() + skew;
  async function api(path, opt){
    const r = await fetch(CONFIG.api + (path || ''), Object.assign({cache:'no-store'}, opt || {}));
    let data = null; try { data = await r.json(); } catch(e){}
    return {ok:r.ok, status:r.status, data};
  }

  // ---------- Utilidades ----------
  const fmt = ms => new Date(ms).toLocaleString('es-CO', {dateStyle:'full', timeStyle:'short'});
  const fmtDay = ms => new Date(ms).toLocaleDateString('es-CO', {day:'numeric', month:'long', year:'numeric'});
  const pad = n => String(n).padStart(2, '0');
  const toInput = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);
  function show(name){
    Object.keys(views).forEach(k => views[k].hidden = k !== name);
    card.classList.remove('is-write','is-locked','is-ready','is-open');
    card.classList.add({loading:'is-write', write:'is-write', offline:'is-write', locked:'is-locked', ready:'is-ready', opened:'is-open'}[name]);
  }
  function burst(){
    const b = document.createElement('div'); b.className = 'cp-burst';
    const sym = ['🤎','🌸','🪻','🌷','🌺','🪷','🌹','💌','✨'];
    for (let k = 0; k < 28; k++) {
      const s = document.createElement('span'), a = Math.random()*Math.PI*2, d = 90 + Math.random()*180;
      s.textContent = sym[k % sym.length];
      s.style.setProperty('--dx', Math.cos(a)*d + 'px'); s.style.setProperty('--dy', (Math.sin(a)*d - 40) + 'px');
      s.style.setProperty('--r', (Math.random()*360-180) + 'deg'); s.style.animationDelay = (Math.random()*.3).toFixed(2) + 's';
      b.appendChild(s);
    }
    card.appendChild(b); setTimeout(() => b.remove(), 3000);
  }

  // ---------- Borrador ----------
  let draft = [];                // [{kind, name, type, blob, url}]
  let chosenChip = null;
  const el = {title:$('cpTitleIn'), text:$('cpText'), date:$('cpDate'), info:$('cpDateInfo'), msg:$('cpMsg'), files:$('cpFiles')};
  el.text.maxLength = CONFIG.maxCaracteres;

  try { const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); if (d) { el.title.value = d.title || ''; el.text.value = d.text || ''; } } catch(e){}
  const saveDraft = () => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify({title:el.title.value, text:el.text.value})); } catch(e){} $('cpCount').textContent = el.text.value.length; };
  el.title.addEventListener('input', saveDraft); el.text.addEventListener('input', saveDraft); saveDraft();

  function err(t){ el.msg.textContent = t; el.msg.hidden = !t; if (t) el.msg.scrollIntoView({behavior:'smooth', block:'center'}); }

  // ---------- Fecha ----------
  const minDate = () => new Date(nowS() + CONFIG.minMinutos*60000);
  function refreshDateInfo(){
    el.date.min = toInput(minDate());
    if (!el.date.value) { el.info.textContent = 'Elige una fecha y hora para abrir tu cápsula.'; return; }
    const t = new Date(el.date.value).getTime();
    el.info.textContent = t < minDate().getTime() ? 'Esa fecha ya pasó, elige una más adelante ⏳' : 'Se abrirá el ' + fmt(t) + ' ✨';
  }
  const chips = $('cpChips');
  function addChip(label, getDate){
    const b = document.createElement('button'); b.type = 'button'; b.className = 'cp-chip'; b.textContent = label;
    b.onclick = () => { chips.querySelectorAll('.cp-chip').forEach(c => c.classList.remove('on')); b.classList.add('on'); el.date.value = toInput(getDate()); refreshDateInfo(); };
    chips.appendChild(b);
  }
  const addTime = (fn) => () => { const d = new Date(); fn(d); return d; };
  addChip('1 semana', addTime(d => d.setDate(d.getDate()+7)));
  addChip('1 mes',    addTime(d => d.setMonth(d.getMonth()+1)));
  addChip('3 meses',  addTime(d => d.setMonth(d.getMonth()+3)));
  addChip('6 meses',  addTime(d => d.setMonth(d.getMonth()+6)));
  addChip('1 año',    addTime(d => d.setFullYear(d.getFullYear()+1)));
  CONFIG.fechasEspeciales.forEach(f => addChip(f.label, () => {
    const now = new Date(); let d = new Date(now.getFullYear(), f.mes-1, f.dia, CONFIG.horaApertura, 0);
    if (d <= minDate()) d = new Date(now.getFullYear()+1, f.mes-1, f.dia, CONFIG.horaApertura, 0);
    return d;
  }));
  el.date.addEventListener('input', () => { chips.querySelectorAll('.cp-chip').forEach(c => c.classList.remove('on')); refreshDateInfo(); });
  refreshDateInfo();

  // ---------- Fotos y audios ----------
  const count = k => draft.filter(f => f.kind === k).length;
  function renderFiles(){
    el.files.innerHTML = '';
    draft.forEach((f, i) => {
      const d = document.createElement('div'); d.className = 'cp-file ' + f.kind;
      if (f.kind === 'image') d.innerHTML = `<img src="${f.url}" alt="">`;
      else d.innerHTML = `<span>🎵 ${f.name.replace(/</g,'&lt;')}</span><audio controls src="${f.url}"></audio>`;
      const x = document.createElement('button'); x.type = 'button'; x.className = 'cp-x'; x.textContent = '✕'; x.setAttribute('aria-label', 'Quitar');
      x.onclick = () => { URL.revokeObjectURL(f.url); draft.splice(i, 1); renderFiles(); };
      d.appendChild(x); el.files.appendChild(d);
    });
  }
  function addDraft(kind, name, type, blob){ draft.push({kind, name, type, blob, url:URL.createObjectURL(blob)}); renderFiles(); }
  function resizeImage(file){
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const s = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width*s); c.height = Math.round(img.height*s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(b => { URL.revokeObjectURL(url); b ? res(b) : rej(); }, 'image/jpeg', .86);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(); }; img.src = url;
    });
  }
  $('cpPhotoBtn').onclick = () => $('cpPhotoIn').click();
  $('cpAudioBtn').onclick = () => $('cpAudioIn').click();
  $('cpPhotoIn').onchange = async e => {
    err('');
    for (const f of [...e.target.files]) {
      if (count('image') >= CONFIG.maxFotos) { err(`Máximo ${CONFIG.maxFotos} fotos 📷`); break; }
      try { addDraft('image', f.name, 'image/jpeg', await resizeImage(f)); } catch(x) { err('No pude leer una de las fotos (prueba con otra) 😔'); }
    }
    e.target.value = '';
  };
  $('cpAudioIn').onchange = e => {
    err('');
    for (const f of [...e.target.files]) {
      if (count('audio') >= CONFIG.maxAudios) { err(`Máximo ${CONFIG.maxAudios} audios 🎵`); break; }
      if (f.size > CONFIG.maxMBAudio*1048576) { err(`Ese audio pesa mucho (máximo ${CONFIG.maxMBAudio} MB)`); continue; }
      addDraft('audio', f.name, f.type || 'audio/mpeg', f);
    }
    e.target.value = '';
  };

  // Grabar la voz
  let rec = null, chunks = [], recTimer = null, recT0 = 0;
  const recBtn = $('cpRecBtn'), recInfo = $('cpRecStatus');
  if (!(navigator.mediaDevices && window.MediaRecorder)) recBtn.hidden = true;
  recBtn.onclick = async () => {
    if (rec && rec.state === 'recording') { rec.stop(); return; }
    err('');
    if (count('audio') >= CONFIG.maxAudios) return err(`Máximo ${CONFIG.maxAudios} audios 🎵`);
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({audio:true}); } catch(e) { return err('No pude usar el micrófono. Revisa el permiso del navegador 🎙️'); }
    chunks = []; rec = new MediaRecorder(stream);
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      stream.getTracks().forEach(t => t.stop()); clearInterval(recTimer);
      recBtn.classList.remove('rec'); recBtn.textContent = '⏺ Grabar mi voz'; recInfo.hidden = true;
      const type = rec.mimeType || 'audio/webm'; const blob = new Blob(chunks, {type});
      if (blob.size) addDraft('audio', 'Mi voz · ' + new Date().toLocaleTimeString('es-CO', {hour:'2-digit', minute:'2-digit'}), type, blob);
    };
    rec.start(); recT0 = Date.now(); recBtn.classList.add('rec'); recBtn.textContent = '⏹ Detener'; recInfo.hidden = false;
    recTimer = setInterval(() => {
      const s = Math.floor((Date.now()-recT0)/1000); recInfo.textContent = `🔴 Grabando… ${Math.floor(s/60)}:${pad(s%60)}`;
      if (s >= CONFIG.maxSegGrabacion) rec.stop();
    }, 250);
  };

  // ---------- Sellar ----------
  const confirmBox = $('cpConfirm');
  $('cpSeal').onclick = () => {
    err('');
    if (rec && rec.state === 'recording') return err('Detén primero la grabación ⏹');
    if (!el.text.value.trim() && !draft.length) return err('Escribe algo o agrega una foto o un audio para tu cápsula 💌');
    if (!el.date.value) return err('Elige cuándo quieres abrirla ⏰');
    if (new Date(el.date.value).getTime() < minDate().getTime()) return err('Elige una fecha más adelante ⏳');
    const t = new Date(el.date.value).getTime();
    const parts = [];
    if (el.text.value.trim()) parts.push('tu carta'); if (count('image')) parts.push(plural(count('image'), 'foto', 'fotos')); if (count('audio')) parts.push(plural(count('audio'), 'audio', 'audios'));
    $('cpConfSummary').innerHTML = `Vas a guardar <b>${parts.join(', ')}</b> para abrirlo el <b>${fmt(t)}</b>.`;
    confirmBox.hidden = false;
  };
  $('cpConfNo').onclick = () => confirmBox.hidden = true;
  confirmBox.addEventListener('click', e => { if (e.target === confirmBox) confirmBox.hidden = true; });
  $('cpConfYes').onclick = async () => {
    const btn = $('cpConfYes'), label = btn.textContent; btn.disabled = true;
    try {
      const ids = [];
      for (let i = 0; i < draft.length; i++) {
        const f = draft[i]; btn.textContent = `Subiendo ${i+1}/${draft.length}…`;
        const r = await api(`/file?kind=${f.kind}&name=${encodeURIComponent(f.name)}`, {method:'POST', headers:{'content-type': f.type || 'application/octet-stream'}, body:f.blob});
        if (r.status === 409) throw {sealed:true};
        if (!r.ok) throw new Error(r.status === 413 ? 'Un archivo pesa demasiado (máximo ' + CONFIG.maxMBAudio + ' MB)' : 'file');
        ids.push(r.data.id);
      }
      btn.textContent = 'Sellando…';
      const r = await api('', {method:'POST', headers:{'content-type':'application/json'},
        body:JSON.stringify({title:el.title.value.trim(), text:el.text.value.trim(), openAt:new Date(el.date.value).getTime(), files:ids})});
      if (r.status === 409) throw {sealed:true};
      if (!r.ok) throw new Error('seal');
      skew = r.data.now - Date.now();
      try { localStorage.removeItem(DRAFT_KEY); } catch(e){}
      confirmBox.hidden = true;
      card.classList.add('is-sealing'); burst(); card.scrollIntoView({behavior:'smooth', block:'start'});
      setTimeout(() => { card.classList.remove('is-sealing'); render(); }, 1700);
    } catch(e) {
      confirmBox.hidden = true;
      if (e && e.sealed) { err('Esta cápsula ya fue sellada, no se puede escribir otra 🔒'); render(); }
      else err((e && e.message && e.message.length > 6 && e.message !== 'file' && e.message !== 'seal') ? e.message : 'No se pudo guardar la cápsula. No se selló nada, inténtalo de nuevo 😔');
    } finally { btn.disabled = false; btn.textContent = label; }
  };

  // ---------- Cuenta regresiva ----------
  let tick = null;
  function insideText(m){
    const p = [], i = m.inside || {};
    if (i.carta) p.push('una carta'); if (i.fotos) p.push(plural(i.fotos, 'foto', 'fotos')); if (i.audios) p.push(plural(i.audios, 'audio', 'audios'));
    return p.join(', ') || 'tu mensaje';
  }
  function runLocked(m){
    $('cpInside').textContent = insideText(m); $('cpOpenOn').textContent = fmt(m.openAt); $('cpCreatedOn').textContent = fmtDay(m.createdAt);
    const upd = () => {
      const left = m.openAt - nowS();
      if (left <= 0) { clearInterval(tick); setTimeout(render, 800); return; }
      const s = Math.floor(left/1000);
      $('cpDays').textContent = Math.floor(s/86400); $('cpHours').textContent = pad(Math.floor(s%86400/3600)); $('cpMins').textContent = pad(Math.floor(s%3600/60)); $('cpSecs').textContent = pad(s%60);
      $('cpBar').style.width = Math.min(100, (nowS()-m.createdAt) / (m.openAt-m.createdAt) * 100) + '%';
    };
    clearInterval(tick); upd(); tick = setInterval(upd, 1000);
  }

  // ---------- Abrir ----------
  $('cpOpenBtn').onclick = () => {
    try { localStorage.setItem(SEEN_KEY, String(state.createdAt)); } catch(e){}
    burst(); setTimeout(() => renderOpened(state), 600);
  };
  function renderOpened(m){
    show('opened');
    const t = $('cpLetterText'), g = $('cpGallery'), a = $('cpAudios'); t.innerHTML = g.innerHTML = a.innerHTML = '';
    $('cpLetterTitle').textContent = m.title || 'Una cápsula del tiempo 🤎';
    $('cpLetterMeta').textContent = `Escrita el ${fmtDay(m.createdAt)} · abierta el ${fmtDay(m.openAt)}`;
    (m.text || '').split(/\n{2,}/).forEach(par => { if (!par.trim()) return; const p = document.createElement('p'); p.textContent = par.trim(); t.appendChild(p); });
    (m.files || []).forEach(f => {
      const url = CONFIG.api + '/file/' + f.id;
      if (f.kind === 'image') {
        const d = document.createElement('div'); d.className = 'cp-photo'; d.innerHTML = `<img src="${url}" alt="">`;
        d.onclick = () => { $('cpLbImg').src = url; $('cpLightbox').hidden = false; }; g.appendChild(d);
      } else {
        const d = document.createElement('div'); d.className = 'cp-audio'; const s = document.createElement('span'); s.textContent = '🎵 ' + f.name;
        const au = document.createElement('audio'); au.controls = true; au.preload = 'none'; au.src = url; d.append(s, au); a.appendChild(d);
      }
    });
  }
  $('cpLbClose').onclick = () => $('cpLightbox').hidden = true;
  $('cpLightbox').onclick = e => { if (e.target.id === 'cpLightbox') $('cpLightbox').hidden = true; };

  // ---------- Estado inicial (lo decide el servidor) ----------
  function offline(why){
    const lead = views.offline.querySelector('.cp-lead'); if (lead) lead.textContent = why;
    show('offline');
  }
  async function render(){
    if (location.protocol === 'file:') return offline('Abriste la página como archivo. La cápsula solo funciona desde la página publicada en Netlify 🌐');
    let r = null, netFail = false;
    for (let i = 0; i < 2; i++) {            // un reintento automático
      try { r = await api(); netFail = false; if (r.ok && r.data) break; }
      catch(e) { netFail = true; }
      await new Promise(res => setTimeout(res, 1200));
    }
    if (netFail) return offline('Parece que no hay internet. Revisa tu conexión y vuelve a cargar la página.');
    if (!r || !r.ok || !r.data) {
      if (r && r.status === 404) return offline('El servidor de la cápsula no está activado en este sitio (falta la función de Netlify). Código 404.');
      const d = r && r.data && r.data.detail ? ' Detalle: ' + r.data.detail : '';
      return offline('El servidor de la cápsula respondió con un error' + (r ? ' (código ' + r.status + ')' : '') + '.' + d);
    }
    const s = state = r.data; skew = s.now - Date.now();
    if (!s.sealed) { show('write'); refreshDateInfo(); return; }
    if (!s.opened) { show('locked'); runLocked(s); return; }
    let seen = null; try { seen = localStorage.getItem(SEEN_KEY); } catch(e){}
    if (seen !== String(s.createdAt)) { show('ready'); return; }
    renderOpened(s);
  }
  render();
})();
