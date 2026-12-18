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
  // Private session: no secret or shared data is persisted on the device.
  let sharedCode=null, syncBusy=false, syncTag=null, accountMode=false;
  const syncStatus=$('syncStatus');
  const shared=()=>sharedCode!==null;
  const ella=initEllaSpace({getCode:()=>sharedCode});
  const modes=()=>{
    ella.sessionChanged();
    $('syncForm').hidden=shared()||accountMode;$('syncActions').hidden=!shared();
    $('planMode').textContent=shared()?'Los planes son compartidos entre ustedes.':'Tus planes se guardan únicamente en este navegador.';
    $('voucherMode').textContent=shared()?'Los dos pueden ver y cambiar el estado de los vales.':'Marca los vales que quieras usar. El estado se guarda solo en este dispositivo.';
    $('lmMode').textContent=shared()?'Los acuerdos son compartidos entre ustedes.':'Sin conectar: los acuerdos se guardan únicamente en este dispositivo.';
    $('lmConnect').hidden=shared();$('lmRefresh').hidden=!shared();updateImport();
    $('diaryMode').textContent=shared()?'Los recuerdos y fotos se almacenan en Netlify y los pueden ver ambos. Borrarlos los quita del rincón compartido.':'Escribe un recuerdo y añade una foto si quieres. No se sube nada a internet desde este diario; queda en este navegador y se puede borrar.';
  };
  const setBusy=value=>{syncBusy=value;for(const id of ['syncConnect','syncRefresh','syncLogout','lmRefresh','lmImport'])$(id).disabled=value;};
  function applyShared(state){
    plans=state.plans;redeemed=state.redeemed;diary=state.diary;
    renderPlans();renderVouchers();renderDiary();
    const next=state.limits;
    if(JSON.stringify(limits)!==JSON.stringify(next)){limits=next;renderLimits();}
    updateImport();
  }
  function leaveShared(message='Sesión privada cerrada. Mostrando datos locales.'){
    sharedCode=null;syncTag=null;
    limits=readLimits();editingLimit=null;$('lmStatus').textContent='';
    document.querySelectorAll('#limites .lm-write textarea').forEach(x=>x.value='');renderLimits();
    plans=read(planKey).filter(p=>p&&typeof p.id==='string'&&typeof p.title==='string'&&dateValid(p.date));
    redeemed=read(voucherKey).filter(x=>typeof x==='string');
    diary=read(diaryKey).filter(e=>e&&typeof e.id==='string'&&typeof e.title==='string'&&typeof e.text==='string'&&dateValid(e.date));
    $('syncCode').value='';$('planForm').reset();$('planDate').value=today();
    $('diaryForm').reset();$('diaryDate').value=today();
    for(const status of [planStatus,voucherStatus,diaryStatus])status.textContent='';
    renderPlans();renderVouchers();renderDiary();modes();syncStatus.textContent=message;
  }
  async function requestShared(code,op,etag){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
    try{
      const headers=code.startsWith('account:')?{}:{Authorization:'Bearer '+code};
      if(op)headers['Content-Type']='application/json';
      else if(etag)headers['If-None-Match']=etag;
      const res=await fetch('/api/rincon',{method:op?'POST':'GET',headers,body:op?JSON.stringify(op):undefined,cache:'no-store',signal:controller.signal,redirect:'error'});
      if(res.status===304)return null;
      const data=await res.json().catch(()=>({}));
      if(!res.ok){const err=new Error(({not_configured:'El rincón compartido todavía no está activado en Netlify.',unauthorized:'La clave no es válida.',limit:'Se alcanzó el límite del rincón.',missing:'Ese límite ya no existe. Actualiza antes de editar.',conflict:'Hubo otro cambio al mismo tiempo. Actualiza e inténtalo de nuevo.',invalid:'No se pudo aceptar ese dato.'})[data.error]||'No se pudo sincronizar. Intenta de nuevo.');err.status=res.status;throw err;}
      if(!Array.isArray(data.plans)||!Array.isArray(data.diary)||!Array.isArray(data.redeemed)||!Array.isArray(data.limits?.esposo)||!Array.isArray(data.limits?.esposa))throw new Error('Respuesta de sincronización no válida.');
      syncTag=res.headers.get('etag');return data;
    }finally{clearTimeout(timer);}
  }
  async function refreshShared(manual){
    if(!shared()||syncBusy||document.hidden)return;
    setBusy(true);if(manual)syncStatus.textContent='Actualizando…';
    try{const data=await requestShared(sharedCode,null,syncTag);if(data)applyShared(data);
      syncStatus.textContent='Rincón actualizado.';}
    catch(e){if(e.status===401){leaveShared('La sesión ya no es válida. Vuelve a conectar.');}
      else syncStatus.textContent=manual?'No se pudo actualizar. Reintenta.':'Sin conexión; se muestran los últimos datos recibidos.';}
    finally{setBusy(false);}
  }
  async function change(key,next,op,status){
    if(syncBusy){status.textContent='Espera a que termine la sincronización.';return false;}
    if(!shared())return save(key,next,status);
    setBusy(true);
    try{const state=await requestShared(sharedCode,op);applyShared(state);syncStatus.textContent='Cambio sincronizado.';return true;}
    catch(e){status.textContent=e.message||'No se pudo guardar; actualiza y reintenta.';if(e.status===401)leaveShared('La sesión ya no es válida. Vuelve a conectar.');return false;}
    finally{setBusy(false);}
  }
  const planKey='miNina.plans.v1', planStatus=$('planStatus');
  let plans=read(planKey).filter(p=>p&&typeof p.id==='string'&&typeof p.title==='string'&&dateValid(p.date));
  $('planDate').value=today();
  function renderPlans(){
    const list=$('planList'); list.replaceChildren();
    if(!plans.length){list.append(node('li','Todavía no hay planes.'));return;}
    [...plans].sort((a,b)=>a.date.localeCompare(b.date)).forEach(p=>{
      const row=node('li'), label=node('div'), remove=button('Quitar',async()=>{
        const next=plans.filter(x=>x.id!==p.id);
        if(await change(planKey,next,{type:'plan.remove',id:p.id},planStatus)){if(!shared()){plans=next;renderPlans();}planStatus.textContent=shared()?'Plan eliminado para ambos.':'Plan eliminado.';}
      });
      label.append(node('strong',p.title),node('small',format(p.date)));
      remove.setAttribute('aria-label','Quitar plan '+p.title);
      row.append(label,remove); list.append(row);
    });
  }
  $('planForm').addEventListener('submit',async event=>{
    event.preventDefault(); const title=$('planTitle').value.trim(), date=$('planDate').value;
    if(!title || !dateValid(date))return;
    if(plans.length>=50){planStatus.textContent='Puedes guardar hasta 50 planes; elimina uno si quieres agregar otro.';return;}
    const entry={id:uid(),title,date},next=[...plans,entry];
    if(await change(planKey,next,{type:'plan.add',entry},planStatus)){if(!shared()){plans=next;renderPlans();}$('planTitle').value='';planStatus.textContent=shared()?'Plan compartido guardado.':'Plan guardado en este dispositivo.';}
  });
  renderPlans();

  // Vales reversibles, sin notificar ni canjear en un servidor.
  const voucherKey='miNina.vouchers.v1', voucherStatus=$('voucherStatus');
  let redeemed=read(voucherKey).filter(x=>typeof x==='string');
  function renderVouchers(){
    const grid=$('voucherGrid');grid.replaceChildren();
    romanticVouchers.forEach(v=>{
      const used=redeemed.includes(v.id), card=node('article',undefined,'rincon-coupon'+(used?' redeemed':''));
      const b=button(used?'Desmarcar':'Marcar como usado',async()=>{
        const next=used?redeemed.filter(x=>x!==v.id):[...redeemed,v.id];
        if(await change(voucherKey,next,{type:'voucher.set',id:v.id,used:!used},voucherStatus)){if(!shared()){redeemed=next;renderVouchers();}voucherStatus.textContent=used?'Vale disponible de nuevo.':shared()?'Vale compartido marcado como usado.':'Vale marcado como usado en este dispositivo.';grid.querySelector('[data-voucher="'+v.id+'"]')?.focus();}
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
  async function smallPhoto(file,forShared){
    if(!file)return '';
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)throw new Error('Elige una imagen JPG, PNG o WebP de hasta 8 MB.');
    const url=URL.createObjectURL(file);
    try {
      const img=new Image(); img.src=url; await img.decode();
      const scale=Math.min(1,(forShared?640:960)/Math.max(img.naturalWidth,img.naturalHeight));
      const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=canvas.getContext('2d');
      ctx.fillStyle='#fff8f3';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
      let photo=canvas.toDataURL('image/jpeg',.75);
      if(forShared){for(const quality of [.6,.45,.3]){if(photo.length<=120000)break;photo=canvas.toDataURL('image/jpeg',quality);}if(photo.length>120000)throw new Error('La foto es demasiado detallada. Elige una imagen más pequeña.');}
      return photo;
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
      const remove=button('Borrar recuerdo',async()=>{
        if(!confirm(shared()?'¿Quieres borrar este recuerdo para los dos?':'¿Quieres borrar este recuerdo de este navegador?'))return;
        const next=diary.filter(x=>x.id!==e.id);
        if(await change(diaryKey,next,{type:'diary.remove',id:e.id},diaryStatus)){if(!shared()){diary=next;renderDiary();}diaryStatus.textContent=shared()?'Recuerdo eliminado para ambos.':'Recuerdo eliminado de este dispositivo.';}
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
      const mode=sharedCode,photo=await smallPhoto(file,shared());
      if(mode!==sharedCode)throw new Error('Cambió el modo de guardado. Revisa y vuelve a guardar.');
      const entry={id:uid(),title,date,text,photo},next=[...diary,entry];
      if(await change(diaryKey,next,{type:'diary.add',entry},diaryStatus)){if(!shared()){diary=next;renderDiary();}$('diaryForm').reset();$('diaryDate').value=today();diaryStatus.textContent=shared()?'Recuerdo compartido guardado.':'Recuerdo guardado en este dispositivo.';}
    }catch(e){diaryStatus.textContent=e.message||'No pudimos procesar esa foto.';}finally{b.disabled=false;}
  });
  renderDiary();

  // Agreements share the authenticated, conditional-write backend. Legacy local data
  // remains on the device; copying it to the shared space is an explicit action.
  const limitKey='limitesLocal',limitStatus=$('lmStatus'),sides=['esposo','esposa'];
  const clean=t=>String(t||'').replace(/\s+/g,' ').trim().slice(0,400);
  function readLimits(){
    let value;try{value=JSON.parse(localStorage.getItem(limitKey));}catch{}
    return Object.fromEntries(sides.map(side=>[side,Array.isArray(value?.[side])?value[side].filter(e=>e&&typeof e.id==='string'&&typeof e.text==='string'&&clean(e.text)&&Number.isSafeInteger(e.ts)):[]]));
  }
  let limits=readLimits(),editingLimit=null;
  function localToImport(){
    const local=readLimits();
    return Object.fromEntries(sides.map(side=>[side,local[side].filter(e=>!limits[side].some(x=>x.id===e.id))]));
  }
  function updateImport(){
    $('lmImport').hidden=!shared()||!sides.some(side=>localToImport()[side].length);
  }
  function limitDate(ms){return new Date(ms).toLocaleDateString('es-CO',{day:'numeric',month:'short',year:'numeric'});}
  async function changeLimit(next,op,message){
    if(await change(limitKey,next,op,limitStatus)){
      if(!shared()){limits=next;renderLimits();}
      limitStatus.textContent=shared()?message+' para ambos.':message+' solo en este dispositivo.';
      return true;
    }
    return false;
  }
  function renderLimits(){
    document.querySelectorAll('#limites .lm-col').forEach(col=>{
      const side=col.dataset.side,ul=col.querySelector('.lm-list');ul.replaceChildren();
      if(!limits[side].length){ul.append(node('li','Aún no hay límites escritos.','lm-empty'));return;}
      for(const item of limits[side]){
        const li=node('li',undefined,'lm-item');
        if(editingLimit?.side===side&&editingLimit.id===item.id){
          const ta=node('textarea');ta.maxLength=400;ta.value=editingLimit.draft;ta.setAttribute('aria-label','Editar límite');
          ta.addEventListener('input',()=>{if(editingLimit)editingLimit.draft=ta.value;});
          const actions=node('div',undefined,'lm-edit-btns');
          actions.append(button('Cancelar',()=>{editingLimit=null;renderLimits();}),button('Guardar',async()=>{
            const text=clean(ta.value);if(!text)return;
            const next={...limits,[side]:limits[side].map(x=>x.id===item.id?{...x,text,edited:Date.now()}:x)};
            if(await changeLimit(next,{type:'limit.edit',side,id:item.id,text},'Límite actualizado')){editingLimit=null;renderLimits();}
          }));
          li.append(ta,actions);
        }else{
          const meta=node('div',undefined,'lm-meta'),actions=node('div',undefined,'lm-acts');
          const edit=button('Editar',()=>{editingLimit={side,id:item.id,draft:item.text};renderLimits();document.querySelector('#limites textarea[aria-label="Editar límite"]')?.focus();});
          const del=button('Borrar',async()=>{
            if(!del.classList.contains('sure')){del.classList.add('sure');del.textContent='¿Seguro?';setTimeout(()=>{del.classList.remove('sure');del.textContent='Borrar';},3000);return;}
            await changeLimit({...limits,[side]:limits[side].filter(x=>x.id!==item.id)},{type:'limit.remove',side,id:item.id},'Límite eliminado');
          });del.classList.add('lm-del');
          actions.append(edit,del);meta.append(node('span',(item.edited?'Actualizado ':'')+limitDate(item.edited??item.ts),'lm-date'),actions);
          li.append(node('p',item.text),meta);
        }
        ul.append(li);
      }
    });
    if(editingLimit&&!limits[editingLimit.side].some(x=>x.id===editingLimit.id)){editingLimit=null;limitStatus.textContent='El límite que editabas fue eliminado.';}
  }
  document.querySelectorAll('#limites .lm-col').forEach(col=>{
    const side=col.dataset.side,ta=col.querySelector('.lm-write textarea'),btn=col.querySelector('.lm-add');
    async function add(){
      const text=clean(ta.value);if(!text||btn.disabled||syncBusy)return;
      if(limits[side].length>=60){limitStatus.textContent='Máximo 60 límites por persona.';return;}
      btn.disabled=true;
      try{
        const entry={id:uid(),text,ts:Date.now()};
        if(await changeLimit({...limits,[side]:[...limits[side],entry]},{type:'limit.add',side,entry},'Límite guardado'))ta.value='';
      }finally{btn.disabled=false;}
    }
    btn.addEventListener('click',add);ta.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();add();}});
  });
  $('lmImport').addEventListener('click',async()=>{
    if(!shared()||syncBusy)return;
    const entries=localToImport();
    if(!confirm('¿Compartir los límites locales con tu pareja? Se conservarán también en este dispositivo. Los acuerdos compartidos existentes no se reemplazan.'))return;
    if(await change(limitKey,limits,{type:'limit.import',entries},limitStatus))limitStatus.textContent='Límites locales compartidos para ambos.';
  });
  $('lmRefresh').addEventListener('click',async()=>{
    if(!shared()||syncBusy)return;
    await refreshShared(true);limitStatus.textContent=syncStatus.textContent;
  });
  renderLimits();

  $('syncForm').addEventListener('submit',async event=>{
    event.preventDefault();if(syncBusy||$('diarySave').disabled)return;
    const code=$('syncCode').value.trim();if(!/^[A-Za-z0-9_-]{43}$/.test(code)){syncStatus.textContent='La clave debe tener 43 caracteres.';return;}
    setBusy(true);syncStatus.textContent='Conectando…';
    try{
      const state=await requestShared(code);
      if(!state)throw new Error('No se pudo iniciar la sesión.');
      sharedCode=code;$('syncCode').value='';editingLimit=null;
      document.querySelectorAll('#limites .lm-write textarea').forEach(x=>x.value='');
      applyShared(state);renderLimits();$('lmStatus').textContent='';modes();
      $('planForm').reset();$('planDate').value=today();$('diaryForm').reset();$('diaryDate').value=today();
      syncStatus.textContent='Rincón compartido conectado.';
    }catch(e){syncStatus.textContent=e.message||'No se pudo conectar.';}
    finally{setBusy(false);}
  });
  $('syncLogout').addEventListener('click',async()=>{if(syncBusy||$('diarySave').disabled)return;if(accountMode){try{const res=await fetch('/api/couple?action=logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});if(!res.ok&&res.status!==401)throw Error();}catch{syncStatus.textContent='No se pudo cerrar la sesión. Reintenta.';return;}}leaveShared();});
  async function connectAccount(){
    try{
      const res=await fetch('/api/couple?action=session',{cache:'no-store'}),data=await res.json();
      accountMode=(res.ok&&['Duque0508','AmorMio'].includes(data.user))||res.status===401||!!data.accountMode;
      if(!accountMode)return;
      $('syncHelp').textContent='Entra a nuestro espacio privado con tu propio usuario para sincronizar planes, vales, diario y acuerdos.';
      if(res.ok){
        const code='account:'+data.user;
        if(sharedCode===code)return;
        const state=await requestShared(code);sharedCode=code;editingLimit=null;applyShared(state);renderLimits();syncStatus.textContent='Sesión individual conectada.';
      }
      modes();
    }catch{/* Existing local mode remains usable while offline. */}
  }
  connectAccount();
  $('syncRefresh').addEventListener('click',()=>refreshShared(true));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshShared(false);});
  setInterval(()=>refreshShared(false),30000);
  modes();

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

