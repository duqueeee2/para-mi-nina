// =====================================================
// ✏️ ACTUALIZA ESTAS DOS LISTAS CADA VEZ QUE TENGAN
// UN RECUERDO NUEVO.
// =====================================================

// (Los recuerdos y álbumes ahora viven dentro del Museo 3D: ver museo.js)

const reasonObserver = new IntersectionObserver(entries=>{
  entries.forEach(entry=>{
    if(entry.isIntersecting){
      entry.target.classList.add('show');
      reasonObserver.unobserve(entry.target);
    }
  });
},{threshold:.2});

function renderReasons(){
  const grid = document.getElementById('reasonsGrid');
  if(!grid) return;

  grid.replaceChildren();
  if(!loveReasons.length){
    const empty = document.createElement('li');
    empty.className = 'reason-empty';
    empty.textContent = 'Esto apenas empieza... pronto va a estar lleno de razones ❤️';
    grid.appendChild(empty);
    return;
  }

  loveReasons.forEach((r, i) => {
    const card = document.createElement('li');
    card.className = 'reason reason-card';
    card.style.transitionDelay = Math.min(i % 3, 2) * 0.08 + 's';

    const icon = document.createElement('span');
    icon.className = 'emoji';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = r.emoji || '💗';

    const text = document.createElement('p');
    text.textContent = r.text;

    card.append(icon, text);
    grid.appendChild(card);
    reasonObserver.observe(card);
  });
}
renderReasons();

// Render de línea de tiempo
const timeline = document.getElementById("timeline");
const unlockTime = new Date('2026-09-19T00:00:00').getTime();
const timelineObserver = new IntersectionObserver(entries=>{
  entries.forEach(entry=>{
    if(entry.isIntersecting){
      entry.target.classList.add('show');
      timelineObserver.unobserve(entry.target);
    }
  });
},{threshold:.3});
if (timeline) {
  timelineEvents
    .filter(e => !e.locked || Date.now() >= unlockTime)
    .forEach((e, i) => {
      const item = document.createElement("div");
      item.className = "event" + (e.locked ? " locked-event" : "");
      item.style.transitionDelay = (i * 0.08) + "s";
      item.innerHTML = `
        <div class="dot">${e.icon || "❤️"}</div>
        <div class="content">
          <span class="hito">HITO ${String(i+1).padStart(2,"0")}</span>
          <span>${e.date}</span>
          <b>${e.title}</b>
          <p>${e.text}</p>
        </div>`;
      timeline.appendChild(item);
      timelineObserver.observe(item);
    });
}

// Estrellas
const stars=document.getElementById('stars');
const starCount = matchMedia('(max-width: 600px)').matches ? 45 : 90;
for(let i=0;i<starCount;i++){
  const s=document.createElement('i'); s.className='star';
  s.style.left=Math.random()*100+'%'; s.style.top=Math.random()*100+'%';
  s.style.animationDelay=Math.random()*3+'s';
  stars.appendChild(s);
}

// Fecha de inicio
// Medianoche de Colombia; ajustar la hora si se conoce la exacta.
const startDate=new Date('2026-08-05T00:00:00-05:00');

// Candado de la sección especial: se abre sola desde el 19 de septiembre
const loveDayUnlockDate = new Date('2026-09-19T00:00:00');
const FORCE_UNLOCK_FOR_TESTING = false; // ← pon esto en true para probarlo sin esperar la fecha
const loveDayUnlocked = FORCE_UNLOCK_FOR_TESTING || Date.now() >= loveDayUnlockDate.getTime();
if (loveDayUnlocked){
  const loveContent = document.getElementById('loveSectionContent');
  const loveLock = document.getElementById('loveSectionLock');
  if (loveContent) loveContent.classList.add('unlocked');
  if (loveLock) loveLock.classList.add('hidden');
}

function updateCounter(){
  const diff=Math.max(0,Date.now()-startDate.getTime());
  const total=Math.floor(diff/1000);
  document.getElementById('days').textContent=Math.floor(total/86400);
  document.getElementById('hours').textContent=Math.floor((total%86400)/3600);
  document.getElementById('minutes').textContent=Math.floor((total%3600)/60);
  document.getElementById('seconds').textContent=total%60;
}
setInterval(updateCounter,1000); updateCounter();

function start(){
  document.getElementById('content').style.display='block';
  document.querySelector('.hero').style.minHeight='80vh';
  setTimeout(()=>document.querySelector('#content section .reveal').classList.add('show'),100);
  const target = Array.from(document.querySelectorAll('#loveNav a')).find(a => a.hash === location.hash);
  if (target) {
    focusLoveSection(document.getElementById(target.hash.slice(1)));
  } else {
    document.getElementById('content').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
}

const observer=new IntersectionObserver(entries=>{
  entries.forEach(e=>{if(e.isIntersecting)e.target.classList.add('show')});
},{threshold:.15});
document.querySelectorAll('.reveal').forEach(el=>observer.observe(el));

function openLetter(){
  document.getElementById('secret').classList.add('open');
  document.getElementById('secret').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'center'});
}

