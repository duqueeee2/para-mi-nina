import {createHash,randomBytes} from 'node:crypto';
import {USERS,validPassword,verifyPassword,issueSession,readSession,sessionCookie,clearSessionCookie} from './couple-session.mjs';
import {spotifyStatus,spotifyAuth,spotifyLogout} from './spotify-auth.mjs';

const DEPLOYMENTS=Object.freeze({
 'deploy-preview-2--mi-mujeer.netlify.app':{prefix:'COUPLE_PREVIEW_',name:'couple-preview-pr2-v1'},
 'mi-mujeer.netlify.app':{prefix:'COUPLE_PRODUCTION_',name:'couple-production-v1'}
});
function deployment(url){return url.protocol==='https:'&&Object.hasOwn(DEPLOYMENTS,url.hostname)?DEPLOYMENTS[url.hostname]:null;}
const HASH=/^[a-f0-9]{32}:[a-f0-9]{128}$/;
const KEY=/^[A-Za-z0-9_-]{43}$/;
const ID=/^[a-f0-9-]{36}$/;
const COOKIE='__Host-couple';
const MAX_BODY=2200000;
const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff'};
const json=(data,status=200,extra={})=>new Response(JSON.stringify(data),{status,headers:{...headers,'content-type':'application/json; charset=utf-8',...extra}});
const hash=s=>createHash('sha256').update(s).digest('hex');
const pinAllowed=(config,user)=>config.name==='couple-production-v1'&&user==='AmorMio';
const cookie=req=>req.headers.get('cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);
export function accountModeRequested(url,env=process.env){
 const d=deployment(url);
 return !!d&&['SESSION_KEY','DUQUE_HASH','AMOR_HASH'].some(k=>env[d.prefix+k]!==undefined);
}
export function accountConfig(url,env=process.env){
 const d=deployment(url);if(!d)return null;
 const key=env[d.prefix+'SESSION_KEY'],duque=env[d.prefix+'DUQUE_HASH'],amor=env[d.prefix+'AMOR_HASH'];
 return KEY.test(key??'')&&HASH.test(duque??'')&&HASH.test(amor??'')&&duque!==amor?{key,hashes:{Duque0508:duque,AmorMio:amor},name:d.name}:null;
}
async function parse(req,max=MAX_BODY){
 if(!req.headers.get('content-type')?.startsWith('application/json')||Number(req.headers.get('content-length'))>max||!req.body)return null;
 const reader=req.body.getReader(),chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();return null;}chunks.push(Buffer.from(value));}return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return null;}
}
function get(store,key){return store.getWithMetadata(key,{type:'json'});}
async function change(store,key,empty,fn){
 for(let n=0;n<8;n++){
  const old=await get(store,key),state=old?.data??empty();
  const result=fn(state);if(!result.next)return result;
  const write=await store.setJSON(key,result.next,old?{onlyIfMatch:old.etag}:{onlyIfNew:true});
  if(write.modified)return result;
 }
 return {error:'conflict',status:409};
}
function storeFor(getStore,config){return getStore({name:config.name,consistency:'strong'});}
export async function authenticatedUser(req,getStore,env=process.env){
 const config=accountConfig(new URL(req.url),env);if(!config)return null;
 const token=cookie(req),session=readSession(token,config.key);if(!session||!session.nonce)return null;
 const record=(await get(storeFor(getStore,config),'session-'+hash(token)))?.data;
 // The server-side record makes logout actually revoke the cookie.
 return record?.user===session.user&&record.exp===session.exp&&(!pinAllowed(config,session.user)||record.credential===hash(config.hashes[session.user]))?session.user:null;
}
const blank=()=>({seq:0,profiles:Object.fromEntries(USERS.map(user=>[user,{name:user,bio:'',photo:null,cover:null}])),messages:[],read:{Duque0508:0,AmorMio:0}});
const textOk=(s,n)=>typeof s==='string'&&s.length<=n;
function media(m,onlyImage=false){
 if(!m||typeof m.base64!=='string'||typeof m.mime!=='string')return null;
 const allowed=['image/jpeg','audio/mpeg','audio/mp4','audio/webm','audio/ogg','audio/wav'];
 if(!allowed.includes(m.mime)||(onlyImage&&m.mime!=='image/jpeg'))return null;
 const max=m.mime==='image/jpeg'?200000:1000000;
 if(m.base64.length>Math.ceil(max/3)*4||!/^[A-Za-z0-9+/]+={0,2}$/.test(m.base64))return null;
 const b=Buffer.from(m.base64,'base64');if(!b.length||b.length>max||b.toString('base64')!==m.base64)return null;
 const prefix=s=>b.subarray(0,s.length).equals(Buffer.from(s));
 const ok=m.mime==='image/jpeg'?b[0]===255&&b[1]===216&&b[2]===255:m.mime==='audio/mpeg'?prefix('ID3')||(b[0]===255&&(b[1]&224)===224):m.mime==='audio/mp4'?b.subarray(4,8).toString()==='ftyp':m.mime==='audio/webm'?b.subarray(0,4).equals(Buffer.from([26,69,223,163])):m.mime==='audio/ogg'?prefix('OggS'):prefix('RIFF')&&b.subarray(8,12).toString()==='WAVE';
 return ok?{mime:m.mime,base64:m.base64}:null;
}
const summary=(s,user)=>({user,seq:s.seq,profiles:s.profiles,messages:s.messages.map(({attachment,...m})=>({...m,mime:attachment?.mime??null})),unread:s.messages.filter(m=>m.from!==user&&m.seq>s.read[user]).length});
const playlistValid=id=>typeof id==='string'&&/^[A-Za-z0-9]{22}$/.test(id);
const spotifyState=(s,user)=>({user,playlistId:playlistValid(s.spotifyPlaylist)?s.spotifyPlaylist:null});
function operation(s,op,user){
 if(!op||typeof op!=='object')return {error:'invalid',status:400};
 let next;
 if(op.type==='spotify.set'){
  if(user!=='Duque0508')return {error:'forbidden',status:403};
  if(op.playlistId!==null&&!playlistValid(op.playlistId))return {error:'invalid',status:400};
  next={...s,spotifyPlaylist:op.playlistId,seq:s.seq+1};
  return {next,data:spotifyState(next,user)};
 }else if(op.type==='profile'){
  if(!textOk(op.name,48)||!op.name.trim()||!textOk(op.bio,500))return {error:'invalid',status:400};
  const profile={...s.profiles[user],name:op.name.trim(),bio:op.bio.trim()};
  for(const field of ['photo','cover'])if(Object.hasOwn(op,field)){
   const value=op[field]===null?null:media(op[field],true);
   if(!value&&op[field]!==null)return {error:'invalid',status:400};
   profile[field]=value;
  }
  next={...s,seq:s.seq+1,profiles:{...s.profiles,[user]:profile}};
 }else if(op.type==='send'){
  if(!ID.test(op.id??'')||!['chat','letter','dedication'].includes(op.kind)||!textOk(op.title??'',100)||!textOk(op.text,4000))return {error:'invalid',status:400};
  if(s.messages.some(m=>m.id===op.id))return {data:summary(s,user)};
  const attachment=op.attachment==null?null:media(op.attachment);
  if((op.attachment!=null&&!attachment)||(!op.text.trim()&&!attachment)||s.messages.length>=150)return {error:s.messages.length>=150?'limit':'invalid',status:s.messages.length>=150?409:400};
  const item={id:op.id,from:user,to:USERS.find(x=>x!==user),kind:op.kind,title:(op.title??'').trim(),text:op.text.trim(),created:Date.now(),seq:s.seq+1,attachment};
  next={...s,seq:item.seq,messages:[...s.messages,item]};
 }else if(op.type==='read'){
  next={...s,seq:s.seq+1,read:{...s.read,[user]:Math.max(s.read[user],Math.min(s.seq,Number.isSafeInteger(op.through)?Math.max(0,op.through):0))}};
 }else if(op.type==='remove'){
  const old=s.messages.find(m=>m.id===op.id);
  if(!old||old.from!==user)return {error:'forbidden',status:403};
  next={...s,seq:s.seq+1,messages:s.messages.filter(m=>m.id!==op.id)};
 }else return {error:'invalid',status:400};
 if(Buffer.byteLength(JSON.stringify(next))>5000000)return {error:'limit',status:409};
 return {next,data:summary(next,user)};
}
export function createCoupleHandler({getStore,env=process.env,spotifyFetch=fetch}){
 return async req=>{
  try{
   const url=new URL(req.url),config=accountConfig(url,env);
   if(!config)return json({error:'not_configured',accountMode:accountModeRequested(url,env)},503);
   if(!['GET','POST'].includes(req.method))return json({error:'method'},405);
   if(req.method==='POST'&&req.headers.get('origin')!==url.origin)return json({error:'origin'},403);
   const store=storeFor(getStore,config),action=url.searchParams.get('action');
   const seed=url.hostname==='mi-mujeer.netlify.app'&&playlistValid(env.COUPLE_PRODUCTION_SPOTIFY_PLAYLIST_ID)?env.COUPLE_PRODUCTION_SPOTIFY_PLAYLIST_ID:null;
   const initialState=()=>({...blank(),...(seed?{spotifyPlaylist:seed}:{})});
   if(req.method==='POST'&&action==='login'){
    const op=await parse(req,4096);if(!op||!USERS.includes(op.user))return json({error:'credentials'},401);
    const allowPin=pinAllowed(config,op.user);
    if(!validPassword(op.password,allowPin))return json({error:'credentials'},401);
    // A shared per-account attempt budget survives concurrent serverless invocations.
    const now=Date.now(),window=(allowPin?60:15)*60*1000,limit=allowPin?5:8;
    const rate=await change(store,'attempts-'+op.user,()=>({start:now,count:0}),s=>{
     const current=now-s.start>=window?{start:now,count:0}:s;
     return current.count>=limit?{error:'rate',status:429}:{next:{...current,count:current.count+1}};
    });
    if(rate.error)return json({error:rate.error},rate.status);
    if(!await verifyPassword(op.password,config.hashes[op.user],{allowPin}))return json({error:'credentials'},401);
    const token=issueSession(op.user,config.key),session=readSession(token,config.key);
    await store.setJSON('session-'+hash(token),{user:session.user,exp:session.exp,...(allowPin?{credential:hash(config.hashes[session.user])}:{})},{onlyIfNew:true});
    return json({user:session.user},200,{'set-cookie':sessionCookie(token)});
   }
   const user=await authenticatedUser(req,getStore,env);
   if(!user)return json({error:'unauthorized'},401);
   if(req.method==='POST'&&action==='logout'){
    await store.delete('session-'+hash(cookie(req)));
    await spotifyLogout({store,session:hash(cookie(req)),env,key:config.key,origin:url.origin,user});
    return json({ok:true},200,{'set-cookie':clearSessionCookie()});
   }
   if(req.method==='GET'&&action==='session')return json({user});
   if(action?.startsWith('spotify.auth.')){
    if(req.method!=='POST')return json({error:'method'},405);
    const op=await parse(req,12000);
    if(!op)return json({error:'invalid'},400);
    const result=await spotifyAuth({action,op,store,session:hash(cookie(req)),env,key:config.key,origin:url.origin,user,fetcher:spotifyFetch});
    return json(result.data,result.status??200);
   }
   if(req.method==='GET'){
    const state=(await get(store,'social-v1'))?.data??initialState();
    if(action==='spotify')return json({...spotifyState(state,user),...await spotifyStatus(store,hash(cookie(req)),env,config.key,url.origin,user)});
    if(action==='menu'){const profile=state.profiles[user];return json({user,name:profile.name,photo:profile.photo,unread:state.messages.filter(m=>m.from!==user&&m.seq>state.read[user]).length});}
    const id=url.searchParams.get('media');
    if(id){
     const attachment=state.messages.find(m=>m.id===id)?.attachment;
     return attachment?new Response(Buffer.from(attachment.base64,'base64'),{headers:{...headers,'content-type':attachment.mime}}):json({error:'missing'},404);
    }
    return json(summary(state,user));
   }
   const op=await parse(req);
   const result=await change(store,'social-v1',initialState,s=>operation(s,op,user));
   return result.error?json({error:result.error},result.status):json(op?.type==='spotify.set'?{...result.data,...await spotifyStatus(store,hash(cookie(req)),env,config.key,url.origin,user)}:result.data);
  }catch{return json({error:'server'},500);}
 };
}
