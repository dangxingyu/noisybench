// nb-framebank-48. Optional, bounded read-ahead for the site's own single-track
// 60 Hz AVC films. No frame synthesis, sample blending or additional requests.
// The HTML media element remains the reference clock and the fallback player.
;(()=>{
'use strict'
if(typeof VideoDecoder!=='function'||typeof VideoFrame!=='function'||typeof EncodedVideoChunk!=='function')return
const states=new WeakMap(),tracks=new WeakMap()
const check=v=>{if(!v)throw Error('Use native playback')}
function index(buffer){
 const bytes=new Uint8Array(buffer),view=new DataView(buffer)
 const u=i=>view.getUint32(i)
 function box(lo,hi,type,optional=false){
   for(let i=lo;i+8<=hi;){
     const n=u(i)
     check(n>=8&&i+n<=hi)
     if(String.fromCharCode(...bytes.subarray(i+4,i+8))===type)return [i+8,i+n]
     i+=n
   }
   if(!optional)throw Error('Missing film table')
 }
 const moov=box(0,bytes.length,'moov'),body=box(0,bytes.length,'mdat')
 const track=box(...moov,'trak'),media=box(...track,'mdia'),mh=box(...media,'mdhd')[0]
 const table=box(...box(...media,'minf'),'stbl')
 const timing=box(...table,'stts')[0],sizes=box(...table,'stsz')[0],keys=box(...table,'stss',true)?.[0]
 const offsets=box(...table,'stco')[0],cts=box(...table,'ctts',true)
 const stsd=box(...table,'stsd'),avc=box(stsd[0]+8,stsd[1],'avc1')
 const cfg=box(avc[0]+78,avc[1],'avcC')
 check(!box(track[1],moov[1],'trak',true)&&u(stsd[0]+4)===1&&bytes[mh]===0)
 const n=u(sizes+8),period=u(timing+12)
 check(n>=30&&n<=1600&&u(sizes+4)===0&&u(timing+4)===1&&u(timing+8)===n)
 check(u(mh+12)===60*period&&period>0&&u(offsets+8)===body[0])
 const display=[]
 if(cts){
   const c=cts[0]
   check(bytes[c]===0&&u(c+4)<=n)
   for(let j=0;j<u(c+4);j++){
     const count=u(c+8+j*8),time=u(c+12+j*8)/period
     check(Number.isInteger(time)&&count>0&&time<=n&&display.length+count<=n)
     for(let k=0;k<count;k++)display.push(display.length+time)
   }
   check(display.length===n&&new Set(display).size===n)
   const base=Math.min(...display)
   for(let i=0;i<n;i++){
     display[i]-=base
     check(display[i]<n&&Math.abs(display[i]-i)<16)
   }
 }else for(let i=0;i<n;i++)display.push(i)
 const idr=new Set()
 if(keys===undefined){
   // All-intra exports omit the sync sample table.
   for(let i=0;i<n;i++)idr.add(i)
 }else{
   check(u(keys+4)<=n)
   for(let i=0;i<u(keys+4);i++)idr.add(u(keys+8+4*i)-1)
 }
 check(idr.has(0))
 let begin=body[0]
 const samples=display.map((pts,i)=>{
   const end=begin+u(sizes+12+4*i)
   check(end<=body[1]&&end>begin)
   const data=bytes.subarray(begin,end)
   begin=end
   return {pts,type:idr.has(i)?'key':'delta',data}
 })
 check(begin===body[1])
 const description=bytes.subarray(...cfg)
 const codec='avc1.'+[...description.slice(1,4)].map(v=>v.toString(16).padStart(2,'0')).join('')
 return {n,samples,config:{codec,description,optimizeForLatency:true}}
}
function close(s){
 const d=s.decoder
 s.decoder=null;s.start=null
 if(d&&d.state!=='closed')d.close()
 for(const frame of s.frames.values())frame.close()
 s.frames.clear()
}
// Gallery and task samples can display the same file. Share the compressed
// data while active, but keep separate decoder queues and playheads.
function retain(s){
 let entry=tracks.get(s.blob)
 if(!entry){
   entry={users:0,plan:s.blob.arrayBuffer().then(index)}
   tracks.set(s.blob,entry)
 }
 entry.users++
 s.load=entry
 entry.plan.then(track=>{if(s.load===entry)s.track=track},()=>{
   if(s.load===entry){s.disabled=true;release(s)}
 })
}
function release(s){
 close(s)
 if(s.load&&!--s.load.users)tracks.delete(s.blob)
 s.load=s.track=null
}
function forget(el){
 const s=states.get(el)
 if(!s)return
 states.delete(el)
 clearTimeout(s.expire)
 clearTimeout(s.prepare)
 el.removeEventListener('pause',s.pause)
 release(s)
}
function stage(el,bytes){
 forget(el)
 if(!bytes||bytes.size>48*1024*1024)return
 const s={blob:bytes,frames:new Map(),start:null}
 s.pause=()=>{
   s.start=null
   clearTimeout(s.expire)
   s.expire=setTimeout(()=>{if(el.paused)release(s)},850)
 }
 states.set(el,s)
 el.addEventListener('pause',s.pause)
}
function feed(s){
 const {decoder,track}=s
 if(!decoder||decoder.state!=='configured')return
 while(s.order<s.target+14&&decoder.decodeQueueSize<9){
   const j=s.order++%track.n
   const rec=track.samples[j]
   const timestamp=Math.round((s.order-1-j+rec.pts)*1e6/60)
   decoder.decode(new EncodedVideoChunk({timestamp,type:rec.type,data:rec.data}))
 }
}
function start(s,target){
 close(s)
 const {n,samples,config}=s.track
 s.target=target;s.order=target
 while(s.order>0&&samples[s.order%n].type!=='key')s.order--
 const fail=()=>{if(s.decoder===d){s.disabled=true;release(s)}}
 const d=new VideoDecoder({
   output(frame){
     const j=Math.round(frame.timestamp*60/1e6)
     if(d!==s.decoder||j<s.target-1){frame.close();return}
     s.frames.get(j)?.close()
     s.frames.set(j,frame)
     if(s.frames.size>36)fail()
   },
   error:fail
 })
 s.decoder=d
 d.configure(config)
 d.ondequeue=()=>{if(d===s.decoder)try{feed(s)}catch{fail()}}
}

// desired is in display order and spans loops. order is in decode order.
function picture(s,desired){
 // nb-rewind-49. A second one-frame step back can need an evicted frame.
 // Restart from a sync sample on a backwards cache miss. An already
 // available previous frame never waits for the forward-only queue.
 if(!s.decoder||(desired<s.target&&!s.frames.has(desired))||desired>s.target+20)start(s,desired)
 s.target=desired
 for(const [i,frame]of s.frames)if(i<desired-1){frame.close();s.frames.delete(i)}
 feed(s)
 return s.frames.get(desired)
}
// On a long seek, let the existing read-ahead queue catch up while the
// native decoder is busy. Only a settled seek can start work. This does
// not draw a picture, move the clock or delay the normal Play fallback.
function prepare(el){
 const s=states.get(el)
 if(!s)return
 clearTimeout(s.prepare)
 const target=el.currentTime
 const valid=()=>states.get(el)===s&&!s.disabled&&!s.manual&&el.paused&&el.currentTime===target
 if(target<4||!valid())return
 s.prepare=setTimeout(async()=>{
   if(!valid())return
   if(!s.load)retain(s)
   try{
     const track=await s.load.plan
     if(!valid()||s.track!==track||!sameLength(el,track.n))return
     const j=Math.min(track.n-1,Math.floor(target*60+.0001))
     s.pause()
     picture(s,j)
   }catch{if(valid()){s.disabled=true;release(s)}}
 },24)
}
// A 64-image review can be much faster than 64 independent random seeks.
// Stream to the selected sample. Leave the last painted image in place while
// decoding and never advance its label early. Null asks for native playback.
// A movie/edit timescale may round a fractional 60Hz duration by a
// fraction of a millisecond. Check whole frames here. index() already
// requires exactly n AVC samples with a 1/60 s period and a bijective PTS order.
function sameLength(el,n){return Math.round(el.duration*60)===n}
function sample(el,j,t){
 const s=states.get(el)
 if(!s||s.disabled||!el.paused||!Number.isFinite(t))return null
 if(!s.manual){
   if(el.seeking||el.readyState<2)return
   clearTimeout(s.expire)
   s.start=null
   s.manual={began:t,last:null}
 }
 try{
   check(t-s.manual.began<1800)
   if(!s.track){
     if(!s.load)retain(s)
     return
   }
   const n=s.track.n
   check(sameLength(el,n)&&Number.isInteger(j)&&j<n&&j>=0)
   const last=s.manual.last
   const wanted=last===null?j:last+(j-last%n+n)%n
   const snap=picture(s,wanted)
   if(snap){
     s.manual.last=wanted
     s.manual.began=t
   }
   return snap
 }catch{s.disabled=true;release(s);return null}
}
function endSample(el,first){
 const s=states.get(el)
 if(s?.manual){
   s.manual=null
   // nb-prime-48. Hand a paused picture to normal-speed playback.
   if(Number.isInteger(first)&&s.track&&s.frames.has(first)){
     s.start={time:null,frame:first,rate:el.playbackRate}
   }else if(el.paused)s.pause()
 }
}
// nb-paint-gap-48. At normal speed, preserve up to three pictures
// after an isolated 33, 50 or 67 ms refresh. Never slow a steady 24/30 Hz
// display to half speed, or build up clock debt on a suspended tab.
function refreshCost48(state,stamp,jump,eligible){
 const dt=stamp-state.refreshTime
 state.refreshTime=stamp
 // A single observed short interval also covers a dropped refresh
 // between the second and third frames. A steady 30 Hz clock has none.
 const prior=state.normalPaints||0,paid=state.delayed||0
 state.normalPaints=(dt>0&&dt<22)?Math.min(prior+1,3):0
 if(!eligible||prior<1||!(dt>=24&&dt<=70)||jump<2||jump>4||paid+jump-1>3)return 0
 state.delayed=paid+jump-1
 return jump-1
}
function wrapping(el){
 const s=states.get(el)
 if(!s?.start||!s.track||!el.loop||el.paused||!s.decoder)return false
 const i=s.target%s.track.n
 return (i<4||i>=s.track.n-4)&&(el.currentTime<.12||el.duration-el.currentTime<.12)
}
function at(el,t){
 const s=states.get(el)
 if(!s||s.disabled||el.paused||((el.readyState<2||el.seeking)&&!wrapping(el))||!Number.isFinite(t))return
 if(!s.track){
   if(!s.load)retain(s)
   return
 }
 try{
   const {n}=s.track
   check(sameLength(el,n))
   const real=Math.min(n-1,Math.max(0,Math.floor(el.currentTime*60+.0001)))
   const rate=el.playbackRate
   let desired=real
   // nb-clockguard-49. A stalled native stream can lag the picture
   // already decoded for display. If the extrapolation budget expires
   // or speed changes, hold the preceding target at that boundary.
   // Do not reset and decode from a keyframe behind the playhead.
   if(s.start&&rate>0){
     const ahead=(s.target-real+n)%n
     if(ahead>0&&ahead<=4){
       desired=s.target
       if(s.start.wait)return s.frames.has(desired)?{snap:s.frames.get(desired),time:(desired%n)/60}:undefined
     }else if(s.start.wait)s.start=null
   }
   if(s.start&&s.start.rate!==rate)s.start=null
   if(s.start&&s.start.rate===rate){
     if(s.start.time===null)s.start.time=t
     const estimate=s.start.frame+Math.round((t-s.start.time)*.06*rate+.012)
     const err=(estimate-real+n*3)%n
     if(Math.min(err,n-err)<=(s.start.delayed===3?4:3))desired=estimate
     else s.start=null
   }
   if(s.start){
     const jump=desired-s.target
     const lag=(real-(s.target+1)%n+n)%n
     const defer=refreshCost48(s.start,t,jump,rate===1&&Math.min(lag,n-lag)<=4)
     s.start.frame-=defer
     desired-=defer
   }
   // Native looping can cancel one refresh during a seek. Include
   // that transition in the same three-frame budget as normal play.
   // The .012-frame bias above resolves half-frame ties consistently
   // when browser timestamps have 0.1 ms precision.
   const snap=picture(s,desired)
   if(!s.start)s.start={time:t,frame:desired,rate,wait:desired%n!==real}
   if(snap)return {snap,time:(desired%n)/60}
 }catch{s.disabled=true;release(s)}
}
// nb-handoff-48. While the bounded decoder primes, currentTime may
// already describe the following picture. Anchor the first predecoded
// exposure to the native presentation timestamp, not that future time.
function shown(el,t,pts){
 const s=states.get(el)
 if(!s?.track||!s.start||el.paused||!Number.isFinite(t)||!Number.isFinite(pts))return
 const rate=el.playbackRate,n=s.track.n
 const index=Math.round(pts*60e-6)
 const j=index+Math.round((s.target-index)/n)*n
 if(j>=0&&Math.abs(j-s.target)<=3)s.start={time:t,frame:j,rate}
}
window.NBFrames=Object.freeze({stage,forget,wrapping,at,sample,endSample,shown,prepare})
})()


