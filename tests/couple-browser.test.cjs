const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
const {fixture}=require('./rincon-fixture.cjs');
const {randomBytes}=require('node:crypto');
const base='https://deploy-preview-2--mi-mujeer.netlify.app';
test('Dos celulares: inicio de sesión, perfil, chat, carta, avisos y sesión recordada',async()=>{
 const {hashPassword}=await import('../netlify/lib/couple-session.mjs'),{createCoupleHandler}=await import('../netlify/lib/couple-api.mjs');
 const passwords={Duque0508:'fake-duque-password',AmorMio:'fake-amor-password'};
 const env={COUPLE_PREVIEW_DUQUE_HASH:await hashPassword(passwords.Duque0508),COUPLE_PREVIEW_AMOR_HASH:await hashPassword(passwords.AmorMio),COUPLE_PREVIEW_SESSION_KEY:randomBytes(32).toString('base64url')};
 const f=fixture(),handler=createCoupleHandler({env,getStore:f.getStore});
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  async function open(user,width){
   const ctx=await browser.newContext({viewport:{width,height:850}});
   await ctx.route('**/*',async route=>{
    const r=route.request(),u=new URL(r.url());
    if(u.origin!==base)return route.abort();
    if(u.pathname==='/api/couple'){
     const method=r.method(),response=await handler(new Request(r.url(),{method,headers:await r.allHeaders(),...(method==='POST'?{body:r.postData()}: {})}));
     return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())});
    }
    const files={'/nosotros.html':'text/html','/css/nosotros.css':'text/css','/js/nosotros.js':'application/javascript','/js/profile-menu.js':'application/javascript','/css/profile-menu.css':'text/css'};
    if(!files[u.pathname])return route.fulfill({status:404,body:''});
    return route.fulfill({contentType:files[u.pathname],body:await fs.readFile(path.join(__dirname,'..',u.pathname.slice(1)))});
   });
   const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base+'/nosotros.html');await page.locator('#user').selectOption(user);await page.locator('#password').fill(passwords[user]);await page.getByRole('button',{name:'Entrar a nuestro mundo'}).click();await page.locator('#profileCards article').first().waitFor();
   return {page,ctx,errors};
  }
  const a=await open('Duque0508',390),b=await open('AmorMio',360);
  await a.page.getByRole('button',{name:'Menú de perfil'}).click();await a.page.getByRole('link',{name:'Editar perfil'}).click();assert.equal(await a.page.locator('#profileEdit').evaluate(e=>e.open),true);await a.page.locator('#name').fill('Duque de prueba');await a.page.getByRole('button',{name:'Guardar mi perfil'}).click();await a.page.getByRole('heading',{name:'Duque de prueba'}).waitFor();
  await a.page.getByRole('button',{name:'Chat',exact:true}).click();await a.page.locator('#chatText').fill('Mensaje ficticio');await a.page.getByRole('button',{name:'Enviar',exact:true}).click();await a.page.getByText('Mensaje ficticio',{exact:true}).waitFor();
  await b.page.getByRole('button',{name:'Actualizar',exact:true}).click();await b.page.getByRole('button',{name:'Chat (1)'}).click();await b.page.getByText('Mensaje ficticio',{exact:true}).waitFor();
  await b.page.getByRole('button',{name:'Cartas ♡'}).click();await b.page.locator('#letterTitle').fill('Carta de prueba');await b.page.locator('#letterText').fill('Todo ficticio');await b.page.getByRole('button',{name:'Enviar con amor'}).click();await b.page.getByRole('heading',{name:'Carta de prueba'}).waitFor();
  await a.page.reload();await a.page.locator('#profileCards article').first().waitFor();await a.page.getByRole('button',{name:'Cartas ♡'}).click();await a.page.getByRole('heading',{name:'Carta de prueba'}).waitFor();
  for(const x of [a,b]){assert.deepEqual(x.errors,[]);assert.ok(await x.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
  await a.page.getByRole('button',{name:'Menú de perfil'}).click();await a.page.getByRole('button',{name:'Salir',exact:true}).click();await a.page.locator('#login').waitFor();await a.page.reload();await a.page.locator('#login').waitFor();assert.equal(await a.page.locator('#space').isVisible(),false);
 }finally{await browser.close();}
});
