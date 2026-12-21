/* Projected onto the display from the supplied sequence without browser video resampling. */
;(()=>{
'use strict'
const data={"moves":[["Skipping rope","Serving a tennis ball","A sideways shoulder bump","Taking a jump shot"],["原地跳绳","网球发球","侧身顶肩","跳起投篮"]],"correct":{"action":"C","shift":"right"},"id":"fbecc36b78c75a311428","x":[154.292,154.292,153.974,154.139,154.213,156.986,157.021,159.986,163.634,168.835,173.865,177.42,182.533,187.673,187.673,190.605,192.683,191.998,192.334,192.351,192.827,191.032,189.1,191.044,192.553,192.613,197.561,204.444,204.415,204.405,204.668,204.019,202.968,198.501,195.311,195.311,193.629,191.266,191.34,194.818,194.818,195.158,195.528,197.838,201.588,206.309,208.062,206.298,206.406,206.406,206.051,203.889,201.977,202.536,203.594,203.594,203.338,204.232,205.341,206.08,205.71,205.71,207.214,207.142,206.977,207.729,205.558,203.381,201.599,199.953,198.524,198.524,199.244,199.4,199.254],"early":154.99,"late":199.5,"distance":44.5,"order":[16,4,37,15,38,71,63,7,32,33,3,31,44,50,60,74,68,46,30,47,35,17,26,43,2,24,9,69,72,29,70,73,49,57,67,64,22,25,48,0,6,10,28,39,13,55,52,65,59,21,61,62,20,1,45,5,12,56,66,42,51,34,23,53,11,40,41,8,19,18,54,27,14,58,36],"tiles":[17,9,11,28,25,29,13,26,0,21,14,16,12,22,15,18,4,19,35,33,31,3,1,24,2,23,20,32,30,8,5,27,34,6,7,10],"sha256":"e46ec854bed142399a9831eb1f352bad6e333c94e98928521dd19be3903da05e","mp4":"35e3c4b8d2712dc7f2c6adc33416fc50fbdec558601f7582cda285fdf51a7857"}
const W=384,P=W*W,N=75,FPS=30
// gesture-raf-origin-48. Use the first visible RAF as the epoch. On displays
// close to 60/120 Hz, retain the actual difference from the nearest refresh
// slots and settle up to half a frame at a time. Quantized timestamps then
// cannot toggle back and forth across a cut. Other rates use elapsed time.
function mxClock(){
  let last=null,carry=0,drift=0;
  function reset(){last=null;carry=drift=0}
  function step(now,fps,limit){
    if(last===null){last=now;return 0}
    const dt=Math.max(0,Math.min(limit,now-last));
    last=Math.max(last,now);
    const raw=dt*fps/1000, slots=Math.round(dt*.12);
    if(slots&&Math.abs(dt-slots/.12)<=1.05){
      const advance=slots*fps/120;
      carry+=advance;
      drift+=raw-advance;
      if(Math.abs(drift)>=.5){
        // At e.g. 90 fps on a 120 Hz screen, settle at most 0.25 so
        // one refresh never advances two frames just to repay the debt.
        const payment=Math.sign(drift)*Math.min(.5,advance,Math.ceil(advance)-advance||.5);
        carry+=payment;
        drift-=payment
      }
    }else{
      carry+=raw+drift;
      drift=0
    }
    const n=Math.max(0,Math.floor(carry+1e-8));
    carry-=n;
    return n
  }
  return {reset,step}
}

const marks={
 play:'<path fill="currentColor" stroke="none" d="M5 3q0-1.4 1.6-.6l14 8.8q1.2.8 0 1.6l-14 8.8Q5 22.4 5 21Z"/>',
 pause:'<path stroke-width="4" d="M7.5 4v16m9-16v16"/>',
 share:'<path d="M8 7l4-4 4 4m-4-3v11m-5-5H4v11h16V10h-3"/>',
 again:'<path d="M20 11a8 8 0 1 1-2.5-5.8L20 8m0-6v6h-6"/>'
}
const svg=k=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+marks[k]+'</svg>'
async function bytes(k){
 const b=window.localGesture?Uint8Array.from(atob(window.localGesture[k]),x=>x.charCodeAt(0)):await fetch('feature/'+['dance','exposure'][k]+'.bin').then(async r=>{
    if(!r.ok)throw Error('Source not available')
    return new Uint8Array(await r.arrayBuffer())
 })
 let v=b
 if(b[0]===31&&b[1]===139){
   const inflate=new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))
   v=new Uint8Array(await new Response(inflate).arrayBuffer())
 }
 if(v.length!==P*N/(k?8:1))throw Error('Unexpected dimensions')
 if(!k)for(let i=P;i<v.length;i++)v[i]^=v[i-P]
 return v
}
window.NBChallenge=(root,cn,standalone=false)=>{
 const L=(a,b)=>cn?b:a
 const $=s=>root.querySelector(s)
 const all=s=>root.querySelectorAll(s)
 const choices=(key,values,labels)=>values.map((value,i)=>`<button type="button" data-ans="${key}" data-value="${value}" aria-pressed="false">${key==='action'?`<small>${value}</small>`:''}${labels[i]}</button>`).join('')
 const methods=[['Original','原片'],['Motion','运动显影'],['Shuffle time','打乱时间'],['Shuffle space','打散空间']]
 const title=L('Recognize this <em>move?</em>','你认得这个动作吗？')
 const shareTitle=L('Send the challenge','分享给朋友猜')
 root.setAttribute('aria-label',L('Motion challenge','猜动作'))
 root.innerHTML=`
  <div class="gc-layout">
   <div class="gc-film">
     <div class="gc-screen">
      <canvas width="384" height="384" role="img" aria-label="${L('A gesture in noise','噪点中的动作')}"></canvas>
      <button class="gc-start" disabled>${L('Loading…','加载中…')}</button>
     </div>
     <div class="gc-transport">
      <button type="button" class="gc-playing" disabled>${svg('play')}</button>
      <input type="range" min="0" max="74" step="1" value="0" aria-label="${L('Frame','帧')}" disabled>
      <output class="gc-clock">01 / 75</output>
     </div>
   </div>
   <div class="gc-article">
    <div class="gc-ask">
     <h2>${title}</h2>
     <p>${L('A person is hidden in 2.5 seconds of noise. Which move keeps repeating?','有人藏在这 2.5 秒的噪点里。你看见了哪个重复动作？')}</p>
     <div class="gc-answers" role="group" aria-label="${L('Action','动作')}">${choices('action',['A','B','C','D'],data.moves[+cn])}</div>
     <p class="gc-second">${L('Where does the center of motion end up relative to where it started?','对比最初和最后各 7 帧，运动区域的中心往哪边移了？')}</p>
     <div class="gc-answers" role="group" aria-label="${L('Shift','位移')}">${choices('shift',['left','right'],[L('To the left','画面左侧'),L('To the right','画面右侧')])}</div>
     <div class="gc-actions">
       <button class="gc-main" type="button">${L('Show me','看答案')}</button>
       <button class="gc-send">${svg('share')}${shareTitle}</button>
     </div>
    </div>
    <div class="gc-end" hidden>
     <h2 tabindex="-1">${L('The <em>shoulder bump.</em>','「铁山靠」')}</h2>
     <p class="gc-score" role="status"></p>
     <p>${L('The shoulder rolls forward and the legs follow. Over the first and last seven frames, the center of motion shifts <b>'+data.distance+' pixels to the right</b>.','肩膀一顶，脚步跟过去。比较开头和结尾各 7 帧，运动区域的平均中心向右移了 <b>'+data.distance+' 像素</b>。')}</p>
     <div class="gc-modes" role="group" aria-label="${L('Display','播放方式')}">${methods.map((m,i)=>`<button data-method="${i}">${m[+cn]}</button>`).join('')}</div>
     <p class="gc-explain"></p>
     <div class="gc-actions">
       <button type="button" class="gc-send">${svg('share')}${shareTitle}</button>
       <button class="gc-reset">${svg('again')}${L('Try again','再猜一次')}</button>
     </div>
     <div class="gc-note">${L('Interactive demo · unscored','互动演示 · 不计分')} <a class="gc-save" download="NoisyBench-Gesture.jsonl" hidden>${L('Save my response','下载作答')}</a>${standalone?'':` <a href="#trailer">${L('Watch the trailer','看预告片')}</a>`}</div>
    </div>
    <output class="gc-result" role="status"></output>
   </div>
  </div>`
 const canvas=$('canvas'),g=canvas.getContext('2d',{alpha:false})
 const image=g.createImageData(W,W)
 const raw=image.data
 const slider=$('.gc-transport input'),bt=$('.gc-playing'),screen=$('.gc-screen'),start=$('.gc-start')
 const lbl=$('.gc-clock')
 let tape,mask,tick=0,mode=0,guess={},frame=0,pending=false,observing=false
 let auto=!matchMedia('(prefers-reduced-motion:reduce)').matches
 let objects=[],running=false,ready=false,nextPlay=false
 const pixels=new Uint32Array(raw.buffer)
 const greys=Uint32Array.from({length:256},(_,i)=>0xff000000|i*65793)
 const tileIndex=new Uint32Array(P)
 for(let i=0;i<P;i++){
  const col=i%W,row=(i/W)|0
  const j=data.tiles[((row/64)|0)*6+((col/64)|0)]
  tileIndex[i]=((j/6|0)*64+row%64)*W+(j%6)*64+col%64
 }
 const soft=document.createElement('canvas')
 soft.width=W;soft.height=W
 const layer=soft.getContext('2d',{alpha:false})
 function expose(n){
   const off=n*P
   const t0=Math.max(0,n-7),t1=Math.max(0,n-14)
   const step=P>>3
   for(let i=0;i<P;i++){
     const x=i%W,y=i/W|0,loc=(y>>1)*(W>>2)+(x>>2),shift=(x&2)?0:4
     const a=(mask[loc+step*n]>>shift)&15
     const b=(mask[loc+step*t0]>>shift)&15
     const c=(mask[loc+step*t1]>>shift)&15
     const grain=tape[off+i]
     const v=a*(.98+.081*grain),echo=(b*.584+c*.316)*(.25+grain*.025)
     const p=i*4
     raw[p]=4+v+echo*.61
     raw[p+1]=6+v*.852+echo*1.04
     raw[p+2]=10+v*.592+echo*1.72
     raw[p+3]=255
   }
   layer.putImageData(image,0,0)
   g.drawImage(soft,0,0)
   if('filter'in g){
    g.globalAlpha=.47;g.filter='blur(3px)';g.globalCompositeOperation='lighter'
    g.drawImage(soft,0,0)
    g.globalCompositeOperation='source-over';g.filter='none';g.globalAlpha=1
   }
 }
 function draw(n){
   if(!tape)return
   frame=n
   if(mode===1)expose(n)
   else{
    let z=(mode===2?data.order[n]:n)*P
    if(mode===3){for(let i=0;i<P;i++)pixels[i]=greys[tape[z+tileIndex[i]]]}
    else{for(let i=0;i<P;i++)pixels[i]=greys[tape[z+i]]}
    g.putImageData(image,0,0)
   }
   slider.value=n;lbl.value=String(n+1).padStart(2,'0')+' / 75'
   canvas.dataset.frame=n
 }
 const gestureTime=mxClock()
 function step(t){
   if(!running)return
   const n=(frame+gestureTime.step(t,FPS,Infinity))%N
   if(frame!==n)draw(n)
   tick=requestAnimationFrame(step)
 }
 function play(on){
   running=on&&ready&&observing&&!document.hidden
   cancelAnimationFrame(tick)
   bt.innerHTML=svg(running?'pause':'play')
   const name=running?L('Pause','暂停'):L('Play','播放')
   bt.setAttribute('aria-label',name)
   start.setAttribute('aria-label',name)
   if(ready){
    start.textContent=''
    start.setAttribute('data-loaded','')
    if(!running&&(frame===0&&+slider.value===0))start.innerHTML=svg('play')
   }
   if(running){
     gestureTime.reset()
     tick=requestAnimationFrame(step)
   }
 }
 function toggle(){auto=!running;play(auto)}
 bt.onclick=start.onclick=toggle
 slider.oninput=()=>{auto=false;play(false);draw(Number(slider.value));start.textContent=''}
 function switchMode(i){
   mode=i
   all('[data-method]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.method===i)))
   $('.gc-explain').textContent=[
    L('Pause on any frame. Then press play and watch the specks move together.','随时暂停，再按播放。哪些噪点会跟着同一个动作走？'),
    L('Gold marks pixels that change across nearby frames. Blue shows earlier positions. This is a motion trace, not a color recording.','金色标出相邻画面中发生变化的区域，蓝色留下先前的位置。颜色来自帧间差分。'),
    L('All 75 images are still here. The sequence is scrambled. Can you make out the body even if the rhythm is gone?','75 帧一帧没少，只换了顺序。节奏乱了，你还能看出人形吗？'),
    L('The same 36 tiles move to new positions in every frame. The motion inside each tile survives. Can you still spot the shoulder?','把画面切成 36 块，每帧都按相同规则重排。小块里的运动都保留着，你还找得到肩膀吗？')
   ][i]
   draw(0);if(!matchMedia('(prefers-reduced-motion:reduce)').matches)auto=true
   play(auto)
 }
 function answer(){
   const complete=!!(guess.action&&guess.shift)
   $('.gc-main').textContent=complete?L('Check my guess','核对答案'):L('Show me','看答案')
   all('[data-ans]').forEach(b=>b.setAttribute('aria-pressed',String(guess[b.dataset.ans]===b.dataset.value)))
 }
 all('[data-ans]').forEach(b=>b.onclick=()=>{guess[b.dataset.ans]=b.dataset.value;answer()})
 all('[data-method]').forEach(b=>b.onclick=()=>switchMode(+b.dataset.method))
 const first=$('.gc-ask'),second=$('.gc-end'),note=$('.gc-score'),save=$('.gc-save')
 const message=$('.gc-result')
 function frameInView(){
   const r=screen.getBoundingClientRect()
   if(r.top<0||r.bottom>innerHeight)root.scrollIntoView({block:'start',behavior:'instant'})
 }
 $('.gc-main').onclick=()=>{
    if(!ready){init();return}
    first.hidden=true;second.hidden=false
    const okA=guess.action===data.correct.action,okS=guess.shift===data.correct.shift
    let response=''
    if(guess.action&&guess.shift)response=okA&&okS?L('You got both.','动作和方向都猜对了。'):okA?L('You got the move. Watch the direction again.','动作猜对了。再看一遍方向。'):okS?L('You got the direction. Watch the shoulder.','方向猜对了。再看肩膀。'):L('Watch the rightward step.','注意向右的那一步。')
    note.textContent=response;note.hidden=!response
    message.textContent=''
    if(guess.action&&guess.shift){
      save.href=URL.createObjectURL(new Blob([JSON.stringify({id:data.id,answer:guess})+'\n'],{type:'application/x-ndjson'}))
      objects.push(save.href);save.hidden=false
    }else save.hidden=true
    switchMode(1);$('.gc-end h2').focus({preventScroll:true});frameInView()
 }
 $('.gc-reset').onclick=()=>{
   guess={};answer();first.hidden=false;second.hidden=true
   message.textContent='';objects.splice(0).forEach(x=>URL.revokeObjectURL(x))
   switchMode(0);frameInView();$('.gc-answers button').focus({preventScroll:true})
 }
 all('.gc-send').forEach(b=>b.onclick=async()=>{
   const url='https://dangxingyu.github.io/noisybench/challenge.html?lang='+L('en','zh')+'&build=8502b12073fe'
   const text=L('Just 2.5 seconds of static. Recognize this move?','只给你 2.5 秒。你认得这个动作吗？')
   try{
     if(navigator.share&&matchMedia('(pointer:coarse)').matches)await navigator.share({url,title:'NoisyBench',text})
     else{await navigator.clipboard.writeText(url);message.textContent=L('Link copied.','挑战链接已复制。')}
   }catch(e){if(e.name!=='AbortError')message.textContent=url}
 })
 async function init(){
   if(ready||pending)return
   pending=true;start.disabled=true;start.textContent=L('Loading…','加载中…')
   try{
     ;[tape,mask]=await Promise.all([bytes(0),bytes(1)])
     ready=true;root.dataset.ready='1'
     start.disabled=bt.disabled=slider.disabled=false
     draw(0);play(auto)
   }catch(e){
     start.disabled=false;start.textContent=L('Reload film','重新加载')
     start.onclick=()=>{start.onclick=toggle;init()}
   }finally{pending=false}
 }
 const io=new IntersectionObserver(entries=>{
    observing=entries.at(-1).isIntersecting
    if(observing)init()
    play(auto)
 },{threshold:0})
 io.observe(screen)
 document.addEventListener('visibilitychange',()=>play(auto))
 root.addEventListener('keydown',e=>{
   if(e.target.tagName==='INPUT'||e.target.tagName==='BUTTON'||e.target.tagName==='A'||!ready)return
   if(e.code==='Space'){e.preventDefault();toggle()}
 })
 if(standalone)init()
}
})();
