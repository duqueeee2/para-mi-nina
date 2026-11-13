// =====================================================
// 🤎 FELIZ DÍA · 3 MESES — carta animada
// =====================================================
(function(){
  const stage = document.getElementById('felizDiaStage');
  if (!stage) return;

  const fall = stage.querySelector('.fd-fall');
  const envelope = document.getElementById('fdEnvelope');
  const burst = stage.querySelector('.fd-burst');

  // Flores y corazones marrones cayendo (orquídeas, lirios, claveles, corazones)
  const fallSymbols = ['🤎','🌸','🪻','🌷','🤎','🌺','🪷','🌹'];
  for (let i = 0; i < 24; i++) {
    const s = document.createElement('span');
    s.textContent = fallSymbols[i % fallSymbols.length];
    s.style.left = (Math.random() * 96).toFixed(1) + '%';
    s.style.fontSize = (0.9 + Math.random() * 1.1).toFixed(2) + 'rem';
    s.style.animationDuration = (9 + Math.random() * 9).toFixed(1) + 's';
    s.style.animationDelay = (-Math.random() * 16).toFixed(1) + 's';
    fall.appendChild(s);
  }

  // Cada línea de la carta aparece una por una
  stage.querySelectorAll('.fd-line').forEach((el, i) => el.style.setProperty('--i', i));

  function openFelizDia(){
    if (stage.classList.contains('open')) return;
    stage.classList.add('open');

    // Explosión de flores desde el sobre
    const sym = ['🤎','🌸','🪻','🌷','🌺','🪷','🌹','💐'];
    for (let k = 0; k < 26; k++) {
      const sp = document.createElement('span');
      sp.textContent = sym[k % sym.length];
      const ang = Math.random() * Math.PI * 2;
      const dist = 90 + Math.random() * 170;
      sp.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
      sp.style.setProperty('--dy', (Math.sin(ang) * dist - 40) + 'px');
      sp.style.setProperty('--r', (Math.random() * 360 - 180) + 'deg');
      sp.style.animationDelay = (Math.random() * 0.3).toFixed(2) + 's';
      burst.appendChild(sp);
    }
    setTimeout(() => { burst.innerHTML = ''; }, 3000);

    // Se abre la solapa y luego aparece la carta
    setTimeout(() => {
      stage.classList.add('gone');
      stage.scrollIntoView({behavior:'smooth', block:'start'});
    }, 1100);
  }

  envelope.addEventListener('click', openFelizDia);
})();