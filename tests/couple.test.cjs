const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomBytes,randomUUID}=require('node:crypto');
const {fixture}=require('./rincon-fixture.cjs');
const base='https://deploy-preview-2--mi-mujeer.netlify.app';
const pw={Duque0508:'fake-password-for-duque',AmorMio:'fake-password-for-amor'};
async function setup(options={}){
 const {hashPassword}=await import('../netlify/lib/couple-session.mjs');
 const {createCoupleHandler}=await import('../netlify/lib/couple-api.mjs');
 const f=fixture(),env={COUPLE_PREVIEW_SESSION_KEY:randomBytes(32).toString('base64url'),COUPLE_PREVIEW_DUQUE_HASH:await hashPassword(pw.Duque0508),COUPLE_PREVIEW_AMOR_HASH:await hashPassword(pw.AmorMio),RINCON_SYNC_PREVIEW_KEY:'A'.repeat(43),ELLA_PREVIEW_KEY:'B'.repeat(43)};
 Object.assign(env,options.env||{});
 const h=createCoupleHandler({env,getStore:f.getStore,spotifyFetch:options.spotifyFetch});
 const req=(op=null,cookie='',query='',origin=base,host=base)=>h(new Request(host+'/api/couple'+query,{method:op?'POST':'GET',headers:{...(op?{'content-type':'application/json',origin}:{}),...(cookie?{cookie}:{})},body:op?JSON.stringify(op):undefined}));
 const login=async user=>{const r=await req({user,password:pw[user]},'','?action=login');assert.equal(r.status,200);const c=r.headers.get('set-cookie');assert.match(c,/Secure; HttpOnly; SameSite=Strict/);return c.split(';')[0];};
 return {env,f,req,login};
}
test('Cuentas cerradas, contraseña, cookie, origen, host y revocación',async()=>{
 const {req,login}=await setup();
 assert.equal((await req()).status,401);
 assert.equal((await req({user:'tercero',password:'fake-password-other'},'','?action=login')).status,401);
 assert.equal((await req({user:'Duque0508',password:'incorrect-fake-password'},'','?action=login')).status,401);
 assert.equal((await req({user:'Duque0508',password:pw.Duque0508},'','?action=login','https://wrong.example')).status,403);
 const a=await login('Duque0508');assert.equal((await req(null,a+'x')).status,401);
 assert.equal((await req(null,a,'?action=session')).status,200);
 assert.equal((await req(null,a,'','', 'https://mi-mujeer.netlify.app')).status,503);
 assert.equal((await req({},a,'?action=logout')).status,200);
 assert.equal((await req(null,a)).status,401);
});
test('Dos cuentas: edición solo propia, chat, foto/audio, carta, dedicatoria, avisos y lectura',async()=>{
 const {req,login}=await setup();const a=await login('Duque0508'),b=await login('AmorMio');
 await req({type:'profile',user:'AmorMio',name:'Perfil A',bio:'Bio A'},a);
 let data=await (await req(null,b)).json();assert.equal(data.profiles.Duque0508.name,'Perfil A');assert.equal(data.profiles.AmorMio.name,'AmorMio');
 const id=randomUUID(),photo={mime:'image/jpeg',base64:Buffer.from([255,216,255,217]).toString('base64')};
 const audio={mime:'audio/mpeg',base64:Buffer.from('ID3fixture').toString('base64')};
 const sends=[{type:'send',id,kind:'chat',text:'Hola ficticio',attachment:photo},{type:'send',id:randomUUID(),kind:'chat',text:'Audio ficticio',attachment:audio},{type:'send',id:randomUUID(),kind:'letter',text:'Carta ficticia'},{type:'send',id:randomUUID(),kind:'dedication',text:'Dedicatoria ficticia'}];
 for(const op of sends)assert.equal((await req(op,a)).status,200);
 data=await (await req(null,b)).json();assert.equal(data.messages.length,4);assert.equal(data.unread,4);assert.equal(data.messages[0].from,'Duque0508');assert.equal(data.messages[0].attachment,undefined);
 assert.equal((await req(null,'','?media='+id)).status,401);
 assert.equal((await req(null,b,'?media='+id)).headers.get('content-type'),'image/jpeg');
 assert.equal((await req({type:'remove',id},b)).status,403);
 await req({type:'read',through:data.seq},b);assert.equal((await (await req(null,b)).json()).unread,0);
 assert.equal((await req({type:'remove',id},a)).status,200);
});
test('Cuenta individual sustituye las claves antiguas y solo AmorMio edita su rincón',async()=>{
 const {f,env,login}=await setup(),a=await login('Duque0508'),b=await login('AmorMio');
 const {createHandler}=await import('../netlify/lib/rincon-sync.mjs'),{createEllaHandler}=await import('../netlify/lib/ella-space.mjs');
 const handlers={rincon:createHandler({getStore:f.getStore,env}),ella:createEllaHandler({getStore:f.getStore,env})};
 const call=(path,op,cookie='',extra={})=>handlers[path](new Request(base+'/api/'+path,{method:op?'POST':'GET',headers:{cookie,...(op?{'content-type':'application/json',origin:base}:{}),...extra},body:op?JSON.stringify(op):undefined}));
 assert.equal((await call('rincon',null,'',{authorization:'Bearer '+env.RINCON_SYNC_PREVIEW_KEY})).status,401);
 assert.equal((await call('rincon',{type:'voucher.set',id:'abrazo',used:true},a)).status,200);
 assert.deepEqual((await (await call('rincon',null,b)).json()).redeemed,['abrazo']);
 const op={type:'add',id:'fixture-ella-123456789',kind:'text',title:'Prueba',text:'Ficticio',media:null};
 assert.equal((await call('ella',op,a,{'x-ella-key':env.ELLA_PREVIEW_KEY})).status,403);
 assert.equal((await call('ella',op,b)).status,200);
 assert.equal((await (await call('ella',null,a)).json()).canEdit,false);
 assert.equal((await (await call('ella',null,b)).json()).canEdit,true);
});
test('La configuración incompleta no habilita cuentas ni conserva acceso por clave',async()=>{
 const {createCoupleHandler}=await import('../netlify/lib/couple-api.mjs');const {createHandler}=await import('../netlify/lib/rincon-sync.mjs');const f=fixture(),env={COUPLE_PREVIEW_DUQUE_HASH:'bad',RINCON_SYNC_PREVIEW_KEY:'A'.repeat(43)};
 const h=createCoupleHandler({getStore:f.getStore,env});assert.equal((await h(new Request(base+'/api/couple'))).status,503);
 const r=createHandler({getStore:f.getStore,env});assert.equal((await r(new Request(base+'/api/rincon',{headers:{authorization:'Bearer '+env.RINCON_SYNC_PREVIEW_KEY}}))).status,401);
});

