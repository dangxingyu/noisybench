/* The short clips are seekable files. Give the media element a complete
   local byte source even when a CDN answers Range with a full 200. */
;(()=>{
 const active=new WeakMap()
 const worldVersions=Object.freeze({"U01.mp4":"465281e84e70","U02.mp4":"ed85bb6c504d","U03.mp4":"92186aae11dc","U05.mp4":"e1c0abf2dd09","U06.mp4":"90ac6c8c690c","U07.mp4":"cd2e9bb7247e","R02.mp4":"a71e017d4c9a","R04.mp4":"77f8d887483f","R08.mp4":"94b6bcf2a80f","I02.mp4":"2ab00c1771ed","I05.mp4":"f3f3a0d80907","I06.mp4":"8ea85499f580","I07.mp4":"88f6c98555f9","N02.mp4":"5adfec5d2f69","N03.mp4":"03c9d8394400","N05.mp4":"04f3e3ccf465","N06.mp4":"a4f9c9fb0970","H01.mp4":"dcfa3ecfe3d7","H03.mp4":"f095f783a0f0","H04.mp4":"434556d1c164","H07.mp4":"a86262eaa90c","H08.mp4":"36fd39db0125","HF01.mp4":"3a2ef5643b81","HF02.mp4":"8b44b9574a37","HF03.mp4":"c896ab41e768","HF04.mp4":"308217df671d","HF05.mp4":"583027ec0ad7","HF06.mp4":"bac9a3f9fd58","HF07.mp4":"b31aac9424fe"})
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
