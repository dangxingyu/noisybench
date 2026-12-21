/* NoisyBench. Mark centres are carried by a partial permutation of surface samples.
   Never clip a stamp along a silhouette. The draw order, jitter and colours
   are functions of a birth ID, independent of the scene. Also runs in Node. */
;(function(root){
'use strict'
const W=288,H=192,N=W*H,probability=.044
function hash(x){
 x=Math.imul(x^x>>>16,0x7feb352d)
 x=Math.imul(x^x>>>15,0x846ca68b)
 return (x^x>>>16)>>>0
}
function unpack(buffer){
 const a=buffer instanceof Uint8Array?buffer:new Uint8Array(buffer)
 if(a.length<10||a[0]!==73||a[1]!==71||a[2]!==77||a[3]!==49)throw Error('Unexpected mark stream')
 const seed=new DataView(a.buffer,a.byteOffset,8).getUint32(4,true)
 let offset=8,birth=0,last=new Uint16Array(0)
 const frames=[],u16=()=>{const v=a[offset]|(a[offset+1]<<8);offset+=2;return v}
 let source=new Uint32Array(N),next=new Uint32Array(N)
 for(let t=0;t<96;t++){
  const mode=offset;offset+=last.length
  next.fill(0)
  for(let i=0;i<last.length;i++){
   const b=a[mode+i],k=last[i]
   if(b===255)continue
   const j=b===253?u16():k+(b%15-7)+((b/15|0)-7)*W
   if(j>=N||j<0||next[j]||!source[k])throw Error('Bad assignment')
   next[j]=source[k]
  }
  const count=u16(),base=offset
  offset+=count
  let p=-1
  for(let i=0;i<count;i++){
   const gap=a[base+i]
   p+=1+(gap===255?u16():gap)
   if(p>=N||next[p])throw Error('Bad birth')
   next[p]=++birth
  }
  const cells=new Uint16Array(last.length+count),ids=new Uint32Array(cells.length)
  let n=0
  for(let j=0;j<N;j++)if(next[j]){
   cells[n]=j;ids[n]=hash(seed+next[j]);n++
  }
  last=cells.slice(0,n)
  frames.push({positions:last,ids:ids.slice(0,n)})
  const tmp=source;source=next;next=tmp
 }
 if(offset!==a.length)throw Error('Mark length mismatch')
 return frames
}
async function load(id,signal){
 const r=await fetch('assets/traces/'+id+'-marks.bin?v=f86c59bbc4c3',{signal})
 if(!r.ok)throw Error('Marks unavailable')
 const b=new Uint8Array(await r.arrayBuffer())
 const a=b[0]===31&&b[1]===139?await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():b
 return unpack(a)
}
// The real-time 2D generators provide a unique site on a plane, including the background.
function fromSites(coordinates,seed){
 let n=0
 const positions=new Uint16Array(4200),ids=new Uint32Array(4200)
 for(let i=0;i<N;i++){
  const j=coordinates[i]+seed|0
  if(hash(j)>=4294967296*probability)continue
  if(n>=positions.length)throw Error('Unexpected density')
  positions[n]=i;ids[n]=hash(j+0x34e3f523);n++
 }
 return {positions:positions.subarray(0,n),ids:ids.subarray(0,n)}
}
function bitsAt(packed,t,dest=new Uint8Array(N)){
 for(let i=0,start=t*N/8;i<N;i+=8){
  const b=packed[start++]
  for(let k=0;k<8;k++)dest[i+k]=(b>>(7-k))&1
 }
 return dest
}
const clamp=x=>Math.max(0,Math.min(255,x+.5|0))
const rgb=(r,g,b)=>((255<<24)|(clamp(b)<<16)|(clamp(g)<<8)|clamp(r))>>>0
const gray=x=>rgb(x,x,x)
const paint=['e58a36','ffb953','ffda78','f66444','ef9a96','f0c5ae','fc5b81','ed94dd','c674cc','bd9cff','8079e5','668afc','72beed','3cabc4','5bded0','51c18a','87d081','c1d457','e3e9bd','d2c7ad','a58364','625ea9','bb5080','459983'].map(s=>s.match(/../g).map(k=>parseInt(k,16)))
const needMarks=s=>['sticks','discs','triangles'].includes(s)
function pigment(tag,tint){
 const z=hash(tag^0x46ec4d7f)
 if(!tint)return gray(35+((z>>>8)&255)*.835)
 const a=paint[z%paint.length],factor=.6+(z>>>24)*.45/255
 return rgb(a[0]*factor,a[1]*factor,a[2]*factor)
}
const penBank=new Map()
function pen(name,slot,scale){
 const k=name+'_'+slot+'_'+scale
 let item=penBank.get(k)
 if(item)return item
 const type=name==='sticks'?0:name==='triangles'?1:2
 const radius=(.84+.104*(slot>>6))*scale
 const angle=(slot&63)*Math.PI*(type===1?2/3:1)/64
 const c=Math.cos(angle),s=Math.sin(angle)
 const size=Math.ceil((type===0?8.45:type===1?7.11:4.82)*radius)
 const pixels=[],coverage=[]
 for(let y=-size;y<=size;y++){
  for(let x=-size;x<=size;x++){
   const u=((x+.5)*c+(y+.5)*s)/radius,v=((y+.5)*c-(x+.5)*s)/radius
   const d=type===0?Math.max(Math.abs(u)-7.12,Math.abs(v)-1.59):
    type===1?Math.max(v,Math.abs(u)*.8660254-v*.5)-3.04:
    Math.sqrt(u*u+v*v)-3.87
   const a=Math.min(256,Math.max(0,Math.round(128-212*d*radius)))
   if(a){pixels.push(x,y);coverage.push(a)}
  }
 }
 item={extent:size,offsets:Int8Array.from(pixels),opacity:Uint16Array.from(coverage)}
 penBank.set(k,item);return item
}
function mix(a,b,p){
 const r=(((b&0xff00ff)*p+(a&0xff00ff)*(256-p))>>>8)&0xff00ff
 const g=(((b&0xff00)*p+(a&0xff00)*(256-p))>>>8)&0xff00
 return 0xff000000|g|r
}
function stamp(frame,kind,tint,scale,out){
 const {positions,ids}=frame,width=W*scale,height=H*scale
 out.fill(tint?0xff221510:0xff0f0f0f)
 if(!frame.order){
  const order=Uint16Array.from({length:ids.length},(_,i)=>i)
  order.sort((a,b)=>ids[a]-ids[b]);frame.order=order
 }
 for(let a=0;a<ids.length;a++){
  const i=frame.order[a],key=ids[i],p=positions[i],u=hash(key^0x4255fa31)
  const slot=kind==='discs'?(u&192):(u&255)
  const brush=pen(kind,slot,scale),color=pigment(key,tint)
  const cx=(p%W)*scale+(((u>>>8)&255)*scale>>8),cy=(p/W|0)*scale+(((u>>>16)&255)*scale>>8)
  const {extent:r,offsets,opacity}=brush,base=cy*width+cx
  if(cx>=r&&cy>=r&&cx+r<width&&cy+r<height){
   for(let z=0;z<opacity.length;z++){
    const j=base+offsets[z*2]+offsets[z*2+1]*width
    out[j]=opacity[z]===256?color:mix(out[j],color,opacity[z])
   }
  }else for(let z=0;z<opacity.length;z++){
   const x=(cx+offsets[2*z]+width)%width,y=(cy+offsets[2*z+1]+height)%height,j=y*width+x
   out[j]=opacity[z]===256?color:mix(out[j],color,opacity[z])
  }
 }
}
// Stationary kernels operate on the entire bit field. No object-dependent blur.
function soften(a,tmp,r){
 const size=r*2+1
 for(let y=0;y<N;y+=W){
  let sum=0
  for(let u=-r;u<=r;u++)sum+=a[y+(u+W)%W]
  for(let x=0;x<W;x++){
   tmp[y+x]=sum/size
   sum+=a[y+(x+r+1)%W]-a[y+(x-r+W)%W]
  }
 }
 for(let x=0;x<W;x++){
  let sum=0
  for(let v=-r;v<=r;v++)sum+=tmp[x+((v+H)%H)*W]
  for(let y=0;y<H;y++){
   a[x+W*y]=sum/size
   sum+=tmp[x+((y+r+1)%H)*W]-tmp[x+((y-r+H)%H)*W]
  }
 }
}
function hue(h){
 const channel=p=>Math.min(1,Math.max(0,Math.abs(((h*6+p)%6+6)%6-3)-1))
 return [channel(0),channel(4),channel(2)]
}
const ramps={}
function ramp(mode,tint){
 const key=mode+Number(tint)
 if(ramps[key])return ramps[key]
 const colors=new Uint32Array(4096)
 for(let i=0;i<colors.length;i++){
  const z=(i-2048)/512
  const tone=Math.tanh(z*.83)*.5+.5
  if(mode==='islands'){
   const a=Math.min(1,Math.max(0,(z+.125)*6))
   const c=hue(.63-z*.63)
   const f=Math.min(1,.7+Math.max(0,z)*.31)
   colors[i]=tint?rgb(...c.map((v,k)=>[15,12,36][k]*(1-a)+a*f*(56+193*v))):gray(18+(130+87*Math.cos(5*z))*a)
  }else if(tint){
   const c=hue(.69-tone*.84)
   colors[i]=rgb(...c.map(v=>29+206*tone*(.34+.66*v)))
  }else colors[i]=gray(10+235*tone)
 }
 return ramps[key]=colors
}
function create(scale=2){
 const width=scale*W,height=scale*H,bytes=new Uint8ClampedArray(width*height*4)
 const rgba=new Uint32Array(bytes.buffer)
 const field=new Float32Array(N),tmp=new Float32Array(N)
 // Bilinear interpolation over a filtered source, followed by the palette.
 function shade(bits,mode,tint){
  const fine=mode==='fine'
  for(let i=0;i<N;i++)field[i]=bits[i]?1:-1
  if(fine)soften(field,tmp,1)
  else{soften(field,tmp,2);soften(field,tmp,2);soften(field,tmp,1)}
  const levels=ramp(mode,tint),amp=512*(fine?3.4:8.5)
  let k=0
  for(let y=0;y<H;y++){
   const row=y*W,next=((y+1)%H)*W
   for(let sy=0;sy<scale;sy++){
    const fy=sy/scale
    for(let x=0;x<W;x++){
     const u=x===W-1?0:x+1
     const a=field[row+x]*(1-fy)+field[next+x]*fy
     const b=field[row+u]*(1-fy)+field[next+u]*fy
     for(let sx=0;sx<scale;sx++)rgba[k++]=levels[Math.min(4095,Math.max(0,2048+(a+(b-a)*sx/scale)*amp|0))]
    }
   }
  }
 }
 function render(kind,tint,bits,marks){
  if(needMarks(kind)){
   if(!marks)throw Error('Load transported marks first')
   stamp(marks,kind,tint,scale,rgba)
  }else if(kind==='binary'){
   const hi=tint?0xff72c8ff:0xffdcdcdc,lo=tint?0xff6b3323:0xff282828
   let index=0
   for(let y=0;y<height;y++)for(let x=0,row=(y/scale|0)*W;x<width;x++)
    rgba[index++]=bits[row+(x/scale|0)]?hi:lo
  }else shade(bits,kind,tint)
  return bytes
 }
 return {render,width,height,bytes}
}
const modes=['binary','sticks','triangles','discs','fine','coarse','islands']
root.IGBPattern={unpack,create,needMarks,fromSites,bitsAt,load,modes,probability}
})(globalThis)
