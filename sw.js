// Keep the last complete game available after the first hosted visit.
const version="jtc-offline-2";
const files=["/index.html","/after-hours/ride.html","/after-hours/ride.css",
  "/after-hours/after-hours.css","/after-hours/world.js","/after-hours/city-layout.js","/after-hours/ride.js"];
self.addEventListener("install",event=>event.waitUntil((async()=>{
  const cache=await caches.open(version);
  await cache.addAll(files.map(path=>new Request(path,{cache:"reload"})));
  await self.skipWaiting();
})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{
  for(const key of await caches.keys()){
    if(key.startsWith("jtc-offline-")&&key!==version) await caches.delete(key);
  }
  await self.clients.claim();
})()));
self.addEventListener("fetch",event=>{
  const {request}=event,url=new URL(request.url);
  const path=url.pathname==="/"?"/index.html":url.pathname;
  if(request.method!=="GET"||url.origin!==location.origin||!files.includes(path)) return;
  event.respondWith((async()=>{
    const cache=await caches.open(version);
    try{
      const response=await fetch(request);
      if(response.ok) await cache.put(path,response.clone());
      return response;
    }catch(error){
      return await cache.match(path) || Response.error();
    }
  })());
});
