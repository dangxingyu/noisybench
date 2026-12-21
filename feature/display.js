/* Display geometry only. The source canvas, its pixels, its clock and all
   input coordinates stay on the benchmark grid. */
;(()=>{
'use strict'
function attach({host, width, height, reference=null, cover=null, mini=false}) {
 if(!host || !width || !height || !window.ResizeObserver)return ()=>{}
 const outer=host.parentElement
 const saved=[host.style.maxWidth,host.style.height,host.style.marginInline]
 let live=true,resize=0,previous='',stopColour=null
 function restore(){
   host.style.maxWidth=saved[0]
   host.style.height=saved[1]
   host.style.marginInline=saved[2]
 }
 function layout(){
   resize=0
   if(!live || !host.isConnected)return
   const d=window.devicePixelRatio||1
   const key=[innerWidth,innerHeight,outer.getBoundingClientRect().width,d,host.closest('.wide-player')?'full':''].join(':')
   if(key===previous)return
   restore()
   const rect=host.getBoundingClientRect()
   if(!rect.width||!rect.height)return
   previous=key
   const scale=Math.min(rect.width/width,rect.height/height)*d
   // Prefer equal physical scale on both axes and a repeating sampling
   // phase. Keep normal fit on small screens if that would cost >14%.
   const multiplier=mini?Math.round(scale):Math.floor(scale+1e-4)
   const ratio=multiplier/scale
   if(multiplier>=1 && ratio>=.86 && ratio<=1.12){
     const w=width*multiplier/d, h=height*multiplier/d
     if(mini){
       if(w<=rect.width+.01)host.style.height=h+'px'
     }else{
       host.style.maxWidth=w+'px'
       host.style.marginInline='auto'
     }
   }
   if(reference){
     stopColour?.()
     stopColour=reduceColour(host,reference,cover,d)
   }
 }
 function update(){if(!resize&&live)resize=requestAnimationFrame(layout)}
 const ro=new ResizeObserver(update)
 ro.observe(outer)
 window.addEventListener('resize',update)
 layout()
 return ()=>{
   live=false
   cancelAnimationFrame(resize)
   ro.disconnect()
   window.removeEventListener('resize',update)
   stopColour?.()
   restore()
 }
}
// A downscaled RGB reference uses four spatial samples per output pixel.
// The four samples all come from the same decoded video frame. Leave
// playback to the media element and expose it directly while seeking.
function reduceColour(host,video,cover,d) {
 const rect=host.getBoundingClientRect()
 const w=Math.round(rect.width*d),h=Math.round(rect.height*d)
 if(!video.requestVideoFrameCallback||!video.cancelVideoFrameCallback||!(w&&h))return
 // nb-reduce-half-48. Prefilter only small RGB views. Intermediates hold the same exposure.
 let half=null,filter=null
 let top=null,twice=null,ctx=null,pen=null,id=null,dead=false
 const visible=()=>!dead && !video.hidden && (!cover || cover.hidden)
 const supported=()=>video.videoWidth>w && video.videoHeight>h &&
     Math.abs(video.videoWidth*h-video.videoHeight*w)<Math.max(video.videoWidth,video.videoHeight)
 function hide(){
   if(top)top.style.display='none'
   if(id!==null)video.cancelVideoFrameCallback(id)
   id=null
 }
 function paint(){
   if(!visible() || !supported() || video.seeking || video.readyState<2){hide();return}
   try{
     if(!top){
       top=document.createElement('canvas')
       twice=document.createElement('canvas')
       top.width=w;top.height=h;twice.width=2*w;twice.height=2*h
       top.setAttribute('aria-hidden','true')
       top.className='nb-colour-fit'
       top.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:none;pointer-events:none;object-fit:fill'
       ctx=top.getContext('2d',{alpha:false})
       pen=twice.getContext('2d',{alpha:false})
       if(!pen||!ctx){dead=true;return}
       // One bilinear lookup halfway between every pair averages its
       // 2 x 2 subpixel samples. No temporal state or sharpening.
       pen.imageSmoothingEnabled=ctx.imageSmoothingEnabled=true
       pen.imageSmoothingQuality=ctx.imageSmoothingQuality='low'
       if(cover)cover.after(top)
       else video.after(top)
     }
     const small=video.videoWidth===864 && video.videoHeight===576 && w<360 && h<240
     if(small&&!half){
       half=document.createElement('canvas')
       half.width=Math.ceil(video.videoWidth/2)
       half.height=Math.ceil(video.videoHeight/2)
       filter=half.getContext('2d',{alpha:false})
       if(filter){filter.imageSmoothingEnabled=true;filter.imageSmoothingQuality='low'}
     }
     if(small&&filter)filter.drawImage(video,0,0,half.width,half.height)
     pen.drawImage(small&&filter?half:video,0,0,2*w,2*h)
     ctx.drawImage(twice,0,0,w,h)
     top.style.display='block'
     if(!video.paused && id===null)id=video.requestVideoFrameCallback(next)
   }catch{dead=true;hide()}
 }
 function next(){id=null;paint()}
 const changes=new MutationObserver(paint)
 for(const el of [video,cover])if(el)changes.observe(el,{attributes:true,attributeFilter:['hidden']})
 const events=['loadeddata','playing','pause','seeked']
 for(const e of events)video.addEventListener(e,paint)
 const hiding=['seeking','emptied','error']
 for(const e of hiding)video.addEventListener(e,hide)
 paint()
 return ()=>{
   dead=true;hide();changes.disconnect()
   for(const e of events)video.removeEventListener(e,paint)
   for(const e of hiding)video.removeEventListener(e,hide)
   top?.remove()
 }
}
window.NBDisplay=Object.freeze({attach})
})()
