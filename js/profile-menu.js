'use strict';
(function(){
 const get=id=>document.getElementById(id),wrap=get('coupleAccount'),toggle=get('accountToggle'),menu=get('accountMenu');
 if(!wrap||!toggle||!menu)return;
 const avatar=get('accountAvatar'),unread=get('accountUnread'),name=get('accountName'),handle=get('accountHandle'),login=get('accountLogin'),logout=get('logout');
 let epoch=0,signedIn=false;
 function setOpen(open,focus=false){menu.hidden=!open;toggle.setAttribute('aria-expanded',String(open));if(focus)toggle.focus();}
 toggle.addEventListener('click',()=>setOpen(menu.hidden));
 document.addEventListener('click',e=>{if(!wrap.contains(e.target))setOpen(false);});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){e.preventDefault();setOpen(false,true);}});
 menu.addEventListener('click',e=>{if(e.target.closest('a'))setOpen(false);});
 function apply(data){
  signedIn=typeof data?.user==='string'&&['Duque0508','AmorMio'].includes(data.user);
  name.textContent=signedIn?(data.name||data.user):'Nuestro espacio';handle.textContent=signedIn?'@'+data.user:'Acceso privado';
  login.hidden=signedIn;logout.hidden=!signedIn;avatar.replaceChildren();
  if(signedIn){
   avatar.dataset.signedIn='true';const photo=data.photo;
   if(photo?.mime==='image/jpeg'&&typeof photo.base64==='string'){const image=document.createElement('img');image.src='data:image/jpeg;base64,'+photo.base64;image.alt='';avatar.append(image);}
   else avatar.textContent=(data.name||data.user).slice(0,1).toUpperCase();
  }else delete avatar.dataset.signedIn;
  unread.hidden=!signedIn||!data.unread;unread.textContent=data?.unread>9?'9+':String(data?.unread||'');
 }
 async function refresh(){
  const at=++epoch;
  try{
   const res=await fetch('/api/couple?action=menu',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
   const data=res.ok?await res.json():null;if(at===epoch)apply(data);
  }catch{if(at===epoch)apply(null);}
 }
 // The social page handles logout itself so that its draft fields and messages are cleared. On the story, reload after closing the server-side session.
 if(!document.getElementById('loginForm'))logout.addEventListener('click',async()=>{
  logout.disabled=true;
  try{const res=await fetch('/api/couple?action=logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',cache:'no-store'});if(!res.ok&&res.status!==401)throw Error();apply(null);location.reload();}
  catch{logout.textContent='No se pudo salir. Reintentar';}finally{logout.disabled=false;}
 });
 document.addEventListener('couple:session',()=>{epoch++;apply(null);setOpen(false);refresh();});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
 setInterval(()=>{if(!document.hidden)refresh();},30000);refresh();
})();
