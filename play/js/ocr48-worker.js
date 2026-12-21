/* Motion-only text scenes, native 60 Hz. Requires the original geometry worker. */
'use strict'
importScripts('geometry.js?v=17a901fcf678')
;(()=>{
const O3=(()=>{
 const W=288,H=192,N=W*H
 let bank
 function unpack(){
  if(!bank)bank=(async()=>{
   const bytes=Uint8Array.from(atob(typecaseData.packed),c=>c.charCodeAt(0))
   const unzipped=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
   const items=new Map()
   let p=0
   const take=(Type,n)=>{const f=new Type(unzipped,p,n);p+=n*Type.BYTES_PER_ELEMENT;return f}
   for(const key of typecaseData.tags){
    const [n,m]=take(Uint16Array,2)
    const xyz=Float32Array.from(take(Int16Array,n*3),x=>x/28000)
    const tri=take(Uint16Array,m*3)
    items.set(key,{n,m,xyz,tri})
   }
   if(p!==unzipped.byteLength)throw Error('Invalid shape library')
   return items
  })()
  return bank
 }
 function hash(x){
  x=Math.imul(x^x>>>16,0x7feb352d)
  x=Math.imul(x^x>>>15,0x846ca68b)
  return (x^x>>>16)>>>0
 }

 function times(a,b){
  const m=[]
  for(let i=0;i<9;i+=3)for(let j=0;j<3;j++)m.push(a[i]*b[j]+a[i+1]*b[j+3]+a[i+2]*b[j+6])
  return m
 }
 function between(a,b){
  return times(a,[b[0],b[3],b[6],b[1],b[4],b[7],b[2],b[5],b[8]])
 }

 function target(scale,lit){
  const n=N*scale*scale
  return {scale,lit,depth:new Float32Array(n),id:new Uint8Array(n),normal:lit?new Uint32Array(n):null,points:new Float32Array(4096*3)}
 }
 function face(nx,ny,nz){
  const q=1/Math.sqrt(nx*nx+ny*ny+nz*nz)
  if(!isFinite(q))return 0
  return ((nx*q*127+128|0)<<16)|((ny*q*127+128|0)<<8)|(nz*q*127+128|0)
 }
 // Subtract an orthographic cylindrical bore from the disc. Rays reaching the
 // back opening see the same static background as those outside the rim.
 // Rays hitting the inner wall remain attached to the moving perforated insert.
 function bore(buffer,body,part){
  const {scale,depth,id,normal}=buffer,{r,bore:radius,halfDepth:h}=body
  const width=W*scale,height=H*scale
  const cx=(144+body.x)*scale-.5,cy=(96-body.y)*scale-.5
  const reach=scale*(radius+h*Math.hypot(r[2],r[5]))+.01
  const minX=Math.max(0,Math.ceil(cx-reach)),maxX=Math.min(width-1,Math.floor(cx+reach))
  const minY=Math.max(0,Math.ceil(cy-reach)),maxY=Math.min(height-1,Math.floor(cy+reach))
  const a=r[6]*r[6]+r[7]*r[7],r2=radius*radius
  for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
   const p=y*width+x
   if(id[p]!==1)continue
   const X=(x-cx)/scale,Y=(cy-y)/scale,Z=depth[p]-body.z
   const u=r[0]*X+r[3]*Y+r[6]*Z,v=r[1]*X+r[4]*Y+r[7]*Z
   const inside=r2-u*u-v*v
   if(inside<=0)continue
   const dist=(r[2]*X+r[5]*Y+r[8]*Z+h)/r[8]
   if(a<1e-12||(u-dist*r[6])**2+(v-dist*r[7])**2<r2){
    id[p]=0;depth[p]=-1000
    continue
   }
   const b=u*r[6]+v*r[7]
   const drop=(b+Math.sqrt(b*b+a*inside))/a
   id[p]=part;depth[p]-=drop
   if(normal){
    const m=drop*r[6]-u,n=drop*r[7]-v
    normal[p]=face(r[0]*m+r[1]*n,r[3]*m+r[4]*n,r[6]*m+r[7]*n)
   }
  }
 }
 function drawFrame(meshes,buffer,pose){
  const {depth,id,scale,normal,lit}=buffer,w=W*scale,h=H*scale
  depth.fill(-1000);id.fill(0)
  for(let i=0;i<pose.length;i++){
   const body=pose[i],{name,r,x,y,z,size,mirror}=body
   if(body.bore){bore(buffer,body,i+1);continue}
   const {xyz,tri}=meshes.get(name)
   if(xyz.length>buffer.points.length)buffer.points=new Float32Array(xyz.length)
   const p=buffer.points
   for(let j=0;j<xyz.length;j+=3){
    const X=xyz[j]*size[0],Y=xyz[j+1]*size[1],Z=xyz[j+2]*size[2]
    p[j]=(144+x+r[0]*X+r[1]*Y+r[2]*Z)*scale-.5
    p[j+1]=(96-y-r[3]*X-r[4]*Y-r[5]*Z)*scale-.5
    p[j+2]=z+r[6]*X+r[7]*Y+r[8]*Z
   }
   for(let j=0;j<tri.length;j+=3){
    const A=tri[j]*3,B=tri[j+(mirror?2:1)]*3,C=tri[j+(mirror?1:2)]*3
    const ax=p[A],ay=p[A+1],az=p[A+2],bx=p[B],by=p[B+1],cx=p[C],cy=p[C+1]
    const u=bx-ax,v=by-ay,q=cx-ax,l=cy-ay,d=u*l-v*q
    if(d>=-1e-8)continue
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)))
    const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(h-1,Math.floor(Math.max(ay,by,cy)))
    if(x0>x1||y0>y1)continue
    const bz=p[B+2]-az,cz=p[C+2]-az,inv=1/d,du=l*inv,dv=-v*inv
    // Invert the raster Y axis when computing the normal in camera coordinates.
    const norm=lit?face((l*bz-v*cz)*scale,(q*bz-u*cz)*scale,-d):0
    for(let y=y0;y<=y1;y++){
     let o=y*w+x0
     let a=((x0-ax)*l-(y-ay)*q)*inv,b=((y-ay)*u-(x0-ax)*v)*inv
     for(let x=x0;x<=x1;x++,o++,a+=du,b+=dv){
      if(a<-.000003||b<-.000003||a+b>1.000003)continue
      const t=az+bz*a+cz*b
      if(t<=depth[o])continue
      depth[o]=t;id[o]=i+1
      if(lit)normal[o]=norm
     }
    }
   }
  }
  return buffer
 }

 return {draw:workshop.draw,target,drawFrame,between,hash,unpack}
})()
const METRICS={"129803233":[48,12],"620008968":[64,23],"1441740744":[53,11],"2452202563":[63,14],"2525610954":[34,9],"3107756128":[62,17],"3507952694":[34,10],"3913851553":[57,12]}
/* Native 60 Hz glyph tracks. The same rigid transforms drive the two
   instantaneous views. Texture assignment never inspects an intensity. */