function toggleMusicPlayer(){
  const body = document.getElementById('musicBody');
  const icon = document.getElementById('musicToggleIcon');
  const open = body.classList.toggle('open');
  body.inert = !open;
  document.querySelector('.music-header').setAttribute('aria-expanded', String(open));
  icon.textContent = open ? '▼' : '▲';
}



// Abrir o cerrar la carpeta también al navegar a una sorpresa guardada.
let specialDaysScrollTimer;
function setSpecialDaysOpen(open, scroll = false) {
  const button = document.getElementById('dsFolderBtn');
  const box = document.getElementById('dsContent');
  const hint = document.getElementById('dsHint');
  if (!button || !box || !hint) return;
  clearTimeout(specialDaysScrollTimer);
  button.classList.toggle('open', open);
  button.setAttribute('aria-expanded', String(open));
  hint.textContent = open ? 'Toca para cerrar 🤎' : 'Toca para abrir 💌';
  box.hidden = !open;
  box.classList.remove('show');
  if (open && scroll) {
    box.classList.add('show');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    specialDaysScrollTimer = setTimeout(() => {
      if (!box.hidden) box.scrollIntoView({behavior:reduced?'instant':'smooth', block:'start'});
    }, reduced ? 0 : 350);
  }
}

// Navegación accesible: no abre ni modifica datos románticos.
function focusLoveSection(section) {
  if (!section) return;
  if (section.closest('#dsContent')) setSpecialDaysOpen(true);
  section.querySelector('.reveal')?.classList.add('show');
  section.focus({preventScroll:true});
  section.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
}
(function initLoveNav(){
  const nav = document.getElementById('loveNav');
  const toggle = document.getElementById('loveNavToggle');
  const menu = document.getElementById('loveNavMenu');
  if (!nav || !toggle || !menu) return;
  function setOpen(open) {
    menu.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  }
  toggle.addEventListener('click', () => setOpen(menu.hidden));
  nav.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = document.getElementById(link.hash.slice(1));
    if (!target) return;
    event.preventDefault();
    setOpen(false);
    if (document.getElementById('musicBody').classList.contains('open')) toggleMusicPlayer();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    focusLoveSection(target);
  });
  document.addEventListener('click', event => {
    if (!nav.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden) {
      setOpen(false);
      toggle.focus();
    }
  });
  window.addEventListener('popstate', () => {
    if (document.getElementById('content').style.display !== 'block') return;
    const link = Array.from(nav.querySelectorAll('a')).find(a => a.hash === location.hash);
    if (link) focusLoveSection(document.getElementById(link.hash.slice(1)));
  });
})();


// Cargar el museo completo solo cuando alguien lo solicita.
(function deferMuseum(){
  const button = document.getElementById('museoOpenBtn');
  const status = document.getElementById('museoDeferredStatus');
  if (!button || !status) return;
  let pending = null;
  function openDeferredMuseum() {
    if (pending) return pending;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    status.hidden = false;
    status.textContent = 'Preparando tus recuerdos…';
    pending = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'js/museo.js';
      script.onload = () => {
        if (window.abrirMuseo !== openDeferredMuseum && typeof window.abrirMuseo === 'function') resolve();
        else { script.remove(); reject(new Error('museum')); }
      };
      script.onerror = () => { script.remove(); reject(new Error('museum')); };
      document.head.appendChild(script);
    }).then(() => {
      button.removeEventListener('click', openDeferredMuseum);
      button.disabled = false;
      button.removeAttribute('aria-busy');
      status.hidden = true;
      window.abrirMuseo();
    }, () => {
      pending = null;
      button.disabled = false;
      button.removeAttribute('aria-busy');
      status.textContent = 'No pudimos cargar el museo. Toca de nuevo para reintentar. 💗';
    });
    return pending;
  }
  window.abrirMuseo = openDeferredMuseum;
  button.addEventListener('click', openDeferredMuseum);
})();

// Pausa efectos continuos fuera de pantalla, no las transiciones de cartas.
(function pauseDecorations(){
  const sections = document.querySelectorAll('section');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => entry.target.classList.toggle('effects-paused', !entry.isIntersecting));
    }, {rootMargin:'80px 0px'});
    sections.forEach(section => {
      section.classList.add('effects-paused');
      observer.observe(section);
    });
  }
  const syncVisibility = () => document.documentElement.classList.toggle('page-backgrounded', document.hidden);
  document.addEventListener('visibilitychange', syncVisibility);
  syncVisibility();
})();

