'use strict'

const workerUrl = new URL('./sw.js?v=12', location.href).href
const statusMessage = document.querySelector('#refreshStatus')
const retry = document.querySelector('#retryRefresh')

function waitForUpdatedWorker(workers){
 return new Promise((resolve,reject)=>{
  const timer = setTimeout(()=>{
   workers.removeEventListener('controllerchange', check)
   reject(new Error('The update did not finish in time'))
  },15000)
  function check(){
   if(workers.controller?.scriptURL!==workerUrl)return
   clearTimeout(timer)
   workers.removeEventListener('controllerchange',check)
   resolve()
  }
  workers.addEventListener('controllerchange',check)
  check()
 })
}

async function updateApp(){
 const workers = navigator.serviceWorker
 statusMessage.textContent='Загружаем новую версию…'
 retry.hidden=true
 try{
  if(workers){
   await workers.register(workerUrl,{updateViaCache:'none'})
   await waitForUpdatedWorker(workers)
  }
  location.replace('./?v=12')
 }catch{
  statusMessage.textContent='Обновление пока не загрузилось. Проверьте подключение к интернету и повторите.'
  retry.hidden=false
 }
}

retry.addEventListener('click',updateApp)
updateApp()
