/* Optional display for monochrome rasters. No frame history, motion, annotations or question data. */
;(()=>{
'use strict'
function make(w,h){
 const gray=new Uint8Array(w*h),tone=new Uint32Array(256)
 for(let k=0;k<256;k++){
   const a=k/255
   tone[k]=0xff000000|Math.round(255*a*a*(3-2*a))*65793
 }
 return function draw(p,out){
   // [1,6,1] / 8 in both axes, with replicated borders. Overwrite the entire plane.
   for(let y=0;y<h;y++){
     const up=y?-w*4:0,down=y+1<h?w*4:0
     for(let x=0,k=y*w;x<w;x++,k++){
       const a=4*k,b=x?a-4:a,c=x+1<w?a+4:a
       gray[k]=(36*p[a]+6*(p[b]+p[c]+p[a+up]+p[a+down])+
         p[b+up]+p[c+up]+p[b+down]+p[c+down]+32)>>6
     }
   }
   // Bilinear centres at +/- 1/4 of a cell. The same monotonic display curve everywhere.
   for(let y=0;y<h;y++){
     const up=y?-w:0,down=y+1<h?w:0,W=w*2
     for(let x=0,k=y*w,t=4*k;x<w;x++,k++,t+=2){
       const l=x?k-1:k,r=x+1<w?k+1:k
       const a=9*gray[k]+8,u=a+3*gray[k+up],v=a+3*gray[k+down]
       out[t]=tone[(u+3*gray[l]+gray[l+up])>>4]
       out[t+1]=tone[(u+3*gray[r]+gray[r+up])>>4]
       out[t+W]=tone[(v+3*gray[l]+gray[l+down])>>4]
       out[t+W+1]=tone[(v+3*gray[r]+gray[r+down])>>4]
     }
   }
 }
}
function attach(source,{mini=false,after,zh=/^zh/i.test(document.documentElement.lang)}={}){
 if(!source?.parentNode)return null
 const w=source.width,h=source.height
 const anchor=after||(mini?document.getElementById('meta')?.parentElement:document.getElementById('media-note'))
 if(!w||!h||!anchor)return null
 const line=document.createElement('label'),button=document.createElement('input')
 line.className='nb-soft-choice'
 line.style.cssText='display:flex;gap:7px;align-items:center;flex-wrap:wrap;cursor:pointer;font-size:13px;line-height:1.4;margin:7px 0'
 button.type='checkbox';button.autocomplete='off';button.checked=false
 button.style.cssText='margin:0;width:16px;height:16px;flex:0 0 auto;cursor:pointer;appearance:auto'
 const note=document.createElement('small')
 note.textContent=zh?'仅平滑当前帧，评测输入不变。':'Smooths this frame only. Scoring input stays unchanged.'
 note.style.cssText='opacity:.85;font-size:12px'
 line.append(button,document.createTextNode(zh?'柔和显示':'Soft display'),note)
 anchor.after(line)
 let dead=false,raw=null,top=null,ctx,frame,words,draw
 function hide(){if(top)top.style.display='none'}
 function paint(){
   if(dead)return
   line.style.display=source.hidden?'none':'flex'
   if(!button.checked||source.hidden||!source.isConnected||!raw||raw.width!==w||raw.height!==h){hide();return}
   try{
     if(!top){
       top=document.createElement('canvas')
       top.width=w*2;top.height=h*2
       top.className='nb-soft-plane';top.setAttribute('aria-hidden','true')
       top.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;image-rendering:auto;display:none;object-fit:'+(mini?'contain':'fill')
       ctx=top.getContext('2d',{alpha:false})
       frame=ctx.createImageData(w*2,h*2)
       words=new Uint32Array(frame.data.buffer)
       draw=make(w,h)
       source.after(top)
     }
     draw(raw.data,words)
     ctx.putImageData(frame,0,0)
     top.style.display='block'
   }catch{hide();button.checked=false;button.disabled=true}
 }
 const observer=new MutationObserver(paint)
 observer.observe(source,{attributes:true,attributeFilter:['hidden']})
 button.onchange=paint
 paint()
 return {
   render(current){if(!dead){raw=current;paint()}},
   setEnabled(flag){if(!dead){button.checked=!!flag;paint()}},
   get enabled(){return !dead&&button.checked},
   stop(){dead=true;observer.disconnect();button.onchange=null;line.remove();top?.remove();raw=frame=words=ctx=draw=top=null}
 }
}
if(typeof window==='undefined')module.exports={make}
else window.NBSoft=Object.freeze({attach})
})()
