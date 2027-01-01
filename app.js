(() => {
 'use strict'
 const $=selector=>document.querySelector(selector)
 const all=selector=>[...document.querySelectorAll(selector)]
 const args=()=>new URLSearchParams(location.search)
 const zh=args().get('lang')==='zh'
 const t=(a,b)=>zh?b:a
 const h=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
 const nums=x=>Number.isFinite(x)?x.toFixed(1):'·'
 const fmt=n=>typeof n==='number'?String(Math.round(n*1e5)/1e5):h(n)
 const opt=(a,b)=>'<option value="'+h(a)+'">'+h(b)+'</option>'
 const titleCue=k=>cueList.find(c=>c[0]===k)?.[zh?2:1]||t('Scene description','场景描述')
 const levels={basic:t('Basic','基础'),cartoon:t('Cartoon','卡通'),detailed:t('Detailed','完整场景')}
 const motionTasks=organizeMotionTasks(TASKS)
 const getId=new Map(motionTasks.map(q=>[q.id,q]))
 const groups=qs=>new Set(qs.map(q=>q.group)).size
 const main=motionTasks.filter(q=>q.kind!=='qa')
 const qas=motionTasks.filter(q=>q.kind==='qa')
 const small=main.filter(q=>q.skeleton)
 const camera=main.filter(q=>q.kind==='camera')
 const pool={all:main,skeleton:small,qa:qas,camera}
 const panes={overall:BOARD.panels.overall,skeleton:BOARD.panels.skeleton,background:BOARD.panels.background,camera:BOARD.panels.camera,qa:BOARD.panels.qa}
 const picked=(buttons,yes)=>buttons.forEach(b=>b.setAttribute('aria-pressed',String(yes(b))))
 const oneOf=(val,p,fall)=>Object.hasOwn(p,val)?val:fall
 const splitKey=()=>board==='overall'&&split==='skeleton'?'skeleton':board
 let board='overall',qaView='all',split='all',sort=null,reverse=false,set='all',chosen=null,match=[],pref='dynamic',clicked=false
 if(zh){
  document.documentElement.lang='zh-CN'
  all('[data-zh]').forEach(e=>{e.textContent=e.dataset.zh})
  $('#lang').textContent='English';$('#lang').lang='en';$('#leader').textContent='排行榜'
  all('#studies a').forEach(a=>a.href=a.href.replace('lang=en','lang=zh'))
  $('#search').placeholder='搜索场景或题号'
  $('.code').setAttribute('aria-label','代码与数据')
 }else $('.code').setAttribute('aria-label','Code and data')
 const player=makePlayer(t,s=>{if(s!=='sparse')pref=s;url('tasks',false)},highlightFrame)
 const panelTitle=()=>({overall:t('Full set','全卷'),skeleton:t('Skeleton','小卷'),background:t('Background','背景对照'),camera:t('Camera','相机轨迹'),qa:t('Open QA','开放问答')})[splitKey()]
 const shortType=q=>q.kind==='qa'?t('Open QA','开放问答'):
   ({boxes:t('Bounding boxes','框追踪'),path3d:t('3D path','三维轨迹'),frame:t('Event time','事件时刻'),point_track:t('Point track','点追踪')}[q.format]||titleCue(q.cue))
 const promptType=q=>q.kind==='qa'?t('Scene description','场景描述'):q.facet?.[zh?1:0]||shortType(q)
 const byScene=qs=>{
  const scenes=new Map()
  for(const item of qs){
   if(!scenes.has(item.scene))scenes.set(item.scene,[])
   scenes.get(item.scene).push(item)
  }
  return [...scenes.values()]
 }
 const byGroup=qs=>[...new Map(qs.map(q=>[q.group,q])).keys()].map(k=>qs.find(q=>q.group===k))
 const tierData=Object.fromEntries(Object.keys(levels).map(k=>[k,groups(main.filter(q=>q.tier===k))]))
 $('#lang').onclick=()=>{
  const u=new URL(location.href)
  u.searchParams.set('lang',t('zh','en'));location.href=u.href
 }
 function buildMap(){
  const count=new Set(main.map(q=>q.scene)).size
  const detailCount=new Set(main.map(q=>q.facet)).size
  $('#map-counts').textContent=t(groups(main)+' groups across '+count+' scenes · '+cueList.length+' skills · '+detailCount+' subskills',count+' 个场景 · '+groups(main)+' 组题 · '+cueList.length+' 类运动能力 · '+detailCount+' 个细项')
  mountTaskMap($('#tiles'),main,zh,h,qas.length)
  $('#level').innerHTML=opt('',t('All tiers','所有层级'))+Object.keys(levels).map(n=>opt(n,levels[n])).join('')
  $('#cue').innerHTML=opt('',t('All cues','全部能力'))+cueList.map(([k,en,cn])=>opt(k,t(en,cn))).join('')
  const rules=[
   [t('Recognition and camera paths','识别与相机轨迹'),t('Exact answer after format checks. The camera question asks for the correct path among four options.','检查格式后比对答案。相机题从四条候选轨迹中选择一条。')],
   [t('Timing','时间定位'),t('An event estimate within 125 ms of the reference counts as correct.','与参考时刻相差不超过 125 毫秒。')],
   [t('2D transforms','平面变换'),t('Translation error at most 0.25 grid cells. When rotation is requested, angular error must also be at most 5°.','平移距离误差不超过四分之一格。如要求旋转，角度误差也须不超过 5°。')],
   [t('3D object pose','三维物体位姿'),t('Rotation error at most 5° and translation error at most 0.10 scene units.','旋转误差不超过 5°，平移误差不超过 0.10 个场景单位。')],
   [t('Point tracks','点轨迹'),t('For a 2D point, the fraction of visible matches within six pixels on a 288 × 192 grid. For a 3D point, the fraction within 2% of initial depth.','二维点按 288 × 192 坐标系计算，统计可见时刻中误差不超过 6 像素的比例。三维点统计距离误差不超过初始深度 2% 的比例。')],
   [t('Object tracks','物体跟踪'),t('Average of visible-frame box overlap (mIoU), full-occlusion F1 and box overlap at reappearance. A hidden target has an empty box.','可见帧的平均框交并比、完全遮挡的 F1 和目标重现时的平均框交并比等权平均。完全不可见时用空框。')],
   [t('Open QA','开放问答'),t('A separate model checks the subject, motion and one specific change against three reference facts. Each credited fact requires a verbatim quote from the response.','独立模型根据参考事实核对主体、动作和一个具体变化。每项得分都要引用回答中的连续原文。')]
  ]
  $('#metrics').innerHTML=rules.map(([a,b])=>'<b>'+a+'</b><span>'+b+'</span>').join('')
 }
 function info(){
  const part=splitKey(),data=part==='qa'&&qaView!=='all'?BOARD.panels['qa_'+qaView]:panes[part]
  const mainView=board==='overall',paired=board==='background'||board==='camera'
  const a=board==='background'?t('Fixed','固定'):t('Noise','噪声')
  const b=board==='background'?t('Dynamic','动态'):'RGB'
  const axes=mainView?[['score',t('Overall','总分')],...Object.entries(levels)]:
    paired?[['first',a],['second',b],['delta',t('Δ pp','差值')]]:[['score',t('Mean','均分')],['subject',t('Subject','主体')],['motion',t('Motion','动作')],['change',t('Change','变化')]]
  const sub={
   overall:t('Dynamic noise and point lights','动态噪声与光点对照'),
   skeleton:t('A subset of the full set','全卷的子集'),
   background:t('Same frames, different backgrounds','相同采样帧，两种背景'),
   camera:t('Matched camera paths','匹配相同的相机轨迹'),
   qa:t('One sentence per scene','每个场景用一句话描述')
  }[part]
  const rule={
   overall:t('Each group counts once. Choose a model to inspect its scores.','每组等权。选择模型可逐题查看得分。'),
   skeleton:t('The 60 inputs include 10 groups with four variants each.','60 份输入中有 10 组题各含 4 个变体。'),
   background:t('Δ is dynamic minus fixed, in percentage points. Point lights are excluded.','差值为动态减固定的百分点。光点题不参与对照。'),
   camera:t('Δ is RGB minus noise, in percentage points. Chance is 25%.','差值为 RGB 减噪声的百分点。随机猜测基准为 25%。'),
   qa:qaView==='all'?t('68 dynamic noise clips and 7 point-light clips. Choose a model to read its answers and check each fact.','68 个动态噪声场景，7 个光点场景。选择模型可查看回答和逐项评分依据。'):t('The two sets use different scenes. See Background for matched clips.','两组使用不同场景。同场景的对照见「背景对照」。')
  }[part]
  return {part,data,paired,a,b,axes,rule,sub,mainView}
 }
 let reasoning,ablation
 function showBoard(){
  const study=board==='effort'||board==='ablation'
  for(const block of ['#results .meta','#board','#results .board-foot']) $(block).hidden=study
  $('#effort').hidden=board!=='effort'
  $('#ablation').hidden=board!=='ablation'
  picked(all('[data-board]'),e=>e.dataset.board===board)
  if(study){
   $('#video-sk').hidden=true
   if(board==='ablation'){
    ablation??=mountAblation($('#ablation'),zh,()=>url('results'))
    ablation.restore(args())
    return
   }
   reasoning??=mountReasoning($('#effort'),zh,()=>url('results'))
   reasoning.restore(args())
   return
  }
  const {data,axes,rule,paired,a,b,sub,mainView,part}=info()
  picked(all('[data-part]'),e=>e.dataset.part===split)
  $('#split').hidden=!mainView
  $('#qa-input').hidden=board!=='qa'
  picked(all('[data-qa]'),e=>e.dataset.qa===qaView)
  const counts=board==='qa'?t(data.groups+' scenes',data.groups+' 个场景'):board==='camera'?t('26 paths','26 道题'):
    t(data.groups+' groups · '+data.inputs+' inputs',data.groups+' 组 · '+data.inputs+' 份输入')
  $('#reading').innerHTML='<b>'+counts+'</b><span>'+sub+'</span>'+(paired?'<span class="swatch">'+a+'</span><span class="swatch compare">'+b+'</span>':'')
  $('#rule').textContent=rule
  const match=$('#video-sk'),video=window.VIDEO_READ?.[part]
  match.hidden=!video
  if(!video)match.replaceChildren()
  if(video&&(match.dataset.split!==part||!match.childElementCount)){
   match.dataset.split=part
   const signed=(video.delta>0?'+':'')+video.delta.toFixed(2)
   match.innerHTML=`<button type="button" id="video-pair" aria-haspopup="dialog">
    <span class="sk-name"><b>${h(video.model)}</b>${t('Input comparison','输入方式对照')}</span>
    <span class="sk-stat">${t('64 frames','64 帧')}<b>${video.first.toFixed(2)}</b></span>
    <span class="sk-stat">${t('Native video','原生视频')}<b>${video.second.toFixed(2)}</b></span>
    <span class="sk-diff">${signed} ${t('pp','个百分点')}</span>
    <span class="sk-drill">${t('Compare answers','逐题对照')}</span></button>`
   $('#video-pair').onclick=()=>videoDialog(part)
  }
  $('#csv').hidden=BOARD.preview
  const sorting=sort||axes[0][0]
  const sorted=[...data.rows].sort((a,b)=>{
    const diff=sorting==='model'?a.model.localeCompare(b.model):(b[sorting]??-1)-(a[sorting]??-1)
    return (reverse?-1:1)*diff||a.model.localeCompare(b.model)
  })
  const cell=(key,name,cls)=>'<th class="'+cls+'" scope="col"'+(sorting===key?' aria-sort="'+((key==='model')===reverse?'descending':'ascending')+'"':'')+'><button data-sort="'+key+'">'+name+'</button></th>'
  const bands=axes.map(([k,n],i)=>cell(k,n,'val '+(!paired&&i?'tier':k))).join('')
  const ruleLine='<th class="chart"><div class="axis"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div></th>'
  const rows=sorted.map(row=>{
   const native=video?.route===row.model
   const astra=native||video?.model===row.model
   const label=astra?h(video.model)+'<span class="route">'+(native?t('Native video','原生视频'):t('64 frames','64 帧'))+'</span>':h(row.model)
   const rank=data.rows.findIndex(x=>x[axes[0][0]]===row[axes[0][0]])+1
   const vals=axes.map(([key],i)=>'<td class="val '+(i===0?'primary':!paired?'tier':i===1?'secondary':'delta')+'">'+(key==='delta'&&row[key]>.00001?'+':'')+nums(row[key])+'</td>').join('')
   const graph='<td class="chart"><div class="graph '+(paired?'pair':'')+'" aria-hidden="true">'+axes.slice(0,paired?2:1).map(([k])=>'<i style="width:'+row[k]+'%"></i>').join('')+'</div></td>'
   return '<tr'+(native?' class="as-video"':'')+' data-drill="'+h(row.model)+'"><td>'+rank+'</td><td class="model"><button type="button" aria-haspopup="dialog">'+label+'</button></td>'+graph+vals+'</tr>'
  }).join('')
  const note=BOARD.preview?'<div class="preview">Local layout preview · incomplete data · excluded from publication</div>':''
  $('#board').innerHTML=note+(rows?'<table class="ranks" aria-label="'+panelTitle()+'"><thead><tr><th scope="col">#</th>'+cell('model',t('Model','模型'),'model')+ruleLine+bands+'</tr></thead><tbody>'+rows+'</tbody></table>':
    '<p class="empty">'+t('The paired runs are still being checked.','正在核对本组实验的完整结果。')+'</p>')
 }
 function videoDialog(part){
  const pairScore=x=>Number.isFinite(x)?x.toFixed(2):'·'
  const data=window.VIDEO_READ?.[part]
  if(!data)return
  const ids=Object.keys(data.items),dlg=$('#drill'),body=$('#detail-body')
  const clipName=t('Native video','原生视频'),fixedName=t('64 frames','64 帧')
  const splitName=part==='overall'?t('Full set','全卷'):t('Skeleton','小卷')
  const csv=part==='overall'?'native-full.csv':'native.csv'
  const delta=v=>(v>0?'+':'')+pairScore(v)
  const outcome=id=>{
   const [frames,video]=data.items[id]
   return Math.abs(frames-video)<1e-8?'even':video>frames?'up':'down'
  }
  const filters=[['',t('All','全部')],['up',t('Video higher','视频更高')],['down',t('Frames higher','图片更高')],['even',t('Tie','持平')]]
  const cueOptions=cueList.filter(([key])=>ids.some(id=>getId.get(id).cue===key))
  const text=x=>typeof x==='string'?x:JSON.stringify(x)
  const format=x=>{
   if(!text(x).trim())return t('No answer','未作答')
   if(typeof x==='string'&&!x.trim().match(/^[\[{]/))return x
   try{
    const value=typeof x==='string'?JSON.parse(x):x
    if(Array.isArray(value)&&value.every(Array.isArray))return value.map(a=>JSON.stringify(a)).join('\n')
    return JSON.stringify(value,null,2)
   }catch{return x}
  }
  function line(id){
   const q=getId.get(id),answers=data.readout[id],pair=data.items[id]
   const long=answers.slice(0,2).some(v=>text(v).length>10||/[\n\r]/.test(text(v)))
   const status=answers[4]?t('Output limit','达到输出上限'):answers[3]===false?t('Invalid answer','回答无效'):''
   const where=answers[2]+t(' frames',' 帧')
   const more=long?'<button class="pair-more" type="button" data-expand="'+h(id)+'" aria-expanded="false">'+t('View answers','查看回答')+'</button>':''
   const scores=pair.map((value,i)=>{
    const cls=value>pair[1-i]+1e-8?' class="ahead"':''
    const answer=long?'':'<span class="sk-answer">'+(h(text(answers[i]))||'—')+'</span>'
    return '<td'+cls+'>'+answer+'<span>'+nums(value)+'</span></td>'
   }).join('')
   const url='?'+(zh?'lang=zh&amp;':'')+'q='+encodeURIComponent(id)+'#tasks'
   return '<tr data-k="'+h(id)+'"><td><a data-question="'+h(id)+'" href="'+url+'">'+h(id)+'<span>'+h(q.title)+'</span></a>'+
    '<small>'+t('Native read','原生读取')+' · '+where+(status?' · '+status:'')+more+'</small></td>'+scores+'</tr>'
  }
  $('#drill-title').textContent=data.model+' · '+splitName
  body.classList.add('video-detail')
  body.innerHTML=`
    <div class="sk-note">${t('One video read per clip, compression off. The API samples by time. Codex uses 64 fixed frames.','原生视频每段仅读一次，关闭压缩，按时间采样。Codex 使用 64 个固定位置。')}
     <a href="${csv}" download>${t('Answers CSV','下载逐题结果')}</a> · <a href="https://github.com/dangxingyu/noisybench/tree/main/scores/v50/native">${t('Read records','读取记录')}</a></div>
    <div class="sk-break">
     <b></b><b>${t('Overall','总分')}</b>${Object.values(levels).map(n=>'<b>'+n+'</b>').join('')}
     ${[fixedName,clipName].map((label,i)=>'<span>'+label+'</span><strong>'+pairScore(i?data.second:data.first)+'</strong>'+Object.keys(levels).map(key=>'<strong>'+pairScore(data.tiers[key][i])+'</strong>').join('')).join('')}
    </div>
    <div class="row drill-controls">
     <label class="search row"><input id="detail-filter" type="search" aria-label="${t('Filter questions','搜索题目')}" placeholder="${t('Find a question or scene','搜索题号或场景')}"></label>
     <select id="detail-cue" aria-label="${t('Motion cue','运动线索')}">${opt('',t('All cues','全部能力'))+cueOptions.map(([key,en,cn])=>opt(key,t(en,cn))).join('')}</select>
     <label><input type="checkbox" id="missed"> ${t('Below full credit','仅看未得满分的题目')}</label>
    </div>
    <div id="pair-select" role="group" aria-label="${t('Compare scores','比较得分')}">
     ${filters.map(([key,value])=>'<button type="button" data-outcome="'+key+'">'+value+' <span></span></button>').join('')}
    </div>
    <p class="breakdown" aria-live="polite"></p>
    <table><thead><tr><th>${t('Question','题目')}</th><th>${fixedName}</th><th>${clipName}</th></tr></thead>
     <tbody>${ids.map(line).join('')}</tbody></table>
    <p id="detail-empty" class="empty" role="status" hidden>${t('No matching questions.','没有符合条件的题目。')}</p>`
  const rows=all('#detail-body tr[data-k]'),buttons=all('#pair-select button')
  const tokens=ids.map(id=>{const q=getId.get(id);return [id,q.title,q.scene,q.take,q.question,shortType(q),promptType(q),titleCue(q.cue)].join(' ').toLowerCase()})
  let filter=''
  function find(){
   const term=$('#detail-filter').value.trim().toLowerCase(),cue=$('#detail-cue').value
   const misses=$('#missed').checked,counts={'':0,up:0,down:0,even:0}
   const visible=[],byGroup=new Map()
   rows.forEach((tr,i)=>{
    const k=tr.dataset.k,q=getId.get(k),side=outcome(k),points=data.items[k]
    const use=(!cue||q.cue===cue)&&tokens[i].includes(term)&&(!misses||points.some(x=>x<100))
    if(use){counts['']++;counts[side]++}
    tr.hidden=!use||!!filter&&side!==filter
    if(tr.nextElementSibling?.classList.contains('expanded-answers'))tr.nextElementSibling.hidden=tr.hidden
    if(tr.hidden)return
    visible.push(k)
    if(!byGroup.has(q.group))byGroup.set(q.group,[])
    byGroup.get(q.group).push(points)
   })
   picked(buttons,b=>b.dataset.outcome===filter)
   for(const b of buttons)b.querySelector('span').textContent=counts[b.dataset.outcome]
   $('#detail-empty').hidden=!!visible.length
   $('#detail-body .sk-break').hidden=visible.length!==ids.length
   const total=i=>[...byGroup.values()].reduce((sum,g)=>sum+g.reduce((a,p)=>a+p[i],0)/g.length,0)/byGroup.size
   const left=total(0),right=total(1)
   const suffix=zh?byGroup.size+' 组':byGroup.size+(byGroup.size===1?' group':' groups')
   const count=zh?visible.length+' 份输入':visible.length+(visible.length===1?' input':' inputs')
   const info=[cue?titleCue(cue):'',visible.length===byGroup.size?suffix:count+' / '+suffix,fixedName+' '+pairScore(left),clipName+' '+pairScore(right),delta(right-left)+t(' pp',' 个百分点')]
   $('#detail-body .breakdown').textContent=visible.length?info.filter(Boolean).join(' · '):''
  }
  for(const b of buttons)b.onclick=()=>{filter=b.dataset.outcome;find()}
  for(const b of all('#detail-body [data-expand]'))b.onclick=()=>{
   const tr=b.closest('tr'),id=b.dataset.expand,on=b.getAttribute('aria-expanded')==='true'
   if(on)tr.nextElementSibling.remove()
   else{
    const panels=[fixedName,clipName].map((name,i)=>'<div><b>'+name+'</b><pre>'+h(format(data.readout[id][i]))+'</pre></div>').join('')
    tr.insertAdjacentHTML('afterend','<tr class="expanded-answers"><td colspan="3"><div>'+panels+'</div></td></tr>')
   }
   b.setAttribute('aria-expanded',String(!on))
   b.textContent=on?t('View answers','查看回答'):t('Hide answers','收起回答')
  }
  $('#detail-filter').oninput=$('#missed').onchange=$('#detail-cue').onchange=find
  find()
  dlg.showModal()
  dlg.scrollTop=0
 }


 function showDrill(name){
  const {data,axes,paired,part}=info()
  if(window.VIDEO_READ?.[part]?.route===name)return videoDialog(part)
  $('#detail-body').classList.remove('video-detail')
  const row=data.rows.find(e=>e.model===name)
  if(!row)return
  const ids=Object.keys(row.items), isQA=part==='qa'
  const scoreCols=axes.slice(0,paired?2:1)
  const links=ids.map(id=>{
   const q=getId.get(id),text=row.examples?.[id], evidence=row.evidence?.[id]
   const description=isQA?'<small role="note">'+(text?.trim()?h(text):t('No answer','未回答'))+'</small>':''
   const details=evidence?'<details class="evidence"><summary>'+t('Scoring evidence','评分依据')+'</summary><dl>'+
    evidence.map((quote,i)=>'<dt>'+axes[i+1][1]+'</dt><dd>'+(quote?'“'+h(quote)+'”':t('No credit','未得分'))+'</dd>').join('')+'</dl></details>':''
   return '<tr data-k="'+h(id)+'"><td><a href="?q='+encodeURIComponent(id)+'#tasks" data-question="'+h(id)+'">'+h(id)+'<span>'+h(q.title)+'</span></a>'+
    description+details+'</td>'+row.items[id].map(v=>'<td>'+nums(v)+'</td>').join('')+'</tr>'
  })
  const scoreSummary=axes.map(([k,n])=>n+' '+nums(row[k])).join(' · ')
  const facet=q=>isQA?(FILMS[q.take].src.sparse?'sparse':'dynamic'):q.cue
  const facetTitle=k=>isQA?(k==='sparse'?t('Point lights','稀疏光点'):t('Dynamic noise','动态噪声')):titleCue(k)
  const cues=(isQA?['dynamic','sparse']:cueList.map(([key])=>key)).filter(key=>ids.some(k=>facet(getId.get(k))===key))
  const selectTitle=isQA?t('Input type','输入类型'):t('Motion cue','运动线索')
  const anyTitle=isQA?t('All inputs','全部输入'):t('All cues','全部能力')
  const pickCue=cues.length>1?'<select id="detail-cue" aria-label="'+selectTitle+'">'+
    opt('',anyTitle)+cues.map(k=>opt(k,facetTitle(k))).join('')+'</select>':''
  $('#drill-title').textContent=name+' · '+panelTitle()+(isQA&&qaView!=='all'?' · '+facetTitle(qaView):'')
  $('#detail-body').innerHTML='<p class="breakdown" aria-live="polite"></p>'+
   '<div class="row drill-controls"><label class="search row"><input id="detail-filter" type="search" aria-label="'+t('Filter by question','按题目筛选')+'" placeholder="'+t('Find a question','搜索题号或场景')+'"></label>'+pickCue+
   '<label><input type="checkbox" id="missed"> '+t('Below full credit','仅看未得满分的题目')+'</label></div>'+
   '<table><thead><tr><th>'+t('Question','题目')+'</th>'+scoreCols.map(x=>'<th>'+x[1]+'</th>').join('')+'</tr></thead><tbody>'+links.join('')+'</tbody></table>'+
   '<p id="detail-empty" class="empty" role="status" hidden>'+t('No questions match these filters.','没有符合这些条件的题目。')+'</p>'
  const rows=all('#detail-body tbody tr')
  const labels=rows.map(tr=>{
   const id=tr.dataset.k,q=getId.get(id)
   return [id,q.title,q.scene,q.take,q.question,shortType(q),promptType(q),titleCue(q.cue),row.examples?.[id]].join(' ').toLowerCase()
  })
  function byCue(key){
   if(!key)return scoreSummary
   const group=new Map()
   for(const id of ids){
    const q=getId.get(id)
    if(facet(q)!==key)continue
    if(!group.has(q.group))group.set(q.group,[])
    group.get(q.group).push(row.items[id])
   }
   const mean=arr=>arr.reduce((a,b)=>a+b,0)/arr.length
   const scores=scoreCols.map((_,i)=>mean([...group.values()].map(items=>mean(items.map(values=>values[i])))))
   if(paired)scores.push(scores[1]-scores[0])
   if(isQA){
    const subset=ids.filter(id=>facet(getId.get(id))===key)
    scores.push(...[0,1,2].map(j=>mean(subset.map(id=>row.evidence[id][j]?100:0))))
   }
   const count=isQA?t(group.size+' scenes',group.size+' 个场景'):t(group.size+(group.size===1?' group':' groups'),group.size+' 组')
   return [facetTitle(key),count,...scores.map((x,i)=>axes[i][1]+' '+nums(x))].join(' · ')
  }
  const find=()=>{
   const term=$('#detail-filter').value.trim().toLowerCase(),key=$('#detail-cue')?.value
   const missed=$('#missed').checked
   let count=0
   rows.forEach((tr,i)=>{
    const k=tr.dataset.k
    tr.hidden=!!((key&&facet(getId.get(k))!==key)||!labels[i].includes(term)||(missed&&row.items[k].every(v=>v>=100)))
    if(!tr.hidden)count++
   })
   $('#detail-body .breakdown').textContent=byCue(key)
   $('#detail-empty').hidden=!!count
   $('#detail-body table').hidden=!count
  }
  $('#detail-filter').oninput=$('#missed').onchange=find
  if($('#detail-cue'))$('#detail-cue').onchange=find
  find()
  $('#drill').showModal()
  $('#drill').scrollTop=0
 }

 function formatAnswer(q){
  const x=q.value
  const jump=(n,txt=n)=>'<button class="seek" data-seek="'+n+'">'+h(txt)+'</button>'
  let explanation='',answer=h(x)
  if(q.format==='frame')answer=jump(x,t('Frame ','第 ')+x+t('',' 帧'))+' · '+(x/60).toFixed(3)+' s'
  else if(q.format==='pose'){
   answer='<pre>'+h(JSON.stringify({R:x.R.map(r=>r.map(y=>+fmt(y))),translation:x.translation.map(y=>+fmt(y))},null,1))+'</pre>'
  }else if(['boxes','path3d','point_track'].includes(q.format)){
   const c=q.context, times=c.frames||c.measurement_frames||c.times.slice(1)
   const heads={boxes:['L','T','R','B'],path3d:['X','Y','Z'],point_track:['X / W','Y / H',t('Visible','可见')]}[q.format]
   const cols=x.map((row,i)=>{
    let frame=jump(times[i])
    if(c.split_at_frame)frame=jump(times[i],'A '+times[i])+' · '+jump(c.split_at_frame+times[i],'B '+(times[i]+c.split_at_frame))
    return '<tr><td>'+frame+'</td>'+row.map(y=>'<td>'+fmt(y)+'</td>').join('')+'</tr>'
   })
   answer='<div class="scroll"><table><thead><tr><th>'+t('Frame','帧')+'</th>'+heads.map(s=>'<th>'+s+'</th>').join('')+'</tr></thead><tbody>'+cols.join('')+'</tbody></table></div>'
   if(q.format==='boxes')explanation='<p class="hint">'+t('Initial box','初始框')+' · '+jump(c.seed_frame,'['+c.seed_box_xyxy.join(', ')+']')+'</p>'
   if(q.format==='path3d')explanation='<p class="hint">'+t('Start','起点')+' · '+jump(0,'['+c.xyz0.map(fmt).join(', ')+']')+' · '+t('See the prompt for the two camera matrices.','两组相机标定见下方完整提示词。')+'</p>'
  }else if(Array.isArray(x))answer='['+x.map(fmt).join(', ')+']'
  const choices=Object.entries(q.options||{})
  const key=t(q.kind==='qa'?'Reference':'Answer',q.kind==='qa'?'参考描述':'参考答案')
  const choiceList=choices.length&&!q.paths?'<div class="answers '+(choices.some(p=>String(p[1]).length>70)?'long':'')+'">'+choices.map(([a,b])=>'<span class="'+(a===x?'right':'')+'"><b>'+h(a)+'</b>'+h(b)+'</span>').join('')+'</div>':''
  return '<p class="prompt">'+h(q.question)+'</p>'+explanation+(!choices.length&&q.kind!=='qa'?'<p class="hint">'+h(q.response)+'</p>':'')+
    choiceList+'<div class="key"><small>'+key+'</small>'+answer+'</div>'+
    (q.facts?'<ul class="facts">'+q.facts.map(s=>'<li>'+h(s)+'</li>').join('')+'</ul>':'')
 }
 function showItem(q,s,focus=false,n){
  if(!q){player.pause();return}
  chosen=q
  $('#id').textContent=q.id;$('#scene-name').textContent=q.title
  $('#clip-type').textContent=[levels[q.tier],q.facet&&titleCue(q.cue),promptType(q)].filter(Boolean).join(' · ')
  const variants=main.filter(x=>x.group===q.group)
  const choices=$('#variants')
  choices.hidden=variants.length<2
  choices.innerHTML='<span>'+t('Variant','变体')+'</span>'+variants.map((v,i)=>'<button data-variant="'+v.id+'" aria-pressed="'+(q.id===v.id)+'">'+(i+1)+'</button>').join('')
  const family=byGroup(motionTasks.filter(x=>x.scene===q.scene&&x.group!==q.group))
  const same=family.filter(x=>x.question===q.question)
  const other=family.filter(x=>x.question!==q.question)
  const related=$('#related')
  related.hidden=!family.length
  related.innerHTML='<h4>'+t('In this scene','同一场景')+'</h4><div class="row">'+[...other,...same].map(x=>'<a href="?q='+encodeURIComponent(x.id)+'#tasks" data-question="'+h(x.id)+'"><code>'+h(x.id)+'</code> '+(same.includes(x)?'':h(shortType(x)))+'</a>').join('')+'</div>'
  $('#question').innerHTML=formatAnswer(q)
  $('#raw').open=false
  $('#prompt').textContent=q.prompt
  $('#prompt').scrollTop=0
  $('#instructions').textContent="Use only the material provided in this request. No tools, functions, code, file access or external resources. Return only the requested answer."
  $('#promptcopy').textContent=t('Copy prompt','复制题面')
  $('#samples').replaceChildren()
  $('#marked').hidden=true
  player.choose(q,s||pref,n===undefined?n:n+(q.time_origin||0))
  pickedRow(focus)
 }
 function samples(){
  const grid=$('#samples'),q=chosen
  if(!q||!$('#raw').open)return
  if(!grid.childElementCount){
   const local=q.indices.map(x=>x-(q.time_origin||0))
   const cuts=FILMS[q.take].cuts||[]
   const cut=i=>cuts.some(b=>q.indices[i-1]<b&&b<=q.indices[i])
   const gaps=local.slice(1).map((x,i)=>cut(i+1)?null:x-local[i]).filter(n=>n!==null).sort((a,b)=>a-b)
   const mid=(gaps[Math.floor(gaps.length/2)]+gaps[Math.floor((gaps.length-1)/2)])/2
   const ms=Math.round(1000*mid/60)
   $('#sample-hint').textContent=t('The player runs at 60 fps. The median gap between model inputs in one shot is '+mid+' frames ('+ms+' ms).',
    '原片每秒 60 帧。同一镜头内，模型相邻两张输入的间隔中位数为 '+mid+' 帧（'+ms+' 毫秒）。')
   const first=local.reduce((p,v,i)=>Math.abs(v-player.frame)<Math.abs(local[p]-player.frame)?i:p,0)
   local.forEach((n,i)=>{
    const el=document.createElement('button');el.type='button'
    el.textContent=n;el.tabIndex=i===first?0:-1
    el.dataset.sample=n
    el.title=t('Image '+(i+1)+' of 64, frame '+n,'第 '+(i+1)+' 张，帧号 '+n)
    if(i)el.title+=cut(i)?t(' · New shot',' · 新镜头'):t(' · '+(n-local[i-1])+' frames later',' · 间隔 '+(n-local[i-1])+' 帧')
    el.setAttribute('aria-label',el.title)
    el.onclick=()=>{
     focusCell(el)
     player.seek(q.indices[i])
     const show=$('#player')
     if(show.getBoundingClientRect().top<0)show.scrollIntoView({block:'nearest'})
    }
    grid.append(el)
   })
  }
  highlightFrame(player.frame)
 }
 function focusCell(el){
  const older=$('#samples button[tabindex="0"]')
  if(older)older.tabIndex=-1
  el.tabIndex=0
 }
 function highlightFrame(n){
  const last=$('#samples button[aria-current]'),cell=$('#samples button[data-sample="'+n+'"]')
  if(last===cell)return
  if(last)last.removeAttribute('aria-current')
  if(cell)cell.setAttribute('aria-current','true')
 }
 $('#raw').ontoggle=samples
 $('#samples').onkeydown=e=>{
  const el=e.target,a=[...el.parentElement.children],n=a.indexOf(el)
  const cols=Number.parseInt(getComputedStyle($('#samples')).getPropertyValue('--samples'))||8
  const idx={ArrowUp:n-cols,ArrowDown:n+cols,ArrowLeft:n-1,ArrowRight:n+1,Home:0,End:a.length-1}[e.key]
  if(!Number.isInteger(idx))return
  e.preventDefault()
  const cell=a[Math.max(0,Math.min(idx,a.length-1))]
  focusCell(cell);cell.focus()
 }
 $('#promptcopy').onclick=async()=>{
  const el=$('#promptcopy'),s=$('#prompt')
  try{
   await navigator.clipboard.writeText(s.textContent)
   el.textContent=t('Copied','已复制')
   setTimeout(()=>el.textContent=t('Copy prompt','复制题面'),1400)
  }catch{
   const range=document.createRange(),sel=window.getSelection()
   range.selectNodeContents(s);sel.removeAllRanges();sel.addRange(range)
   el.textContent=t('Text selected','已选中文字')
  }
 }
 function pickedRow(focus){
  const parent=$('#catalogue')
  for(let a of all('#catalogue .item')){
   const current=chosen?.group===getId.get(a.dataset.id)?.group
   if(current)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current')
   if(!current)continue
   const section=a.closest('.family')
   if(section){
    const img=section.querySelector('img')
    img.src='thumbs/'+chosen.take+'.webp'
    section.querySelector('.openfamily').dataset.id=chosen.id
    section.querySelector('.openfamily').href='?q='+encodeURIComponent(chosen.id)+'#tasks'
   }
   if(focus){
    const node=section||a,here=parent.getBoundingClientRect()
    let rect=node.getBoundingClientRect()
    if(parent.scrollHeight>parent.clientHeight+5){
     if(rect.height>here.height)rect=a.getBoundingClientRect()
     if(rect.top<here.top||rect.bottom>here.bottom)parent.scrollTop+=rect.top-here.top-(here.height-rect.height)/2
    }else if(rect.left<here.left||rect.right>here.right){
     parent.scrollLeft+=rect.left-here.left-(here.width-rect.width)/2
    }
   }
  }
 }
 const variantsPerGroup=new Map()
 for(const q of motionTasks)variantsPerGroup.set(q.group,1+(variantsPerGroup.get(q.group)||0))
 const narrowMenu=matchMedia('(max-width:780px)')
 function groupsHtml(scenes){
  return scenes.flatMap(seq=>narrowMenu.matches&&seq.length>5?
   Array.from({length:Math.ceil(seq.length/4)},(_,i)=>seq.slice(4*i,4*i+4)):[seq]).map(sceneMenu).join('')
 }
 narrowMenu.addEventListener('change',()=>{
  $('#catalogue').innerHTML=groupsHtml(byScene(byGroup(match)));pickedRow(true)
 })
 function sceneMenu(list){
  const q=list[0],multiple=list.length>1
  const image='<img loading="lazy" width="72" height="43" alt="" src="thumbs/'+h(q.take)+'.webp">'
  const variant=x=>variantsPerGroup.get(x.group)>1?' ×'+variantsPerGroup.get(x.group):''
  if(!multiple)return '<button class="item" data-id="'+h(q.id)+'">'+image+'<span><b>'+h(q.title)+'</b><small><code>'+h(q.id)+'</code> · '+h(promptType(q))+variant(q)+'</small></span></button>'
  const single=new Set(list.map(x=>x.question)).size===1
  const cap=single?promptType(q):t(list.length+' questions',list.length+' 组题')
  const row=x=>'<button class="item linkitem" data-id="'+h(x.id)+'" aria-label="'+h(q.title+' · '+x.id+' · '+shortType(x))+'" title="'+h(x.question)+'"><code>'+h(x.id)+'</code>'+
    (single?'':'<span>'+h(shortType(x))+'</span>')+(variant(x)?'<small>'+variant(x)+'</small>':'')+'</button>'
  return '<section class="family '+(single?'same':'multi')+'" style="--family-height:'+ (53+33*(single?Math.ceil(list.length/4):list.length))+'px" aria-label="'+h(q.title)+'"><a href="?q='+encodeURIComponent(q.id)+'#tasks" tabindex="-1" class="openfamily" data-id="'+h(q.id)+'">'+
      image+'<span><b>'+h(q.title)+'</b><small>'+h(cap)+'</small></span></a><div class="groupitems">'+list.map(row).join('')+'</div></section>'
 }
 const filter=()=>{
  const query=$('#search').value.trim().toLowerCase(),cue=$('#cue').value,level=$('#level').value
  return pool[set].filter(q=>{
   if(cue&&cue!==q.cue||level&&level!==q.tier)return false
   const text=[q.id,q.scene,q.take,q.title,q.category,q.facet?.[0],q.facet?.[1],q.question,shortType(q),promptType(q),titleCue(q.cue),levels[q.tier],q.track].join(' ').toLowerCase()
   return !query||text.includes(query)
  })
 }
 function reset(){for(const k of ['#search','#cue','#level'])$(k).value=''}
 const defaults={all:'M18',skeleton:'B28',camera:'CAM-055',qa:'DESC-U05'}
 function showList(id,n){
  match=filter()
  const q=match.find(o=>o.id===id)||match[0]
  picked(all('[data-set]'),b=>set===b.dataset.set)
  $('#cue').hidden=set==='camera'||set==='qa';$('#level').hidden=set==='camera'
  $('.filters').hidden=set==='camera';$('.catalog').classList.toggle('nofilters',set==='camera')
  const count=groups(match),scenes=byScene(byGroup(match))
  const families=scenes.length
  $('#total').textContent=t(families+(families===1?' scene':' scenes'),families+' 个场景')+
   (set==='qa'?'':t(' · '+count+(count===1?' group':' groups'),' · '+count+' 组'))+
   (count!==match.length?t(' · '+match.length+' inputs',' · '+match.length+' 份'):'')
  $('#catalogue').innerHTML=groupsHtml(scenes)
  $('#detail').hidden=!q;$('#miss').hidden=!!q
  $('#reset').hidden=match.length===pool[set].length
  if(!q){chosen=null;player.pause();return}
  if(chosen!==q||n!==undefined||pref!==player.view&&q.track!=='points')showItem(q,pref,true,n)
  else pickedRow(true)
 }
 function chooseSet(k,id='',cue=''){
  set=oneOf(k,pool,'all');reset()
  $('#cue').value=cue;showList(id||(cue?null:defaults[set]))
 }
 function url(section,push=false){
  const u=new URL(location.href)
  const params=new URLSearchParams()
  if(zh)params.set('lang','zh')
  if(section==='results'){
   if(board!=='overall')params.set('board',board)
   if(board==='effort')reasoning.store(params)
   if(board==='ablation')ablation.store(params)
   if(board==='qa'&&qaView!=='all')params.set('input',qaView)
   if(board==='overall'&&split==='skeleton')params.set('part','skeleton')
  }
  if(section==='tasks'){
   if(set!=='all')params.set('set',set)
   for(let [key,sel]of [['cue','#cue'],['tier','#level'],['s','#search']])if($(sel).value)params.set(key,$(sel).value)
   if(chosen)params.set('q',chosen.id)
   if(player.view&&player.view!=='dynamic'&&player.view!=='sparse')params.set('view',player.view)
  }
  u.search=params.toString();u.hash=section
  try{history[push?'pushState':'replaceState']({},'',u)}catch(e){}
  return u
 }
 function go(section){const el=document.getElementById(section);if(el)el.scrollIntoView({block:'start'})}
 function readUrl(){
  const p=args(),hash=location.hash.slice(1)
  board=['effort','ablation'].includes(hash)?hash:oneOf(p.get('board'),{overall:0,effort:0,ablation:0,background:0,camera:0,qa:0},'overall')
  qaView=board==='qa'?oneOf(p.get('input'),{dynamic:1,sparse:1},'all'):'all'
  split=p.get('part')==='skeleton'?'skeleton':'all'
  sort=null;reverse=false;showBoard()
  const tryId=p.get('q')||p.get('task')||p.get('id')||hash.replace(/^basic-(\d+)$/i,'B$1').replace(/^mid-(\d+)$/i,'M$1').replace(/^q-(\d+)$/i,'Q$1').replace(/^scene-/i,'')
  let id=String(tryId||'').toUpperCase()
  id=id.replace(/^Q(\d{1,3})$/,(_,x)=>'Q'+x.padStart(3,'0')).replace(/^([BM])(\d)$/,(_,y,x)=>y+'0'+x)
  id=({Q024:'B07',Q023:'B08',Q025:'B09',Q026:'B10',Q049:'B23',Q048:'B24',Q047:'B25',Q050:'B26'})[id]||id
  if(/^Q[0-9]{3}$/.test(id)){
   if(getId.has('CAM-'+id.slice(1)))id='CAM-'+id.slice(1)
   const more=id+'-'+p.get('take')
   if(getId.has(more))id=more
  }
  if(!getId.has(id)&&getId.has('DESC-'+id))id='DESC-'+id
  if(!getId.has(id)&&p.get('take')&&!/^\d+$/.test(p.get('take')))id=motionTasks.find(q=>q.take===p.get('take'))?.id
  set=oneOf(p.get('set'),pool,'all')
  const q=getId.get(id)
  if(q&&!pool[set].includes(q))set=q.kind==='qa'?'qa':q.kind==='camera'?'camera':'all'
  reset()
  if(!['camera','qa'].includes(set)&&cueList.some(x=>x[0]===p.get('cue')))$('#cue').value=q?.cue||p.get('cue')
  if(set!=='camera'&&Object.hasOwn(levels,p.get('tier')))$('#level').value=p.get('tier')
  $('#search').value=p.get('s')||''
  pref=oneOf(p.get('view')||p.get('bg'),{dynamic:0,rgb:0,fixed:0},'dynamic')
  const time=p.get('f')
  showList(q?.id||(!p.has('cue')?defaults[set]:''),time!==null&&/^\d+$/.test(time)?Number(time):undefined)
  if(p.get('compare')==='video'&&board==='overall'&&hash==='results')videoDialog(splitKey())
  if(['effort','ablation'].includes(hash))requestAnimationFrame(()=>go('results'))
  else if(['results','tasks','map','studies','methods'].includes(hash))requestAnimationFrame(()=>go(hash))
  else if(q||p.has('set')||p.has('cue')||['scenes','animated','basic'].includes(hash))requestAnimationFrame(()=>go('tasks'))
  else if(['mesh','recon','reconstruction'].includes(hash)||hash.startsWith('rebuild-'))requestAnimationFrame(()=>go('studies'))
  else if(['overview','inventory','index','taxonomy'].includes(hash))requestAnimationFrame(()=>go('map'))
  else if(['protocol','evaluation','metrics'].includes(hash))requestAnimationFrame(()=>go('methods'))
 }
 function switchBoard(key,newSplit){
  board=key;split=newSplit;sort=null;reverse=false
  showBoard();url('results',true)
 }
 $('#search').oninput=$('#cue').onchange=$('#level').onchange=()=>{
  showList(chosen?.id);url('tasks')
 }
 $('#reset').onclick=()=>{chooseSet(set,chosen?.id);url('tasks')}
 $('#miss button').onclick=()=>{chooseSet('all');url('tasks')}
 $('#film').onclick=()=>{
  const film=$('#movie video');player.pause();$('#movie').showModal()
  if(!film.hasAttribute('src'))film.src=film.dataset.src
  film.play().catch(()=>{})
 }
 $('#movie').onclose=()=>$('#movie video').pause()
 for(const d of all('dialog'))d.addEventListener('click',e=>{if(e.target===d&&d.open){
   let r=d.getBoundingClientRect()
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()
 }})
 document.addEventListener('click',async e=>{
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
  const a=e.target.closest('button,a,[data-drill]')
  if(!a)return
  const d=a.dataset
  if('close'in d){a.closest('dialog').close();return}
  if(d.board){if(d.board!=='qa')qaView='all';switchBoard(d.board,split);return}
  if(d.qa){qaView=d.qa;switchBoard('qa',split);return}
  if(d.part){switchBoard('overall',d.part);return}
  if(d.sort){
   const prev=sort||info().axes[0][0]
   reverse=prev===d.sort?!reverse:false
   sort=d.sort;showBoard()
   $('#board [aria-sort] button')?.focus({preventScroll:true})
   return
  }
  if(a.closest('[data-drill]')){showDrill(a.closest('[data-drill]').dataset.drill);return}
  if(d.copy){
   const u=url('tasks');u.searchParams.set('f',player.frame)
   const target=a.querySelector('span')
   try{await navigator.clipboard.writeText(u.href);const label=target.textContent;target.textContent=t('Copied','已复制');setTimeout(()=>target.textContent=label,1250)}
   catch{window.prompt(t('Question URL','题目链接'),u.href)}
   return
  }
  if(d.seek){player.markFrame(Number(d.seek));if($('#player').getBoundingClientRect().top<0)go('player');return}
  if(d.go||d.set||d.cue||d.question){
   e.preventDefault()
   const prior=$('#drill').open
   if(prior)$('#drill').close()
   const q=getId.get(d.question)
   const group=d.go||d.set||(d.cue==='camera'?'camera':null)||(q?.kind==='qa'?'qa':q?.kind==='camera'?'camera':prior&&splitKey()==='skeleton'?'skeleton':'all')
   pref='dynamic';chooseSet(group,d.question,group==='camera'?'':d.cue||'')
   url('tasks',true)
   if(!d.set)go('tasks')
   return
  }
  if(d.id||d.variant){
   e.preventDefault()
   if(d.variant&&!match.some(q=>q.id===d.variant)){reset();showList(d.variant)}
   else showItem(getId.get(d.variant||d.id),pref,true)
   url('tasks')
   if(d.variant)$('#variants [aria-pressed="true"]')?.focus({preventScroll:true})
   return
  }
  if(a.matches('nav a[href^="#"],.board-foot a[href^="#"]')){
   e.preventDefault()
   const where=a.hash.slice(1)
   url(where,true);go(where)
  }
 })
 $('#drill').addEventListener('close',()=>{
  if(args().get('compare')==='video'&&location.hash==='#results'&&!$('#drill').open)url('results')
 })
 window.addEventListener('popstate',()=>{for(const d of all('dialog[open]'))d.close();readUrl()})
 buildMap();readUrl()
})()
