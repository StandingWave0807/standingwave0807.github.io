(() => {
  'use strict'
  const get = id => document.getElementById('pf-' + id)
  const reduce = matchMedia('(prefers-reduced-motion:reduce)')
  let order = 3
  const wave=get('wave-btn'), ink=get('ink'), main=get('signal'), nodes=get('nodes')
  const ns='http://www.w3.org/2000/svg'
  const curve=a=>{
    let d=''
    for(let i=0;i<=280;i++) d+=(i?'L':'M')+(6+298*i/280).toFixed(2)+' '+(54-44*a*Math.sin(Math.PI*order*i/280)).toFixed(2)
    return d
  }
  let raf=0
  const draw=()=>{
    cancelAnimationFrame(raf)
    ink.replaceChildren();nodes.replaceChildren()
    for(let i=-10;i<=10;i++){
      const path=document.createElementNS(ns,'path')
      path.setAttribute('d',curve(Math.sin(Math.PI*i/21)))
      path.setAttribute('stroke','currentColor')
      path.setAttribute('stroke-width','.85')
      path.setAttribute('opacity',String(.14+.032*Math.abs(i)))
      ink.append(path)
    }
    for(let i=0;i<=order;i++){
      const dot=document.createElementNS(ns,'circle')
      dot.setAttribute('cx',String(6+i*298/order));dot.setAttribute('cy','54');dot.setAttribute('r','2.7')
      nodes.append(dot)
    }
    main.setAttribute('d',curve(1))
    get('formula').textContent='y = 2A sin('+order+'πx/L) cos(ωt)'
    wave.setAttribute('aria-label','驻波振型 n = '+order+'，点按切换')
  }
  const ring=()=>{
    cancelAnimationFrame(raf)
    if(reduce.matches)return
    const start=performance.now()
    const step=t=>{
      const phase=Math.min(1,(t-start)/1900)
      main.setAttribute('d',curve(Math.cos(phase*Math.PI*2)))
      if(phase<1)raf=requestAnimationFrame(step)
    }
    raf=requestAnimationFrame(step)
  }
  wave.onclick=()=>{order=order===5?2:order+1;draw();ring()}
  wave.onpointerenter=e=>{if(e.pointerType==='mouse')ring()}
  draw()

  // 只在站长浏览器或用过随身页的设备上提供返回入口。
  document.addEventListener('DOMContentLoaded', () => {
    let seen = false
    try {
      if (new URLSearchParams(location.search).get('edit') === '0') localStorage.removeItem('phenol-app-visited')
      seen = localStorage.getItem('phenol-app-visited') === '1'
    } catch (_) {}
    document.getElementById('pocket-link').hidden = !(seen || document.querySelector('.ed-entry'))
  })

  for (const trigger of document.querySelectorAll('button[aria-controls]')) {
    const panel = document.getElementById(trigger.getAttribute('aria-controls'))
    trigger.addEventListener('click', () => {
      panel.hidden = !panel.hidden
      trigger.setAttribute('aria-expanded', String(!panel.hidden))
      if (!panel.hidden && panel.getBoundingClientRect().bottom > innerHeight) {
        panel.scrollIntoView({block: 'nearest', behavior: reduce.matches ? 'instant' : 'smooth'})
      }
    })
  }
  function highlight() {
    const minutes = +document.getElementById('tm-min').value
    const seconds = +document.getElementById('tm-sec').value
    document.querySelectorAll('[data-min]').forEach(button => {
      button.setAttribute('aria-pressed', String(+button.dataset.min === minutes && !seconds))
    })
  }
  const options = document.getElementById('training-options')
  options.addEventListener('change', highlight)
  options.addEventListener('click', highlight)
  highlight()
})()
