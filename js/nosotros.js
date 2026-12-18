'use strict';
const $=id=>document.getElementById(id),node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
let state=null,self=null,busy=false,tab='profiles',generation=0;
const status=msg=>$('status').textContent=msg;
async function api(query='',op){
 const res=await fetch('/api/couple'+query,{method:op?'POST':'GET',headers:op?{'Content-Type':'application/json'}:{},body:op?JSON.stringify(op):undefined,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(18000)});
 const data=await res.json().catch(()=>({}));
 if(!res.ok){const e=new Error(({not_configured:'El acceso privado aún necesita activarse en Netlify.',credentials:'Usuario o contraseña incorrectos.',rate:'Demasiados intentos; espera antes de volver a intentar.',unauthorized:'Inicia sesión para continuar.',limit:'El espacio está lleno. Borra mensajes antiguos o envía un archivo más pequeño.',conflict:'Otro cambio llegó al mismo tiempo. Reintenta.',invalid:'Revisa el texto o el formato del archivo.'})[data.error]||'No se pudo completar la solicitud.');e.code=res.status;throw e;}return data;
}
function setSession(user){
 generation++;self=user;state=null;$('login').hidden=!!user;$('space').hidden=!user;$('logout').hidden=!user;document.dispatchEvent(new Event('couple:session'));
 if(!user){$('profileCards').replaceChildren();$('chatList').replaceChildren();$('letterList').replaceChildren();$('unread').textContent='';$('profileForm').reset();$('chatForm').reset();$('letterForm').reset();}
}
const date=ts=>new Intl.DateTimeFormat('es-CO',{dateStyle:'short',timeStyle:'short'}).format(ts);
function picture(value,cls,fallback){
 if(!value)return node('div',fallback,cls);
 const img=node('img',null,cls);img.src='data:image/jpeg;base64,'+value.base64;img.alt='';return img;
}
function renderProfiles(){
 const cards=$('profileCards');cards.replaceChildren();
 for(const [name,p] of Object.entries(state.profiles)){
  const card=node('article',null,'card profile'),body=node('div',null,'pbody');
  body.append(picture(p.photo,'avatar',p.name[0]),node('h2',p.name),node('span','@'+name+(name===self?' · Tú':''),'handle'),node('p',p.bio||'Sin descripción todavía.'));
  const ded=state.messages.filter(m=>m.to===name&&m.kind==='dedication');
  if(ded.length){const box=node('div',null,'dedications');box.append(node('strong','Dedicatorias'));for(const m of ded.slice(-3).reverse())box.append(node('p',(m.title?m.title+' — ':'')+m.text));body.append(box);}
  card.append(picture(p.cover,'cover',''),body);cards.append(card);
 }
}
function removeButton(m){const b=node('button','Borrar','small');b.type='button';b.onclick=()=>{if(confirm('¿Borrar este mensaje para ambos?'))mutate({type:'remove',id:m.id});};return b;}
function renderMessages(){
 const chat=$('chatList'),letters=$('letterList');const atBottom=chat.scrollHeight-chat.scrollTop-chat.clientHeight<70;chat.replaceChildren();letters.replaceChildren();
 for(const m of state.messages){
  const normal=m.kind==='chat',box=node('article',null,normal?'bubble'+(m.from===self?' mine':''):'card letter');
  box.append(node('strong',state.profiles[m.from].name));if(!normal)box.append(node('h2',m.title||(m.kind==='letter'?'Carta':'Dedicatoria')));
  if(m.text)box.append(node('p',m.text));
  if(m.mime){const isImage=m.mime==='image/jpeg',media=node(isImage?'img':'audio');media.src='/api/couple?media='+encodeURIComponent(m.id);if(isImage){media.alt='Foto enviada';media.loading='lazy';}else{media.controls=true;media.preload='none';}box.append(media);}
  box.append(node('time',date(m.created)));if(m.from===self)box.append(removeButton(m));(normal?chat:letters).append(box);
 }
 if(!chat.children.length)chat.append(node('p','Todavía no hay mensajes.'));
 if(!letters.children.length)letters.append(node('p','Aquí se quedarán sus cartas y dedicatorias.'));
 if(atBottom)chat.scrollTop=chat.scrollHeight;
 $('unread').textContent=state.unread?'('+state.unread+')':'';
}
function render(data){if(data.user!==self)return;const changed=!state||state.seq!==data.seq;state=data;if(changed){renderProfiles();renderMessages();}}
function fillProfile(){const p=state.profiles[self];$('name').value=p.name;$('bio').value=p.bio;}
async function refresh(first=false){
 if(busy||document.hidden)return;const epoch=generation;busy=true;
 try{const data=await api();if(epoch!==generation)return;render(data);if(first){fillProfile();applyDestination();}status('');}
 catch(e){if(epoch===generation){if(e.code===401)setSession(null);status(e.message);}}finally{busy=false;}
}
async function mutate(op){
 if(!self||busy)return false;const epoch=generation;busy=true;
 try{const data=await api('',op);if(epoch!==generation)return false;render(data);status('Guardado.');return true;}
 catch(e){if(epoch===generation){if(e.code===401)setSession(null);status(e.message);}return false;}finally{busy=false;}
}
async function encode(blob){return new Promise((resolve,reject)=>{const r=new FileReader();r.onerror=reject;r.onload=()=>resolve({mime:blob.type,base64:String(r.result).split(',')[1]});r.readAsDataURL(blob);});}
async function image(file){
 if(file.size>8000000||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Elige una foto JPG, PNG o WebP de hasta 8 MB.');
 const bitmap=await createImageBitmap(file);try{const scale=Math.min(1,720/Math.max(bitmap.width,bitmap.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(bitmap.width*scale));c.height=Math.max(1,Math.round(bitmap.height*scale));c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);
 const b=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.72));if(!b||b.size>200000)throw Error('Elige una foto más pequeña.');return encode(b);}finally{bitmap.close();}
}
async function upload(file){if(file.type.startsWith('image/'))return image(file);if(file.size>1000000)throw Error('Selecciona un audio de hasta 1 MB.');const mime=({'audio/x-m4a':'audio/mp4','video/mp4':'audio/mp4','audio/x-wav':'audio/wav'})[file.type]||file.type.split(';')[0];return encode(new Blob([file],{type:mime}));}
$('loginForm').onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;const submit=e.submitter;submit.disabled=true;status('Entrando…');
 try{const data=await api('?action=login',{user:$('user').value,password:$('password').value});$('password').value='';setSession(data.user);busy=false;await refresh(true);}
 catch(err){status(err.message);}finally{busy=false;submit.disabled=false;$('password').value='';}};