/* Display geometry only. The source canvas, its pixels, its clock and all
   input coordinates stay on the benchmark grid. */
;(()=>{
'use strict'
function attach({host, width, height, reference=null, cover=null, alternate=null, mini=false}) {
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
     const main=reduceColour(host,reference,cover,d,mini,width/height)
     const other=alternate&&reduceColour(host,alternate,null,d,mini,width/height)
     stopColour=()=>{main?.();other?.()}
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
function reduceColour(host,video,cover,d,mini,aspect) {
 const rect=host.getBoundingClientRect()
 // A practice view is letterboxed. Filter the actual image, never the bars.
 const w=Math.round(d*(mini?Math.min(rect.width,rect.height*aspect):rect.width))
 const h=Math.round(d*(mini?Math.min(rect.height,rect.width/aspect):rect.height))
 if(!(w&&h))return
 // nb-reduce-half-48. Prefilter only small RGB views. Intermediates hold the same exposure.
 let half=null,filter=null
 let top=null,twice=null,ctx=null,pen=null,id=null,dead=false
 const visible=()=>!dead && !video.hidden && (!cover || cover.hidden)
 const supported=()=>video.videoWidth>0&&video.videoHeight>0&&
     ((video.videoWidth>w&&video.videoHeight>h)||mini||!!window.NBFrames)&&
     Math.abs(video.videoWidth*h-video.videoHeight*w)<=Math.max(video.videoWidth,video.videoHeight)+1
 function hide(event){
   if(event?.type==='seeking'&&(atLoop()||visible()&&video.paused)){
     if(video.paused&&!holding.has(video))window.NBFrames?.prepare(video)
     return
   }
   lastTime=null
   if(top)top.style.display='none'
   if(id!==null)cancelAnimationFrame(id)
   id=null
 }
 function atLoop(){
   return visible()&&!!window.NBFrames?.wrapping(video)&&top?.style.display==='block'
 }
 let retry=0,lastTime=null
 // A VideoFrame pulled from the HTML element can predate the last
 // WebCodecs picture. Guard the actual draw and return that same time
 // to the playback control. Include the transition through frame zero.
 function earlier(time){
   const n=video.duration
   if(lastTime===null||!Number.isFinite(n)||n<=0||video.paused||video.playbackRate<=0)return false
   const back=(lastTime-time+n)%n
   return back>.0001&&back<=Math.min(.201,n/4)
 }
 // A nearly exact pause may report the requested time with a stale native
 // texture. Do not replace a retained frame with an unrelated decoder image.
 function paint(source,explicit=false,time){
   if(holding.has(video)&&explicit!==true)return
   const locked=canSample&&source instanceof VideoFrame
   if(!visible()||!supported()){hide();return}
   if(!locked&&atLoop())return lastTime
   // Playing/seeked events are asynchronous. Once a picture is in
   // place, the next refresh owns both the image and the label.
   if(!locked&&source&&!video.paused&&lastTime!==null)return lastTime
   const stamp=locked?(time??source.timestamp/1e6):null
   if(locked&&Number.isFinite(stamp)&&earlier(stamp))return lastTime
   // nb-pause-48. Native pause and seeked can arrive before the new
   // picture. Keep the last exposure until the requested one is available.
   if(!locked&&video.paused&&video.seeking)return
   if(!locked&&canSample&&video.paused&&video.readyState>=2&&!video.seeking){
     const last=Math.round(video.duration*60)-1
     const seek=Math.min(last,Math.floor(video.currentTime*60+.001))
     let native
     try{
       native=new VideoFrame(video)
       if(Number.isFinite(native.timestamp)&&Math.round(native.timestamp*60e-6)!==seek&&retry<6){
         if(id===null){
           retry++
           if(retry===2)video.currentTime=(seek+.45)/60
           id=requestAnimationFrame(next)
         }
         return
       }
       retry=0
       return paint(native,true)
     }catch{}finally{native?.close()}
   }
   if(!locked&&(video.seeking||video.readyState<2)){hide();return}
   // Native media events can deliver the first exposure before the next RAF.
   if(!locked&&canSample&&!video.paused&&video.nbStampPlaying){
     let frame
     try{
       frame=new VideoFrame(video)
       if(Number.isFinite(frame.timestamp)){
         const held=paint(frame,true)
         video.nbStampPlaying(held??frame.timestamp/1000000)
         return
       }
     }catch{}finally{frame?.close()}
   }
   try{
     if(!top){
       top=document.createElement('canvas')
       twice=document.createElement('canvas')
       top.width=Math.min(w,video.videoWidth);top.height=Math.min(h,video.videoHeight)
       if(w<video.videoWidth){twice.width=2*w;twice.height=2*h}
       top.setAttribute('aria-hidden','true')
       top.className='nb-colour-fit'
       top.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:none;pointer-events:none;object-fit:fill'
       if(mini)top.style.objectFit='contain'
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
     const picture=locked?source:video
     if(top.width===video.videoWidth){
       ctx.drawImage(picture,0,0)
     }else{
       if(small&&filter)filter.drawImage(picture,0,0,half.width,half.height)
       pen.drawImage(small&&filter?half:picture,0,0,2*w,2*h)
       ctx.drawImage(twice,0,0,w,h)
     }
     lastTime=Number.isFinite(stamp)?stamp:null
     top.style.display='block'
     if(!canSample && !video.paused && id===null)id=requestAnimationFrame(next)
   }catch{dead=true;hide()}
 }
 function next(){id=null;paint()}
 const changes=new MutationObserver(paint)
 for(const el of [video,cover])if(el)changes.observe(el,{attributes:true,attributeFilter:['hidden']})
 const events=['loadeddata','playing','pause','seeked']
 for(const e of events)video.addEventListener(e,paint)
 const hiding=['seeking','emptied','error']
 for(const e of hiding)video.addEventListener(e,hide)
 paint.lastTime=()=>lastTime
 paint.accepts=()=>!dead&&supported()&&visible()
 renderers.set(video,paint)
 paint()
 return ()=>{
   if(renderers.get(video)===paint)renderers.delete(video)
   dead=true;hide();changes.disconnect()
   for(const e of events)video.removeEventListener(e,paint)
   for(const e of hiding)video.removeEventListener(e,hide)
   top?.remove()
 }
}
// nb-matchclock-48. Draw on refresh. A compositor callback can arrive late
// even when all 60 input pictures have decoded. Query the same current
// picture used by drawImage for the counter and for switching to noise.
const renderers=new WeakMap(),holding=new WeakSet()
const canSample=typeof VideoFrame==='function'
function timeOf(video,stamp) {
 const renderer=renderers.get(video)
 if(renderer?.accepts()&&window.NBFrames){
   const shot=NBFrames.at(video,stamp)
   if(shot)return renderer(shot.snap,false,shot.time)??shot.time
   if((video.seeking||video.readyState<2)&&renderer.lastTime()!==null)return renderer.lastTime()
 }
 let snap
 if(canSample&&video.readyState>=2&&!video.seeking){
   try{
     snap=new VideoFrame(video)
     const render=renderers.get(video)
     const held=render?.(snap)
     if(held!=null)return held
     if(Number.isFinite(snap.timestamp)){
       if(render?.accepts())window.NBFrames?.shown(video,stamp,snap.timestamp)
       return snap.timestamp/1000000
     }
   }catch{}finally{snap?.close()}
 }
 renderers.get(video)?.()
 return video.currentTime
}
function presentSample(el,frame,stamp){
 const renderer=renderers.get(el)
 if(!window.NBFrames||!renderer?.accepts())return null
 const snap=NBFrames.sample(el,frame,stamp)
 if(snap==null)return snap
 renderer(snap)
 return renderer.accepts()?true:null
}
function hold(el){holding.add(el)}
function release(el){holding.delete(el)}
function confirm(el,frame,strict){
 const renderer=renderers.get(el)
 if(!renderer?.accepts()){release(el);return true}
 if(canSample&&strict){
   let snap
   try{
     snap=new VideoFrame(el)
     if(Number.isFinite(snap.timestamp)&&Math.round(snap.timestamp*60e-6)!==frame)return false
     renderer(snap,true)
     release(el)
     return true
   }catch{}finally{snap?.close()}
 }
 renderer(null,true)
 release(el)
 return true
}
// nb-atlas-start-48. Bound startup work. If the optional decoder
// cannot provide an image, continue with the native clock.
function prime(el,index,current,begin){
 if(!window.NBFrames||!canSample||!el.paused||!renderers.get(el)?.accepts()){
   begin()
   return
 }
 const token=el.nbCue={},start=performance.now()
 function warm(t){
   if(el.nbCue!==token)return
   if(!current()){
     NBFrames.endSample(el)
     el.nbCue=null
     return
   }
   const ready=presentSample(el,index,t)
   if(ready===undefined&&t-start<165){
     requestAnimationFrame(warm)
     return
   }
   el.nbCue=null
   NBFrames.endSample(el,ready?index:undefined)
   begin()
 }
 warm(start)
}
function unprime(el){
 if(el?.nbCue){el.nbCue=null;window.NBFrames?.endSample(el)}
}
window.NBDisplay=Object.freeze({prime,unprime,attach,canSample,timeOf,presentSample,hold,release,confirm})
})()
