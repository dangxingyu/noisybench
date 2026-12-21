/* Public visitor interface. The offline runner never reads this page. */
;(()=>{
'use strict'
const $=(sel,node=document)=>node.querySelector(sel)
const $$=(sel,node=document)=>Array.from(node.querySelectorAll(sel))
const cn=document.documentElement.lang==='zh',lang=cn?'zh':'en'
const T=v=>v[Number(cn)],L=(en,zh)=>cn?zh:en
const D=NoisyData,groupName=k=>T(D.groups[k].name)
const lookup=Object.fromEntries(D.scenes.map(x=>[x.id,x]))
const itemById=Object.fromEntries(D.items.map(q=>[q.id,q]))
const itemsFor=scene=>D.items.filter(q=>q.phase===2&&q.scene===scene)
const skill=q=>D.skills[q.skill][1+Number(cn)],name=r=>cn?r.name:r.en
const subject=q=>q.phase===1?T(D.textures[q.texture]):name(lookup[q.scene])
const desc=q=>skill(q)+' · '+subject(q)
const num=i=>String(i).padStart(3,'0')
const esc=x=>String(x).replace(/[<>"'&]/g,s=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[s]))
const svg=k=>`<svg aria-hidden="true"><use href="#${k}"/></svg>`
const reduce=matchMedia('(prefers-reduced-motion:reduce)')
const setLabel=(el,t)=>{el.setAttribute('aria-label',t);el.title=t}
const togglePlay=(el,playing,on,off,full=false)=>{
  const title=playing?on:off
  el.innerHTML=svg(playing?'pause':'play')+(full?'<span>'+title+'</span>':'')
  setLabel(el,title)
}
const menu=$('#nav'),burger=$('#hamburger'),sceneBox=$('#nbScene'),task=$('#nbTask')
const urlFor=h=>location.origin+location.pathname+'?lang='+lang+h
function localize(){
 if(cn){
  $$('[data-zh]').forEach(el=>el.textContent=el.dataset.zh)
  $$('[data-label]').forEach(el=>el.setAttribute('aria-label',el.dataset.label))
  $('#lang span').textContent='English'
 }
 $$('[data-two-views]').forEach(el=>el.href='paths/index.html?lang='+lang+'&scene='+el.dataset.twoViews)
 $$('[data-protocol]').forEach(a=>a.href='metrics/?lang='+lang+'#'+a.dataset.protocol)
 $$('[data-reconstruction]').forEach(el=>el.href='reconstruct/index.html?lang='+lang)
 $$('[data-review]').forEach(a=>a.href='metrics/NoisyBench-Review-'+lang+'.pdf?v='+{"zh":"5b4e4d839bec","en":"e6e7fe5be726"}[lang])
 $$('[data-score-methods]').forEach(el=>el.href='metrics/index.html?lang='+lang)

 $('#challengeLink').href='challenge.html?lang='+lang
 $$('[data-meme]').forEach(a=>a.href='memes/index.html?lang='+lang+(a.dataset.meme==='pair'?'&duel=1':a.dataset.meme==='swap'?'&scene=swap':''))
 $$('[data-story-link]').forEach(a=>a.href='?lang='+lang+'&demo=1')
 $('#lang').onclick=()=>{const u=new URL(location.href);u.searchParams.set('lang',L('zh','en'));location.href=u}
}
function expand(on){menu.classList.toggle('open',on);burger.setAttribute('aria-expanded',String(on))}
burger.onclick=()=>expand(!menu.classList.contains('open'))
document.addEventListener('click',e=>{if(!e.target.closest('#hamburger'))expand(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.classList.contains('open')){expand(false);burger.focus()}})
let toastTimer
function toast(s){
  const el=$('#nbToast')||Object.assign(document.createElement('output'),{id:'nbToast'})
  const top=task.open?task:sceneBox.open?sceneBox:document.body
  top.appendChild(el);el.hidden=false;el.textContent=s
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,3000)
}
async function share(hash=location.hash){
 const url=urlFor(hash)
 try{
   if(navigator.share&&matchMedia('(pointer:coarse)').matches)await navigator.share({title:'NoisyBench',url})
   else{await navigator.clipboard.writeText(url);toast(L('Link copied','链接已复制'))}
 }catch(e){if(e.name!=='AbortError')prompt(L('Copy the link','复制链接'),url)}
}
$('[data-share]').onclick=()=>share(currentSection==='#animated'?NB3DPage.hash:currentSection==='#scenes'&&filterKey==='selected'?'#recon':currentSection==='#home'?($('#overview')?'&demo=1':''):currentSection==='#tasks'&&!$('#catalog').hidden?($('#capabilities')&&!$('#capabilities').hidden?'#coverage':'#catalog'):currentSection==='#tasks'?NBMotion.returnTo():currentSection)
localize()
const closeButton=`<button type="button" class="nb-icon" data-dismiss aria-label="${L('Close','关闭')}">${svg('close')}</button>`
const isOpen=d=>d.open
function present(d){
 if(!isOpen(d))d.showModal()
}
const wall=$('#worlds'),film=$('#contact-sheet'),wallButton=$('#motionWall')
const reconIds=Object.keys(NBStudies.selection)
const eligibleForReconstruction=r=>reconIds.includes(r.id)
const domainNames={
 all:L('All','全部'),selected:L('Reconstruction','重建入选'),urban:L('City & transit','城市交通'),robotics:L('Robotics','机器人'),interior:L('Indoors','室内'),
 nature:L('Outdoors','自然环境'),people:L('People','人物'),imported:'Haven'
}
let filterKey='all',motion=!reduce.matches,wallSeen=false,wallTimer=0,wallActive=false,activeTiles=[]
const domains=$('#domains')
const pickList=(id,n)=>`<button type="button" data-domain="${id}" aria-pressed="${id==='all'}">${domainNames[id]} <span>${n}</span></button>`
domains.innerHTML=Object.keys(domainNames).map(k=>pickList(k,D.scenes.filter(s=>k==='selected'?eligibleForReconstruction(s):k==='all'||k===s.domain).length)).join('')
wall.innerHTML=D.scenes.map((r,i)=>`<button type="button" data-show="${r.id}" data-domain-type="${r.domain}">
  <span class="nb-still"><img width="288" height="162" src="feature/worlds/${r.id}.webp?v=0a6b39696665" loading="lazy" alt=""><canvas width="288" height="162" aria-hidden="true"></canvas></span>
  <span class="nb-label">${esc(name(r))}</span></button>`).join('')
const tiles=$$('canvas',wall).map((el,i)=>({el,ctx:el.getContext('2d',{alpha:false}),i,button:el.closest('button')}))
function wallPaint(){
 if(film.readyState<2)return
 for(const {el,ctx,i}of activeTiles){
    ctx.drawImage(film,(i%5)*288,Math.floor(i/5)*162,288,162,0,0,288,162)
    el.classList.add('painted')
 }
}
function wallUpdate(){
 wallActive=motion&&wallSeen&&!document.hidden&&!$('dialog[open]')
 togglePlay(wallButton,motion,L('Pause films','暂停场景'),L('Play films','播放场景'),true)
 if(wallActive){
  if(film.paused)NBClip(film,'feature/worlds.mp4?v=c361424692dc').then(ok=>{if(ok&&wallActive&&film.paused)return film.play()}).catch(e=>{
    if(e.name==='AbortError'||!wallActive)return
    motion=false;wallUpdate()
  })
 }else film.pause()
}
function tick(){
 if(!wallActive||film.paused)return
 wallPaint()
 if(film.requestVideoFrameCallback)wallTimer=film.requestVideoFrameCallback(tick)
 else wallTimer=requestAnimationFrame(tick)
}
film.onplaying=()=>{
 if(film.cancelVideoFrameCallback)film.cancelVideoFrameCallback(wallTimer)
 else cancelAnimationFrame(wallTimer)
 tick()
}
function select(k){
 filterKey=k
 $$('[data-domain]',domains).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.domain===k)))
 for(const t of tiles)t.button.hidden=k==='selected'?!reconIds.includes(t.button.dataset.show):k!=='all'&&k!==t.button.dataset.domainType
 activeTiles=tiles.filter(t=>!t.button.hidden)
 wallPaint()
}
domains.onclick=e=>{const btn=e.target.closest('[data-domain]');if(btn){select(btn.dataset.domain);updateHash(filterKey==='selected'?'#recon':'#scenes')}}
wallButton.onclick=()=>{motion=!motion;wallUpdate()}
select('all')
new IntersectionObserver(entries=>{wallSeen=entries.at(-1).isIntersecting;wallUpdate()},{rootMargin:'230px 0px'}).observe(wall)
document.addEventListener('visibilitychange',()=>{wallUpdate()})
new MutationObserver(()=>{wallUpdate()}).observe(document.body,{attributes:true,attributeFilter:['open'],subtree:true})
/* The downloadable pack reuses the same lossless raster. No copy of a novel camera is included. */
const enc=new TextEncoder()
function zip(entries){
 const blocks=[],directory=[]
 const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let n=0;n<8;n++)c=(c>>>1)^((c&1)?0xedb88320:0);return c>>>0})
 const u16=n=>new Uint8Array([n&255,n>>>8&255])
 const u32=n=>new Uint8Array([n&255,n>>>8&255,n>>>16&255,n>>>24&255])
 let offset=0
 for(const [name,content]of entries){
   const v=typeof content==='string'?enc.encode(content):content
   const title=enc.encode(name)
   let crc=-1;for(const b of v)crc=(crc>>>8)^crcTable[(crc^b)&255];crc^=-1
   const shared=[u16(20),u16(0),u16(0),u16(0),u16(33),u32(crc),u32(v.length),u32(v.length),u16(title.length),u16(0)]
   const hdr=new Blob([u32(0x04034b50),...shared,title])
   blocks.push(hdr,v)
   directory.push(new Blob([u32(0x02014b50),u16(20),...shared,u16(0),u16(0),u16(0),u32(0),u32(offset),title]))
   offset+=hdr.size+v.length
 }
 const central=new Blob(directory)
 return new Blob([...blocks,central,u32(0x06054b50),u16(0),u16(0),u16(entries.length),u16(entries.length),u32(central.size),u32(offset),u16(0)],{type:'application/zip'})
}
async function getBytes(path,signal){
 const r=await fetch(path,{signal})
 if(!r.ok)throw Error('Unavailable source')
 return new Uint8Array(await r.arrayBuffer())
}
async function unpack(clip,signal){
 const z=await getBytes('play/atlas/bits/'+clip+'.bin?v=0a6b39696665',signal)
 if(z[0]!==31||z[1]!==139)return z
 const r=new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))
 return new Uint8Array(await new Response(r).arrayBuffer())
}
async function packWorld(r,packed){
 const rig=await getBytes('feature/rigs/'+r.id+'.npz?v=0a6b39696665')
 const data=NBWorlds[r.id]
 const q={...data.question,question:cn?data.zh:data.question.question}
 const intro=L('The input contains every decoded frame. The frames are binary and packed most significant bit first. No resizing or re-encoding.','输入包含解码后的所有帧。二值像素按时间、行、列排列，每个字节从最高位开始读取。没有缩放或重新编码。')
 const instructions=`${intro}

${q.question}

question.json        Prompt, camera conventions, sample times and output format
calibration.npz      Input camera only
pixels.bits          1 bit per pixel
read.py              Python 3 + NumPy, no internet access

python read.py
`
 const script=`"""Decode all original binary frames to a uint8 [T,H,W] array. No network or model."""
from pathlib import Path
import hashlib,json
import numpy as np
here=Path(__file__).resolve().parent
metadata=json.loads((here/'question.json').read_text(encoding='utf-8'))['input']
shape=tuple(metadata[k]for k in ('frames','height','width'))
data=np.unpackbits(np.fromfile(here/'pixels.bits',dtype='uint8'),bitorder='big').reshape(shape)*255
assert hashlib.sha256(data.tobytes()).hexdigest()==metadata['pixel_sha256']
assert hashlib.sha256((here/'calibration.npz').read_bytes()).hexdigest()=='${data.calibration_sha256}'
if __name__=='__main__':
    with (here/'frames.npy').open('xb')as dest:np.save(dest,data,allow_pickle=False)
    print('frames.npy',data.shape,metadata['fps'],'fps')
`
 const file=zip([['README.txt',instructions],['question.json',JSON.stringify(q,null,2)+'\n'],['pixels.bits',packed],['calibration.npz',rig],['read.py',script]])
 const a=document.createElement('a'),url=URL.createObjectURL(file)
 a.href=url;a.download='NoisyBench-'+r.id+'-reconstruction.zip';a.click()
 setTimeout(()=>URL.revokeObjectURL(url),30000)
}

