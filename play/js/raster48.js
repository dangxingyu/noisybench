/* Compact 60 Hz raster transport. Returns the original packed MSB-first bits.
   Reading an inter-frame XOR only reconstructs its own pixel. No frame blending. */
;(()=>{
'use strict'
const lut=Uint8Array.from({length:16},(_,x)=>{
 let v=0
 for(let s=3;s>=0;s--)v=v*4+3*((x>>s)&1)
 return v
})
async function inflate(blob,length){
 if(blob.length===length)return blob
 if(blob[0]!==31||blob[1]!==139)throw Error('Corrupt stream')
 const raw=window.NBRig?.gunzip?NBRig.gunzip(blob):
   new Uint8Array(await new Response(new Blob([blob]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
 if(raw.length!==length)throw Error('Corrupt stream length')
 return raw
}
window.NBUnpack48=async function(blob,{w,h,n,cells}){
 if(!cells)return inflate(blob,n*w*h/8)
 const sw=w/16, sh=h/2, plane=sw*sh
 if(!Number.isInteger(sw)||!Number.isInteger(sh))throw Error('Invalid cell size')
 const src=await inflate(blob,plane*n)
 const dst=new Uint8Array(src.length*4)
 for(let start=0,j=0;start<src.length;start+=sw){
   for(let k=0;k<sw;k++){
     const i=start+k,x=i<plane?src[i]:(src[i]^=src[i-plane])
     dst[j++]=lut[x>>4];dst[j++]=lut[x&15]
   }
   dst.copyWithin(j,j-2*sw,j);j+=2*sw
 }
 return dst
}
})()

