/* IDs describe the concatenated A, B stream. Payloads are packed MSB first. */
(()=>{
 'use strict'
 const pairMap={"18f240e3af507128f646":["cb8f7a6ed7aee8056bd9.bin?v=b55e4ed66e56","8b826f9a65932f291588.bin?v=46277673e356"],"7d4a4421e916dc224322":["bd015e3758376c1f797f.bin?v=db71545fc0d2","f2b32006ca446b93dd0f.bin?v=727147bb6490"],"3a0c70ca9a4be3457530":["b40b60743b7388de7925.bin?v=8a5373b150ed","dc8db67b5964d92b0f2f.bin?v=6fef3b978f10"],"4579a005bfa550d3eebf":["0bd3a6631f1e40f481d8.bin?v=ced063e6fc61","18f7fe85b577fb715ec7.bin?v=3fe0c2dfd9b7"],"cb98d8589ba4e81e5c8e":["22fb5ae429720f0ed16c.bin?v=3ef4562757b7","dfadaf4aad704f79e851.bin?v=301cf994f49b"],"6ff8923036e7135db5c5":["a60fdca66e5293bcb345.bin?v=e7d732e985cc","085d404a549e48e41358.bin?v=3f41860e0723"]}
 const lengths={"18f240e3af507128f646":720,"7d4a4421e916dc224322":366,"3a0c70ca9a4be3457530":396,"4579a005bfa550d3eebf":312,"cb98d8589ba4e81e5c8e":360,"6ff8923036e7135db5c5":312}
 const root=new URL('../atlas/bits/',document.currentScript.src)
 const contains=k=>Object.hasOwn(pairMap,k)
 async function one(name,signal,size){
   const response=await fetch(new URL(name,root),{signal})
   if(!response.ok)throw Error('Unavailable view')
   let data=new Uint8Array(await response.arrayBuffer())
   if(data.length!==size&&data[0]===31&&data[1]===139){
     if(window.NBRig?.gunzip)data=NBRig.gunzip(data)
     else{
       const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
       data=new Uint8Array(await new Response(stream).arrayBuffer())
     }
   }
   if(data.length!==size)throw Error('Unexpected view length')
   return data
 }
 async function read(id,signal,expected){
   if(!contains(id))throw Error('Unknown pair')
   const n=lengths[id]
   if(!Number.isInteger(n)||n<1||(expected!==undefined&&expected!==n))throw Error('Unexpected frame count')
   const size=n*288*192/8
   const [a,b]=await Promise.all(pairMap[id].map(name=>one(name,signal,size)))
   const both=new Uint8Array(2*size)
   both.set(a);both.set(b,size)
   return both
 }
 window.NBViews=Object.freeze({contains,read})
})()
