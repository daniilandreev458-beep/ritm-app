'use strict'
const weekdays=['Пн','Вт','Ср','Чт','Пт','Сб','Вс']
const weekday=date=>(parse(date).getDay()+6)%7
function shiftDate(date,amount){
 const d=parse(date)
 d.setDate(d.getDate()+amount)
 return key(d)
}
const repeats=t=>!!t.repeat?.length
const taskRef=t=>t.id+(repeats(t)?'@'+t.date:'')
const alarmId=t=>repeats(t)?t.id.slice(0,24)+t.date.replaceAll('-',''):t.id
function isScheduled(t,d){
 return repeats(t)?d>=t.date&&t.repeat.includes(weekday(d))&&!t.skip.includes(d):d===t.date
}
function occurrence(t,d){
 return {...t,date:d,done:t.completed.includes(d)}
}
function between(t,start,end){
 if(!repeats(t))return t.date>=start&&t.date<=end?[t]:[]
 const result=[]
 for(let date=t.date>start?t.date:start;date<=end&&date<='2199-12-31';date=shiftDate(date,1)){
  if(isScheduled(t,date))result.push(occurrence(t,date))
 }
 return result
}
function tasksBetween(start,end){
 return data.tasks.flatMap(t=>between(t,start,end))
}
function agendaTasks(){
 const now=today()
 return data.tasks.flatMap(t=>{
  if(!repeats(t))return [t]
  const start=t.date>now?t.date:now
  const recent=shiftDate(now,-7)
  const past=t.completed.filter(d=>d<recent&&isScheduled(t,d)).map(d=>occurrence(t,d))
  past.push(...between(t,recent,shiftDate(now,-1)))
  const upcoming=between(t,start,shiftDate(start,27))
  const later=t.completed.filter(d=>d>shiftDate(start,27)&&isScheduled(t,d)).map(d=>occurrence(t,d))
  return [...past,...upcoming,...later]
 })
}
function firstDate(date,days){
 for(let i=0;i<7;i++){
  const d=shiftDate(date,i)
  if(days.includes(weekday(d)))return d
 }
 return date
}
function toggleTask(ref){
 const t=findTask(ref),date=ref.split('@')[1]
 if(!repeats(t)){t.done=!t.done;return t.done}
 const done=!t.completed.includes(date)
 t.completed=done?[...t.completed,date]:t.completed.filter(d=>d!==date)
 return done
}
function repeatControls(){
 const days=form.repeat
 return `<div class="repeat"><div class="formline"><b>Повторять по дням</b>
 ${btn('weekdays',days.length?'Убрать повтор':'Каждый день',days.length?'Сбросить':'Каждый день','link')}</div>
 <div class="weekday-picker" role="group" aria-label="Дни повтора">${weekdays.map((s,i)=>btn('weekday:'+i,s,s,days.includes(i)?'active':'',`aria-pressed="${days.includes(i)}"`)).join('')}</div>
 <div id="repeatHint" class="hint" aria-live="polite"></div></div>`
}
function showRepeatHint(){
 const el=$('#repeatHint')
 if(!el)return
 const date=$('#taskForm [name=date]').value
 el.textContent=!form.repeat.length||!validDate(date)?'':'Каждую неделю с '+fullDate(firstDate(date,form.repeat))
}
function changeRepeat(day){
 if(day===undefined)form.repeat=form.repeat.length?[]:[0,1,2,3,4,5,6]
 else if(form.repeat.includes(day))form.repeat=form.repeat.filter(d=>d!==day)
 else form.repeat=[...form.repeat,day].sort()
 $('.repeat').outerHTML=repeatControls()
 showRepeatHint()
}
function editOccurrence(ref){
 const date=ref.split('@')[1]
 dialog('Повторяющаяся задача',`<p>${escapeHTML(findTask(ref).title)} · ${fullDate(date)}</p>
 ${btn('single:'+ref,'Изменить только эту дату',icons('PenLine')+'Изменить только эту дату','option')}
 ${btn('series:'+ref,'Изменить всю серию',icons('CalendarDays')+'Изменить всю серию','option')}
 ${btn('skip:'+ref,'Пропустить эту дату',icons('Ban')+'Пропустить эту дату','option')}
 ${btn('delete:'+ref,'Удалить всю серию',icons('Trash2')+'Удалить всю серию','option danger')}`)
}
function skipDate(ref){
 const t=findTask(ref),d=ref.split('@')[1]
 t.skip.push(d)
 t.completed=t.completed.filter(day=>day!==d)
}
function storeTask(task,originalRef){
 const original=findTask(originalRef)
 if(repeats(task)){
  task.date=firstDate(task.date,task.repeat)
  task.completed=task.completed||[]
  task.skip=task.skip||[]
  if(task.done&&!task.completed.includes(task.date))task.completed.push(task.date)
  task.done=false
 }else{
  delete task.completed
  delete task.skip
 }
 if(form.single){
  skipDate(originalRef)
  task.id=uid()
  data.tasks.push(task)
 }else if(original){
  data.tasks[data.tasks.indexOf(original)]=task
 }else data.tasks.push(task)
}

