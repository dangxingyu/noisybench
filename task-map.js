/* One primary skill per group. All takes inherit the group's label. The
   release questions and scoring categories are left intact. */
const motionTaxonomy=[
 ['timing','Timing & synchrony','时序与同步','Which event comes first, and when?','哪件事先发生？发生在什么时候？','#2778ee','#184eaf',[
   ['Event order & timing gaps','先后与时间差','M09 M10 M11 M12 Q161 Q193'],
   ['Synchrony & phase','同步与相位','MX09B MX11B'],
   ['Onset, reversal & duration','启停、反向与持续时间','Q061 Q066 Q078 Q126 Q173'],
   ['First crossing or occlusion','过线与遮挡时刻','Q062 Q072 Q087 Q122 Q152 Q162 Q167 Q182 Q192 Q197'],
   ['Peak or angle reached','顶点与转角时刻','Q172 Q177 Q187']
 ]],
 ['direction','Direction & displacement','方向与位移','Which direction does it move, and how far?','往哪边移动？移了多远？','#1765dc','#12459c',[
   ['2D translation','平面平移','Q013 Q014'],
   ['Direction over time','分段方向','M01 M02 M03 M04 Q096 Q101 Q196 Q198'],
   ['Net displacement','净位移','Q053 Q071 Q098 Q103 Q113 Q116 Q123 Q128 Q133 Q141']
 ]],
 ['pace','Motion counts','运动计数','How many cycles, reversals or bursts?','做了几个完整周期？折返或启动了几次？','#285aca','#143e9f',[
   ['Reversals','折返次数','Q027 Q028'],
   ['Complete cycles','完整周期','M05 M06 M07 M08'],
   ['Bursts','分段计数','Q171']
 ]],
 ['track','Tracking & occlusion','追踪与遮挡','Which target is the same one, and where is it now?','还能认出原来的目标吗？它现在在哪里？','#168a4c','#08613a',[
   ['Identity & timing at crossings','交错时的身份与时序','B23 B24 B25 B26'],
   ['Reappearance','遮挡后重现','Q043 Q044 M17 M18 M19 M20'],
   ['2D points & visibility','二维点与可见性',q=>q.format==='point_track'],
   ['Bounding boxes & visibility','目标框与可见性',q=>q.format==='boxes'],
   ['3D surface trajectories','三维表面点轨迹',q=>q.format==='path3d']
 ]],
 ['grouping','Motion grouping','运动分组','Which points or parts move together?','哪些点或部件在一起运动？','#18a36f','#09613f',[
   ['Coherent direction','一致运动方向','B07 B08 B09 B10'],
   ['Matching motion','同向同速配对','B11 B12 B13 B14'],
   ['Rigidity & slip','刚性与滑移','Q031 Q032'],
   ['Matching a leader','跟随领头目标','M13 M14 M15 M16']
 ]],
 ['action','Body motion','人体动作','What action or gait do the moving joints reveal?','从关节的运动能看出什么动作或步态？','#008982','#00615f',[
   ['Recognizing an action','动作识别','B19 B20 B21 B22 Q183'],
   ['Natural or reversed gait','正放与倒放步态','B27 B28 B29 B30'],
   ['Footwork','步法与顺序','M21 M22 M23 M24']
 ]],
 ['relative','Reference frames','相对运动','How does the motion change in a different frame of reference?','换个参照系，运动有什么不同？','#097d86','#085464',[
   ['Center vs. rim','轮心与轮缘','B15 B16 B17 B18'],
   ['Object vs. camera','物体运动与相机运动','Q029 Q030 M25 M26 M27 M28']
 ]],
 ['spatial','Spatial relations','空间关系','How do apparent size, depth order and contact change?','大小、前后关系和接触状态怎样变化？','#147797','#084e68',[
   ['Projected size & extent','投影尺寸与面积','Q051 Q068 Q076 Q083 Q108 Q118'],
   ['Position & separation','位置与间距','Q153 Q158 Q186'],
   ['Depth order','前后遮挡','MX04A MX06A'],
   ['Contact & passage','接触与穿过','Q111 Q168 Q178']
 ]],
 ['pose','Object rotation & pose','物体旋转与位姿','How does the object turn or change pose?','物体朝哪边转？位姿如何变化？','#e57708','#934204',[
   ['Axis & heading','旋转轴与物体朝向','Q007 Q008 Q058 MX01B MX10B'],
   ['Spin direction','旋转方向','Q011 Q012 Q015 Q016 Q056 Q136'],
   ['Rotation amount','转角与翻转','M29 M30 M31 M32 Q086 Q138 Q188'],
   ['Planar motion · SE(2)','平面位姿 · SE(2)','Q017 Q018'],
   ['3D pose & motion · SE(3)','三维位姿 · SE(3)','Q019 Q020 Q021 Q022']
 ]],
 ['camera','Camera paths','相机轨迹','Which overhead path matches the moving viewpoint?','哪条俯视轨迹符合镜头的移动？','#c45b14','#8c3609',[
   ['Overhead path matching','俯视路径匹配',q=>q.kind==='camera']
 ]],
 ['structure','Shape from motion','从运动恢复形状','What shape or structure can explain these moving views?','哪些形状和结构能产生这样的运动？','#883be3','#5b1fa9',[
   ['Structure from edge traces','沿棱轨迹恢复形状',q=>q.scene==='B31'],
   ['Holes, thickness & handedness','孔洞、厚度与镜像','Q001 Q002 Q003 Q004 Q005 Q006'],
   ['Solids & moving parts','立体与部件计数','Q009 Q010 M33 M34 M35 M36']
 ]],
 ['reading','Reading in motion','运动中读标记','What text, numbers or signs become legible as they move?','动起来，能读出哪些文字、数字或标记？','#de382d','#ae241a',[
   ['Moving letters and digits','运动字母与数字','Q033 Q034 Q035 Q036 MX02A MX08A'],
   ['Slits, arrows & sequences','狭缝、箭头与时序','Q037 Q038 Q039 Q040 Q041 Q042'],
   ['Signs & identifiers','场景标牌与编号','M37 M38 M39 M40 Q052 Q057 Q107 Q166 Q181 Q191'],
   ['Score changes','比分变化','Q176']
 ]]
]
const cueList=motionTaxonomy.map(([key,en,cn])=>[key,en,cn])
function organizeMotionTasks(tasks){
 const assigned=new Map()
 const heads=tasks.filter(q=>q.kind!=='qa'&&q.group===q.id)
 for(const [cue,category,,,,,,facets] of motionTaxonomy){
   for(const facet of facets){
     const pick=facet[2]
     const keys=typeof pick==='string'?pick.split(' '):heads.filter(pick).map(q=>q.group)
     for(const id of keys){
       if(assigned.has(id))throw Error('Multiple motion families for '+id)
       assigned.set(id,{cue,category,facet})
     }
   }
 }
 return tasks.map(q=>{
   if(q.kind==='qa')return q
   const tag=assigned.get(q.group)
   if(!tag)throw Error('Unclassified motion group '+q.group)
   return {...q,...tag}
 })
}


/* Motion studies use SVG time, including when opened outside the site.
   Each object moves in local coordinates. The text and treemap stay still.
   The preview and PNG use the same initial pose as the moving artwork. */
