/* Projection of a proposed transform, independent of the answer and of the film.
   The frame at the origin is grey. The proposed result is blue. */
window.NBPoseView=(()=>{
'use strict'
const {I,deg,norm,dot,point}=NBEstimates
const compact=n=>Number(n.toFixed(2))
const xy=p=>p.slice(0,2).map(compact).join(',')
const path=(p,color,width=1.4,attr='')=>`<path d="M${p.map(xy).join('L')}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${attr}/>`
const dotAt=(p,r,c)=>`<circle cx="${compact(p[0])}" cy="${compact(p[1])}" r="${r}" fill="${c}" stroke="#fff" stroke-width="1.2"/>`
const tag=(p,text,c='#566478',d=12)=>`<text x="${compact(p[0])}" y="${compact(p[1]+4)}" text-anchor="middle" fill="${c}" font-weight="600" font-size="${d}" paint-order="stroke" stroke="#f7f9fc" stroke-width="3" stroke-linejoin="round">${text}</text>`
const arrow=(p,q,c,k=1.8)=>{
 const w=q[0]-p[0],h=q[1]-p[1],l=Math.hypot(w,h)
 if(l<2)return ''
 const a=w/l,b=h/l,r=Math.min(l*.28,5.2)
 return path([p,q],c,k)+path([[q[0]-r*a-b*r*.5,q[1]-r*b+a*r*.5],q,
   [q[0]-r*a+b*r*.5,q[1]-r*b-a*r*.5]],c,k)
}
const gray='#838fa1',blue='#2159cc',amber='#b45814',dark='#253754',grid='#dae1eb'
const dashed='stroke-dasharray="3 3"'
const view=s=>`<svg viewBox="0 0 352 164" focusable="false" aria-hidden="true">${s}</svg>`
function flat(a,b,fmt){
 const largest=Math.max(0,...[a,b].filter(Boolean).flatMap(v=>v.slice(0,2).map(Math.abs)))
 const unit=Math.min(14,56/Math.max(4,...[a,b].filter(Boolean).map(v=>Math.abs(v[1]))),144/Math.max(1,largest))
 const stride=unit>=9?1:Math.ceil(12/unit)
 const u=unit*stride
 let s=''
 for(let i=1;i<=Math.floor(176/u);i++)for(const x of [176+i*u,176-i*u])s+=path([[x,1],[x,163]],grid,.8)
 for(let i=1;i<=Math.floor(82/u);i++)for(const y of [82+i*u,82-i*u])s+=path([[0,y],[352,y]],grid,.8)
 const o=[176,82]
 s+=arrow([0,82],[341,82],gray,1.3)+arrow([176,164],[176,8],gray,1.3)
 s+=tag([339,66],'x')+tag([191,12],'y')
 s+=tag([176-u,96],-stride)+tag([176+u,96],stride)
 const endpoint=([x,y])=>[176+unit*x,82-unit*y]
 const draw=(v,c,ref)=>{
   const p=endpoint(v),k=(v[2]||0)*deg
   let svg=path([o,[p[0],82],p],c,1.35,dashed)
   if(fmt==='se2'){
     const map=(x,y)=>[p[0]+x*Math.cos(k)-y*Math.sin(k),p[1]-x*Math.sin(k)-y*Math.cos(k)]
     svg+=path([map(0,12),p,map(16,0)],c,ref?3:4)
     svg+=arrow(map(14,0),map(23,0),c)
   }else svg+=arrow(o,p,c)
   return svg+dotAt(p,4,c)
 }
 s+=dotAt(o,3,dark)
 if(a)s+=draw(a,blue,false)
 if(b)s+=draw(b,amber,true)
 return {html:view(s),unit}
}
// Same five rectangular solids and neutral origin as the Phase 1 step geometry.
const parts=[
 [[-.22,0,0],[1.158,1.04,1.2]],
 [[.578,0,-.223],[.448,1.04,.754]],
 [[.576,0,.201],[.416,1.001,.097]],
 [[-.203,-.587,-.067],[.826,.159,.164]],
 [[-.549,.183,.7],[.297,.297,.225]]]
const base={translation:[0,0,0],R:I}
const basis=[[1,0,0],[0,1,0],[0,0,1]]
const zero=[0,0,0],axis=(i,f)=>basis[i].map(v=>v*f)
const corners=[[0,2,3,1],[4,5,7,6],[0,1,5,4],[2,6,7,3],[0,4,6,2],[1,3,7,5]]
function space(q,a,b,yaw=34,elev=27){
 const cam=q.fmt==='camera',block=q.skill==='pose3d'&&!q.noLegacy
 const c=Math.cos(yaw*deg),s=Math.sin(yaw*deg),u=Math.cos(elev*deg),v=Math.sin(elev*deg)
 const look=coord=>{
   // Camera coordinates are right/down/forward. The step frame is Z up.
   const [x,y,z]=cam?[coord[0],coord[2],-coord[1]]:coord
   return [c*x+s*y,(s*x-c*y)*v-z*u,(s*x-c*y)*u+z*v]
 }
 const points=[...basis,zero,...basis.map(p=>p.map(v=>-v*.35))]
 const arm=cam?.34:.62
 for(const p of [a,b].filter(Boolean)){
   points.push(p.translation,...basis.map(x=>point(p,x.map(y=>y*arm))))
   if(block)for(let i=0;i<8;i++)points.push(point(p,[0,1,2].map(k=>((i>>k)&1?1:-1)*.68)))
   if(cam)for(const x of [-.28,.28])for(const y of [-.17,.17])points.push(point(p,[x,y,.39]))
 }
 const scene=points.map(look)
 const range=k=>[Math.min(...scene.map(x=>x[k])),Math.max(...scene.map(x=>x[k]))]
 const [[x0,x1],[y0,y1]]=[range(0),range(1)]
 const scale=Math.min(128/(y1-y0),306/(x1-x0),cam?78:56)
 const project=p=>{
   const [x,y,z]=look(p)
   return [176+scale*(x-(x0+x1)*.5),82+scale*(y-(y0+y1)*.5),z]
 }
 const screen=(a,b)=>project(cam?[a,0,b]:[a,b,0])
 let art=''
 const step=scale<12?Math.max(1,Math.ceil(20/scale)):.5
 const extent=step*12
 for(let i=-12;i<=12;i++){
    const j=i*step
    art+=path([screen(-extent,j),screen(extent,j)],grid,i?.8:1.3)
       +path([screen(j,-extent),screen(j,extent)],grid,i?.8:1.3)
 }
 const frame=(pose,len,labels,col)=>{
   const p=project(pose.translation)
   let d=''
   for(let j=0;j<3;j++){
     const k=project(point(pose,axis(j,len))),color=col||['#d8413a','#098660','#2159cc'][j]
     d+=arrow(p,k,color,1.85)
     if(labels){
       let x=k[0]-p[0],y=k[1]-p[1],r=Math.hypot(x,y)
       if(r>4)d+=tag([k[0]+x*10/r,k[1]+y*10/r],'xyz'[j],color)
     }
   }
   return d+dotAt(p,3.5,col||dark)
 }
 function frustum(p,color,fill){
   const q=project(p.translation),corners=[[-1,1],[-1,-1],[1,-1],[1,1]]
     .map(([x,y])=>project(point(p,[x*.26,y*.16,.39])))
   let wire=`<polygon points="${corners.map(xy).join(' ')}" fill="${color}" fill-opacity="${fill}" stroke="${color}" stroke-width="1.8"/>`
   wire+=corners.map(k=>path([q,k],color,1.4)).join('')
   wire+=path([corners[1],project(point(p,[0,-.27,.39])),corners[2]],color)
   return wire
 }
 function stepModel(p,color,outline){
   const faces=[]
   for(const [org,size]of parts){
     const q=Array.from({length:8},(_,i)=>project(point(p,org.map((x,j)=>(x+(((i>>j)&1)-.5)*size[j])/1.219))))
     for(let k=0;k<6;k++){
       const face=corners[k].map(i=>q[i])
       const z=face.reduce((v,p)=>v+p[2],0)
       const [a,b,c]=face,normal=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
       if(normal>=0)continue
       faces.push({z,face,k})
     }
   }
   return faces.sort((a,b)=>a.z-b.z).map(({face,k})=>{
     const alpha=[.15,.22,.43,.26,.33,.12][k]
     return `<polygon points="${face.map(xy).join(' ')}" stroke="${color}" stroke-width="1.25" fill="${outline?'none':color}" fill-opacity="${alpha}"/>`
   }).join('')
 }
 const origin=project(zero)
 if(cam)art+=frustum(base,gray,.1)
 if(block&&!a&&!b)art+=stepModel(base,gray,false)
 art+=frame(base,cam?.54:.9,true,null)
 const sketch=(p,color,reference)=>{
   const end=project(p.translation)
   let body=path([origin,end],color,1.8,dashed)
   if(cam)body+=frustum(p,color,.15)
   if(block)body+=stepModel(p,color,reference)
   return body+frame(p,arm,false,color)
 }
 if(a)art+=sketch(a,blue,false)
 if(b)art+=sketch(b,amber,true)
 return view(art)
}
return {flat,space,parts}
})()
