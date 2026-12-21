/* Seventeen clips reuse their first 96 frames verbatim. Keep the two source timelines
   concatenated in source order for the viewer, including the original middle cut. */
(()=>{
 'use strict'
 const pairMap={"0f48536729da9b139fe6":["42353d13455d643f610e.bin?v=f0d877311dd4","99402d77975f1ee50ce3.bin?v=65e447edfdd1"],"18ae42bde1808d565d74":["ec89d8ad6e69efe78917.bin?v=1802be9e3c09","19a06943196367bb6f61.bin?v=87488927bbdb"],"1943bda4953858e7dfc3":["005f4b40813f3a3ca34b.bin?v=c417b8a5072a","5db8638c865fa5861070.bin?v=8335d7a753ff"],"1f7d6b2a5d3c55984c0b":["c02d0790cf1231f5339d.bin?v=97f393050092","677986b291a019be1ac2.bin?v=a3d81b055dae"],"2240e789977369c9c58a":["b5f4cdf4c49128fe00ba.bin?v=3a2a1b60f1e5","66241763f1aea4cdfdd7.bin?v=e85e58ff1278"],"29887c8836761d7a814a":["ecbd5e6334eb3859e37f.bin?v=5b6b6dd00320","c99632a05ea8145912a4.bin?v=98b32dd76fad"],"2ef446b95a67d76bec8a":["91303bdaa5e1f01791b9.bin?v=6bfedea20c13","e4f2b3fa9ed546b9215e.bin?v=4504f95f0b93"],"34ba132bd17571fbf03e":["487e0c7b84833fe6b42d.bin?v=f5fd6a6fb1d3","f06fd15e02d9db6aa5b3.bin?v=cd5beaa20082"],"4d50148881fb04ac6655":["57d09de139e75ca2d605.bin?v=de8e9247362a","6902c0937467c924b1ac.bin?v=8b57619d6bbb"],"5bd57728365e04b52a90":["17078adfc13ab7f73083.bin?v=8a23f14bc039","4ba726ae7d2d3a529c07.bin?v=520608f67bbb"],"5d53372dce9eff159db8":["3abfc29cf1aa107b3e15.bin?v=8a2346cd1437","901a16cebca52a309e0a.bin?v=05e97a3a7dff"],"7703079c54ba4aaca12c":["52ee93c24ddc35a63466.bin?v=8c7ab924451f","44fcef699d993d31b9e5.bin?v=3a1aede0223d"],"8df1fd6773fa7d3985fb":["29bb343bd763b5d61da4.bin?v=cdefd6492c61","cbd5caf84632a47a5873.bin?v=f1335ddfd741"],"9b975d5cbb8ee730fc81":["4b1de63a098961a361e8.bin?v=1f3d9986588f","e29c9b551e841d760d2e.bin?v=43b04e5f5049"],"aa75790c20b4bc145086":["dc68df98db275e82623f.bin?v=192495f7a1d4","390e924cd8df661eb12f.bin?v=cf84961769ec"],"bc5029c7b81c59185ea9":["e3c9d693196383412617.bin?v=fa6ede9a42b2","7d87137e3b6f8db0c97c.bin?v=13bd0c16adfb"],"d617d88122b80cecc5da":["a6361c8172e8cae4986a.bin?v=8300ed72f884","e743d6bbd49e032652fb.bin?v=3bc60c9d5b2f"]}
 const root=new URL('../atlas/bits/',document.currentScript.src)
 const size=96*288*192/8
 const contains=k=>Object.hasOwn(pairMap,k)
 async function one(name,signal){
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
 async function read(id,signal){
   if(!contains(id))throw Error('Unknown pair')
   const [a,b]=await Promise.all(pairMap[id].map(n=>one(n,signal)))
   const both=new Uint8Array(2*size)
   both.set(a)
   both.set(b,size)
   return both
 }
 window.NBViews=Object.freeze({contains,read})
})()
