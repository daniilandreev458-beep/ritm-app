'use strict'
const $ = s => document.querySelector(s)
const main = $('#main'), modal = $('#modal')
const icons = (name,size=21) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`
const escapeHTML = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const btn = (act,label,content,cls='',attrs='') => `<button type="button" class="${cls}" data-act="${act}" aria-label="${escapeHTML(label)}" title="${escapeHTML(label)}" ${attrs}>${content}</button>`
const iconBtn = (act,label,name,size=22) => btn(act,label,icons(name,size),'icon')
const palette = ['Сиреневый','Розовый','Оранжевый','Жёлтый','Зелёный','Голубой']
const types = [['BriefcaseBusiness','Работа'],['Heart','Личное'],['ShoppingBag','Покупки'],['Coffee','Отдых'],['Dumbbell','Спорт'],['BookOpen','Учёба'],['House','Дом'],['Users','Встреча'],['Cake','Праздник'],['Plane','Поездка'],['Leaf','Здоровье'],['Star','Другое']]
const months = 'Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь'.split(' ')
const pad = n => String(n).padStart(2,'0')
const key = d => [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
const parse = str => new Date(str+'T12:00:00')
const today = () => key(new Date())
const numericDate = d => d.split('-').reverse().join('.')
const nice = (d,opts={day:'numeric',month:'long'}) => parse(d).toLocaleDateString('ru-RU',opts)
const fullDate = d => nice(d)+(d.slice(0,4)!==today().slice(0,4)?' '+d.slice(0,4):'')
const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
const compare = (a,b) => (a.date+(a.time||'25')).localeCompare(b.date+(b.time||'25'))
const storageKey='ritm.diary.v1'
function example(){
 const date=today(), marks={}, notes={}, demoMarks=[]
 const days=new Date(parse(date).getFullYear(),parse(date).getMonth()+1,0).getDate()
 for(const [day,color] of [[3,4],[7,1],[11,0],[16,2],[20,5],[24,4],[28,1]]){
   const d=date.slice(0,8)+pad(day)
   if(d!==date && day<=days){marks[d]=color;demoMarks.push(d)}
 }
 const tasks=[['Утренняя тренировка','08:00',4,4],['Созвон с командой','10:30',0,0],['Купить продукты','16:00',2,2],['Урок английского','19:00',5,5]]
 .map(([title,time,type,color],i)=>({id:uid(),title,time,date,color,type,done:i===0,demo:true,detail:'',remind:-1}))
 return {marks,tasks,notes,demoMarks}
}
function loadData(){
 try{return JSON.parse(localStorage.getItem(storageKey)) || example()}
 catch{return example()}
}
let data=loadData(), selected=today(), view='calendar', filter='all', timer, form, year
function toast(message){
 clearTimeout(timer)
 const box=$('#toast')
 box.textContent=message
 box.hidden=false
 if(box.showPopover){box.popover='manual';box.showPopover()}
 timer=setTimeout(()=>{box.hidePopover?.();box.hidden=true},5500)
}
function save(){
 try{localStorage.setItem(storageKey,JSON.stringify(data))}
 catch{toast('Не удалось сохранить данные. Выгрузите копию в настройках.')}
}
function commit(){
 save()
 render()
 syncReminders()
}
function renderBar(){
 $('#bar').innerHTML=`<button class="brand" data-act="home" title="Перейти к сегодняшнему дню"><img src="logo.svg" alt="" width="40" height="40">Ритм</button>
 <nav>${[['calendar','CalendarDays','Календарь'],['tasks','ListChecks','Задачи'],['habits','Leaf','Привычки'],['notes','NotebookPen','Заметки']].map(([id,ic,title])=>btn(id,title,icons(ic,20)+title,id===view?'active':'',id===view?'aria-current="page"':'')).join('')}
 ${btn('add',view==='notes'?'Добавить заметку':view==='habits'?'Добавить привычку':'Добавить задачу',icons('Plus',27),'mobile-add primary')}</nav>
 <div class="actions">${iconBtn('search','Поиск','Search')}${iconBtn('bell','Уведомления','Bell')}${iconBtn('share','Поделиться приложением','Share')}${iconBtn('settings','Настройки','Settings')}</div>`
}
function swatches(color,mode){
 const colors=palette.map((name,i)=>btn(mode+':'+i,name,color===i?icons('Check',18):'',`swatch c${i}`,`aria-pressed="${color===i}"`)).join('')
 return `<div class="swatches">${colors}${mode==='mark'?btn('mark:none','Убрать цвет',icons('Ban',23),'none'):''}</div>`
}
function calendar(){
 const d=parse(selected), y=d.getFullYear(), m=d.getMonth()
 const currentDate=today()
 const start=(new Date(y,m,1).getDay()+6)%7, count=new Date(y,m+1,0).getDate()
 const cells=Math.max(35,Math.ceil((start+count)/7)*7)
 const dates=new Map()
 for(const t of tasksBetween(key(new Date(y,m,1-start)),key(new Date(y,m,cells-start)))){
   if(!dates.has(t.date))dates.set(t.date,new Set())
   dates.get(t.date).add(t.color)
 }
 const html=Array.from({length:cells},(_,i)=>{
   const date=new Date(y,m,i+1-start), k=key(date), color=data.marks[k], current=k===currentDate
   const dots=Array.from(dates.get(k)||[]).slice(0,3).map(c=>`<i class="c${c}"></i>`).join('')
   const cls=['day',date.getMonth()!==m?'out':'',k===selected?'selected':'',current?'today':'',color!=null?'marked c'+color:''].join(' ')
   return btn('date:'+k,fullDate(k)+(color!=null?', '+palette[color]:'')+(dots?', есть задачи':''),`<span>${date.getDate()}<small>${dots}</small></span>`,cls,`aria-pressed="${k===selected}" ${current?'aria-current="date"':''}`)
 }).join('')
 return `<section class="calendar panel">
 <div class="scene" style="--landscape:url(month-${m+1}.webp)">
 <div class="calendar-heading">
 ${btn('month','Выбрать месяц и год',months[m]+' '+y+icons('ChevronDown',20),'month')}
 ${btn('pickDate','Перейти к другой дате, выбрано '+numericDate(selected),
 `<time id="selectedDate" datetime="${selected}">${numericDate(selected)}</time>`+icons('CalendarDays',14),'date-jump','aria-haspopup="dialog"')}
 </div>
 <div class="controls">${iconBtn('prev','Предыдущий месяц','ChevronLeft',20)}${btn('today','Сегодня','Сегодня')}${iconBtn('next','Следующий месяц','ChevronRight',20)}</div></div>
 <div class="grid"><div class="week">${'Пн Вт Ср Чт Пт Сб Вс'.split(' ').map(s=>'<span>'+s+'</span>').join('')}</div>
 <div class="days" style="--rows:${cells/7}">${html}</div></div>
 <div class="paint"><b>Цвет дня</b>${swatches(data.marks[selected],'mark')}</div></section>`
}
function taskRow(t){
 const ref=taskRef(t)
 const repeat=repeats(t)?'<span class="repeat-tag">↻ '+(t.repeat.length===7?'Ежедневно':t.repeat.map(d=>weekdays[d]).join(', '))+'</span>':''
 const info=[t.time?icons('Clock3',15)+t.time:'Без времени',t.remind>=0?icons('Bell',15)+(t.remind?offsets.find(([v])=>v===t.remind)[1].toLowerCase():''):''].filter(Boolean).join('<em></em>')
 return `<div class="task c${t.color} ${t.done?'done':''}">
 ${btn('check:'+ref,t.done?'Вернуть в работу':'Выполнить '+t.title,`<span>${t.done?icons('Check',16):''}</span>`,'check',`aria-pressed="${t.done}"`)}
 ${btn('edit:'+ref,t.title,`<span class="tasktext"><b>${escapeHTML(t.title)}</b><small>${info}</small>${repeat}</span><span class="typeicon">${icons(types[t.type][0],22)}</span>`,'taskbody')}</div>`
}
function empty(text,action='add',label='Добавить задачу'){
 return `<div class="empty">${icons('CalendarCheck',32)}<p>${text}</p>${btn(action,label,icons('Plus',18)+label,'soft')}</div>`
}
function dayPlan(){
 const items=tasksBetween(selected,selected).sort(compare), n=items.filter(t=>t.done).length
 const wd=nice(selected,{weekday:'long'})
 return `<section class="agenda">
 <div class="panel plan"><div class="heading"><div><h1>${fullDate(selected)}</h1><p>${wd[0].toUpperCase()+wd.slice(1)}${selected===today()?'<span class="todaybadge">Сегодня</span>':''}</p></div>
 ${btn('add','Добавить задачу',icons('Plus',20)+'Задача','primary')}</div>
 ${items.length?`<div class="progress"><span>Выполнено ${n} из ${items.length}</span><div><i style="width:${100*n/items.length}%"></i></div></div>
 <div class="stack">${items.map(taskRow).join('')}</div>`:empty('На этот день задач пока нет')}</div>
 ${dailyHabits()}<div class="panel note"><div><h2>${icons('NotebookPen',20)}Заметка дня</h2>${iconBtn('note:'+selected,'Открыть заметку','ArrowUpRight',20)}</div>
 <textarea id="daily" rows="2" maxlength="10000" aria-label="Заметка дня" placeholder="Записать мысль или идею…">${escapeHTML(data.notes[selected]||'')}</textarea></div></section>`
}
function taskList(items){
 const groups=new Map()
 for(const t of items.sort(compare)){
   if(!groups.has(t.date))groups.set(t.date,[])
   groups.get(t.date).push(t)
 }
 return [...groups].map(([d,list])=>`<section>${btn('goto:'+d,(fullDate(d)),(d===today()?'Сегодня, ':'')+fullDate(d)+icons('ChevronRight',17),'groupdate')}<div class="stack">${list.map(taskRow).join('')}</div></section>`).join('')
}
function noteList(entries){
 return entries.sort(([a],[b])=>b.localeCompare(a)).map(([d,s])=>btn('note:'+d,fullDate(d),`<b>${icons('NotebookPen',18)}${fullDate(d)}</b><span>${escapeHTML(s)}</span>`,'noterow')).join('')
}
function render(){
 renderBar()
 main.className=view
 if(view==='calendar')main.innerHTML=calendar()+dayPlan()
 else if(view==='habits')main.innerHTML=habitPage()
 else{
 const tasks=view==='tasks'
 const list=tasks?taskList(agendaTasks().filter(t=>filter==='all'||t.done===(filter==='done'))):noteList(Object.entries(data.notes))
 main.innerHTML=`<div class="panel collection"><div class="heading"><h1>${tasks?'Задачи':'Заметки'}</h1>${btn('add','Добавить',icons('Plus',20)+(tasks?'Задача':'Заметка'),'primary')}</div>
 ${tasks?`<div class="filters">${[['all','Все'],['open','В работе'],['done','Выполнены']].map(([id,s])=>btn('filter:'+id,s,s,filter===id?'active':'')).join('')}</div>`:''}
 ${tasks&&data.tasks.some(repeats)?'<p class="hint">Здесь показаны повторы за последние 7 дней и ближайшие 4 недели. Все даты доступны в календаре.</p>':''}
 ${list||empty(tasks?'Здесь пока нет задач':'Здесь будут ваши заметки по дням','add',tasks?'Добавить задачу':'Добавить заметку')}</div>`
 }
}
function dialog(title,content){
 modal.innerHTML=`<div class="dialog-body"><div class="heading"><h2 id="modalTitle">${title}</h2>${iconBtn('close','Закрыть','X')}</div>${content}</div>`
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
function showMonth(){
 dialog('Перейти к дате',`<div class="year">${iconBtn('backYear','Предыдущий год','ChevronLeft')}${year}${iconBtn('forwardYear','Следующий год','ChevronRight')}</div><div class="months">${months.map((s,i)=>btn('pick:'+i,s,s,selected.startsWith(year+'-'+pad(i+1))?'active':'')).join('')}</div>`)
}
function changeMonth(y,m){
 const d=parse(selected)
 const date=new Date(y,m,Math.min(d.getDate(),new Date(y,m+1,0).getDate()))
 if(date.getFullYear()>=1900&&date.getFullYear()<=2199) selected=key(date)
 render()
}

const offsets=[[ -1,'Без напоминания'],[0,'В момент начала'],[5,'За 5 минут'],[10,'За 10 минут'],[15,'За 15 минут'],[30,'За 30 минут'],[60,'За час'],[1440,'За день']]
const findTask = ref => data.tasks.find(t=>t.id===ref?.split('@')[0])
const dateInput = date => `<input type="date" name="date" min="1900-01-01" max="2199-12-31" required value="${date}">`
function showDatePicker(){
 dialog('Перейти к дате',`<form id="dateJumpForm">
 <label>Дата${dateInput(selected)}</label>
 <button class="primary" type="submit">Перейти</button>
 </form>`)
 const input=$('#dateJumpForm input')
 input.focus()
 try{input.showPicker?.()}catch{
  // The date field remains usable when the browser requires a tap on it.
 }
}
function categoryChoices(value){
 return `<div class="categories">${types.map(([ic,s],i)=>btn('type:'+i,s,icons(ic),i===value?'active':'')).join('')}</div>`
}
function editor(id,single=false){
 const source=findTask(id)
 const t=single?occurrence(source,id.split('@')[1]):source||{title:'',time:'',date:view==='calendar'?selected:today(),color:data.marks[selected]??4,type:0,remind:-1,detail:''}
 form={...t,repeat:single?[]:[...(t.repeat||[])],single,originalRef:id}
 dialog(single?'Только эта дата':repeats(t)?'Изменить всю серию':id?'Изменить задачу':'Новая задача',`<form id="taskForm">
 <input aria-label="Название задачи" name="title" placeholder="Что нужно сделать?" maxlength="150" value="${escapeHTML(t.title)}" required>
 <div class="pair"><label>Дата${dateInput(t.date)}</label><label>Время<input name="time" type="time" value="${t.time}"></label></div>
 ${single?'':repeatControls()}
 <label>Напоминание<select name="remind">${offsets.map(([v,s])=>`<option value="${v}" ${v===t.remind?'selected':''}>${s}</option>`).join('')}</select></label>
 <div id="reminderHint" class="hint"></div>
 <div class="formline">Цвет${swatches(t.color,'color')}</div>
 ${categoryChoices(t.type)}
 <textarea rows="2" placeholder="Подробности" aria-label="Подробности" name="detail" maxlength="3000">${escapeHTML(t.detail)}</textarea>
 <div class="foot">${id?iconBtn('delete:'+id,'Удалить задачу','Trash2'):''}<button class="primary" type="submit">${id?'Сохранить':'Добавить задачу'}</button></div>
 ${id&&!single?btn('ics:'+id,'В календарь iPhone',icons('CalendarPlus',18)+'В календарь iPhone','link'):''}</form>`)
 showRepeatHint()
 reminderHint()
 if(!id) $('[name=title]').focus()
}
function reminderHint(){
 const offset=Number($('[name=remind]').value)
 const time=$('[name=time]')
 time.required=offset>=0
 $('#reminderHint').textContent=offset<0?'':!time.value?'Укажите время задачи.':pushEnabled()?'Уведомление придёт на это устройство.':hasScheduler()?'После сохранения включите уведомления в «Ритме».':'Пока «Ритм» открыт, напомним на экране. После сохранения можно добавить событие в Календарь iPhone.'
}
function openNote(date){
 dialog('Заметка дня',`<form id="noteForm"><label>Дата${dateInput(date)}</label><textarea name="note" rows="8" maxlength="10000" placeholder="О чём хотите записать?" aria-label="Текст заметки">${escapeHTML(data.notes[date]||'')}</textarea>
 <div class="foot">${iconBtn('erase','Очистить заметку','Trash2')}<button type="submit" class="primary">Сохранить</button></div></form>`)
 $('[name=note]').focus()
}
function saveNote(date,value){
 if(value.trim()) data.notes[date]=value
 else delete data.notes[date]
 save()
}
function search(){
 dialog('Поиск',`<input type="search" aria-label="Поиск" id="query" placeholder="Задачи и заметки"><div id="results"></div>`)
 $('#query').focus()
 searchResults('')
}
function searchResults(q){
 const match=s=>s.toLowerCase().includes(q.trim().toLowerCase())
 $('#results').innerHTML=taskList(agendaTasks().filter(t=>match(t.title+' '+t.detail)))+noteList(Object.entries(data.notes).filter(([,s])=>match(s)))||'<p>Ничего не найдено</p>'
}
function settings(){
 const row=(action,ic,title)=>btn(action,title,icons(ic,20)+title,'option')
 const themes=[['light','Sun','Светлая'],['dark','Moon','Тёмная'],['system','Monitor','Системная']]
 dialog('Настройки',`<b id="themeLabel">Тема</b>
 <div class="themes" role="group" aria-labelledby="themeLabel">
 ${themes.map(([id,ic,title])=>btn('theme:'+id,title,icons(ic,22)+title,'',`aria-pressed="${themeChoice===id}"`)).join('')}
 </div>
 ${row('bell','Bell','Уведомления')}${row('install','Smartphone','Как установить на iPhone')}${row('share','Share','Поделиться приложением')}
 <p>Записи хранятся на этом устройстве. Сохраняйте копию перед переносом на другой телефон или очисткой данных.</p>
 ${row('export','FileDown','Скачать резервную копию')}${row('import','FileUp','Восстановить из файла')}
 ${data.tasks.some(t=>t.demo)||data.demoMarks.length?row('clear','Trash2','Убрать примеры'):''}`)
}
async function shareApp(){
 const url='https://daniilandreev458-beep.github.io/ritm-app/'
 if(navigator.share){
 try{await navigator.share({title:'Ритм — ежедневник',text:'Ритм — календарь, задачи и заметки',url});return}
 catch(error){if(error.name==='AbortError')return}
 }
 try{
 await navigator.clipboard.writeText(url)
 toast('Ссылка на приложение скопирована')
 }catch{
 dialog('Поделиться приложением','<p>Отправьте друзьям эту ссылку. Ваши записи останутся на устройстве.</p><input readonly aria-label="Ссылка на приложение" id="share-url" value="'+url+'">')
 $('#share-url').select()
 }
}
function download(name,content,type){
 const file=new File([content],name,{type:type.split(';')[0]})
 if(ios&&navigator.canShare?.({files:[file]})){
 navigator.share({files:[file]}).catch(err=>{if(err.name!=='AbortError')saveFile(file,name)})
 }else saveFile(file,name)
}
function saveFile(file,name){
 const url=URL.createObjectURL(file)
 const a=document.createElement('a')
 a.href=url
 a.download=name
 document.body.append(a)
 a.click()
 a.remove()
 setTimeout(()=>URL.revokeObjectURL(url),60000)
}
function exportEvent(t){
 const clean=s=>s.replace(/([\\;,])/g,'\\$1').replace(/\r?\n|\r/g,'\\n')
 const stamp=d=>d.toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Ritm//Planner//RU','BEGIN:VEVENT','UID:'+t.id+'@ritm','DTSTAMP:'+stamp(new Date()),'SUMMARY:'+clean(t.title),'DESCRIPTION:'+clean(t.detail)]
 const localTime=d=>key(d).replaceAll('-','')+'T'+pad(d.getHours())+pad(d.getMinutes())+'00'
 if(repeats(t)){
 lines.push('RRULE:FREQ=WEEKLY;BYDAY='+t.repeat.map(i=>['MO','TU','WE','TH','FR','SA','SU'][i]).join(','))
 for(const d of t.skip)lines.push(t.time?'EXDATE:'+localTime(new Date(d+'T'+t.time)):'EXDATE;VALUE=DATE:'+d.replaceAll('-',''))
 }
 if(t.time){
 const start=new Date(t.date+'T'+t.time)
 const format=repeats(t)?localTime:stamp
 lines.push('DTSTART:'+format(start),'DTEND:'+format(new Date(+start+30*60000)))
 if(t.remind>=0)lines.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+clean(t.title),'TRIGGER:-PT'+t.remind+'M','END:VALARM')
 }else lines.push('DTSTART;VALUE=DATE:'+t.date.replaceAll('-',''))
 lines.push('END:VEVENT','END:VCALENDAR','')
 const fold=s=>Array.from(s).reduce((a,c,i)=>a+(i&&i%18===0?'\r\n ':'')+c,'')
 download('ritm.ics',lines.map(fold).join('\r\n'),'text/calendar;charset=utf-8')
 toast('Откройте файл .ics в календаре и подтвердите добавление')
}
function validDate(d){
 return typeof d==='string' && /^(19|20|21)\d\d-\d\d-\d\d$/.test(d) && key(parse(d))===d
}
function validateBackup(b){
 const color=n=>Number.isInteger(n)&&n>=0&&n<palette.length
 const str=(s,n)=>typeof s==='string'&&s.length<=n
 const dict=o=>o&&typeof o==='object'&&!Array.isArray(o)
 const dates=a=>Array.isArray(a)&&a.every(validDate)&&new Set(a).size===a.length
 const repeat=t=>t.repeat===undefined||(Array.isArray(t.repeat)&&t.repeat.every(i=>Number.isInteger(i)&&i>=0&&i<7)&&new Set(t.repeat).size===t.repeat.length&&(!t.repeat.length||dates(t.completed)&&dates(t.skip)))
 return Array.isArray(b.tasks)&&dict(b.notes)&&dict(b.marks)&&Array.isArray(b.demoMarks)&&b.demoMarks.every(validDate)
 &&b.tasks.every(repeat)
 &&(b.habits===undefined||Array.isArray(b.habits)&&new Set(b.habits.map(h=>h.id)).size===b.habits.length&&b.habits.every(h=>str(h.id,32)&&/^[a-f0-9]{32}$/.test(h.id)&&str(h.title,80)&&dates(h.dates)&&color(h.color)&&Number.isInteger(h.type)&&!!types[h.type]))
 &&new Set(b.tasks.map(t=>t.id)).size===b.tasks.length
 &&b.tasks.every(t=>str(t.id,32)&&/^[a-f0-9]{32}$/.test(t.id)&&validDate(t.date)&&str(t.title,150)&&str(t.detail,3000)&&str(t.time,5)&&(!t.time||/^([01]\d|2[0-3]):[0-5]\d$/.test(t.time))&&offsets.some(([v])=>v===t.remind)&&color(t.color)&&Number.isInteger(t.type)&&!!types[t.type]&&typeof t.done==='boolean')
 &&Object.entries(b.notes).every(([d,s])=>validDate(d)&&str(s,10000))
 &&Object.entries(b.marks).every(([d,v])=>validDate(d)&&color(v))
}
$('#restore').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 e.target.value=''
 try{
 const b=JSON.parse(await file.text())
 if(!validateBackup(b))throw Error()
 if(confirm('Заменить текущие записи данными из этой копии?')){
 data=b; modal.close(); commit(); toast('Записи восстановлены')
 }
 }catch{toast('Не удалось прочитать копию «Ритма»')}
}
document.addEventListener('input',e=>{
 const el=e.target
 if(el.id==='daily')saveNote(selected,el.value)
 if(el.id==='query')searchResults(el.value)
 if(el.closest('#habitForm'))el.setCustomValidity('')
 if(el.closest('#taskForm')){el.setCustomValidity('');$('[name=remind]').setCustomValidity('');reminderHint();showRepeatHint()}
})
document.addEventListener('change',e=>{
 if(e.target.matches('#noteForm [name=date]')){
 const note=$('[name=note]'),old=data.notes[e.target.defaultValue]||''
 const existing=data.notes[e.target.value]||''
 if(note.value===old||!note.value)note.value=existing
 else if(existing&&!confirm('Заменить текст заметки за выбранный день при сохранении?')){e.target.value=e.target.defaultValue;return}
 e.target.defaultValue=e.target.value
 }
})
document.addEventListener('submit',e=>{
 e.preventDefault()
 const values=Object.fromEntries(new FormData(e.target))
 if(e.target.id==='dateJumpForm'){
 if(!validDate(values.date))return
 selected=values.date
 modal.close()
 render()
 $('[data-act=pickDate]').focus({preventScroll:true})
 return
 }
 if(e.target.id==='serverForm'){connectServer(values.server);return}
 if(e.target.id==='habitForm'){saveHabit(values.title);return}
 if(e.target.id==='taskForm'){
 const title=values.title.trim(),remind=Number(values.remind)
 if(!title){$('[name=title]').setCustomValidity('Введите название задачи');e.target.reportValidity();return}
 const task={...form,...values,title,remind,demo:false,id:form.id||uid(),done:!!form.done}
 delete task.originalRef
 delete task.single
 if(!repeats(task)&&!task.done&&remind>=0&&alarmTime(task)<=Date.now()&&(!form.id||alarmTime(form)!==alarmTime(task))){
 $('[name=remind]').setCustomValidity('Время напоминания уже прошло. Выберите другое время.')
 e.target.reportValidity();return
 }
 if(repeats(findTask(form.originalRef)||{})&&!form.single&&!repeats(task)&&!confirm('Оставить одну задачу на выбранную дату? Остальные повторы и их отметки будут удалены.'))return
 storeTask(task,form.originalRef)
 form.id=task.id
 values.date=task.date
 if(view==='tasks'&&!task.done&&filter==='done')filter='all'
 }else saveNote(values.date,values.note)
 selected=values.date
 modal.close()
 commit()
 if(values.remind>=0&&!form.done&&!pushEnabled()){
 const id=form.id||data.tasks.at(-1).id
 const hint=hasScheduler()?'Чтобы получать напоминания, когда «Ритм» закрыт, включите уведомления на устройстве.':'«Ритм» напомнит о задаче, пока приложение открыто. Для оповещения на заблокированном iPhone добавьте событие в Календарь.'
 dialog('Напоминание сохранено',`<p>${hint}</p>${hasScheduler()?btn('bell','Настроить уведомления','Настроить уведомления «Ритма»','primary','id="subscribe"'):''}<div class="foot">${btn('ics:'+id,'В календарь iPhone',icons('CalendarPlus',20)+'В календарь iPhone',hasScheduler()?'link':'primary')}</div>${btn('close','Готово','Готово','option')}`)
 }
})
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]')
 if(!b)return
 const [action,arg]=b.dataset.act.split(':')
 const d=parse(selected)
 switch(action){
 case 'home': selected=today();view='calendar';render();window.scrollTo(0,0);break
 case 'habits':weekOffset=0;view='habits';render();window.scrollTo(0,0);break
 case 'pastWeek':case 'laterWeek':case 'thisWeek':weekOffset=action==='thisWeek'?0:Math.min(0,weekOffset+(action==='pastWeek'?-1:1));render();break
 case 'idea':habitEditor(null,+arg);break
 case 'editHabit':habitEditor(arg);break
 case 'tick':tickHabit(arg);break
 case 'deleteHabit':if(confirm('Удалить привычку со всеми отметками?')){data.habits=habits().filter(h=>h.id!==arg);modal.close();save();render()}break
 case 'weekday':changeRepeat(+arg);break
 case 'weekdays':changeRepeat();break
 case 'series':editor(arg);break
 case 'single':editor(arg,true);break
 case 'skip':if(confirm('Убрать задачу только на эту дату?')){skipDate(arg);modal.close();commit()}break
 case 'tasks':case 'notes':case 'calendar':view=action;render();window.scrollTo(0,0);break
 case 'date':case 'goto':case 'today':selected=arg||today();view='calendar';modal.close();render();if(action==='goto')window.scrollTo(0,0);break
 case 'prev':case 'next':changeMonth(d.getFullYear(),d.getMonth()+(action==='next'?1:-1));break
 case 'month':year=d.getFullYear();showMonth();break
 case 'pickDate':showDatePicker();break
 case 'backYear':case 'forwardYear':year=Math.min(2199,Math.max(1900,year+(action==='backYear'?-1:1)));showMonth();break
 case 'pick':modal.close();changeMonth(year,+arg);break
 case 'mark':
 data.demoMarks=data.demoMarks.filter(d=>d!==selected)
 if(arg==='none'||data.marks[selected]===+arg)delete data.marks[selected]
 else data.marks[selected]=+arg
 save();render();break
 case 'color':form.color=+arg;b.parentElement.outerHTML=swatches(+arg,'color');break
 case 'type':form.type=+arg;for(const c of b.parentElement.children)c.classList.toggle('active',c===b);break
 case 'check':{
 const done=toggleTask(arg)
 if(view==='tasks'&&!modal.open)filter='all'
 commit()
 if($('#query'))searchResults($('#query').value)
 if($('#alarms'))notifications()
 const circle=(modal.open?modal:main).querySelector('[data-act="check:'+arg+'"] span')
 if(done&&circle&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
 circle.animate([{transform:'scale(.85)'},{transform:'scale(1.16)'},{transform:'scale(1)'}],{duration:240})
 }
 break}
 case 'filter':filter=arg;render();break
 case 'add':if(view==='notes')openNote(today());else if(view==='habits')habitEditor();else editor();break
 case 'edit':if(arg.includes('@'))editOccurrence(arg);else editor(arg);break
 case 'note':openNote(arg);break
 case 'erase':if(confirm('Удалить заметку за этот день?')){saveNote($('[name=date]').value,'');modal.close();render()}break
 case 'delete':{
 const t=findTask(arg),one=form?.single&&$('#taskForm')
 if(confirm(one?'Удалить только этот повтор?':repeats(t)?'Удалить всю серию и её отметки?':'Удалить задачу?')){
 if(one)skipDate(arg)
 else data.tasks=data.tasks.filter(item=>item!==t)
 modal.close();commit()
 }
 break}
 case 'clear':
 data.tasks=data.tasks.filter(t=>!t.demo)
 data.demoMarks.forEach(d=>delete data.marks[d]);data.demoMarks=[]
 modal.close();commit();toast('Примеры убраны');break
 case 'close':modal.close();break
 case 'search':search();break
 case 'share':shareApp();break
 case 'settings':settings();break
 case 'theme':
 applyTheme(arg)
 try{localStorage.setItem(themeKey,themeChoice)}catch{toast('Тема изменена только до перезагрузки')}
 break
 case 'export':download('ritm-'+today()+'.json',JSON.stringify(data),'application/json');break
 case 'import':$('#restore').click();break
 case 'ics':exportEvent(findTask(arg));break
 case 'install':dialog('Ритм на iPhone','<p>Откройте HTTPS-адрес приложения в Safari. Нажмите «Поделиться» → «На экран Домой» → «Добавить». Если есть переключатель «Открывать как веб-приложение», включите его.</p><p>Запустите «Ритм» с нового значка. Нажмите колокольчик для настройки напоминаний.</p>');break
 case 'bell':notifications();break
 case 'server':setupServer();break
 case 'enable':enablePush();break
 case 'disable':disablePush();break
 case 'testpush':testPush();break
 }
})
modal.addEventListener('click',e=>{if(e.target===modal)modal.close()})
let touch
main.addEventListener('touchstart',e=>{touch=e.target.closest('.grid,.scene')&&e.touches.length===1?e.touches[0]:null},{passive:true})
main.addEventListener('touchend',e=>{
 if(!touch)return
 const x=e.changedTouches[0].clientX-touch.clientX,y=e.changedTouches[0].clientY-touch.clientY
 if(Math.abs(x)>65&&Math.abs(x)>Math.abs(y)*1.8)$('[data-act='+(x>0?'prev':'next')+']').click()
 touch=null
},{passive:true})
save()
render()

