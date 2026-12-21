/* Geometry used by the local reviewer. These operations never load a key.
   A score is computed only when the viewer explicitly supplies a reference. */
(function(root){
'use strict'
const norm=p=>Math.hypot(...p), sub=(p,q)=>p.map((x,i)=>x-q[i])
const between=(x,a,b)=>Math.max(a,Math.min(b,x))
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0)
const tr=m=>m[0].map((_,j)=>m.map(row=>row[j]))
const mul=(m,n)=>m.map(row=>tr(n).map(col=>dot(row,col)))
const deg=Math.PI/180
const inclusive=(value,limit)=>value<=limit+1e-12*Math.max(1,Math.abs(limit))
function exactToken(kind,v){
  if((kind==='front'||kind==='digits')&&Number.isInteger(v))v=String(v)
  if(typeof v!=='string'||v.length>128)return null
  const a=v.normalize('NFKC').trim()
  if(kind==='digits')return /^[0-9]{2}$/.test(a)?a:null
  if(kind==='front')return /^[0-9]$/.test(a)?a:null
  return (kind==='heading'?['left','right']:['together','opposite']).includes(a.toLowerCase())?a.toLowerCase():null
}
const I=[[1,0,0],[0,1,0],[0,0,1]]
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
const point=(p,x)=>p.R.map((r,i)=>dot(r,x)+p.translation[i])
function angles([x,y,z]){
  const a=Math.cos(x*deg),b=Math.sin(x*deg),c=Math.cos(y*deg)
  const d=Math.sin(y*deg),e=Math.cos(z*deg),f=Math.sin(z*deg)
  return [[c*e,b*d*e-a*f,a*d*e+b*f],[c*f,b*d*f+a*e,a*d*f-b*e],[-d,c*b,a*c]]
}
function unwrap(m){
  const y=Math.atan2(-m[2][0],Math.hypot(m[0][0],m[1][0]))
  const singular=Math.abs(Math.cos(y))<1e-10
  return [(singular?Math.atan2(-m[1][2],m[1][1]):Math.atan2(m[2][1],m[2][2]))/deg,
    y/deg,(singular?0:Math.atan2(m[1][0],m[0][0]))/deg]
}
function proper(r){
  if(!r||r.length!==3||r.some(row=>!row||row.length!==3||!row.every(Number.isFinite)))return null
  if(dot(r[0],cross(r[1],r[2]))<=.995)return null
  let gram=mul(r,tr(r))
  if(gram.some((row,i)=>row.some((x,j)=>Math.abs(x-I[i][j])>=.005)))return null
  // Polar factor for the same well-conditioned neighbourhood as the scorer.
  for(let k=0;k<4;k++){
    r=mul(gram.map((a,i)=>a.map((v,j)=>(3*I[i][j]-v)*.5)),r)
    gram=mul(r,tr(r))
  }
  return r
}
function angular(r,s){
  const m=mul(tr(r),s)
  const skew=[m[2][1]-m[1][2],m[0][2]-m[2][0],m[1][0]-m[0][1]]
  return Math.atan2(norm(skew),m[0][0]+m[1][1]+m[2][2]-1)/deg
}
function read(x){
  if(!['number','string'].includes(typeof x)||String(x).trim()===''||!Number.isFinite(+x)||Math.abs(+x)>=1e8)return null
  return +x
}
function pose(kind,t,rotation,style='angles'){
  const a=t.map(read),b=rotation.map(read)
  if(a.length!==3||b.length!==(style==='angles'?3:9)||[...a,...b].includes(null))return {issue:'incomplete'}
  const R=style==='angles'?angles(b):proper([b.slice(0,3),b.slice(3,6),b.slice(6,9)])
  if(!R)return {issue:'invalid-rotation'}
  const span=kind==='camera'?norm(a):1
  if(!(span>0))return {issue:'zero'}
  return {answer:{translation:a.map(v=>v/span),R}}
}
function plane(kind,values){
  const a=values.map(read)
  if(a.length!==(kind==='translation2'?2:3)||a.includes(null))return {issue:'incomplete'}
  return {answer:a}
}
function visibleF1(reference,user){
  const a=reference.filter(Boolean).length,b=user.filter(Boolean).length
  if(!a&&!b)return 1
  return 2*reference.filter((v,i)=>v&&user[i]).length/(a+b)
}
function distance(a,b){
  const row=Array.from({length:a.length+1},(_,i)=>i)
  for(let j=0;j<b.length;j++){
    let prev=row[0]
    row[0]=j+1
    for(let i=1;i<row.length;i++){
      const old=row[i]
      row[i]=Math.min(prev+(a[i-1]!==b[j]?1:0),row[i-1]+1,old+1)
      prev=old
    }
  }
  return row[a.length]
}
function surfaceScores(a,b,q){
  const depth=q.context.xyz0[2],limit=.02*depth
  const errors=a.map((p,i)=>norm(sub(p,b[i])))
  const hits=errors.filter(d=>inclusive(d,limit)).length
  const ADE=errors.reduce((sum,d)=>sum+d,0)/errors.length,FDE=errors.at(-1)
  return {errors,hits,limit,metrics:{PCK_2pct:hits/errors.length,ADE,FDE,
    ADE_over_initial_depth:ADE/depth,FDE_over_initial_depth:FDE/depth}}
}
function scores(fmt,a,b,q={}){
  if(fmt==='path3d')return surfaceScores(a,b,q).metrics
  const out={}
  if(fmt==='frame'){
    const frames=Math.abs(a-b)
    out.within_125ms=+(frames*8<=q.fps)
    out.within_3_frames=+(frames<=3)
    out.absolute_error_frames=frames
    out.absolute_error_seconds=frames/q.fps
  }else if(fmt==='boxes'){
    const good=b.map(z=>z[2]!==0)
    const visible=a.map(z=>z[2]!==0)
    const area=([x,y,X,Y])=>(X-x)*(Y-y)
    const missing=Math.hypot(q.w,q.h)
    let iou=0,err=0,n=0
    const at=Array(b.length).fill(0)
    for(let j=0;j<b.length;j++){
      if(!good[j])continue
      n++
      if(!visible[j]){err+=missing;continue}
      const [x,y,X,Y]=a[j],[u,v,U,V]=b[j]
      const overlap=Math.max(0,Math.min(X,U)-Math.max(x,u))*Math.max(0,Math.min(Y,V)-Math.max(y,v))
      at[j]=overlap/(area(a[j])+area(b[j])-overlap)
      iou+=at[j]
      err+=Math.hypot((x+X-u-U)/2,(y+Y-v-V)/2)
    }
    out.mIoU=n?iou/n:null
    out.centre_ADE_px=n?err/n:null
    out.visibility_F1=visibleF1(good,visible)
    out.occlusion_F1=visibleF1(good.map(v=>!v),visible.map(v=>!v))
    const both=n>0&&n<b.length
    out.visibility_macro_F1=both?(out.visibility_F1+out.occlusion_F1)/2:null
    out.visible_recall=n?good.filter((v,i)=>v&&visible[i]).length/n:null
    out.occlusion_recall=n<b.length?good.filter((v,i)=>!v&&!visible[i]).length/(b.length-n):null
    out.balanced_visibility_accuracy=both?(out.visible_recall+out.occlusion_recall)/2:null
    let events=0,success=0,reentry=0
    for(let i=1;i<b.length;i++){
      if(!good[i]||good[i-1])continue
      let first=i-1
      while(first>0&&!good[first-1])first--
      events++
      reentry+=at[i]
      success+=+(!visible.slice(first,i).some(Boolean)&&at[i]>=.5)
    }
    out.reacquisition_mIoU=events?reentry/events:null
    out.recovery_at_50=events?success/events:null
  }else if(fmt==='translation2'||fmt==='se2'){
    const dist=norm(sub(a,b).slice(0,2))
    out.translation_error_cells=dist
    if(fmt==='se2'){
      const rot=Math.abs(((a[2]-b[2])%360+540)%360-180)
      out.rotation_error_deg=rot
      out.within_quarter_cell_5deg=+(inclusive(dist,.25)&&inclusive(rot,5))
    }else out.within_quarter_cell=+inclusive(dist,.25)
  }else if(fmt==='camera'||fmt==='pose'){
    const angle=angular(proper(a.R),proper(b.R)),dist=norm(sub(a.translation,b.translation))
    out.rotation_error_deg=angle
    out.translation_error_units=dist
    out.pose_5deg_0p10=+(inclusive(angle,5)&&inclusive(dist,.1))
    if(fmt==='camera'){
      out.baseline_error_deg=Math.atan2(norm(cross(a.translation,b.translation)),dot(a.translation,b.translation))/deg
    }
  }else if(fmt==='point96'||fmt==='point_track'){
    if(a.length!==b.length||(q.n!=null&&a.length!==q.n))throw Error('Expected one row per original frame')
    const e=[]
    b.forEach(([x,y,visible],i)=>{
      if(visible)e.push(Math.sqrt((288*(x-a[i][0]))**2+(192*(y-a[i][1]))**2))
    })
    if(!e.length)throw Error('Expected at least one reference-visible centre')
    out.visible_ADE_px=e.reduce((s,v)=>s+v,0)/e.length
    out.visible_point_6px=e.filter(v=>inclusive(v,6)).length/e.length
    out.visibility_F1=visibleF1(b.map(v=>v[2]),a.map(v=>v[2]))
  }else{
    out.exact=+((['heading','phase','digits','front'].includes(fmt)?exactToken(fmt,a):a)===b)
    if(fmt==='count')out.absolute_error=Math.abs(a-b)
    if(['text3','text4','code'].includes(fmt))out.CER=distance(a,b)/b.length
  }
  return out
}
function path(mark,from='',until='',n=96){
  const slots=Object.keys(mark).map(Number).sort((a,b)=>a-b)
  const invalid=slots.some(i=>!Number.isInteger(i)||i<0||i>=n||!Array.isArray(mark[i])||
     mark[i].length!==2||mark[i].some(v=>!Number.isFinite(v)||v<0||v>1))
  if(invalid)return {issue:'coordinate',slots:[],curve:[],next:0}
  let hidden=null
  const start=read(from),end=read(until)
  const used=String(from).length>0||String(until).length>0
  if(used&&Number.isInteger(start)&&Number.isInteger(end)&&0<=start&&start<=end&&end<n)hidden=[start,end]
  const flag=t=>+(hidden===null||t<start||t>end)
  const curve=Array(n).fill(null)
  let next=null,max=1
  for(let k=0;k<slots.length;k++){
    const i=slots[k]
    curve[i]=[...mark[i],flag(i)]
    if(k===0)continue
    const prev=slots[k-1],gap=i-prev
    if(gap>max){max=gap;next=Math.floor((i+prev)/2)}
    for(let j=prev+1;j<i;j++){
       const t=(j-prev)/gap
       curve[j]=[...mark[prev].map((x,d)=>x+(mark[i][d]-x)*t),flag(j)]
    }
  }
  if(!curve[0])next=0
  else if(!curve[n-1])next=n-1
  const issue=used&&!hidden?'interval':!curve[0]||!curve[n-1]?'endpoints':''
  return {curve,slots,hidden,next,issue,answer:issue?null:curve}
}
function literal(kind,value,context){
  if(['heading','phase','digits','front'].includes(kind))return exactToken(kind,value)
  if(kind==='code'){
    const pattern=context?.digitsOnly?/^[0-9]{1,32}$/:/^[0-9a-zA-Z-]{1,32}$/
    return typeof value==='string'&&pattern.test(value)?value:null
  }
  const x=String(value??'').trim()
  if(!x)return null
  if(kind==='frame'||kind==='count'){
     const num=read(x)
     if(!Number.isInteger(num))return null
     const [lo,hi]=kind==='frame'?context.window:[0,1000001]
     return lo<=num&&num<hi?num:null
  }
  const regex={text3:/^[a-zA-Z0-9]{3}$/,text4:/^[A-Z0-9]{4}$/}
  return regex[kind]&&!regex[kind].test(x)?null:x
}
const api={I,deg,inclusive,norm,sub,dot,tr,mul,cross,between,point,angles,unwrap,proper,angular,
  read,pose,plane,scores,surfaceScores,path,literal}
if(typeof module!=='undefined'&&module.exports)module.exports=api
else root.NBEstimates=api
})(globalThis)
