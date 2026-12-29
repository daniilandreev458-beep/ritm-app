'use strict'
const alarmTime=t=>+new Date(t.date+'T'+t.time)-t.remind*60000
function pending(days=28){
 const now=today()
 return data.tasks.filter(t=>t.time&&t.remind>=0).flatMap(t=>{
  if(!repeats(t))return [t]
  const start=days>2&&t.date>now?t.date:now
  return between(t,start,shiftDate(start,days))
 }).filter(t=>!t.done)
}
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
const needsInstall=ios&&!navigator.standalone&&!matchMedia('(display-mode: standalone)').matches
const hosted=document.querySelector('meta[name="calendar-only"]')!==null
const defaultServer=document.querySelector('meta[name="ritm-server"]')?.content||''
let pushServer=hosted?(localStorage.getItem('ritm.server')||defaultServer):location.origin
const hasScheduler=()=>location.protocol!=='file:'&&!!pushServer
const canPush=isSecureContext&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window
const pushEnabled=()=>hasScheduler()&&canPush&&Notification.permission==='granted'&&localStorage.getItem('ritm.push')==='yes'
let statusText='', synced=new Set(), queue=Promise.resolve(), lastDay=today()
const registration = location.protocol!=='file:'&&'serviceWorker' in navigator ?
 navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).catch(()=>null):Promise.resolve(null)

async function request(path,body,server=pushServer){
 if(!server)throw Error('server')
 const res=await fetch(server+'/api/'+path,{cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000),keepalive:!!body&&JSON.stringify(body).length<60000,
 ...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})})
 if(!res.ok)throw Error('server')
 const result=await res.json()
 if(path==='key'&&!/^B[A-Za-z0-9_-]{86}$/.test(result.key))throw Error('key')
 return result
}
function setupServer(){
 dialog('Сервер уведомлений',`<form id="serverForm"><label>Адрес сервера «Ритма»<input name="server" type="url" required autocomplete="off" placeholder="https://push.example.org" value="${escapeHTML(pushServer)}"></label><p>Используйте только свой сервер или адрес от владельца «Ритма». На него отправляются время напоминания, код задачи и подписка устройства.</p><button class="primary" type="submit">Проверить и сохранить</button><div class="hint" role="status" id="serverStatus"></div></form>`)
}
async function connectServer(value){
 const message=$('#serverStatus')
 try{
 const url=new URL(value)
 if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error()
 message.textContent='Проверяем соединение…'
 await request('key',null,url.origin)
 if(!modal.open||!message.isConnected)return
 localStorage.setItem('ritm.server',url.origin)
 localStorage.removeItem('ritm.push')
 pushServer=url.origin
 notifications()
 }catch{message.textContent='Сервер недоступен. Проверьте HTTPS-адрес и разрешение доступа для сайта «Ритма».'}
}
function notifications(){
 let info='Задайте время и выберите напоминание в карточке задачи. Пока приложение открыто, напомним на экране.'
 let action=''
 if(needsInstall||!canPush){
 info+=needsInstall?' Для фоновых уведомлений на iOS 16.4 и новее добавьте «Ритм» на экран «Домой» и откройте с нового значка.':' Для фоновых уведомлений нужны HTTPS и поддержка Web Push.'
 action=btn('install','Как установить на iPhone',icons('Smartphone',18)+'Установка на iPhone','soft')
 }else if(!hasScheduler()){
 info+=' Сервер уведомлений пока не подключён. Для оповещения на заблокированном экране откройте задачу и добавьте её в Календарь iPhone.'
 if(hosted)action=btn('server','Подключить сервер','Подключить сервер','soft')
 }else if(Notification.permission==='denied'){
 info='Уведомления заблокированы. Разрешите их для «Ритма» в настройках устройства или браузера.'
 }else if(pushEnabled()){
 info=statusText||'Фоновые уведомления включены. Отправьте проверочное напоминание и закройте приложение.'
 action=btn('testpush','Проверить через 30 секунд','Проверить через 30 секунд','primary','id="subscribe"')+btn('disable','Отключить уведомления','Отключить уведомления','link')
 }else{
 info+=' Для уведомлений в фоне серверу нужны время, код задачи и подписка устройства. Текст остаётся здесь.'
 action=btn('enable','Включить уведомления',icons('BellRing',18)+'Включить уведомления','primary','id="subscribe"')
 if(hosted&&!defaultServer)action+=btn('server','Изменить сервер','Изменить сервер','link')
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
 await queue
 await request('sync',{subscription:sub,alarms:[],disable:true})
 await sub.unsubscribe()
 }
 localStorage.removeItem('ritm.push')
 const cache=await caches.open('ritm-alarms')
 await cache.delete('./details')
 synced.clear()
 notifications()
 }catch{notifyStatus('Не удалось отключить уведомления. Проверьте соединение и повторите.')}
}
async function testPush(){
 $('#subscribe').disabled=true
 try{
 const subscription=await (await registration).pushManager.getSubscription()
 const {at}=await request('test',{subscription})
 if(!at)throw Error()
 notifyStatus('Проверка назначена на '+new Date(at).toLocaleTimeString('ru-RU')+'. Закройте «Ритм» и заблокируйте iPhone.')
 }catch{notifyStatus('Ошибка отправки. Проверьте сервер и подписку.')}
}
function syncReminders(){
 if(!pushEnabled())return
 queue=queue.then(async()=>{
 if(!pushEnabled())return
 const reg=await registration
 const subscription=await reg?.pushManager.getSubscription()
 if(!subscription){localStorage.removeItem('ritm.push');synced.clear();notifyStatus('');return}
 const items=pending(90).filter(t=>alarmTime(t)>Date.now()).sort((a,b)=>alarmTime(a)-alarmTime(b)).slice(0,1000).map(t=>({...t,id:alarmId(t)}))
 const alarms=items.map(t=>({id:t.id,at:alarmTime(t)}))
 const cache=await caches.open('ritm-alarms')
 await cache.put('./details',new Response(JSON.stringify(items.map(t=>({id:t.id,at:alarmTime(t),date:t.date,title:t.title,time:t.time})))))
 const result=await request('sync',{subscription,alarms})
 if(result.count!==alarms.length)throw Error('incomplete')
 synced=new Set(alarms.map(a=>a.id+':'+a.at))
 notifyStatus('')
 }).catch(()=>{
 synced.clear()
 notifyStatus('Расписание не подтверждено сервером. Проверьте соединение и откройте приложение повторно.')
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
 else{
 const date=$('#todayDate')
 date.dateTime=lastDay
 date.textContent=numericDate(lastDay)
 }
 }
 const due=pending(2).filter(t=>alarmTime(t)>checkedAt&&alarmTime(t)<=now&&(!pushEnabled()||!synced.has(alarmId(t)+':'+alarmTime(t))))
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
