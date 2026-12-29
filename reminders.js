'use strict'
const alarmTime=t=>+new Date(t.date+'T'+t.time)-t.remind*60000
const pending=()=>data.tasks.filter(t=>!t.done&&t.time&&t.remind>=0)
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
const needsInstall=ios&&!navigator.standalone&&!matchMedia('(display-mode: standalone)').matches
const hasScheduler=location.protocol!=='file:'&&!document.querySelector('meta[name="calendar-only"]')
const canPush=hasScheduler&&isSecureContext&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window
const pushEnabled=()=>canPush&&Notification.permission==='granted'&&localStorage.getItem('ritm.push')==='yes'
let statusText='', synced=new Set(), queue=Promise.resolve(), lastDay=today()
const registration = location.protocol!=='file:'&&'serviceWorker' in navigator ?
 navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).catch(()=>null):Promise.resolve(null)

async function request(path,body){
 const res=await fetch('./api/'+path,{cache:'no-store',signal:AbortSignal.timeout(12000),
 ...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})})
 if(!res.ok)throw Error('server')
 return res.json()
}
function notifications(){
 let info='Задайте время и выберите напоминание в карточке задачи. Пока приложение открыто, напомним на экране.'
 let action=''
 if(!hasScheduler){
 info+=' При закрытом приложении напомнит Календарь iPhone. Откройте задачу, нажмите «В календарь iPhone», импортируйте событие и проверьте его оповещение. Изменения в «Ритме» нужно перенести в Календарь вручную.'
 action=btn('install','Как установить на iPhone',icons('Smartphone',18)+'Установка на iPhone','soft')
 }else if(needsInstall||!canPush){
 info+=needsInstall?' Для уведомлений в фоне откройте «Ритм» с экрана «Домой».':' Для фоновых уведомлений нужны сервер «Ритма», HTTPS и поддержка Web Push.'
 action=btn('install','Как установить на iPhone',icons('Smartphone',18)+'Установка на iPhone','soft')
 }else if(Notification.permission==='denied'){
 info='Уведомления заблокированы. Разрешите их для «Ритма» в настройках устройства или браузера.'
 }else if(pushEnabled()){
 info='Фоновые уведомления включены. '+statusText
 action=btn('testpush','Проверить уведомления','Проверить уведомления','primary','id="subscribe"')+btn('disable','Отключить уведомления','Отключить уведомления','link')
 }else{
 info+=' Для уведомлений в фоне серверу нужны время, код задачи и подписка устройства. Текст остаётся здесь.'
 action=btn('enable','Включить уведомления',icons('BellRing',18)+'Включить уведомления','primary','id="subscribe"')
 }
 const tasks=pending().filter(t=>alarmTime(t)>Date.now())
 dialog('Уведомления',`<p>${info}</p>${action}<div id="alarms"><b>Ближайшие напоминания</b>${taskList(tasks)||'<p>Пока нет напоминаний</p>'}</div>`)
}
function notifyStatus(msg){
 statusText=msg
 if($('#alarms'))notifications()
}
async function enablePush(){
 $('#subscribe').disabled=true
 try{
 if(await Notification.requestPermission()!=='granted')return notifications()
 const reg=await registration
 if(!reg)throw Error()
 const {key}=await request('key')
 const raw=Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))
 let sub=await reg.pushManager.getSubscription()
 if(sub&&String(new Uint8Array(sub.options.applicationServerKey))!==String(raw)){
 await sub.unsubscribe();sub=null
 }
 if(!sub)await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:raw})
 localStorage.setItem('ritm.push','yes')
 await syncReminders()
 notifications()
 }catch{
 dialog('Не удалось подключиться','<p>Проверьте доступ к серверу «Ритма» и разрешение на уведомления. Напоминания внутри приложения доступны.</p>')
 }
}
async function disablePush(){
 try{
 const sub=await (await registration).pushManager.getSubscription()
 if(sub){
 await request('sync',{subscription:sub,alarms:[]})
 await sub.unsubscribe()
 }
 localStorage.removeItem('ritm.push')
 synced.clear()
 notifications()
 }catch{notifyStatus('Не удалось отключить уведомления. Проверьте соединение и повторите.')}
}
async function testPush(){
 $('#subscribe').disabled=true
 try{
 const subscription=await (await registration).pushManager.getSubscription()
 await request('test',{subscription})
 notifyStatus('Проверочное сообщение отправлено.')
 }catch{notifyStatus('Ошибка отправки. Проверьте сервер и подписку.')}
}
function syncReminders(){
 if(!pushEnabled())return
 queue=queue.then(async()=>{
 if(!pushEnabled())return
 const reg=await registration
 const subscription=await reg?.pushManager.getSubscription()
 if(!subscription){localStorage.removeItem('ritm.push');synced.clear();notifyStatus('');return}
 const items=pending().filter(t=>alarmTime(t)>Date.now())
 const alarms=items.map(t=>({id:t.id,at:alarmTime(t)}))
 const cache=await caches.open('ritm-alarms')
 await cache.put('./details',new Response(JSON.stringify(items.map(t=>({id:t.id,at:alarmTime(t),date:t.date,title:t.title,time:t.time})))))
 await request('sync',{subscription,alarms})
 synced=new Set(alarms.map(a=>a.id+':'+a.at))
 notifyStatus('')
 }).catch(()=>{
 notifyStatus('Нет связи с сервером. Изменения пока не отправлены.')
 toast('Напоминания не синхронизированы. Проверьте подключение.')
 })
 return queue
}
let checkedAt=Date.now()-1000
function checkReminders(){
 const now=Date.now()
 if(document.hidden)return
 if(today()!==lastDay){
 if(selected===lastDay&&document.activeElement?.id!=='daily')selected=today()
 lastDay=today()
 if(document.activeElement?.id!=='daily')render()
 }
 const due=pending().filter(t=>alarmTime(t)>checkedAt&&alarmTime(t)<=now&&(!pushEnabled()||!synced.has(t.id+':'+alarmTime(t))))
 checkedAt=now
 if(due.length)toast('Напоминание · '+due.map(t=>t.title+' в '+t.time).join(', '))
}
function navigateToTask(date){
 if(validDate(date)){selected=date;view='calendar';modal.close();render();window.scrollTo(0,0)}
}
if('serviceWorker' in navigator&&location.protocol!=='file:'){
 navigator.serviceWorker.addEventListener('message',e=>navigateToTask(e.data?.date))
}
navigateToTask(new URLSearchParams(location.search).get('date'))
if(location.search&&location.protocol!=='file:')history.replaceState(null,'',location.pathname)
setInterval(checkReminders,1500)
addEventListener('online',syncReminders)
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden){checkReminders();syncReminders()}
})
syncReminders()
