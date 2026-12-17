import { createHash, timingSafeEqual } from 'node:crypto';

const VOUCHERS = new Set(['abrazo','pelis','cita','antojo']);
const MAX_BODY=240000, MAX_PHOTO=120000;
const empty=()=>({revision:0,plans:[],diary:[],redeemed:[]});
const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{
  'content-type':'application/json; charset=utf-8','cache-control':'private, no-store',
  'x-content-type-options':'nosniff',...headers
}});
const digest=s=>createHash('sha256').update(s).digest();
const validKey=s=>typeof s==='string' && /^[A-Za-z0-9_-]{43}$/.test(s);
export function accessFor(url,env) {
  // Distinct secrets and persistent stores: preview cannot read production records.
  if(url.protocol!=='https:')return null;
  if(url.hostname==='deploy-preview-2--mi-mujeer.netlify.app')
    return {secret:env.RINCON_SYNC_PREVIEW_KEY,storeName:'rincon-preview-pr2-v1'};
  if(url.hostname==='mi-mujeer.netlify.app')
    return {secret:env.RINCON_SYNC_PRODUCTION_KEY,storeName:'rincon-production-v1'};
  return null;
}
const idOk=s=>typeof s==='string' && /^[A-Za-z0-9_-]{16,80}$/.test(s);
const textOk=(s,max)=>typeof s==='string' && s.trim().length>0 && s.length<=max;
const dateOk=s=>typeof s==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  Number.isFinite(Date.parse(s+'T00:00:00Z')) && new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const photoOk=s=>s==='' || (typeof s==='string' && s.length<=MAX_PHOTO &&
  /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(s));

function validate(op) {
  if(!op || typeof op!=='object')return null;
  if(op.type==='plan.add' || op.type==='diary.add'){
    const e=op.entry;
    if(!e || !idOk(e.id)||!dateOk(e.date)||!textOk(e.title,80))return null;
    const entry={id:e.id,title:e.title.trim(),date:e.date};
    if(op.type==='diary.add'){
      if(!textOk(e.text,1500)||!photoOk(e.photo))return null;
      Object.assign(entry,{text:e.text.trim(),photo:e.photo});
    }
    return {type:op.type,entry};
  }
  if(op.type==='plan.remove'||op.type==='diary.remove')return idOk(op.id)?{type:op.type,id:op.id}:null;
  if(op.type==='voucher.set')return VOUCHERS.has(op.id)&&typeof op.used==='boolean'?{type:op.type,id:op.id,used:op.used}:null;
  return null;
}
function apply(state,op){
  if(op.type==='voucher.set'){
    const used=state.redeemed.includes(op.id);
    if(used===op.used)return state;
    return {...state,redeemed:op.used?[...state.redeemed,op.id]:state.redeemed.filter(x=>x!==op.id)};
  }
  const kind=op.type.startsWith('plan.')?'plans':'diary',list=state[kind];
  if(op.type.endsWith('.remove'))return list.some(x=>x.id===op.id)?{...state,[kind]:list.filter(x=>x.id!==op.id)}:state;
  if(list.some(x=>x.id===op.entry.id))return state; // safe retry with same id
  if(list.length>=(kind==='plans'?50:20))return null;
  return {...state,[kind]:[...list,op.entry]};
}
async function body(req){
  if(!req.headers.get('content-type')?.startsWith('application/json'))return null;
  if(Number(req.headers.get('content-length'))>MAX_BODY)return null;
  // Bound actual bytes, not only the declared size.
  const reader=req.body?.getReader();if(!reader)return null;
  const chunks=[];let size=0;
  try{
    while(true){const {done,value}=await reader.read();if(done)break;
      size+=value.byteLength;if(size>MAX_BODY){await reader.cancel();return null;}chunks.push(Buffer.from(value));}
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  }catch{return null;}
}
const tag=s=>'"rincon-'+s.revision+'"';
export function createHandler({getStore,resolveAccess=accessFor,env=process.env}){
  return async req=>{
    try{
      const url=new URL(req.url), access=resolveAccess(url,env);
      if(!access || !validKey(access.secret))return json({error:'not_configured'},503);
      // Secret is supplied only in Authorization, never query or source code.
      const auth=req.headers.get('authorization')||'';
      const key=auth.startsWith('Bearer ')?auth.slice(7):'';
      if(!validKey(key)||!timingSafeEqual(digest(key),digest(access.secret)))return json({error:'unauthorized'},401);
      if(!['GET','POST'].includes(req.method))return json({error:'method'},405,{allow:'GET, POST'});
      if(req.headers.has('origin')&&req.headers.get('origin')!==url.origin)return json({error:'origin'},403);
      const op=req.method==='POST'?validate(await body(req)):null;
      if(req.method==='POST'&&!op)return json({error:'invalid'},400);
      const store=getStore({name:access.storeName,consistency:'strong'});
      for(let attempt=0;attempt<5;attempt++){
        const current=await store.getWithMetadata('shared-v1',{type:'json'});
        const state=current?.data??empty();
        if(req.method==='GET'){
          if(req.headers.get('if-none-match')===tag(state))
            return new Response(null,{status:304,headers:{'cache-control':'private, no-store',etag:tag(state)}});
          return json(state,200,{etag:tag(state)});
        }
        const next=apply(state,op);
        if(!next)return json({error:'limit'},409);
        if(next===state)return json(state,200,{etag:tag(state)});
        next.revision=state.revision+1;
        // CAS prevents simultaneous changes from replacing each other.
        const result=await store.setJSON('shared-v1',next,current?{onlyIfMatch:current.etag}:{onlyIfNew:true});
        if(result.modified)return json(next,200,{etag:tag(next)});
      }
      return json({error:'conflict'},409);
    }catch{
      // Never log auth headers, contents, photos or server error details.
      return json({error:'server'},500);
    }
  };
}
