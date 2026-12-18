import {accountModeRequested,authenticatedUser} from './couple-api.mjs';
import {createHash,timingSafeEqual} from 'node:crypto';
import {accessFor} from './rincon-sync.mjs';
const KEY=/^[A-Za-z0-9_-]{43}$/;
const ID=/^[A-Za-z0-9_-]{16,80}$/;
const matches=(a,b)=>typeof a==='string'&&typeof b==='string'&&KEY.test(a)&&KEY.test(b)&&timingSafeEqual(createHash('sha256').update(a).digest(),createHash('sha256').update(b).digest());
const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff'};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{...headers,'content-type':'application/json; charset=utf-8'}});
const allowedAudio=new Set(['audio/mpeg','audio/mp4','audio/webm','audio/ogg','audio/wav']);
const MAX_AUDIO=1500000,MAX_IMAGE=250000,MAX_BODY=2100000,MAX_TOTAL=6000000;
export function resolveElla(url,env){
  const pair=accessFor(url,env);if(!pair)return null;
  return {...pair,storeName:pair.storeName+'-ella',writer:url.hostname.startsWith('deploy-preview-')?env.ELLA_PREVIEW_KEY:env.ELLA_PRODUCTION_KEY};
}
function bytesOf(media,kind){
  if(!media || typeof media.base64!=='string'||typeof media.mime!=='string')return null;
  const m=media.mime;
  if(kind==='audio'?!allowedAudio.has(m):m!=='image/jpeg')return null;
  if(media.base64.length>Math.ceil((kind==='audio'?MAX_AUDIO:MAX_IMAGE)/3)*4||!/^[A-Za-z0-9+/]+={0,2}$/.test(media.base64))return null;
  const b=Buffer.from(media.base64,'base64');
  if(!b.length||b.toString('base64')!==media.base64)return null;
  const starts=(x)=>b.subarray(0,x.length).equals(Buffer.from(x));
  const valid=m==='image/jpeg'?b[0]===255&&b[1]===216&&b[2]===255:
    m==='audio/mpeg'?starts('ID3')||(b[0]===255&&(b[1]&224)===224):
    m==='audio/mp4'?b.subarray(4,8).toString()==='ftyp':
    m==='audio/webm'?b.subarray(0,4).equals(Buffer.from([26,69,223,163])):
    m==='audio/ogg'?starts('OggS'):starts('RIFF')&&b.subarray(8,12).toString()==='WAVE';
  return valid&&b.length<=(kind==='audio'?MAX_AUDIO:MAX_IMAGE)?b:null;
}
async function parse(req){
  if(!req.headers.get('content-type')?.startsWith('application/json')||Number(req.headers.get('content-length'))>MAX_BODY)return null;
  const reader=req.body?.getReader();if(!reader)return null;
  const chunks=[];let size=0;
  try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BODY){await reader.cancel();return null;}chunks.push(Buffer.from(value));}return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return null;}
}
const summary=({media,...entry})=>({...entry,hasMedia:!!media});
const output=(state,canEdit)=>({revision:state.revision,entries:state.entries.map(summary),canEdit});
const validText=(s,max,required=false)=>typeof s==='string'&&s.length<=max&&(!required||s.trim().length>0);
export function createEllaHandler({getStore,resolveAccess=resolveElla,env=process.env}){
 return async req=>{
  try{
   const url=new URL(req.url),access=resolveAccess(url,env);
   if(!access)return json({error:'not_configured'},503);
   const accountMode=accountModeRequested(url,env);
   let canEdit=false;
   if(accountMode){
    const user=await authenticatedUser(req,getStore,env);
    if(!user)return json({error:'unauthorized'},401);
    canEdit=user==='AmorMio';
    if(req.method==='POST'&&req.headers.get('origin')!==url.origin)return json({error:'origin'},403);
   }else{
    if(!KEY.test(access.secret??'')||!KEY.test(access.writer??'')||access.secret===access.writer)return json({error:'not_configured'},503);
    const auth=req.headers.get('authorization')||'';
    if(!auth.startsWith('Bearer ')||!matches(auth.slice(7),access.secret))return json({error:'unauthorized'},401);
    const supplied=req.headers.get('x-ella-key');canEdit=matches(supplied,access.writer);
    if(supplied!==null&&!canEdit)return json({error:'writer_required'},403);
   }
   if(req.headers.has('origin')&&req.headers.get('origin')!==url.origin)return json({error:'origin'},403);
   if(!['GET','POST'].includes(req.method))return json({error:'method'},405);
   if(req.method==='POST'&&!canEdit)return json({error:'writer_required'},403);
   const op=req.method==='POST'?await parse(req):null;
   if(req.method==='POST'&&(!op||typeof op.id!=='string'||!ID.test(op.id)||!['add','edit','remove'].includes(op.type)))return json({error:'invalid'},400);
   if(op&&op.type!=='remove'&&(!validText(op.title,80,true)||!validText(op.text,3000)))return json({error:'invalid'},400);
   if(op?.type==='add'&&(!['text','photo','audio','drawing'].includes(op.kind)||(op.kind==='text'?!op.text.trim()||op.media!=null:!bytesOf(op.media,op.kind))))return json({error:'invalid'},400);
   const store=getStore({name:access.storeName,consistency:'strong'});
   for(let i=0;i<5;i++){
    const current=await store.getWithMetadata('v1',{type:'json'});
    const state=current?.data??{revision:0,entries:[]};
    if(req.method==='GET'){
     const id=url.searchParams.get('media');
     if(id!==null){
      const entry=state.entries.find(x=>x.id===id),bytes=entry&&bytesOf(entry.media,entry.kind);
      return bytes?new Response(bytes,{headers:{...headers,'content-type':entry.media.mime}}):json({error:'missing'},404);
     }
     return json(output(state,canEdit));
    }
    const old=state.entries.find(x=>x.id===op.id);let entries=state.entries;
    if(op.type==='add'){
     if(old)return json(output(state,true));
     if(entries.length>=40)return json({error:'limit'},409);
     entries=[{id:op.id,kind:op.kind,title:op.title.trim(),text:op.text.trim(),created:Date.now(),media:op.kind==='text'?null:{mime:op.media.mime,base64:op.media.base64}},...entries];
    }else if(op.type==='edit'){
     if(!old)return json({error:'missing'},404);
     if(old.kind==='text'&&!op.text.trim())return json({error:'invalid'},400);
     entries=entries.map(x=>x.id===op.id?{...x,title:op.title.trim(),text:op.text.trim(),edited:Date.now()}:x);
    }else{
     if(!old)return json(output(state,true));
     entries=entries.filter(x=>x.id!==op.id);
    }
    if(entries.reduce((n,x)=>n+(x.media?.base64.length??0),0)>MAX_TOTAL)return json({error:'limit'},409);
    const next={revision:state.revision+1,entries};
    const result=await store.setJSON('v1',next,current?{onlyIfMatch:current.etag}:{onlyIfNew:true});
    if(result.modified)return json(output(next,true));
   }
   return json({error:'conflict'},409);
  }catch{return json({error:'server'},500);}
 };
}

