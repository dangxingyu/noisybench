/* The public viewer has both answers and 3D sources. Its files never enter model requests. */
(() => {
'use strict'
const root=document.getElementById('animated')
const CN=document.documentElement.lang.startsWith('zh'), L=(c,e)=>CN?c:e, at=x=>x[CN?0:1]
const groups=NBStudies.groups
const cue=L(['方向与位移','快慢与重复','同步与先后','运动分组','追踪与遮挡','人体动作','相对运动','旋转与位姿','从运动恢复形状','运动中读标记'],['Direction','Repetition','Event order','Grouping','Occlusion','Body motion','Relative motion','Rotation','Shape from motion','Reading in motion'])
const $=s=>root.querySelector(s), all=s=>[...root.querySelectorAll(s)]
const letters='ABCD',num=n=>String(n).padStart(2,'0')
const icon=n=>`<svg aria-hidden="true"><use href="#${n}"/></svg>`
const link=i=>'#mid-'+num(i+1)
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const posters=window.NB3DPosters||[]
const still=k=>posters[k]||'feature/mid/'+groups[k].poster
const modes=L(['彩色对照','噪声','细噪声'],['RGB','Noise','Fine noise'])
const home=window.NB3DOffline?'https://dangxingyu.github.io/noisybench/metrics/?lang='+L('zh','en')+'&build=58256fb17823':''
root.innerHTML=`<div class="mv-head">
  <div><h2 id="mv-title">${L('中阶 · 3D 卡通场景','Intermediate 3D scenes')}</h2>
  <p>${L('7 个场景，10 组题。每组用同一道问题测试四段动画，四个选项各有一次是正确答案。','Seven scenes, ten question groups. Each group uses one prompt and four animations, one for each answer.')}</p></div>
  <a href="${home||'metrics/?lang='+L('zh','en')+'&build=58256fb17823'}#groups">${L('出题与评分','Design and scoring')}</a>
 </div>
 <div class="mv-feature">
  <div class="mv-player">
    <div class="mv-screen">
     <img alt="" class="mv-poster" hidden>
     <canvas class="mv-film" width="960" height="540" aria-label="${L('三维动画','3D animation')}" role="img" hidden></canvas>
     <canvas class="mv-quad" width="1280" height="720" hidden aria-label="${L('四版同帧对照','Four takes at the same frame')}" role="img"></canvas>
     <button class="mv-cover" type="button" aria-label="${L('播放','Play')}"></button>
     <div class="mv-keys" hidden></div>
     <div class="mv-fail" hidden role="status"></div>
    </div>
    <div class="mv-timeline">
     <button class="mv-go" type="button"></button>
     <button data-move="-1" aria-label="${L('上一帧','Previous frame')}" title="${L('上一帧','Previous frame')}">‹</button>
     <button data-move="1" aria-label="${L('下一帧','Next frame')}" title="${L('下一帧','Next frame')}">›</button>
     <input type="range" min="0" value="0" step="1" aria-label="${L('帧','Frame')}">
     <output></output>
     <select aria-label="${L('播放速度','Playback speed')}"><option value=".25">0.25×</option><option value=".5">0.5×</option><option value="1" selected>1×</option></select>
    </div>
    <div class="mv-actions">
     <div class="mv-switch" role="group" aria-label="${L('画面模式','Appearance')}">${modes.map((t,i)=>`<button type="button" data-look="${i}" aria-pressed="${i===0}">${t}</button>`).join('')}</div>
     <button type="button" id="mv-all" aria-pressed="false">${L('四版同播','Compare all four')}</button>
    </div>
  </div>
  <div class="mv-test">
   <div class="mv-kicker"><span></span><div class="mv-takes" role="group" aria-label="${L('切换版本','Select a take')}"></div></div>
   <h3></h3><p class="mv-text"></p>
   <div class="mv-set"></div>
   <div class="mv-outcome" role="status"></div>
   <div class="mv-check"><button type="button" id="mv-evidence"></button><button type="button" id="mv-next"></button></div>
  </div>
 </div>
 <div id="mv-review" hidden></div>
 <div class="mv-menu">${groups.map((g,i)=>`<a href="${link(i*4)}" data-series="${i}">
  <img loading="lazy" src="${still(i)}" alt="" width="320" height="180">
  <b>${at(g.title)}</b><span>${cue[i]}</span></a>`).join('')}</div>
 <p class="mv-foot">${L('场景来自 Haven Feng 的 Blender 源文件。正式评测使用噪声 MP4。彩色对照与细噪声预览共用动作和机位，网页实时绘制的像素可能因设备略有不同。40 道题按 10 组报告，另列四版全对率。','Adapted from Haven Feng’s Blender scenes. Score the noise MP4s. RGB controls and fine-noise previews share the motion and cameras. Live rendering can vary slightly by device. Report the 40 answers by group, including the share of groups correct on all four takes.')}</p>`
const canvas=$('.mv-film'),quad=$('.mv-quad'),ctx=quad.getContext('2d',{alpha:false}),rail=$('.mv-timeline input'),out=$('.mv-timeline output')
const frameText=out.appendChild(document.createTextNode(''))
let which=24, g=groups[6], selected=g.versions[0],visible=false,played=!motion.matches,view=0,quadMode=false,active=false
let current=null,loading=null,player,raf,tt=null,t=0,sample=0,shown=-1,rate=1,review=false,failed=false
let lost=false,generation=0
const results=new Map()
const mark=(b,p)=>b.setAttribute('aria-pressed',String(p))
const buttonUpdate=()=>{
 const s=played?L('暂停','Pause'):L('播放','Play')
 $('.mv-go').innerHTML=icon(played?'pause':'play')
 $('.mv-go').setAttribute('aria-label',s);$('.mv-go').title=s
 $('.mv-cover').setAttribute('aria-label',s)
 $('.mv-cover').innerHTML=played?'':icon('play')
 $('.mv-cover').classList.toggle('paused',!played)
}
function answer(){
 const result=results.get(which),has=result!==undefined,correct=result===selected.index
 for(const b of all('[data-answer]')){
  const k=+b.dataset.answer
  mark(b,k===result)
  b.classList.toggle('mv-hit',(has||review)&&k===selected.index)
  b.classList.toggle('mv-miss',has&&k===result&&!correct)
  b.querySelector('i').textContent=((has||review)&&k===selected.index)?'✓':has&&k===result?'×':''
 }
 const o=$('.mv-outcome')
 o.textContent=has||review?((has?(correct?L('答对了。','Correct. '):L('正确答案为 ','Correct answer ')+letters[selected.index]+L('。','. ')):'')+at(selected.e)):''
 $('#mv-evidence').textContent=review?L('收起对照','Hide comparison'):L('查看四版依据','Compare evidence')
 $('#mv-review').hidden=!review
 if(!review)return
 $('#mv-review').innerHTML=`<div class="mv-prov"><h4>${L('四版对照','Four controlled takes')} · ${g.series}</h4><p>${at(g.method)}</p></div><div class="mv-evidence-list">`+g.versions.map((z,k)=>`<a href="${link(4*Math.floor(which/4)+k)}" data-v="${k}" ${z===selected?'aria-current="true"':''}><b>${z.id}　${letters[z.index]} · ${at(g.choices)[z.index]}</b><span>${at(z.e)}</span></a>`).join('')+`</div><small>${L('帧号从 0 开始。切换版本时保留当前帧。','Frames are zero-based. Switching takes preserves time.')}</small>`
}
// A group card depicts exactly the first RGB pose of its first take.
 // Never reveal that card over a different take, a moving playhead, a
 // noise comparison, or while the previous group's poster is decoding.
const poster=$('.mv-poster')
function syncPoster(){
 const valid=(lost||!player||current!==g)&&!view&&!quadMode&&selected===g.versions[0]&&t===0
 poster.hidden=true
 if(!valid)return
 const file=still(which>>2)
 if(poster.getAttribute('src')!==file){
   poster.src=file
   return
 }
 poster.hidden=!(poster.complete&&poster.naturalWidth>0)
}
poster.addEventListener('load',syncPoster)
function updateText(){
 const k=which>>2
 syncPoster()
 $('.mv-kicker span').textContent=g.series+' · '+cue[k]+' · '+(g.n/g.fps)+' s · '+g.fps+' fps'
 $('.mv-takes').innerHTML=g.versions.map((x,i)=>`<a data-v="${i}" href="${link(k*4+i)}" ${x.id===selected.id?'aria-current="true"':''}>${x.id}</a>`).join('')
 $('.mv-test h3').textContent=at(g.title)
 $('.mv-text').textContent=at(g.q)
 $('.mv-set').innerHTML=at(g.choices).map((x,k)=>`<button type="button" data-answer="${k}"><b>${letters[k]}</b><span>${x}</span><i></i></button>`).join('')
 $('.mv-keys').innerHTML=g.versions.map((x,i)=>`<a href="${link(k*4+i)}" data-v="${i}" ${x.id===selected.id?'aria-current="true"':''}>${x.id}</a>`).join('')
 $('#mv-next').textContent=(which%4===3?L('下一组','Next group'):L('下一版','Next take'))+' →'
 for(let b of all('[data-series]'))if(+b.dataset.series===k)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current')
 rail.max=g.n-1;canvas.setAttribute('aria-label',at(g.title)+' · '+selected.id)
 answer();progress();buttonUpdate()
}
/* nb-viewport-48 */
/* nb-mid-clock-48 */
// t is elapsed source time in frames. sample selects the last displayed
// pose independently of later speed changes. Only regular refreshes use
// phase continuity. Allow millisecond timer quantization and use a narrow
// hysteresis around the half-step correction. No elapsed time is discarded.
function frameIndex(){return Math.floor(sample+1.e-7)%g.n}
function advance(ms){
 const delta=ms*.001*g.fps
 t+=delta*rate
 const step=Math.round(2*delta)*.5
 if(Math.abs(step-delta)>.08){sample=Math.max(sample,t);return}
 const predicted=sample+step*rate
 const drift=(t-predicted)/rate
 const quantum=step===.5 ? .5 : 1
 const correction=Math.abs(drift)>.5*quantum+.08?Math.round(drift/quantum)*quantum:0
 sample=Math.max(sample,predicted+correction*rate)
}
function progress(){
 const current=frameIndex()
 if(rail.valueAsNumber!==current)rail.value=current
 const label=String(current).padStart(3,'0')+' / '+(g.n-1)
 if(frameText.nodeValue!==label)frameText.nodeValue=label
}
function render(force=false){
 // Use the same continuous rig pose at each display sample as in the authored sequence.
 const k=Math.max(0,Math.min(g.n-1,frameIndex()))
 const j=k*(g.keys-1)/(g.n-1)
 if(shown===j&&!force)return
 progress()
 if(lost||!player||current!==g){syncPoster();return}
 const mode=['color','noise','fine'][view]
 /* nb-quad-sheet-48 */
 const sheet=quadMode&&player.quadReady?.()
 const w=sheet?1280:view||quadMode?640:1152
 if(canvas.width!==w){canvas.width=w;canvas.height=w*9/16}
 const drawTake=(take,tile=-1)=>player.show(take.index,j,mode,mode==='color'?g.seed:(take.seed??g.seed),tile)
 if(sheet){
  g.versions.forEach(drawTake)
  ctx.drawImage(canvas,0,0)
 }else if(quadMode){
  g.versions.forEach((take,i)=>{
   drawTake(take)
   ctx.drawImage(canvas,(i%2)*640,Math.floor(i/2)*360,640,360)
  })
 }else drawTake(selected)
 if(force){
  poster.hidden=true;canvas.hidden=quadMode;quad.hidden=!quadMode;$('.mv-keys').hidden=!quadMode
 }
 shown=j
}
function tick(now){
 if(!active)return
 if(tt!==null)advance(Math.max(0,now-tt))
 tt=now;render()
 raf=requestAnimationFrame(tick)
}
async function ensure(){
 if(lost||current===g||loading===g||failed)return
 const toLoad=g,epoch=++generation
 loading=toLoad
 try{
  if(!player)player=NBMotion3D.init(canvas)
  const geom=await NBMotion3D.load('feature/mid/'+toLoad.file)
  if(lost||epoch!==generation||g!==toLoad)return
  if(geom.n!==toLoad.keys)throw new Error('Invalid animation key count')
  player.bind(geom,toLoad.series==='G04')
  current=toLoad
  render(true)
 }catch(e){
  if(lost||epoch!==generation||g!==toLoad)return
  failed=true
  const box=$('.mv-fail');box.hidden=false
  box.innerHTML=L('三维动画加载失败。请检查网络或 WebGL 2 支持。','Could not load animation. Check the connection and WebGL 2 support. ')+`<button type="button" id="mv-retry">${L('重试','Retry')}</button>`
 }finally{
  if(epoch===generation){
   if(loading===toLoad)loading=null
   if(toLoad===g)run()
  }
 }
}
function run(){
 const ok=visible&&!lost&&!document.hidden&&!document.querySelector('dialog[open]')
 if(ok&&!failed&&current!==g)ensure()
 const next=ok&&played&&current===g&&!failed
 if(next===active)return
 active=next
 cancelAnimationFrame(raf);tt=null
 if(active)raf=requestAnimationFrame(tick)
}
function play(on){
 played=on
 if(!on){t=sample=frameIndex();render()}
 buttonUpdate();run()
}
function seek(j){t=sample=Math.max(0,Math.min(g.n-1,j));play(false)}
function change(k){
 if(k<0||k>=40)return
 const was=g;which=k;g=groups[k>>2];selected=g.versions[k%4]
 if(g!==was){t=sample=0;shown=-1;failed=review=false;$('.mv-fail').hidden=true;canvas.hidden=quad.hidden=$('.mv-keys').hidden=true}
 updateText();render(true);run()
}
function navigate(k,scroll=false){
 const hash=link(k)
 if(!window.NB3DOffline)history.replaceState(history.state,'',hash)
 else try{history.replaceState(null,'',hash)}catch{}
 change(k)
 if(scroll)root.scrollIntoView({behavior:'instant'})
}
function route(hash){
 const m=hash.match(/^#mid-(\d{2})$/)
 if((!m||+m[1]<1||+m[1]>40)&&!['#animated','#cartoon'].includes(hash))return false
 if(m)change(+m[1]-1)
 root.scrollIntoView({behavior:'instant'})
 return true
}
root.addEventListener('click',e=>{
 const b=e.target.closest('a,button')
 if(!b||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
 const d=b.dataset
 if(d.v!==undefined){e.preventDefault();if(b.closest('.mv-keys')){quadMode=false;mark($('#mv-all'),false)}navigate((which>>2)*4+Number(d.v),!!b.closest('#mv-review'))}
 else if(d.series!==undefined){e.preventDefault();navigate(+d.series*4,true)}
 else if(d.answer!==undefined){results.set(which,+d.answer);answer()}
 else if(d.look!==undefined){
  view=+d.look;all('[data-look]').forEach(x=>mark(x,x===b));render(true)
 }else if(d.move)seek(frameIndex()+Number(d.move))
 else if(b.id==='mv-evidence'){review=!review;answer()}
 else if(b.id==='mv-all'){quadMode=!quadMode;mark(b,quadMode);render(true)}
 else if(b.id==='mv-next')navigate((which+1)%40)
 else if(b.id==='mv-retry'){failed=false;$('.mv-fail').hidden=true;current=null;run()}
 else if(b.matches('.mv-go,.mv-cover'))play(!played)
})
/* nb-viewport-controls-48 */
rail.onpointerdown=()=>{if(played)play(false)}
rail.oninput=()=>seek(+rail.value)
$('.mv-timeline select').onchange=e=>{rate=+e.target.value}
canvas.addEventListener('webglcontextlost',e=>{
 e.preventDefault()
 generation++;lost=true;active=false;failed=false;shown=-1
 current=player=loading=null;cancelAnimationFrame(raf)
 syncPoster();canvas.hidden=quad.hidden=$('.mv-keys').hidden=$('.mv-fail').hidden=true
})
canvas.addEventListener('webglcontextrestored',()=>{lost=false;run()})
new IntersectionObserver(es=>{visible=es.at(-1).isIntersecting;run()},{rootMargin:'150px 0px'}).observe($('.mv-feature'))
new MutationObserver(run).observe(document.body,{attributes:true,subtree:true,attributeFilter:['open']})
document.addEventListener('visibilitychange',run)
motion.addEventListener?.('change',()=>{if(motion.matches)play(false)})
updateText()
globalThis.NB3DPage={route,get current(){return selected.id},get ready(){return current===g&&!!player},get frame(){return frameIndex()},get hash(){return link(which)}}
if(window.NB3DOffline){window.addEventListener('hashchange',()=>route(location.hash));route(location.hash)}
})()