test('Spotify: playlist privada compartida, solo Duque puede elegirla y quitarla',async()=>{
 const {req,login}=await setup();
 assert.equal((await req(null,'','?action=spotify')).status,401);
 assert.equal((await req(null,'','?action=menu')).status,401);
 const a=await login('Duque0508'),b=await login('AmorMio'),id='A'.repeat(22);
 assert.deepEqual(await (await req(null,b,'?action=spotify')).json(),{user:'AmorMio',playlistId:null});
 assert.equal((await req({type:'spotify.set',playlistId:id},b)).status,403);
 assert.equal((await req({type:'spotify.set',playlistId:'https://example.com'},a)).status,400);
 assert.equal((await req({type:'spotify.set',playlistId:id},a)).status,200);
 assert.deepEqual(await (await req(null,b,'?action=spotify')).json(),{user:'AmorMio',playlistId:id});
 assert.deepEqual(await (await req(null,a,'?action=menu')).json(),{user:'Duque0508',name:'Duque0508',photo:null,unread:0});
 assert.equal((await req({type:'spotify.set',playlistId:null},b)).status,403);
 assert.equal((await req({type:'spotify.set',playlistId:null},a)).status,200);
 assert.equal((await (await req(null,b,'?action=spotify')).json()).playlistId,null);
});

