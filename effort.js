function mountReasoning(root, zh, changed) {
  // One matched run of v50 Skeleton. Each group contributes its mean credit.
  // The 480 aligned API requests, including zeros, are in effort-inputs.csv.
  const data = {"frames":[{"score":42.5,"ci":[30.83333333,55.0],"median":0.0,"mean":1.63333333,"zero":56},{"score":39.16666667,"ci":[26.66666667,52.5],"median":17.5,"mean":25.03333333,"zero":2},{"score":46.66666667,"ci":[34.16666667,59.16666667],"median":406.5,"mean":599.13333333,"zero":1},{"score":48.33333333,"ci":[37.47916667,60.0],"median":4335.5,"mean":4199.53333333,"zero":0}],"video":[{"score":45.0,"ci":[31.66666667,57.5],"median":0.0,"mean":0,"zero":60},{"score":51.66666667,"ci":[38.33333333,65.0],"median":10.0,"mean":18.66666667,"zero":7},{"score":46.66666667,"ci":[35.83333333,57.5],"median":77.0,"mean":231.81666667,"zero":2},{"score":47.5,"ci":[34.16666667,60.83333333],"median":425.0,"mean":1060.98333333,"zero":0}],"difference":[[-9.16666667,14.16666667],[-1.66666667,27.5],[-11.66666667,12.5],[-17.5,15.83333333]]}
  const levels = ['low','medium','high','xhigh']
  const tr = (en, cn) => zh ? cn : en
  const ink = '#121b25', quiet = '#586370', blue = '#204fdc', green = '#007762'
  const routes = [
    {key:'frames', name:tr('64 frames','64 帧'), color:blue},
    {key:'video', name:tr('Native video','原生视频'), color:green}
  ]
  const name = 'GPT 6.3 Astra'
  const sample = tr('Skeleton · 30 groups · 60 inputs', '小卷 · 30 组题 · 60 份输入')
  const scoreTitle = tr('Score', '得分')
  const tokenTitle = tr('Reasoning tokens', '推理 token 数')
  const medianLabel = tr('Median', '中位数')
  const meanLabel = tr('Mean', '均值')
  const fmt = (n,key) => key === 'score' ? n.toFixed(2) :
    n.toLocaleString('en-US', {maximumFractionDigits:1})
  const find = selector => root.querySelector(selector)
  let stat = 'median', interval = false, pinned = null
  const mark = (key,x,y,size=5,legend=false) => {
    const circle=key==='frames'
    const color=circle?blue:green
    const dash=circle?'':' stroke-dasharray="5 4"'
    const cue=legend?`<path d="M${x-14} ${y}h28" stroke="${color}" stroke-width="2"${dash}/>`:''
    return cue+(circle ?
      `<circle cx="${x}" cy="${y}" r="${size}" fill="${color}" stroke="white" stroke-width="1.5"/>` :
      `<rect x="${x-size}" y="${y-size}" width="${2*size}" height="${2*size}" rx="1" fill="white" stroke="${color}" stroke-width="2.4"/>`)
  }
  const keyIcon = k => `<svg aria-hidden="true" width="30" height="16" viewBox="0 0 30 16">${mark(k,15,8,4.4,true)}</svg>`
  const intro = tr(
    'One API request per input and setting. The output cap was 65,536 tokens throughout. The model received 64 ordered PNGs or one native video read with compression off.',
    '每档对每份输入发起一次 API 请求，输出上限统一为 65,536 token。图片组一次接收 64 张有序 PNG，原生视频组只读一次视频，关闭压缩。')
  const scoring = tr(
    'Each of the 30 groups counts equally. Ten groups contain four variants each. Scores use their mean. Token counts come from the 60 individual requests, including zeros. The token axis uses log₁₀(1 + tokens).',
    '30 组题等权，其中 10 组各有 4 个变体，先在组内取平均。推理 token 按 60 次请求的实际回执统计，包含零值。纵轴用 log₁₀(1 + token 数) 显示。')
  const uncertainty = tr(
    'The 95% intervals use 20,000 paired resamples of groups within each scene tier. They describe variation across groups in this one run. These scores are separate from Overall.',
    '在每个场景层级内对题组配对重采样 20,000 次，得到 95% 区间。区间反映这一轮题组间的差异。本实验单独计分，不影响总榜。')
  const link = zh?'?lang=zh&amp;set=skeleton#tasks':'?set=skeleton#tasks'
  root.innerHTML=`
   <div class="re-head">
    <div><strong>${name}</strong><a href="${link}" data-go="skeleton">${sample}</a></div>
    <div class="re-key">${routes.map(r=>`<span>${keyIcon(r.key)}${r.name}</span>`).join('')}</div>
   </div>
   <figure aria-label="${tr('Score and reasoning tokens by effort','各档推理强度的得分和实际 token 用量')}">
    <div class="re-panels">
     <div class="re-panel">
      <div class="re-headline"><h3>${scoreTitle}<small>${tr('out of 100','满分 100')}</small></h3>
       <label><input type="checkbox" id="re-ci">${tr('95% interval','95% 区间')}</label>
      </div>
      <div class="re-plot" data-kind="score"></div>
     </div>
     <div class="re-panel">
      <div class="re-headline"><h3>${tokenTitle}<small>${tr('log scale','对数刻度')}</small></h3>
       <div class="re-stat" role="group" aria-label="${tr('Tokens per request','单次请求的 token 数')}">
        <button type="button" data-stat="median">${medianLabel}</button><button type="button" data-stat="mean">${meanLabel}</button>
       </div>
      </div>
      <div class="re-plot" data-kind="tokens"></div>
     </div>
    </div>
    <figcaption id="re-observation" aria-live="polite" aria-atomic="true"></figcaption>
   </figure>
   <div class="re-foot">
    <button type="button" id="re-method" aria-controls="re-notes" aria-expanded="false">${tr('How we measured','实验设置与计分')}</button>
    <div>
     <button type="button" id="re-svg">${tr('Chart SVG','图表 SVG')}</button>
     <a href="effort.csv" download>${tr('Results CSV','汇总 CSV')}</a>
     <a href="effort-inputs.csv" download>${tr('Per-input CSV','逐题 CSV')}</a>
    </div>
   </div>
   <div id="re-notes" hidden><p>${intro}</p><p>${scoring}</p><p>${uncertainty}</p></div>`

  const plots = [...root.querySelectorAll('.re-plot')]
  const checkbox = find('#re-ci')
  const method = find('#re-method')
  method.onclick = () => {
    const body=find('#re-notes')
    body.hidden=!body.hidden
    method.setAttribute('aria-expanded',String(!body.hidden))
  }
  const text = (x,y,s,size=13,fill=quiet,weight=500,anchor='middle') =>
    `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${s}</text>`
  const log = n => Math.log10(1+n)
  const svgStyle = 'font-family:DM,system-ui,-apple-system,PingFang SC,Microsoft YaHei,sans-serif;font-variant-numeric:tabular-nums'


  // Both panels reserve the same width for the scale. Every value sits
  // directly under its point, with the active effort linked across panels.
  const margin = 38
  function draw(key,width,height) {
    const isScore=key==='score'
    const ticks=isScore?[20,30,40,50,60,70]:[0,10,100,1000,10000]
    const step=(width-margin)/4
    const x=i=>margin+step*(i+.5)
    const y=n=>14+height*(1-(isScore?(n-20)/50:log(n)/log(10000)))
    const path=(series,f)=>series.map((v,i)=>`${x(i)},${y(f(v))}`).join(' ')
    const small=width<414
    const baseline=y(ticks[0])
    let drawing=''
    for (const tick of ticks) {
      const at=y(tick)
      const v=tick>=1000?(tick/1000)+'k':tick
      drawing+=text(margin-9,at+4,v,small?11:12,quiet,480,'end')
      drawing+=`<path d="M${margin} ${at}H${width}" stroke="${tick===ticks[0]?'#b2bbc5':'#dce1e6'}"/>`
    }
    for (const [i,label] of levels.entries()) {
      drawing+=`<path d="M${x(i)} 14V${baseline}" stroke="#dadfe5" stroke-dasharray="2 4"/>`
      drawing+=text(x(i),baseline+24,label,small?12:14,quiet,560)
    }
    if (isScore && interval) {
      for(const r of routes){
        const series=data[r.key]
        const area=path(series,v=>v.ci[0])+' '+path(series,v=>v.ci[1]).split(' ').reverse().join(' ')
        drawing+=`<polygon points="${area}" fill="${r.color}" fill-opacity=".10"/>`
      }
    }
    for(const r of routes){
      drawing+=`<polyline points="${path(data[r.key],v=>v[key])}" fill="none" stroke="${r.color}" stroke-width="2.6" stroke-linejoin="round" ${r.key==='video'?'stroke-dasharray="7 5"':''}/>`
    }
    for(const i of levels.keys()){
      const f=y(data.frames[i][key]), v=y(data.video[i][key])
      // Concentric markers preserve both routes when values coincide.
      const near=Math.abs(f-v)<12
      drawing+=mark('video',x(i),v,near?6.5:5)
      drawing+=mark('frames',x(i),f,near?4.7:5.7)
    }
    drawing+=`<path d="M0 ${baseline+35}H${width}" stroke="#dce1e6"/>`
    for (const [j,r] of routes.entries()){
      const line=baseline+56+26*j
      drawing+=mark(r.key,17,line-5,4.5,true)
      for(const i of levels.keys()){
        drawing+=text(x(i),line,fmt(data[r.key][i][key],key),small?13.5:16,r.color,620)
      }
    }
    return drawing
  }
  const tokenStat = () => stat==='median'?medianLabel:meanLabel
  function observation(i) {
    const f=data.frames[i], v=data.video[i]
    const a=fmt(f[stat],stat), b=fmt(v[stat],stat)
    const noun=stat==='median'?tr('Median','中位数'):tr('Mean','均值')
    const ratio=v[stat]?(f[stat]/v[stat]).toFixed(1):null
    const gap=Math.abs(f.score-v.score).toFixed(2)
    if(i===0) return tr(
      `The API reported zero reasoning tokens in ${f.zero} of 60 frame requests and all ${v.zero} video requests.`,
      `64 帧有 ${f.zero} 次、原生视频有 ${v.zero} 次请求的推理 token 为零。每种输入各测 60 次。`)
    if(i===1) return tr(
      `Native video scored ${gap} points higher in this run. ${noun} reasoning tokens per request were ${b} for video and ${a} for frames.`,
      `这轮原生视频高出 ${gap} 分。单次请求的推理 token ${noun}为原生视频 ${b}、64 帧 ${a}。`)
    if(i===2) return tr(
      `Both scored ${fmt(v.score,'score')}. ${noun} reasoning tokens per request were ${ratio}× as high for 64 frames (${a}) as for native video (${b}).`,
      `两种输入均得 ${fmt(v.score,'score')} 分。64 帧的单次推理 token ${noun}为 ${a}，是原生视频（${b}）的 ${ratio} 倍。`)
    return tr(
      `64 frames scored ${gap} points higher. ${noun} reasoning tokens per request were ${a} for frames and ${b} for video, a ${ratio}× ratio.`,
      `64 帧高出 ${gap} 分。单次推理 token ${noun}为 64 帧 ${a}、原生视频 ${b}，前者是后者的 ${ratio} 倍。`)
  }
  function paired(i) {
    const sign=x=>(x>0?'+':'')+x.toFixed(2)
    const [a,b]=data.difference[i]
    const diff=sign(data.video[i].score-data.frames[i].score)
    return tr(`Video minus frames ${diff} points · Paired 95% interval [${sign(a)}, ${sign(b)}]`,
              `原生视频减 64 帧为 ${diff} 分，配对差值的 95% 区间为 [${sign(a)}, ${sign(b)}]。`)
  }
  function highlight(i) {
    const active=i??pinned
    const shown=active??2
    root.querySelectorAll('[data-point]').forEach(b=>{
      b.classList.toggle('is-active',active===+b.dataset.point)
      b.setAttribute('aria-pressed',String(pinned===+b.dataset.point))
    })
    const note=find('#re-observation')
    const label=levels[shown]
    const copy=observation(shown)+(interval?`<small>${paired(shown)}</small>`:'')
    if (note.dataset.copy!==copy) {
      note.dataset.copy=copy
      note.innerHTML=`<strong>${label}</strong><span>${copy}</span>`
    }
  }
  function render(plot) {
    const w=plot.clientWidth
    if(w<=margin) return
    const height=w<415?142:w<490?166:207
    const key=plot.dataset.kind==='score'?'score':stat
    const svg=plot.querySelector('svg')
    const h=height+108
    svg.setAttribute('viewBox',`0 0 ${w} ${h}`)
    svg.setAttribute('height',h)
    svg.innerHTML=draw(key,w,height)
    plot.querySelectorAll('[data-point]').forEach(b=>{
      const i=+b.dataset.point
      const ci=key==='score' && interval
      const labels=routes.map(r=>{
        const v=data[r.key][i]
        let s=r.name+' '+fmt(v[key],key)
        if(ci)s+=' ('+v.ci.map(n=>fmt(n,key)).join('–')+')'
        return s
      })
      b.setAttribute('aria-label',[levels[i],key==='score'?scoreTitle:tokenStat()+' · '+tokenTitle,...labels].join(', '))
    })
  }
  const observer=new ResizeObserver(entries=>{
    for(const {target} of entries) render(target)
  })
  for(const plot of plots){
    plot.innerHTML=`<svg aria-hidden="true" style="${svgStyle}" width="100%"></svg>
      <div class="re-columns" style="left:${margin}px">${levels.map((_,i)=>`<button type="button" data-point="${i}"></button>`).join('')}</div>`
    const buttons=[...plot.querySelectorAll('[data-point]')]
    buttons.forEach((b,i)=>{
      b.onpointerenter=e=>{if(e.pointerType!=='touch') highlight(i)}
      b.onfocus=()=>highlight(i)
      b.onblur=()=>highlight(null)
      b.onclick=()=>{pinned=pinned===i?null:i;highlight(pinned)}
      b.onkeydown=e=>{
        if(e.key==='Escape'){pinned=null;highlight(null)}
        if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
          e.preventDefault()
          buttons[(i+(e.key==='ArrowLeft'?3:1))%4].focus()
        }
      }
    })
    plot.onpointerleave=()=>highlight(null)
    observer.observe(plot)
  }


  // The standalone plot has no external fonts, scripts, links, or private data.
  function graphic() {
    const heading=tr('GPT 6.3 Astra · Reasoning effort','GPT 6.3 Astra · 推理强度消融')
    const strip=tr('NoisyBench · Skeleton · 30 groups · 60 inputs','NoisyBench · 小卷 · 30 组题 · 60 份输入')
    const label=tr('Tokens per request','每次请求的推理 token 数')
    const source=tr('One matched run. Each group counts equally. The token axis uses log₁₀(1 + tokens).',
      '每个条件复测一轮，30 个题组等权计分。推理用量包含零值，按 log₁₀(1 + token 数) 显示。')
    const ciNote=tr('Shading shows 95% intervals from 20,000 paired group resamples.','阴影显示按题组配对重采样 20,000 次得到的 95% 区间。')
    const labelLeft=tr('Score out of 100','得分 · 满分 100')
    const labelRight=label+' · '+tokenStat()
    const h=interval?590:562
    const common=(x,y,s)=>text(x,y,s,15,quiet,480,'start')
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 ${h}" width="1200" height="${h}" style="${svgStyle}">
      <title>${heading}</title><desc>${strip}. ${source}</desc>
      <rect width="1200" height="${h}" fill="#fcfcfa"/>
      ${text(32,45,heading,29,ink,650,'start')}${common(32,75,strip)}
      ${mark('frames',914,42,5,true)}${text(936,48,routes[0].name,16,ink,570,'start')}
      ${mark('video',1042,42,5,true)}${text(1065,48,routes[1].name,16,ink,570,'start')}
      <path d="M32 100H1168M32 503H1168" stroke="#a7afb9"/>
      ${text(32,140,labelLeft,21,ink,600,'start')}${text(628,140,labelRight,21,ink,600,'start')}
      <g transform="translate(32 160)">${draw('score',540,220)}</g>
      <g transform="translate(628 160)">${draw(stat,540,220)}</g>
      ${common(32,537,source)}${interval?common(32,562,ciNote):''}</svg>`
  }
  find('#re-svg').onclick=()=>{
    const a=document.createElement('a')
    const src=new Blob([graphic()],{type:'image/svg+xml;charset=utf-8'})
    a.href=URL.createObjectURL(src)
    a.download='NoisyBench-Astra-effort-'+stat+(interval?'-ci':'')+tr('-en','-zh')+'.svg'
    document.body.append(a);a.click();a.remove()
    setTimeout(()=>URL.revokeObjectURL(a.href),10000)
  }
  function update(){
    checkbox.checked=interval
    root.querySelectorAll('[data-stat]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.stat===stat)))
    for(const plot of plots)render(plot)
    highlight(pinned)
  }
  checkbox.onchange=()=>{interval=checkbox.checked;update();changed()}
  root.querySelectorAll('[data-stat]').forEach(b=>b.onclick=()=>{stat=b.dataset.stat;update();changed()})
  return {
    restore(params){
      stat=params.get('tokens')==='mean'?'mean':'median'
      interval=params.get('ci')==='1'
      pinned=null
      update()
    },
    store(params){
      if(stat==='mean')params.set('tokens','mean')
      if(interval)params.set('ci','1')
    }
  }

}
