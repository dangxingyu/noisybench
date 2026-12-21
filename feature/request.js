/* The short clips are seekable files. Give the media element a complete
   local byte source even when a CDN answers Range with a full 200. */
;(()=>{
 const active=new WeakMap()
 const worldVersions=Object.freeze({"U01.mp4":"fd20edc6727a","U02.mp4":"ed85bb6c504d","U03.mp4":"52e3c7be1615","U05.mp4":"e1c0abf2dd09","U06.mp4":"90ac6c8c690c","U07.mp4":"18580007bf0d","R02.mp4":"a71e017d4c9a","R04.mp4":"74de1d68f131","R08.mp4":"94b6bcf2a80f","I02.mp4":"2ab00c1771ed","I05.mp4":"ce350c165079","I06.mp4":"8ea85499f580","I07.mp4":"b863d07b571f","N02.mp4":"5adfec5d2f69","N03.mp4":"03c9d8394400","N05.mp4":"04f3e3ccf465","N06.mp4":"a4f9c9fb0970","H01.mp4":"dcfa3ecfe3d7","H03.mp4":"f095f783a0f0","H04.mp4":"434556d1c164","H07.mp4":"a86262eaa90c","H08.mp4":"36fd39db0125","HF01.mp4":"3a2ef5643b81","HF02.mp4":"8b44b9574a37","HF03.mp4":"c896ab41e768","HF04.mp4":"308217df671d","HF05.mp4":"583027ec0ad7","HF06.mp4":"bac9a3f9fd58","HF07.mp4":"b31aac9424fe"})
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
  if(!path.includes('?')){
   const world=/(?:^|\/)atlas\/reference\/([A-Z]+\d+\.mp4)$/.exec(path)
   path+='?v='+(world&&worldVersions[world[1]]||'bb13e0b9843b')
  }
  let key=active.get(el)
  if(key?.path===path)return key.ready
  dispose(el)
  key={path,controller:new AbortController()}
  active.set(el,key)
  el.releaseClip=()=>dispose(el)
  return key.ready=load(el,key,path,key.controller.signal)
 }
})()
