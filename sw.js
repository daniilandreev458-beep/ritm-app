const nameCache='ritm-static-v12'
const files=['./','./index.html','./style.css','./theme.js','./icons.js','./routines.js','./app.js','./reminders.js','./logo.svg',...Array.from({length:12},(_,i)=>'./month-'+(i+1)+'.webp'),'./app.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png']
self.addEventListener('install',event=>event.waitUntil(caches.open(nameCache).then(c=>c.addAll(files.map(file=>new Request(file,{cache:'reload'})))).then(()=>self.skipWaiting())))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('ritm-static-')&&key!==nameCache)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url)
 if(event.request.method!=='GET'||url.origin!==location.origin||url.pathname.startsWith('/api/'))return
 event.respondWith((async()=>{
 const cache=await caches.open(nameCache)
 const cached=await cache.match(event.request,{ignoreSearch:true})
 return cached||fetch(event.request)
 })())
})
self.addEventListener('push',event=>event.waitUntil((async()=>{
 let id,at,t
 try{
 const payload=event.data?.json()
 id=payload?.id
 at=payload?.at
 const response=await (await caches.open('ritm-alarms')).match('./details')
 const list=response?await response.json():[]
 t=list.find(t=>t.id===id&&t.at===at)
 }catch{}
 const body=id==='test'?'Уведомления работают':t?t.time+' · '+t.title:'Загляните в планы на день'
 await self.registration.showNotification('Ритм',{body,icon:'./icon-192.png',tag:id||'ritm',data:{date:t?.date}})
})()))
self.addEventListener('notificationclick',event=>{
 event.notification.close()
 event.waitUntil((async()=>{
 const date=event.notification.data?.date
 const windows=await self.clients.matchAll({type:'window'})
 if(windows.length){
 const client=windows[0]
 await client.focus()
 if(date)client.postMessage({date})
 }else await self.clients.openWindow('./'+(date?'?date='+date:''))
 })())
})
