'use strict';
(async()=>{
 const params=new URLSearchParams(location.search), status=document.getElementById('connectionResult');
 history.replaceState(null,'',location.pathname);
 if(params.has('error')||!params.get('code')||!params.get('state')){status.textContent='No se concedió el acceso a Spotify. Puedes intentarlo de nuevo.';return;}
 try {
  const r=await fetch('/api/couple?action=spotify.auth.finish',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:params.get('code'),state:params.get('state')}),cache:'no-store',redirect:'error'});
  if(!r.ok)throw Error();
  location.replace('/#spotify');
 }catch{status.textContent='No se pudo completar la conexión. Verifica tu sesión y vuelve a intentarlo.';}
})();