const motionIllustration=(()=>{
 const cache=new Map()
 const white='#fff',bg='var(--tint)',ink='var(--ink)',tau=2*Math.PI
 const rnd=v=>Math.round(v*100)/100, rep=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
 const wrap=t=>t-Math.floor(t),sin=t=>Math.sin(tau*t),cos=t=>Math.cos(tau*t)
 const sat=x=>Math.max(0,Math.min(1,x)),bell=t=>.5-.5*cos(t)
 const soft=t=>sat(t)**2*(3-2*sat(t)),rise=(t,a,b)=>soft((t-a)/(b-a))
 const windowed=(t,a,b,c,d)=>rise(t,a,b)*(1-rise(t,c,d))
 const mix=(a,b,u)=>a+(b-a)*u, vec=(a,b,u)=>a.map((v,i)=>mix(v,b[i],u))
 const fmt=a=>Array.isArray(a)?a.map(rnd).join(' '):typeof a==='string'?a:rnd(a)
 const pts=ps=>ps.map(p=>fmt(p)).join('L'),trail=ps=>'M'+pts(ps),loop=ps=>trail(ps)+'Z'
 const sample=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n))
 const group=(s,o=1,tx='')=>`<g opacity="${rnd(o)}"${tx?' transform="'+tx+'"':''}>${s}</g>`
 const at=(x,y,s,scale=1,deg=0)=>group(s,1,`translate(${fmt([x,y])}) rotate(${rnd(deg)}) scale(${rnd(scale)})`)
 const path=(d,w=2,o=1,dash='',c=white)=>`<path d="${d}" stroke="${c}" stroke-width="${w}" stroke-opacity="${o}" fill="none"${dash?' stroke-dasharray="'+dash+'"':''}/>`
 const fill=(d,o=1,c=white)=>`<path d="${d}" fill="${c}" fill-opacity="${o}" fill-rule="evenodd"/>`
 const rect=(x,y,w,h,o=1,r=2,c=white)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" opacity="${o}"/>`
 const dot=(x,y,r=4,o=1,c=white)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity="${o}"/>`
 const oval=(x,y,a,b,w=2,o=1,dash='',c=white)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="none" stroke="${c}" stroke-width="${w}" opacity="${o}" stroke-dasharray="${dash||'none'}"/>`
 const ring=(x,y,r,w=2,o=1,dash='',c)=>oval(x,y,r,r,w,o,dash,c)
 const line=(x,y,X,Y,...style)=>path(trail([[x,y],[X,Y]]),...style)
 const marks=(x,y,w,h,z=8,s=3,o=1)=>path(`M${x+z},${y}h-${z}v${z}M${x+w-z},${y}h${z}v${z}M${x+z},${y+h}h-${z}v-${z}M${x+w-z},${y+h}h${z}v-${z}`,s,o)
 const arrow=(x,y,X,Y,w=3,o=1)=>line(x,y,X,Y,w,o)+group(at(X,Y,path('M-7 -6L0 0L-7 6',3),w/3,Math.atan2(Y-y,X-x)*360/tau),o)
 const clip=(id,s,x,y,w,h,r=0)=>`<defs><clipPath id="motion-${id}">${rect(x,y,w,h,1,r)}</clipPath></defs><g clip-path="url(#motion-${id})">${s}</g>`
 const arc=(x,y,r,start,span,s=3,o=1)=>{
    const p=t=>[x+r*cos(t),y+r*sin(t)],end=start+span
    return path(trail(sample(24,t=>p(start+span*t))),s,o)+group(at(...p(end),path('M-7 -6L0 0L-7 6',3),s/3,end*360+Math.sign(span)*90),o)
 }
 const ground=(y=90)=>line(6,y,154,y,2,.4)
 const disc=(r=15)=>fill(`M0 0L${fmt([r*cos(.063),r*sin(.063)])}A${r} ${r} 0 1 1 ${fmt([r*cos(-.063),r*sin(-.063)])}Z`)
 const ball=(r=10)=>at(0,0,dot(0,0,10)+path('M-10 0H10 M0 -10V10 M-6 -8Q-1 0 -6 8M6 -8Q1 0 6 8',1.35,.95,'',bg),r/10)
 const pan=()=>fill('M4 78Q28 101 56 78Z',.75)+path('M4 78H56L78 69',4)+oval(133,85,23,4,3,.95)
 const plate=(s=1)=>at(0,0,oval(0,0,16,4,3.6),s)
 const trackPoint=(r=5)=>ring(0,0,r+4,1.7,.75)+dot(0,0,r)+marks(-r-8,-r-8,2*r+16,2*r+16,5,2.1,.95)
 const rail=(a,b,y)=>line(a,y,b,y,1.8,.6)+rep(13,i=>line(mix(a,b,i/12),y,mix(a,b,i/12),y-(i%3?3:7),1.5,.56))
 const studies={}
 // An explicit base value keeps the illustration readable in still exports.
 function render(name,animated,aspect=1){
   const phase=({apex:.37,bounces:.195,walkers:.32,ribbonTrack:.29,grip:.33,edgeWalk:.08,chase:.405,cable:.32,stereo:.36,hop:.34,
     cart:.265,crane:.36,through:.33,overlap:.16,flip:.24,signcam:.36,orbit:.28,lockcam:.27,tracks:.28,
     matrix:.08,slit:.25,liftID:.02,train:.16,assembly:.43})[name]||0
   const key=name+':'+animated+':'+aspect
   if(cache.has(key))return cache.get(key)
   function animate(attr,duration,values,body='',type='',attributes=''){
     const data=values.map(fmt)
     let first=data[Math.round((data.length-1)*phase)]
     if(type&&phase&&data.length===2){
       const [left,right]=data.map(p=>String(p).split(' ').map(Number))
       first=fmt(vec(left,right,phase))
     }
     const xf=type?`${type}(${first})`:first
     const tag=type?'animateTransform':'animate'
     const anim=animated?`<${tag} attributeName="${attr}"${type?' type="'+type+'"':''} dur="${duration}s" begin="-${rnd(duration*phase)}s" values="${data.join(';')}" repeatCount="indefinite"/>`:''
     const tagName=attr==='d'?'path':'g'
     return `<${tagName} ${attr}="${xf}"${attributes}>${anim}${body}</${tagName}>`
   }
   const values=(fn,n)=>typeof fn==='function'?sample(n,fn):fn
   const tx=(kind,sec,f,body,n=40)=>animate('transform',sec,values(f,n),body,kind)
   const slide=(sec,f,body,n)=>tx('translate',sec,f,body,n)
   const rotate=(sec,f,body,n)=>tx('rotate',sec,f,body,n)
   const scale=(sec,f,body,n)=>tx('scale',sec,f,body,n)
   const fade=(sec,f,body,n=32)=>animate('opacity',sec,values(f,n),body)
   const curve=(sec,f,w=2,o=1,dash='',n=40,color=white)=>animate('d',sec,values(f,n),'','',` stroke="${color}" stroke-width="${w}" stroke-opacity="${o}" fill="none" stroke-dasharray="${dash||'none'}"`)
   const face=(sec,f,o=1,n=40,c=white)=>animate('d',sec,values(f,n),'','',` fill="${c}" fill-opacity="${o}" fill-rule="evenodd"`)
   const art=studies[name]({aspect,slide,rotate,scale,fade,curve,face})
   const markup=`<g stroke-linecap="round" stroke-linejoin="round">${art}</g>`
   cache.set(key,markup)
   return markup
 }


 // Timing. Independent events share one clock in each illustration.
 studies.popCup=({slide,rotate})=>{
   const T=4.4,cycle=t=>wrap(t+.39)
   const slice=(x,y,delay,h,tilt)=>{
     const jump=t=>{const u=sat((cycle(t)-delay)/.53);return 4*u*(1-u)}
     const bread=fill('M-12 10V-2C-21 -21 21 -21 12 -2V10Z')+path('M-9 8V-3Q-16 -15 0 -13Q16 -15 9 -3V8',1.8,.72,'',bg)
     return slide(T,t=>[x,y-h*jump(t)],rotate(T,t=>tilt*jump(t),bread,54),54)
   }
   return ground(92)+slice(29,63,.06,39,-10)+slice(64,63,.26,32,8)+
    rect(5,56,84,32,1,5)+rect(13,62,53,6,.6,3,bg)+dot(78,69,4,1,bg)+rect(10,87,10,4,.5)+rect(75,87,10,4,.5)+
    slide(T,t=>[119,87-27*windowed(cycle(t),.32,.48,.6,.84)],path('M-17 -29H17V-15Q17 0 0 0Q-17 0 -17 -15Z M17 -24C37 -30 35 -8 17 -9',4),60)+
    arrow(119,25,119,8,2.6,.7)+oval(120,89,22,2,1.6,.54)
 }
 studies.apex=({slide,rotate,fade})=>{
   const T=4.6,p=t=>[4+152*t,83-65*4*t*(1-t)]
   return rail(5,155,91)+path(trail(sample(40,p)),2.3,.65)+line(80,18,80,92,1.8,.85,'3 5')+
     rep(9,i=>dot(...p(i/8),3.7,.5))+ring(80,18,13,2,.8)+
     fade(T,t=>windowed(t,0,.06,.94,1),slide(T,p,rotate(T,[0,420],ball(9))))+
     fade(T,t=>windowed(t,.34,.48,.52,.66),ring(80,18,18,2,.6))
 }
 studies.seat=({slide,curve})=>{
   const T=4.85,drive=(t,d=0)=>bell(t+.31-d)
   const pose=t=>{
     const s=drive(t),a=drive(t,.062),x=111+56*s,hip=[x,67],ankle=[72,74]
     const lean=-26+45*a,neck=[x+lean,67-Math.sqrt(43**2-lean**2)],hand=[48+116*a,42-4*a]
     // The foot stays on the stretcher. Two equal rigid segments meet at the knee.
     const dx=x-72,dy=-7,d=Math.hypot(dx,dy),h=Math.sqrt(48**2-d*d/4)
     const knee=[(72+x)/2+dy/d*h,70.5-dx/d*h]
     const elbow=[(neck[0]+hand[0])/2+18*a,39+10*a]
     return {x,hand,neck,body:trail([ankle,knee,hip,neck,elbow,hand])}
   }
   return line(13,91,304,91,2.4,.42)+path('M20 84H218 M68 56L77 79M191 85L206 90',5,.79)+
     dot(36,62,20,.24)+ring(36,62,20,3,.95)+ring(36,62,12,1.8,.7,'3 4')+
     path(pose(.19).body,4,.22)+curve(T,t=>trail([[36,43],pose(t).hand]),2.3,.86)+curve(T,t=>pose(t).body,6.4)+
     slide(T,t=>[pose(t).x,75],rect(-18,-4,36,7)+dot(-11,5,3)+dot(11,5,3))+
     slide(T,t=>[pose(t).neck[0],pose(t).neck[1]-10],dot(0,0,9.5))+
     slide(T,t=>pose(t).hand,rect(-2,-7,5,14)+dot(0,0,3.8))+
     rep(2,i=>line(230,32+30*i,296,32+30*i,1.9,.52,'3 4')+slide(T,t=>[230+66*drive(t,i?0:.062),32+30*i],i?rect(-6,-5,12,10):dot(0,0,6)))+
     path('M230 22V74M296 22V74',1.4,.52)
 }
 studies.bounces=({slide,rotate,fade})=>{
   const pos=t=>[8+144*t,80-58*Math.abs(4*wrap(2*t+.5)*(1-wrap(2*t+.5)))]
   return ground(91)+path(trail(sample(64,pos)),2.6,.67,'4 5')+
     rep(9,i=>group(at(...pos(i/8),ball(8.3),1,i*25),i%2?.55:.28))+
     fade(4.1,t=>windowed(t,0,.05,.95,1),slide(4.1,pos,rotate(4.1,[0,490],ball(11)),64))
 }
 studies.lock=({rotate})=>{
   let s=rect(7,6,22,88,.29,3)+rect(131,6,22,88,.29,3)+
    rep(6,i=>line(37,14+14*i,123,14+14*i,1.4,.22,'4 7'))+
    path('M27 65L80 79L133 65',5,.3)+arrow(80,56,80,23,3.2,.85)
   for(const side of [-1,1]){
     const x=80+side*53,sec=5.6,fin=side<0?.47:.58
     const angle=t=>side*(-15+(side<0?63:79)*windowed(wrap(t+.34),.06,fin,.71,.97))
     s+=path(trail(sample(24,i=>{const a=angle(i*.57-.34)/360;return [x-side*55*cos(a),65-side*55*sin(a)]})),1.6,.56,'3 4')+
       at(x,65,rotate(sec,angle,line(0,0,-side*55,0,8)+dot(-side*55,0,5.3),60))+
       dot(x,65,7)+dot(x,65,3,1,bg)
   }
   return s
 }
 studies.translate=({slide})=>{
   const L=fill('M-14 -17H-2V4H15V16H-14Z')
   const p=t=>{const u=bell(t+.27);return [25+110*u,72-45*u-24*Math.sin(Math.PI*u)]}
   return rep(8,i=>line(12+19*i,4,12+19*i,97,1.25,.22))+rep(5,i=>line(7,11+19*i,152,11+19*i,1.25,.22))+
      group(at(25,72,L)+at(135,27,L),.38)+path(trail(sample(24,t=>p(t/2-.27))),2,.65,'4 4')+
      path('M25 72H135V27',2,.83,'3 4')+slide(5.3,p,L)
 }
 studies.piano=({rotate,slide,curve})=>{
    const T=5.8,a=t=>-34*windowed(wrap(t+.46),0,.42,.54,.98)
    const tip=t=>[20+114*cos(a(t)/360),72+114*sin(a(t)/360)]
    return line(8,94,152,94,2,.45)+rect(15,72,123,16,.42)+rep(18,i=>rect(19+i*6.38,75,5.1,10,.85,.6))+
      path('M25 88V94M124 88V94',4)+path(trail(sample(22,t=>tip(.42*t-.46))),1.7,.62,'3 4')+
      curve(T,t=>trail([[86,72],vec([20,72],tip(t),.63)]),3,.91)+
      at(20,72,rotate(T,a,line(0,0,114,0,5)))+slide(T,tip,dot(0,0,4.5))+
      curve(T,t=>trail([[146,71],[146,tip(t)[1]],tip(t)]),1.8,.7,'3 4')+slide(T,t=>[146,tip(t)[1]],line(-4,0,4,0,2.5))
 }

 studies.gearPress=({rotate,curve,slide})=>{
   const T=2.35,crank=t=>[80+16*cos(t),28+16*sin(t)]
   const pin=t=>[80,crank(t)[1]+Math.sqrt(42**2-(crank(t)[0]-80)**2)]
   return rep(2,i=>rect(53+i*49,51,5,46,.38))+line(42,96,118,96,2.5,.6)+
     at(80,28,rotate(T,[0,360],ring(0,0,21,4,.86)+rep(14,i=>at(0,0,rect(-3,-27,6,6,.8,1),1,i*360/14))+
        rep(4,i=>at(0,0,line(0,-20,0,0,3,.72),1,i*45))+dot(0,0,5)))+
     curve(T,t=>trail([crank(t),pin(t)]),5,1)+slide(T,crank,dot(0,0,5.8)+dot(0,0,2.1,1,bg))+
     slide(T,pin,rect(-20,-6,40,13)+dot(0,0,2.6,1,bg))+line(113,53,113,86,2,.64,'3 4')+arrow(116,72,116,88,2.1,.84)
 }
 studies.relay=({slide,aspect})=>rep(2,i=>{
   const y=27+i*46,x=t=>19+122*bell(t*(i?2:1)+.18+i*.13)
   return line(12,y,148,y,1.5,.67,'3 5')+rep(2,j=>line(18+j*124,y-14,18+j*124,y+14,2,.5))+
     rep(5,k=>{const j=4-k;return slide(4.7,t=>[x(t-j*.021),y],group(i?rect(-11,-11,22,22,1-j*.19,3):dot(0,0,12,1-j*.19),1,`scale(${aspect} 1)`),60)})
 })
 // Identity and trajectories. Occluders are drawn *after* the objects.
 const curtain=(x,y,w,h)=>rect(x,y,w,h,1,0,bg)+rect(x,y,w,h,.23,0)+
     rep(Math.ceil(w/6),i=>line(x+2+6*i,y,x+2+6*i,y+h,1.3,.38))+line(x,y,x,y+h,1.5,.84)+line(x+w,y,x+w,y+h,1.5,.84)
 studies.occlude=({slide,rotate})=>{
   const T=6.1
   return path('M20 66Q80 14 140 66 M20 30Q80 82 140 30',2,.52,'3 5')+
     rep(2,i=>slide(T,t=>{
       const u=bell(t+.08+i*.5)
       return [20+120*u,i?30+104*u*(1-u):66-104*u*(1-u)]
     },rotate(T,i?[45,-675]:[-45,675],group(disc(15),i?.59:1))+(i?'':marks(-19,-19,38,38,7,2.6))))+curtain(59,9,42,82)
 }
 const skeleton=(x,y,s,step,lift=0)=>{
   const hip=[x,y-1.2*cos(2*step)],neck=[x+3*s,hip[1]-23],head=[x+3*s,neck[1]-10]
   const leg=offset=>{
     // At stance the support foot travels left relative to the hips.
     const p=wrap(step+offset),u=sat((p-.52)/.48),h=sin(.5*u)
     const foot=[x+s*(p<.52?14-28*p/.52:-14+28*soft(u)),y+32-10*h]
     const dx=foot[0]-x,dy=foot[1]-hip[1],d=Math.hypot(dx,dy),r=Math.sqrt(Math.max(0,18.2**2-d*d/4))
     return [[(x+foot[0])/2+s*r*dy/d,(hip[1]+foot[1])/2-s*r*dx/d],foot]
   }
   const arm=(offset,up)=>{
     const p=step+offset,elbow=[neck[0]+s*(-3-10*cos(p)),neck[1]+13],hand=[elbow[0]+s*8,neck[1]+23-6*cos(p)]
     return [vec(elbow,[neck[0]+s*12,neck[1]-6],up),vec(hand,[neck[0]+s*10,neck[1]-22],up)]
   }
   return [head,neck,hip,...leg(0),...leg(.5),...arm(0,lift),...arm(.5,0)]
 }
 studies.walkers=({slide,curve,fade})=>{
    const T=6.35
    return ground(92)+line(80,20,80,90,1.4,.4,'2 5')+rep(2,i=>{
      const state=t=>skeleton(i?171-182*t:-11+182*t,56,i?-1:1,t*3.25+i*.5,i?0:windowed(t,.28,.41,.56,.72))
      const bones=t=>{const p=state(t);return [[8,7,1,9,10],[1,2,3,4],[2,5,6]].map(ix=>trail(ix.map(k=>p[k]))).join('')}
      return fade(T,t=>windowed(t,0,.1,.9,1),group(curve(T,bones,5.6,1,'',84)+slide(T,t=>state(t)[0],dot(0,0,7),84),i?.6:1))
    })
 }
 studies.ribbonTrack=({slide,fade})=>{
   const f=t=>[10+t*300,52+25*cos(1.5*t+.075)+7*sin(2*t)]
   const T=6.9
   return rep(5,j=>path(trail(sample(60,t=>{let [x,y]=f(t);return [x,y+(j-2)*8*cos(t+.125)]})),j===2?3:1.7,j===2?.81:.28))+
    rep(16,j=>{let [x,y]=f(j/15);return dot(x,y,j%3?2.7:4,j%3?.46:.84)+line(x,y+5,x,93,1,.25,'2 4')})+
    fade(T,t=>windowed(t,0,.05,.95,1),slide(T,f,disc(12)+marks(-17,-17,34,34,6,2.4),64))+
    curtain(145,8,33,84)+path('M147 12L177 12M147 88L177 88',2,.6)
 }
 studies.chase=({slide,rotate})=>{
    const fox=fill('M-13 -4Q-6 -9 5 -5L8 -16L13 -8L23 -5L16 1L9 5L-12 5Z')+dot(13,-6,1.3,1,bg)+
      rotate(1.6,[-5,16,-5],fill('M-11 -2Q-18 7 -31 -7Q-27 9 -12 4Z',.94))
    const hare=dot(0,0,9)+dot(10,-7,7)+dot(-9,-3,4)+path('M7 -10L-2 -24M12 -11L11 -23',4.2)+dot(12,-8,1.25,1,bg)
    const run=(i,animal)=>{
      const t0=i?.3:0
      const legs=rep(2,j=>at(j?4:-6,3,rotate(.8,t=>(j?1:-1)*(16+43*cos(t+t0)),line(0,0,0,9,3.4))))
      return slide(4.8,t=>[i?111+6*sin(t):40+5*sin(t),71-12*Math.max(0,sin(t*6+t0))],at(0,0,animal+legs,i?1.08:.9),96)
    }
    const tree=(x,w)=>at(x,0,fill(`M-17 92L-11 43L-15 3H14L11 51L18 92Z`,1,bg)+
       fill('M-17 92L-11 43L-15 3H14L11 51L18 92Z',.35)+path('M-6 85L-3 50L-6 9M-4 34L-21 18 M5 46L24 19',3,.48),w)
    return ground(88)+path('M2 70Q80 86 161 68',2,.34,'4 6')+run(0,fox)+run(1,hare)+slide(4.8,[[0,0],[-220,0]],rep(5,i=>at(59+(i-1)*110,0,tree(0,1)+path('M-17 91H18',3,.35))))
 }

 const cabin=(tracked=false)=>path('M0 1V13M-12 15H12L18 28L12 36H-12L-18 28L-12 15Z',3)+
   dot(0,0,3.5)+rect(-14,24,28,7,.67)+line(0,15,0,26,2,.8)+(tracked?marks(-23,-6,46,47,8,2.2):'')
 studies.cable=({slide,fade})=>{
   const T=7.3
   const p=(t,far=0)=>[t*222-31,46-28*t-9*far]
   return path('M0 42L160 22 M0 33L160 13',2.4,.78)+path('M0 96L33 76L48 79L68 65L112 81L127 69L160 81',2,.34)+
    slide(T,t=>p(1-t,1),group(at(0,0,cabin(),.78),.64),1)+
    slide(T,t=>p(t),cabin(true),1)+
    fill('M108 91L112 26H121L126 91Z',1,bg)+fill('M108 91L112 26H121L126 91Z',.38)+
    path('M104 25H129M107 91H128',3.4,.82)+path('M110 83L123 68L111 57L122 45L112 36',1.7,.6)
 }
 studies.grip=({slide,curve,rotate})=>{
    const T=7.6,x=t=>29+102*windowed(t,.21,.48,.8,.99)
    const y=t=>17+35*(windowed(t,.01,.09,.13,.22)+windowed(t,.5,.59,.68,.76))
    const box=t=>[t<.10?mix(-20,29,soft(t/.1)):t>.64?mix(131,182,soft((t-.64)/.28)):x(t),t<.1||t>.64?52:y(t)]
    const jaw=i=>at(9*i,1,rotate(T,t=>-i*27*(1-windowed(t,.055,.11,.62,.68)),path(trail([[0,0],[9*i,6],[9*i,19]]),3.5),62))
    return line(9,90,151,90,2.5,.68)+line(8,10,152,10,4,.57)+rep(13,i=>dot(12+i*11,96,2.5,.48))+
      curve(T,t=>trail([[x(t),10],[x(t),y(t)]]),5,.76,'',75)+
      slide(T,t=>[x(t),y(t)],rect(-12,-6,24,10)+jaw(-1)+jaw(1),75)+
      slide(T,box,rect(-13,11,26,22,.94,1)+line(0,11,0,21,5,.8,'',bg)+marks(-17,8,34,29,6,2.1),75)+
      path('M57 84V72H105V84 M68 84V72 M81 84V72 M94 84V72',2,.48)
 }
 studies.hop=({slide,rotate,fade})=>{
   const T=4.95,p=t=>[12+128*t,79-240*t+250*t*t]
   return ground(94)+path(trail(sample(40,p)),2,.82,'3 5')+
     rep(9,i=>group(at(...p(i/9),ball(7.8),1,i*34),.29))+
     path('M119 52H145V14 M106 52L111 68H127L133 52 M109 54L126 68M130 54L112 68',2.5,.67)+
     fade(T,t=>windowed(t,0,.07,.89,.995),slide(T,p,rotate(T,[0,490],ball(10))+marks(-14,-14,28,28,6,2.4),64))+
     oval(119,52,14,2.6,2.4,.95)
 }
 studies.stereo=({slide,curve})=>{
   const T=6.6,pt=(t,j)=>[19+j*79+41*bell(t+j*.14),66-45*bell(t)]
   return line(79,5,79,83,1.3,.62)+rep(2,j=>{
     const unit=rect(-14,-10,28,20,.43,1)+rep(5,i=>line(-10+i*5,-9,-10+i*5,9,1.6,.66))+
       path('M-12 -11L0 -21L12 -11',1.5,.85)+dot(0,0,4.8)+ring(0,0,7.4,1.5,.85)
     return marks(j*79+6,6,69,75,8,2,.9)+path(trail(sample(44,t=>pt(t,j))),2,.7,'2 4')+
       curve(T,t=>trail([[40+79*j,91],pt(t,j)]),1.4,.64,'2 4')+
       curve(T,t=>trail([[pt(t,j)[0],0],pt(t,j)]),1.4,.74)+
       slide(T,t=>pt(t,j),unit)+at(40+j*79,91,rect(-8,-4,16,8)+rect(-5,-8,10,3,.75))
   })+curve(T,t=>trail([pt(t,0),pt(t,1)]),1.5,.67,'3 5')
 }
 studies.rotor=({rotate,curve})=>{
   const T=8.4
   const blade=fill('M-3 -6L-7 -30L-3 -39L5 -42L4 -24L2 -6Z')
   const frame=t=>{
     const verts=[[-3,-6],[-7,-30],[-3,-39],[5,-42],[4,-24],[2,-6]].map(([x,y])=>[x*cos(t+1/12)-y*sin(t+1/12),x*sin(t+1/12)+y*cos(t+1/12)])
     const xs=verts.map(p=>p[0]),ys=verts.map(p=>p[1])
     const lo=Math.min(...xs)-3,hi=Math.max(...xs)+3,top=Math.min(...ys)-3,bottom=Math.max(...ys)+3
     return rep(4,i=>{const x=i%2?lo:hi,y=i<2?top:bottom;return trail([[x+(i%2?5:-5),y],[x,y],[x,y+(i<2?5:-5)]])})
   }
   return at(80,49,ring(0,0,45,2,.42,'3 4')+ring(0,0,40,1.2,.38)+
    rotate(T,[30,390],rep(9,i=>group(at(0,0,blade,1,i*40),i?.42:1)))+
    curve(T,frame,2.1,1,'',72)+dot(0,0,7)+dot(0,0,3,1,bg))
 }

 // Local coherence and biological motion.
 // Batched round-capped strokes let many landmarks share a timeline.
 const spot=xy=>'M'+fmt(xy)+'h.01'
 studies.coherence=({slide,curve})=>{
    const T=6.5
    const drifting=(t,k)=>rep(12,n=>{
      const j=3*n+k,x=4+(j*83)%152,y=8+(j*37)%84,phase=j*.61
      return spot([x+6*sin(t+phase),y+7*cos(2*t+phase)])
    })
    const field=rep(7,j=>rep(7,i=>spot([19+(i-3)*47,21+j*30])))
    const tails=rep(7,j=>rep(7,i=>`M${9+(i-3)*47} ${27+j*30}l10 -6`))
    return rep(3,k=>curve(T,t=>drifting(t,k),3+2*k,.38,'',22))+
       slide(T,[[0,0],[94,-60]],path(tails,3.1,.75)+path(field,9.4))
 }
 studies.school=({slide,rotate})=>{
    const fish=fill('M-14 0Q-3 -15 9 -4L16 -10V10L9 4Q-3 15 -14 0Z')+dot(-7,-2,1.7,1,bg)+path('M-2 -6Q-5 0 0 5',1.6,1,'',bg)
    const T=5.8,fishAt=(x,y,s,p,o,dy)=>slide(T,t=>[x+4*cos(t+p),y-dy*sin(t+p)],
      rotate(T,t=>16*cos(t+p),group(at(0,0,fish,s),o)))
    return path('M5 79Q29 77 33 56T63 22',2,.57,'3 4')+
      fishAt(28,50,1.25,0,1,27)+rep(4,i=>fishAt(81+i%2*42,16+i*22,.81,[.23,0,.39,.78][i],.88,10))+
      rep(3,i=>ring(151-i*4,19+i*8,2+i,1.7,.4))
 }
 studies.monowalk=({curve})=>{
   const T=4.6
   return ground(92)+rep(4,i=>{
     const joint=(t,j)=>{
       const first=sat(t/.44),last=sat((t-.56)/.44)
       const [x,y]=skeleton(0,0,1,i*.22+(i===2||i===0?-first:first)+(i===2||i===3?-last:last))[j]
       return [21+i*39+x*.96,53+y*1.11]
     }
     const o=i===3?1:.63+i*.1
     return curve(T,t=>spot(joint(t,0)),9.7,o,'',50)+
       curve(T,t=>rep(10,j=>spot(joint(t,j+1))),5.7,o,'',50)
   })
 }
 studies.split=({slide,curve})=>{
   const T=5.8
   const p=t=>{
      const u=wrap(t+.42),push=windowed(u,.12,.28,.75,.94),split=windowed(u,.18,.34,.49,.69)
      const y=48-push*32,hip=68-8*push+7*split+4*windowed(u,.04,.13,.13,.21)
      const left=66-31*split,right=94+31*windowed(u,.19,.35,.56,.71)
      return {y,hip,head:hip-30,
        body:`M80 ${hip-15}V${hip} M${fmt([left,90])} L${fmt([left+5,(90+hip)*.5-5*split])}L80 ${hip} L${fmt([right-6,(90+hip)*.5])}L${fmt([right,90])} M${left-6} 90h10M${right-3} 90h10 M55 ${y}L${fmt([61+9*push,hip-13])}H${99-9*push}L105 ${y}`}
   }
   const bar=line(21,0,139,0,4.5)+rep(2,i=>at(i?134:26,0,rect(-5,-12,10,24,.93,3)+rect(7,-8,4,16,.67)+rect(-11,-8,4,16,.67)))
   return ground(94)+group(at(80,67,path('M0 -2L-20 23 M0 -2L20 23',4)),.18)+
    curve(T,t=>p(t).body,5.5,1,'',64)+slide(T,t=>[80,p(t).head],dot(0,0,8),64)+
    slide(T,t=>[0,p(t).y],bar,64)
 }


 // Compare the motion of a target with the motion of a reference.
 studies.cart=({slide,rotate})=>{
   const T=7.8
   // At the first apparent stop the stands move. At the second both are still.
   const drift=t=>41*rise(t,.07,.39)+40*rise(t,.68,.94)
   const car=t=>-52+98*rise(t,0,.2)+62*rise(t,.32,.50)+108*rise(t,.68,1)
   const wheel=dot(0,0,7)+dot(0,0,3,1,bg)+line(0,-6,0,-3,1.8,1,'',bg)
   const tires=rep(2,j=>at(j*43-21,0,rotate(T,t=>[(car(t)+drift(t))*360/(7*tau)],wheel,60)))
   return slide(T,t=>[-drift(t),0],rep(10,i=>at(i*27,0,rect(2,13,19,11,.29,3)+rect(0,26,23,4,.45)+
      path('M4 31V37M19 31V37',1.5,.35)+rect(8,90,15,3,.68))))+
      line(0,39,160,39,1.8,.54)+ground(87)+
      slide(T,t=>[car(t),79],path('M-43 -37H-34L-24 -9H26L31 -31H-31',3.6)+
        rep(4,i=>line(-20+14*i,-29,-18+13*i,-12,1.7,.71))+
        rep(4,i=>dot(-23+i*15,-38,7.3))+tires,64)
 }
 studies.rim=({slide,rotate,scale})=>{
    const scaleIndicator=T=>at(80,15,scale(T,t=>[sin(t+.24),1],arrow(-30,0,30,0,3,.9)))
    const R=18.5,T=6.7,d=t=>22+tau*R*bell(t+.24)
    const wheel=ring(0,0,R,3,.93)+rep(6,i=>line(0,0,R*cos(i/6),R*sin(i/6),2,.49))+dot(0,0,5)+dot(0,R,5.7)
    return line(3,83.5,157,83.5,2.6,.53)+line(3,65,157,65,1.4,.5,'2 4')+
      path(trail(sample(80,t=>[22+tau*R*t-R*sin(t),65+R*cos(t)])),2.2,.86,'3 4')+
      slide(T,t=>[d(t),65],rotate(T,t=>[(d(t)-22)/R*360/tau],wheel,64),64)+scaleIndicator(T)
 }
 const container=rect(-26,0,52,28,.39,1)+path('M-26 0H26V28H-26Z',2.5)+rep(8,i=>line(-21+i*6,5,-21+i*6,23,2,.84))
 studies.crane=({scale,curve,slide})=>{
    const T=7.3,w=t=>.95+.43*sin(t),cp=t=>[80,54-13*sin(t)]
    const top=t=>cp(t)[1]-23*w(t)
    return rep(4,j=>line(5,11+j*22,155,11+j*22,1,.23,'1 5'))+
      path('M6 7H154M18 7V92 M142 7V92',2.8,.55)+
      curve(T,t=>trail([[80,7],[80,top(t)]]),2.6,.9)+
      slide(T,cp,scale(T,t=>[w(t),w(t)],container+path('M-23 0L0 -23L23 0',2.5)))+
      curve(T,t=>{const x=26*w(t);return trail([[80-x,89],[80-x,96],[80-x,93],[80+x,93],[80+x,89],[80+x,96]])},2.6)
 }
 studies.overlap=({slide})=>{
   // Digit crossing. The nearer glyph masks the far one, including its edge.
   const p=t=>[26+108*bell(t),50+12*sin(2*t)]
   const loop7='M-19 -25H20L-4 25'
   const loop6='M12 -24C-13 -28 -23 5 -16 17C-10 30 16 27 16 10C16 -8 -8 -11 -17 3'
   return path('M20 51Q45 21 80 51T141 51',2,.62,'4 5')+
     slide(6.7,t=>p(t+.5),path(loop7,13,.53))+
     slide(6.7,p,path(loop6,20,1,'',bg)+path(loop6,11))
 }
 const tossPath=t=>[25+109*t,72-55*4*t*(1-t)]
 studies.gap=({slide,curve})=>{
    const T=5.3
    const pancake=t=>tossPath(.64*bell(t+.11))
    return pan()+path(trail(sample(32,t=>tossPath(t*.64))),2,.63,'3 5')+
      slide(T,pancake,plate(.88))+
      line(26,19,26,75,1.5,.48,'2 5')+
      curve(T,t=>{const [x,y]=pancake(t);return trail([[26,59],[x,59],[x,y]])},1.7,.77,'2 4')+
      dot(26,59,3.6)+slide(T,t=>[pancake(t)[0],59],dot(0,0,3.6))+
      slide(T,t=>[pancake(t)[0],59],path('M-5 -4L0 0L-5 4',2))
 }

 studies.through=({slide,rotate,fade})=>{
    const T=4.75,p=t=>[14+115*(1-(1-t)**2),67-213*t+235*t*t]
    return path('M141 13V62 M135 51H141 M135 51L131 73H115L108 51M112 54L128 72M131 54L116 72',2.4,.77)+
      path(trail(sample(32,p)),1.8,.69,'3 4')+oval(122,51,16,3,2.1,.73)+
      fade(T,t=>windowed(t,0,.08,.93,1),slide(T,p,rotate(T,[0,380],ball(10)),64))+
      path('M106 51Q122 57 138 51',3.6,.95)
 }
 // Rigid bodies. Orthographic projections share a single rotating mesh.
 studies.flip=({slide,rotate,fade})=>{
   const T=6.1
   const toss=t=>t<.5?[28+7*sin(2*t),72-54*4*t*2*(1-t*2)]:tossPath((t-.5)*2)
   const food=plate(1)+line(-10,-3,10,-3,2.4,.86)+dot(-11,-3,3.3)
   // Hide the transfer back to the pan between pairs of tosses.
   const clock=t=>sat((t-.06)/.86)
   return pan()+path(trail(sample(44,tossPath)),2,.72,'3 5')+
     rep(4,i=>group(at(...tossPath(i/4+.08),food,1,25+i*42),.35))+
     fade(T,t=>windowed(t,0,.055,.94,1),slide(T,t=>toss(clock(t)),rotate(T,t=>[720*clock(t)],food,64),84),84)
 }
 studies.turn=({rotate})=>at(80,50,
   ring(0,0,44,1.8,.45,'3 6')+arc(0,0,42,-.43,.36,3.5,.96)+arc(0,0,42,.07,.36,3.5,.96)+
   rotate(6.8,[-34,326],disc(31)+ring(0,0,25,1.6,.65,'4 6',bg))+dot(0,0,4.8,1,bg)+dot(0,0,2))
 const corner=fill('M-17 -18H-5V6H17V18H-17Z')
 studies.driftbox=({slide,rotate})=>{
   const T=7.3,f=t=>bell(t+.31),p=t=>[25+110*f(t),63-25*f(t)-18*sin(f(t)*.5)]
   return rep(7,i=>line(14+i*22,9,14+i*22,87,1.3,.24))+rep(4,i=>line(3,16+22*i,157,16+22*i,1.3,.24))+
    path(trail(sample(40,t=>p(t/2-.31))),2,.66,'3 4')+
    rep(3,i=>group(at(...p(i*.25-.31),corner,1,62*i),.27))+
    slide(T,p,rotate(T,t=>f(t)*124,corner+dot(-10,11,3,1,bg)))+
    arrow(22,89,135,89,2,.75)
 }
 const vertices=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]
 const boxFaces=[[0,1,2,3],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]
 const project=([x,y,z],angle,r=22,slope=.58)=>{
   const X=x*cos(angle)-z*sin(angle),Z=x*sin(angle)+z*cos(angle)
   return [r*X,r*(slope*Z+y*Math.sqrt(1-slope*slope))]
 }
 function mesh(a,angle,r){
   const plane=(t,i)=>project(vertices[i],angle(t),r)
   const wires=t=>[0,4].map(k=>loop([0,1,2,3].map(i=>plane(t,k+i)))).join('')+rep(4,j=>trail([plane(t,j),plane(t,j+4)]))
   return a.face(9,t=>loop(boxFaces[2].map(i=>plane(t,i))),.42,60)+
     a.face(9,t=>loop(boxFaces[1].map(i=>plane(t,i))),.2,60)+a.curve(9,wires,2.2,.87,'',60)+
     a.slide(9,t=>plane(t,4),dot(0,0,4.5),60)
 }
 studies.rot3d=a=>at(45,60,arrow(0,0,28,13,2.3)+arrow(0,0,-26,19,2.3)+arrow(0,0,0,-35,2.3)+dot(0,0,3.5))+
    at(101,51,mesh(a,t=>t+.08,21))+arc(102,48,43,.59,.27,2.5,.74)
 studies.longPose=a=>{
   const trace=j=>t=>.065+t+j*.085
   const p=j=>[39+79*j,52-9*sin(j/6)]
   return path('M8 88H312',1.7,.48,'5 6')+
     rep(4,i=>at(...p(i),group(mesh(a,trace(i),20+i),.4+.2*i)))+
     rep(3,i=>arrow(67+i*79,15,87+i*79,15,2.5,.8))
 }


 // Each camera is coupled to its field of view and an overhead path.
 const cameraMark=rect(-7,-5,14,11,1,2)+fill('M7 -2L14 -6V6L7 2Z')+dot(-2,0,2.5,1,bg)
 function follow(a,fn,target,seconds=7.9){
   const pathAt=t=>fn(bell(t))
   const pos=t=>{const [x,y]=pathAt(t);return [x,y]}
   const head=t=>{const [x,y]=pos(t);return Math.atan2(target[1]-y,target[0]-x)/tau}
   const edges=t=>[-.047,.047].map(h=>{
     const [x,y]=pos(t),angle=head(t)+h,d=Math.hypot(target[0]-x,target[1]-y)*1.16
     return [x+d*cos(angle),y+d*sin(angle)]
   })
   const wedge=t=>loop([pos(t),...edges(t)])
   return path(trail(sample(45,fn)),2,.8,'3 5')+ring(...fn(0),7,2.25,.94)+
     a.face(seconds,wedge,.25,62)+a.curve(seconds,wedge,1.5,.8,'',62)+
     a.slide(seconds,pos,a.rotate(seconds,t=>[head(t)*360],cameraMark,62),62)
 }
 studies.signcam=a=>{
   const pathAt=t=>[15+t*50,85-68*t-12*sin(t*.5)]
   return path('M5 62L117 93L158 69 M10 42L20 33L96 54M89 4L145 20L158 14',2,.5)+
    rep(3,i=>at(76+i*30,75+i*8,dot(0,0,5,.32)+dot(0,0,2)))+
    at(111,45,rect(-8,-19,16,38,.33)+path('M0 -26V26',6)+dot(0,0,4,1,bg),1,17)+follow(a,pathAt,[111,45])
 }
 studies.orbit=a=>{
    const p=t=>[80+63*cos(.5-.49*t),46+36*sin(.5-.49*t)]
    return oval(80,46,63,36,1.4,.54,'3 4')+oval(80,46,33,19,1.6,.42)+
      rep(4,i=>dot(80+63*cos(i/4),46+36*sin(i/4),2.7,.76))+
      follow(a,p,[80,46],9.4)+
      at(80,46,a.rotate(6.7,[0,360],path('M-21 -6L-12 -1L12 1L20 7M-5 -11L-6 -5L0 0L9 10',4.2,.95))+
         dot(0,0,7,1,bg)+dot(0,0,5.4))
 }
 studies.lockcam=a=>{
   const boat=fill('M-7 14V-7L0 -16L7 -7V14Z')+rect(-4,-3,8,12,1,1,bg)
   return rect(45,0,11,100,.32,1)+rect(104,0,11,100,.32,1)+line(58,0,58,100,2,.55)+line(102,0,102,100,2,.55)+
     rep(2,i=>at(58+44*i,40,a.rotate(7.4,t=>(i?1:-1)*(62*bell(t)-20),line(0,0,i?-22:22,0,4,.8))))+
     a.slide(7.4,t=>[80,75-53*bell(t)],boat)+follow(a,t=>[17+13*sin(t*.5),87-72*t],[80,51],7.4)
 }
 studies.tracks=({slide})=>{
   const T=7.8,curves=[t=>[9+38*t,31-22*t*t],t=>[10+42*t*t,30-20*t],
     t=>[8+42*t,32-25*Math.sin(t*2.42)],t=>[9+28*t,30-17*t+6*sin(t)]]
   return line(80,6,80,94,1.6,.42)+line(6,50,154,50,1.6,.42)+
     rep(4,i=>{
       const p=curves[i]
       return at(8+i%2*77,6+44*Math.floor(i/2),ring(...p(0),4.6,1.9)+
         path(trail(sample(35,p)),2.4,.73)+slide(T,t=>p(bell(t)),dot(0,0,4.8)))
     })
 }
 // Reconstruction of shape from moving landmarks and changing visibility.
 studies.edgeWalk=({slide})=>{
   const pts=[[15,56],[36,6],[84,93],[144,30]],routes=[[0,1,0,1,3,2,0],[1,2,1,3,2,0,1],[2,0,3,0,1,3,2]]
   return path(trail([pts[0],pts[1],pts[3],pts[2],pts[0],pts[3]]),2.4,.55)+
     line(...pts[1],...pts[2],2.4,.55)+rep(3,i=>{
       const p=t=>{
         const u=6*wrap(t),j=Math.floor(u)
         return vec(pts[routes[i][j]],pts[routes[i][j+1]],u-j)
       }
       return rep(4,j=>slide(6.4,t=>p(t-.018*j),dot(0,0,7-1.1*j,1-j*.23),72))
     })
 }
 studies.stack=a=>{
   const T=9
   return rep(4,i=>{
     const x=i%2?1:-1,z=i<2?1:-1
     const p=t=>{const [dx,dy]=project([x,0,z],t+.12,28,.57);return [80+dx,50+dy]}
     return a.slide(T,p,mesh(a,t=>t+.12,14.5),60)
   })
 }
 const prop=rep(4,i=>at(0,0,fill('M-3 -5Q-13 -23 -5 -36Q7 -39 17 -31Q20 -19 5 -4Z',.9),1,i*90))
 studies.fanGrid=({rotate})=>at(80,49,ring(0,0,43,2.2,.75)+rotate(3.95,[9,369],prop)+rep(4,i=>ring(0,0,11+i*9,1.3,.6))+
     rep(12,i=>at(0,0,line(0,-9,0,-43,1.25,.54),1,i*30))+dot(0,0,8)+dot(0,0,3.8,1,bg))
 studies.plates=a=>rep(2,i=>{
   const f=(t,j)=>{let [x,y,z]=vertices[j];return project([x*24,y*26,z*(i?10:2)],.21*bell(t+.29),1,.32)}
   const side=(t,k)=>loop(boxFaces[k].map(j=>f(t,j)))
   const seams=t=>side(t,0)+side(t,1)+rep(4,j=>trail([f(t,j),f(t,j+4)]))
   return at(42+i*76,51,a.face(6.4,t=>side(t,0),.32)+a.face(6.4,t=>side(t,2),.94)+a.face(6.4,t=>side(t,5),.48)+
     a.curve(6.4,seams,1.8,.8))
 })
 studies.mirror=({slide,scale})=>{
   const F=fill('M-20 30V-30H20V-19H-7V-5H15V6H-7V30Z')
   return line(80,8,80,92,1.8,.68,'3 5')+rep(2,i=>at(39+82*i,50,
     slide(5.8,t=>[(i?1:-1)*8*sin(t),6*cos(t+i*.5)],scale(5.8,t=>[(i?-1:1)*(.63+.35*cos(t+.16)),1],F))))
 }
 studies.holes=({slide,rotate})=>{
   const piece='M-53 -26H-19V-9H-4V-26H53V26H12L6 14H-12L-17 26H-53Z M-42 -11H-27V9H-42Z M5 -14H14V0H5Z M25 -12H40V10H25Z'
   return slide(6.4,t=>[80+12*sin(t),50+4*cos(t)],rotate(6.4,t=>16*cos(t),fill(piece,.88)))
 }


 // Reading. The example marks are illustrative, independent of the answer keys.
 const glyph={
  N:['10001','11001','11001','10101','10011','10011','10001'],
  B:['11110','10001','10001','11110','10001','10001','11110'],
  0:['01110','10001','10011','10101','11001','10001','01110'],
  1:['00100','01100','00100','00100','00100','00100','01110'],
  2:['01110','10001','00001','00010','00100','01000','11111'],
  3:['11110','00001','00001','01110','00001','00001','11110'],
  4:['00010','00110','01010','10010','11111','00010','00010'],
  5:['11111','10000','10000','11110','00001','00001','11110'],
  6:['01110','10000','10000','11110','10001','10001','01110'],
  7:['11111','00001','00010','00100','01000','01000','01000'],
  8:['01110','10001','10001','01110','10001','10001','01110'],
  9:['01110','10001','10001','01111','00001','00001','01110']
 }
 // One path for the lit cells and one for the unlit cells.
 const pixels=(txt,size=7,c=white,dim=.12)=>{
    const fields=['',''],w=rnd(size*.86)
    for(let i=0;i<txt.length;i++)for(let y=0;y<7;y++)for(let x=0;x<5;x++){
      const u=(i-(txt.length-1)/2)*6+x-2.43,v=y-3.43
      fields[+glyph[txt[i]][y][x]]+=`M${fmt([u*size,v*size])}h${w}v${w}h-${w}Z`
    }
    return (dim?fill(fields[0],dim,c):'')+fill(fields[1],1,c)
 }
 studies.matrix=({slide})=>line(14,9,146,9,2,.66)+line(14,91,146,91,2,.66)+
    slide(5.4,t=>[80+22*sin(t),50+5*cos(t)],pixels('NB',9))
 studies.slit=({slide})=>{
   const T=8.2,letters=pixels('2074',7.9)
   const moving=slide(T,t=>[80+71*cos(t),50],letters,60)
   return group(moving,.19)+rect(55,8,50,84,.08)+clip('slot',moving,55,8,50,84)+
     line(55,9,55,91,2.4,.9)+line(105,9,105,91,2.4,.9)+arrow(9,86,39,86,2.7,.75)
 }
 studies.liftID=({slide,rotate})=>{
    const T=6.5,x=t=>59+16*sin(t)
    const truck=fill('M-43 -11H39V14H-45V-6Z',.73)+path('M-38 -9L-33 -50H23L34 -9M43 9V-54',4)+
      rect(-26,-45,46,31,.96,3)+at(-3,-30,pixels('42',3.5,bg,0))+
      rep(2,i=>at(i?24:-29,13,dot(0,0,10)+dot(0,0,6.2,1,bg)+rotate(T,t=>[x(t)*360/(tau*10)],line(0,-5,0,5,2)+line(-5,0,5,0,2))))+
      slide(T,t=>[43,-1-26*bell(t+.14)],path('M0 -7V5H31',3.1)+rect(4,-18,23,21,.85,1)+rect(13,-18,5,7,.48,0,bg))
    return line(5,92,155,92,2.2,.61)+slide(T,t=>[x(t),68],truck)
 }
 studies.scoreboard=({slide})=>{
   const T=8.2
   return rect(3,18,154,64,1,4,ink)+rect(5,20,150,60,.25,4,bg)+
      marks(4,19,152,62,13,2,.87)+dot(80,43,2.3)+dot(80,57,2.3)+
      rep(2,i=>{
        const vals=i?['53','55','53']:['51','54','51'],x=43+i*74
        const band=rep(3,j=>at(0,54*j,pixels(vals[j],5.45)))
        const u=t=>rise(t,.12+.23*i,.21+.23*i)+rise(t,.74,.85)
        return clip('board'+i,slide(T,t=>[x,50-54*u(t)],band,84),x-33,27,66,46)
      })
 }
 // Reconstructed surfaces and suspended / articulated rigid parts.
 studies.train=({curve,slide,aspect})=>{
   const T=12.8,mesh=(x,z,t)=>[160+118*x*(.91+.42*z)+22*cos(t)*z,
     63+30*z-(1-.48*z)*(33*bell(.88*x+.1)+9*cos(1.7*x+.07*z))]
   const lineAt=(along,u,t)=>trail(sample(17,k=>along?mesh(k*2-1,u,t):mesh(u,k,t)))
   const pod=path('M0 0V13L-10 17L-15 28L-10 34L9 38L16 31L12 19L0 13 M-10 17L5 21L12 19M5 21L9 38M-15 28L9 33L16 31',1.9)+
      fill('M-10 17L5 21L9 38L-10 34L-15 28Z',.32)+dot(0,0,2.6)
   return curve(T,t=>rep(6,i=>lineAt(true,i/5,t)),1.15,.46,'',12)+
      curve(T,t=>rep(16,i=>lineAt(false,2*i/15-1,t)),1.1,.41,'',12)+
      path('M0 11L320 44 M0 22L320 55',1.9,.8)+
      rep(2,i=>slide(T,t=>{const x=160+(i?1:-1)*Math.min(136,aspect*160-20)*cos(t);return[x,11+i*11+33*x/320]},at(0,0,pod,i?.85:1),54))
 }
 studies.assembly=({slide,curve})=>{
   const T=7.8,point=t=>[67+54*bell(t+.07),46+15*cos(2*(t+.07))]
   const joint=t=>{
      const [x,y]=point(t),dx=x-20,dy=y-86,d=Math.hypot(dx,dy)
      const h=Math.sqrt(Math.max(0,55*55-d*d/4))
      return [20+dx/2+h*dy/d,86+dy/2-h*dx/d]
   }
   const bone=(a,b,w)=>{
     const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)
     const edge=(p,m)=>[p[0]-dy*m/d,p[1]+dx*m/d]
     return loop([edge(a,w),edge(b,w),edge(b,-w),edge(a,-w)])
   }
   const pivot=ring(0,0,5,2.2)+dot(0,0,2.6)
   return rep(3,i=>line(0,77+i*10,160,77+i*10,1.2,.55))+rep(9,i=>line(i*21,77,i*21-13,97,1.2,.49))+
    curve(T,t=>bone([20,86],joint(t),4),1.8)+curve(T,t=>bone(joint(t),point(t),4),1.8)+
    slide(T,joint,pivot)+at(20,86,pivot)+slide(T,point,pivot+path('M0 5V12M-13 20V12H13V20',2.2)+
       rect(-9,15,18,11,.63,0)+path('M-9 15L0 11L9 15M0 20V26',1.5))
 }


 return render
})()