$('logout').onclick=async()=>{if(busy)return;try{await api('?action=logout',{});setSession(null);status('Sesión cerrada.');}catch(e){status(e.message);}};
function selectTab(value){
 const dest=['profiles','chat','letters'].includes(value)?value:'profiles';tab=dest;
 document.querySelectorAll('[data-tab]').forEach(x=>{const selected=x.dataset.tab===dest;x.setAttribute('aria-pressed',String(selected));$(x.dataset.tab).hidden=!selected;});
}
function applyDestination(){
 if(!self)return;
 const hash=location.hash.slice(1);selectTab(hash==='editar'?'profiles':hash);
 if(hash==='editar'){const edit=$('profileEdit');edit.open=true;edit.scrollIntoView({block:'start'});$('name').focus({preventScroll:true});}
}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{selectTab(b.dataset.tab);history.replaceState(null,'','#'+b.dataset.tab);});
window.addEventListener('hashchange',applyDestination);
document.querySelectorAll('[data-profile-dest]').forEach(a=>a.addEventListener('click',()=>{if(location.hash==='#'+a.dataset.profileDest)applyDestination();}));

$('refresh').onclick=()=>refresh();$('read').onclick=()=>state&&mutate({type:'read',through:state.seq});
$('profileForm').onsubmit=async e=>{e.preventDefault();const button=e.submitter;if(button.disabled||busy)return;button.disabled=true;try{const op={type:'profile',name:$('name').value,bio:$('bio').value};for(const [field,remove] of [['photo','removePhoto'],['cover','removeCover']]){const f=$(field).files[0];if($(remove).checked)op[field]=null;else if(f)op[field]=await image(f);}if(await mutate(op)){e.target.reset();fillProfile();document.dispatchEvent(new Event('couple:session'));}}catch(err){status(err.message);}finally{button.disabled=false;}};
$('chatForm').onsubmit=async e=>{e.preventDefault();const button=e.submitter;if(button.disabled||busy)return;button.disabled=true;try{const f=$('chatMedia').files[0],attachment=f?await upload(f):null;if(!$('chatText').value.trim()&&!attachment)return;if(await mutate({type:'send',kind:'chat',id:crypto.randomUUID(),text:$('chatText').value,attachment}))e.target.reset();}catch(err){status(err.message);}finally{button.disabled=false;}};
$('letterForm').onsubmit=async e=>{e.preventDefault();if(await mutate({type:'send',kind:$('letterKind').value,id:crypto.randomUUID(),title:$('letterTitle').value,text:$('letterText').value}))e.target.reset();};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&self)refresh();});setInterval(()=>{if(self)refresh();},12000);
(async()=>{try{const data=await api('?action=session');setSession(data.user);await refresh(true);}catch(e){if(e.code!==401)status(e.message);}})();
