const {test}=require('node:test');
const assert=require('node:assert/strict');
const {fixture,secret}=require('./rincon-fixture.cjs');
const writer='W'.repeat(43),prodSecret='P'.repeat(43),prodWriter='Q'.repeat(43);
const url='https://deploy-preview-2--mi-mujeer.netlify.app/api/ella';
const prod='https://mi-mujeer.netlify.app/api/ella';
const id='ella-ficticio-123456789';
const post={type:'add',id,kind:'text',title:'Carta de prueba',text:'Texto ficticio',media:null};
async function setup(){
 const f=fixture(),{createEllaHandler}=await import('../netlify/lib/ella-space.mjs');
 const h=createEllaHandler({getStore:f.getStore,env:{RINCON_SYNC_PREVIEW_KEY:secret,ELLA_PREVIEW_KEY:writer,RINCON_SYNC_PRODUCTION_KEY:prodSecret,ELLA_PRODUCTION_KEY:prodWriter}});
 const req=(op,key=secret,author=null,path=url)=>h(new Request(path,{method:op?'POST':'GET',headers:{authorization:'Bearer '+key,...(author?{'x-ella-key':author}:{}),...(op?{'content-type':'application/json'}:{})},body:op?JSON.stringify(op):undefined}));
 return {req,f};
}
test('Ella: lector no puede crear, editar ni borrar; autora sí, lectura aislada',async()=>{
 const {req,f}=await setup();
 assert.equal((await req(null,'bad')).status,401);
 assert.equal((await req(post)).status,403);
 assert.equal((await req(post,secret,secret)).status,403);
 assert.equal(f.reads,0);
 assert.equal((await req(post,secret,writer)).status,200);
 let data=await (await req()).json();assert.equal(data.canEdit,false);assert.equal(data.entries[0].title,post.title);
 assert.equal((await req({type:'edit',id,title:'Nuevo',text:'Ficticio'})).status,403);
 assert.equal((await req({type:'remove',id})).status,403);
 assert.equal((await req({type:'edit',id,title:'Nuevo',text:'Ficticio'},secret,writer)).status,200);
 assert.equal((await (await req()).json()).entries[0].title,'Nuevo');
 assert.equal((await (await req(null,prodSecret,prodWriter,prod)).json()).entries.length,0);
 assert.equal((await req({type:'remove',id},secret,writer)).status,200);
 assert.equal((await (await req()).json()).entries.length,0);
});
test('Ella: fotos, dibujos y audio requieren tipo permitido; archivos solo con clave de pareja',async()=>{
 const {req}=await setup();
 const jpeg=Buffer.from([255,216,255,224,0,1,255,217]);
 const audio=Buffer.from('ID3fixture');
 const entries=[['photo',jpeg,'image/jpeg'],['drawing',jpeg,'image/jpeg'],['audio',audio,'audio/mpeg']];
 for(const [kind,b,mime] of entries){
  const op={...post,id:id+kind,kind,media:{mime,base64:b.toString('base64')}};
  assert.equal((await req(op,secret,writer)).status,200);
  const mediaURL=url+'?media='+op.id;
  assert.equal((await req(null,'wrong',null,mediaURL)).status,401);
  const result=await req(null,secret,null,mediaURL);assert.equal(result.headers.get('content-type'),mime);assert.deepEqual(Buffer.from(await result.arrayBuffer()),b);
 }
 const state=await (await req()).json();assert.equal(state.entries.length,3);assert.ok(state.entries.every(x=>x.hasMedia&&!('media'in x)));
 assert.equal((await req({...post,kind:'photo',media:{mime:'image/svg+xml',base64:jpeg.toString('base64')}},secret,writer)).status,400);
 assert.equal((await req({...post,kind:'audio',media:{mime:'audio/mpeg',base64:Buffer.from('bad').toString('base64')}},secret,writer)).status,400);
});
