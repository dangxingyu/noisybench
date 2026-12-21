/* The short clips are seekable files. Give the media element a complete
   local byte source even when a CDN answers Range with a full 200. */
;(()=>{
 const active=new WeakMap()
 async function load(el,key,path,signal){
  let src=null
  const deadline=setTimeout(()=>key.controller.abort(),18000)
  try{
   const res=await fetch(path,{signal,credentials:'same-origin'})
   const size=res.headers.get('content-encoding')?0:Number(res.headers.get('content-length'))
   if(res.status!==200||/text\/html/i.test(res.headers.get('content-type')))throw Error()
   const raw=await res.blob()
   if(!raw.size||size&&size!==raw.size)throw Error()
   if(active.get(el)!==key)return false
   key.url=src=URL.createObjectURL(raw.slice(0,raw.size,'video/mp4'))
  }catch{
   if(active.get(el)!==key)return false
   src=path
  }finally{clearTimeout(deadline)}
  el.preload='auto'
  el.src=src
  el.load()
  return true
 }
 function dispose(el){
  const key=active.get(el)
  if(!key)return
  active.delete(el);key.controller.abort()
  el.pause();el.removeAttribute('src');el.load()
  if(key.url)URL.revokeObjectURL(key.url)
 }
 window.NBClip=(el,path)=>{
  if(!path.includes('?'))path+='?v=0a6b39696665'
  let key=active.get(el)
  if(key?.path===path)return key.ready
  dispose(el)
  key={path,controller:new AbortController()}
  active.set(el,key)
  el.releaseClip=()=>dispose(el)
  return key.ready=load(el,key,path,key.controller.signal)
 }
})()
