const menu=document.querySelector('.menu'), nav=document.querySelector('nav')
function expand(on){
 nav.classList.toggle('open',on)
 menu.setAttribute('aria-expanded',on)
 menu.textContent=on?'×':'☰'
}
menu.onclick=()=>expand(!nav.classList.contains('open'))
nav.onclick=()=>expand(false)
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){expand(false);menu.focus()}})
const toc=document.querySelector('.toc')
if(toc){
 const narrow=matchMedia('(max-width:800px)')
 function resize(){toc.open=!narrow.matches}
 narrow.addEventListener('change',resize)
 resize()
 const links=Array.from(toc.querySelectorAll('a'))
 const targets=links.map(a=>document.getElementById(a.hash.slice(1)))
 links.forEach(a=>a.addEventListener('click',()=>{if(narrow.matches)toc.open=false}))
 function highlight(){
  let index=0
  targets.forEach((el,i)=>{if(el.getBoundingClientRect().top<=80)index=i})
  if(location.hash&&scrollY+innerHeight>=document.documentElement.scrollHeight-2){
   let last=links.findIndex(a=>a.hash===location.hash)
   if(last>=0&&targets[last].getBoundingClientRect().top>=0)index=last
  }
  links.forEach((a,i)=>{a.classList.toggle('active',i===index);if(i===index)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')})
 }
 addEventListener('scroll',highlight,{passive:true});addEventListener('hashchange',highlight);highlight()
}
