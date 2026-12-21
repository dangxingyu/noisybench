(()=>{
'use strict';
function renderTexture(q,signal){
 return new Promise((resolve,reject)=>{
   let worker
   function abort(){worker?.terminate();reject(new DOMException('Selection changed','AbortError'))}
   if(signal.aborted)return abort()
   signal.addEventListener('abort',abort,{once:true})
   worker=new Worker(q.recipe.transport==='disc47'?'js/disc47.js?v=45b8d11fb85e':'js/geometry.js?v=17a901fcf678')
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
 const addr='atlas/bits/'+base+'.bin?v=bb13e0b9843b'
 const r=await fetch(addr,{signal})
 if(!r.ok)throw Error('Missing source')
 const gz=new Uint8Array(await r.arrayBuffer())
 const pixels=gz[0]===31 && gz[1]===139 && gz.length!==q.w*q.h*q.n/8?NBRig.gunzip(gz):gz
 return {pixels,palette:[0,255]}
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
 const time=()=>start<0?pos:(pos+(performance.now()-start)*.001*rate)%length;
 function render(seconds){
  if(!payload)return;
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
  playbackRate:{get:()=>rate,set:v=>{if(!(v>0))return;pos=time();rate=v;if(start>=0)start=performance.now()}},
  currentTime:{get:()=>{let t=time();render(t);return t},
   set:v=>{pos=Math.max(0,Math.min(length,v));if(start>=0)start=performance.now();render(pos)}}
 });
 el.pause=()=>{if(start<0)return;pos=time();start=-1;render(pos);el.onpause?.()};
 el.play=async()=>{if(disposed)return;if(start<0){start=performance.now();el.onplay?.()}};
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
