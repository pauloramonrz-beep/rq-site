/* RQ — service worker mínimo: permite instalar como app. Não guarda dados de clientes em cache. */
self.addEventListener('install',function(){self.skipWaiting();});
self.addEventListener('activate',function(e){e.waitUntil(self.clients.claim());});
self.addEventListener('fetch',function(e){
  if(e.request.mode!=='navigate')return;
  e.respondWith(fetch(e.request).catch(function(){
    return new Response('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RQ Contabilidade</title><body style="margin:0;font-family:Arial,sans-serif;background:#153157;color:#fff;display:grid;place-items:center;min-height:100vh;text-align:center;padding:24px"><div><h1 style="font-size:22px">Sem conexão</h1><p>Verifique a internet e tente de novo.</p><script>setTimeout(function(){location.reload()},30000)</script><button onclick="location.reload()" style="font-size:16px;padding:12px 22px;border:0;border-radius:10px;background:#fff;color:#153157;font-weight:700">Tentar de novo</button></div></body></html>',{headers:{'Content-Type':'text/html; charset=utf-8'}});
  }));
});
