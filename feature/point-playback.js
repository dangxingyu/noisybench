/* Point-light playback. Each scored movie uses its own native 60 Hz poses.
   Historical video links play directly in their existing media element. */
(() => {
'use strict'
function unpack(block) {
  if (block.xy) return block.xy
  const raw=atob(block.data), stride=2*block.count
  const xy=new Float64Array(stride*block.rows)
  let at=0
  function delta() {
    let n=0, power=1, digit
    do {
      digit=raw.charCodeAt(at++)
      if (!Number.isFinite(digit)) throw Error('Incomplete point data')
      n+=(digit&127)*power
      power*=128
    } while (digit&128)
    return n%2 ? -(n+1)/2 : n/2
  }
  for(let p=0;p<stride;p++){
    let value=0, velocity=0
    for(let i=p;i<xy.length;i+=stride){
      velocity+=delta()
      value+=velocity
      let u=value*block.scale
      // Round dyadic subpixel positions to the same seven places as the source.
      if(block.scale!==1)u=u%1===.5?Math.round(u/2)*2:Math.round(u)
      xy[i]=u/1e7
    }
  }
  if(at!==raw.length)throw Error('Invalid point data')
  return block.xy=xy
}
function create(items,blocks,rows){
  const index=new Map(items.map((q,i)=>[q.id,i]))
  const byKey=new Map(items.flatMap(q=>[[q.label,q.id],[q.coreId||q.id,q.id]]))
  function dots(id,f) {
    const i=index.get(id), q=items[i], block=blocks[Math.floor(i/4)]
    if(!q||!Number.isInteger(f)||f<0||f>=q.n)throw RangeError('Invalid point frame')
    const a=unpack(block), pts=[]
    let k=2*block.count*rows[i][f]
    for(let j=0;j<block.count;j++)pts.push([a[k++],a[k++],q.radius])
    return pts
  }
  const buffers=new WeakMap()
  function draw(ctx,id,f,preview=false) {
    const w=ctx.canvas.width,h=ctx.canvas.height
    let p=buffers.get(ctx)
    if(!p||p.image.width!==w||p.image.height!==h){
      const image=ctx.createImageData(w,h)
      p={image,rgba:new Uint32Array(image.data.buffer)}
      buffers.set(ctx,p)
    }
    p.rgba.fill(0xff0a0a0a)
    const pts=dots(id,f), s=Math.min(w/640,h/480), dx=(w-s*640)/2,dy=(h-s*480)/2
    const minimum=preview?(pts.length>20?2.25:pts.length>=8?3.6:4.7)*h/216:0
    const r=Math.max(pts[0][2]*s,minimum)
    const e=Math.min(1.5,.83*r),m=Math.sqrt(r*r-e*e/7),a=m-e,b=m+e
    // Only the new full-frame wrapping flow items need opposite-edge footprints.
    const loop=/^B(?:0[789]|10)$/.test(items[index.get(id)].label)
    const points=loop?pts.flatMap(([x,y,r])=>{
      const margin=b/s
      const xs=x<margin?[x,x+640]:x>640-margin?[x,x-640]:[x]
      const ys=y<margin?[y,y+480]:y>480-margin?[y,y-480]:[y]
      return xs.flatMap(a=>ys.map(c=>[a,c,r]))
    }):pts
    const left=loop?Math.ceil(dx-.5):0,top=loop?Math.ceil(dy-.5):0
    const right=loop?Math.ceil(dx+s*640-.5):w,bottom=loop?Math.ceil(dy+s*480-.5):h
    for(const point of points) {
      const x=dx+s*point[0], y=dy+s*point[1]
      const x1=Math.min(right,Math.ceil(x+b)), y1=Math.min(bottom,Math.ceil(y+b))
      for(let j=Math.max(top,Math.floor(y-b));j<y1;j++){
        const v=j+.5-y
        for(let i=Math.max(left,Math.floor(x-b));i<x1;i++){
          const h=i+.5-x
          const u=(Math.sqrt(h*h+v*v)-a)/(2*e)
          if(u>=1)continue
          const g=u<=0?250:Math.round(250-240*u*u*u*(10+u*(6*u-15)))
          const k=j*w+i
          if(g>(p.rgba[k]&255))p.rgba[k]=0xff000000+65793*g
        }
      }
    }
    ctx.putImageData(p.image,0,0)
    ctx.canvas.dataset.frame=String(f)
  }
  return {version:2,width:640,height:480,fps:60,items,dots,draw,byKey}
}
// Pages using MP4 need no canvas over the video or interpolation control.
globalThis.NBPointPlayback=Object.freeze({create,main:()=>null,video:()=>null})
})()