test('Spotify PKCE: estado de sesión, tokens cifrados aislados y desconexión',async()=>{
 const calls=[];
 const spotifyFetch=async (url,opts)=>{
  assert.equal(url,'https://accounts.spotify.com/api/token');
  calls.push(Object.fromEntries(opts.body));
  return new Response(JSON.stringify({access_token:'fake-spot-access',refresh_token:'fake-spot-refresh',expires_in:3600}),{status:200,headers:{'content-type':'application/json'}});
 };
 const {req,login,f}=await setup({env:{COUPLE_PREVIEW_SPOTIFY_CLIENT_ID:'a'.repeat(32)},spotifyFetch});
 const a=await login('Duque0508'),b=await login('AmorMio');
 const con=await (await req({},a,'?action=spotify.auth.start')).json(),url=new URL(con.url);
 assert.equal(url.origin,'https://accounts.spotify.com');assert.equal(url.searchParams.get('code_challenge_method'),'S256');
 assert.equal(url.searchParams.get('redirect_uri'),base+'/spotify-connect.html');
 const state=url.searchParams.get('state'),op={code:'fake-code',state};
 assert.equal((await req(op,b,'?action=spotify.auth.finish')).status,403);
 assert.equal((await req({...op,state:'invalid'},a,'?action=spotify.auth.finish')).status,403);
 assert.equal((await req(op,a,'?action=spotify.auth.finish')).status,200);
 assert.equal(calls.length,1);assert.equal(calls[0].grant_type,'authorization_code');
 assert.equal((await req(op,a,'?action=spotify.auth.finish')).status,403);
 assert.deepEqual(await (await req(null,a,'?action=spotify')).json(),{user:'Duque0508',playlistId:null,spotifyAuth:{available:true,linked:true}});
 assert.deepEqual(await (await req(null,b,'?action=spotify')).json(),{user:'AmorMio',playlistId:null,spotifyAuth:{available:true,linked:false}});
 assert.equal((await req({},b,'?action=spotify.auth.token')).status,401);
 assert.equal((await req({},'','?action=spotify.auth.token')).status,401);
 assert.equal((await req({},a,'?action=spotify.auth.token','https://wrong.example')).status,403);
 assert.deepEqual(await (await req({},a,'?action=spotify.auth.token')).json(),{accessToken:'fake-spot-access'});
 assert.doesNotMatch(JSON.stringify([...f.records.values()]),/fake-spot-access|fake-spot-refresh/);
 assert.equal((await req({},a,'?action=spotify.auth.disconnect')).status,200);
 assert.equal((await req({},a,'?action=spotify.auth.token')).status,401);
});

