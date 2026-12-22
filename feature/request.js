/* The short clips are seekable files. Give the media element a complete
   local byte source even when a CDN answers Range with a full 200. */
;(()=>{
 const active=new WeakMap()
 const worldVersions=Object.freeze({"U01.mp4":"465281e84e70","U02.mp4":"e6661f4d89d5","U03.mp4":"f6614d219b73","U05.mp4":"a7a680e8ad5d","U06.mp4":"944b75383b4a","U07.mp4":"cd2e9bb7247e","R02.mp4":"1291c4c5af67","R04.mp4":"77f8d887483f","R08.mp4":"eec743703f36","I02.mp4":"ea3114b2ef8e","I05.mp4":"f3f3a0d80907","I06.mp4":"ef504eaeda24","I07.mp4":"88f6c98555f9","N02.mp4":"599548b4dc54","N03.mp4":"7ce28438722d","N05.mp4":"d8341ed2c2d1","N06.mp4":"d4ff44cdcb40","H01.mp4":"dc3e791e3543","H03.mp4":"178f117fd646","H04.mp4":"9cc26b723c10","H07.mp4":"91b92762ac98","H08.mp4":"7cbcdddb09e5","HF01.mp4":"ef0237562df5","HF02.mp4":"78144edadd06","HF03.mp4":"be8bc981cf16","HF04.mp4":"fcee0015c6a8","HF05.mp4":"7dec9e7fae40","HF06.mp4":"4412db981782","HF07.mp4":"618c29ed3dce"})
 // A film can be used by the task tiles and the scene gallery at the
 // same time. Share its bytes, but keep separate media clocks and controls.
 const downloads=new Map()
 function progress(entry){
  if(!entry.notice||entry.done)return
  const pct=entry.total?Math.min(99,Math.floor(100*entry.loaded/entry.total)):-1
  if(pct===entry.percent)return
  entry.percent=pct
  for(const el of entry.clients)el.dispatchEvent(new CustomEvent('nbprogress',{detail:pct}))
 }
 async function download(entry){
  const {controller,path}=entry
  let timer
  // Cancel only a stalled transfer. Slow connections can require more
  // than 18 s for the 29-scene contact sheet.
  const watchdog=()=>{
   clearTimeout(timer)
   timer=setTimeout(()=>controller.abort(),18000)
  }
  watchdog()
  try{
   const res=await fetch(path,{signal:controller.signal,credentials:'same-origin'})
   if(res.status!==200||/text\/html/i.test(res.headers.get('content-type')))throw Error()
   entry.total=res.headers.get('content-encoding')?0:Number(res.headers.get('content-length'))
   watchdog()
   let raw
   if(res.body?.getReader){
    const parts=[],reader=res.body.getReader()
    try{
     for(;;){
      const {value,done}=await reader.read()
      if(done)break
      if(!value?.byteLength)continue
      watchdog()
      parts.push(value);entry.loaded+=value.byteLength
      if(!entry.notice&&performance.now()-entry.start>450)entry.notice=true
      progress(entry)
     }
    }finally{reader.releaseLock()}
    raw=new Blob(parts,{type:'video/mp4'})
   }else{
    clearTimeout(timer)
    raw=await res.blob()
   }
   if(!raw.size||entry.total&&entry.total!==raw.size)throw Error()
   if(controller.signal.aborted||!entry.clients.size)return null
   entry.blob=raw
   return entry.url=URL.createObjectURL(raw.type==='video/mp4'?raw:raw.slice(0,raw.size,'video/mp4'))
  }catch{
   // Fall back to native range loading on a transport or body failure.
   return entry.clients.size?path:null
  }finally{
   clearTimeout(timer);entry.done=true
  }
 }
 function dispose(el){
  const key=active.get(el)
  if(!key)return
  active.delete(el)
  window.NBFrames?.forget(el)
  const entry=key.entry
  entry.clients.delete(el)
  el.pause();el.removeAttribute('src');el.load()
  if(entry.clients.size)return
  downloads.delete(entry.href)
  entry.controller.abort()
  if(entry.url)URL.revokeObjectURL(entry.url)
 }
 function attach(el,path){
  const href=new URL(path,document.baseURI).href
  const prior=active.get(el)
  if(prior?.entry.href===href&&!el.error)return prior.ready
  dispose(el)
  let entry=downloads.get(href)
  if(!entry){
   entry={href,path,controller:new AbortController(),clients:new Set(),loaded:0,start:performance.now()}
   downloads.set(href,entry)
  }
  const key={entry}
  active.set(el,key)
  entry.clients.add(el)
  el.releaseClip=()=>dispose(el)
  if(!entry.ready)entry.ready=download(entry)
  if(entry.notice&&!entry.done)el.dispatchEvent(new CustomEvent('nbprogress',{detail:entry.percent}))
  return key.ready=entry.ready.then(src=>{
   if(!src||active.get(el)!==key)return false
   el.preload='auto';el.src=src;el.load()
   if(entry.blob)window.NBFrames?.stage(el,entry.blob)
   if(entry.notice)el.dispatchEvent(new CustomEvent('nbprogress',{detail:100}))
   return true
  })
 }
 window.NBClip=(el,path)=>{
  if(!path.includes('?')){
   const world=/(?:^|\/)atlas\/reference\/([A-Z]+\d+\.mp4)$/.exec(path)
   path+='?v='+(world&&worldVersions[world[1]]||'bb13e0b9843b')
  }
  return attach(el,path)
 }
})()
