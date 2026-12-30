/* One clock for the carrier, the reference movie, frame annotations and path candidates. */
function makePlayer(t,viewChange,highlightFrame){
 const $=s=>document.querySelector(s), stage=$('.stage'), box=$('#player'), surface=$('#surface')
 const v=$('#motion'), plane=$('#carrier'), mark=$('#mark'), paths=$('#paths')
 const player=$('#play'), load=$('#load'), open=$('#source'), slider=$('#scrub'), speed=$('#speed')
 const output=$('#frame'), overlay=$('#toggle'), marked=$('#marked'), views=$('#views')
 const url='https://github.com/dangxingyu/noisybench/releases/download/web-v50/'
 const fps=60
 let q,f,arm,urlMp4,lo=0,hi=0,frame=0,epoch=0,version=0,raf=0,videoID,timeout,abort
 let active=false,didStart=false,playing=false,requested=false,ready=false,mode='',failure=false,showLabels=false,wasPlaying=false
 let raw,image,pixels,pal,cellW,cellH,lookup,ras,desired=null,waiting=0
 const clamp=n=>Math.max(lo,Math.min(hi,Math.round(n)))
 const origin=()=>q?.time_origin||0
 const stamp=n=>n-origin()
 const name=k=>({dynamic:t('Dynamic','动态噪声'),fixed:t('Fixed','固定噪声'),rgb:'RGB',sparse:t('Point lights','光点')})[k]
 function pathFrame(n){
  if(paths.hidden)return
  const p=paths.getContext('2d'), times=q.path_frames, r=paths.height/4
  p.fillStyle='#f6f8fb';p.fillRect(0,0,paths.width,paths.height)
  let i=0;while(i+1<times.length&&n>=times[i+1])i++
  q.paths.forEach((points,j)=>{
   const cx=r+2*r*(j%2),cy=r+2*r*Math.floor(j/2)
   const coords=points.map(([x,y])=>[cx+r*.81*x,cy-r*.81*y])
   const a=coords[i],b=coords[i+1]||a,u=(n-times[i])/((times[i+1]||times[i]+1)-times[i])
   const now=[a[0]+u*(b[0]-a[0]),a[1]+u*(b[1]-a[1])]
   function stroke(line,color,width){
    p.beginPath();line.forEach(([x,y],idx)=>idx?p.lineTo(x,y):p.moveTo(x,y))
    p.lineWidth=width;p.lineCap='round';p.lineJoin='round';p.strokeStyle=color;p.stroke()
   }
   p.strokeStyle='#c2cad6';p.lineWidth=2;p.strokeRect(cx-r+1,cy-r+1,r*2-2,r*2-2)
   stroke([[cx-.83*r,cy],[cx+.83*r,cy]],'#d3dbe4',2)
   stroke([[cx,cy-.83*r],[cx,cy+.83*r]],'#d3dbe4',2)
   p.font='bold 34px sans-serif';p.fillStyle='#1a2330';p.fillText('ABCD'[j],cx-r+16,cy-r+42)
   stroke(coords,'#a4b0c3',4)
   stroke([...coords.slice(0,i+1),now],'#1e52db',4.5)
   p.beginPath();p.arc(cx,cy,10,0,2*Math.PI);p.strokeStyle='#132235';p.lineWidth=2;p.stroke()
   p.beginPath();p.arc(...now,6.2,0,2*Math.PI);p.fillStyle='#1e52db';p.fill()
  })
 }
 function annotation(n){
  n=stamp(n)
  if(!showLabels||!['boxes','point_track'].includes(q.format)){mark.hidden=true;return}
  const p=mark.getContext('2d')
  mark.hidden=false;p.clearRect(0,0,mark.width,mark.height)
  const times=q.context.frames||q.context.measurement_frames,i=times.indexOf(n)
  if(i<0&&n!==q.context.seed_frame)return
  const a=i<0?q.context.seed_box_xyxy:q.value[i]
  if(!a)return
  const hidden=q.format==='boxes'?!a[2]&&!a[3]:!a[2]
  if(hidden){
   p.fillStyle='rgba(18,27,42,.88)';p.fillRect(9,10,86,27)
   p.font='bold 14px sans-serif';p.fillStyle='white';p.fillText('Hidden',20,29);return
  }
  for(const width of [4,2]){
   p.lineWidth=width;p.strokeStyle=width===4?'#13233b':'#ffcf27'
   if(q.format==='boxes')p.strokeRect(a[0],a[1],a[2]-a[0],a[3]-a[1])
   else {p.beginPath();p.arc(a[0]*f.width,a[1]*f.height,7,0,Math.PI*2);p.stroke()}
  }
 }
 function paint(n){
  frame=clamp(n)
  if(mode==='bits'&&raw){
   const start=frame*cellW*cellH/8
   for(let k=start,e=start+cellW*cellH/8,w=0;k<e;k++){
    const idx=raw[k]*8
    for(let j=0;j<8;j++)pixels[w++]=lookup[idx+j]
   }
   ras.putImageData(image,0,0)
  }
  slider.value=String(stamp(frame))
  output.value=String(stamp(frame)).padStart(String(stamp(hi)).length,'0')+' / '+stamp(hi)
  pathFrame(frame);annotation(frame)
  if($('#raw').open)highlightFrame(stamp(frame))
 }
 function warn(message=''){load.hidden=!message;load.textContent=message}
 function busy(on){
  clearTimeout(waiting)
  if(failure)return
  if(!on)warn()
  else waiting=setTimeout(()=>warn(t('Loading clip…','正在加载片段…')),520)
 }
 function state(run){
  playing=run
  box.classList.toggle('playing',run)
  overlay.hidden=didStart||run
  player.setAttribute('aria-label',run?t('Pause','暂停'):t('Play','播放'))
 }
 function pause(){
  v.pause()
  if(videoID!=null&&v.cancelVideoFrameCallback)v.cancelVideoFrameCallback(videoID)
  cancelAnimationFrame(raf);raf=0;videoID=null
  requested=false;state(false)
 }
 function finish(){
  pause()
  if(mode==='video')setVideo(hi)
  paint(hi);didStart=false;state(false)
 }
 function err(){
  clearTimeout(waiting);clearTimeout(timeout)
  pause();ready=false;failure=true;didStart=false;state(false)
  warn(t('Clip unavailable. Press play to retry or open the video below.','片段加载失败。按播放键重试，或使用下方视频链接。'))
 }
 function setVideo(n){
  desired=n
  if(v.readyState>0){
   const where=(n+.20)/fps
   if(Math.abs(v.currentTime-where)>.002){v.currentTime=where}
   desired=null
  }
 }
 function seek(n){
  pause();didStart=true;state(false)
  n=clamp(n)
  if(!active)activate()
  if(mode==='video')setVideo(n)
  paint(n)
 }
 function filmTick(gen,sec){
  if(gen!==version||!playing||mode!=='video')return
  const n=Math.round(sec*fps)
  if(n>=hi){finish();return}
  if(n>=lo&&n!==frame)paint(n)
  if(v.requestVideoFrameCallback)videoID=v.requestVideoFrameCallback((now,meta)=>filmTick(gen,meta.mediaTime))
  else raf=requestAnimationFrame(()=>filmTick(gen,v.currentTime))
 }
 function bitTick(ts){
  if(!playing||mode!=='bits')return
  const n=Math.floor((ts-epoch)*fps*Number(speed.value)/1000+.00001)
  if(n>=hi){finish();return}
  if(n!==frame&&n>=lo)paint(n)
  raf=requestAnimationFrame(bitTick)
 }
 function play(){
  if(failure){choose(q,arm,frame,true);return}
  if(!active)activate()
  if(!ready){requested=true;busy(true);return}
  if(frame>=hi){if(mode==='video')setVideo(lo);paint(lo)}
  didStart=true;requested=false;state(true)
  if(mode==='bits'){epoch=performance.now()-frame*1000/fps/Number(speed.value);raf=requestAnimationFrame(bitTick)}
  else{
   const gen=version
   if(Math.abs(v.currentTime*fps-frame)>1.5)setVideo(frame)
   v.playbackRate=Number(speed.value)
   v.play().then(()=>{if(gen===version&&playing)filmTick(gen,frame/fps)}).catch(e=>{if(gen===version&&e.name!=='AbortError')err()})
  }
 }
 function toggle(){if(playing||requested)pause();else play()}
 function loaded(){
  if(ready)return
  clearTimeout(timeout);busy(false);ready=true;failure=false
  if(requested)play()
 }
 function mp4(gen){
  if(gen!==version)return
  mode='video';plane.hidden=true;v.hidden=false;raw=null
  v.src=urlMp4
  v.onloadedmetadata=()=>{
   if(gen!==version)return
   if(Math.abs(v.duration*fps-f.frames)>.75){err();return}
   v.playbackRate=Number(speed.value)
   if(frame>0||desired!=null)setVideo(desired??frame)
  }
  v.onloadeddata=()=>{if(gen===version)loaded()}
  v.oncanplay=()=>{if(gen===version){loaded();busy(false)}}
  v.onwaiting=()=>{if(gen===version&&playing)busy(true)}
  v.onplaying=()=>{if(gen===version)busy(false)}
  v.onended=()=>{if(gen===version&&playing)finish()}
  v.onerror=()=>{if(gen===version)err()}
  v.preload='auto';v.load()
 }
 async function bits(s,gen){
  const cancel=abort=new AbortController()
  timeout=setTimeout(()=>cancel.abort(),18000)
  try{
   const res=await fetch('bits/'+s.bits,{signal:cancel.signal})
   if(!res.ok)throw new Error()
   const buf=await res.arrayBuffer()
   if(buf.byteLength!==s.length||buf.byteLength!==f.frames*f.width*f.height/f.scale/f.scale/8)throw new Error()
   if(crypto.subtle){
    const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',buf))].map(x=>x.toString(16).padStart(2,'0')).join('')
    if(hash!==s.hash)throw new Error()
   }
   if(gen!==version)return
   raw=new Uint8Array(buf);cellW=f.width/f.scale;cellH=f.height/f.scale
   plane.width=cellW;plane.height=cellH
   ras=plane.getContext('2d',{alpha:false})
   image=ras.createImageData(cellW,cellH);pixels=new Uint32Array(image.data.buffer)
   pal=f.tones.map(x=>0xff000000|x<<16|x<<8|x)
   lookup=Uint32Array.from({length:2048},(_,a)=>pal[(a>>3)>>(7-a%8)&1])
   mode='bits';paint(frame);plane.hidden=false;v.hidden=true;loaded()
  }catch(e){if(gen===version){clearTimeout(timeout);mp4(gen)}}
 }
 function activate(){
  if(!q||active)return
  active=true;busy(true)
  const s=f.src[arm]
  if(s.bits&&location.protocol!=='file:')bits(s,version)
  else mp4(version)
 }

 function rasterStyle(){
  if(!f)return
  const ratio=surface.getBoundingClientRect().width*(devicePixelRatio||1)/f.width
  plane.style.imageRendering=ratio*f.scale>=1?'pixelated':'auto'
  v.style.imageRendering=ratio>=1&&f.tones&&arm!=='rgb'?'pixelated':'auto'
 }
 function choose(item,s='dynamic',n,run=false,remember=false){
  const oldLabels=showLabels
  version++;pause();clearTimeout(timeout);clearTimeout(waiting);abort?.abort()
  v.oncanplay=v.onloadeddata=v.onloadedmetadata=v.onended=v.onwaiting=v.onplaying=v.onerror=null
  v.removeAttribute('src');v.load();v.hidden=true;plane.hidden=true
  q=item;f=FILMS[q.take];arm=f.src[s]?s:f.src.dynamic?'dynamic':'sparse'
  mode='';failure=false;ready=false;requested=run;active=false;desired=null;didStart=n!==undefined
  raw=null;pixels=null;image=null;warn();state(false)
  lo=q.interval?.[0]??0;hi=q.interval?.[1]??f.frames-1
  slider.min=stamp(lo);slider.max=stamp(hi)
  const source=f.src[arm]
  urlMp4=(window.LOCAL_CLIPS||source.local?'media/':url)+source.v
  open.textContent=q.interval?t('Full recording','完整源视频'):t('Open video','打开视频')
  open.href=urlMp4
  box.classList.toggle('camera',!!q.paths);paths.hidden=!q.paths
  box.style.setProperty('--aspect',f.width/f.height)
  box.style.setProperty('--share',f.width/(f.width+f.height))
  mark.width=f.width;mark.height=f.height;mark.hidden=true
  marked.hidden=!['boxes','point_track'].includes(q.format)
  showLabels=remember&&oldLabels&&!marked.hidden
  marked.textContent=t('Mark scored frames','标出计分帧')
  marked.setAttribute('aria-pressed',String(showLabels))
  views.replaceChildren()
  for(const key of ['dynamic','fixed','rgb','sparse'])if(f.src[key]){
   const b=document.createElement('button');b.textContent=name(key);b.dataset.view=key;b.setAttribute('aria-pressed',String(key===arm))
   if(key==='sparse'){b.disabled=true}
   b.onclick=()=>{
    if(key!==arm){choose(q,key,frame,playing||requested,true);viewChange(key)
     views.querySelector('[data-view="'+key+'"]')?.focus({preventScroll:true})
    }
   }
   views.append(b)
  }
  $('#dimensions').textContent=f.width+' × '+f.height+' · 60 fps · '+((hi-lo+1)/fps).toFixed(2)+' s'+(q.time_origin!=null?t(' · Source ',' · 源视频 ')+lo+'–'+hi:q.interval?' · '+lo+'–'+hi:'')
  paint(n??lo);rasterStyle()
  const bounds=stage.getBoundingClientRect()
  if(run||bounds.bottom>-120&&bounds.top<innerHeight+180)activate()
 }
 function markFrame(n){
  if(!marked.hidden){showLabels=true;marked.setAttribute('aria-pressed','true')}
  seek(n+origin())
 }
 const near=new IntersectionObserver(([entry])=>{if(entry.isIntersecting)activate();else if(playing||requested)pause()},{rootMargin:'220px 0px'})
 near.observe(stage);new ResizeObserver(rasterStyle).observe(surface)
 slider.addEventListener('input',()=>seek(Number(slider.value)+origin()))
 player.onclick=toggle;stage.onclick=toggle
 $('#back').onclick=()=>seek(frame-1);$('#next').onclick=()=>seek(frame+1)
 speed.onchange=()=>{
  v.playbackRate=Number(speed.value)
  if(playing&&mode==='bits')epoch=performance.now()-frame*1000/fps/Number(speed.value)
 }
 marked.onclick=()=>{
  showLabels=!showLabels;marked.setAttribute('aria-pressed',String(showLabels))
  annotation(frame)
  if(showLabels&&mark.hidden===false){
   const times=q.context.frames||q.context.measurement_frames
   const now=stamp(frame)
   if(!times.includes(now)&&q.context.seed_frame!==now)seek(origin()+times.reduce((a,b)=>Math.abs(a-now)<Math.abs(b-now)?a:b))
  }
 }
 $('#wide').onclick=async()=>{
  if(document.fullscreenElement){await document.exitFullscreen();return}
  if(!box.classList.contains('expanded')&&box.requestFullscreen){
   try{await box.requestFullscreen();return}catch(e){}
  }
  box.classList.toggle('expanded')
 }
 box.addEventListener('keydown',e=>{
  if(e.target===speed||e.target===slider)return
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){seek(frame+(e.key==='ArrowRight'?1:-1));e.preventDefault()}
 })
 document.addEventListener('keydown',e=>{if(e.key==='Escape')box.classList.remove('expanded')})
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
 return {choose,seek,markFrame,pause,get frame(){return stamp(frame)},get view(){return arm},get mode(){return mode},get ready(){return ready}}
}