/* A single clock drives the colour plate and the exact binary render. */
let disposeScene=null,sceneState='',qActive=0
const sourceModes=[L('Render','彩色原片'),L('Noise','噪点输入')]
function screenWorld(r,motion=null){
 if(sceneBox.open&&sceneState===r.id&&Boolean(motion)===sceneBox.classList.contains('nb-probe'))return
 sceneBox.classList.toggle('nb-probe',!!motion)
 disposeScene?.();sceneState=r.id
 const meta=NBWorlds[r.id]
 const {width:w,height:h,frames:n,fps}=meta.question.input
 sceneBox.innerHTML=`<div class="nb-toolbar">
  <div><h2 id="worldName">${esc(name(r))}</h2><p>${r.id} · ${r.origin} · ${n} ${L('frames','帧')} · ${fps} fps</p></div>
  <div class="nb-screenActions"><button type="button" class="nb-icon" data-sc="prev" aria-label="${L('Previous scene','上一场景')}">‹</button><button type="button" class="nb-icon" data-sc="next" aria-label="${L('Next scene','下一场景')}">›</button>${closeButton}</div>
 </div>
 <div class="nb-world">
  <div class="nb-left">
   <div class="nb-lens" style="aspect-ratio:${w}/${h}"><video muted playsinline preload="auto" loop poster="feature/worlds/${r.id}.webp?v=0a6b39696665" aria-label="${esc(name(r))}"></video><canvas width="${w}" height="${h}" hidden></canvas><span class="nb-fail" hidden role="alert"></span></div>
   <div class="nb-timeline">
    <button type="button" data-step="-1" aria-label="${L('Previous frame','上一帧')}" title="${L('Previous frame','上一帧')}"><svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" style="transform:scaleX(-1)"><path d="M4 4v12l9-6zM14 4h2v12h-2z"/></svg></button>
    <button type="button" data-sc="play" aria-label="${L('Play','播放')}">${svg('play')}</button>
    <button type="button" data-step="1" aria-label="${L('Next frame','下一帧')}" title="${L('Next frame','下一帧')}"><svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" style="transform:scaleX(1)"><path d="M4 4v12l9-6zM14 4h2v12h-2z"/></svg></button>
    <input type="range" min="0" value="0" step="1" max="${n-1}" aria-label="${L('Frame','帧')}">
    <output>000 / ${num(n-1)}</output>
   </div>
   <div class="nb-after">
    <div class="nb-pick" role="group" aria-label="${L('Input','画面')}">${sourceModes.map((x,i)=>`<button type="button" data-world-mode="${i}" aria-pressed="${i===0}">${x}</button>`).join('')}</div>
    <button type="button" class="nb-text" data-sc="share">${L('Share this scene','分享场景')}</button>
   </div>
  </div>
  <div class="nb-worldAside">
   <p class="nb-source-note">${L('Scene preview. A question can use another camera or excerpt. Open it to see its exact input.','这里展示场景全貌。各题可能更换机位或截取片段，打开题目可查看实际评测输入。')}</p>
   <h3>${L('Five questions','本场景的 5 道题')}</h3>
   ${itemsFor(r.id).map(q=>`<button class="nb-prompt" data-open="${q.no}"><b style="color:${NBMap.colors[q.group][1]}">${num(q.no)}　${esc(skill(q))}</b><span>${esc(T(q.questions))}</span></button>`).join('')}
   ${itemsFor(r.id).some(q=>q.skill==='surface_path')?`<a class="nb-text nb-point" href="paths/index.html?scene=${r.id}&amp;lang=${lang}">${L('Triangulate a point in two views','在两个机位中标出同一个点')} →</a>`:''}
   ${r.id==='N03'?`<a class="nb-text nb-point" href="reconstruct/index.html?lang=${lang}">${L('Compare three reconstructions','对比三种重建结果')} →</a>`:''}
   <details class="nb-rec">
     <summary>${L('3D reconstruction','独立三维重建')}</summary>
     <p class="mv-why">${esc(NBStudies.selection[r.id]?.[cn?0:1]||'')}</p>
     <p>${esc(cn?meta.zh:meta.question.question)}</p>
     <p>${L('All original frames, camera calibration and a NumPy reader.','含全部原始帧、相机标定和 NumPy 读取程序。')}</p>
     <button type="button" class="nb-dark" data-sc="zip">${svg('download')}${L('Download input','下载重建输入')}</button>
     <p class="nb-problem" hidden role="alert"></p>
   </details>
  </div>
 </div>`
 const $s=s=>$(s,sceneBox),control=k=>$s('[data-sc="'+k+'"]')
 const video=$s('video'),cv=$s('canvas'),ctx=cv.getContext('2d',{alpha:false})
 const img=ctx.createImageData(w,h),bytes=new Uint32Array(img.data.buffer)
 if(motion&&eligibleForReconstruction(r)&&!motion.preview){
    const rec=$s('.nb-rec')
    rec.open=true
    $s('.nb-worldAside').prepend(rec)
 }
 const progress=$s('input'),output=$s('output'),problem=$s('.nb-fail')
 const ctrl=new AbortController()
 let want=motion?motion.running:!reduce.matches
 const filmReady=NBClip(video,'play/atlas/reference/'+r.id+'.mp4')
 let view=0,idx=-1,blob,fetching,frame=0,ended=false,when=0
 const get=async()=>{
   if(blob)return blob
   if(!fetching)fetching=unpack(meta.binary,ctrl.signal).then(value=>{
     if(value.byteLength*8!==w*h*n)throw Error('Incomplete binary source')
     return blob=value
   }).finally(()=>fetching=null)
   return fetching
 }
 function paint(i){
   if(ended||i===idx)return
   idx=i
   if(view&&blob){
     for(let j=0,k=idx*w*h;j<w*h;j++,k++)bytes[j]=(blob[k>>3]>>(7-(k&7)))&1?0xffffffff:0xff000000
     ctx.putImageData(img,0,0)
   }
   output.value=num(idx)+' / '+num(n-1);progress.value=idx
   cv.dataset.frame=idx
 }
 const toFrame=t=>Math.min(n-1,Math.max(0,Math.floor(t*fps+.00001)))
 function update(){
    if(ended)return
    togglePlay(control('play'),!video.paused,L('Pause','暂停'),L('Play','播放'))
    paint(toFrame(video.currentTime))
 }
 function cancel(){
   if(video.cancelVideoFrameCallback)video.cancelVideoFrameCallback(frame)
   else cancelAnimationFrame(frame)
 }
 function sync(_,meta){
    if(ended||video.paused)return
    paint(toFrame(meta?.mediaTime??video.currentTime))
    frame=video.requestVideoFrameCallback?video.requestVideoFrameCallback(sync):requestAnimationFrame(sync)
 }
 video.onplaying=()=>{cancel();update();sync()}
 video.onpause=()=>{cancel();update()}
 video.onseeked=update
 function fail(){
   if(ended)return
   problem.hidden=false
   problem.textContent=L('Could not load this sequence. Close and reopen the scene to retry.','画面加载失败。请关闭后重新打开。')
 }
 video.onerror=fail
 async function play(){
   if(await filmReady && want && !ended && !task.open){
     video.play().catch(e=>{if(e.name!=='AbortError'){want=false;update()}})
   }
 }
 function run(){
   want=video.hasAttribute('src')?video.paused:!want
   if(want)play()
   else video.pause()
 }
 control('play').onclick=run
 $s('.nb-lens').onclick=run
 const isRebuild=motion&&eligibleForReconstruction(r)&&!motion.preview
 control('share').onclick=()=>share((isRebuild?'#rebuild-':'#scene-')+r.id)
 for(const key of ['prev','next'])control(key).onclick=()=>{
    const set=isRebuild?reconIds.map(id=>lookup[id]):activeTiles.some(t=>t.button.dataset.show===r.id)?activeTiles.map(x=>lookup[x.button.dataset.show]):D.scenes
    const next=set[(set.indexOf(r)+set.length+(key==='prev'?-1:1))%set.length]
    if(next){updateHash((isRebuild?'#rebuild-':'#scene-')+next.id);screenWorld(next,motion?{running:!video.paused,noise:!!view,frame:0,preview:!isRebuild}:null)}
 }
 let stepToken=0
 progress.oninput=async()=>{
   const to=+progress.value,token=++stepToken
   want=false;video.pause();paint(to)
   if(await filmReady&&!ended&&token===stepToken)video.currentTime=(to+.1)/fps
 }
 $$('[data-step]',sceneBox).forEach(b=>b.onclick=()=>{
   progress.value=(+progress.value+Number(b.dataset.step)+n)%n;progress.oninput()
 })
 const modeButtons=$$('[data-world-mode]',sceneBox)
 modeButtons.forEach(b=>b.onclick=async()=>{
    const target=+b.dataset.worldMode,req=++when
    try{
      if(target)await get()
      if(ended||when!==req)return
      view=target
      modeButtons.forEach(x=>x.setAttribute('aria-pressed',String(x===b)))
      problem.hidden=true;cv.hidden=!view;idx=-1;update()
    }catch(e){fail()}
 })
 control('zip').onclick=async()=>{
    const b=control('zip');b.disabled=true
    const warning=$s('.nb-problem');warning.hidden=true
    try{const v=await get();if(!ended)await packWorld(r,v)}
    catch(e){warning.hidden=false;warning.textContent=L('Download failed. Please retry.','下载失败，请重试。')}
    finally{b.disabled=false}
 }
 let releaseDisplay=null
 disposeScene=()=>{
   releaseDisplay?.()
   ended=true;cancel();ctrl.abort();video.releaseClip?.();disposeScene=null;sceneState=''
 }
 if(!eligibleForReconstruction(r))$s('.nb-rec').remove()
 sceneBox.scrollTop=0;present(sceneBox);update();wallUpdate()
 releaseDisplay=window.NBDisplay?.attach({host:$s('.nb-lens'),width:w,height:h,reference:video,cover:cv})
 if(motion){
   filmReady.then(async ok=>{
      if(!ok||ended||stepToken)return
      if(motion.noise&&!when)await modeButtons[1].onclick()
      if(ended||stepToken)return
      video.currentTime=((motion.frame+(r.id==='HF03'?168:0))%n+.1)/fps
      update()
      if(want)play()
   })
 }else if(want)play()
}

