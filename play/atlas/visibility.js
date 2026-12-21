/* Exact foreground and occlusion samples. Loaded only into the revealed host panel. */
window.NBVisibility=function(q,api){
  'use strict'
  const src=NBVisibilityData[q.id]
  if(!src)return null
  const {L,num}=api, [n,h,w]=src.shape, cut=q.scene==='H04', ratio=q.scene==='HF07'
  if(n!==q.n||q.answer<1||q.answer>=n)throw Error('Invalid visibility clock')
  const raw=NBRig.gunzip(Uint8Array.from(atob(src.packed),c=>c.charCodeAt(0)))
  const pal=[[22,31,49],[255,205,88],[74,241,213],[255,154,191]]
  let pos=0
  const frames=src.box.map(([x,y,width,height])=>{
    const slice=raw.subarray(pos,pos+=width*height),count=[0,0,0,0]
    const columns=new Uint8Array(width)
    for(let p=0;p<slice.length;p++){
      const colour=slice[p]
      count[colour]++
      if(cut)columns[p%width]|=colour
    }
    const last=columns.findLastIndex(i=>i&1),first=columns.findIndex(i=>i&2)
    const part=count[1],whole=count[1]+count[2]+count[3]
    if(!whole||(cut&&Math.min(last,first)<0))throw Error('Missing samples')
    const caption=cut?
      (last<first?L('Clear cut','可以裁切'):L('Overlap','仍有重叠')):
      ratio?((1-part/whole)*100).toFixed(2)+'%':part+' / '+whole
    return {x,y,width,height,slice,caption,columns,last,first,whole}
  })
  if(pos!==raw.length)throw Error('Unexpected sample count')
  function panel(){
    return `<figure><figcaption><span></span><strong></strong></figcaption>
       <div class="vis-window"><canvas aria-hidden="true"></canvas></div>
       ${cut?'<canvas aria-hidden="true" class="vis-cols" width="136" height="16"></canvas>':''}</figure>`
  }
  const visible=L('Visible','可见')
  const names=cut?[L('Bouquet','花束'),L('Hand','手')]:
    q.scene==='HF06'?[visible,L('Behind tree','树干遮挡'),L('Other','其他')]:
    ratio?[visible,L('Behind fish','鱼群遮挡'),L('Other','其他')]:
    [visible,L('Behind train','列车遮挡')]
  const title=cut?L('Occupied columns','横向占用列'):ratio?L('Fraction hidden','遮挡比例'):L('Visible / total','可见格数 / 总格数')
  function html(){
    return `<div class="vis-proof">
       <div class="vis-top"><b>${title}</b><div>
        <button type="button" class="vis-prev" aria-label="${L('Previous frame','上一帧')}">‹</button>
        <button type="button" class="vis-return" aria-label="${L('Return to event','回到事件帧')}">${L('Event','事件帧')}</button>
        <button type="button" class="vis-next" aria-label="${L('Next frame','下一帧')}">›</button>
       </div></div>
       <div class="vis-pair">${panel()}${panel()}</div>
       <div class="vis-key">${names.map((s,i)=>`<span style="--pc:rgb(${pal[i+1].join(',')})">${s}</span>`).join('')}</div>
       ${cut?`<div class="vis-caption">${L('The two rows show the columns occupied by the bouquet and hand near the bouquet’s right edge.','下方两行放大花束右缘附近的列。上排为花束，下排为手。')}</div>`:''}
    </div>`
  }
  function show(fig,t,box,active){
    const a=frames[t]
    fig.root.dataset.time=t
    fig.root.classList.toggle('vis-now',active)
    fig.title.textContent=num(t)
    fig.value.textContent=a.caption
    const [x,y,W,H]=box, cv=fig.canvas
    if(cv.width!==W)cv.width=W
    if(cv.height!==H)cv.height=H
    cv.dataset.xy=x+','+y
    const ctx=fig.ctx
    const img=ctx.createImageData(W,H),d=img.data
    let p=0
    for(let r=0;r<H;r++){
      const v=r+y-a.y
      for(let c=0;c<W;c++){
        const u=c+x-a.x
        const k=(v>=0&&v<a.height&&u>=0&&u<a.width)?a.slice[v*a.width+u]:0
        const rgb=pal[k]
        d[p++]=rgb[0];d[p++]=rgb[1];d[p++]=rgb[2];d[p++]=255
      }
    }
    ctx.putImageData(img,0,0)
    if(cut){
      const cc=fig.strip
      cc.fillStyle='#0d1424'
      cc.fillRect(0,0,136,16)
      for(let i=0;i<17;i++)for(let j=0;j<2;j++){
        const v=a.columns[a.last-8+i]||0
        cc.fillStyle=v&(1<<j)?'rgb('+pal[j+1].join(',')+')':'#303d52'
        cc.fillRect(i*8,8*j,7,7)
      }
      cc.canvas.dataset.x0=String(a.last-8+a.x)
    }
  }
  function bind(host,seek){
    const el=host.querySelector('.vis-proof'),prev=el.querySelector('.vis-prev'),next=el.querySelector('.vis-next')
    const pair=Array.from(el.querySelectorAll('figure'),root=>{
      const canvas=root.querySelector('.vis-window canvas')
      return {root,canvas,ctx:canvas.getContext('2d',{alpha:false}),
        title:root.querySelector('figcaption span'),value:root.querySelector('strong'),
        strip:root.querySelector('.vis-cols')?.getContext('2d',{alpha:false})}
    })
    let now=0
    prev.onclick=()=>seek(Math.max(0,now-1))
    next.onclick=()=>seek(Math.min(n-1,now+1))
    el.querySelector('.vis-return').onclick=()=>seek(q.answer)
    return j=>{
      now=j
      const l=Math.max(0,j-1),r=l+1,a=frames[l],b=frames[r]
      // A common crop across the two instants preserves relative screen motion.
      const x=Math.max(0,Math.min(a.x,b.x)-3),y=Math.max(0,Math.min(a.y,b.y)-3)
      const W=Math.min(w,Math.max(a.x+a.width,b.x+b.width)+3)-x,
            H=Math.min(h,Math.max(a.y+a.height,b.y+b.height)+3)-y
      const box=[x,y,W,H]
      show(pair[0],l,box,j===l);show(pair[1],r,box,j===r)
      prev.disabled=j===0;next.disabled=j===n-1
    }
  }
  return {html,bind}
}
