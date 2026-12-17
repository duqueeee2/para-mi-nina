(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const node = (tag, text, cls) => { const e = document.createElement(tag); if(text!==undefined) e.textContent=text; if(cls) e.className=cls; return e; };
  const button = (text, handler) => { const b=node('button',text,'rincon-action'); b.type='button'; b.addEventListener('click',handler); return b; };
  const read = key => { try { const v=JSON.parse(localStorage.getItem(key)||'[]'); return Array.isArray(v)?v:[]; } catch { return []; } };
  const save = (key, value, status) => { try { localStorage.setItem(key,JSON.stringify(value)); return true; } catch { status.textContent='No se pudo guardar en este dispositivo (espacio insuficiente o almacenamiento desactivado).'; return false; } };
  const uid = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36).slice(2);
  const today = () => {
    const parts = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
    return ['year','month','day'].map(type=>parts.find(p=>p.type===type).value).join('-');
  };
  const format = iso => new Intl.DateTimeFormat('es-CO',{dateStyle:'long',timeZone:'UTC'}).format(new Date(iso+'T00:00:00Z'));
  const toISO = (y,m,d) => new Date(Date.UTC(y,m-1,d)).toISOString().slice(0,10);
  const daysUntil = (iso,now) => Math.round((Date.parse(iso+'T00:00:00Z')-Date.parse(now+'T00:00:00Z'))/86400000);
  const daysText = days => days===0?'¡Es hoy!':days===1?'Falta 1 día':'Faltan '+days+' días';
  const dateValid = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d+'T00:00:00Z')) && new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;

  // Cartas editables en data.js; no requieren usuario ni almacenamiento.
  const letters=$('cuandoGrid'), dialog=$('cuandoDialog');
  if(letters && dialog) openWhenLetters.forEach(item=>{
    const b=node('button',undefined,'rincon-envelope'); b.type='button';
    const icon=node('span',item.icon); icon.setAttribute('aria-hidden','true');
    b.append(icon,node('strong','Ábreme cuando '+item.title.toLowerCase()));
    b.addEventListener('click',()=>{
      $('cuandoTitle').textContent='Cuando '+item.title.toLowerCase()+'…';
      $('cuandoBody').replaceChildren(...item.body.map(p=>node('p',p)));
      if(!dialog.open) dialog.showModal();
    });
    letters.append(b);
  });

  // Aniversarios según el calendario de Colombia, sin depender de la zona del dispositivo.
  function dates() {
    const now=today(), [y,m,d]=now.split('-').map(Number);
    const start='2026-08-05';
    const monthly=now<start?start:toISO(y,m+(d>5?1:0),5);
    let annual=toISO(Math.max(2027,y),8,5);
    if(annual<now) annual=toISO(y+1,8,5);
    $('nextMonthDate').textContent=format(monthly);
    $('nextMonthCount').textContent=daysText(daysUntil(monthly,now));
    $('nextYearDate').textContent=format(annual);
    $('nextYearCount').textContent=daysText(daysUntil(annual,now));
  }
  dates();
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)dates();});
  setInterval(dates,60000);
  const planKey='miNina.plans.v1', planStatus=$('planStatus');
  let plans=read(planKey).filter(p=>p&&typeof p.id==='string'&&typeof p.title==='string'&&dateValid(p.date));
  $('planDate').value=today();
  function renderPlans(){
    const list=$('planList'); list.replaceChildren();
    if(!plans.length){list.append(node('li','Todavía no hay planes.'));return;}
    [...plans].sort((a,b)=>a.date.localeCompare(b.date)).forEach(p=>{
      const row=node('li'), label=node('div'), remove=button('Quitar',()=>{
        const next=plans.filter(x=>x.id!==p.id);
        if(save(planKey,next,planStatus)){plans=next;renderPlans();planStatus.textContent='Plan eliminado.';}
      });
      label.append(node('strong',p.title),node('small',format(p.date)));
      remove.setAttribute('aria-label','Quitar plan '+p.title);
      row.append(label,remove); list.append(row);
    });
  }
  $('planForm').addEventListener('submit',event=>{
    event.preventDefault(); const title=$('planTitle').value.trim(), date=$('planDate').value;
    if(!title || !dateValid(date))return;
    if(plans.length>=50){planStatus.textContent='Puedes guardar hasta 50 planes; elimina uno si quieres agregar otro.';return;}
    const next=[...plans,{id:uid(),title,date}];
    if(save(planKey,next,planStatus)){plans=next;$('planTitle').value='';renderPlans();planStatus.textContent='Plan guardado en este dispositivo.';}
  });
  renderPlans();

  // Vales reversibles, sin notificar ni canjear en un servidor.
  const voucherKey='miNina.vouchers.v1', voucherStatus=$('voucherStatus');
  let redeemed=read(voucherKey).filter(x=>typeof x==='string');
  function renderVouchers(){
    const grid=$('voucherGrid');grid.replaceChildren();
    romanticVouchers.forEach(v=>{
      const used=redeemed.includes(v.id), card=node('article',undefined,'rincon-coupon'+(used?' redeemed':''));
      const b=button(used?'Desmarcar':'Marcar como usado',()=>{
        const next=used?redeemed.filter(x=>x!==v.id):[...redeemed,v.id];
        if(save(voucherKey,next,voucherStatus)){redeemed=next;renderVouchers();voucherStatus.textContent=used?'Vale disponible de nuevo.':'Vale marcado como usado en este dispositivo.';grid.querySelector('[data-voucher="'+v.id+'"]')?.focus();}
      });
      b.dataset.voucher=v.id; b.setAttribute('aria-label',(used?'Desmarcar ':'Marcar como usado ')+v.title);
      card.append(node('span',v.icon),node('strong',v.title),node('p',v.text),node('small',used?'Usado':'Disponible'),b); grid.append(card);
    });
  }
  renderVouchers();

  // Fotos pequeñas y locales: no se realizan solicitudes de red.
  const diaryKey='miNina.diary.v1', diaryStatus=$('diaryStatus');
  let diary=read(diaryKey).filter(e=>e&&typeof e.id==='string'&&typeof e.title==='string'&&typeof e.text==='string'&&dateValid(e.date));
  $('diaryDate').value=today();
  async function smallPhoto(file){
    if(!file)return '';
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)throw new Error('Elige una imagen JPG, PNG o WebP de hasta 8 MB.');
    const url=URL.createObjectURL(file);
    try {
      const img=new Image(); img.src=url; await img.decode();
      const scale=Math.min(1,960/Math.max(img.naturalWidth,img.naturalHeight));
      const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=canvas.getContext('2d');
      ctx.fillStyle='#fff8f3';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
      return canvas.toDataURL('image/jpeg',.75);
    } finally { URL.revokeObjectURL(url); }
  }
  function renderDiary(){
    const list=$('diaryList');list.replaceChildren();
    if(!diary.length){list.append(node('p','Todavía no hay recuerdos escritos.','rincon-note'));return;}
    [...diary].sort((a,b)=>b.date.localeCompare(a.date)).forEach(e=>{
      const card=node('article');
      if(typeof e.photo==='string' && e.photo.startsWith('data:image/jpeg;base64,')){
        const img=node('img');img.alt='Foto de '+e.title;img.loading='lazy';img.decoding='async'; img.src=e.photo;card.append(img);
      }
      const remove=button('Borrar recuerdo',()=>{
        if(!confirm('¿Quieres borrar este recuerdo de este navegador?'))return;
        const next=diary.filter(x=>x.id!==e.id);
        if(save(diaryKey,next,diaryStatus)){diary=next;renderDiary();diaryStatus.textContent='Recuerdo eliminado de este dispositivo.';}
      });
      card.append(node('small',format(e.date)),node('h3',e.title),node('p',e.text),remove);list.append(card);
    });
  }
  $('diaryForm').addEventListener('submit',async event=>{
    event.preventDefault(); const title=$('diaryTitle').value.trim(),date=$('diaryDate').value,text=$('diaryText').value.trim(),file=$('diaryPhoto').files[0],b=$('diarySave');
    if(!title||!text||!dateValid(date)||b.disabled)return;
    if(diary.length>=20){diaryStatus.textContent='Puedes guardar hasta 20 recuerdos en este diario local.';return;}
    b.disabled=true; diaryStatus.textContent='Guardando…';
    try{
      const photo=await smallPhoto(file);
      const next=[...diary,{id:uid(),title,date,text,photo}];
      if(save(diaryKey,next,diaryStatus)){diary=next;renderDiary();$('diaryForm').reset();$('diaryDate').value=today();diaryStatus.textContent='Recuerdo guardado en este dispositivo.';}
    }catch(e){diaryStatus.textContent=e.message||'No pudimos procesar esa foto.';}finally{b.disabled=false;}
  });
  renderDiary();

  // Constelación: usa solo los hitos ya visibles de la línea de tiempo.
  const sky=$('memorySky'), detail=$('starDetail');
  timelineEvents.filter(e=>!e.locked||Date.now()>=unlockTime).forEach(e=>{
    const b=node('button','✦','rincon-star');b.type='button';
    b.setAttribute('aria-label',e.title+' · '+e.date);b.setAttribute('aria-pressed','false');
    b.addEventListener('click',()=>{
      sky.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
      detail.replaceChildren(node('small',e.date),node('h3',e.title),node('p',e.text));
    });
    sky.append(b);
  });

  // Instalable sin cachear datos íntimos ni respuestas de API.
  const install=$('installLove'), help=$('installHelp');
  let deferredPrompt=null;
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e;install.hidden=false;});
  install.addEventListener('click',async()=>{
    if(!deferredPrompt)return;
    try { const prompt=deferredPrompt;deferredPrompt=null;install.hidden=true;await prompt.prompt();await prompt.userChoice; }catch{help.textContent='Utiliza el menú de tu navegador para añadir la página a inicio.';}
  });
  window.addEventListener('appinstalled',()=>{install.hidden=true;help.textContent='¡Nuestra página ya está instalada!';});
  if('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('./love-sw.js').catch(()=>{});
})();
