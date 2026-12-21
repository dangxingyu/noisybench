/* NoisyBench • Intro. Timing engine from scroll-essays. */
;(()=>{
'use strict';
// A unit of t is one transition. Distance and playback time have independent budgets.
const clamp = (x) => Math.min(1, Math.max(0, x));
const mix = (a, b, u) => a + (b - a) * u;
const smooth = (x) => {
  const u = clamp(x);
  return u * u * (3 - 2 * u);
};
function timeline(beats, reduced = false) {
  const last = beats.length - 1;
  const screens = [0],
    seconds = [0];
  for (let i = 0; i < last; i++) {
    screens.push(screens[i] + (reduced ? 0.56 : (beats[i].screens ?? 0.92)));
    seconds.push(seconds[i] + (beats[i].seconds ?? 5));
  }
  function from(x, stops) {
    if (x <= 0) return 0;
    for (let i = 0; i < last; i++)
      if (x < stops[i + 1]) return i + (x - stops[i]) / (stops[i + 1] - stops[i]);
    return last;
  }
  function to(t, stops) {
    const i = Math.max(0, Math.min(last - 1, Math.floor(t)));
    return mix(stops[i], stops[i + 1], clamp(t - i));
  }
  function sample(t) {
    t = Math.max(0, Math.min(last, t));
    if (reduced) t = Math.round(t);
    const i = Math.min(last - 1, Math.floor(t)),
      a = beats[i],
      b = beats[i + 1];
    // Hold the fully composed frame before moving. A seek always lands on one.
    const hold = a.hold ?? 0.2,
      u = smooth((t - i - hold) / (1 - hold));
    const pose = Object.fromEntries(
      Object.keys(a.pose ?? {}).map((k) => [k, mix(a.pose[k], b.pose[k], u)]),
    );
    return {
      t,
      index: i + Number(u >= (a.switchAt ?? 0.6)),
      segment: i,
      u,
      pose,
      progress: t / last,
      reduced,
    };
  }
  return {
    last,
    screens: screens[last],
    seconds: seconds[last],
    sample,
    storyAt: (s) => from(s, screens),
    scrollAt: (t) => to(t, screens),
    timeAt: (t) => to(t, seconds),
    atTime: (x) => from(x, seconds),
  };
}

const story={"title": "NoisyBench", "subtitle": "Inverse Graphics from Noise", "beats": [{"title": ["Opening", "序幕"], "screens": 0.92, "seconds": 4.9, "hold": 0.08, "switchAt": 0.49, "pose": {"dissolve": 0, "transport": 0, "reveal": 0}}, {"title": ["One frame", "单帧"], "screens": 0.84, "seconds": 3.8, "hold": 0.25, "switchAt": 0.53, "pose": {"dissolve": 1, "transport": 0, "reveal": 0}}, {"title": ["Motion", "运动"], "screens": 1.06, "seconds": 7.6, "hold": 0.34, "switchAt": 0.51, "pose": {"dissolve": 1, "transport": 1, "reveal": 0}}, {"title": ["Reveal", "揭晓"], "screens": 0, "seconds": 4.0, "hold": 0.25, "pose": {"dissolve": 1, "transport": 1, "reveal": 1}}]}
const chapters=[[0,"","八个点","Eight dots","猜猜是什么动作","Name the move","#challenge"],[6.4,"","猜动作","Name the move","你猜到了吗？","Try the challenge","#challenge"],[12.9,"U02","涩谷路口","Shibuya crossing","跟踪出租车","Track the taxi","#q-059"],[19.9,"P03","旋转单词","Rotating word","再读一组字符","Try another sequence","#q-035"],[23.9,"P05","转盘缺口","Spinning disc","判断旋转方向","Judge the spin","#q-011"],[26.4,"HF04","分腿挺举","Split jerk","标记动作时刻","Time the lift","#q-182"],[29.4,"HF03","运球跳投","Jump shot","跟踪篮球","Track the ball","#q-179"],[35.9,"HF01","机械臂取件","Robot pickup","跟踪纸箱","Track the box","#q-169"],[39.4,"U03","列车进站","At the station","对照车门状态","Compare the doors","#scene-U03"],[42.4,"R08","水下巡检","Underwater","跟踪相机组件","Track the mount","#q-099"],[44.4,"H04","从噪声估深度","Depth from noise","查看深度重建","Explore depth","#rebuild-H04"],[48.9,"H04","花市交接","The handoff","标出关键帧","Mark the event","#q-152"],[51.4,"","场景概览","Scene overview","按能力看题目","Browse by skill","#taxonomy"],[55.9,"N03","雪岭缆车","Above the snow","查看三维重建","Inspect the reconstruction","reconstruct/index.html"],[58.9,"","NoisyBench","NoisyBench","探索任务图","Browse the map","#taxonomy"]].map(row=>{if(row[6].startsWith('lab.html#'))row[6]=row[6].replace('lab.html#','lab.html?lang='+document.documentElement.lang+'&build=17d6d81fd1b0'+'#');if(row[6]==='reconstruct/index.html')row[6]+='?lang='+document.documentElement.lang+'&build=17d6d81fd1b0';return row})
;
// The title is a moving view of a colour cloud. The experimental frames are drawn separately.
// Quantised coordinates are in the original scene's axes, relative to the U02 vehicle rig.
function city(canvas,invalidate,signal) {
 const query=new URLSearchParams(location.search)
 if(query.get('flat')==='1')return
 const gl=canvas.getContext('webgl',{antialias:false,preserveDrawingBuffer:false,depth:true,powerPreference:'low-power',premultipliedAlpha:true,alpha:true})
 if(!gl)return
 const vertex=`
 precision highp float;
 attribute vec3 xyz;
 attribute float rgb;
 uniform vec4 screen;
 uniform vec4 camera;
 uniform vec4 effects;
 varying mediump vec4 tone;
 varying mediump vec2 glint;
 varying mediump float type;
 float hash(vec3 p){
   vec3 q=fract(p*vec3(.1031,.1030,.0973));
   q+=dot(q,q.yxz+33.33);
   return fract((q.x+q.y)*q.z);
 }
 void main(){
   vec3 v=xyz/1100.;
   float active=step(32768.,rgb);
   vec3 light=mod(floor(rgb/vec3(1024.,32.,1.)),32.)/31.;
   float luma=dot(light,vec3(.27,.6,.13));
   float a=hash(xyz*.00327),b=hash(xyz.yzx*.002541),h=hash(xyz.zxy*.00712);
   float wind=effects.x;
   float time=effects.y;
   float hot=effects.z;
   float amount=effects.w;
   float ink=(1.-smoothstep(-2.25,-.3,v.x))*active;
   float peel=ink*smoothstep(.2,1.,.9*h+.16*sin(v.z*6.+time*.49-1.1*v.y));
   float loose=clamp(peel*(.51+.43*a)+wind*(.28+h)*1.27,0.,1.);
   v.x-=loose*(.17+2.17*a)*(1.+wind*1.4);
   v.y+=loose*(b-.5)*1.3;
   v.z+=loose*(1.28*(h-.5)+.35*sin(v.x*1.35+time*.59+.6*v.y));
   float yaw=camera.x;
   float pitch=camera.y;
   vec3 ray=v-vec3(.04,.0,.84);
   vec3 right=vec3(cos(yaw),sin(yaw),0.);
   vec3 away=vec3(-sin(yaw),cos(yaw),0.);
   vec3 d=away*cos(pitch)-vec3(0.,0.,sin(pitch));
   vec3 top=cross(right,d);
   float z=camera.z+dot(ray,d);
   vec2 p=vec2(dot(ray,right),-dot(ray,top))*camera.w/max(.35,z);
   p+=wind*wind*vec2((a-.5)*1.08,(b-.5)*1.18);
   p*=vec2(1.,screen.x/screen.y);
   vec2 xy=p+screen.zw;
   gl_Position=vec4(2.*xy.x-1.,1.-2.*xy.y,z*.032-.97,1.);
   if(z<.4)gl_Position=vec4(-4.,-4.,-4.,1.);
   float far=1.-active;
   float shine=smoothstep(.72,1.,luma);
   float flare=shine*smoothstep(.14,.73,h);
   float glass=far*smoothstep(.27,.81,luma);
   vec3 accent=vec3(1.,.672,.216);
   float flicker=.86+.14*sin(a*17.+time*(1.3+2.9*h));
   vec3 c=light*(1.045+.16*a)+.023;
   c=mix(c,vec3(1.1,.833,.406)*(.68+a*.56),loose*.63);
   c=mix(c,vec3(.75,.865,.95)*c.b,.09*(1.-luma));
   c=mix(c,(vec3(.14,.158,.18)+light*vec3(1.05,1.06,1.1))*(.53+.56*a),far);
   c+=shine*vec3(.31,.18,.04);
   c+=(.09+.28*a)*a*a*(.16+ink)*accent;
   float drop=1.-smoothstep(0.,1.,wind);
   float base=mix(.94,.35+.38*glass+.11*(1.-smoothstep(3.,8.,z)),far);
   float opacity=base*mix(1.,flicker,far+loose*.4)*(1.-.41*loose)*drop;
   float size=mix((1.98+.73*b+.44*peel)*clamp(6.88/max(z,.4),.89,1.27),1.12+1.17*b+1.24*flare,far);
   float sf=amount*clamp(screen.x/1200.,.72,1.56);
   gl_PointSize=clamp(sf*size*(1.+.88*loose),1.23,12.);
   type=hot;
   glint=vec2(loose,far);
   if(hot>.5){
    float k=flare*(.75+.42*a);
    gl_PointSize=min(98.,sf*(19.+46.*a)*(active+.37*far));
    c=mix(vec3(1.,.68,.25),vec3(1.,.88,.58),a)*max(.82,luma);
    opacity=k*(.007+.004*active)*drop;
    if(k<.08)gl_Position=vec4(-4.);
   }
   tone=vec4(c,opacity);
 }`.replace(/\bactive\b/g,'vehicle')
 const fragment=`
 precision mediump float;
 varying mediump vec4 tone;
 varying mediump vec2 glint;
 varying mediump float type;
 void main(){
  vec2 p=gl_PointCoord*2.-1.;
  if(type>.5){
   float m=max(0.,1.-dot(p,p));
   gl_FragColor=vec4(tone.rgb,tone.a*m*m*m*m*m);
  }else{
   p.y+=p.x*.22*glint.x;
   p.y*=1.+.63*glint.x;
   float r=dot(p,p);
   if(r>1.)discard;
   float m=1.-smoothstep(.26,1.,r);
   gl_FragColor=vec4(tone.rgb,tone.a*m);
  }
 }`
 const program=gl.createProgram()
 for(const [kind,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
  const shader=gl.createShader(kind)
  gl.shaderSource(shader,src);gl.compileShader(shader)
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
  gl.attachShader(program,shader);gl.deleteShader(shader)
 }
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 const keys=['screen','camera','effects'],locs=keys.map(k=>gl.getUniformLocation(program,k))
 const buffer=gl.createBuffer()
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
 for(const [name,n,storage,offset]of [['xyz',3,gl.SHORT,0],['rgb',1,gl.UNSIGNED_SHORT,6]]){
  const at=gl.getAttribLocation(program,name)
  gl.enableVertexAttribArray(at)
  gl.vertexAttribPointer(at,n,storage,false,8,offset)
 }
 let count=0
 gl.clearColor(0,0,0,0)
 gl.enable(gl.BLEND);gl.depthFunc(gl.LESS)
 const fallback=()=>{canvas.classList.remove('ready');canvas.dataset.state='fallback'}
 let stale=false
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();count=0;stale=true;fallback()},{signal,once:true})
 signal.addEventListener('abort',()=>{gl.deleteBuffer(buffer);gl.deleteProgram(program)},{once:true})
 async function setup(){
  const r=await fetch('assets/traces/city.bin',{signal})
  if(!r.ok)throw Error('unavailable')
  let bytes=new Uint8Array(await r.arrayBuffer())
  if(bytes[0]===31&&bytes[1]===139)bytes=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
  const n=new DataView(bytes.buffer).getUint32(0,true)
  if(stale||signal.aborted)return
  if(n*8!==bytes.length-4||!n)throw Error('bad point field')
  const points=new Uint8Array(n*8)
  for(let k=0;k<8;k++){
   let sum=0
   for(let i=0,j=4+n*k;i<n;i++)points[i*8+k]=sum+=bytes[j+i]
  }
  gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW)
  count=n;canvas.dataset.points=n;invalidate()
 }
 setup().catch(()=>{if(!stale&&!signal.aborted)fallback()})
 return function paint({w,h,portrait,px,py,elapsed,u,still}){
  if(!count||!w||!h)return
  const ratio=Math.min(2,devicePixelRatio||1,Math.sqrt(3850000/(w*h)))
  const W=Math.round(w*ratio),H=Math.round(h*ratio)
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;gl.viewport(0,0,W,H)}
  const short=h<520
  const s=still?0:elapsed
  const mx=still?0:px,my=still?0:py
  const yaw=.78+.083*mx+.065*Math.sin(s*.37)+u*.32
  const pitch=.161+.052*my+.019*Math.sin(s*.64)+u*.103
  const f=portrait?Math.min(1.26,.759*h/w):Math.min(.764,1.54*h/w)
  const x=portrait?.441:.662
  const y=portrait?.265:short?.482:.482
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  gl.enable(gl.DEPTH_TEST)
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  gl.uniform4f(locs[0],w,h,x+.095*u,y)
  gl.uniform4f(locs[1],yaw,pitch,6.86+.115*Math.sin(s*.59)-1.85*u,f)
  gl.uniform4f(locs[2],u,s,0,ratio)
  gl.drawArrays(gl.POINTS,0,count)
  gl.disable(gl.DEPTH_TEST)
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ONE,gl.ONE)
  gl.uniform4f(locs[2],u,s,1,ratio)
  gl.drawArrays(gl.POINTS,0,count)
  canvas.classList.add('ready');canvas.dataset.state='cloud'
 }
}
// Sites can answer a byte-range request with the entire MP4 and a 200.
// The public copy is a single fragmented file. Append its fragments as they
// arrive so the first shot can play before the last one is downloaded.
function screening(movie,src,ready,problem){
 // MSE is optional. Some embedded browsers only decode WebM. Some network
 // paths send the whole object for Range. Each alternative uses a separate file.
 const mime='video/mp4; codecs="avc1.640028,mp4a.40.2"'
 const small='feature/small.mp4?film=11',webm='feature/compat.webm?film=11'
 const modal=movie.closest('dialog'),pace=modal.querySelector('.ft-delivery'),warn=modal.querySelector('.ft-warning')
 const light=modal.querySelector('[data-lite]')
 const lang=(en,zh)=>document.documentElement.lang==='zh'?zh:en
 const sound=modal.querySelector('[data-sound]')
 // Start each screening silently, including direct links. Preserve an explicit
 // change while scrubbing, changing quality or using the fallback.
 movie.defaultMuted=true
 movie.muted=true
 function reflectSound(){
   const on=!movie.muted&&movie.volume>0
   const name=on?lang('Mute','静音'):lang('Unmute','开声音')
   sound.querySelector('span').textContent=name
   sound.setAttribute('aria-label',name)
   sound.setAttribute('title',name)
   sound.dataset.audible=String(on)
 }
 function silent(){movie.muted=true;reflectSound()}
 movie.addEventListener('volumechange',reflectSound)
 sound.addEventListener('click',()=>{
   const willPlay=movie.muted||movie.volume===0
   if(willPlay&&movie.volume===0)try{movie.volume=1}catch(_){}
   movie.muted=!willPlay
   reflectSound()
   if(current?.wanted&&movie.paused&&!movie.ended)attempt(current)
 })
 reflectSound()
 const available=t=>{try{return !!movie.canPlayType(t)}catch(_){return false}}
 const mp4=available(mime)||available('video/mp4')
 const vp9=available('video/webm; codecs="vp9,opus"')
 const mselive=!!(window.MediaSource?.isTypeSupported?.(mime)&&window.ReadableStream)
 const disk=location.protocol==='file:'
 const slow=!!navigator.connection?.saveData||/^(slow-)?2g$/.test(navigator.connection?.effectiveType)
 const startLite=(!mselive||slow)&&mp4
 const waiting=document.createElement('p')
 waiting.className='ft-buffer';waiting.hidden=true;waiting.setAttribute('role','status')
 waiting.innerHTML='<span></span> <a href="feature/small.mp4?film=11" target="_blank" rel="noopener"></a>'
 waiting.lastElementChild.href=small
 waiting.lastElementChild.textContent=lang('Open MP4','直接打开 MP4')
 warn.after(waiting)
 let waitId=0
 function flush(){clearTimeout(waitId);waiting.hidden=true}
 function notice(r){
  clearTimeout(waitId)
  const say=()=>{
    if(current!==r||movie.readyState>=3||!modal.open||!r.wanted||movie.inert)return
    const small=r.mode!=='hd'
    waiting.firstElementChild.textContent=small?lang('Loading the smaller file…','正在载入轻量版…'):lang('Loading HD…','正在载入高清版…')
    waiting.hidden=false
  }
  waitId=setTimeout(say,1200)
 }
 const types={
  hd:[src,'video/mp4'],mp4:[small,'video/mp4'],webm:[webm,'video/webm'],native:[small,'video/mp4'],standard:[webm,'video/webm']
 }
 const log=[]
 let current=null,attempted=[]
 function clear(r){
   if(!r||r!==current)return
   current=null;flush();clearTimeout(r.timer);r.ctl.abort()
   movie.pause();movie.removeAttribute('src');movie.load()
   if(r.blob)URL.revokeObjectURL(r.blob)
   pace.hidden=true
 }
 function update(){
   if(!light)return
   const lite=current&&current.mode!=='hd'
   light.textContent=lite?lang('HD','高清'):lang('Lite','轻量版')
   light.setAttribute('aria-label',lite?lang('Switch to HD','切换到高清版'):lang('Switch to smaller file','切换到轻量版'))
 }
 function error(r,reason){
   if(r!==current||r.ctl.signal.aborted)return
   const time=movie.readyState>0?movie.currentTime:r.time,wanted=r.wanted
   log.push([r.mode,String(reason?.name||reason).slice(0,49),r.received])
   movie.dataset.attempts=String(log.length)
   clear(r)
   if(!modal.open)return
   const order=vp9&&!mp4?['webm','standard','mp4','native']:['mp4','webm','native','standard']
   const next=order.find(k=>!attempted.includes(k))
   if(next){open(next,time,wanted);return}
   warn.hidden=false
   warn.querySelector('span').textContent=lang('Playback failed here. Try the direct link below.','当前浏览器未能播放，请用下方链接直接打开。')
   problem()
 }
 function attempt(r){
   if(r!==current||!r.wanted||!modal.open||movie.inert||!movie.hasAttribute('src'))return
   ready()
   movie.play().catch(e=>{
     if(r!==current||e.name==='AbortError')return
     if(movie.error||e.name==='NotSupportedError')error(r,e)
     else{flush();r.wanted=false;problem()}
   })
 }
 function timeout(r){
    clearTimeout(r.timer)
    if(!r.done)r.timer=setTimeout(()=>{if(r===current)error(r,'stall')},r.received?18500:11800)
 }
 function listen(obj,name,signal){
   return new Promise((yes,no)=>{
     function stop(){
       obj.removeEventListener(name,done);obj.removeEventListener('error',fail);signal.removeEventListener('abort',fail)
     }
     function fail(){stop();no(new Error('Media interrupted'))}
     function done(){stop();yes()}
     if(signal.aborted)return fail()
     obj.addEventListener(name,done,{once:true});obj.addEventListener('error',fail,{once:true});signal.addEventListener('abort',fail,{once:true})
   })
 }
 async function load(r){
    const {mode,ctl:{signal}}=r
    const [path,type]=types[mode]
    const attach=source=>{
       if(signal.aborted)return
       const url=typeof source==='string'?source:(r.blob=URL.createObjectURL(source))
       movie.preload='auto';movie.src=url
       if(r.time)movie.currentTime=r.time
       attempt(r)
    }
    pace.value=0;pace.hidden=false;timeout(r)
    if(disk||mode==='native'||mode==='standard'){
       attach(path);return
    }
    const source=mode==='hd'&&mselive?new MediaSource():null
    if(source){
       const opened=listen(source,'sourceopen',signal)
       attach(source);await opened
    }
    const response=await fetch(path,{signal,credentials:'same-origin'})
    if(!response.ok||/text\/html/i.test(response.headers.get('content-type')||''))throw Error('Film unavailable')
    const size=response.headers.get('content-encoding')?0:Number(response.headers.get('content-length'))||0
    const buffer=source?.addSourceBuffer(mime),parts=[]
    if(source)source.duration=Number(movie.dataset.seconds)||66.4
    if(response.body){
      const reader=response.body.getReader()
      for(;;){
         const {value,done}=await reader.read()
         if(signal.aborted)return
         if(done)break
         r.received+=value.length;timeout(r)
         if(size)pace.value=r.received/size;else pace.removeAttribute('value')
         if(buffer){
           buffer.appendBuffer(value)
           await listen(buffer,'updateend',signal)
         }else parts.push(value)
      }
    }else{const b=await response.blob();parts.push(b);r.received=b.size}
    if(signal.aborted)return
    if(!r.received||size&&size!==r.received)throw Error('Short film')
    if(source&&buffer&&response.body){if(source.readyState==='open')source.endOfStream()}
    else attach(new Blob(parts,{type}))
    r.done=true;clearTimeout(r.timer);pace.hidden=true
 }
 function open(mode,time=0,wanted=true){
    warn.hidden=true
    const r=current={mode,time,wanted,received:0,done:false,ctl:new AbortController()}
    attempted.push(mode);movie.dataset.path=mode;update();notice(r)
    load(r).catch(e=>error(r,e))
 }
 function start(time){
    if(!current){
       attempted=[]
       open(!mp4&&vp9?'webm':startLite?'mp4':'hd',time||0)
       return
    }
    current.wanted=true;warn.hidden=true;notice(current)
    if(Number.isFinite(time)){
       current.time=time
       if(movie.hasAttribute('src'))movie.currentTime=time
    }
    attempt(current)
 }
 movie.addEventListener('error',()=>{if(movie.error&&current&&movie.hasAttribute('src'))error(current,'media '+movie.error.code)})
 movie.addEventListener('playing',flush)
 movie.addEventListener('waiting',()=>{if(current)notice(current)})
 movie.addEventListener('canplay',()=>{
   flush()
   if(!current)return
   if(['native','standard'].includes(current.mode)||disk){current.done=true;clearTimeout(current.timer);pace.hidden=true}
 })
 if(light)light.addEventListener('click',()=>{
    const lite=current&&current.mode!=='hd',t=movie.currentTime||0
    const resume=!movie.inert&&(!current||!movie.paused||current.wanted&&movie.readyState<2)
    clear(current);attempted=[]
    open(lite?'hd':mp4?'mp4':'webm',t,resume)
 })
 update()
 return {start,silent,pause(){flush();if(current)current.wanted=false;movie.pause()},
    close(keep){
      flush()
      if(!current)return
      current.wanted=false;movie.pause()
      if(!keep&&!current.done)clear(current)
    }}
}

