/* An in-memory scratchpad for the private, unblinded atlas.
   State lives in this page only. Exports contain typed responses, never keys. */
window.NBResponseBook=function(api){
'use strict'
const {L,esc,icon,num}=api,$=s=>document.getElementById('viewer').querySelector(s)
const M=NBEstimates,chart=NBPoseView
const collected=new Map(),drafts=new Map()
const fmt=v=>Number(v.toFixed(3)).toString()
const colors=['#e15748','#148474','#3369dc']
const coord=(s,i)=>`<b style="color:${colors[i]}">${s}</b>`
function makeState(q){
  const two=q.fmt==='translation2'
  return {literal:'',choice:null,boxes:[],plane:two?['','']:['','',''],translation:['','',''],
    angles:['0','0','0'],matrix:M.I.flat().map(String),style:'angles',
    surface:q.fmt==='path3d'?Array(21).fill(''):[],marks:{},from:'',until:'',history:[],touched:false,show:false,yaw:34,elev:27}
}
function output(){
  const data=[...collected.entries()].sort((a,b)=>a[0].localeCompare(b[0]))
    .map(([id,answer])=>JSON.stringify({id,answer})).join('\n')+'\n'
  const url=URL.createObjectURL(new Blob([data],{type:'application/x-ndjson'}))
  const a=document.createElement('a')
  a.download='NoisyBench-review-'+collected.size+'.jsonl'
  a.href=url;document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),15000)
}
function bind(q,host){
  const state=drafts.get(q.id)||makeState(q)
  drafts.set(q.id,state)
  const kind=q.fmt,surface=kind==='path3d'
  // Match the scorer's English prompt rule in both display languages.
  const digitsOnly=kind==='code'&&q.questions[0].includes('Return only the digits as a string.')
  const literal=()=>M.literal(kind,state.literal,kind==='code'?{digitsOnly}:q.context)
  const spatial=['camera','pose'].includes(kind)
  const flat=['translation2','se2'].includes(kind)
  const numeric=flat||spatial,disc=kind==='point96'||kind==='point_track'
  let active=false,viewing=false,track=null,drag=null,plotUnit=15
  const current=()=>host.frame()
  function inspect(){
    if(surface)return surfaceValues()
    if(spatial)return M.pose(kind,state.translation,state[state.style],state.style)
    if(flat)return M.plane(kind,state.plane)
    if(disc)return track=M.path(state.marks,state.from,state.until,q.n)
    if(kind==='boxes'){
      const complete=state.boxes.filter(Boolean).length===8
      return {answer:complete?state.boxes:null,issue:complete?'':'incomplete'}
    }
    if(['frame','count','code','text3','text4'].includes(kind)){
      const answer=literal()
      return {answer,issue:state.literal&&answer===null?'literal':''}
    }
    return {answer:state.choice}
  }
  const error=k=>{
    switch(k){
      case 'zero':return L('A direction must have nonzero length.','方向不能是零向量。')
      case 'invalid-rotation':return L('Use three perpendicular unit rows with determinant +1.','R 的三行应互相垂直，行长为 1，行列式为 +1。')
      case 'literal':
        if(digitsOnly)return L('Enter 1–32 digits (0–9) without spaces or units.','请输入 1 至 32 位数字（0–9），不加空格或单位。')
        return kind==='frame'?L('Choose a frame between ','帧号范围为 ')+q.context.window[0]+'–'+(q.context.window[1]-1)+'.':L('Check the answer format.','请按题面规定的格式填写。')
      case 'surface-range':return L('Use finite coordinates with absolute value below 100,000,000.','每个坐标都应为绝对值小于一亿的有限数。')
      case 'interval':return L('Use two frame numbers in order, from 0 to '+(q.n-1)+', or leave both blank.','填写第 0 至 '+(q.n-1)+' 帧内按顺序排列的两个帧号，或同时留空。')
      case 'endpoints':return L('Mark frame 0 and frame '+(q.n-1)+' to complete the path.','在第 0 帧和第 '+(q.n-1)+' 帧都标记圆心即可补全轨迹。')
      case 'incomplete':return kind==='boxes'?L('Draw a box or mark hidden for each of the eight frames.','八帧都需要画框或标记为完全不可见。'):L('Complete the fields to include this answer.','填完数值后才会导出本题。')
      default:return ''
    }
  }
  function fields(name,values,keys){
    return `<div class="estimate-fields ${keys.length===2?'two':''}">${values.map((v,j)=>
       `<label>${coord(keys[j],j%3)}<input type="number" inputmode="decimal" step="${name==='angles'||name==='plane'&&j===2?'1':name==='matrix'?'0.01':'0.05'}" autocomplete="off" data-part="${name}" data-index="${j}" aria-label="${keys[j]}" value="${esc(String(v))}"></label>`).join('')}</div>`
  }
  function lower(){
    if(!spatial)return ''
    const e=state.style==='angles'
    return `<div class="rsp-head"><span>${L('Rotation','旋转')}</span>
      <div class="rsp-style">
        <button type="button" data-edit="angles" aria-pressed="${e}">${L('Angles °','角度 °')}</button>
        <button type="button" data-edit="matrix" aria-pressed="${!e}">${L('Matrix R','矩阵 R')}</button>
      </div></div>
      ${e?fields('angles',state.angles,['X°','Y°','Z°']):fields('matrix',state.matrix,Array.from({length:9},(_,i)=>'r'+(1+Math.floor(i/3))+(i%3+1)))}
      <p class="rsp-help">${e?L('Fixed axes. Apply X, then Y, then Z.','绕固定轴依次转 X、Y、Z，得到 Rz Ry Rx。'):L('Enter R by rows. Columns represent the transformed axes.','逐行输入 R。三列对应变换后的三根轴。')}</p>`
  }
  function chartBox(review=false){
    let title=flat?L('Click the grid to set the offset','点选格子填写平移量'):L('Drag to orbit the diagram','拖动旋转示意图')
    if(review&&flat)title=L('Grid coordinates','格点坐标')
    const hint=spatial?L('Drag or use arrows to orbit. Double-click to reset.','拖动或用方向键旋转视角，双击重置。'):title
    return `<div class="rsp-chart ${spatial?'rsp-space':'rsp-plane'}" ${review?'data-review':''}>
      <div class="rsp-head"><span>${title}</span>
        ${spatial?`<button type="button" class="rsp-link" data-edit="reset">${L('Reset view','重置视角')}</button>`:''}
      </div><div class="rsp-canvas" tabindex="${review&&flat?'-1':'0'}" aria-label="${hint}" title="${hint}"></div>
      <div class="rsp-legend"></div>
    </div>`
  }
  function numberEntry(){
    const title=kind==='camera'?L('Direction of the baseline','基线方向'):flat?L('Translation in cells','平移格数'):L('Translation in world units','平移量（世界单位）')
    const input=flat?fields('plane',state.plane,kind==='se2'?['tₓ','tᵧ','θ°']:['Δx','Δy']):fields('translation',state.translation,['tx','ty','tz'])
    return `<div id="estimator" class="rsp-numeric">
      <div class="rsp-head"><span>${title}</span>
        ${spatial?`<button type="button" data-edit="show" class="rsp-link" aria-expanded="${state.show}">${state.show?L('Hide sketch','收起示意图'):L('3D sketch','三维示意图')}</button>`:''}
      </div>${input}
      ${kind==='camera'?`<p class="rsp-help">${L('The vector is normalized to length 1.','自动把向量归一化为单位长度。')}</p>`:''}
      <div id="rotation-fields">${lower()}</div>
      ${chartBox()}
    </div>`
  }
  function surfaceValues(){
    const values=state.surface.map(M.read)
    if(values.some((v,i)=>v===null&&state.surface[i]!==''))return {issue:'surface-range'}
    if(values.includes(null))return {issue:'incomplete'}
    return {answer:q.context.times.slice(1).map((_,j)=>values.slice(3*j,3*j+3))}
  }
  function surfaceEntry(){
    const rows=q.context.times.slice(1).map((t,j)=>{
      const fields=['x','y','z'].map((axis,i)=>{
        const index=3*j+i
        return `<input type="number" step="any" autocomplete="off" data-part="surface" data-index="${index}"
          aria-label="t = ${t} · ${axis}" value="${esc(state.surface[index])}">`
      })
      return `<div class="surface-line"><button type="button" data-at="${t}" class="at-frame" aria-label="A · t = ${t}">${t}</button>${fields.join('')}</div>`
    })
    return `<details id="estimator" class="surface-entry" ${state.touched?'open':''}>
      <summary>${L('Enter your 3D positions','填写三维位置')}</summary>
      <div class="surface-line surface-axes"><span>t</span><span>x</span><span>y</span><span>z</span></div>
      ${rows.join('')}
    </details>`
  }
  function surfaceReview(reference,a,issue){
    let header=''
    const {errors,hits,limit,metrics}=a?M.surfaceScores(a,reference,q):{}
    if(a){
      const score=(k,label,text=metrics[k].toFixed(6))=>
        `<div><span>${label}</span><b data-score="${k}" data-value="${metrics[k]}">${text}</b></div>`
      header=`<div class="rsp-scores">
        ${score('PCK_2pct',L('Within 2% · PCK','2% 内命中 · PCK'),hits+'/'+errors.length+' · '+(100*metrics.PCK_2pct).toFixed(1)+'%')}
        ${score('ADE',L('Mean error · ADE','平均误差 · ADE'))}
        ${score('FDE',L('Final error · FDE','末次采样误差 · FDE'))}
        ${score('ADE_over_initial_depth',L('ADE / initial depth','ADE / 初始深度'))}
        ${score('FDE_over_initial_depth',L('FDE / initial depth','FDE / 初始深度'))}
      </div>`
    }else if(issue&&state.touched)header=`<p class="rsp-incomplete">${L('This answer was left out of the export. ','本题未计入导出。')+error(issue)}</p>`
    const rows=reference.map((p,i)=>{
      const t=q.context.times[i+1]
      const pos=p.map(x=>`<span title="${x}">${x.toFixed(6)}</span>`).join('')
      const error=errors?`<div class="surface-error"><span>${L('3D error','三维误差')} ${errors[i].toFixed(6)}</span><b class="${M.inclusive(errors[i],limit)?'hit':'miss'}">${M.inclusive(errors[i],limit)?L('Hit','命中'):L('Miss','未命中')}</b></div>`:''
      return `<div class="surface-row" data-t="${t}">
        <div class="surface-line"><button type="button" class="at-frame" data-at="${t}" aria-label="A · t = ${t}">${t}</button>${pos}</div>${error}
      </div>`
    })
    return header+`<div class="surface-reference">
      <div class="surface-line surface-axes"><span>t</span><span>x</span><span>y</span><span>z</span></div>
      ${rows.join('')}</div>`
  }
  function pointEntry(){
    const slot=(k,text)=>`<label><button type="button" class="rsp-link" data-edit="${k}" title="${L('Use current frame','填入当前帧')}">${text}</button>
      <input type="number" inputmode="numeric" step="1" min="0" max="${q.n-1}" aria-label="${text}" value="${state[k]}" data-time="${k}"></label>`
    return `<div id="estimator" class="rsp-track">
       <div class="rsp-tools">
         <button type="button" class="btn sm" data-edit="point" aria-pressed="false"></button>
         <button type="button" class="rsp-link" data-edit="gap"></button>
         <button type="button" class="rsp-link" data-edit="undo">${L('Undo','撤销')}</button>
       </div>
       <p class="rsp-help">${L('Click the centre at frames 0 and '+(q.n-1)+'. Add more points to refine the path. Positions are interpolated linearly.','在第 0、'+(q.n-1)+' 帧点出圆心。再补几个中间点，点与点之间按直线插值。')}</p>
       <div class="rsp-ticks" id="point-slots"></div>
       <div class="point-interval">
          ${slot('from',L('First hidden','遮挡首帧'))}
          ${slot('until',L('Last hidden','遮挡末帧'))}
          <button type="button" data-edit="unhide" class="rsp-link">${L('Clear','清空')}</button>
       </div>
       <p class="rsp-help">${L('Click each label to set the first and last frame with the centre hidden. Leave both blank if always visible. Positions during reference occlusion are unscored.','点击标签填入圆心被挡的首末帧。都留空表示始终可见。真值圆心被挡时不计位置误差。')}</p>
    </div>`
  }
  function footer(){
    return `<div id="reply-note" hidden>
       <p role="status" id="reply-error"></p>
       <div class="rsp-row">
         <button type="button" data-edit="save" class="rsp-link"></button>
         <span id="reply-state"></span>
         <button type="button" data-edit="clear" class="rsp-link">${L('Clear this answer','清除此题作答')}</button>
       </div>
    </div>`
  }

  function status(changed=false){
    if(changed)state.touched=true
    const {answer,issue}=inspect()
    if(answer===null||answer===undefined)collected.delete(q.id)
    else collected.set(q.id,answer)
    const dest=$('#reply-note')
    if(!dest)return
    const count=collected.size
    const message=state.touched&&!viewing&&issue?error(issue):''
    dest.hidden=!count&&!state.touched
    $('#reply-error').textContent=message
    $('#reply-error').hidden=!message
    const down=$('[data-edit=save]')
    down.hidden=!count
    down.innerHTML=icon('download')+L('Export answers','导出作答')+' · '+count
    down.title=L('Review answers saved as JSONL. Download before leaving this page.','导出当前页面暂存的作答 JSONL，离开页面前请先下载。')
    $('#reply-state').textContent=count?(L('Only on this page','仅本页暂存')):''
    $('[data-edit=clear]').hidden=viewing||!state.touched
    if(viewing&&!count)dest.hidden=true
    if(numeric&&!viewing)drawChart()
    if(disc&&!viewing){renderTracker();host.repaint()}
  }
  function clear(){
    stop()
    const prior=state.boxes;prior.length=0
    Object.assign(state,makeState(q),{boxes:prior})
    host.clear()
    if(surface)$('#estimator').outerHTML=surfaceEntry()
    if(disc||numeric){
       $('#estimator').outerHTML=disc?pointEntry():numberEntry()
       chartEvents()
    }
    if($('#your-value'))$('#your-value').value=''
    host.repaint();status()
  }
  function drawChart(){
    const box=viewing?$('#solution .rsp-chart'):$('#estimator .rsp-chart')
    if(!box)return
    box.hidden=spatial&&!state.show&&!viewing
    if(box.hidden)return
    let a=inspect().answer,b=viewing?q.answer:null
    const figure=box.querySelector('.rsp-canvas')
    if(flat){
      if(!a&&!b&&state.plane.slice(0,2).every(x=>M.read(x)!==null))a=[+state.plane[0],+state.plane[1]]
      const plot=chart.flat(a,b,kind)
      figure.innerHTML=plot.html;plotUnit=plot.unit
    }else figure.innerHTML=chart.space(q,a,b,state.yaw,state.elev)
    const legend=box.querySelector('.rsp-legend')
    const name=kind==='camera'?L('Camera i','相机 i'):q.skill==='pose3d'?L('Local frame','局部坐标系'):L('Origin','原点')
    legend.innerHTML=`<span>${name}</span>`+(a?`<span class="as-user">${L('Your estimate','你的估计')}</span>`:'')+
       (b?`<span class="as-truth">${L('Reference','参考')}</span>`:'')
  }
  function changeStyle(next){
    if(state.style===next)return
    const r=M.pose('pose',[0,0,0],state[state.style],state.style).answer?.R
    if(!r){
       const err=$('#reply-error')
       err.hidden=false
       err.textContent=L('Finish the current rotation or clear this answer to switch formats.','请先补全有效旋转，或清除此题作答后切换格式。')
       return
    }
    state[next]=(next==='matrix'?r.flat():M.unwrap(r)).map(x=>String(Number(x.toPrecision(14))))
    state.style=next;$('#rotation-fields').innerHTML=lower()
    status()
  }
  function aimAt(dx,dy){
    state.yaw=(state.yaw+dx)%360
    state.elev=M.between(state.elev+dy,-80,80)
    drawChart()
  }
  function chartEvents(){
    if(!numeric)return
    const target=viewing?$('#solution .rsp-canvas'):$('#estimator .rsp-canvas')
    if(!target||flat&&viewing)return
    const move=(ev,unit)=>{
      const b=target.getBoundingClientRect()
      const pos=[(352*(ev.clientX-b.left)/b.width-176)/unit,(82-164*(ev.clientY-b.top)/b.height)/unit]
      for(let j=0;j<2;j++)setValue('plane',j,Math.round(pos[j]*4)/4)
      status(true)
    }
    let p=null
    target.onpointerdown=ev=>{
      if(ev.button!==0||!ev.isPrimary)return
      target.setPointerCapture(ev.pointerId)
      p=[ev.clientX,ev.clientY,plotUnit]
      if(flat)move(ev,p[2])
    }
    target.onpointermove=ev=>{
      if(!p||!target.hasPointerCapture(ev.pointerId))return
      if(flat)move(ev,p[2])
      else{
        aimAt((ev.clientX-p[0])*.6,(p[1]-ev.clientY)*.55)
        p=[ev.clientX,ev.clientY]
      }
    }
    target.onlostpointercapture=()=>{p=null}
    target.ondblclick=()=>{if(spatial)resetView()}
    target.onkeydown=ev=>{
      const dirs={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]}
      if(!Object.hasOwn(dirs,ev.key))return
      ev.preventDefault();ev.stopPropagation()
      const [x,y]=dirs[ev.key]
      if(spatial)aimAt(8*x,8*y)
      else{
        for(const [i,d]of [x,y].entries())setValue('plane',i,(M.read(state.plane[i])||0)+d*(ev.shiftKey?1:.25))
        status(true)
      }
    }
  }
  function setValue(name,i,value){
    state[name][i]=String(value)
    $('#estimator [data-part='+name+'][data-index="'+i+'"]').value=String(value)
  }
  function resetView(){state.yaw=34;state.elev=27;drawChart()}
  function trackControls(){
    const el=$('[data-edit=point]')
    el.setAttribute('aria-pressed',String(active))
    el.innerHTML=icon(active?'close':'show')+L(active?'Stop marking':'Mark centre',active?'结束标点':'标记圆心')
    const next=$('[data-edit=gap]')
    next.disabled=track.next===null
    next.textContent=track.next===null?L('All marked','已全部标记'):L('Go to ','转到 ')+num(track.next)
    $('[data-edit=undo]').disabled=state.history.length===0
  }
  function renderTracker(){
    trackControls()
    const chip=i=>`<button type="button" class="at-frame" data-at="${i}" title="${L('Edit frame ','编辑第 ')+i+L('',' 帧')}">${num(i)}</button>`
    const occupied=track.slots.length>0
    $('#point-slots').innerHTML=(occupied?track.slots:[0,q.n-1]).map(chip).join('')
    $('#point-slots').classList.toggle('has-marks',occupied)
    for(const button of $('#point-slots').querySelectorAll('button'))button.classList.toggle('current',Number(button.dataset.at)===current())
  }
  function stroke(on){
    active=on
    $('#screen').classList.toggle('drawing',active)
    if(!active)drag=null
    trackControls()
    host.repaint()
  }
  function start(){
    if(!disc||viewing)return
    if(active){stop();return}
    host.seek(track.slots.length?current():0)
    stroke(true)
  }
  function stop(){
    if(!active)return
    stroke(false)
  }
  function updatePoint(e){
    const b=$('#screen').getBoundingClientRect()
    return [(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height].map(x=>M.between(x,0,1))
  }
  function pushPoint(i,p){
    const history=state.history
    history.push([i,state.marks[i]])
    if(history.length>256)history.shift()
    state.marks[i]=p;status(true)
  }
  function trackerEvents(){
    const el=$('#screen')
    el.onpointerdown=e=>{
       if(!active||e.button!==0||!e.isPrimary)return
       e.preventDefault()
       el.setPointerCapture(e.pointerId)
       drag={frame:current(),pos:updatePoint(e),id:e.pointerId}
       host.repaint()
    }
    el.onpointermove=e=>{
       if(!drag||e.pointerId!==drag.id)return
       drag.pos=updatePoint(e);host.repaint()
    }
    el.onpointerup=e=>{
       if(!drag||e.pointerId!==drag.id)return
       const i=drag.frame;drag=null
       pushPoint(i,updatePoint(e))
    }
    el.onpointercancel=el.onlostpointercapture=()=>{
       if(drag){drag=null;host.repaint()}
    }
  }
  function undo(){
    const item=state.history.pop()
    if(!item)return
    const [i,prev]=item
    if(!prev)delete state.marks[i]
    else state.marks[i]=prev
    host.seek(i);status(true)
  }
  function drawing(frame){
    if(!disc||!track||!track.slots.length&&!drag)return ''
    const curve=track.curve
    const xy=p=>[p[0]*q.w,p[1]*q.h].map(a=>a.toFixed(4)).join(' ')
    let path=['',''],last=-1
    for(let i=1;i<curve.length;i++){
      if(!curve[i]||!curve[i-1]){last=-1;continue}
      const s=curve[i][2]&&curve[i-1][2]?1:0
      path[s]+=(s===last?'':'M'+xy(curve[i-1]))+'L'+xy(curve[i])
      last=s
    }
    const width=q.w/120
    let d=`<g id="proposed-trail" fill="none" stroke-linejoin="round">`
    path.forEach((p,i)=>{
      if(!p)return
      const dash=i?'':'stroke-dasharray="'+width*2+' '+width+'"'
      d+=`<path d="${p}" stroke="#0c2547" opacity=".9" stroke-width="${width*1.7}" ${dash}/><path d="${p}" stroke="#69d3ff" stroke-width="${width}" ${dash}/>`
    })
    const mark=(p,r,c,fill)=>`<circle cx="${p[0]*q.w}" cy="${p[1]*q.h}" r="${r}" stroke="${c}" stroke-width="${width*.48}" fill="${fill}"/>`
    if(!viewing)for(const i of track.slots)d+=mark(curve[i],width*1.18,'#133952','#93e6ff')
    const here=drag?.frame===frame?drag.pos:curve[frame]
    if(here)d+=mark(here,width*2.28,'#c1f5ff','#1475da99')+mark(here,width*2.78,'#0b3449','none')
    return d+'</g>'
  }

  let frameStats=null
  function errorPlot(a,b){
    const E=b.map(([x,y,visible],j)=>visible?Math.sqrt(((x-a[j][0])*288)**2+((y-a[j][1])*192)**2):null)
    frameStats=E
    const hi=Math.ceil(Math.max(8,...E)*1.06)
    const dx=384/E.length,X=i=>(i+.5)*dx,Y=v=>76-70*v/hi
    const shade=(v,h,c)=>v.map((r,i)=>r[2]?'':`<rect x="${dx*i}" y="${h}" width="${dx}" height="8" fill="${c}"/>`).join('')
    const d=E.map((v,i)=>v===null?'':(E[i-1]==null?'M':'L')+X(i)+','+Y(v)).join('')
    const y=Y(6),f=E.indexOf(Math.max(...E.filter(Number.isFinite)))
    return `<div class="track-breakdown">
      <div class="rsp-head"><span>${L('Centre error · px','圆心误差 · px')}</span>
      <button type="button" class="rsp-link" data-at="${f}">${L('Peak at ','峰值帧 ')+num(f)}</button></div>
      <div class="err-strip">
       <svg aria-hidden="true" viewBox="0 0 384 105" preserveAspectRatio="none">
        <path d="${d}" stroke="#2361d8" stroke-width="2.3" stroke-linejoin="round" fill="none"/>
        <path d="M0,${y} H384" fill="none" stroke="#5e7091" stroke-dasharray="5 3"/>
        <rect y="83" width="384" height="8" fill="#e4e8ee"/>
        <rect y="95" width="384" height="8" fill="#e4e8ee"/>
        ${shade(a,83,'#2159cc')}${shade(b,95,'#b45814')}
       </svg>
       <span class="err-peak">${hi}</span><i class="err-position"></i>
       <input aria-label="${L('Inspect trajectory frame','逐帧查看轨迹')}" type="range" min="0" max="${q.n-1}" step="1" id="score-frame" value="${current()}">
      </div>
      <div class="rsp-legend"><span class="as-user">${L('Hidden · yours','估计遮挡')}</span><span class="as-truth">${L('Hidden · reference','实际遮挡')}</span><span class="as-line">6 px</span></div>
      <span class="error-now"></span></div>`
  }
  function focusAt(i){
    if(surface&&viewing){
      const t=i%q.context.split_at_frame
      for(const row of $('#solution').querySelectorAll('.surface-row'))row.classList.toggle('selected',+row.dataset.t===t)
      return
    }
    if(!frameStats||!viewing||!disc)return
    const input=$('#score-frame')
    if(!input)return
    input.value=String(i)
    const value=num(i)+'  ·  '+(frameStats[i]===null?L('Occluded centre, position unscored','圆心被挡，位置不计分'):fmt(frameStats[i])+' px')
    $('.error-now').textContent=value
    input.setAttribute('aria-valuetext',value)
    $('.err-position').style.left=100*(i+.5)/q.n+'%'
  }
  function boxPlot(a,b){
    const box=(r,c,dash='')=>r[2]?`<rect x="${r[0]}" y="${r[1]}" width="${r[2]-r[0]}" height="${r[3]-r[1]}" fill="${c}" fill-opacity=".11" stroke="${c}" vector-effect="non-scaling-stroke" stroke-width="1.55" ${dash}/>`:''
    const row=(r,i)=>{
      const label=num(q.context.frames[i])
      const x=a[i],abbr=r[2]?Math.round(100*M.scores('boxes',[x],[r],q).mIoU)+'%':x[2]?L('Extra','多报'):L('Hidden','不可见')
      const [left,top,right,bottom]=[Math.min(x[0],r[0]),Math.min(x[1],r[1]),Math.max(x[2],r[2]),Math.max(x[3],r[3])]
      const visible=[x,r].filter(p=>p[2])
      const X=visible.length===2?left:visible[0]?.[0]||0,Y=visible.length===2?top:visible[0]?.[1]||0
      const W=Math.max(8,right-X),H=Math.max(8,bottom-Y),pad=Math.max(W,H)*.16
      return `<button class="at-frame" type="button" data-at="${q.context.frames[i]}">
       <b>${label}</b><svg viewBox="${X-pad} ${Y-pad} ${W+pad*2} ${H+pad*2}" aria-hidden="true">${box(x,'#2159cc')}${box(r,'#b45814','stroke-dasharray="3 1"')}</svg>
       <strong>${abbr}</strong></button>`
    }
    return `<div class="rsp-head">${L('IoU by frame · detail','逐帧交并比 · 局部')}</div><div class="joint-boxes">${b.map(row).join('')}</div>
     <div class="rsp-legend"><span class="as-user">${L('Your box','你的框')}</span><span class="as-truth">${L('Reference','参考框')}</span></div>`
  }
  function results(reference){
    frameStats=null
    const {answer:a,issue}=inspect()
    if(surface)return surfaceReview(reference,a,issue)
    let html=''
    if(a!==null&&a!==undefined){
      const values=M.scores(kind,a,reference,q)
      const units={
       mIoU:[L('Your mean IoU','你的平均交并比'),'%'],centre_ADE_px:[L('Centre error','中心点误差'),' px'],
       absolute_error:[L('Count error','计数误差'),''],CER:[L('Character error rate','字符错误率'),'%'],
       absolute_error_frames:[L('Frame error','帧号误差'),L(' frames',' 帧')],absolute_error_seconds:[L('Time error','时间误差'),' s'],
       within_125ms:[L('Within 125 ms','125 毫秒以内'),'binary'],
       within_3_frames:[L('Within 3 frames (diagnostic)','3 帧以内（辅助）'),'binary'],
       within_quarter_cell_5deg:[L('Within ¼ cell and 5°','¼ 格且 5° 以内'),'binary'],
       within_quarter_cell:[L('Within ¼ cell','¼ 格以内'),'binary'],
       pose_5deg_0p10:[L('Within 0.1 units and 5°','0.1 单位且 5° 以内'),'binary'],
       rotation_error_deg:[L('Rotation error','旋转误差'),'°'],baseline_error_deg:[L('Direction error','基线方向误差'),'°'],
       translation_error_units:[L('Translation error','平移误差'),''],
       translation_error_cells:[L('Translation error','平移误差'),L(' cells',' 格')],
       occlusion_F1:[L('Occlusion F1','遮挡 F1'),'%'],
       visibility_macro_F1:[L('Visibility macro F1','可见性宏 F1'),'%'],
       balanced_visibility_accuracy:[L('Balanced accuracy','均衡准确率'),'%'],
       occlusion_recall:[L('Occlusion recall','遮挡召回率'),'%'],
       reacquisition_mIoU:[L('Reacquisition IoU','重现首框 IoU'),'%'],
       recovery_at_50:[L('Recovery @ .50','遮挡后找回率 @ .50'),'%'],
       visibility_F1:[L('Visibility F1','可见性 F1'),'%'],
       visible_point_6px:[L('Visible within 6 px','可见帧 6 像素以内'),'%'],
       visible_ADE_px:[L('Visible error','可见位置误差'),' px']
      }
      const rows=Object.entries(values).map(([key,val])=>{
        if(!units[key]||val==null)return ''
        const [label,unit]=units[key]
        const value=unit==='binary'?(val?L('Yes','是'):L('No','否')):fmt(unit==='%'?100*val:val)+unit
        return `<div${(key==='mIoU'||key==='within_125ms')?' class="score"':''}><span>${label}</span><b data-score="${key}" data-value="${val}">${value}</b></div>`
      }).join('')
      if(rows)html='<div class="rsp-scores">'+rows+'</div>'
      if('exact' in values)html+='<span data-score="exact" data-value="'+values.exact+'" hidden></span>'
      if(kind==='boxes')html+=boxPlot(a,reference)
      if(disc)html+=errorPlot(a,reference)+`<p class="rsp-help">${L('Blue shows your path. Yellow shows the reference.','蓝线是你的轨迹，黄线是参考轨迹。')}</p>`
    }else if(issue&&state.touched)html='<p class="rsp-incomplete">'+L('This answer was left out of the export. ','本题未计入导出。')+error(issue)+'</p>'
    if(numeric)html+=chartBox(true)
    return html
  }
  function attach(){
    if(digitsOnly){
      $('#your-value').inputMode='numeric'
      $('.format-guide').textContent=L('Use digits 0–9 only. Keep leading zeros and omit the unit.','只填数字 0–9，保留前导零，不加单位。')
    }
    if(state.literal&&$('#your-value'))$('#your-value').value=state.literal
    const side=$('.question-side')
    side.oninput=ev=>{
      if(viewing)return
      const input=ev.target,{part,index,time}=input.dataset
      if(input.id==='your-value')state.literal=input.value
      else if(part)state[part][Number(index)]=input.value
      else if(time)state[time]=input.value
      else return
      status(true)
    }
    side.onclick=ev=>{
      const el=ev.target.closest('button[data-edit]')
      if(!el)return
      const action=el.dataset.edit
      if(action==='save')return output()
      if(action==='reset')return resetView()
      if(viewing)return
      switch(action){
        case 'clear':clear();break
        case 'show':
          state.show=!state.show;el.setAttribute('aria-expanded',String(state.show))
          el.textContent=state.show?L('Hide sketch','收起示意图'):L('3D sketch','三维示意图')
          drawChart();break
        case 'angles':case 'matrix':changeStyle(action);break
        case 'point':start();break
        case 'gap':
          if(track.next!==null){host.seek(track.next);stroke(true)}
          break
        case 'undo':undo();break
        case 'from':case 'until':
          state[action]=String(current())
          $('#estimator [data-time='+action+']').value=state[action];status(true);break
        case 'unhide':
          for(const key of ['from','until']){
            state[key]='';$('#estimator [data-time='+key+']').value=''
          }
          status(true);break
      }
    }
    if(disc)trackerEvents()
    status()
    chartEvents()
  }
  function setReview(on){
    stop();viewing=on
    if($('#estimator'))$('#estimator').hidden=on
    if(disc||numeric||surface)$('.format-guide').hidden=on
    status()
  }
  function display(){
    if(disc&&viewing&&$('#score-frame')){
       $('#score-frame').oninput=ev=>host.seek(ev.currentTarget.valueAsNumber)
       $('#score-frame').onkeydown=ev=>ev.stopPropagation()
       focusAt(current())
    }
    if(numeric){
      drawChart()
      if(viewing)chartEvents()
    }
  }
  function choice(value){state.choice=value;status(true)}
  function edited(){status(true)}
  return {form:()=>surface?surfaceEntry():numeric?numberEntry():disc?pointEntry():'',footer,attach,setReview,results,display,
    drawing,stop,focusAt,editing:()=>active,slots:()=>track?.slots||[],boxes:state.boxes,choice,selected:()=>state.choice,edited,
    literal,input:value=>{state.literal=value;status(true)}}
}
return {bind}
}
