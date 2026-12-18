'use strict';
(() => {
  const $ = id => document.getElementById(id), panel = $('spotifyMusic');
  if (!panel) return;
  const embed = $('spotifyEmbed'), notice = $('spotifyNotice'), form = $('spotifyForm'), input = $('spotifyUrl');
  const play = $('spotifyPlay'), link = $('spotifyLink'), actions = $('spotifyActions'), label = $('musicTrackLabel');
  const progress = $('spotifyProgress'), settings = $('spotifySettings'), volumeNote = $('spotifyVolumeNote');
  const connection = $('spotifyConnection'), connectionStatus = $('spotifyConnectionStatus'), connect = $('spotifyConnect'), disconnect = $('spotifyDisconnect');
  const volume = $('spotifyVolume'), volumeValue = $('spotifyVolumeValue'), volumeRow = $('spotifyVolumeRow');
  const sdkTrack = $('spotifySdkTrack'), sdkControls = $('spotifySdkControls'), cover = $('spotifyCover');
  const valid = id => typeof id === 'string' && /^[A-Za-z0-9]{22}$/.test(id);
  const playlistUrl = id => 'https://open.spotify.com/playlist/' + id;
  const post = async (action,body={}) => {
    const r=await fetch('/api/couple?action='+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',redirect:'error'});
    const data=await r.json().catch(()=>({}));
    if(!r.ok){const error=Error('No se pudo completar la operación con Spotify.');error.code=data.error;throw error;}
    return data;
  };
  let playlistId=null,user=null,available=false,linked=false,persistent=false,controller=null,sdk=null,deviceId=null,sdkStarted=false;
  let generation=0,requestVersion=0,ready=false,started=false,wantPlay=false,waiting=false,playing=false,mode='none',apiPromise,sdkPromise;
  let desiredVolume=30;
  try{const v=localStorage.getItem('couple.spotify.volume');if(v!==null&&Number.isFinite(Number(v)))desiredVolume=Math.max(0,Math.min(100,Math.round(Number(v))));}catch{}
  volume.value=String(desiredVolume);volumeValue.textContent=desiredVolume+'%';
  function parseLink(value) {
    const text=value.trim();
    if(text.startsWith('spotify:playlist:')){const id=text.slice('spotify:playlist:'.length);return valid(id)?id:null;}
    try{const u=new URL(text);if(u.origin!=='https://open.spotify.com'||u.username||u.password)return null;
    return u.pathname.match(/^\/(?:intl-[a-z]{2}\/)?playlist\/([A-Za-z0-9]{22})\/?$/)?.[1]??null;}catch{return null;}
  }
  function loadAPI(){
    if(!apiPromise)apiPromise=new Promise((resolve,reject)=>{
      const script=document.createElement('script'),timeout=setTimeout(()=>reject(Error('Spotify no respondió')),12000);
      window.onSpotifyIframeApiReady=api=>{clearTimeout(timeout);resolve(api);};
      script.src='https://open.spotify.com/embed/iframe-api/v1';script.async=true;script.onerror=()=>{clearTimeout(timeout);reject(Error());};document.head.append(script);
    });
    return apiPromise;
  }
  function loadSDK(){
    if(!sdkPromise)sdkPromise=new Promise((resolve,reject)=>{
      const script=document.createElement('script'),timeout=setTimeout(()=>reject(Error('Spotify no respondió')),15000);
      window.onSpotifyWebPlaybackSDKReady=()=>{clearTimeout(timeout);resolve(window.Spotify);};
      script.src='https://sdk.scdn.co/spotify-player.js';script.async=true;script.onerror=()=>{clearTimeout(timeout);reject(Error());};document.head.append(script);
    });
    return sdkPromise;
  }
  function updatePlayback(paused,position,duration){
    if(typeof paused==='boolean'){playing=!paused;play.textContent=playing?'Pausar':'Reproducir';notice.textContent=playing?'Escuchando nuestra playlist.':'En pausa.';}
    if(Number.isFinite(position)&&Number.isFinite(duration)&&duration>0){progress.hidden=false;progress.style.setProperty('--spotify-progress',Math.max(0,Math.min(100,100*position/duration))+'%');}
  }
  function dispose(){
    ++generation;ready=false;wantPlay=false;waiting=false;
    if(controller)try{controller.destroy();}catch{}
    if(sdk)try{sdk.disconnect();}catch{}
    controller=null;sdk=null;deviceId=null;sdkStarted=false;embed.replaceChildren();play.disabled=true;
    playing=false;mode='none';play.textContent='Reproducir';label.textContent='Nuestra playlist · Spotify';
    progress.hidden=true;progress.style.setProperty('--spotify-progress','0%');
    sdkTrack.hidden=sdkControls.hidden=volumeRow.hidden=true;volume.disabled=true;
    $('spotifyPrev').disabled=$('spotifyNext').disabled=true;cover.hidden=true;cover.removeAttribute('src');
  }
  function openPlayer(){if(!$('musicBody').classList.contains('open'))toggleMusicPlayer();}
  async function token(){
    const at=generation;
    try{const d=await post('spotify.auth.token');if(typeof d.accessToken!=='string')throw Error();return d.accessToken;}
    catch(error){if(at===generation&&['spotify_reconnect','spotify_not_linked'].includes(error.code)){connect.hidden=false;connect.textContent='Volver a conectar Spotify';connection.open=true;}throw error;}
  }
  async function tryPlay(){
    if(!playlistId||!user)return;
    wantPlay=true;
    if(!ready){notice.textContent='Cargando Spotify…';return;}
    if(mode==='embed'&&controller){notice.textContent='Si no comienza, toca el reproductor.';try{controller.play();}catch{notice.textContent='Toca reproducir en Spotify.';}return;}
    if(mode==='sdk'&&sdk&&deviceId){
      const at=generation,p=sdk;
      play.disabled=true;
      try{
        await p.activateElement();
        if(at!==generation)return;
        if(sdkStarted)await p.resume();
        else{
          const accessToken=await token();if(at!==generation)return;
          const response=await fetch('https://api.spotify.com/v1/me/player/play?device_id='+encodeURIComponent(deviceId),{method:'PUT',headers:{Authorization:'Bearer '+accessToken,'Content-Type':'application/json'},body:JSON.stringify({context_uri:'spotify:playlist:'+playlistId})});
          if(!response.ok)throw Error();
          sdkStarted=true;
        }
      }catch{if(at===generation)notice.textContent='No se pudo iniciar. Comprueba tu cuenta Premium o usa el reproductor de Spotify.';}
      finally{if(at===generation)play.disabled=!ready;}
    }
  }
  function fallbackFrame(at){
    if(at!==generation||mode!=='embed'||!playlistId)return;
    controller=null;ready=false;waiting=false;
    const frame=document.createElement('iframe');frame.src='https://open.spotify.com/embed/playlist/'+playlistId;frame.title='Nuestra playlist de Spotify';frame.height='152';
    frame.allow='autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';frame.referrerPolicy='strict-origin-when-cross-origin';
    embed.replaceChildren(frame);notice.textContent='Toca el reproductor de Spotify para escuchar.';
  }
  function mountEmbed(){
    dispose();mode='embed';embed.hidden=false;volumeNote.hidden=false;volumeNote.textContent='Volumen de Spotify: usa los controles del dispositivo.';
    const at=generation,id=playlistId;waiting=true;notice.textContent='Cargando nuestra playlist…';
    const node=document.createElement('div');embed.append(node);
    loadAPI().then(api=>{
      if(at!==generation||mode!=='embed')return;
      api.createController(node,{width:'100%',height:152,uri:'spotify:playlist:'+id},c=>{
        if(at!==generation||mode!=='embed'){try{c.destroy();}catch{}return;}
        controller=c;
        c.addListener('ready',()=>{if(at!==generation)return;ready=true;waiting=false;play.disabled=false;notice.textContent='Lista para escuchar.';if(wantPlay)tryPlay();});
        c.addListener('playback_started',()=>{if(at===generation)updatePlayback(false);});
        c.addListener('playback_update',e=>{if(at===generation&&e.data)updatePlayback(e.data.isPaused,e.data.position,e.data.duration);});
      });
    }).catch(()=>fallbackFrame(at));
    setTimeout(()=>{if(at===generation&&waiting){if(controller)try{controller.destroy();}catch{}++generation;fallbackFrame(generation);}},15000);
  }
  function sdkFailure(at){
    if(at!==generation)return;
    connectionStatus.textContent='La reproducción directa no está disponible. Comprueba Premium o vuelve a enlazar tu cuenta.';
    mountEmbed();
  }
  async function setVolume(value,at=generation){
    const p=sdk;
    if(!p||mode!=='sdk'||!ready)return;
    try{
      await p.setVolume(value/100);
      const actual=await p.getVolume();
      if(at!==generation)return;
      if(!Number.isFinite(actual)||Math.abs(actual-value/100)>.06)throw Error();
      desiredVolume=Math.round(actual*100);volume.value=String(desiredVolume);volumeValue.textContent=desiredVolume+'%';volume.disabled=false;
      try{localStorage.setItem('couple.spotify.volume',String(desiredVolume));}catch{}
    }catch{if(at===generation){volumeRow.hidden=true;volume.disabled=true;volumeNote.hidden=false;volumeNote.textContent='Este dispositivo controla el volumen con sus botones físicos.';}}
  }
  function updateTrack(state){
    if(!state)return;
    sdkStarted=true;updatePlayback(state.paused,state.position,state.duration);
    const t=state.track_window?.current_track;if(!t)return;
    $('spotifyTrackName').textContent=t.name||'Nuestra playlist';$('spotifyTrackArtist').textContent=(t.artists||[]).map(a=>a.name).filter(Boolean).join(', ')||'Spotify';
    label.textContent=(t.name||'Nuestra playlist')+' · Spotify';
    const image=t.album?.images?.[0]?.url;
    try{const u=new URL(image);if(u.protocol!=='https:'||!/(^|\.)(scdn\.co|spotifycdn\.com)$/.test(u.hostname))throw Error();cover.src=u.href;cover.hidden=false;}catch{cover.hidden=true;cover.removeAttribute('src');}
    const trackId=t.uri?.match(/^spotify:track:([A-Za-z0-9]{22})$/)?.[1];link.href=trackId?'https://open.spotify.com/track/'+trackId:playlistUrl(playlistId);
  }
  function mountSDK(){
    dispose();mode='sdk';embed.hidden=true;volumeNote.hidden=true;sdkTrack.hidden=sdkControls.hidden=false;
    $('spotifyTrackName').textContent='Nuestra playlist';$('spotifyTrackArtist').textContent='Spotify';
    const at=generation;waiting=true;notice.textContent='Conectando Spotify…';
    loadSDK().then(Spotify=>{
      if(at!==generation||!Spotify?.Player)return;
      const p=new Spotify.Player({name:'Mi niña · Spotify',volume:desiredVolume/100,getOAuthToken:cb=>{token().then(value=>{if(at===generation)cb(value);}).catch(()=>sdkFailure(at));}});
      sdk=p;
      for(const event of ['initialization_error','authentication_error','account_error'])p.addListener(event,()=>sdkFailure(at));
      p.addListener('playback_error',()=>{if(at===generation)notice.textContent='Spotify no pudo reproducir esta canción.';});
      p.addListener('not_ready',()=>{if(at===generation){ready=false;play.disabled=true;notice.textContent='Spotify se desconectó.';}});
      p.addListener('player_state_changed',state=>{if(at===generation)updateTrack(state);});
      p.addListener('ready',({device_id})=>{
        if(at!==generation)return;
        deviceId=device_id;ready=true;waiting=false;play.disabled=false;
        $('spotifyPrev').disabled=$('spotifyNext').disabled=false;notice.textContent='Spotify conectado.';
        volumeRow.hidden=false;setVolume(desiredVolume,at);if(wantPlay)tryPlay();
      });
      p.connect().then(ok=>{if(!ok)sdkFailure(at);}).catch(()=>sdkFailure(at));
    }).catch(()=>sdkFailure(at));
    setTimeout(()=>{if(at===generation&&waiting)sdkFailure(at);},20000);
  }
  function mount(){
    if(!playlistId||!user){dispose();embed.hidden=true;actions.hidden=true;volumeNote.hidden=true;notice.textContent=user?(user==='Duque0508'?'Agrega el enlace de tu playlist.':'Duque todavía no ha elegido una playlist.'):'Inicia sesión para escuchar nuestra playlist.';return;}
    actions.hidden=false;link.href=playlistUrl(playlistId);
    if(available&&linked)mountSDK();else mountEmbed();
  }
  function apply(data){
    const nextUser=['Duque0508','AmorMio'].includes(data?.user)?data.user:null;
    const nextId=nextUser&&valid(data.playlistId)?data.playlistId:null;
    const nextAvailable=!!nextUser&&data?.spotifyAuth?.available===true,nextLinked=nextAvailable&&data.spotifyAuth.linked===true;
    const nextPersistent=nextAvailable&&data.spotifyAuth.persistent===true;
    const changed=user!==nextUser||playlistId!==nextId||available!==nextAvailable||linked!==nextLinked||persistent!==nextPersistent;
    user=nextUser;playlistId=nextId;available=nextAvailable;linked=nextLinked;persistent=nextPersistent;
    $('spotifyLogin').hidden=!!user;
    settings.hidden=form.hidden=user!=='Duque0508';if(user!=='Duque0508'||!playlistId)settings.open=user==='Duque0508'&&!playlistId;
    input.value=playlistId&&user==='Duque0508'?playlistUrl(playlistId):'';$('spotifyRemove').disabled=!playlistId;
    connection.hidden=!user;connect.hidden=!available||linked;disconnect.hidden=!linked;
    connect.textContent='Conectar mi Spotify';
    connectionStatus.textContent=linked?(persistent?'Tu cuenta está vinculada y se recordará aunque cierres sesión.':'Cuenta conectada para este dispositivo.'):available?(persistent?'Conecta tu cuenta Premium una vez; quedará vinculada a tu usuario.':user==='AmorMio'?'La playlist ya está disponible para ti. Conectar tu propia cuenta Premium es opcional.':'Conecta tu cuenta Premium para controlar el volumen aquí.'):'Conexión directa pendiente de habilitar.';
    if(changed||mode==='none')mount();
    if(started&&playlistId&&changed){openPlayer();tryPlay();}
  }
  async function refresh(){
    const v=++requestVersion;
    try{const r=await fetch('/api/couple?action=spotify',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
      if(v!==requestVersion)return;
      if(!r.ok){if(r.status===401||r.status===503)apply(null);else notice.textContent='Spotify no está disponible.';return;}
      const data=await r.json();if(v===requestVersion)apply(data);
    }catch{notice.textContent='No se pudo consultar Spotify. Vuelve a cargar la página.';}
  }
  async function save(id){
    if(user!=='Duque0508')return;
    ++requestVersion;for(const b of form.querySelectorAll('button'))b.disabled=true;
    try{apply(await post('spotify',{type:'spotify.set',playlistId:id}));if(id)settings.open=false;else notice.textContent='Playlist retirada.';}
    catch(e){notice.textContent=e.message;}
    finally{for(const b of form.querySelectorAll('button'))b.disabled=false;$('spotifyRemove').disabled=!playlistId;}
  }
  form.addEventListener('submit',e=>{e.preventDefault();const id=parseLink(input.value);if(!id){notice.textContent='Pega un enlace válido de una playlist de Spotify.';return;}save(id);});
  $('spotifyRemove').addEventListener('click',()=>save(null));
  play.addEventListener('click',async()=>{if(playing&&ready){try{if(mode==='sdk')await sdk.pause();else controller.pause();}catch{notice.textContent='Usa los controles de Spotify.';}return;}tryPlay();});
  $('spotifyPrev').addEventListener('click',()=>sdk?.previousTrack().catch(()=>{notice.textContent='No se pudo cambiar de canción.';}));
  $('spotifyNext').addEventListener('click',()=>sdk?.nextTrack().catch(()=>{notice.textContent='No se pudo cambiar de canción.';}));
  volume.addEventListener('input',()=>{volumeValue.textContent=volume.value+'%';});
  volume.addEventListener('change',()=>{volume.disabled=true;setVolume(Number(volume.value));});
  connect.addEventListener('click',async()=>{
    connect.disabled=true;
    try{const d=await post('spotify.auth.start');const u=new URL(d.url);if(u.origin!=='https://accounts.spotify.com'||u.pathname!=='/authorize')throw Error();location.assign(u.href);}
    catch{connectionStatus.textContent='No se pudo iniciar la conexión. Inténtalo de nuevo.';connect.disabled=false;}
  });
  disconnect.addEventListener('click',async()=>{
    disconnect.disabled=true;try{await post('spotify.auth.disconnect');started=false;await refresh();}catch{connectionStatus.textContent='No se pudo desconectar.';}finally{disconnect.disabled=false;}
  });
  document.querySelector('.hero .btn[onclick="start()"]')?.addEventListener('click',()=>{started=true;if(user&&playlistId){openPlayer();tryPlay();}});
  document.addEventListener('couple:session',refresh);
  if(location.hash==='#spotify'){openPlayer();history.replaceState(null,'',location.pathname);}
  refresh();
})();