const OCR48=(()=>{
'use strict'
const W=288,H=192,N=W*H,R=Math.round
const array=(n,f)=>Array.from({length:n},(_,j)=>f(j))
const invariant=(a,msg)=>{if(!a)throw Error(msg)}
function rng(initial){
 let state=initial|0
 return ()=>{state=state+0x6d2b79f5|0;let t=Math.imul(state^state>>>15,1|state);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}
}
function quarter(a,b,flat){
 // Advance one lattice step on the local major axis of the tangent.
 const r=Math.hypot(a,b), q=[]
 for(let y=0;y<=Math.floor(b*b/r);y++)q.push([flat+a*Math.sqrt(1-y*y/(b*b)),y])
 for(let x=Math.floor(a*a/r);x>=0;x--){
  const p=[flat+x,b*Math.sqrt(1-x*x/(a*a))],last=q.at(-1)
  if(R(p[0])!==R(last[0])||R(p[1])!==R(last[1]))q.push(p)
 }
 for(let j=1;j<=flat;j++)q.push([flat-j,b])
 return q
}
function loop(a,b,flat=0){
 let q=quarter(a,b,flat), half=q.concat(q.slice(0,-1).reverse().map(([x,y])=>[-x,y]))
 let path=half.concat(half.slice(1,-1).reverse().map(([x,y])=>[x,-y]))
 for(let j=0;j<path.length;j++){
  let [x,y]=path[j],[u,v]=path[(j+1)%path.length]
  invariant(Math.max(Math.abs(R(u)-R(x)),Math.abs(R(v)-R(y)))===1,'invalid contour step')
 }
 return path
}
function track(m,path,n,phase,dir,cx,cy){
 let seq=array(n,i=>path[(phase+dir*i+n*2)%path.length])
 m.x=seq.map(p=>cx+p[0]);m.y=seq.map(p=>cy+p[1])
}
function layout(recipe){
 const {key,words}=recipe,s=planarV2.configure(key,words[0]%4,words[2]),layers=s.layers
 for(let m of layers){
  m.letterW=0;m.gap=0
  // Infer width from the same generator's unmodified glyph stencil.
  // Character metrics for the original layout are installed by the build.
  const [width,gap]=METRICS[words[0]]
  m.letterW=width;m.gap=gap
  invariant(m.word.length*(width+gap)-gap===m.w,'changed glyph width')
 }
 let n=0
 if(key==='D02'){
  const m=layers[0],cx=R((W-m.w)/2),cy=R((H-m.h)/2),p=loop(48,31)
  n=p.length
  const dir=Math.sign((m.x[0]-cx)*(m.y[2]-m.y[0])-(m.y[0]-cy)*(m.x[2]-m.x[0]))
  let best=Infinity,phase=0
  p.forEach(([x,y],i)=>{let z=(x+cx-m.x[0])**2+(y+cy-m.y[0])**2;if(z<best){best=z;phase=i}})
  track(m,p,n,phase,dir,cx,cy)
 }else if(key==='V01'){
  const m=layers[0],sign=Math.sign(m.x.at(-1)-m.x[0])
  // The first/last edge characters have visible strokes even on the endpoints.
  const margin=R(.38*m.letterW),lo=m.lo-m.w+margin,hi=m.hi-margin
  n=hi-lo+1
  m.y=Array(n).fill(m.y[0]);m.x=array(n,j=>sign===1?lo+j:hi-j)
 }else if(key==='V02'){
  const wide=loop(12,12,16),small=loop(8,8,11)
  let len1=wide.length,len2=small.length
  n=len1
  while(n%len2!==0){n+=len1;invariant(n<480,'unbounded period')}
  for(let i=0;i<2;i++){
   const m=layers[i],p=(i===Number(recipe.texture==='fine'))?wide:small
   const sign=Math.sign(m.x[2]-m.x[0])
   track(m,p,n,(p.length/4+(i?5:-7)), -sign, R((W-m.w)/2),m.y[0])
  }
 }else if(key==='V03'){
  // One conveyor pass per code. The opening is wide enough for a stable
  // full reading; a single clean exposure separates the two passes.
  const m=layers[0],step=2,opening=202
  const len=(opening+m.w)/step-12
  invariant(Number.isInteger(len),'inconsistent period')
  n=2*len+1
  layers.forEach((r,k)=>{
   const sign=Math.sign(r.x.at(-1)-r.x[0]);r.lo=(W-opening)/2;r.hi=r.lo+opening
   const out=(sign===1)!==!!k?r.hi:r.lo-r.w
   r.x=array(n,j=>out+sign*step*(k?Math.max(0,j-len):Math.min(0,j-len)))
   r.y=Array(n).fill(r.y[0])
  })
 }else throw Error('Unrecognised text geometry')
 return {code:key,layers,n}
}
function planar(recipe){
 let s=layout(recipe),{layers,n}=s
 const field=Uint8Array.from({length:N+layers.reduce((a,m)=>a+m.w*m.h,0)},(()=>{let u=rng(recipe.words[1]);return ()=>+(u()>=.5)})())
 const sites=new Uint32Array(N),mask=new Uint8Array(N),bits=new Uint8Array(N)
 return {s,n,frame(j){
  mask.fill(0)
  for(let p=0;p<N;p++)sites[p]=p
  let base=N
  for(let k=0;k<layers.length;k++){
   let m=layers[k],x=R(m.x[j]),y=R(m.y[j]),first=Math.max(x,m.lo),last=Math.min(x+m.w,m.hi)
   invariant(y>=0&&y+m.h<=H,'outside stage')
   for(let b=0;b<m.h;b++)for(let a=first;a<last;a++){
    let z=(b+y)*W+a,u=b*m.w+a-x
    if(!m.ink[u])continue
    invariant(mask[z]===0,'multiple visible planes')
    mask[z]=k+1;sites[z]=base+u
   }
   base+=m.w*m.h
  }
  for(let p=0;p<N;p++)bits[p]=field[sites[p]]
  return {mask,sites,bits}
 }}
}
/* Orthographic 3D transport. Transform each visible cell both ways, accumulating
   subpixel residuals. Unoccluded background sites are immutable. */
function orthoTransfer(){
 const make=(Type,count=N)=>new Type(count)
 let old=make(Uint32Array),next=make(Uint32Array)
 let ex=make(Float32Array),ey=make(Float32Array),nx=make(Float32Array),ny=make(Float32Array)
 const forward=make(Float32Array,N*3),reverse=make(Float32Array,N*3)
 const out=make(Int32Array),src=make(Int32Array),score=make(Float32Array)
 const candidates=make(Int32Array,4*N),cost=make(Float32Array,4*N),degree=make(Uint8Array)
 const touched=make(Int32Array),prev=make(Int32Array),increment=make(Float32Array),charge=make(Float32Array)
 const queue=make(Int32Array,64)
 let test=0
 function rotateSurface(a,b,from,dst){
  const m=b.map((v,i)=>O3.between(v.r,a[i].r))
  for(let p=0;p<N;p++){
   const k=from.id[p]-1;if(k<0)continue
   const z=from.depth[p]-a[k].z,x=p%W-143.5-a[k].x,y=95.5-(p/W|0)-a[k].y,r=m[k]
   dst[p*3]=143.5+b[k].x+r[0]*x+r[1]*y+r[2]*z
   dst[p*3+1]=95.5-b[k].y-r[3]*x-r[4]*y-r[5]*z
   dst[p*3+2]=b[k].z+r[6]*x+r[7]*y+r[8]*z
  }
 }
 return (j,a,b,pose0,pose,reseed=false)=>{
  for(let p=0;p<N;p++)next[p]=b.id[p]?(j+1)*N+p:p
  nx.fill(0);ny.fill(0)
  if(j>0){
   rotateSurface(pose0,pose,a,forward)
   rotateSurface(pose,pose0,b,reverse)
   src.fill(-1);out.fill(-1);degree.fill(0);score.fill(100)
   for(let p=0;p<N;p++){
    if(!a.id[p])continue
    const fx=forward[3*p],fy=forward[3*p+1],fz=forward[3*p+2]
    const xx=fx+ex[p],yy=fy+ey[p],l=Math.floor(xx),t=Math.floor(yy),px=p%W,py=p/W|0
    const still=(fx-px)**2+(fy-py)**2<.25
    for(let y=t;y<=t+1;y++)for(let x=l;x<=l+1;x++){
     if(x<0||x>=W||y<0||y>=H)continue
     const q=y*W+x
     if(a.id[p]!==b.id[q])continue
     const dz=Math.max(Math.abs(fz-b.depth[q]),Math.abs(reverse[3*q+2]-a.depth[p]))
     const d1=(fx-x)**2+(fy-y)**2,d2=(reverse[3*q]-px)**2+(reverse[3*q+1]-py)**2,d3=(xx-x)**2+(yy-y)**2
     if(dz>2.45||d1>1.78||d2>1.78||d3>1.28)continue
     const penalty=d3+.12*(d1+d2)+.045*dz+(still&&p!==q?.16:0)
     let e=p*4+(degree[p]++)
     while(e>p*4&&cost[e-1]>penalty){candidates[e]=candidates[e-1];cost[e]=cost[e-1];e--}
     candidates[e]=q;cost[e]=penalty
    }
    if(degree[p]){
     const k=4*p,q=candidates[k]
     if(cost[k]>=score[q])continue
     if(src[q]!==-1)out[src[q]]=-1
     src[q]=p;out[p]=q;score[q]=cost[k]
    }
   }
   for(let base=0;base<N;base++)if(degree[base]&&out[base]<0){
    queue[0]=base;let head=0,tail=1;test++
    touched[base]=test;prev[base]=-1;charge[base]=0
    let dst=-1,last=-1,min=2.9,price=0
    while(head<tail&&head<35){
     let p=queue[head++]
     for(let i=4*p;i<4*p+degree[p];i++){
      let q=candidates[i],s=src[q];if(s===p)continue
      let sum=charge[p]+cost[i]
      if(s===-1){
       if(sum<min){last=p;dst=q;min=sum;price=cost[i]}
      }else if(tail<64&&touched[s]!==test&&sum-score[q]<2.3){
       touched[s]=test;prev[s]=p;increment[s]=cost[i];queue[tail++]=s;charge[s]=sum-score[q]+.07
      }
     }
    }
    if(dst<0)continue
    for(let p=last;p!==-1;p=prev[p]){
     let oldTarget=out[p];src[dst]=p;out[p]=dst;score[dst]=price;price=increment[p];dst=oldTarget
    }
    invariant(dst===-1,'non-bijective augment')
   }
   for(let q=0;q<N;q++){
    const p=src[q];if(p<0)continue
    invariant(out[p]===q&&a.id[p]===b.id[q]&&b.id[q]!==0,'site ownership')
    next[q]=old[p]
    nx[q]=Math.min(.68,Math.max(-.68,forward[3*p]+ex[p]-q%W))
    ny[q]=Math.min(.68,Math.max(-.68,forward[3*p+1]+ey[p]-(q/W|0)))
   }
  }
  if(reseed)for(let p=0;p<N;p++)next[p]=b.id[p]?N+p:p
  ;[old,next]=[next,old];[ex,nx]=[nx,ex];[ey,ny]=[ny,ey]
  return old
 }
}
/* Close the transport over a full turn. A chain can wind across shutter
   zero more than once. Partition at most once per lap, never assigning
   two sites in one frame the same texture ID. */
function periodic(n,meshes,poses){
 let a=O3.target(1,false),b=O3.target(1,false),carry=orthoTransfer()
 const nodes=[],byId=new Map(),maps=[]
 function node(z,j){
  let k=byId.get(z)
  if(k===undefined){
   k=nodes.length
   byId.set(z,k)
   nodes.push({first:j,last:j,pred:-1,next:-1,base:-1,cutoff:n,after:-1})
  }else nodes[k].last=j
  return k
 }
 // Prime the subpixel integrator from the preceding motion, retaining
 // offsets alone. No warm-up site can become a visible texture token.
 const warm=23
 for(let j=-warm;j<=n;j++){
  const pose=poses[(n+j)%n]
  O3.drawFrame(meshes,b,pose)
  const ids=carry(j+warm,a,b,poses[(n+j-1)%n],pose,j===0)
  if(j<0){[a,b]=[b,a];continue}
  if(j===n){
   for(let p=0;p<N;p++)if(b.id[p]&&ids[p]<(n+1+warm)*N){
    const i=byId.get(ids[p]),k=byId.get(N+p)
    invariant(nodes[i].last===n-1&&nodes[k].first===0&&nodes[i].next<0&&nodes[k].pred<0,'bad closure')
    nodes[i].next=k;nodes[k].pred=i
   }
   break
  }
  const index=[],token=[],label=[]
  for(let p=0;p<N;p++)if(b.id[p]){
   index.push(p);label.push(b.id[p]);token.push(node(ids[p],j))
  }
  maps.push({p:Uint16Array.from(index),c:Uint32Array.from(token),m:Uint8Array.from(label)})
  ;[a,b]=[b,a]
 }
 let assign=N
 function chain(start,cycle){
  let q=start,order=[],length=0
  do{
   const u=nodes[q];order.push(q);length+=u.last+1-u.first;q=u.next
  }while(q>=0&&q!==start)
  invariant(!cycle||length%n===0,'bad winding')
  // Scatter unavoidable cuts of multi-turn paths in time. The split phase
  // uses graph topology alone. No luminance, stroke or answer enters it.
  const slack=(n-length%n)%n
  const phase=O3.hash(start+0x5d272b31)
  const offset=length<=n?0:cycle?(1+phase%(n-1)):phase%(slack+1)
  const pieces=Math.ceil(length/n)
  function token(t){
   const index=Math.floor((t+offset)/n)
   return assign+(cycle?index%pieces:index)
  }
  let at=0
  for(const id of order){
   let u=nodes[id],len=u.last-u.first+1
   u.base=token(at);u.after=token(at+len-1)
   u.cutoff=u.first+n-((at+offset)%n)
   at+=len
  }
  assign+=pieces
 }
 for(let k=0;k<nodes.length;k++)if(nodes[k].pred<0)chain(k,false)
 for(let k=0;k<nodes.length;k++)if(nodes[k].base<0)chain(k,true)
 const sites=new Uint32Array(N),mask=new Uint8Array(N)
 return j=>{
  for(let p=0;p<N;p++)sites[p]=p
  mask.fill(0)
  const r=maps[j]
  for(let i=0;i<r.p.length;i++){
   const u=nodes[r.c[i]],p=r.p[i]
   mask[p]=r.m[i];sites[p]=j>=u.cutoff?u.after:u.base
  }
  return {mask,sites}
 }
}

async function solids(recipe){
 const {words}=recipe,n=240,group=O3.draw('P03',words[0],false)
 const round=x=>Math.round(x*1e9)/1e9
 const poses=array(n,j=>group.frame(j/n).map(a=>({...a,x:round(a.x),y:round(a.y),z:round(a.z),r:a.r.map(round)})))
 const meshes=await O3.unpack(),bits=new Uint8Array(N)
 const circular=periodic(n,meshes,poses)
 return {n,s:{code:'P03',n,poses},frame(j){
  const {sites,mask}=circular(j)
  for(let p=0;p<N;p++)bits[p]=O3.hash(sites[p]+words[1])&1
  return {mask,sites,bits}
 }}
}

async function render(recipe,debug){
 const {key,texture,words}=recipe
 const t=key==='P03'?await solids(recipe):planar(recipe),{n}=t
 const brush=IGBPattern.create(2),bytes=new Uint8Array(N*4*n)
 const seed=words[1]^0x16ea4a5b
 for(let j=0;j<n;j++){
  const {mask,sites,bits}=t.frame(j)
  const marks=IGBPattern.needMarks(texture)?IGBPattern.fromSites(sites,seed):null
  let rgba=brush.render(texture,false,bits,marks)
  for(let k=0,p=N*4*j;k<rgba.length;k+=4)bytes[p++]=rgba[k]
  if(debug)debug(j,n,mask,sites,bits,t.s)
 }
 return bytes
}
return {layout,render}
})()

self.onmessage=async e=>{
 try{
  const pixels=await OCR48.render(e.data)
  self.postMessage({pixels},[pixels.buffer])
 }catch(err){self.postMessage({failed:String(err)})}
}
})()