// A streak survives the unfinished current day, but not a missed yesterday.
function streak(dates,now=today()){
 const days=[...new Set(dates)].filter(d=>d<=now).sort()
 let run=0,best=0,previous
 for(const d of days){
  run=previous&&shiftDate(previous,1)===d?run+1:1
  best=Math.max(best,run)
  previous=d
 }
 return {current:previous>=shiftDate(now,-1)?run:0,best}
}
function dayWord(n){
 if(n%100>=11&&n%100<=14)return 'дней'
 return n%10===1?'день':n%10>=2&&n%10<=4?'дня':'дней'
}
function flame(active,size=24){
 return `<svg class="fire ${active?'lit':''}" width="${size}" height="${size}" viewBox="0 0 64 68" aria-hidden="true">
 <path fill="${active?'#ff602c':'currentColor'}" d="M29 2C34 20 9 23 9 43A23 23 0 0 0 55 43Q56 28 46 20Q47 27 42 30C44 16 37 8 29 2Z"/>
 <path fill="${active?'#ffab20':'#ffffff65'}" d="M27 21C29 32 15 36 16 48C17 58 24 65 32 65C45 65 54 51 46 35Q43 42 38 42Q37 29 27 21"/>
 <path fill="${active?'#fff5b0':'#ffffff94'}" d="M33 40C32 48 23 49 24 57A9 9 0 0 0 42 55C41 49 37 46 33 40"/>
 ${active?'<path fill="#ffb436" d="M14 9L16 14L21 16L16 18L14 23L12 18L7 16L12 14Z M53 4L54 8L58 9L54 10L53 14L52 10L48 9L52 8Z"/>':''}</svg>`
}
const habitIdeas=[['Читать 15 минут',5,5],['Утренняя зарядка',4,4],['Прогулка',10,2],['Время для себя',1,1]]
let weekOffset=0
const habits=()=>data.habits||[]
const getHabit=id=>habits().find(h=>h.id===id)
function habitEditor(id,idea){
 const [title,type,color]=habitIdeas[idea]||['',10,4]
 form={...(getHabit(id)||{title,type,color,dates:[]})}
 dialog(id?'Изменить привычку':'Новая привычка',`<form id="habitForm">
 <label>Что хотите делать каждый день?<input name="title" placeholder="Например, читать 15 минут" maxlength="80" required value="${escapeHTML(form.title)}"></label>
 <div class="formline">Цвет${swatches(form.color,'color')}</div>
 ${categoryChoices(form.type)}
 <p>Одна отметка в день продлевает серию. Если пропустить день, серия начнётся заново, а рекорд сохранится.</p>
 <div class="foot">${id?iconBtn('deleteHabit:'+id,'Удалить привычку','Trash2'):''}<button class="primary" type="submit">${id?'Сохранить':'Добавить привычку'}</button></div></form>`)
 if(!form.title)$('[name=title]').focus()
}
function saveHabit(title){
 if(!title.trim()){$('[name=title]').setCustomValidity('Введите название привычки');$('#habitForm').reportValidity();return}
 form.title=title.trim()
 if(form.id)Object.assign(getHabit(form.id),form)
 else{
  data.habits??=[]
  data.habits.push({...form,id:uid()})
  weekOffset=0
 }
 modal.close()
 save()
 render()
}
function tickHabit(ref){
 const [id,d]=ref.split('@'),h=getHabit(id)
 if(!h||d>today())return
 const add=!h.dates.includes(d)
 h.dates=add?[...h.dates,d]:h.dates.filter(day=>day!==d)
 save()
 render()
 if(add&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  for(const fire of document.querySelectorAll('.streak-hero .fire,[data-habit="'+id+'"] .fire')){
   fire.animate([{transform:'scale(.7) rotate(-12deg)'},{transform:'scale(1.24) rotate(7deg)'},{transform:'scale(1)'}],{duration:420})
  }
 }
}
function habitRow(h,days){
 const {current,best}=streak(h.dates)
 const now=today()
 const cells=days.map((d,i)=>{
  const done=h.dates.includes(d)
  const label=h.title+', '+fullDate(d)
  return btn('tick:'+h.id+'@'+d,label,`<small>${weekdays[i]}</small><span>${done?icons('Check',18):parse(d).getDate()}</span>`,
   'habit-day'+(d===now?' current':'')+(done?' filled':''),`aria-pressed="${done}" ${d>now?'disabled':''}`)
 }).join('')
 return `<article data-habit="${h.id}" class="panel habit c${h.color}">
 <div class="heading">${btn('editHabit:'+h.id,'Изменить '+h.title,`<span class="typeicon">${icons(types[h.type][0])}</span><span class="habit-title"><b>${escapeHTML(h.title)}</b><small>Рекорд · ${best} ${dayWord(best)}</small></span>`,'habit-edit')}
 <span class="streak" aria-label="Серия ${current} ${dayWord(current)}">${flame(current,29)}${current}</span></div>
 <div class="habit-days">${cells}</div></article>`
}
function habitPage(){
 const now=today(),start=shiftDate(now,weekOffset*7-weekday(now))
 const days=weekdays.map((_,i)=>shiftDate(start,i))
 const {current,best}=streak(habits().flatMap(h=>h.dates))
 const count=habits().filter(h=>h.dates.includes(now)).length
 return `<section class="habit-page">
 <div class="heading"><h1>Привычки</h1>${btn('add','Добавить привычку',icons('Plus',20)+'Привычка','primary')}</div>
 <div class="streak-hero">${flame(current,88)}<div><h2>${current?current+' '+dayWord(current)+' подряд':'Зажгите огонёк'}</h2>
 <p>${count?'Сегодня '+count+' из '+habits().length+' · Рекорд '+best+'&nbsp;'+dayWord(best):'Отмечайте хотя бы одну привычку каждый день, чтобы поддерживать серию.'}</p></div></div>
 ${habits().length?`<div class="week-nav">${iconBtn('pastWeek','Предыдущая неделя','ChevronLeft')}
 ${btn('thisWeek','Текущая неделя',fullDate(start)+' — '+fullDate(days[6]),'week-label')}
 ${btn('laterWeek','Следующая неделя',icons('ChevronRight'),'icon',weekOffset>=0?'disabled':'')}</div>
 ${habits().map(h=>habitRow(h,days)).join('')}`:
 `<div class="panel ideas"><h2>С чего начнём?</h2>${habitIdeas.map(([title,type,c],i)=>btn('idea:'+i,title,`<span class="typeicon">${icons(types[type][0])}</span>${title}${icons('Plus',19)}`,'idea c'+c)).join('')}</div>`}
 </section>`
}
function dailyHabits(){
 if(!habits().length)return ''
 return `<div class="panel daily-habits">${btn('habits','Все привычки',icons('Leaf',19)+'Привычки'+icons('ChevronRight',18),'link')}
 ${habits().map(h=>{
 const done=h.dates.includes(selected),{current}=streak(h.dates)
 return btn('tick:'+h.id+'@'+selected,h.title,`<span class="habit-dot">${done?icons('Check',15):''}</span><b>${escapeHTML(h.title)}</b><span class="streak">${flame(current)}${current}</span>`,'habit-line',`data-habit="${h.id}" aria-pressed="${done}" ${selected>today()?'disabled':''}`)
 }).join('')}</div>`
}
