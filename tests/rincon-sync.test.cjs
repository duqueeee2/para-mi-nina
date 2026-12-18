const {test}=require('node:test');
const assert=require('node:assert/strict');
const {fixture,secret}=require('./rincon-fixture.cjs');
const preview='https://deploy-preview-2--mi-mujeer.netlify.app/api/rincon';
const prod='https://mi-mujeer.netlify.app/api/rincon';
const key2='B'.repeat(43);
const env={RINCON_SYNC_PREVIEW_KEY:secret,RINCON_SYNC_PRODUCTION_KEY:key2};
async function setup(options={}){
  const {createHandler}=await import('../netlify/lib/rincon-sync.mjs');
  const f=fixture(),handler=createHandler({getStore:f.getStore,env,...options});
  const req=(op,key=secret,url=preview,extra={})=>handler(new Request(url,{
    method:op?'POST':'GET',
    headers:{...(key?{authorization:'Bearer '+key}:{}),...(op?{'content-type':'application/json'}:{}),...extra},
    body:op?JSON.stringify(op):undefined
  }));
  return {req,f,handler};
}
const entry=(id,title='Plan ficticio')=>({id,title,date:'2027-02-10'});
test('Acceso privado: sin clave, clave incorrecta, otro origen y host no permitido',async()=>{
  const {req,f}=await setup();
  assert.equal((await req(null,'')).status,401);
  assert.equal((await req(null,key2)).status,401);
  assert.equal((await req(null,secret,'https://other.netlify.app/api/rincon')).status,503);
  assert.equal((await req(null,secret,preview,{origin:'https://other.example'})).status,403);
  assert.equal(f.reads,0);
  const disabled=await setup({env:{}});
  assert.equal((await disabled.req()).status,503);
  assert.equal(disabled.f.reads,0);
});
test('Preview y producción: almacenamiento y credenciales diferenciados',async()=>{
  const {req}=await setup();
  const op={type:'plan.add',entry:entry('test-plan-1234567890')};
  assert.equal((await req(op)).status,200);
  assert.equal((await req(null,secret,prod)).status,401);
  const isolated=await (await req(null,key2,prod)).json();
  assert.deepEqual(isolated.plans,[]);
  assert.equal((await (await req()).json()).plans.length,1);
});
test('Dos dispositivos: cambios simultáneos, reintento idempotente, vales y borrado',async()=>{
  const {req}=await setup();
  const one={type:'plan.add',entry:entry('test-plan-1234567890')};
  const two={type:'diary.add',entry:{...entry('test-diary-123456789'),text:'Ficticio',photo:''}};
  const result=await Promise.all([req(one),req(two)]);
  assert.deepEqual(result.map(r=>r.status),[200,200]);
  await req(one);
  await req({type:'voucher.set',id:'abrazo',used:true});
  let r=await req();let s=await r.json();assert.equal(s.plans.length,1);assert.equal(s.diary.length,1);assert.deepEqual(s.redeemed,['abrazo']);
  assert.equal(r.headers.get('cache-control'),'private, no-store');
  assert.equal((await req(null,secret,preview,{'if-none-match':r.headers.get('etag')})).status,304);
  await req({type:'diary.remove',id:two.entry.id});
  await req({type:'voucher.set',id:'abrazo',used:false});
  s=await (await req()).json();assert.deepEqual(s.diary,[]);assert.deepEqual(s.redeemed,[]);
});
test('Valida datos y límites sin grabar entradas no permitidas',async()=>{
  const {req}=await setup();
  const invalid=[
    {type:'plan.add',entry:{...entry('test-plan-1234567890'),date:'2027-02-31'}},
    {type:'voucher.set',id:'unknown',used:true},
    {type:'diary.add',entry:{...entry('test-diary-123456789'),text:'Ficticio',photo:'data:image/svg+xml;base64,AAAA'}},
    {type:'diary.add',entry:{...entry('test-diary-123456789'),text:'Ficticio',photo:'x'.repeat(240001)}},
  ];
  for(const op of invalid)assert.equal((await req(op)).status,400);
  const s=await (await req()).json();assert.equal(s.revision,0);
  for(let i=0;i<20;i++)assert.equal((await req({type:'diary.add',entry:{...entry('test-diary-123456789-'+i),text:'Ficticio',photo:''}})).status,200);
  assert.equal((await req({type:'diary.add',entry:{...entry('test-diary-123456789-20'),text:'Ficticio',photo:''}})).status,409);
});

test('Límites: compatibilidad, importación local, edición, concurrencia y borrado',async()=>{
  const {req,f}=await setup();
  // Existing shared record from before agreements were added.
  const store=f.getStore({name:'rincon-preview-pr2-v1'});
  await store.setJSON('shared-v1',{revision:3,plans:[entry('test-plan-1234567890')],diary:[],redeemed:[]},{onlyIfNew:true});
  let s=await (await req()).json();
  assert.deepEqual(s.limits,{esposo:[],esposa:[]});
  const a={id:'limit-esposo-1234567890',text:'Límite ficticio A',ts:12345};
  const b={id:'limit-esposa-1234567890',text:'Límite ficticio B',ts:12346};
  const added=await Promise.all([req({type:'limit.add',side:'esposo',entry:a}),req({type:'limit.add',side:'esposa',entry:b})]);
  assert.deepEqual(added.map(r=>r.status),[200,200]);
  assert.equal((await req({type:'limit.edit',side:'esposo',id:a.id,text:'A editado'})).status,200);
  const c={id:'limit-local-1234567890',text:'Límite de prueba local',ts:12347};
  const op={type:'limit.import',entries:{esposo:[a,c],esposa:[]}};
  assert.equal((await req(op)).status,200);
  assert.equal((await req(op)).status,200);
  s=await (await req()).json();
  assert.deepEqual(s.limits.esposo.map(x=>x.text),['A editado',c.text]);
  assert.deepEqual(s.limits.esposa,[b]);
  assert.equal(s.plans.length,1);
  assert.equal((await req({type:'limit.remove',side:'esposa',id:b.id})).status,200);
  assert.equal((await req({type:'limit.edit',side:'esposa',id:b.id,text:'No existe'})).status,409);
  assert.deepEqual((await (await req()).json()).limits.esposa,[]);
  assert.deepEqual((await (await req(null,key2,prod)).json()).limits,{esposo:[],esposa:[]});
  assert.equal((await req({type:'limit.add',side:'esposo',entry:{...a,text:'x'.repeat(401)}})).status,400);
  assert.equal((await req({type:'limit.add',side:'otro',entry:a})).status,400);
  assert.equal((await req({type:'limit.add',side:'esposo',entry:a},'')).status,401);
});
