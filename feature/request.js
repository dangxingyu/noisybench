/* The short clips are seekable files. Give the media element a complete
   local byte source even when a CDN answers Range with a full 200. */
;(()=>{
 const active=new WeakMap()
 const worldVersions=Object.freeze({"H01.mp4":"9c397475943b","H03.mp4":"fe4640b650df","H04.mp4":"7f742b5bf8f0","H07.mp4":"c60400a8ab7d","H08.mp4":"ac6ac7ed8f77","HF01.mp4":"57b0565a2897","HF02.mp4":"9d02dab7ab62","HF03.mp4":"ce028ab0db44","HF04.mp4":"c35576d657d5","HF05.mp4":"a8ed0eaf21f5","HF06.mp4":"08f6e5eb03ba","HF07.mp4":"39d93f4e8cf3","I02.mp4":"c5b1212ce0fd","I05.mp4":"445fc34fe14d","I06.mp4":"082ad5f2c78a","I07.mp4":"4b00089c4080","N02.mp4":"2b31e44aaf1c","N03.mp4":"be6b57338a05","N05.mp4":"218f64a581ad","N06.mp4":"a764499f1b91","R02.mp4":"e0176de4b8e2","R04.mp4":"cface4e5b22e","R06.mp4":"11c526b045a5","R08.mp4":"08d383bf58fc","U01.mp4":"2b2095eca92d","U02.mp4":"203ccafcbe42","U03.mp4":"ae8d08adf431","U05.mp4":"b0d0b69883bc","U06.mp4":"dc618768e347","U07.mp4":"4221e173817e"})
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
