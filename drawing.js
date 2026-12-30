/* Sampled joint positions for the upper-left walker of B28. */
(function(){
  const canvas=document.querySelector('#gait'), ctx=canvas.getContext('2d')
  const still=matchMedia('(prefers-reduced-motion: reduce)')
  let seed=7550, w=0,h=0, active=false, raf=0, last=-100
  function rand(){ seed=seed*16807%2147483647;return seed/2147483647 }
  const field=Array.from({length:3400},()=>[rand(),rand(),rand(),rand(),rand()])
  function pt(x,y,r,alpha){
    ctx.globalAlpha=Math.max(0,Math.min(1,alpha))
    ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill()
  }
  function draw(time){
    if(!w||!h)return
    ctx.clearRect(0,0,w,h)
    ctx.fillStyle='#204fdf'
    const k=h/240, n=Math.floor(Math.max(2,Math.min(w/111,6))), usable=w-(w>460?119:96)
    const T=Math.floor(time*.050)
    for(let i=0;i<Math.min(field.length,w*h/38);i++){
      const [a,b,c,d,f]=field[i], x=w*a, y=h*b
      const amt=Math.max(0,Math.min(.68,1.12-1.36*a))*(Math.min(1,a*21,15*(1-a),b*12,(1-b)*12))
      pt(x+1.2*Math.sin(.003*time+f*20),y+1.2*Math.cos(.002*time+f*20),(.5+d*1.35)*Math.min(1,h/123),amt*(.38+c*.57+.17*Math.cos(f*13+.005*time)))
    }
    for(let i=0;i<n;i++){
      const p=(i+1)/n, x=(.6+.963*i)*usable/n, tone=.2+.80*p, frame=T+(n-i-1)*15+5
      const rad=Math.max(2.45,5.9*k)
      for(let j=4;j>=0;j--){
        const joints=GAIT[28+(frame+74-j*2)%74]
        for(let t=0;t<joints.length;t++){
          const [px,py]=joints[t]
          pt(x+(px-162)*k-j*1.8*k,(py+4)*k,rad*(j?.7:1)*(t?1:1.2),tone*(j?.13*(1-j/6):1))
        }
      }
    }
    ctx.globalAlpha=1
  }
  function tick(t){raf=0;if(still.matches||!active||document.hidden)return;if(t-last>16){draw(t);last=t}raf=requestAnimationFrame(tick)}
  function sync(){cancelAnimationFrame(raf);if(still.matches)draw(0);else if(active&&!document.hidden)raf=requestAnimationFrame(tick)}
  new ResizeObserver(()=>{
    w=canvas.clientWidth;h=canvas.clientHeight
    const scale=Math.min(devicePixelRatio||1,2)
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
    ctx.setTransform(scale,0,0,scale,0,0);draw(0)
  }).observe(canvas)
  new IntersectionObserver(([e])=>{active=e.isIntersecting;sync()}).observe(canvas)
  document.addEventListener('visibilitychange',sync);still.addEventListener('change',sync)
})()

const cueList=[
  ['track','Tracking & occlusion','追踪与遮挡','#245be0','#1145bf'],
  ['pose','Rotation & pose','旋转与姿态','#087d76','#00615c'],
  ['structure','Shape from motion','运动恢复形状','#7151ce','#5a3bc2'],
  ['timing','Timing & synchrony','时序与同步','#d95929','#b13d15'],
  ['reading','Reading in motion','运动中识字','#236eaf','#055394'],
  ['relative','Relative motion','相对运动','#00845b','#006647'],
  ['direction','Direction & displacement','方向与位移','#7841ba','#5a2883'],
  ['grouping','Motion grouping','运动分组','#26779a','#105e7e'],
  ['action','Body motion','身体动作','#cf4561','#a62242'],
  ['pace','Speed & repetition','速度与重复','#ad731a','#85520a']
]