/* Hash routes point to questions by number. The full rubric and any prior
   visitor response stay out of the share URL. Reuse the isolated player for drafts. */
let previous='#tasks',priorScene='#scenes',boxKey,embedded,connected=false,entryFrom=null
function updateHash(h){history.replaceState(history.state,'',urlFor(h))}
function visit(h){history.pushState({nb:true},'',urlFor(h))}
function routeTask(n,scope){
 if(!D.items[n-1])return
 if(!task.open){entryFrom=document.activeElement;present(task)}
 const details={nb:'visit',item:n,box:scope}
 if(!embedded){
   embedded=document.createElement('iframe')
   embedded.title=L('NoisyBench question','NoisyBench 试题')
   embedded.src='play/?lang='+lang+'&n='+n+(scope?'&box='+scope:'')
   embedded.allow='clipboard-write;fullscreen'
   task.appendChild(embedded)
 }else if(connected)embedded.contentWindow.postMessage(details,location.origin)
 else{
   embedded.src='play/?lang='+lang+'&n='+n+(scope?'&box='+scope:'')
 }
 qActive=n
 if(sceneBox.open)$('video',sceneBox).pause()
}
function goTask(n,scope,back){
 const h='#q-'+num(n)
 if(!D.items[n-1])return
 previous=back||location.hash||'#tasks';boxKey=scope
 visit(h);routeTask(n,scope)
}
function dismiss(returnHash){
 if(task.open)task.close()
 if(returnHash)updateHash(previous)
 qActive=0;boxKey=null
 if(entryFrom?.isConnected)entryFrom.focus({preventScroll:true})
 entryFrom=null
}
window.addEventListener('message',e=>{
 if(!embedded||e.source!==embedded.contentWindow||e.origin!==location.origin||!e.data)return
 const d=e.data
 if(d.nb==='ready'){connected=true;return}
 if(!task.open)return
 if(d.nb==='close')dismiss(true)
 if(d.nb==='page'&&Number.isInteger(d.item)&&D.items[d.item-1]){
    qActive=d.item
    updateHash('#q-'+num(qActive))
 }
 if(d.nb==='share')share('#q-'+num(qActive))
})
task.addEventListener('cancel',e=>{
 e.preventDefault()
 if(connected)embedded.contentWindow.postMessage({nb:'end'},location.origin)
 else dismiss(true)
})
function closeScene(){
 if(!sceneBox.open)return
 if(/^#(?:scene|rebuild)-/.test(location.hash))updateHash(priorScene)
 sceneBox.close();disposeScene?.()
}
for(const el of [sceneBox]){
 el.addEventListener('cancel',e=>{
   if(el===sceneBox){e.preventDefault();closeScene()}
 })
 el.addEventListener('click',e=>{
   if(e.target.closest('[data-dismiss]')||e.target===el&&outside(el,e)){
     if(el===sceneBox)closeScene();else el.close()
   }
 })
}
function outside(d,e){const r=d.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom}
document.addEventListener('click',e=>{
 const a=e.target.closest('[data-show]'),q=e.target.closest('[data-open]')
 if(q?.closest('.nt-links,.nc-grid,.nf-stage')||q?.classList.contains('ns-feature')||q?.classList.contains('ns-sample')){
   if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return
   e.preventDefault()
 }
 const target3d=e.target.closest('[data-rebuild]')
 if(target3d&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&e.button===0){
    e.preventDefault()
    priorScene=target3d.closest('#taxonomy')?'#taxonomy':NBMotion.returnTo();visit(target3d.hash)
    screenWorld(lookup[target3d.hash.slice('#rebuild-'.length)],{running:!reduce.matches,noise:false,frame:0})
    return
 }
 const hi=e.target.closest('[data-band="3"] [data-sample]')
 if(hi&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&e.button===0){
    e.preventDefault()
    priorScene='#tasks';visit(hi.hash)
    screenWorld(lookup[hi.dataset.sample],{running:NBMotion.running,noise:NBMotion.noise,frame:NBMotion.frame,preview:true})
    return
 }
 if(a&&lookup[a.dataset.show]){
    priorScene=location.hash||'#scenes'
    visit('#scene-'+a.dataset.show);screenWorld(lookup[a.dataset.show])
    if(a.classList.contains('nb-sample')&&eligibleForReconstruction(lookup[a.dataset.show])){
       const rec=$('.nb-rec',sceneBox)
       rec.open=true;rec.scrollIntoView({block:'nearest',behavior:'instant'})
    }
 }
 if(q){
    const scope=sceneBox.open?'scene':'all'
    goTask(+q.dataset.open,scope,q.closest('#taxonomy')?'#taxonomy':null)
 }
})
let currentSection='#home'
const sectionOf=a=>a.hash
const masthead=$('#home'),topBar=$('body>header')
const tabs=$$('#nav a').map(a=>[a,$(sectionOf(a))])
document.addEventListener('click',ev=>{
  if(ev.defaultPrevented||ev.button!==0||ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey)return
  if(location.hash==='#taxonomy'&&ev.target.closest('a[href="#taxonomy"]')){
    ev.preventDefault()
    NBMotion.route('#taxonomy')
  }
})
function highlight(){
 if(!window.noisyGuide)topBar.classList.toggle('night',masthead.getBoundingClientRect().bottom>topBar.offsetHeight*.7)
 const cut=Math.min(innerHeight*.28,topBar.offsetHeight+96)
 const here=tabs.filter(([a,x])=>x&&x.getBoundingClientRect().top<cut).at(-1)||tabs[0]
 currentSection=sectionOf(here[0])
 if(innerHeight+scrollY>=document.documentElement.scrollHeight-5)currentSection='#resources'
 for(const [a]of tabs){
    if(sectionOf(a)===currentSection)a.setAttribute('aria-current','location')
    else a.removeAttribute('aria-current')
 }
}
let changing=0
window.addEventListener('scroll',()=>{
  if(!changing)changing=requestAnimationFrame(()=>{changing=0;highlight()})
},{passive:true})
function route(){
 const h=location.hash
 if(['#catalog','#coverage','#phase-1','#phase-2'].includes(h)){
   location.replace('inventory/?lang='+lang+'#'+({'#phase-1':'L','#phase-2':'H','#coverage':'skills'}[h]||'main'));return
 }
 const alt=/^#q-(\d{1,3})$/.exec(h)
 const remap={"24":"07","23":"08","25":"09","26":"10","49":"23","48":"24","47":"25","50":"26"}
 if(alt&&remap[+alt[1]]){location.replace('#basic-'+remap[+alt[1]]);return}
 
 const q=/^#q-(\d{1,3})$/.exec(h)
 const e=/^#(?:scene|rebuild)-([A-Z]{1,2}\d{2})$/.exec(h)
 if(!q&&task.open){
    if(embedded&&connected)embedded.contentWindow.postMessage({nb:'end'},location.origin)
    dismiss(false)
 }
 if(q&&+q[1]===201){updateHash('#challenge');$('#challenge').scrollIntoView({behavior:'instant'});return}
 if(q&&D.items[+q[1]-1]){
    if(!task.open)previous='#tasks'
    if(qActive!==+q[1]||!task.open)routeTask(+q[1],boxKey)
    return
 }
 if(e&&lookup[e[1]]){
    const direct=h.startsWith('#rebuild-')&&reconIds.includes(e[1])
    if(!direct&&h.startsWith('#rebuild-'))updateHash('#scene-'+e[1])
    if(direct&&!sceneBox.open)priorScene='#scenes'
    screenWorld(lookup[e[1]],direct?{running:!reduce.matches,noise:false,frame:0}:null)
    return
 }
 if(sceneBox.open)closeScene()
 if(h==='#scenes'||h==='#recon'){
  select(h==='#recon'?'selected':'all')
  NBMotion.route(h);$('#scenes').scrollIntoView({behavior:'instant'});highlight();return
 }
 if(NBMotion.route(h)){highlight();return}
 highlight()
}
NBChallenge($('#challenge'),cn)
window.addEventListener('hashchange',route)
if(document.readyState==='loading'&&/^#(basic|cartoon|catalog|tasks|controls|same|order|taxonomy|phase-|coverage)/.test(location.hash))document.addEventListener('DOMContentLoaded',route,{once:true})
else route()
})();
/* N03 measured fits */
;document.querySelectorAll('[data-mesh-example]').forEach(a=>{
    const u=new URL(a.href);u.searchParams.set('lang',document.documentElement.lang==='zh'?'zh':'en');a.href=u.href
  })