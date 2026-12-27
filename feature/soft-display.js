/* Each source sample owns a unit square. Integrate only the area under a
   display pixel, once, at backing-store resolution. No masks or frame history. */
;(()=>{
'use strict'
function weights(src,dst){
 const pitch=Math.ceil(src/dst)+1,offset=new Uint32Array(dst),count=new Uint16Array(dst),w=new Float32Array(dst*pitch)
 for(let j=0;j<dst;j++){
   const left=j*src,right=left+src,lo=Math.floor(left/dst),end=Math.ceil(right/dst)
   count[j]=end-lo;offset[j]=lo
   for(let i=lo;i<end;i++)w[j*pitch+i-lo]=(Math.min(right,(i+1)*dst)-Math.max(left,i*dst))/src
 }
 return {pitch,offset,count,w}
}
const pack=v=>0xff000000|((v+.5)|0)*65793
function make(w,h,W=w,H=h){
 if(w===W&&h===H)return (a,b)=>b.set(new Uint32Array(a.buffer,a.byteOffset,w*h))
 const X=weights(w,W),Y=weights(h,H),temp=new Float32Array(W*h)
 return (src,dst)=>{
   for(let row=0,z=0;row<h;row++)for(let j=0;j<W;j++,z++){
     const off=4*(row*w+X.offset[j]),n=X.count[j]
     if(n===1){temp[z]=src[off];continue}
     let v=0
     for(let i=0;i<n;i++)v+=src[off+i*4]*X.w[j*X.pitch+i]
     temp[z]=v
   }
   for(let y=0;y<H;y++){
     const b=Y.offset[y]*W,z=y*W,n=Y.count[y],k=y*Y.pitch
     if(n===1){
       if(y&&Y.offset[y]===Y.offset[y-1]&&Y.count[y-1]===1)dst.copyWithin(z,z-W,z)
       else for(let j=0;j<W;j++)dst[z+j]=pack(temp[b+j])
     }else if(n===2){
       const a=Y.w[k],d=Y.w[k+1]
       for(let j=0;j<W;j++)dst[z+j]=pack(a*temp[b+j]+d*temp[b+W+j])
     }else for(let j=0;j<W;j++){
       let v=0
       for(let i=0;i<n;i++)v+=Y.w[k+i]*temp[b+j+i*W]
       dst[z+j]=pack(v)
     }
   }
 }
}
function attach(source,{mini=false,after,zh=/^zh/i.test(document.documentElement.lang),quiet=false}={}){
 const host=source?.parentElement
 if(!host||!window.ResizeObserver)return null
 const anchor=after||(mini?document.getElementById('meta')?.parentElement:document.getElementById('media-note'))
 const line=document.createElement('label'),button=document.createElement('input')
 line.className='nb-soft-choice'
 line.style.cssText='display:flex;gap:7px;align-items:center;flex-wrap:wrap;cursor:pointer;font-size:13px;line-height:1.4;margin:7px 0'
 button.type='checkbox';button.checked=true;button.autocomplete='off'
 button.style.cssText='margin:0;width:16px;height:16px;appearance:auto'
 line.append(button,document.createTextNode(zh?'抗锯齿 · 按显示像素采样':'Anti-aliasing · Pixel coverage'))
 if(!quiet&&anchor)anchor.after(line)
 const layer=document.createElement('canvas')
 layer.className=quiet?'nb-basic-fit':'nb-soft-plane'
 layer.setAttribute('aria-hidden','true')
 layer.style.cssText='pointer-events:none;display:none;position:absolute;inset:0;width:100%;height:100%;image-rendering:auto;object-fit:'+(mini?'contain':'fill')
 source.after(layer)
 const ctx=layer.getContext('2d',{alpha:false})
 let plane,words,draw,raw,dead=false,srcW=0,srcH=0
 function paint(){
   if(dead)return
   line.style.display=source.hidden?'none':'flex'
   if(!raw||!button.checked||source.hidden||!source.isConnected||!draw||raw.width!==srcW||raw.height!==srcH){
     layer.style.display='none';return
   }
   draw(raw.data,words);ctx.putImageData(plane,0,0);layer.style.display='block'
 }
 function size(){
   if(dead)return
   const rect=source.getBoundingClientRect(),d=window.devicePixelRatio||1
   const w=source.width,h=source.height,r=Math.min(rect.width/w,rect.height/h)
   const W=Math.round(w*r*d),H=Math.round(h*r*d)
   if(!w||!h||!ctx||!W||!H||W*H>10000000){draw=null;paint();return}
   if(!draw||layer.width!==W||layer.height!==H||srcW!==w||srcH!==h){
     srcW=w;srcH=h;layer.width=W;layer.height=H
     plane=ctx.createImageData(W,H);words=new Uint32Array(plane.data.buffer);draw=make(w,h,W,H)
   }
   paint()
 }
 const ro=new ResizeObserver(size),mo=new MutationObserver(size)
 ro.observe(source);mo.observe(source,{attributes:true,attributeFilter:['hidden','width','height']})
 window.addEventListener('resize',size);button.onchange=paint;size()
 return {render(current){if(dead)return;raw=current;paint()},get enabled(){return button.checked},setEnabled(v){button.checked=!!v;paint()},
  stop(){dead=true;ro.disconnect();mo.disconnect();window.removeEventListener('resize',size);line.remove();layer.remove();raw=plane=words=draw=null}}
}
const api={make,weights,makeSmooth:make,attach}
if(typeof window==='undefined')module.exports=api
else window.NBSoft=Object.freeze(api)
})()
