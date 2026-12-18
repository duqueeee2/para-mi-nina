// Environment-isolated OAuth PKCE. Each link is attached to one couple session, never shared.
import {createHash,createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
const scopes='streaming user-read-private user-read-email user-modify-playback-state';
const tokenUrl='https://accounts.spotify.com/api/token';
const clientId=(env,origin)=>{
 const id=origin==='https://deploy-preview-2--mi-mujeer.netlify.app'?env.COUPLE_PREVIEW_SPOTIFY_CLIENT_ID:origin==='https://mi-mujeer.netlify.app'?env.COUPLE_PRODUCTION_SPOTIFY_CLIENT_ID:null;
 return /^[a-f0-9]{32}$/i.test(id??'')?id:null;
};
const redirect=origin=>origin+'/spotify-connect.html';
const get=(store,key)=>store.getWithMetadata(key,{type:'json'});
const keys=session=>({pending:'spotify-pending-'+session,token:'spotify-token-'+session});
function cryptKey(key){return createHash('sha256').update('spotify-session-v1\0'+key).digest();}
function seal(value,key,session){
 const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',cryptKey(key),iv);c.setAAD(Buffer.from(session));
 const body=Buffer.concat([c.update(JSON.stringify(value),'utf8'),c.final()]);
 return {iv:iv.toString('base64url'),tag:c.getAuthTag().toString('base64url'),body:body.toString('base64url')};
}
function unseal(record,key,session){
 try{const c=createDecipheriv('aes-256-gcm',cryptKey(key),Buffer.from(record.iv,'base64url'));c.setAAD(Buffer.from(session));c.setAuthTag(Buffer.from(record.tag,'base64url'));return JSON.parse(Buffer.concat([c.update(Buffer.from(record.body,'base64url')),c.final()]).toString('utf8'));}catch{return null;}
}
const invalid=(error,status=400)=>({status,data:{error}});
export async function spotifyStatus(store,session,env,key,origin){
 if(!clientId(env,origin))return {};
 const raw=await get(store,keys(session).token);
 return {spotifyAuth:{available:true,linked:!!(raw&&unseal(raw.data,key,session))}};
}
export async function clearSpotify(store,session){
 await Promise.all([store.delete(keys(session).pending),store.delete(keys(session).token)]);
}
async function write(store,key,value){
 for(let i=0;i<6;i++){const old=await get(store,key);const result=await store.setJSON(key,value,old?{onlyIfMatch:old.etag}:{onlyIfNew:true});if(result.modified)return true;}
 return false;
}
async function exchange(fetcher,params){
 const res=await fetcher(tokenUrl,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams(params),signal:AbortSignal.timeout(10000),redirect:'error'});
 if(!res.ok)return null;
 const d=await res.json();
 return typeof d.access_token==='string'&&d.access_token.length<8192&&Number.isFinite(d.expires_in)&&d.expires_in>0?d:null;
}
function tokenData(data,previous){
 return {access:data.access_token,refresh:data.refresh_token||previous?.refresh||null,expires:Date.now()+Math.min(7200,data.expires_in)*1000};
}
export async function spotifyAuth({action,op,store,session,env,key,origin,fetcher=fetch}){
 const id=clientId(env,origin),k=keys(session);
 if(!id)return invalid('spotify_not_configured',503);
 if(action==='spotify.auth.start'){
  const state=randomBytes(32).toString('base64url'),verifier=randomBytes(48).toString('base64url');
  const ok=await write(store,k.pending,seal({state,verifier,expires:Date.now()+10*60*1000},key,session));
  if(!ok)return invalid('conflict',409);
  const url=new URL('https://accounts.spotify.com/authorize');
  url.search=new URLSearchParams({response_type:'code',client_id:id,scope:scopes,redirect_uri:redirect(origin),state,code_challenge_method:'S256',code_challenge:createHash('sha256').update(verifier).digest('base64url'),show_dialog:'true'}).toString();
  return {data:{url:url.href}};
 }
 if(action==='spotify.auth.finish'){
  const pending=await get(store,k.pending),p=pending&&unseal(pending.data,key,session);
  if(!p||p.expires<Date.now()||p.state!==op?.state||typeof op?.code!=='string'||op.code.length>8192||!op.code)return invalid('invalid_state',403);
  const consumed=await store.setJSON(k.pending,seal({expires:0},key,session),{onlyIfMatch:pending.etag});
  if(!consumed.modified)return invalid('invalid_state',403);
  const d=await exchange(fetcher,{grant_type:'authorization_code',code:op.code,redirect_uri:redirect(origin),client_id:id,code_verifier:p.verifier});
  if(!d||typeof d.refresh_token!=='string')return invalid('spotify_authorization_failed',403);
  if(!(await write(store,k.token,seal(tokenData(d),key,session))))return invalid('conflict',409);
  return {data:{linked:true}};
 }
 if(action==='spotify.auth.disconnect'){await clearSpotify(store,session);return {data:{linked:false}};}
 if(action==='spotify.auth.token'){
  const raw=await get(store,k.token),t=raw&&unseal(raw.data,key,session);
  if(!t)return invalid('spotify_not_linked',401);
  if(t.expires>Date.now()+90000)return {data:{accessToken:t.access}};
  if(!t.refresh)return invalid('spotify_not_linked',401);
  const d=await exchange(fetcher,{grant_type:'refresh_token',refresh_token:t.refresh,client_id:id});
  if(!d)return invalid('spotify_reconnect',401);
  const next=tokenData(d,t),writeResult=await store.setJSON(k.token,seal(next,key,session),{onlyIfMatch:raw.etag});
  if(!writeResult.modified){const latest=await get(store,k.token),value=latest&&unseal(latest.data,key,session);return value&&value.expires>Date.now()+30000?{data:{accessToken:value.access}}:invalid('spotify_reconnect',401);}
  return {data:{accessToken:next.access}};
 }
 return invalid('unknown_action',404);
}