test('Producción aislada: cuentas, playlist inicial, OAuth y datos compartidos',async()=>{
 const {hashPassword}=await import('../netlify/lib/couple-session.mjs');
 const {createHandler}=await import('../netlify/lib/rincon-sync.mjs');
 const {createEllaHandler}=await import('../netlify/lib/ella-space.mjs');
 const live='https://mi-mujeer.netlify.app',seed='P'.repeat(22);
 const {env,f,req,login}=await setup({env:{
  COUPLE_PRODUCTION_SESSION_KEY:randomBytes(32).toString('base64url'),
  COUPLE_PRODUCTION_DUQUE_HASH:await hashPassword('prod-fake-duque-password'),
  COUPLE_PRODUCTION_AMOR_HASH:await hashPassword('prod-fake-amor-password'),
  COUPLE_PRODUCTION_SPOTIFY_CLIENT_ID:'b'.repeat(32),COUPLE_PREVIEW_SPOTIFY_CLIENT_ID:'a'.repeat(32),
  COUPLE_PRODUCTION_SPOTIFY_PLAYLIST_ID:seed
 }});
 const previewCookie=await login('Duque0508');
 const prod=(op=null,cookie='',q='')=>req(op,cookie,q,live,live);
 assert.equal((await prod(null,previewCookie,'?action=session')).status,401);
 assert.equal((await prod({user:'Duque0508',password:pw.Duque0508},'','?action=login')).status,401);
 const p=await prod({user:'Duque0508',password:'prod-fake-duque-password'},'','?action=login');
 const m=await prod({user:'AmorMio',password:'prod-fake-amor-password'},'','?action=login');
 assert.equal(p.status,200);assert.equal(m.status,200);
 const a=p.headers.get('set-cookie').split(';')[0],b=m.headers.get('set-cookie').split(';')[0];
 assert.equal((await req(null,a,'?action=session')).status,401);
 assert.deepEqual(await (await prod(null,b,'?action=spotify')).json(),{user:'AmorMio',playlistId:seed,spotifyAuth:{available:true,linked:false}});
 assert.equal((await prod({type:'spotify.set',playlistId:null},a)).status,200);
 assert.equal((await (await prod(null,b,'?action=spotify')).json()).playlistId,null);
 assert.equal((await (await req(null,previewCookie,'?action=spotify')).json()).playlistId,null);
 const auth=await (await prod({},a,'?action=spotify.auth.start')).json(),u=new URL(auth.url);
 assert.equal(u.searchParams.get('client_id'),'b'.repeat(32));
 assert.equal(u.searchParams.get('redirect_uri'),live+'/spotify-connect.html');
 const r=createHandler({getStore:f.getStore,env}),e=createEllaHandler({getStore:f.getStore,env});
 const get=(h,endpoint,cookie,origin=live)=>h(new Request(origin+endpoint,{headers:{cookie}}));
 assert.equal((await get(r,'/api/rincon',previewCookie)).status,401);
 assert.equal((await get(r,'/api/rincon',a)).status,200);
 assert.equal((await get(e,'/api/ella',a)).status,200);
 assert.equal((await get(e,'/api/ella',b)).status,200);
 assert.equal((await get(r,'/api/rincon',a,base)).status,401);
 assert.equal((await req(null,a,'?action=session','https://other.example','https://other.example')).status,503);
});

test('PIN de cuatro cifras solo para AmorMio en producción, con límite y revocación por cambio de clave',async()=>{
 const {hashPassword}=await import('../netlify/lib/couple-session.mjs');
 const live='https://mi-mujeer.netlify.app',pin='0385',nextPin='9423';
 await assert.rejects(()=>hashPassword(pin));
 const pinHash=await hashPassword(pin,{allowPin:true});
 const {env,req}=await setup({env:{
  COUPLE_PRODUCTION_SESSION_KEY:randomBytes(32).toString('base64url'),
  COUPLE_PRODUCTION_DUQUE_HASH:await hashPassword('prod-fake-duque-password'),
  COUPLE_PRODUCTION_AMOR_HASH:pinHash
 }});
 const prod=(op=null,cookie='',q='')=>req(op,cookie,q,live,live);
 const login=(user,password)=>prod({user,password},'','?action=login');
 assert.equal((await req({user:'AmorMio',password:pin},'','?action=login')).status,401);
 assert.equal((await login('Duque0508',pin)).status,401);
 const admin=await login('Duque0508','prod-fake-duque-password');
 assert.equal(admin.status,200);
 const old=await login('AmorMio',pin);assert.equal(old.status,200);
 const oldCookie=old.headers.get('set-cookie').split(';')[0],adminCookie=admin.headers.get('set-cookie').split(';')[0];
 env.COUPLE_PRODUCTION_AMOR_HASH=await hashPassword(nextPin,{allowPin:true});
 assert.equal((await prod(null,oldCookie,'?action=session')).status,401);
 assert.equal((await prod(null,adminCookie,'?action=session')).status,200);
 assert.equal((await login('AmorMio',pin)).status,401);
 assert.equal((await login('AmorMio',nextPin)).status,200);
 assert.equal((await login('AmorMio','0001')).status,401);
 assert.equal((await login('AmorMio','0002')).status,401);
 assert.equal((await login('AmorMio',nextPin)).status,429);
});
