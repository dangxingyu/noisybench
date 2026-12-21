/* IDs describe the concatenated A, B stream. Payloads are packed MSB first. */
(()=>{
 'use strict'
 const pairMap={"603f94465f5ef7d2628c":["eac0fe94d4744294f8c3.bin?v=81c2f05c75e3","423ee1e0516ae518fbe8.bin?v=fcf7c29e810a"],"f08b0c07bf9295d25636":["1a0f3ed2a4586e3375b4.bin?v=00731c2de04b","c14c521b24ae582e4ed7.bin?v=8ae8dfb1e27f"],"b045cce2fb086ab222f7":["6495f185c748fe05b053.bin?v=2a4f68a83728","710f374085d7ee1f0aa4.bin?v=f21e4a4fe1ba"],"fecd83d893c1605306bf":["9866d594c5ae26510d23.bin?v=3a5854322324","0ab9eead7897eae4eb2b.bin?v=2dfe5cbfa340"],"9cac27daa99274d0fae3":["8e9934f5efc6a97c8a4d.bin?v=2b197757cfc4","f05e7d963a38b6c5e991.bin?v=f666cf34b936"],"378322ab5855b435588d":["77ca0b23239bcd650371.bin?v=110e2f11d179","29822a07ed1ef5c9082d.bin?v=ac573dbc8518"]}
 const lengths={"603f94465f5ef7d2628c":720,"f08b0c07bf9295d25636":366,"b045cce2fb086ab222f7":396,"fecd83d893c1605306bf":312,"9cac27daa99274d0fae3":360,"378322ab5855b435588d":312}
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
