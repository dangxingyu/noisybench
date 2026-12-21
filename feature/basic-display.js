/* NoisyBench controlled trials. The formal raster remains the canvas under
   this display layer. The view integrates the same reconstruction kernel
   everywhere, including the foreground/background boundary. No masks,
   motion estimates, reference pixels, or samples from other frames. */
;(()=>{
'use strict'
const primitive=x=>x<=-1?0:x<=0?(x+1)*(x+1)*.5:x<1?1-(1-x)*(1-x)*.5:1
function weights(src,dst){
  const radius=src/(2*dst)
  const begin=new Uint16Array(dst),count=new Uint8Array(dst),pitch=4+Math.ceil(2*radius)
  const w=new Float32Array(dst*pitch)
  for(let j=0;j<dst;j++){
    const c=(j+.5)*src/dst-.5
    const start=begin[j]=Math.max(0,Math.ceil(c-radius-1))
    const last=Math.min(src-1,Math.floor(c+radius+1))
    const n=count[j]=last-start+1
    let norm=0
    for(let i=0;i<n;i++){
      const x=c-start-i
      const u=primitive(x+radius)-primitive(x-radius)
      norm+=u;w[j*pitch+i]=u
    }
    for(let i=0;i<n;i++)w[j*pitch+i]/=norm
  }
  return {begin,count,pitch,w}
}
function make(w,h,W,H){
  const a=weights(w,W),b=weights(h,H),scratch=new Float32Array(W*h)
  // Exactly one source plane per call. Every intermediate is overwritten.
  return (src,dst)=>{
    for(let y=0,k=0;y<h;y++){
      const start=4*y*w
      for(let x=0;x<W;x++,k++){
        let p=start+a.begin[x]*4,u=x*a.pitch,v=0
        const n=a.count[x]
        for(let i=0;i<n;i++,p+=4)v+=a.w[u+i]*src[p]
        scratch[k]=v
      }
    }
    for(let y=0,k=0;y<H;y++){
      const start=b.begin[y]*W,u=y*b.pitch,n=b.count[y]
      for(let x=0;x<W;x++,k++){
        let v=0,p=start+x
        for(let i=0;i<n;i++,p+=W)v+=b.w[u+i]*scratch[p]
        dst[k]=0xff000000|Math.min(255,(v+.5)|0)*65793
      }
    }
  }
}
if(typeof window==='undefined'){module.exports={make,weights};return}
function attach(source,mini=false){
  if(!source||!window.ResizeObserver)return null
  const host=source.parentNode
  let top=null,ctx=null,filter=null,frame=null,pixels=null,current=null,dead=false
  function hide(){
    if(top)top.hidden=true
  }
  function render(raw){
    if(dead)return
    current=raw
    if(!current||!filter||source.hidden||!source.isConnected){hide();return}
    try{
      filter(current.data,pixels)
      ctx.putImageData(frame,0,0)
      top.hidden=false
    }catch{hide();filter=null}
  }
  function layout(){
    if(dead||!source.isConnected)return
    const r=host.getBoundingClientRect(),d=window.devicePixelRatio||1
    const w=source.width,h=source.height
    const m=Math.min(r.width/w,r.height/h)*d
    const W=Math.round(m*w),H=Math.round(m*h)
    // Include a one-to-one pitch. The 2x2 bit cells are sharply sampled
    // at native scale. At two or more display pixels per source pixel
    // the compositor already samples their edges well.
    if(W<48||H<32||m>=2){filter=null;hide();return}
    if(!top){
      top=document.createElement('canvas')
      top.setAttribute('aria-hidden','true')
      top.className='nb-basic-fit'
      top.hidden=true
      top.style.cssText='pointer-events:none;position:absolute;inset:0;width:100%;height:100%;object-fit:'+(mini?'contain':'fill')
      ctx=top.getContext('2d',{alpha:false})
      if(!ctx){dead=true;return}
      source.after(top)
    }
    if(!filter||top.width!==W||top.height!==H){
      filter=make(w,h,W,H)
      top.width=W;top.height=H;frame=ctx.createImageData(W,H)
      pixels=new Uint32Array(frame.data.buffer)
    }
    render(current)
  }
  const change=new MutationObserver(()=>render(current))
  change.observe(source,{attributes:true,attributeFilter:['hidden']})
  const ro=new ResizeObserver(layout)
  ro.observe(host)
  window.addEventListener('resize',layout)
  layout()
  return {render,stop(){
     dead=true;ro.disconnect();change.disconnect()
     window.removeEventListener('resize',layout)
     top?.remove();current=frame=filter=pixels=null
  }}
}
window.NBBasic=Object.freeze({attach})
})()
