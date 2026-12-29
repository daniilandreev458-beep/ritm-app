'use strict'
// Apply the saved choice before the first paint, including an offline launch.
const themeKey='ritm.theme'
const systemDark=matchMedia('(prefers-color-scheme: dark)')
let themeChoice='system'
function applyTheme(choice){
 themeChoice=['light','dark'].includes(choice)?choice:'system'
 const dark=themeChoice==='dark'||(themeChoice==='system'&&systemDark.matches)
 document.documentElement.dataset.theme=dark?'dark':'light'
 document.querySelector('meta[name="theme-color"]').content=dark?'#0c1916':'#f1f8f4'
 for(const button of document.querySelectorAll('.themes button')){
  button.setAttribute('aria-pressed',String(button.dataset.act==='theme:'+themeChoice))
 }
}
try{themeChoice=localStorage.getItem(themeKey)}catch{}
applyTheme(themeChoice)
systemDark.addEventListener('change',()=>applyTheme(themeChoice))
window.addEventListener('storage',e=>{
 if(e.key===themeKey||e.key===null)applyTheme(e.newValue)
})