function mountTaskMap(panel,main,zh,esc,descriptionCount){
'use strict'
const lang=zh?'zh':'en',slot=zh?1:0,L=(en,cn)=>zh?cn:en,$=(selector,base=panel)=>base.querySelector(selector)
const selected3d=["H04", "H08", "I05", "N03", "N06", "R04", "R08", "U02", "U06"]
const groups=main.filter(q=>q.group===q.id)
const catalog=new Map(groups.map(q=>[q.id,q]))
const tags=groups.map(q=>[q.id,q.cue]),index={tag:Object.fromEntries(tags)}
const nxNames={
 "B07":["Common direction", "同向点群"],
 "B08":["Common direction", "同向点群"],
 "B09":["Common direction", "同向点群"],
 "B10":["Common direction", "同向点群"],
 "B11":["Motion pairing", "同步配对"],
 "B12":["Motion pairing", "同步配对"],
 "B13":["Motion pairing", "同步配对"],
 "B14":["Motion pairing", "同步配对"],
 "B15":["Wheel motion", "平移与旋转"],
 "B16":["Wheel motion", "平移与旋转"],
 "B17":["Wheel motion", "平移与旋转"],
 "B18":["Wheel motion", "平移与旋转"],
 "B19":["Point-light action", "关节点动作"],
 "B20":["Point-light action", "关节点动作"],
 "B21":["Point-light action", "关节点动作"],
 "B22":["Point-light action", "关节点动作"],
 "B23":["Crossing walkers · Who raises a hand and when?", "双人交错 · 谁在何时举手"],
 "B24":["Crossing walkers · Who raises a hand and when?", "双人交错 · 谁在何时举手"],
 "B25":["Crossing walkers · Who raises a hand and when?", "双人交错 · 谁在何时举手"],
 "B26":["Crossing walkers · Who raises a hand and when?", "双人交错 · 谁在何时举手"],
 "B27":["Natural or reversed gait", "正放与倒放步态"],
 "B28":["Natural or reversed gait", "正放与倒放步态"],
 "B29":["Natural or reversed gait", "正放与倒放步态"],
 "B30":["Natural or reversed gait", "正放与倒放步态"],
 "B31":["Polyhedron from three moving points", "三点沿棱运动辨认多面体"],
 "B32":["Polyhedron from three moving points", "三点沿棱运动辨认多面体"],
 "B33":["Polyhedron from three moving points", "三点沿棱运动辨认多面体"],
 "B34":["Polyhedron from three moving points", "三点沿棱运动辨认多面体"],
 "B35":["Polyhedron from three moving points", "三点沿棱运动辨认多面体"],
 "B36":["Polyhedron from three moving points", "三点沿棱运动辨认多面体"],
 "B37":["Polyhedron from three moving points", "三点沿棱运动辨认多面体"],
 "B38":["Polyhedron from three moving points", "三点沿棱运动辨认多面体"],
 "B39":["Polyhedron from three moving points", "三点沿棱运动辨认多面体"],
 "B40":["Polyhedron from three moving points", "三点沿棱运动辨认多面体"],
 "B41":["Polyhedron from three moving points", "三点沿棱运动辨认多面体"],
 "B42":["Polyhedron from three moving points", "三点沿棱运动辨认多面体"],
 "B43":["Polyhedron from three moving points", "三点沿棱运动辨认多面体"],
 "B44":["Polyhedron from three moving points", "三点沿棱运动辨认多面体"],
 "B45":["Polyhedron from three moving points", "三点沿棱运动辨认多面体"],
 "B46":["Polyhedron from three moving points", "三点沿棱运动辨认多面体"],
 "B47":["Polyhedron from three moving points", "三点沿棱运动辨认多面体"],
 "B48":["Polyhedron from three moving points", "三点沿棱运动辨认多面体"],
 "B49":["Polyhedron from three moving points", "三点沿棱运动辨认多面体"],
 "B50":["Polyhedron from three moving points", "三点沿棱运动辨认多面体"],
 "Q001":["Holes & contours", "孔洞与轮廓"],
 "Q002":["Holes & contours", "孔洞与轮廓"],
 "Q003":["Plate thickness", "薄板厚度"],
 "Q004":["Plate thickness", "薄板厚度"],
 "Q005":["Handedness", "镜像辨别"],
 "Q006":["Handedness", "镜像辨别"],
 "Q007":["Axis of rotation", "旋转轴"],
 "Q008":["Axis of rotation", "旋转轴"],
 "Q009":["Object count", "物体计数"],
 "Q010":["Object count", "物体计数"],
 "Q011":["Rotation direction", "旋转方向"],
 "Q012":["Rotation direction", "旋转方向"],
 "Q013":["Grid translation", "格点平移"],
 "Q014":["Grid translation", "格点平移"],
 "Q015":["Vertical extrema and spin direction", "高低点的先后与旋转方向"],
 "Q016":["Vertical extrema and spin direction", "高低点的先后与旋转方向"],
 "Q017":["Planar motion · SE(2)", "平面运动 · SE(2)"],
 "Q018":["Planar motion · SE(2)", "平面运动 · SE(2)"],
 "Q019":["Object pose · SE(3)", "物体位姿 · SE(3)"],
 "Q020":["Object pose · SE(3)", "物体位姿 · SE(3)"],
 "Q021":["Relative pose · SE(3)", "相对位姿 · SE(3)"],
 "Q022":["Relative pose · SE(3)", "相对位姿 · SE(3)"],
 "Q027":["Direction changes", "方向反转"],
 "Q028":["Direction changes", "方向反转"],
 "Q029":["Camera or object?", "物动还是镜头动"],
 "Q030":["Camera or object?", "物动还是镜头动"],
 "Q031":["Surface slippage", "表面滑移"],
 "Q032":["Surface slippage", "表面滑移"],
 "Q033":["Moving letters", "移动字母"],
 "Q034":["Moving letters", "移动字母"],
 "Q035":["Rotating type", "立体字旋转"],
 "Q036":["Rotating type", "立体字旋转"],
 "Q037":["Slit reading", "狭窗读码"],
 "Q038":["Slit reading", "狭窗读码"],
 "Q039":["Directional signs", "方向与标牌"],
 "Q040":["Directional signs", "方向与标牌"],
 "Q041":["Ordered codes", "时序读码"],
 "Q042":["Ordered codes", "时序读码"],
 "Q043":["Identity after occlusion", "遮挡后身份"],
 "Q044":["Identity after occlusion", "遮挡后身份"],
 "Q045":["Point trajectory", "逐帧点轨迹"],
 "Q046":["Point trajectory", "逐帧点轨迹"],
 "M01":["Dribble direction", "运球落点"],
 "M02":["Dribble direction", "运球落点"],
 "M03":["Dribble direction", "运球落点"],
 "M04":["Dribble direction", "运球落点"],
 "M05":["Crank and piston", "曲柄与压杆"],
 "M06":["Crank and piston", "曲柄与压杆"],
 "M07":["Crank and piston", "曲柄与压杆"],
 "M08":["Crank and piston", "曲柄与压杆"],
 "M09":["Breakfast timing", "早餐的三个事件"],
 "M10":["Breakfast timing", "早餐的三个事件"],
 "M11":["Breakfast timing", "早餐的三个事件"],
 "M12":["Breakfast timing", "早餐的三个事件"],
 "M13":["Fish matching the leader’s timing", "与领头鱼升降同步的鱼"],
 "M14":["Fish matching the leader’s timing", "与领头鱼升降同步的鱼"],
 "M15":["Fish matching the leader’s timing", "与领头鱼升降同步的鱼"],
 "M16":["Fish matching the leader’s timing", "与领头鱼升降同步的鱼"],
 "M17":["Chase · Who reappears first at each tree?", "林间追逐 · 经过两棵树时分别谁先出现"],
 "M18":["Chase · Who reappears first at each tree?", "林间追逐 · 经过两棵树时分别谁先出现"],
 "M19":["Chase · Who reappears first at each tree?", "林间追逐 · 经过两棵树时分别谁先出现"],
 "M20":["Chase · Who reappears first at each tree?", "林间追逐 · 经过两棵树时分别谁先出现"],
 "M21":["Split and recovery", "分腿与收步"],
 "M22":["Split and recovery", "分腿与收步"],
 "M23":["Split and recovery", "分腿与收步"],
 "M24":["Split and recovery", "分腿与收步"],
 "M25":["Cart stop relative to the seats", "跟拍中小车相对看台的停车时刻"],
 "M26":["Cart stop relative to the seats", "跟拍中小车相对看台的停车时刻"],
 "M27":["Cart stop relative to the seats", "跟拍中小车相对看台的停车时刻"],
 "M28":["Cart stop relative to the seats", "跟拍中小车相对看台的停车时刻"],
 "M29":["Rotation on two tosses", "两次抛饼的转角"],
 "M30":["Rotation on two tosses", "两次抛饼的转角"],
 "M31":["Rotation on two tosses", "两次抛饼的转角"],
 "M32":["Rotation on two tosses", "两次抛饼的转角"],
 "M33":["Number of moving fan blades", "随轮毂转动的扇叶数量"],
 "M34":["Number of moving fan blades", "随轮毂转动的扇叶数量"],
 "M35":["Number of moving fan blades", "随轮毂转动的扇叶数量"],
 "M36":["Number of moving fan blades", "随轮毂转动的扇叶数量"],
 "M37":["Forklift ID", "叉车车号"],
 "M38":["Forklift ID", "叉车车号"],
 "M39":["Forklift ID", "叉车车号"],
 "M40":["Forklift ID", "叉车车号"],
 "Q051":["Wayfinding at the Sorbonne · Projected sign width at three instants", "索邦广场导览牌 · 三帧之间导览牌水平跨度的变化"],
 "Q052":["Wayfinding at the Sorbonne · Read the distance on the rotating sign", "索邦广场导览牌 · 读转动路牌上的距离"],
 "Q053":["Wayfinding at the Sorbonne · Sign crossing the image midline", "索邦广场导览牌 · 导览牌中心是否从画面左半边移到右半边"],
 "Q054":["Street sign · Track the rotating sign assembly", "索邦广场导览牌 · 追踪转动的导览牌上部"],
 "CAM-055":["Street sign · Match the camera path", "索邦广场导览牌 · 匹配相机轨迹"],
 "Q056":["Shibuya scramble · Taxi heading and change in projected width", "涩谷斜交路口 · 出租车转向与车身水平跨度变化"],
 "Q057":["Shibuya scramble · Read the code on the stop sign", "涩谷斜交路口 · 读站牌上的编号"],
 "Q058":["Shibuya scramble · How the taxi turns on screen", "涩谷斜交路口 · 出租车在画面中的朝向变化"],
 "Q059":["Taxi turn · Track the turning taxi", "涩谷斜交路口 · 追踪转弯的出租车"],
 "CAM-060":["Taxi turn · Match the camera path", "涩谷斜交路口 · 匹配相机轨迹"],
 "Q061":["Train doors · Which pair reverses and when?", "站台车门 · 哪对门在何时反向"],
 "Q062":["Under the station vault · Train entering the rightmost quarter", "拱顶站台接车 · 车头右缘首次进入画面右侧四分之一区域的时刻"],
 "Q064":["Train doors · Track the arriving train", "拱顶站台接车 · 追踪进站列车"],
 "CAM-065":["Train doors · Match the camera path", "拱顶站台接车 · 匹配相机轨迹"],
 "Q066":["Quayside lift · Frames until the container is 1.5 times as wide", "岸桥吊装 · 箱体水平跨度达到起始值 1.5 倍所需的帧数"],
 "Q067":["Quayside lift · 3D point on the container wall", "岸桥吊装 · 箱壁上一点的三维轨迹"],
 "Q068":["Quayside lift · Change in projected container width", "岸桥吊装 · 集装箱在画面中的水平跨度变化"],
 "Q069":["Container hoist · Track the container side panel", "岸桥吊装 · 追踪吊箱侧板"],
 "CAM-070":["Container hoist · Match the camera path", "岸桥吊装 · 匹配相机轨迹"],
 "Q071":["Canal gates · Stopping order and tip displacement", "船闸通行 · 停止先后与闸门端点位移"],
 "Q072":["Canal lock · Bow crossing a target pixel", "船闸通行 · 船头首次覆盖指定像素的时刻"],
 "Q074":["Canal gates · Track the boat in the lock", "船闸通行 · 追踪过闸船只"],
 "CAM-075":["Canal gates · Match the camera path", "船闸通行 · 匹配相机轨迹"],
 "Q076":["Aircraft pushback · Towbar angle and projected length", "客机推出 · 牵引杆投影的倾斜和长短"],
 "Q077":["Aircraft pushback · 3D point on the tug step", "客机推出 · 牵引车踏板上一点的三维轨迹"],
 "Q078":["Aircraft pushback · Time clipped by the left edge", "客机推出 · 机身被画面左边界连续截断的时长"],
 "Q079":["Aircraft pushback · Track the tug and wheels", "客机推出 · 追踪牵引车及车轮"],
 "CAM-080":["Aircraft pushback · Match the camera path", "客机推出 · 匹配相机轨迹"],
 "Q083":["Mobile shelving · Visible area of the moving rack and robot", "货架搬运 · 货架、货物和搬运车的可见面积占比"],
 "Q084":["The rack lift · Track the mobile chassis and wheels", "货架搬运 · 追踪机器人底盘及车轮"],
 "CAM-085":["The rack lift · Match the camera path", "货架搬运 · 匹配相机轨迹"],
 "Q086":["Chip placement · Interval of largest chip rotation", "芯片贴装 · 芯片相对电路板转角最大的时段"],
 "Q087":["Chip placement · Nozzle clears row 160", "芯片贴装 · 吸嘴底缘首次升至第 160 行上方"],
 "Q089":["Chip placement · Track the chip and leads", "芯片贴装 · 追踪芯片及引脚"],
 "CAM-090":["Chip placement · Match the camera path", "芯片贴装 · 匹配相机轨迹"],
 "Q096":["Subsea inspection · Motion of the vehicle’s bottom edge", "水下管线巡检 · 巡检器最低边缘在三帧之间的高度变化"],
 "Q097":["Subsea inspection · 3D point on the inspection probe", "水下管线巡检 · 巡检器前端一点的三维轨迹"],
 "Q098":["Subsea inspection · Horizontal displacement of the vehicle", "水下管线巡检 · 巡检器的水平净位移"],
 "Q099":["Pipe inspection · Track the front camera head", "水下管线巡检 · 追踪前置摄像头组件"],
 "CAM-100":["Pipe inspection · Match the camera path", "水下管线巡检 · 匹配相机轨迹"],
 "Q101":["Desk chair · Interval and direction of backrest motion", "工位转椅 · 椅背主要位移的时段与方向"],
 "Q103":["Desk chair · Horizontal displacement of the backrest", "工位转椅 · 椅背中心在首末帧之间的水平距离"],
 "Q104":["Swivel chair · Track the chair backrest", "工位转椅 · 追踪整块椅背"],
 "CAM-105":["Swivel chair · Match the camera path", "工位转椅 · 匹配相机轨迹"],
 "Q107":["Laundromat · Read the washer code", "自助洗衣房 · 读洗衣机编号"],
 "Q108":["Laundromat · Change in projected door width", "自助洗衣房 · 圆形机门在画面中的水平跨度变化"],
 "Q109":["Washer door · Track the door and handle", "自助洗衣房 · 追踪机门及把手"],
 "CAM-110":["Washer door · Match the camera path", "自助洗衣房 · 匹配相机轨迹"],
 "Q111":["Library cart · Book contact and timing", "图书馆还书车 · 书本取放与接触时刻"],
 "Q113":["Library book cart · Vertical motion of the loaded top shelf", "图书馆还书车 · 上层搁板和书本的竖直位移"],
 "Q114":["Library cart · Track the book removed from the cart", "图书馆还书车 · 追踪从车上取走的书"],
 "CAM-115":["Library cart · Match the camera path", "图书馆还书车 · 匹配相机轨迹"],
 "Q116":["Grand piano · Vertical rise of the lid corner", "三角钢琴 · 琴盖自由角升高的距离"],
 "Q117":["Grand piano · 3D point on the piano lid", "三角钢琴 · 琴盖上一点的三维轨迹"],
 "Q118":["Grand piano · Change in piano lid width", "三角钢琴 · 钢琴活动盖板在画面中的水平跨度变化"],
 "Q119":["Grand piano · Track the moving piano lid", "三角钢琴 · 追踪活动琴盖"],
 "CAM-120":["Grand piano · Match the camera path", "三角钢琴 · 匹配相机轨迹"],
 "Q122":["Canoe stroke · Bow enters the last 80 columns", "河湾下水台 · 船头首次进入画面最右侧 80 列"],
 "Q123":["River launch · Horizontal motion of the left edge of the canoe", "河湾下水台 · 独木舟船体最左端的水平位移"],
 "Q124":["Canoe stroke · Track the paddle and shaft", "河湾下水台 · 追踪桨叶及桨杆"],
 "CAM-125":["Canoe stroke · Match the camera path", "河湾下水台 · 匹配相机轨迹"],
 "Q126":["Crossing gondolas · Midpoint and duration of overlap", "雪岭缆车 · 吊厢重叠的中间时刻和持续帧数"],
 "Q127":["Alpine gondola · 3D point on a passing cabin", "雪岭缆车 · 吊厢上一点的三维轨迹"],
 "Q128":["Alpine gondola · Near cabin displacement in the last second", "雪岭缆车 · 最后一秒近侧吊厢的水平净位移"],
 "Q129":["Crossing gondolas · Track the near cabin and hanger", "雪岭缆车 · 追踪近侧吊厢及吊杆"],
 "Q133":["Lighthouse point · Horizontal shift of the tower’s centre", "灯塔岬角 · 灯塔塔身中心的水平净位移"],
 "Q134":["Passing sail · Track the floating bell buoy", "灯塔岬角 · 追踪浮动的钟形浮标"],
 "CAM-135":["Passing sail · Match the camera path", "灯塔岬角 · 匹配相机轨迹"],
 "Q136":["Wind rotor direction and angle", "风轮的转向与转角"],
 "Q138":["Desert windmill · Does the rotor turn more than half a revolution?", "荒漠风泵 · 叶轮转动是否超过半圈"],
 "Q139":["Windmill · Track the one blade and its supports", "荒漠风泵 · 追踪单片风叶及支架"],
 "Q141":["Walking the steps · Net motion of the climber’s upper body", "台阶上的行人 · 上身净位移方向"],
 "Q144":["Up the steps · Track the one shoe on the stairs", "台阶上的行人 · 追踪上楼者的一只鞋"],
 "CAM-145":["Up the steps · Match the camera path", "台阶上的行人 · 匹配相机轨迹"],
 "Q149":["Studio turn · Track the upper sleeve", "排练厅里的转身 · 追踪舞者的上臂衣袖"],
 "CAM-150":["Studio turn · Match the camera path", "排练厅里的转身 · 匹配相机轨迹"],
 "Q152":["Flower handoff · Giver’s hand clears columns 0–351", "花市交接 · 递花者的手首次完全离开第 0–351 列"],
 "Q153":["Flower handoff · Position of the bouquet at the end", "花市交接 · 花束中心在末帧所处的画面半区"],
 "Q154":["Passing flowers · Track the bouquet and wrapping", "花市交接 · 追踪花束及包装"],
 "CAM-155":["Passing flowers · Match the camera path", "花市交接 · 匹配相机轨迹"],
 "Q157":["Indoor climbing · 3D point on the reaching hand", "室内攀岩 · 上探的手上一点的三维轨迹"],
 "Q158":["Indoor climbing · Final palm position in the top third", "室内攀岩 · 末帧掌心是否位于画面上三分之一区域"],
 "Q159":["The next hold · Track the reaching hand", "室内攀岩 · 追踪上探的手"],
 "Q161":["Rowing · Time between seat and handle peaks", "划船训练 · 滑座与手柄到达极点的时间差"],
 "Q162":["Rowing · Both hands clear column 288", "划船训练 · 双手首次完全越过第 288 列"],
 "Q164":["Rowing stroke · Track the rower including both shoes and hands", "划船训练 · 追踪划船者全身"],
 "CAM-165":["Rowing stroke · Match the camera path", "划船训练 · 匹配相机轨迹"],
 "Q166":["Robot transfer · Read the two-character code", "机械臂分拣 · 读特写中的两位编号"],
 "Q167":["Robot gripper · Carton clears column 320", "机械臂分拣 · 纸箱首次完全越过第 320 列"],
 "Q168":["Robot gripper · Pickup side and final grip", "机械臂分拣 · 从哪侧抓起，最后是否抓稳"],
 "Q169":["Robot gripper · Track the carton", "机械臂分拣 · 追踪搬运中的纸箱"],
 "CAM-170":["Robot gripper · Match the camera path", "机械臂分拣 · 匹配相机轨迹"],
 "Q171":["Fan assembly · Count bursts of rotation", "风扇装配 · 数停顿隔开的拧紧动作"],
 "Q172":["Fan assembly · Blade completing a quarter turn", "风扇装配 · 扇叶首次转过四分之一圈的时刻"],
 "Q173":["Fan assembly · Fan transition from rest to rotation", "风扇装配 · 风扇是否由静止转为旋转"],
 "Q174":["Tightening a screw · Track the rotor without the grille", "风扇装配 · 追踪转子与轮毂，不含格栅"],
 "CAM-175":["Tightening a screw · Match the camera path", "风扇装配 · 匹配相机轨迹"],
 "Q176":["Basketball · Score changes and leader", "运球跳投 · 两队得分变化与领先方"],
 "Q177":["Jump shot · Frame of the shot’s apex", "运球跳投 · 篮球到达最高点的帧"],
 "Q178":["Jump shot · Downward passage through the hoop", "运球跳投 · 篮球是否向下穿过篮圈"],
 "Q179":["Jump shot · Track the basketball", "运球跳投 · 追踪篮球"],
 "CAM-180":["Jump shot · Match the camera path", "运球跳投 · 匹配相机轨迹"],
 "Q181":["Split jerk · Read the mass in kilograms", "分腿挺举 · 读出重量数值"],
 "Q182":["Split jerk · Left stack of plates fully in the top third", "分腿挺举 · 左侧杠铃片首次全部进入上三分之一区域"],
 "Q183":["Split jerk · Barbell raised and held overhead", "分腿挺举 · 杠铃是否举起并保持在头顶上方"],
 "Q184":["Split jerk · Track the barbell and plates", "分腿挺举 · 追踪杠铃杆及两侧配重"],
 "CAM-185":["Split jerk · Match the camera path", "分腿挺举 · 匹配相机轨迹"],
 "Q186":["Breakfast service · Horizontal gap between pancake and pan centres", "早餐厨房 · 薄饼中心到锅中心的水平间距"],
 "Q187":["Breakfast service · Frame of the first toss’s apex", "早餐厨房 · 首次抛饼到达最高点的帧"],
 "Q188":["Pancake toss · Flip and landing", "早餐厨房 · 薄饼是否翻面及落点"],
 "Q189":["Pancake toss · Track the airborne pancake", "早餐厨房 · 追踪被抛起的薄饼"],
 "CAM-190":["Pancake toss · Match the camera path", "早餐厨房 · 匹配相机轨迹"],
 "Q191":["Forest chase · Read two arrow directions", "林间追逐 · 读出两块路牌的朝向"],
 "Q192":["Forest chase · First full occlusion of the hare", "林间追逐 · 野兔首次被完全遮挡的时刻"],
 "Q193":["Log crossing · Order of crossing the midline at the log", "林间追逐 · 三只动物经过倒木处画面中线的顺序"],
 "CAM-195":["Over the log · Match the camera path", "林间追逐 · 匹配相机轨迹"],
 "Q196":["Coral reef · Direction and apparent size of the submersible", "珊瑚礁 · 潜水器的移动方向和轮廓大小变化"],
 "Q197":["Coral reef · First fish over pixel (320, 180)", "珊瑚礁 · 鱼首次遮住像素 (320, 180) 的时刻"],
 "Q198":["Coral reef · Fish direction across the turtle", "珊瑚礁 · 鱼群游过海龟前方的方向"],
 "Q199":["Reef crossing · Track the sea turtle", "珊瑚礁 · 追踪海龟"],
 "CAM-200":["Reef crossing · Match the camera path", "珊瑚礁 · 匹配相机轨迹"],
 "MX01B":["Direction faced while running", "跑动时的朝向"],
 "MX02A":["Read the moving digits", "从左到右读两个数字"],
 "MX04A":["Which digit passes in front", "交叉时前方的数字"],
 "MX06A":["Which digit passes in front", "交叉时前方的数字"],
 "MX08A":["Read the moving digits", "从左到右读两个数字"],
 "MX09B":["Phase after crossing", "换边后的升降节奏"],
 "MX10B":["Direction faced while running", "跑动时的朝向"],
 "MX11B":["Phase after crossing", "换边后的升降节奏"],
 "H04":["Flower handoff · Dynamic mesh", "花市交接 · 动态网格"],
 "H08":["Rowing practice · Dynamic mesh", "划船训练 · 动态网格"],
 "I05":["Laundromat · Dynamic mesh", "自助洗衣房 · 动态网格"],
 "N03":["Alpine gondola · Dynamic mesh", "雪岭缆车 · 动态网格"],
 "N06":["Desert windmill · Dynamic mesh", "荒漠风泵 · 动态网格"],
 "R04":["Chip placement · Dynamic mesh", "芯片贴装 · 动态网格"],
 "R08":["Subsea inspection · Dynamic mesh", "水下管线巡检 · 动态网格"],
 "U02":["Shibuya scramble · Dynamic mesh", "涩谷斜交路口 · 动态网格"],
 "U06":["Canal lock · Dynamic mesh", "船闸通行 · 动态网格"]}
const query='?'+(zh?'lang=zh&':'')
function destinations(key){
 if(selected3d.includes(key)){
   const name=nxNames[key][slot]
   return [key==='N03'?'reconstruct/index.html?lang='+lang:query+'mesh='+key+'#map',name,key==='N03'?'':'data-mesh="'+key+'"']
 }
 const q=catalog.get(key)
 if(!q)throw Error('Missing task '+key)
 return [query+'q='+key+'#tasks',q.title,'data-question="'+key+'"']
}
const rebuild=['rebuild','Scene reconstruction','动态场景重建','Can you reproduce the motion from a new viewpoint?','换个相机位置，运动还对得上吗？','#525c6b','#303846']
const skills=[...motionTaxonomy,rebuild]
const ink=Object.fromEntries(skills.map(([id,,,,,color,pen])=>[id,[color,pen]]))
const mini={
 timing:['Timing','时序与同步'],direction:['Displacement','方向与位移'],pace:['Counts','运动计数'],
 track:['Tracking','追踪与遮挡'],grouping:['Grouping','运动分组'],action:['Body motion','人体动作'],relative:['Relative motion','相对运动'],
 spatial:['Spatial cues','空间关系'],pose:['Object pose','旋转与位姿'],camera:['Camera path','相机轨迹'],
 structure:['Shape','恢复形状'],reading:['Reading','读标记'],rebuild:['Reconstruction','动态重建']
}
const tiny={timing:['Timing','时序'],direction:['Direction','位移'],pace:['Counts','计数'],grouping:['Groups','分组'],action:['Action','动作'],reading:['Read','读字'],relative:['Relative','相对运动'],spatial:['Spatial','空间'],pose:['Pose','位姿'],camera:['Camera','相机'],structure:['Shape','形状'],rebuild:['3D','重建']}
const group=Object.fromEntries(skills.map(([id,en,zh,why,whyz])=>{
 const n=id==='rebuild'?selected3d.length:tags.filter(x=>x[1]===id).length
 return [id,{id,n,title:L(en,zh),why:L(why,whyz)}]
}))
const studies={
 timing:['popCup:M09 apex:Q177','seat:Q161'],
 direction:['bounces:M01 lock:Q071','translate:Q013 piano:Q116'],
 pace:['relay:Q027 gearPress:M05'],
 track:['occlude:Q043 walkers:B23','ribbonTrack:Q045','chase:M17 cable:Q129','grip:Q169 hop:Q179','stereo:Q067 rotor:Q139'],
 grouping:['coherence:B07 school:M13'],
 action:['monowalk:B27 split:M21'],
 relative:['cart:M25 rim:B15'],
 spatial:['crane:Q068 overlap:MX04A','gap:Q186 through:Q178'],
 pose:['flip:M29 turn:Q011','driftbox:Q017 rot3d:Q019','longPose:Q021'],
 camera:['signcam:CAM-055 orbit:CAM-150','lockcam:CAM-075 tracks:CAM-065'],
 structure:['edgeWalk:B31 stack:Q009','fanGrid:M33 plates:Q003','mirror:Q005 holes:Q001'],
 reading:['matrix:Q033','slit:Q037','liftID:M37','scoreboard:Q176'],
 rebuild:['train:N03 assembly:R04']
}
const medium={
 timing:['popCup:M09 apex:Q177 seat:Q161'],
 direction:['bounces:M01 lock:Q071 piano:Q116'],pace:studies.pace,
 grouping:studies.grouping,action:studies.action,
 track:['occlude:Q043 walkers:B23 cable:Q129','ribbonTrack:Q045 chase:M17','grip:Q169 stereo:Q067 rotor:Q139'],
 relative:['cart:M25','rim:B15'],
 spatial:['crane:Q068 overlap:MX04A','gap:Q186 through:Q178'],
 pose:['flip:M29 turn:Q011 rot3d:Q019','driftbox:Q017 longPose:Q021'],
 camera:studies.camera,
 structure:studies.structure, reading:['matrix:Q033 liftID:M37','slit:Q037 scoreboard:Q176'],
 rebuild:studies.rebuild
}
const phone={
 direction:['bounces:M01 lock:Q071'],pace:['gearPress:M05'],grouping:['coherence:B07','school:M13'],
 timing:['popCup:M09 apex:Q177'],action:['split:M21'],
 track:['walkers:B23 occlude:Q043','ribbonTrack:Q045','cable:Q129 stereo:Q067'],
 relative:['cart:M25','rim:B15'],spatial:['crane:Q068','overlap:MX04A'],
 pose:['flip:M29 turn:Q011','longPose:Q021'],
 camera:['signcam:CAM-055','tracks:CAM-065'],
 structure:['edgeWalk:B31 fanGrid:M33','plates:Q003 stack:Q009'],
 reading:['liftID:M37 slit:Q037'],
 rebuild:['train:N03']
}
const broad=['seat','ribbonTrack','longPose','train']


const examples=(rows,id)=>rows.map(row=>row.split(' ').map(token=>{
 const [art,key]=token.split(':')
 if((index.tag[key]||'rebuild')!==id)throw Error('Map category mismatch '+key)
 const [url,name,attr]=destinations(key)
 const caption=nxNames[key][slot],code=(id==='rebuild'?'3D-':'')+key
 return {art,key,url,name,attr,caption,code,span:broad.includes(art)?2:1}
}))
for(const style of [studies,medium,phone])for(const [id,rows]of Object.entries(style))style[id]=examples(rows,id)
const wideGrid=['timing.direction.pace','track','grouping.action.relative.spatial','pose.camera','structure+reading.rebuild']
const tallGrid=['direction.pace','timing.relative','track.grouping','pose.camera','structure.spatial','reading.action.rebuild']
const weight=str=>str.split(/[.+]/).reduce((n,id)=>n+group[id].n,0)
const parts=(arr,extent,get,doIt)=>{
 let prev=0,amount=arr.reduce((n,x)=>n+get(x),0)
 for(const part of arr){
   const next=prev+get(part)
   doIt(part,prev*extent/amount,(next-prev)*extent/amount)
   prev=next
 }
}
const rnd=n=>Math.round(n*100)/100
const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
const family='DM,"DM Sans","PingFang SC",system-ui,Arial,sans-serif'
const measure=(s,fs,wt)=>{ctx.font=wt+' '+fs+'px '+family;return ctx.measureText(s).width}
function chart(W,H,print=false){
 const mobile=!print&&W<885
 const style=mobile?(W<530?phone:medium):studies
 const pad=print?3:Math.max(1.8,Math.min(3,W*.0022)),gutter=print?1.1:Math.max(.65,Math.min(1,W*.00083))
 const fonts=print?19.5:Math.min(18,Math.max(mobile?12.8:13.5,W*(mobile?.0215:.0127)))
 const labelEdge=print?9:Math.min(9,Math.max(4,W*.0064))
 const result=[]
 function area(id,x,y,w,h){
    x+=pad;y+=pad;w-=2*pad;h-=2*pad
    const meta=group[id]
    const [color,pen]=ink[id],cells=[]
    let fs=fonts
    if(id==='reading'){
       if(slot===1&&w>128)fs=Math.min(fs,(w-2*labelEdge)/8.97)
       if(slot===0&&w>83)fs=Math.min(fs,(w-2*labelEdge)/6.62)
    }
    const names=[meta.title,mini[id][slot],tiny[id]?.[slot]].filter(Boolean)
    if(id==='pace'&&!mobile&&h<68)names.shift()
    if(slot===0&&!mobile){
       const room=(w-2*labelEdge-.7)/(measure(meta.title,100,630)/100+measure(String(meta.n),100,500)/100+1.57)
       if(room>=Math.max(12.5,fonts*.9))fs=Math.min(fs,room)
    }
    const info=st=>[st,measure(st,fs,630),measure(String(meta.n),fs,500)]
    let text
    while(!text){
       text=names.map(info).find(([,a,b])=>a+b+fs*1.55+labelEdge*2<=w)
       if(!text&&fs>9)fs-=.25
       else if(!text)text=info(names.at(-1))
    }
    const [name,nameW,nW]=text, headH=rnd(fs*1.79),headW=rnd(nameW+nW+fs*1.55)
    const rows=style[id]
    const free=Math.max(0,headH+labelEdge-2)
    const baseH=(h-free)/rows.length
    rows.forEach((row,j)=>{
       const top=j?free+baseH*j:0
       const rowH=baseH+(j?0:free)
       parts(row,w,z=>z.span,(entry,left,width)=>{
          const x=left+(left?gutter:0),y=top+(top?gutter:0)
          const cw=width-(left?gutter:0)-(left+width<w-.1?gutter:0)
          const ch=rowH-(top?gutter:0)-(j===rows.length-1?0:gutter)
          const under=j===0&&left<headW+labelEdge-2
          const head=under?Math.min(ch*.62,headH+labelEdge+1):0
          cells.push({...entry,x:rnd(x),y:rnd(y),w:rnd(cw),h:rnd(ch),head:rnd(head)})
       })
    })
    result.push({...meta,x:rnd(x),y:rnd(y),w:rnd(w),h:rnd(h),color,pen,cells,fs:rnd(fs),labelEdge:rnd(labelEdge),headH,headW,name,nameW:rnd(nameW),nW:rnd(nW)})
 }
 const A=mobile?H:W,B=mobile?W:H
 parts(mobile?tallGrid:wideGrid,A,weight,(section,offset,length)=>{
    parts(section.split('.'),B,weight,(sub,pos,span)=>{
       parts(sub.split('+'),length,weight,(id,start,width)=>{
          if(mobile)area(id,pos,start+offset,span,width)
          else area(id,offset+start,pos,width,span)
       })
    })
 })
 return result
}
function picture(item,cell,animated=true){
 const width=cell.span*160,px=cell.w/width,py=(cell.h-cell.head)/100
 let sx=Math.min(px,py*1.22),sy=Math.min(py,px*1.28)
 if(['gearPress','turn','rotor','driftbox','rot3d','monowalk','edgeWalk','fanGrid','plates','mirror','rim','holes','orbit','lockcam'].includes(cell.art)){
   sx=sy=Math.min(py,px*(['gearPress','turn','rotor','fanGrid'].includes(cell.art)?1.35:1.05))
 }
 if(['plates','stack','mirror','edgeWalk'].includes(cell.art)&&py>px*1.48){
   sx=px*1.05;sy=Math.min(py*.95,px*1.38)
 }
 if(cell.art==='edgeWalk')sy=Math.min(py,px*1.64)
 if(cell.art==='train'&&cell.w>3.6*(cell.h-cell.head)){sx=px;sy=py*1.11}
 if(cell.art==='rim')sx=sy=Math.min(px*.98,py)
 if(cell.art==='train'&&cell.w<110)sx=sy=Math.min(px*2.18,py)
 if(cell.art==='relay'){sx=px;sy=Math.min(py,px*1.15)}
 if(cell.art==='cart')sx=Math.min(px,py*1.12)
 const aspect=cell.art==='train'?rnd(cell.w/(sx*width)):cell.art==='relay'?Math.max(.25,Math.min(1,rnd(sy/sx))):1
 const raw=motionIllustration(cell.art,animated,aspect)
 const art=raw.replaceAll('var(--tint)',item.color).replaceAll('var(--ink)',item.pen)
 const dx=rnd((cell.w-width*sx)/2),dy=rnd(cell.head+(cell.h-cell.head-sy*100)/2)
 return `<g transform="translate(${dx} ${dy}) scale(${sx.toFixed(5)} ${sy.toFixed(5)})">${art}</g>`
}

const desc=item=>item.title+' · '+item.n+' · '+item.why
const prompt=cell=>cell.code+' · '+cell.caption+' · '+cell.name
const tile=({x,y,w,h})=>`left:${x}px;top:${y}px;width:${w}px;height:${h}px`
function html(m){
 const body=m.cells.map((cell,i)=>{
   const caption=esc(prompt(cell)),key=esc(cell.key)
   return `<a class="nf-example" data-example="${key}" data-study="${cell.art}" href="${esc(cell.url)}" ${cell.attr} aria-label="${caption}" data-hint="${esc(cell.code+' · '+cell.caption)}" style="${tile(cell)};--wash:${[.035,0,.052,.008,.025][i%5]}">
     <svg aria-hidden="true" focusable="false" viewBox="0 0 ${cell.w} ${cell.h}" preserveAspectRatio="none">${picture(m,cell)}</svg></a>`
 }).join('')
 return `<div class="nf-family" style="${tile(m)};--color:${m.color};--pen:${m.pen};--edge:${m.labelEdge}px;--size:${m.fs}px" data-family="${m.id}">
   <button class="nf-label${m.id==='rebuild'?'':' tile'}" type="button" ${m.id==='rebuild'?'data-mesh="all"':'data-cue="'+m.id+'"'} data-show-cue="${m.id}" data-hint="${esc(m.why)}" aria-label="${esc(desc(m))}"><span>${esc(m.name)}</span><b>${m.n}</b></button>
   ${body}</div>`
}
const linkRoot='https://dangxingyu.github.io/noisybench/'
const title=L('NoisyBench · Motion perception','NoisyBench · 运动感知任务图')
const blurb=L(groups.length+' task groups · '+main.length+' inputs · '+selected3d.length+' reconstructions · '+descriptionCount+' descriptions',groups.length+' 组题 · '+main.length+' 次作答 · 另有 '+selected3d.length+' 项重建 · '+descriptionCount+' 道场景描述')
function exportGraphic(animated=false){
 const W=1640,H=635,mx=38,my=105,bottom=65
 const list=chart(W,H,true)
 const text=(x,y,s,size,weight,color='#151924',extra='')=>`<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${color}" ${extra}>${esc(s)}</text>`
 const panels=list.map(m=>{
   const content=m.cells.map((c,i)=>{
     const path=esc(new URL(c.url,linkRoot).href)
     return `<a href="${path}" target="_blank"><title>${esc(prompt(c))}</title><svg x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" overflow="hidden"><rect width="100%" height="100%" fill="${m.color}"/><rect width="100%" height="100%" fill="#fff" opacity="${[.035,0,.052,.008,.025][i%5]}"/><rect width="100%" height="100%" fill="url(#screen)"/>${picture(m,c,animated)}</svg></a>`
   }).join('')
   const e=m.labelEdge,pos=m.fs*.58,baseline=m.fs*1.23
   const chip=`<g transform="translate(${e} ${e})"><rect width="${m.headW}" height="${m.headH}" rx="${m.headH/2}" fill="white"/>
    ${text(pos,baseline,m.name,m.fs,650,m.pen,`textLength="${m.nameW}" lengthAdjust="spacingAndGlyphs"`)}
    ${text(m.headW-pos,baseline,String(m.n),m.fs,500,m.pen,'text-anchor="end"')}</g>`
   return `<g id="${m.id}" transform="translate(${m.x} ${m.y})"><title>${esc(desc(m))}</title>
     <clipPath id="shape-${m.id}"><rect width="${m.w}" height="${m.h}" rx="12"/></clipPath><g clip-path="url(#shape-${m.id})">${content}${chip}</g></g>`
 }).join('')
 const width=W+2*mx,height=H+my+bottom
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="'DM Sans','PingFang SC','Microsoft YaHei',Arial,sans-serif" role="img">
 <title>${title}</title><desc>${blurb}</desc>
 <defs><pattern id="screen" width="7.7" height="7.7" patternUnits="userSpaceOnUse"><circle cx="3.85" cy="3.85" r=".82" fill="#fff" opacity=".27"/></pattern></defs>
 <rect width="100%" height="100%" fill="white"/>
 ${text(mx+3,68,title,40,650)}
 ${text(mx+W-4,67,blurb,21,500,'#333b48','text-anchor="end"')}
 <g transform="translate(${mx} ${my})">${panels}</g>
 ${text(mx+3,height-24,L('Areas show task counts. Each diagram illustrates one example.','色块面积表示题量，每幅小图对应一道例题。'),19,500,'#495160')}
 <a href="${linkRoot.replaceAll('&','&amp;')}#map" target="_blank">${text(mx+W-4,height-24,'dangxingyu.github.io/noisybench',19,530,'#34435a','text-anchor="end"')}</a></svg>`
}
async function download(kind){
 const out=document.getElementById('nf-status')
 out.textContent=L('Preparing the image…','正在生成图片…')
 const data=exportGraphic(kind==="motion"),blob=new Blob([data],{type:'image/svg+xml;charset=utf-8'})
 const src=URL.createObjectURL(blob),link=document.createElement('a')
 let dest=src
 try{
   if(kind==='png'){
     const img=new Image()
     img.src=src
     await img.decode()
     const c=document.createElement('canvas')
     c.width=img.naturalWidth*2;c.height=img.naturalHeight*2
     c.getContext('2d').drawImage(img,0,0,c.width,c.height)
     const png=await new Promise(resolve=>c.toBlob(resolve,'image/png'))
     if(!png)throw Error('Unsupported PNG encoder')
     dest=URL.createObjectURL(png)
   }
   link.href=dest;link.download='NoisyBench-Task-Map-'+lang+(kind==='motion'?'-animated.svg':'.'+kind)
   document.body.append(link);link.click();link.remove()
   out.textContent=''
 }catch(e){
   out.textContent=L('Image export failed. Try the SVG file.','图片导出失败，请改试 SVG。')
 }finally{setTimeout(()=>{URL.revokeObjectURL(src);if(src!==dest)URL.revokeObjectURL(dest)},30000)}
}
 panel.className='nf-figure'
 panel.innerHTML=`<div role="group" aria-label="${esc(title)}" class="nf-stage"></div>
 <div class="nf-key">
  <div class="nf-legend"><span>${L('Area shows group count. Select a diagram to open a task.','面积按题组数分配，点击小图看题。')}</span>
   <div class="nf-other"><span>${L('Separate','另计')}</span><button type="button" data-mesh="all">${selected3d.length} ${L('reconstructions','项重建')}</button>
   <span aria-hidden="true">·</span><a href="${esc(query+'set=qa#tasks')}" data-go="qa">${descriptionCount} ${L('scene descriptions','道场景描述')}</a></div>
  </div>
  <div class="nf-tools"><button id="nf-play" type="button"><i aria-hidden="true"></i><span></span></button>
  <button type="button" id="nf-list" aria-expanded="false" aria-controls="nf-directory">${L('Task index','展开题表')}</button>
  <div class="nf-download"><button type="button" data-export="png" aria-label="${L('Download the map as a PNG','下载 PNG 图片')}">PNG</button><button type="button" data-export="svg" aria-label="${L('Download the editable SVG','下载静态 SVG')}">SVG</button><button type="button" data-export="motion" aria-label="${L('Download the animated SVG','下载动态 SVG')}">${L('Animated SVG','动态 SVG')}</button></div></div>

 </div><span id="nf-status" role="status"></span><div class="nf-hint" aria-hidden="true" hidden></div>`

 const stage=$('.nf-stage',panel),hint=$('.nf-hint',panel)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const play=$('#nf-play')
 let running=!reduced.matches,onScreen=false,playing=false,elapsed=0
 const clockNodes=()=>stage.querySelectorAll('.nf-example > svg')
 function setClock(fresh=false){
   const live=running&&onScreen&&!document.hidden
   if(fresh||live!==playing){
     for(const svg of clockNodes()){
       if(typeof svg.pauseAnimations!=='function')continue
       if(fresh)svg.setCurrentTime(elapsed)
       if(live)svg.unpauseAnimations()
       else svg.pauseAnimations()
     }
     playing=live
   }
   play.classList.toggle('nf-running',running)
   $('span',play).textContent=running?L('Pause','暂停动画'):L('Play','播放动画')
   play.setAttribute('aria-label',running?L('Pause task animations','暂停题图动画'):L('Play task animations','播放题图动画'))
 }
 play.onclick=()=>{running=!running;setClock()}
 reduced.addEventListener('change',()=>{running=!reduced.matches;setClock()})
 document.addEventListener('visibilitychange',()=>setClock())

 let old=0
 function scale(){
   const w=stage.clientWidth
   if(w<64)return
   const h=w>=885?Math.round(Math.max(502,.436*w)):w>=530?Math.round(Math.max(840,w*1.20)):Math.round(Math.max(810,2.10*w))
   const key=w+'x'+h
   if(key===old)return
   const target=document.activeElement?.closest('.nf-example,.nf-label')
   elapsed=$('.nf-example>svg',stage)?.getCurrentTime?.()||0
   old=key
   stage.style.height=h+'px'
   stage.innerHTML=chart(w,h).map(html).join('')
   setClock(true)
   if(target){
     const k=target.dataset.example
     $(k?'[data-example="'+k+'"]':'[data-show-cue="'+target.dataset.showCue+'"]',stage)?.focus({preventScroll:true})
   }
 }
 new IntersectionObserver(es=>{
   onScreen=es.at(-1).isIntersecting
   setClock()
 }).observe(stage)
 const geometry=new ResizeObserver(scale)
 geometry.observe(stage)
 window.addEventListener('resize',scale,{passive:true})
 document.fonts.ready.then(()=>{old=0;scale()})
 const close=()=>{hint.hidden=true}
 function show(e){
   if(e.pointerType==='touch'||!matchMedia('(hover:hover)').matches&&e.type!=='focusin')return close()
   const a=e.target.closest('[data-hint]')
   if(!a||e.type==='focusin'&&!a.matches(':focus-visible'))return close()
   const r=a.getBoundingClientRect(),x=e.clientX??r.left+r.width/2,y=e.clientY??r.bottom
   if(hint.textContent!==a.dataset.hint)hint.textContent=a.dataset.hint
   hint.hidden=false
   hint.style.left=Math.max(9,Math.min(x+14,innerWidth-hint.offsetWidth-9))+'px'
   hint.style.top=(y+23+hint.offsetHeight>innerHeight?Math.max(6,y-hint.offsetHeight-11):y+17)+'px'
 }
 stage.addEventListener('pointermove',show)
 stage.addEventListener('focusin',show)
 for(const k of ['pointerleave','focusout','click','keydown'])stage.addEventListener(k,close)
 window.addEventListener('scroll',close,{passive:true})
 // Group counts are computed from the live questions, not the underlying variants.
 const tiers={basic:L('Basic','基础'),cartoon:L('Cartoon','卡通'),detailed:L('Detailed','完整场景')}
 const indexButton=$('#nf-list')
 const tierCols=Object.keys(tiers)
 const column=items=>tierCols.map(id=>items.filter(q=>q.tier===id))
 const count=items=>'<span>'+items.length+'</span>'
 const labels=Object.values(tiers).map(t=>'<span>'+t+'</span>').join('')
 const qLink=q=>{
   const [url,,attr]=destinations(q.id)
   const n=main.filter(v=>v.group===q.group).length
   return `<a href="${esc(url)}" ${attr}><code>${esc(q.id)}</code><span>${esc(nxNames[q.id][slot])}${n>1?' <small>×'+n+'</small>':''}</span></a>`
 }
 // Repetitions of an identical prompt share a caption, never a score.
 const listLinks=items=>{
   const batches=new Map()
   for(const q of items){
     const key=JSON.stringify([q.question,nxNames[q.id]])
     if(!batches.has(key))batches.set(key,[])
     batches.get(key).push(q)
   }
   return [...batches.values()].map(qs=>{
     if(qs.length===1)return qLink(qs[0])
     const title=esc(nxNames[qs[0].id][slot])
     const refs=qs.map(q=>{
       const [url,,attr]=destinations(q.id)
       return `<a href="${esc(url)}" ${attr} aria-label="${esc(q.id)} · ${title}"><code>${esc(q.id)}</code></a>`
     }).join('')
     return `<div class="nf-siblings"><span>${title}</span><div>${refs}</div></div>`
   }).join('')
 }
 const rows=motionTaxonomy.map(([id,,,,,,,facets])=>{
   const items=groups.filter(q=>q.cue===id),parts=column(items)
   const fold=facets.map(f=>{
     const qs=items.filter(q=>q.facet===f)
     return qs.length?`<div><h4>${esc(f[slot])} <span>${qs.length}</span></h4>${listLinks(qs)}</div>`:''
   }).join('')
   return `<details class="nf-row" data-family-index="${id}" style="--pigment:${ink[id][1]};--swatch:${ink[id][0]}"><summary class="nf-grid"><strong>${esc(group[id].title)}</strong>${parts.map(count).join('')}${count(items)}</summary>
    <div class="nf-fold">${fold}</div></details>`
 }).join('')


 const meshRows=selected3d.map(key=>{
   const [link,name,attr]=destinations(key)
   return `<a href="${esc(link)}" ${attr}><code>3D-${key}</code>${esc(name.split(' · ')[0])}</a>`
 }).join('')
 panel.insertAdjacentHTML('beforeend',`<section id="nf-directory" hidden aria-label="${L('Task index','题表')}">
  <div class="nf-grid nf-total"><strong>${L('Task groups','题组')}</strong>${labels}<span>${L('Total','合计')}</span></div>
  ${rows}
  <div class="nf-grid nf-sum"><strong>${L('All groups','全部题组')}</strong>${column(groups).map(count).join('')}${count(groups)}</div>
  <p>${L('Groups are counted once by their primary skill. A ×4 marks four variants of the same task, giving '+main.length+' inputs in all.','每组按主要考查能力只计一次。×4 表示同组有四个变体，共 '+main.length+' 次作答。')} <a download href="task-map.csv">${L('Download task groups (CSV)','下载分类表 (CSV)')}</a></p>
  <details id="nf-world"><summary>${L('3D reconstruction · '+selected3d.length+' separate tasks','三维重建 · 另计 '+selected3d.length+' 项')}</summary>
  <nav aria-label="${L('Reconstruction scenes','重建场景')}">${meshRows}</nav>
  <div id="nf-instructions" tabindex="-1"></div></details>
 </section>`)
 const directory=$('#nf-directory'),world=$('#nf-world'),instructions=$('#nf-instructions')
 function revealIndex(open){
   directory.hidden=!open
   indexButton.setAttribute('aria-expanded',String(open))
   indexButton.textContent=open?L('Hide index','收起题表'):L('Task index','展开题表')
 }
 function mesh(id,navigate){
   revealIndex(true);world.open=true
   const key=selected3d.includes(id)?id:'R04'
   const desc=L('Recover a moving 3D mesh from the noise clip and camera calibration. Check it from held-out views.','利用噪声视频和相机标定恢复动态网格，再从留出视角检查重建结果。')
   const ref=main.find(q=>q.scene===key&&q.format==='boxes')||main.find(q=>q.scene===key)
   for(const a of world.querySelectorAll('nav a'))a.setAttribute('aria-current',String(a.dataset.mesh===key))
   instructions.innerHTML=`<h4>3D-${key} · ${esc(nxNames[key][slot])}</h4><p>${desc}</p>
   <pre>python fetch.py reconstruction
python bench.py export 3D-${key} runs/${key.toLowerCase()}</pre>
   <a href="https://github.com/dangxingyu/noisybench/blob/main/docs/reconstruction.md">${L('Inputs and scoring','输入与计分')}</a>
   ${ref?' <a data-question="'+ref.id+'" href="'+esc(query+'q='+ref.id+'#tasks')+'">'+L('Explore this scene in the main set','在主卷查看同场景')+'</a>':''}`
   if(navigate){instructions.focus({preventScroll:true});world.scrollIntoView({block:'center'})}
 }
 indexButton.onclick=()=>{revealIndex(directory.hidden);if(!directory.hidden)indexButton.scrollIntoView({block:'start'})}
 world.addEventListener('toggle',()=>{if(world.open&&!instructions.innerHTML)mesh('R04',false)})
 panel.addEventListener('click',event=>{
   const button=event.target.closest('[data-export],[data-mesh]')
   if(!button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return
   event.preventDefault()
   if(button.dataset.export)download(button.dataset.export)
   if(button.dataset.mesh)mesh(button.dataset.mesh,true)
 })
 const id=new URLSearchParams(location.search).get('mesh')
 if(selected3d.includes(id)&&location.hash==='#map')window.addEventListener('load',()=>requestAnimationFrame(()=>requestAnimationFrame(()=>mesh(id,true))),{once:true})
 scale()
}
