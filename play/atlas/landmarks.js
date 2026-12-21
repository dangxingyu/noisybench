/* Reveal-only geometric overlays, authored on the same optical paths as
   the scored inputs. Curves use the numerical source, never these vectors. */
window.NBLandmarks=function(q,api,host,redraw){
 'use strict'
 const {L,T,esc,icon}=api
 host.hidden=true
 host.replaceChildren()
 const pack=q&&(NBMarks[q.id]||NBTakes[q.id]?.marks)
 if(!pack)return null
 const raw=Uint8Array.from(atob(pack),v=>v.charCodeAt(0))
 const {frames,labels,projected}=JSON.parse(new TextDecoder().decode(NBRig.gunzip(raw)))
 if(frames.length!==q.n)throw Error('Wrong projection length')
 const active=labels.map(()=>true)
 const paint=['#ffcd58','#4af1d5','#ff9abf']
 const note=projected?L('Points and guides project the measured geometry, even behind other surfaces.','点和辅助线标出实测几何的投影，被挡住时也会显示。'):
   q.fmt==='frame'&&q.scene==='H04'?
    L('Keep everything left of the solid line. When the dashed line reaches it or passes to the right, the whole hand is outside the crop.','沿实线裁切，保留左侧。虚线与实线重合或移到实线右侧时，递花的手完全退出裁剪范围。'):
   q.fmt==='frame'&&q.scene==='U03'?
    L('The clock stays inside the frame. Shading separates visible and blocked parts on the 288 × 192 input grid. The noise renderer treats glass as opaque.','钟一直在画面内。色块区分 288 × 192 输入网格上的可见与遮挡区域。噪声渲染时玻璃按不透明表面处理。'):
   q.fmt==='frame'&&['HF06','HF07'].includes(q.scene)?
    L('Render the animal alone, then check which object is closest at each 320 × 180 input sample.','单独渲染动物，再按 320 × 180 的输入网格查看各点最前方的物体。'):
   q.scene==='N03'?L('The overlap comes from projecting the cabins separately into this camera.','交叠区域由各节车厢在同一相机下的独立投影求交得到。'):
   L('Marks locate visible parts. Select a label to toggle its overlay.','标注显示可见部件。点图例可单独开关。')
 const hint=L('Toggle all marks','切换全部标注')
 host.innerHTML=labels.map((label,i)=>`<button type="button" aria-pressed="true" style="--key:${paint[i]}" data-layer="${i}"><i></i>${esc(T(label))}</button>`).join('')+
   `<button type="button" class="mark-master" aria-label="${hint}" title="${hint} (M)" aria-pressed="true" aria-keyshortcuts="M">${icon('eye')}<span></span></button>`
 const buttons=[...host.querySelectorAll('[data-layer]')]
 const all=host.querySelector('.mark-master')
 function changed(){
   const on=active.some(Boolean)
   buttons.forEach((el,j)=>el.setAttribute('aria-pressed',String(active[j])))
   all.setAttribute('aria-pressed',String(on))
   all.querySelector('span').textContent=on?L('Hide marks','隐藏标注'):L('Show marks','显示标注')
 }
 buttons.forEach((b,j)=>b.onclick=()=>{active[j]=!active[j];changed();redraw()})
 const toggle=()=>{active.fill(!active.some(Boolean));changed();redraw()}
 all.onclick=toggle
 changed()
 host.hidden=false
 function paintPath(path,colour,fill=false,dash=false){
   if(!path)return ''
   const d=`d="${path}" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round" ${dash?'stroke-dasharray="4 4"':''}`
   return `<path ${d} stroke="#091324" stroke-opacity=".84" stroke-width="${fill?2.9:4}" fill="none"/><path ${d} stroke="${colour}" stroke-width="${fill?1.4:2.1}" fill-rule="evenodd" fill="${fill?colour:'none'}" fill-opacity=".22"/>`
 }
 function draw(i){
    const rows=frames[i]
    host.dataset.frame=i
    for(let j=0;j<buttons.length;j++)buttons[j].classList.toggle('out-of-view',!rows.some(x=>x[1]===j))
    if(!rows.length)return ''
    let paths='',points=''
    for(const [tag,layer,x,y,u,v]of rows){
      if(!active[layer])continue
      const c=paint[layer]
      if(tag==='p'){
         points+=`<circle cx="${x}" cy="${y}" r="2.35" stroke="#0e1728" stroke-width="1.6" vector-effect="non-scaling-stroke" fill="${c}"/><circle cx="${x}" cy="${y}" r=".86" fill="#172132"/>`
      }else if(tag==='m'){
         paths+=paintPath(x.map(r=>'M'+r.join(' ')+'Z').join(''),c,true)
      }else if(tag==='b'){
         const w=Math.min((u-x)/3,6),h=Math.min((v-y)/3,6)
         let d=''
         for(const [px,s]of [[x,1],[u,-1]])for(const [py,t]of [[y,1],[v,-1]])d+=`M${px+w*s} ${py}H${px}v${t*h}`
         paths+=paintPath(d,c)
      }else{
         let d=`M${x} ${y}L${u} ${v}`
         if(tag==='a'){
            const angle=Math.atan2(v-y,u-x),len=Math.min(5,Math.hypot(v-y,u-x)*.36)
            for(const s of [-.49,.49])d+=`M${u} ${v}l${-Math.cos(angle+s)*len} ${-Math.sin(angle+s)*len}`
         }
         paths+=paintPath(d,c,false,tag==='d')
      }
    }
    return paths+points?`<g class="projected-landmarks" data-time="${i}">${paths}${points}</g>`:''
 }
 return {draw,toggle,note}
}
