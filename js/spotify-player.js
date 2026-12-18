'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const options = $('spotifyOptions'), panel = $('spotifyMusic');
  if (!options || !panel) return;
  const local = $('localMusic'), audio = $('audioPlayer'), embed = $('spotifyEmbed');
  const notice = $('spotifyNotice'), form = $('spotifyForm'), input = $('spotifyUrl');
  const play = $('spotifyPlay'), link = $('spotifyLink'), actions = $('spotifyActions'), label = $('musicTrackLabel');
  const progress = $('spotifyProgress'), settings = $('spotifySettings'), volumeNote = $('spotifyVolumeNote');
  const volume = $('musicVolume'), volumeValue = $('musicVolumeValue');
  let desiredVolume = 30;
  try {
    const saved = localStorage.getItem('couple.music.volume');
    if (saved !== null && Number.isFinite(Number(saved))) desiredVolume = Math.max(0, Math.min(100, Number(saved)));
  } catch {}
  function setLocalVolume(value) {
    try { audio.volume = value / 100; } catch {}
    if (Math.abs(audio.volume - value / 100) > .02) {
      volume.disabled = true; volumeValue.textContent = 'Dispositivo';
      volume.setAttribute('aria-label','Volumen: controla el sonido desde tu dispositivo');
    } else {
      volume.value = String(Math.round(audio.volume * 100));
      volumeValue.textContent = volume.value + '%';
    }
  }
  setLocalVolume(desiredVolume);
  volume.addEventListener('input', () => {
    const value = Number(volume.value); setLocalVolume(value);
    if (!volume.disabled) try { localStorage.setItem('couple.music.volume', String(value)); } catch {}
  });
  audio.addEventListener('volumechange', () => {
    if (volume.disabled) return;
    volume.value = String(Math.round(audio.volume * 100));
    volumeValue.textContent = volume.value + '%';
    try { localStorage.setItem('couple.music.volume', volume.value); } catch {}
  });
  const valid = id => typeof id === 'string' && /^[A-Za-z0-9]{22}$/.test(id);
  const playlistUrl = id => 'https://open.spotify.com/playlist/' + id;
  let playlistId = null, user = null, mode = 'local', localLabel = label.textContent;
  let controller = null, apiPromise, generation = 0, ready = false, started = false, wantPlay = false, waiting = false;
  let requestVersion = 0, playing = false;
  function parseLink(value) {
    const text = value.trim();
    if (text.startsWith('spotify:playlist:')) {
      const id = text.slice('spotify:playlist:'.length); return valid(id) ? id : null;
    }
    try {
      const u = new URL(text);
      if (u.origin !== 'https://open.spotify.com' || u.username || u.password) return null;
      const m = u.pathname.match(/^\/(?:intl-[a-z]{2}\/)?playlist\/([A-Za-z0-9]{22})\/?$/);
      return m ? m[1] : null;
    } catch { return null; }
  }
  function loadAPI() {
    if (!apiPromise) apiPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const timeout = setTimeout(() => reject(Error('Spotify no respondió')), 12000);
      window.onSpotifyIframeApiReady = api => { clearTimeout(timeout); resolve(api); };
      script.src = 'https://open.spotify.com/embed/iframe-api/v1';
      script.async = true;
      script.onerror = () => { clearTimeout(timeout); reject(Error('Spotify no disponible')); };
      document.head.append(script);
    });
    return apiPromise;
  }
  function dispose() {
    ++generation; ready = false; wantPlay = false; waiting = false;
    if (controller) { try { controller.destroy(); } catch {} }
    controller = null; embed.replaceChildren(); play.disabled = true;
    playing = false; play.textContent = 'Reproducir';
    progress.hidden = true; progress.style.setProperty('--spotify-progress','0%');
  }
  function openPlayer() {
    if (!$('musicBody').classList.contains('open')) toggleMusicPlayer();
  }
  function tryPlay() {
    if (mode !== 'spotify' || !playlistId) return;
    wantPlay = true;
    audio.pause();
    if (!ready || !controller) {
      notice.textContent = 'Cargando Spotify…';
      return;
    }
    notice.textContent = 'Si no comienza, toca el reproductor.';
    try { controller.play(); } catch { notice.textContent = 'Toca reproducir en el reproductor de Spotify.'; }
  }
  function fallback(at) {
    if (at !== generation || mode !== 'spotify' || !playlistId) return;
    controller = null; ready = false; waiting = false;
    const frame = document.createElement('iframe');
    frame.src = 'https://open.spotify.com/embed/playlist/' + playlistId;
    frame.title = 'Nuestra playlist de Spotify'; frame.height = '152';
    frame.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
    frame.loading = 'eager'; frame.referrerPolicy = 'strict-origin-when-cross-origin';
    embed.replaceChildren(frame);
    notice.textContent = 'Toca el reproductor de Spotify para escuchar.';
  }
  function mount() {
    dispose();
    if (!playlistId) { notice.textContent = user === 'Duque0508' ? 'Agrega el enlace de tu playlist para escucharla juntos.' : 'Duque todavía no ha elegido una playlist.'; return; }
    const at = generation, id = playlistId; waiting = true;
    notice.textContent = 'Cargando nuestra playlist…';
    const mountPoint = document.createElement('div'); embed.append(mountPoint);
    loadAPI().then(api => {
      if (at !== generation || mode !== 'spotify') return;
      api.createController(mountPoint, { width:'100%', height:152, uri:'spotify:playlist:'+id }, c => {
        if (at !== generation || mode !== 'spotify') { try { c.destroy(); } catch {} return; }
        controller = c;
        c.addListener('ready', () => {
          if (at !== generation) return;
          ready = true; waiting = false; play.disabled = false;
          notice.textContent = 'Lista para escuchar.';
          if (wantPlay) tryPlay();
        });
        c.addListener('playback_started', () => {
          if (at !== generation) return;
          audio.pause(); playing = true; play.textContent = 'Pausar'; notice.textContent = 'Escuchando nuestra playlist.';
        });
        c.addListener('playback_update', e => {
          if (at !== generation || !e.data) return;
          if (typeof e.data.isPaused === 'boolean') {
            playing = !e.data.isPaused;
            play.textContent = playing ? 'Pausar' : 'Reproducir';
            if (playing) audio.pause();
            notice.textContent = playing ? 'Escuchando nuestra playlist.' : 'En pausa.';
          }
          if (Number.isFinite(e.data.position) && Number.isFinite(e.data.duration) && e.data.duration > 0) {
            progress.hidden = false;
            progress.style.setProperty('--spotify-progress', Math.max(0, Math.min(100, 100 * e.data.position / e.data.duration)) + '%');
          }
        });
      });
    }).catch(() => fallback(at));
    setTimeout(() => {
      if (at === generation && waiting) {
        if (controller) { try { controller.destroy(); } catch {} }
        // Invalidate late callbacks before mounting the ordinary official embed.
        ++generation; fallback(generation);
      }
    }, 15000);
  }
  function select(next) {
    if (next === mode) return;
    if (next === 'spotify') {
      localLabel = label.textContent; audio.pause(); mode = next;
      label.textContent = 'Nuestra playlist · Spotify'; mount();
    } else {
      dispose(); mode = 'local'; label.textContent = localLabel;
    }
    local.hidden = mode !== 'local'; panel.hidden = mode !== 'spotify';
    $('localMode').setAttribute('aria-pressed', String(mode === 'local'));
    $('spotifyMode').setAttribute('aria-pressed', String(mode === 'spotify'));
  }
  function apply(data) {
    const nextUser = ['Duque0508','AmorMio'].includes(data?.user) ? data.user : null;
    const nextId = nextUser && valid(data.playlistId) ? data.playlistId : null;
    const changed = playlistId !== nextId;
    user = nextUser; playlistId = nextId;
    options.hidden = !user;
    settings.hidden = form.hidden = user !== 'Duque0508'; if (user !== 'Duque0508' || !playlistId) settings.open = user === 'Duque0508' && !playlistId; input.value = playlistId && user === 'Duque0508' ? playlistUrl(playlistId) : '';
    $('spotifyRemove').disabled = !playlistId;
    embed.hidden = actions.hidden = volumeNote.hidden = !playlistId;
    if (playlistId) link.href = playlistUrl(playlistId); else link.removeAttribute('href');
    if (!user) select('local');
    else if (playlistId && mode === 'local' && changed) select('spotify');
    else if (mode === 'spotify' && changed) mount();
    if (started && playlistId && mode === 'spotify' && changed) { openPlayer(); tryPlay(); }
  }
  async function refresh() {
    const version = ++requestVersion;
    try {
      const response = await fetch('/api/couple?action=spotify', {cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
      if (version !== requestVersion) return;
      if (!response.ok) { if (response.status === 401 || response.status === 503) apply(null); return; }
      const data = await response.json(); if (version === requestVersion) apply(data);
    } catch { /* Keep the original player available if the connection fails. */ }
  }
  async function save(id) {
    if (user !== 'Duque0508') return;
    ++requestVersion;
    for (const b of form.querySelectorAll('button')) b.disabled = true;
    try {
      const r = await fetch('/api/couple?action=spotify', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'spotify.set',playlistId:id}),cache:'no-store',redirect:'error'});
      if (!r.ok) throw Error('No se pudo guardar. Comprueba tu sesión e inténtalo de nuevo.');
      apply(await r.json()); if (mode !== 'spotify') select('spotify');
      if (id) settings.open = false;
      if (!id) notice.textContent = 'Playlist retirada. Pueden seguir escuchando sus canciones.';
    } catch (e) { notice.textContent = e.message; }
    finally { for (const b of form.querySelectorAll('button')) b.disabled = false; $('spotifyRemove').disabled = !playlistId; }
  }
  $('localMode').addEventListener('click', () => select('local'));
  $('spotifyMode').addEventListener('click', () => select('spotify'));
  play.addEventListener('click', () => {
    if (playing && ready && controller) {
      try { controller.pause(); } catch { notice.textContent = 'Usa los controles del reproductor.'; }
      return;
    }
    tryPlay();
  });
  form.addEventListener('submit', e => {
    e.preventDefault(); const id = parseLink(input.value);
    if (!id) { notice.textContent = 'Pega un enlace válido de una playlist de Spotify.'; return; }
    save(id);
  });
  $('spotifyRemove').addEventListener('click', () => save(null));
  document.querySelector('.hero .btn[onclick="start()"]')?.addEventListener('click', () => {
    started = true;
    if (mode === 'spotify' && playlistId) { openPlayer(); tryPlay(); }
  });
  // In-page navigation and closing the player do not destroy its iframe.
  document.addEventListener('couple:session', refresh);
  refresh();
})();