function mount(root,story) {
 const one=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)]
 const stage=one('.se-stage'),track=one('.se-track'),header=document.querySelector('body>header')
 const copy=one('.se-copy'),panels=all('.se-panel'),steps=all('.se-steps [data-seek]'),note=one('.se-note')
 const guide=one('.se-guide'),play=one('.se-play')
 const well=one('.se-glass'),field=one('.se-field'),cloud=one('.se-cloud')
 const order=all('[data-order]'),patterns=all('[data-field]'),seek=one('.se-seek'),clock=one('.se-clock')
 const plot=one('.se-plot'),truth=one('.se-truth'),compare=one('.se-compare'),split=one('.se-compare input')
 const ctx=plot.getContext('2d',{alpha:false}),rgb=truth.getContext('2d',{alpha:false}),status=one('.se-loader')
 const prefers=matchMedia('(prefers-reduced-motion:reduce)')
 const abort=new AbortController(),{signal}=abort
 const on=(target,event,cb,extra)=>target.addEventListener(event,cb,{...extra,signal})
 const lang=(en,cn)=>document.documentElement.lang==='zh'?cn:en
 const cn=()=>document.documentElement.lang==='zh'
 const title=b=>story.beats[b].title[+cn()]
 const icon=s=>'<svg aria-hidden="true"><use href="#'+s+'"/></svg>'
 const label=(a,s)=>{a.title=s;a.setAttribute('aria-label',s)}
 let w=0,h=0,view=1,focus=0,index=-1,t=0,elapsed=0,then=0,raf=0,paint,oldW=0,last3=-1,active=false,startY=0
 let line=timeline(story.beats,prefers.matches)
 let playing=false,autoSeconds=0,ambient=!prefers.matches,manualStart=false
 let paused=prefers.matches,sourceFrame=0,position=0,texture='binary',shuffled=false,loaded=false,loading=false,marks=null
 let copyMotion=null,lastEnd=false,angle=[0,0],mouse=[0,0],material,wordBits=null,tile=null,lastKey='',lastT=-99
 const wordCount=240,wordFps=60
 const backdrop=new Image(),clean=new Image(),read=one('.se-read'),caption=one('.se-label')
 const perm=Array.from({length:wordCount},(_,i)=>i)
 let state=5940137
 for(let i=wordCount-1;i>0;i--){
  state=Math.imul(state,1664525)+1013904223>>>0
  let j=state%(i+1)
  ;[perm[i],perm[j]]=[perm[j],perm[i]]
 }
 function splitAt(x){
  const n=Math.max(0,Math.min(100,x))
  compare.style.setProperty('--pos',n+'%')
  truth.style.clipPath='inset(0 '+(100-n)+'% 0 0)'
  split.setAttribute('aria-valuetext',cn()?'原片 '+Math.round(n)+'%':Math.round(n)+'% original')
 }
 function canReplay(){
  return t>=line.last-.05||line.sample(t).pose.reveal>=.98
 }
 function playUI(){
  const mode=playing?lang('Pause story','暂停演示'):canReplay()?lang('Replay story','重播演示'):lang('Play story','自动播放演示')
  label(play,mode);play.innerHTML=icon(playing?'pause':canReplay()?'repeat':'play')
  play.setAttribute('aria-pressed',String(playing))
  play.classList.toggle('se-replay',!playing&&canReplay())
  note.hidden=index!==0
  clock.hidden=index<2
  seek.disabled=index===2&&shuffled
  label(clock,paused?lang('Play sequence','播放序列'):lang('Pause sequence','暂停序列'))
  if(compare&&!compare.hidden)splitAt(Number(split.value))
  clock.innerHTML=icon(paused?'play':'pause')
  caption.textContent=index<2?lang('Single frame','单帧'):index===2&&shuffled?lang('Shuffled','乱序'):lang('60 fps','60 帧/秒')
  guide.querySelector('span').textContent=index===0?lang('Scroll to explore','滚动探索'):index===3?lang('Explore scenes','探索场景'):lang('Continue','继续')
  for(const [i,b]of steps.entries()){
   label(b,(i+1)+' · '+title(i))
   if(i===index)b.setAttribute('aria-current','step')
   else b.removeAttribute('aria-current')
  }
  for(const a of order)a.setAttribute('aria-pressed',String((a.dataset.order==='shuffled')===shuffled))
  for(const b of patterns)b.setAttribute('aria-pressed',String(texture===b.dataset.field))
 }
 // SEE • 60 Hz • Camera-space projection and three texture views share one clock.
 function decodeWord(bytes){
  const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  let p=0
  const read16=()=>{const u=data.getUint16(p,true);p+=2;return u}
  const check=v=>{if(!v)throw Error('Invalid SEE motion data')}
  check(data.getUint32(0,false)===0x53454531);p=4
  check(read16()===wordCount&&read16()===288&&read16()===192)
  const cells=288*192,stride=cells/8
  const bits=new Uint8Array(wordCount*stride)
  for(let j=0;j<wordCount;j++){
   const start=j*stride
   if(j)bits.copyWithin(start,start-stride,start)
   const runs=read16()
   for(let i=0;i<runs;i++){
    const x=read16(),n=read16()
    check(x+n<=stride&&p+n<=bytes.length)
    bits.set(bytes.subarray(p,p+n),start+x);p+=n
   }
  }
  const length=read16(),labels=new Uint32Array(length),pos=new Uint16Array(length).fill(65535)
  for(let i=0;i<length;i++){labels[i]=data.getUint32(p,true);p+=4}
  const frames=[]
  for(let j=0;j<wordCount;j++){
   const changes=read16()
   for(let i=0;i<changes;i++){
    const k=read16(),v=read16()
    check(k<length&&(v<cells||v===65535));pos[k]=v
   }
   let n=0
   for(let k=0;k<length;k++)n+=Number(pos[k]!==65535)
   const positions=new Uint16Array(n),ids=new Uint32Array(n),order=new Uint16Array(n)
   for(let k=0,i=0;k<length;k++)if(pos[k]!==65535){
    positions[i]=pos[k];ids[i]=labels[k];order[i]=i;i++
   }
   frames.push({positions,ids,order})
  }
  check(p===bytes.length)
  return {bits,frames}
 }
 function draw(){
  if(!loaded||index<0||well.hidden)return
  // Place the threshold between 120/240 Hz ticks. Quantized timestamps
  // otherwise straddle half-frame ties and make every third hold uneven.
  const n=Math.floor(position+1/8)%wordCount
  sourceFrame=index===2&&shuffled?perm[n]:n
  const type=index===3?texture:'binary'
  const key=[index,sourceFrame,type,truth.hidden].join('-')
  if(lastKey===key)return
  lastKey=key
  const bits=IGBPattern.bitsAt(wordBits,sourceFrame,tile)
  material.render(type,false,bits,marks[sourceFrame])
  ctx.putImageData(material.im,0,0)
  plot.dataset.frame=sourceFrame;plot.dataset.texture=type
  if(!truth.hidden){
   const col=sourceFrame%12,row=sourceFrame/12|0
   const sx=truth.width/432,sy=truth.height/288
   rgb.drawImage(backdrop,0,0,truth.width,truth.height)
   rgb.drawImage(clean,256*col,168*row,256,168,88*sx,40*sy,256*sx,168*sy)
   truth.dataset.frame=sourceFrame
  }
  read.textContent=String(sourceFrame+1).padStart(3,'0')+' / '+wordCount
  seek.value=sourceFrame
 }
 async function load(){
  if(loaded||loading)return
  loading=true
  status.hidden=false;status.textContent=lang('Loading…','载入中…')
  backdrop.src='assets/controls/word60-stage.webp?v=1e851000da8e'
  clean.src='assets/controls/word60-gold.webp?v=acbbd4ca6879'
  try{
   const [bytes]=await Promise.all([
    fetch('assets/controls/word60.bin?v=5515abb89fc9',{signal}).then(r=>{
     if(!r.ok)throw Error('SEE data unavailable')
     return r.arrayBuffer()
    }),
    backdrop.decode(),clean.decode()
   ])
   if(signal.aborted)return
   if(backdrop.naturalWidth!==432||backdrop.naturalHeight!==288||clean.naturalWidth!==3072||clean.naturalHeight!==3360)throw Error('Invalid SEE atlas')
   const data=decodeWord(new Uint8Array(bytes))
   wordBits=data.bits;marks=data.frames
   tile=new Uint8Array(288*192);material=IGBPattern.create(2)
   material.im=new ImageData(material.bytes,material.width,material.height)
   loaded=true;status.hidden=true
   draw();invalidate()
  }catch{
   if(!signal.aborted)status.textContent=lang('Unable to load the study. Reload to try again.','样例载入失败，请刷新后重试。')
  }
 }
 function select(i){
  if(index===i)return
  const prev=index;index=i
  root.dataset.beat=i
  copyMotion?.cancel()
  if(prev>=0&&active&&!prefers.matches&&typeof copy.animate==='function')copyMotion=copy.animate([{opacity:.67,transform:'translateY('+(i>prev?12:-12)+'px)'},{opacity:1,transform:'translateY(0)'}],{duration:255,easing:'cubic-bezier(.2,.67,.24,1)'})
  if(panels[prev]?.contains(document.activeElement))stage.focus({preventScroll:true})
  panels.forEach((el,j)=>{el.hidden=i!==j})
  if(i===1){position=0;paused=true}
  if(i===2){shuffled=false;paused=prefers.matches&&!playing&&!manualStart;position=prev===1?position:0;manualStart=false}
  if(i===3){
   if(prev!==2||shuffled){position=0;paused=prefers.matches&&!playing}
   shuffled=false
  }
  playUI()
 }
 function render(now){
  raf=0
  if(document.hidden||signal.aborted)return
  const dt=Math.max(0,Math.min(.1,(now-(then||now))/1000));then=now
  if(playing&&!document.querySelector('dialog[open]')){
   autoSeconds=Math.min(line.seconds,autoSeconds+dt)
   const next=line.atTime(autoSeconds)
   if(Math.abs(next-t)>1e-5)move(next)
   if(autoSeconds===line.seconds)pause()
  }
  const bounds=track.getBoundingClientRect()
  startY=scrollY+bounds.top
  header.classList.toggle('night',bounds.bottom>header.offsetHeight*.67&&bounds.top<1)
  active=bounds.bottom>0&&bounds.top<innerHeight
  const visible=active&&!document.querySelector('dialog[open]')
  t=line.storyAt(-bounds.top/view)
  const frame=line.sample(t),pose=frame.pose,b=frame.index,u=frame.u
  if(!document.getElementById('five')&&cloudReady&&visible&&pose.dissolve<1&&paint===undefined)initCloud()
  const end=canReplay()
  if(lastEnd!==end){lastEnd=end;playUI()}
  if(t!==lastT){steps.forEach((button,i)=>button.style.setProperty('--progress',clamp(t-i)));lastT=t}
  select(b)
  field.style.opacity=1-smooth((pose.dissolve-.38)/.62)
  well.hidden=pose.dissolve<.28||b===0&&portrait()
  well.inert=b===0
  if(!well.hidden){
   well.style.opacity=smooth((pose.dissolve-.28)/.67)
   well.style.transform=prefers.matches?'':`translateX(${(1-pose.dissolve)*6}%) scale(${.9+pose.dissolve*.1})`
   if(!loading&&visible)load()
   const q=pose.reveal
   compare.hidden=q<.98
   if(truth.hidden!==(q<=0))lastKey=''
   truth.hidden=q<=0
   if(q>0)splitAt((compare.hidden?q:1)*Number(split.value))
   if(visible&&loaded&&!paused&&b>=2)position=(position+wordFps*dt)%wordCount
   draw()
  }else if(visible&&t>.06&&!loading)load()
  const still=prefers.matches||!ambient
  const animate=visible&&pose.dissolve<1&&!still&&!!paint
  if(visible&&pose.dissolve<1&&paint&&(now-last3>=1000/41||last3<0||Math.abs(t-focus)>.001||still)){
   if(!still)elapsed+=Math.max(0,Math.min(.065,(now-(last3<0?now:last3))/1000))
   const k=1-Math.exp(-Math.min(100,now-last3)*.004)
   angle[0]=mix(angle[0],mouse[0],k);angle[1]=mix(angle[1],mouse[1],k)
   paint({w,h,portrait:portrait(),px:angle[0],py:angle[1],elapsed,u:pose.dissolve,still})
   last3=now;focus=t
  }
  if(visible&&(playing||animate||!paused&&b>=2))invalidate()
 }
 function invalidate(){if(!raf&& !signal.aborted)raf=requestAnimationFrame(render)}
 function stop(){pause();then=0}
 function pause(){
  if(playing){playing=false;playUI()}
 }
 function portrait(){return (w<760||w/h<=.95)&&!(w>=520&&w>h&&h<=530)}
 function resize(){
  const old=view,anchor=track.getBoundingClientRect().top
  const width=stage.clientWidth||innerWidth
  const small=width<760
  const transition=Math.abs(innerWidth-oldW)>1
  if(!small||transition||Math.abs(innerHeight-view)>160){
   view=innerHeight;oldW=innerWidth
   root.style.setProperty('--nb-vh',view+'px')
  }
  h=stage.clientHeight;w=stage.clientWidth
  track.style.height=Math.ceil(h+view*line.screens)+'px'
  last3=-1
  if(old>1&&anchor<0&&index>=0&&Math.abs(view-old)>1&&-anchor<old*line.screens)move(t)
  invalidate()
 }
 function move(value){
  const offset=track.getBoundingClientRect().top+scrollY
  scrollTo({left:0,top:Math.ceil(offset+line.scrollAt(value)*view),behavior:'instant'})
 }
 // A click can reach the last panel while the previous smooth scroll
 // is still settling. Lock its split control to the fully revealed frame.
 // Leave the rest of the page alone after the sticky stage has scrolled past.
 function settleReveal(){
  if(index===line.last&&stage.getBoundingClientRect().top>=-1){
   move(line.last)
   invalidate()
  }
 }
 function go(k,{instant=false}={}){
  stop()
  if(k>line.last){skip();return}
  const i=Math.max(0,Math.min(line.last,k))
  if(instant||prefers.matches){move(i);invalidate();return}
  scrollTo({top:Math.ceil(track.getBoundingClientRect().top+scrollY+line.scrollAt(i)*view),behavior:'smooth'})
 }
 function start(){
  const restart=canReplay()
  if(restart)move(0)
  playing=true;autoSeconds=restart?0:line.timeAt(t)
  paused=false;then=0;playUI();invalidate()
 }
 function skip(){
  stop();document.getElementById('studio').scrollIntoView({behavior:prefers.matches?'instant':'smooth'})
 }
 on(window,'resize',resize)
 on(window,'scroll',invalidate,{passive:true})
 on(stage,'pointermove',e=>{if(e.pointerType==='mouse'&&index===0)mouse=[2*e.clientX/w-1,2*e.clientY/h-1]},{passive:true})
 on(stage,'pointerleave',()=>{mouse=[0,0]})
 for(const event of ['touchstart','wheel','pointerdown'])on(window,event,e=>{if(event==='wheel'||!e.target.closest?.('.se-play'))stop()},{passive:true})
 on(prefers,'change',()=>{
  stop()
  line=timeline(story.beats,prefers.matches)
  paused=prefers.matches;ambient=!prefers.matches;elapsed=0
  const current=index;resize()
  if(active&&current>0)move(current)
  playUI()
 })
 on(document,'visibilitychange',()=>{if(document.hidden)stop();else invalidate()})
 const obs=new MutationObserver(()=>{if(document.querySelector('dialog[open]'))stop();invalidate()})
 obs.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']})
 for(const el of all('[data-seek]'))on(el,'click',()=>{
  manualStart=+el.dataset.seek===2&&el.classList.contains('se-primary')
  go(+el.dataset.seek)
 })
 on(guide,'click',()=>go(index+1))
 on(play,'click',()=>{if(playing)pause();else start()})
 on(clock,'click',()=>{stop();paused=!paused;playUI();invalidate()})
 on(seek,'input',()=>{stop();settleReveal();paused=true;position=Number(seek.value);playUI();draw();invalidate()})
 on(split,'input',()=>{stop();settleReveal();splitAt(Number(split.value));invalidate()})
 for(const el of order)on(el,'click',()=>{
  stop();shuffled=el.dataset.order==='shuffled';paused=false;position=0;playUI();draw();invalidate()
 })
 for(const el of patterns)on(el,'click',()=>{
  stop();settleReveal();texture=el.dataset.field;playUI();draw();invalidate()
 })
 on(stage,'keydown',e=>{
  if(e.target.closest('input,video,button,a,select')||e.metaKey||e.ctrlKey||e.altKey)return
  const k=e.key
  if(k==='ArrowRight'||k==='ArrowDown')go(index+1)
  else if(k==='ArrowLeft'||k==='ArrowUp')go(index-1)
  else if(k==='Home')go(0)
  else if(k==='End')go(line.last)
  else if(k===' '){if(playing)pause();else start()}
  else if(k==='Escape')pause()
  else return
  e.preventDefault()
 })
 function destroy(){
  abort.abort();obs.disconnect();cancelAnimationFrame(raf);copyMotion?.cancel()
  header.classList.remove('night');root.classList.remove('se-live');delete root.essay
 }
 cloud?.addEventListener('webglcontextrestored',()=>{
  paint=undefined;initCloud();invalidate()
 },{signal})
 function initCloud(){
  if(paint!==undefined)return
  paint=null
  try{paint=city(cloud,invalidate,signal)||null}catch(e){cloud.dataset.state='fallback';console.warn('Point cloud fallback',e.message)}
 }
 // Deep links finish positioning the page before the hero spends a WebGL
 // context. Opening a clip directly should not fetch the vehicle geometry.
 let cloudReady=!location.hash||location.hash==='#overview'
 if(!cloudReady){
  const settle=()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
   cloudReady=true;invalidate()
  }))
  if(document.readyState==='complete')settle()
  else on(window,'load',settle,{once:true})
 }
 root.classList.add('se-live')
 select(0);resize()
 root.essay={go,skip,play:start,pause,translate:playUI,destroy,invalidate,get state(){
  return {...line.sample(t),playing,paused,sourceFrame,transitioning:Math.min(t%1,1-t%1)>.003,values:{texture,shuffled,split:Number(split.value)},box:{w,h},compact:portrait()}
 }}
 const step=Number(new URLSearchParams(location.search).get('beat'))
 if(!location.hash&&step>0&&step<=line.last+1&&Number.isInteger(step))go(step-1,{instant:true})
 return root.essay
}
// Extend the particle texture across the still without starting a video on page load.
const still=document.querySelector('.np-film')
if(still){
 const dust=document.createElement('canvas')
 dust.setAttribute('aria-hidden','true');dust.className='np-cloud';still.prepend(dust)
 new ResizeObserver(()=>{
   const w=dust.clientWidth,h=dust.clientHeight
   if(!w||!h)return
   const scale=Math.min(devicePixelRatio||1,2)
   dust.width=w*scale;dust.height=h*scale
   const ctx=dust.getContext('2d')
   ctx.scale(scale,scale)
   let state=174
   function rand(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
   for(let i=0;i<w*h*.037;i++){
     const t=Math.sqrt(rand()),x=.92*t*w
     const origin=.48+.11*Math.sin((t+.15)*7)
     const y=h*(origin+(rand()+rand()+rand()-1.5)*(.45-.21*t))
     if(y<0||y>h)continue
     const alpha=t*t*.55*Math.min(1,Math.min(y,h-y)/(h*.18))*(.18+.82*rand())
     ctx.fillStyle=rand()<.91?'rgba(166,225,208,'+alpha+')':'rgba(255,223,147,'+alpha+')'
     const s=.5+rand()**3*1.55
     ctx.fillRect(x,y,s,s)
   }
 }).observe(dust)
}

function film(){
 const modal=document.querySelector('#trailer'),movie=modal.querySelector('video'),button=modal.querySelector('.ft-open')
 const screen=screening(movie,'assets/noisybench.mp4?film=11',()=>button.hidden=true,()=>{if(modal.open)button.hidden=false})
 let last='#home',returnTo=null
 const contents=modal.querySelector('#ft-index'),toggle=modal.querySelector('.ft-index'),related=modal.querySelector('.ft-related')
 const chinese=()=>document.documentElement.lang==='zh'
 const list=contents.querySelector('ol')
 let indexLanguage='',chapter=-1,resume=false,bookmark=0
 function preview(at){
   if(at>=58.9)return ['','浏览任务图','Explore all tasks','#taxonomy']
 }
 function update(){
  const zh=chinese(),now=movie.currentTime||0
  const i=chapters.reduce((n,k,j)=>now>=k[0]?j:n,0)
  const [,code,,,cn,en,link]=chapters[i]
  const [id,c,e,href]=preview(now)||[code,cn,en,link]
  const label=(id?id+'　':'')+(zh?c:e)
  if(related.getAttribute('href')!==href||related.firstChild.textContent!==label){
   related.firstChild.textContent=label;related.href=href
  }
  if(i===chapter||contents.hidden)return
  chapter=i
  for(let j=0;j<list.children.length;j++){
   if(j===i)list.children[j].setAttribute('aria-current','true')
   else list.children[j].removeAttribute('aria-current')
  }
 }
 function build(){
  const zh=chinese()
  if(indexLanguage===document.documentElement.lang)return
  indexLanguage=document.documentElement.lang
  list.replaceChildren()
  for(const [t,k,titleZh,titleEn,goZh,goEn,href] of chapters){
   const clock=Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')+(Number.isInteger(t)?'':'.'+Math.round(10*t)%10)
   const item=document.createElement('li'),a=document.createElement('a')
   const playScene=document.createElement('button'),time=document.createElement('time')
   playScene.type='button'
   const img=new Image()
   img.alt=''
   img.src='feature/stills/'+Math.round(t*60)+'.webp?v=9af4c33b577a'
   const title=zh?titleZh:titleEn
   playScene.setAttribute('aria-label',(zh?'播放 ':'Play ')+clock+' '+title)
   time.dateTime='PT'+t+'S';time.textContent=clock
   const caption=document.createElement('span'),name=document.createElement('b')
   name.textContent=title
   caption.append(name,time);playScene.append(img,caption)
   playScene.addEventListener('click',()=>{
    hideIndex(false)
    movie.focus({preventScroll:true});play(t);update()
   })
   a.href=href;a.innerHTML='<span></span><svg aria-hidden="true"><use href="#arr"/></svg>'
   a.firstChild.textContent=zh?goZh:goEn
   item.append(playScene,a);list.append(item)
  }
 }
 function hideIndex(restart){
  if(contents.hidden)return
  contents.hidden=true;toggle.setAttribute('aria-expanded','false')
  movie.inert=false
  if(restart&&resume)play()
  resume=false
 }
 function showIndex(){
  if(!contents.hidden){hideIndex(true);return}
  resume=!movie.paused;screen.pause();movie.inert=true
  build();contents.hidden=false;toggle.setAttribute('aria-expanded','true')
  chapter=-1;update()
  const here=list.querySelector('[aria-current] button')
  here.focus({preventScroll:true});here.scrollIntoView({block:'nearest',behavior:'instant'})
 }
 toggle.addEventListener('click',showIndex)
 modal.addEventListener('click',ev=>{
  if(!ev.target.closest('a[href^="#"]')||ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return
  bookmark=movie.ended?0:movie.currentTime
  screen.pause();hideIndex(false)
 })
 for(const event of ['loadedmetadata','seeked','timeupdate','ended'])movie.addEventListener(event,update)
 function play(t){
  button.hidden=true
  screen.start(t)
 }
 function open(explicit=false){
  if(!modal.open){
   modal.showModal()
   window.noisyGuide?.pause()
   screen.silent();movie.poster=movie.dataset.poster
   if(movie.getAttribute('src'))movie.currentTime=explicit?0:bookmark
   bookmark=0;update()
   button.hidden=false
   if(explicit)play(0);else if(!navigator.connection?.saveData&&!matchMedia('(prefers-reduced-motion: reduce)').matches)play()
  }
 }
 function close(){
  hideIndex(false);screen.close(!!bookmark)
  if(document.fullscreenElement===movie)document.exitFullscreen().catch(()=>{})
  if(modal.open)modal.close()
  if(location.hash==='#trailer'){
   const u=new URL(location.href);u.hash=last
   history.replaceState(null,'',u)
  }
  if(returnTo?.isConnected)returnTo.focus({preventScroll:true});returnTo=null
 }
 for(const a of document.querySelectorAll('a[href="#trailer"]'))a.addEventListener('click',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return
  e.preventDefault()
  returnTo=a
  last=location.hash
  const u=new URL(location.href);u.hash='trailer'
  history.pushState(null,'',u)
  open(true)
 })
 const route=()=>{if(location.hash==='#trailer')open(false);else if(modal.open)close()}
 modal.addEventListener('cancel',e=>{
  e.preventDefault()
  if(!contents.hidden){hideIndex(true);toggle.focus({preventScroll:true});return}
  close()
 })
 modal.addEventListener('click',e=>{
  if(e.target===modal){const r=modal.getBoundingClientRect()
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()
  }
 })
 movie.addEventListener('play',()=>button.hidden=true)
 movie.addEventListener('ended',()=>button.hidden=false)
 modal.querySelector('.ft-close').addEventListener('click',close);button.addEventListener('click',()=>play())
 window.addEventListener('hashchange',route);route()
}
const demo=document.getElementById('overview')
if(demo)window.noisyGuide=mount(demo,story)
film()

})()
