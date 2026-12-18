// Network-first navigation only. Never cache site content, photos, user data or API responses.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||request.mode!=='navigate'||new URL(request.url).origin!==self.location.origin)return;
  event.respondWith(fetch(request).catch(()=>new Response(
    '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Mi niña</title><style>body{background:#15101b;color:#fff7fb;font:1.1rem system-ui;padding:40px;max-width:480px;margin:auto;text-align:center}a{color:#ff9ac3}</style><h1>♡ Sin conexión</h1><p>Vuelve a conectarte para abrir nuestra página.</p><a href="./">Volver a intentar</a></html>',
    {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}
  )));
});
