// Own author permission, independent from the couple's shared editing rights.
function initEllaSpace({getCode}){
  const $=id=>document.getElementById(id);
  const status=$('ellaStatus'),form=$('ellaForm'),list=$('ellaEntries'),canvas=$('ellaCanvas'),ctx=canvas.getContext('2d');
  let pair=null,writer=null,items=[],revision=-1,busy=false,epoch=0,editing=null,recorded=null,recording=null,stream=null,recordTimer=null,preview=null,drawing=false,drew=false,point=null;
  const urls=new Set();
  const objectURL=blob=>{const u=URL.createObjectURL(blob);urls.add(u);return u;};
  function release(){for(const u of urls)URL.revokeObjectURL(u);urls.clear();}
  const elem=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
  function action(text,fn){const b=elem('button',text);b.type='button';b.className='rincon-action';b.onclick=fn;return b;}
  function clearCanvas(){ctx.fillStyle='#fff6ed';ctx.fillRect(0,0,canvas.width,canvas.height);drew=false;point=null;}
  clearCanvas();
  const position=e=>{const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)*canvas.width/r.width,y:(e.clientY-r.top)*canvas.height/r.height};};
  function stroke(p){ctx.strokeStyle=$('ellaColor').value;ctx.lineWidth=Number($('ellaBrush').value);ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(point.x,point.y);ctx.lineTo(p.x+0.001,p.y);ctx.stroke();point=p;drew=true;}
  canvas.addEventListener('pointerdown',e=>{if(!writer||busy||editing)return;canvas.setPointerCapture(e.pointerId);drawing=true;point=position(e);stroke(point);});
  canvas.addEventListener('pointermove',e=>{if(drawing&&point)stroke(position(e));});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>{drawing=false;point=null;});
  $('ellaClear').onclick=clearCanvas;
  function clearAudio(){if(preview){URL.revokeObjectURL(preview);preview=null;}$('ellaAudioPreview').removeAttribute('src');$('ellaAudioPreview').hidden=true;recorded=null;}
  function stopRecording(discard=false){
    clearTimeout(recordTimer);
    const rec=recording;recording=null;
    if(rec&&rec.state!=='inactive'){if(discard)rec.ondataavailable=rec.onstop=null;rec.stop();}
    if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}
    $('ellaRecord').disabled=false;$('ellaStop').disabled=true;
  }
  function resetForm(){
    stopRecording(true);clearAudio();clearCanvas();form.reset();$('ellaSave').disabled=false;editing=null;$('ellaType').disabled=false;$('ellaCancel').hidden=true;$('ellaSave').textContent='Publicar para nosotros';typeChanged();
  }
  function typeChanged(){
    const kind=$('ellaType').value;
    $('ellaText').required=kind==='text';
    $('ellaPhotoArea').hidden=!!editing||kind!=='photo';
    $('ellaAudioArea').hidden=!!editing||kind!=='audio';
    $('ellaDrawingArea').hidden=!!editing||kind!=='drawing';
    if(kind!=='audio')stopRecording(true);
  }
  $('ellaType').onchange=typeChanged;
  $('ellaCancel').onclick=resetForm;
  $('ellaAudio').onchange=clearAudio;
  $('ellaRecord').onclick=async()=>{
    if(!writer||busy||!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){status.textContent='No se puede grabar aquí; puedes subir un archivo de audio.';return;}
    const generation=epoch;
    try{
      stopRecording(true);clearAudio();$('ellaAudio').value='';
      const s=await navigator.mediaDevices.getUserMedia({audio:true});
      if(generation!==epoch||!writer||$('ellaType').value!=='audio'||editing){s.getTracks().forEach(t=>t.stop());return;}
      stream=s;
      const mime=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(x=>MediaRecorder.isTypeSupported(x));
      const rec=new MediaRecorder(s,mime?{mimeType:mime,audioBitsPerSecond:48000}:undefined);
      recording=rec;const chunks=[];
      rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      rec.onstop=()=>{
        if(generation!==epoch||!writer)return;
        const blob=new Blob(chunks,{type:rec.mimeType.split(';')[0]||'audio/webm'});
        if(blob.size>1500000){status.textContent='Audio demasiado grande; graba uno más corto.';return;}
        recorded=blob;preview=URL.createObjectURL(blob);$('ellaAudioPreview').src=preview;$('ellaAudioPreview').hidden=false;status.textContent='Grabación lista para publicar.';
      };
      rec.start();$('ellaRecord').disabled=true;$('ellaStop').disabled=false;status.textContent='Grabando… máximo 60 segundos.';
      recordTimer=setTimeout(()=>stopRecording(),60000);
    }catch{stopRecording(true);status.textContent='No se pudo acceder al micrófono. Puedes subir un audio.';}
  };
  $('ellaStop').onclick=()=>stopRecording();
  async function request(code,secret,op,media){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
    try{
      const account=code.startsWith('account:'),headers=account?{}:{Authorization:'Bearer '+code};
      if(secret&&!account)headers['X-Ella-Key']=secret;
      if(op)headers['Content-Type']='application/json';
      const res=await fetch('/api/ella'+(media?'?media='+encodeURIComponent(media):''),{method:op?'POST':'GET',headers,body:op?JSON.stringify(op):undefined,cache:'no-store',redirect:'error',signal:controller.signal});
      if(!res.ok){
        const data=await res.json().catch(()=>({}));
        const e=new Error(({not_configured:'Este rincón aún requiere activar sus claves en Netlify.',writer_required:'La clave de edición no es válida.',unauthorized:'Vuelve a conectar la clave de pareja.',limit:'El espacio está lleno. Borra una publicación o usa un archivo más pequeño.',invalid:'El archivo o mensaje no cumple los requisitos.',conflict:'Otro cambio llegó al mismo tiempo. Intenta nuevamente.',missing:'La publicación ya no está disponible.'})[data.error]||'No se pudo conectar. Intenta nuevamente.');e.status=res.status;throw e;
      }
      return media?res.blob():res.json();
    }finally{clearTimeout(timer);}
  }
  function modes(){
    $('ellaConnect').hidden=!!pair;$('ellaSession').hidden=!pair;
    const account=pair?.startsWith('account:');
    $('ellaUnlock').hidden=!!writer||!!account;$('ellaLock').hidden=!writer||!!account;form.hidden=!writer;
    $('ellaMode').textContent=!pair?'Conecta el rincón compartido para ver sus publicaciones.':writer?'Este espacio es tuyo. Solo tú puedes publicar, editar y borrar.':'Puedes leer y escuchar sus publicaciones. Solo ella puede editarlas desde su cuenta.';
  }
  function render(){
    release();list.replaceChildren();
    if(!pair)return;
    if(!items.length){list.append(elem('p','Todavía no hay publicaciones.'));return;}
    for(const item of items){
      const card=elem('article'),title=elem('h3',item.title),date=elem('small',new Date(item.created).toLocaleDateString('es-CO'));
      card.append(date,title);if(item.text)card.append(elem('p',item.text));
      if(item.hasMedia){
        const load=action(item.kind==='audio'?'Escuchar audio':item.kind==='drawing'?'Ver dibujo':'Ver foto',async()=>{
          const current=epoch,code=pair;load.disabled=true;
          try{
            const blob=await request(code,null,null,item.id);
            if(current!==epoch||!load.isConnected)return;
            const media=elem(item.kind==='audio'?'audio':'img');
            media.src=objectURL(blob);
            if(item.kind==='audio')media.controls=true;else{media.alt=item.title;media.decoding='async';}
            load.replaceWith(media);
          }catch(e){if(current===epoch){status.textContent=e.message;load.disabled=false;}}
        });card.append(load);
      }
      if(writer){
        card.append(action('Editar',()=>{
          if(busy)return;
          resetForm();editing=item.id;$('ellaType').value=item.kind;$('ellaType').disabled=true;$('ellaTitle').value=item.title;$('ellaText').value=item.text;$('ellaCancel').hidden=false;$('ellaSave').textContent='Guardar edición';typeChanged();$('ellaTitle').focus();
        }),action('Borrar',async()=>{
          if(!writer||busy||!confirm('¿Borrar esta publicación para ambos?'))return;
          await mutate({type:'remove',id:item.id});
        }));
      }
      list.append(card);
    }
  }
  function apply(data,force=false){
    if(!Array.isArray(data.entries)||typeof data.canEdit!=='boolean')throw Error('Respuesta no válida.');
    const changed=revision!==data.revision;items=data.entries;revision=data.revision;
    if(changed||force)render();
  }
  function lock(){
    epoch++;writer=null;busy=false;resetForm();$('ellaKey').value='';modes();render();
  }
  function sessionChanged(){
    const code=getCode();if(code===pair)return;
    epoch++;pair=code;writer=code==='account:AmorMio'?'account':null;busy=false;revision=-1;items=[];resetForm();$('ellaKey').value='';status.textContent='';modes();render();
    if(pair)refresh(true);
  }
  async function refresh(manual=false){
    if(!pair||busy||document.hidden)return;
    const current=epoch;busy=true;if(manual)status.textContent='Actualizando…';
    try{const data=await request(pair,writer);if(epoch!==current)return;apply(data);status.textContent='Rincón actualizado.';}
    catch(e){if(epoch===current){if((e.status===403||e.status===401)&&writer)lock();status.textContent=e.message;}}
    finally{if(epoch===current)busy=false;}
  }
  $('ellaRefresh').onclick=()=>refresh(true);
  $('ellaLock').onclick=()=>{lock();status.textContent='Edición cerrada.';};
  $('ellaUnlock').onsubmit=async e=>{
    e.preventDefault();if(!pair||busy)return;
    const secret=$('ellaKey').value.trim(),current=epoch;busy=true;
    try{
      const data=await request(pair,secret);
      if(current!==epoch)return;if(!data.canEdit)throw Error('Acceso de edición denegado.');
      writer=secret;$('ellaKey').value='';modes();apply(data,true);status.textContent='Acceso de autora activado.';
    }catch(e){if(current===epoch)status.textContent=e.message;}
    finally{if(current===epoch)busy=false;}
  };
  const encode=blob=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=reject;reader.onload=()=>resolve({mime:blob.type,base64:String(reader.result).split(',')[1]});reader.readAsDataURL(blob);});
  const asJpeg=(source)=>new Promise((resolve,reject)=>source.toBlob(b=>b&&b.size<=250000?resolve(b):reject(Error('Foto o dibujo demasiado grande.')),'image/jpeg',0.78));
  async function photo(file){
    if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8000000)throw Error('Selecciona una foto JPG, PNG o WebP de hasta 8 MB.');
    const image=await createImageBitmap(file);try{
      const c=document.createElement('canvas'),scale=Math.min(1,800/Math.max(image.width,image.height));c.width=Math.max(1,Math.round(image.width*scale));c.height=Math.max(1,Math.round(image.height*scale));c.getContext('2d').drawImage(image,0,0,c.width,c.height);return await asJpeg(c);
    }finally{image.close();}
  }
  async function audio(){
    let file=recorded||$('ellaAudio').files[0];if(!file||file.size>1500000)throw Error('Selecciona un audio de hasta 1,5 MB.');
    let mime=file.type.split(';')[0];if(mime==='audio/x-m4a'||mime==='video/mp4')mime='audio/mp4';if(mime==='audio/x-wav')mime='audio/wav';
    if(!['audio/mpeg','audio/mp4','audio/webm','audio/ogg','audio/wav'].includes(mime))throw Error('Formato de audio no compatible.');
    return new Blob([file],{type:mime});
  }
  async function mutate(op){
    if(!writer||!pair||busy)return false;
    const current=epoch;busy=true;$('ellaSave').disabled=true;status.textContent='Guardando…';
    try{
      const data=await request(pair,writer,op);
      if(epoch!==current)return false;apply(data);status.textContent='Publicación sincronizada para ambos.';return true;
    }catch(e){if(epoch===current){if(e.status===403)lock();status.textContent=e.message;}return false;}
    finally{if(epoch===current)busy=false;$('ellaSave').disabled=false;}
  }
  form.onsubmit=async e=>{
    e.preventDefault();if(!writer||busy||recording)return;
    const current=epoch,title=$('ellaTitle').value.trim(),text=$('ellaText').value.trim(),kind=$('ellaType').value;
    if(!title||kind==='text'&&!text)return;
    busy=true;$('ellaSave').disabled=true;
    try{
      let media=null;
      if(!editing){
        if(kind==='photo')media=await encode(await photo($('ellaPhoto').files[0]));
        if(kind==='audio')media=await encode(await audio());
        if(kind==='drawing'){if(!drew)throw Error('Dibuja algo primero.');media=await encode(await asJpeg(canvas));}
      }
      if(current!==epoch)return;
      const op=editing?{type:'edit',id:editing,title,text}:{type:'add',id:crypto.randomUUID(),kind,title,text,media};
      busy=false;if(await mutate(op))resetForm();
    }catch(err){if(epoch===current)status.textContent=err.message||'No se pudo preparar el archivo.';}
    finally{if(epoch===current){busy=false;$('ellaSave').disabled=false;}}
  };
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  setInterval(()=>refresh(),30000);modes();typeChanged();
  return {sessionChanged};
}

