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
function picture(key){
 const range=(n,cb)=>Array.from({length:n},(_,i)=>cb(i)).join('')
 const dot=(x,y,r=3,a=1)=>'<circle fill="white" opacity="'+a+'" cx="'+x+'" cy="'+y+'" r="'+r+'"/>'
 const line=(d,a=1,w=2,dash=0)=>'<path fill="none" stroke="white" stroke-width="'+w+'" opacity="'+a+'" stroke-linecap="round" stroke-linejoin="round" d="'+d+'"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>'
 const rect=(x,y,w,h,a=1,r=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="white" opacity="'+a+'"/>'
 const poly=(p,a)=>'<polygon points="'+p+'" fill="white" opacity="'+a+'"/>'
 const curve=(n,x,y,s,step,fx)=>range(n,i=>{let p=i/(n-1);return dot(x+p*step, y+fx(p),s, .24+.74*p)})
 const ring=(x,y,r,a=1,t=1.8)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="none" stroke="white" stroke-width="'+t+'" opacity="'+a+'"/>'
 const box=(x,y,s,a=1)=>line('M'+(x-s)+' '+(y-s)+'h'+(s*2)+'v'+(s*2)+'h-'+(s*2)+'Z',a,1.6)
 const symbols={
 track:()=>range(3,i=>rect(117+i*14,0,10,154,.21,2))+
  curve(27,5,101,3.6,250,p=>22*Math.sin(p*6))+
  line('M0 66 Q75 43 129 77T272 103',.48,2,'4 6')+
  [0,.29,.72,.92].map(p=>box(5+p*250,101+22*Math.sin(p*6),12,.30+p*.77)).join('')+
  dot(5+.72*250,101+22*Math.sin(.72*6),7)+box(185,81,17,.98)+dot(235,29,5,.72)+dot(213,34,4,.49)+dot(193,38,3,.3),
 pose:()=>[0,1,2,3].map(i=>{
   const x=20+i*73,y=89,b=i*.36+.18
   const p=(a,z)=>[x+30*Math.cos(a+b),y+12*Math.sin(a+b)+z]
   const f=h=>[0,1,2,3].map(j=>p(j*Math.PI/2,h))
   const u=f(-20),v=f(20)
   return '<g opacity="'+(.28+i*.23)+'">'+poly(u.join(' '),.38)+poly([u[0],u[1],v[1],v[0]].join(' '),.19)+
    line('M'+u.join('L')+'ZM'+v.join('L')+'Z',1,1.8)+range(4,j=>line('M'+u[j]+'L'+v[j],1,j?1.6:2.8))+dot(...u[0],4.5)+'</g>'
 }).join('')+line('M160 30 Q217 11 270 33',.5,2,4)+dot(190,23,3)+dot(247,26,3),
 structure:()=>range(4,i=>{
   const x=24+i*77,r=37,cy=i==3?60:91
   return range(7,j=>{
    const y=(j-3)*r*.3,rz=Math.sqrt(r*r-y*y)
    return range(14,m=>{let a=m*Math.PI/7+i*.58;return dot(x+Math.cos(a)*rz,cy+y+Math.sin(a)*rz*.25,1.3+(i%2)*.5+.7*Math.sin(a),.5+.44*Math.sin(a))})
   })+ring(x,cy,r,.2)
 })+line('M61 133 188 135M134 40 205 13',.53,1.3),
 timing:()=>[0,1].map(i=>line('M-5 '+(85+i*10)+' '+range(50,j=>'L'+(j*6)+' '+(81+Math.sin(j*.31+i*1.8)*28+i*12)),i?.5:1,3)+
  range(5,j=>dot(6+j*60,81+Math.sin((1+10*j)*.31+1.8*i)*28+i*12,5,i?.5:1))).join('')+
  [67,187,247].map(x=>line('M'+x+' 17v120',.6,1.5,'3 5')).join('')+
  range(5,j=>rect(196+13*j,25,6,8+3*(j%3),.7,3)),
 reading:()=>{
  const digits=[[31,16,16,30,17,17,14],[31,1,2,4,8,8,8],[31,16,16,30,17,17,14],[31,1,2,4,8,8,8]]
  return digits.map((d,i)=>range(7,y=>range(5,x=>rect(4+i*74+x*12,53+y*11,9,8,d[y]&(16>>x)?.27+.23*i:.11,1.8)))).join('')+
    rect(160,0,31,147,.15)+line('M160 0V147M191 0V147',.8,1.4)
 },
 relative:()=>range(2,layer=>range(layer?4:6,i=>{
   const x=i*(layer?75:52)+12,y=layer?107:63
   return line('M'+(x-26)+' '+y+'h'+(layer?54:22),.48,2)+dot(x+(layer?28:-4),y,layer?7:4.5,layer?1:.65)
 }))+line('M0 82H277',.5,1.7,5)+line('M135 40V138',.5,1.4,4)+
   range(4,j=>poly([[3+j*79,80],[42+j*79,42-j*4],[80+j*79,80]].join(' '),.15)),
 direction:()=>['M-5 125H64Q86 125 86 103V72Q86 56 106 56H245','M0 98H45Q58 98 58 111V133Q58 143 75 143H155Q170 143 170 118V97Q170 81 190 81H280','M0 65H15Q32 65 32 85V98Q32 111 50 111H265'].map((d,i)=>line(d,i?.55:1,3,i?6:0)).join('')+
    ring(86,99,8)+dot(128,56,6)+dot(215,56,6)+ring(215,56,12,.53)+dot(197,111,5,.66)+dot(239,81,5,.65),
 grouping:()=>range(3,i=>range(14,j=>{
   const a=j*2.39996,r=8*Math.sqrt(j),x=44+92*i+r*Math.cos(a),y=80+i%2*20+r*Math.sin(a)
   return line('M'+x+' '+y+'l'+(-14+i*3)+' '+(i===1?-12:8),.46,1.8)+dot(x,y,3+i*.5,.7+j/48)
 }))+range(3,i=>ring(44+92*i,80+i%2*20,39,.45,1.2)),
 action:()=>[32,48,62,78,97].map((n,i)=>GAIT[n].map(([x,y],j)=>dot(27+i*56+(x-162)*.45,39+(y-10)*.48,j?2.8:4.5,.43+i*.143)).join('')).join('')+
  line('M0 138H274',.45,2,6)+range(5,i=>dot(178+i*17,30-i*3,3+i*.38,.28+i*.15)),
 pace:()=>range(3,i=>range(8,j=>{
   let x=4+243*(j/7)**(1+i*.75),y=58+i*31
   return line('M'+x+' '+y+'h'+(-4-j*i*1.3),.52,3)+dot(x,y,4+i*.8,.36+j*.09)
 }))+range(3,i=>line('M0 '+(70+i*31)+'H260',.3,1.4,'2 4'))+range(8,j=>rect(144+j*15,20,3,7+j*.85,.5,1.5))
 }
 return '<svg aria-hidden="true" viewBox="0 0 266 150" preserveAspectRatio="none">'+symbols[key]()+'</svg>'
}
