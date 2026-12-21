(()=>{
'use strict';
function renderTexture(q,signal){
 return new Promise((resolve,reject)=>{
   let worker
   function abort(){worker?.terminate();reject(new DOMException('Selection changed','AbortError'))}
   if(signal.aborted)return abort()
   signal.addEventListener('abort',abort,{once:true})
   const modules={rigid48:'js/rigid48.js?v=fd2d7eb97f7e',ocr48:'js/ocr48-worker.js?v=52814dfb831e'}
   const script=modules[q.recipe.transport]
   if(!script)throw Error('Unknown geometry source')
   worker=new Worker(script)
   worker.onmessage=e=>{
    worker.terminate();signal.removeEventListener('abort',abort)
    if(e.data.failed)return reject(Error(e.data.failed))
    resolve({pixels:e.data.pixels,palette:[0,0]})
   }
   worker.onerror=()=>{worker.terminate();signal.removeEventListener('abort',abort);reject(Error('Render failed'))}
   worker.postMessage(q.recipe)
 })
}
async function fetchPixels(q,signal){
 if(q.recipe)return renderTexture(q,signal)
 const base=q.clip.slice(0,-4)
 if(!/^[a-f0-9]{20}$/.test(base))throw Error('Unknown clip')
 if(q.exactGray){
  const response=await fetch('atlas/bits/'+base+'.bin',{signal})
  if(!response.ok)throw Error('Missing grayscale raster')
  const data=new Uint8Array(await response.arrayBuffer())
  const size=q.w*q.h,length=size*q.n
  const pixels=data.length===length?data:NBRig.gunzip(data)
  if(pixels.length!==length)throw Error('Invalid grayscale raster size')
  // Reverse a bytewise XOR delta code. No averaging or temporal filtering.
  for(let i=size;i<length;i++)pixels[i]^=pixels[i-size]
  return {pixels,palette:[0,0]}
 }
 if(NBViews.contains(base))return {pixels:await NBViews.read(base,signal),palette:[0,255]}
 const addr='atlas/bits/'+base+'.bin'
 const r=await fetch(addr,{signal})
 if(!r.ok)throw Error('Missing source')
 const gz=new Uint8Array(await r.arrayBuffer())
 const pixels=await NBUnpack48(gz,q)
 return {pixels,palette:q.cells?[40,220]:[0,255]}
}

/* nb-cadence48 */
// 12,000 units per millisecond. Both 60 Hz frames and 1/64 of
// their full clip duration have integral boundaries in this timebase.
// nb-paint-gap-48. At normal speed, preserve up to three pictures
// after an isolated 33, 50 or 67 ms refresh. Never slow a steady 24/30 Hz
// display to half speed, or build up clock debt on a suspended tab.
function refreshCost48(state,stamp,jump,eligible){
 const dt=stamp-state.refreshTime
 state.refreshTime=stamp
 // A single observed short interval also covers a dropped refresh
 // between the second and third frames. A steady 30 Hz clock has none.
 const prior=state.normalPaints||0,paid=state.delayed||0
 state.normalPaints=(dt>0&&dt<22)?Math.min(prior+1,3):0
 if(!eligible||prior<1||!(dt>=24&&dt<=70)||jump<2||jump>4||paid+jump-1>3)return 0
 state.delayed=paid+jump-1
 return jump-1
}
const clockHz=12000000;
function frameElapsed(start){
 // Use the first refresh as origin, independent of when Play was clicked.
 // Keep quantization noise inside a 2 ms band. Admit only excess drift
 // so fractional refresh rates still track wall time without snapping back.
 let anchor,phase=0;
 return stamp=>{
   if(anchor===undefined)anchor=stamp;
   const dt=stamp-anchor,cycles=Math.round((dt-phase)*.12);
   const error=dt-(cycles/.12+phase);
   if(error>2)phase+=error-2;
   else if(error< -2)phase+=error+2;
   return Math.max(0,Math.round((anchor-start+phase)*12000)+cycles*100000)
 }
}
window.NBPixels=function(question){
 const controller=new AbortController();
 const el=document.createElement('canvas');
 const {clip,n,fps,w,h}=question;
 el.className='exact-raster';el.width=w;el.height=h;
 el.setAttribute('aria-hidden','true');
 const ctx=el.getContext('2d',{alpha:false}),frame=ctx.createImageData(w,h);
 const rgba=new Uint32Array(frame.data.buffer);
 const length=n/fps, frameSize=w*h;
 let start=-1,pos=0,last=-1,rate=1,ok=0,disposed=false,payload;
 let elapsed,shown=0,guard;
 const anchor=()=>{start=performance.now();elapsed=frameElapsed(start);guard={}};
 const time=()=>start<0?pos:(pos+Math.max(0,performance.now()-start)*.001*rate)%length;
 // Wrap the rounded frame, including the last fraction of the last frame.
 el.paintAt=stamp=>{
   const units=Math.round(pos*clockHz)+elapsed(stamp)*rate;
   const due=Math.floor(units*fps/clockHz)-(guard.delayed||0);
   const idx=due-refreshCost48(guard,stamp,due-guard.index,rate===1&&fps===60);
   guard.index=idx;
   const shownAt=(idx%n)/fps;
   render(shownAt);return shownAt
 };
 function render(seconds){
  if(!payload)return;
  shown=seconds;
  const j=Math.min(n-1,Math.max(0,Math.floor(seconds*fps+.0001)));
  if(last===j)return;
  const {pixels,palette:[lo,hi]}=payload;
  const offset=j*frameSize;
  if(hi!==lo){
   const colors=[0xff000000|lo*65793,0xff000000|hi*65793];
   for(let i=0;i<frameSize;i++){
    const k=offset+i;
    rgba[i]=colors[(pixels[k>>3]>>(7-(k&7)))&1]
   }
  }else{
   for(let i=0;i<frameSize;i++)rgba[i]=0xff000000|pixels[i+offset]*65793
  }
  ctx.putImageData(frame,0,0);el.nbBasic47?.render(frame);last=j
 }
 Object.defineProperties(el,{
  paused:{get:()=>start<0},readyState:{get:()=>ok},ended:{value:false},seeking:{value:false},
  duration:{value:length},videoWidth:{value:w},videoHeight:{value:h},
  playbackRate:{get:()=>rate,set:v=>{if(!(v>0)||rate===v)return;pos=guard?.delayed?shown:time();rate=v;if(start>=0)anchor()}},
  currentTime:{get:()=>time(),
   set:v=>{pos=Math.max(0,Math.min(length,v));if(start>=0)anchor();render(pos)}}
 });
 el.pause=()=>{if(start<0)return;pos=shown;start=-1;el.onpause?.()};
 el.play=async()=>{if(disposed)return;if(start<0){anchor();el.onplay?.()}};
 el.load=()=>{disposed=true;controller.abort();payload=null};
 el.begin=()=>fetchPixels(question,controller.signal).then(data=>{
   if(disposed)return;
   const binary=data.palette[0]!==data.palette[1];
   if(data.pixels.length!==(binary?Math.ceil(frameSize*n/8):frameSize*n))throw Error('Raster size mismatch');
   ok=4;payload=data;render(time());el.dispatchEvent(new Event('loadedmetadata'))
 }).catch(()=>{if(!disposed){el.dataset.unavailable='true';el.onerror?.()}});
 return el
};
})();
