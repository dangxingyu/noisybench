// Original video_read frames, replayed byte for byte in six image conditions.
// Each metric is [reference, comparison, paired difference, low, high].
// The public input table has 420 requests. Each contrast uses the same 30 groups.
function mountAblation(root, zh, changed) {
  const {effects,settings} = {
  "effects": [
    {
      "id": "number",
      "tokens": [
        4393.9,
        4444.76666667,
        50.86666667,
        -337.57791667,
        447.46270833
      ],
      "score": [
        57.91666667,
        50.41666667,
        -7.5,
        -17.5,
        1.25
      ]
    },
    {
      "id": "position",
      "tokens": [
        2545.62777778,
        5812.31111111,
        3266.68333333,
        2589.49402778,
        4082.43916667
      ],
      "score": [
        51.94444444,
        53.88888889,
        1.94444444,
        -3.88888889,
        8.05555556
      ]
    },
    {
      "id": "route",
      "tokens": [
        2141.71666667,
        1496.25,
        -645.46666667,
        -1097.03958333,
        -177.71541667
      ],
      "score": [
        48.33333333,
        49.16666667,
        0.83333333,
        -11.66666667,
        13.33333333
      ]
    }
  ],
  "settings": [
    {
      "arm": "video",
      "tokens": 1496.25,
      "score": 49.16666667,
      "correct": 23
    },
    {
      "arm": "bare_first",
      "tokens": 2141.71666667,
      "score": 48.33333333,
      "correct": 22
    },
    {
      "arm": "bare_last",
      "tokens": 5254.76666667,
      "score": 52.5,
      "correct": 30
    },
    {
      "arm": "masked_first",
      "tokens": 2699.63333333,
      "score": 56.66666667,
      "correct": 29
    },
    {
      "arm": "masked_last",
      "tokens": 6088.16666667,
      "score": 59.16666667,
      "correct": 29
    },
    {
      "arm": "numbered_first",
      "tokens": 2795.53333333,
      "score": 50.83333333,
      "correct": 25
    },
    {
      "arm": "numbered_last",
      "tokens": 6094.0,
      "score": 50.0,
      "correct": 27
    }
  ]
}
  const t = (en,cn) => zh ? cn : en
  const find = selector => root.querySelector(selector)
  const names = {
    number:[t('Frame numbering','帧编号'),t('Numbered vs. masked','显示编号与遮去编号')],
    position:[t('Question position','问题位置'),t('After vs. before frames','问题放在帧后与帧前')],
    route:['video_read',t('Native vs. bare frames','原生读片与直接给帧')]
  }
  const tags = {video:'video_read',bare:t('Bare frames','无标签图片'),
    masked:t('Masked labels','遮去编号'),numbered:t('Numbered labels','显示编号')}
  const pos = [t('Before','帧前'),t('After','帧后')]
  const blue='#1d51c7', green='#007662', ink='#121b25', quiet='#536170', grid='#dce1e6'
  const title=t('Same frames, different inputs','同一批帧，不同输入方式')
  const model='GPT 6.3 Astra · xhigh'
  const sample=t('Skeleton · 30 groups · 60 inputs','小卷 · 30 组题 · 60 份输入')
  const emphasis=t('Astra used 2.28× as many reasoning tokens with the question last.','问题放在帧后时，Astra 平均用了先问时 2.28 倍的推理 token。')
  const reading=t('The score rose by 1.94 points. All three intervals for score changes include zero.',
    '本轮得分高 1.94 分。三项得分差的区间均包含零。')
  const routeNote=t('Both routes put the question first. The video comparison includes native timestamps, tool formatting and server processing. The effect of the call alone cannot be isolated.',
    '两组都先收到问题。原生读片同时涉及时间戳、工具格式和服务端处理，无法单独归因于调用动作。')
  const metrics=['tokens','score']
  const colors=[blue,green]
  const format=(n,score,signed=false)=>{
    const d=score?2:0
    const s=Math.abs(n).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d})
    return (n<0?'−':signed&&n>0?'+':'')+s
  }
  const label=m=>m===0?t('Reasoning tokens','推理 token 数'):t('Score','得分')
  const legend=(m,avg)=>m===0?t('per request','每次请求'):avg?t('out of 100','满分 100'):t('points','分')
  const path=zh?'?lang=zh&amp;set=skeleton#tasks':'?set=skeleton#tasks'
  const links=[
    ['ablation.csv?v=7cd00e9ac00e98',t('Effects CSV','对照 CSV')],
    ['ablation-inputs.csv?v=3aa8bcbf6fe1d3',t('Per-input CSV','逐题 CSV')]
  ]
  function rawRows(){
    return settings.map(({arm,tokens,score,correct})=>{
      const [tag,question]=arm.split('_')
      return `<tr><th scope="row">${tags[tag]}</th><td>${pos[+(question==='last')]}</td><td>${format(tokens,false)}</td><td>${format(score,true)}</td><td>${correct}/60</td></tr>`
    }).join('')
  }
  root.innerHTML=`
    <div class="re-head">
     <div><strong>${model}</strong><a href="${path}" data-go="skeleton">${sample}</a><span class="ab-match">${t('3,863 pixel-matched frames','3,863 帧逐像素一致')}</span></div>
     <div class="re-stat" role="group" aria-label="${t('Chart values','图表数值')}">
       <button type="button" data-plot="change">${t('Differences','差值')}</button>
       <button type="button" data-plot="means">${t('Means','均值')}</button>
     </div>
    </div>
    <figure aria-label="${title}">
      <div class="ab-plot"></div>
      <figcaption><strong>${emphasis}</strong> ${reading}</figcaption>
    </figure>
    <div class="re-foot">
      <div>
       <button type="button" aria-expanded="false" aria-controls="ab-table">${t('All 7 settings','全部 7 组结果')}</button>
       <button type="button" aria-expanded="false" aria-controls="ab-method">${t('Method','实验方法')}</button>
      </div>
      <div><button type="button" id="ab-svg">${t('Save SVG','下载 SVG')}</button>
       ${links.map(([url,l])=>`<a href="${url}" download>${l}</a>`).join('')}
      </div>
    </div>
    <div id="ab-table" hidden>
      <table>
       <caption>${t('All seven conditions. Scores weight groups equally. Each token mean uses 60 requests.', '七种输入设置，得分按题组等权计算，推理量取每组设置 60 次请求的均值。')}</caption>
       <thead><tr>${[t('Input','输入'),t('Question','问题'),t('Tokens','推理量'),t('Score','得分'),t('Correct','答对')].map(s=>`<th scope="col">${s}</th>`).join('')}</tr></thead>
       <tbody>${rawRows()}</tbody>
      </table>
    </div>
    <div id="ab-method" hidden>
      <section><h4>${t('Identical frames','相同画面')}</h4>
       <p>${t('One video_read per clip, compression off. All six image conditions replayed the returned PNGs in order. We verified all 3,863 frames pixel by pixel. There were 37 clips with 64 frames and 23 with 65.',
       '每段视频调用一次 video_read，关闭压缩。六种图片设置都按原序输入它返回的 PNG。37 段各 64 帧，23 段各 65 帧，全部 3,863 帧均已逐像素核对。')}</p>
       <p>${t('One request per input and setting, with a 65,536-token output cap. We used the reasoning count for the whole response. No retries or truncated answers.',
       '每份输入、每种设置各请求一次，输出上限 65,536 token。推理量来自整份响应的用量统计。没有重试或截断。')}</p></section>
      <section><h4>${t('What changed','对照方式')}</h4>
       <p>${t('Numbering changes only the number in each label and filename, averaged over both question positions. Moving the question is averaged over bare, masked and numbered frames. Both tests keep input token counts matched within each pair.',
       '帧编号只改变标签和文件名中的编号，取两种问题位置的均值。问题位置取无标签、遮去编号和显示编号三种设置的均值。这两项对照中，配对请求的输入 token 数逐一相等。')}</p>
       <p>${routeNote}</p></section>
      <section><h4>${t('How to read the intervals','区间与计分')}</h4>
       <p>${t('Scores weight the 30 groups equally, averaging four variants within each detailed group. Token means weight all 60 inputs equally. Differences use unrounded values. Whiskers show unadjusted 95% intervals from 20,000 paired bootstrap samples of groups, stratified by tier.',
       '得分按 30 个题组等权，完整场景各组先取 4 个变体的均值。推理量按 60 份输入等权。先算差再取整。图中为未经多重校正的 95% 区间，按层级对题组配对重采样 20,000 次。')}</p>
       <p>${t('Across six paired sign-flip tests, only the token change from moving the question remained significant after Holm correction. For video_read on tokens, adjusted p = 0.059.',
       '六项题组配对符号翻转检验经 Holm 校正后，只有问题位置对推理量的影响通过 0.05 阈值。原生读片的推理量差异校正后 p = 0.059。')}</p></section>
    </div>`


  let means=false
  const text=(x,y,str,size=13,color=quiet,weight=450,align='start')=>
    `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="${weight}" text-anchor="${align}">${str}</text>`
  const line=(x,y,end,bottom,color=grid,width=1)=>
    `<line x1="${x}" y1="${y}" x2="${end}" y2="${bottom}" stroke="${color}" stroke-width="${width}"/>`
  function dot(m,x,y,r=5.4,ref=false) {
    const color=ref?quiet:colors[m]
    const shape=m===0?`<circle cx="${x}" cy="${y}" r="${r}"`:
     `<rect x="${x-r*.8}" y="${y-r*.8}" width="${r*1.6}" height="${r*1.6}" rx="1" transform="rotate(45 ${x} ${y})"`
    return shape+` fill="${ref?'white':color}" stroke="${ref?color:'white'}" stroke-width="${ref?1.8:1.3}"/>`
  }
  function accessible() {
    return effects.map(r=>{
      const values=metrics.map((k,m)=>{
        const [a,b,d,l,h]=r[k],f=v=>format(v,m===1)
        return label(m)+' '+(means?f(b)+t(' vs. ',' 对 ')+f(a):
          format(d,m===1,true)+t(', 95% interval ','，95% 区间 ')+f(l)+t(' to ',' 至 ')+f(h))
      })
      return [...names[r.id],...values].join(t(', ','，'))
    }).join(t('. ','。'))
  }
  // Use one shared scale per metric. On narrow screens the label moves above
  // the two measures so the paired comparisons remain next to each other.
  function draw(w,download=false) {
    const stacked=w<805, slim=w<510, tiny=w<350
    const nameWidth=stacked?0:Math.round(Math.min(248,w*.225))
    const gap=stacked?(slim?18:32):Math.min(50,w*.039)
    const col=(w-nameWidth-gap)/2
    const keyWidth=stacked?0:Math.min(146,Math.max(116,col*.31))
    const barW=col-keyWidth
    const pad=slim?13:19
    const top=stacked?64:79
    const step=stacked?(slim?119:120):90
    const stop=top+3*step
    const header=download?104:0,footer=download?82:0
    const height=header+stop+footer
    const note=means?t('Filled = first setting, open = second','实心为前者，空心为后者'):
      t('First minus second · 95% CI','前者减后者 · 95% 区间')
    const a11y=accessible()
    let body=''
    if(download){
      body+=text(1,31,'NoisyBench   /   '+title,25,ink,660)
      body+=text(w-2,30,model,18,ink,600,'end')
      body+=text(1,61,sample+t(' · 420 requests · 3,863 verified frames',' · 420 次请求 · 核对 3,863 帧'),15)
      body+=line(0,82,w,82,ink,1.2)
    }
    let content=''
    if(!stacked) {
      content+=text(0,28,t('Comparison','对照项'),17,ink,620)
      content+=text(0,54,note,w<930?11.6:13)
    } else {
      content+=text(w/2,14,note,slim?11.5:13,quiet,500,'middle')
    }
    for(let j=0;j<3;j++){
      const [name,description]=names[effects[j].id]
      const y=top+step*j
      content+=line(0,y,w,y)
      if(stacked){
        content+=text(0,y+23,name,tiny?13:slim?14:16,ink,620)
        content+=text(w,y+23,description,tiny?10.5:slim?11.5:13,quiet,470,'end')
      }else{
        content+=text(0,y+step/2-4,name,w<930?15:17,ink,610)
        content+=text(0,y+step/2+17,description,w<930?12:13)
      }
    }
    metrics.forEach((metric,m)=>{
      const x=nameWidth+m*(col+gap),color=colors[m],isScore=m===1
      const limits=means?(isScore?[40,60]:[0,6000]):(isScore?[-20,20]:[-1500,4500])
      const ticks=means?(isScore?[40,50,60]:[0,2000,4000,6000]):
                  (isScore?(slim?[-20,0,20]:[-20,-10,0,10,20]):[-1000,0,2000,4000])
      const toX=n=>x+pad+(n-limits[0])*(barW-2*pad)/(limits[1]-limits[0])
      const fmt=v=>format(v,isScore)
      const heading=label(m)
      const headY=stacked?36:28
      const center=stacked?x+col/2:x
      const unit=legend(m,means)
      const nameStr=stacked?(w<585&&!zh?heading:heading+' · '+unit):heading
      content+=text(center,headY,nameStr,slim?(tiny?12:13):17,color,640,stacked?'middle':'start')
      if(!stacked)content+=text(x+col-2,headY,unit,13,quiet,470,'end')
      for(const tick of ticks){
        const px=toX(tick),zero=tick===0&&!means
        const tickText=(tick>0&&!means?'+':'')+(tick<0?'−':'')+(Math.abs(tick)>=1000?Math.abs(tick)/1000+'k':Math.abs(tick))
        content+=text(px,stacked?55:56,tickText,slim?10.5:12,zero?ink:quiet,zero?640:450,'middle')
        if(!stacked)content+=line(px,top,px,stop,zero?'#8794a5':'#e5e8eb',zero?1.45:1)
      }
      effects.forEach((r,j)=>{
        const [a,b,d,l,h]=r[metric]
        const y=top+step*j+(stacked?49:step/2)
        const numX=stacked?x+col/2:x+col-2
        const numY=stacked?y+34:y-2
        const side=stacked?'middle':'end'
        const large=tiny?17:slim?18:21, small=tiny?10.5:slim||w<930?11.5:12.5
        content+=`<g data-effect="${r.id}" data-metric="${metric}">`
        if(stacked){
          for(const tick of ticks)content+=line(toX(tick),y-13,toX(tick),y+13,tick===0&&!means?'#8794a5':grid,tick===0&&!means?1.45:1)
        }
        if(means){
          content+=line(toX(a),y,toX(b),y,color,2.5)
          const close=Math.abs(toX(a)-toX(b))<13
          content+=dot(m,toX(a),y,close?7.5:5,true)+dot(m,toX(b),y,close?4:6)
          content+=text(numX,numY,fmt(b),large,color,630,side)
          content+=text(numX,numY+21,t('vs. ','对照 ')+fmt(a),small,quiet,500,side)
        }else{
          const lo=toX(l),hi=toX(h)
          content+=`<rect x="${lo}" y="${y-4.5}" width="${hi-lo}" height="9" rx="2" fill="${color}" opacity=".12"/>`
          content+=line(lo,y,hi,y,color,1.7)+line(lo,y-5,lo,y+5,color,1.7)+line(hi,y-5,hi,y+5,color,1.7)
          content+=dot(m,toX(d),y,6.4)
          content+=text(numX,numY,format(d,isScore,true),large,color,630,side)
          content+=text(numX,numY+21,'['+fmt(l)+', '+fmt(h)+']',small,quiet,460,side)
        }
        content+='</g>'
      })
    })
    body+=`<g transform="translate(0 ${header})">${content}</g>`
    if(download){
      body+=line(0,stop+header,w,stop+header,grid)
      body+=text(0,stop+header+32,emphasis+' '+reading,16,ink,570)
      body+=text(0,stop+header+57,t('Scores weight groups equally. Each request has equal weight for tokens. The native comparison includes the full video_read route.',
        '得分按题组等权，推理量按请求等权。原生读片对照包含工具格式、时间戳和服务端处理。'),14)
    }
    const margin=download?32:0
    const H=height+margin*2,W=w+margin*2
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${download?W:'100%'}" height="${H}" role="img" aria-label="${a11y}" style="font-family:DM,Arial,'PingFang SC','Microsoft YaHei',sans-serif;font-variant-numeric:tabular-nums;display:block"><title>${title}</title><desc>${a11y}</desc>${download?`<rect width="100%" height="100%" fill="white"/>`:''}<g transform="translate(${margin} ${margin})">${body}</g></svg>`
  }


  const plot=find('.ab-plot')
  const toggles=[...root.querySelectorAll('[data-plot]')]
  let lastKey=''
  function render(){
    const w=Math.floor(plot.getBoundingClientRect().width)
    if(w<100 || lastKey===w+':'+means)return
    lastKey=w+':'+means
    plot.innerHTML=draw(w)
  }
  const observer=new ResizeObserver(render)
  observer.observe(plot)
  function setMode(avg) {
    means=avg
    for(const tab of toggles)
      tab.setAttribute('aria-pressed',String((tab.dataset.plot==='means')===means))
    render()
  }
  for(const tab of toggles)tab.onclick=()=>{
    setMode(tab.dataset.plot==='means')
    changed()
  }
  for(const b of root.querySelectorAll('[aria-controls]'))b.onclick=()=>{
    const panel=find('#'+b.getAttribute('aria-controls'))
    panel.hidden=!panel.hidden
    b.setAttribute('aria-expanded',String(!panel.hidden))
  }
  find('#ab-svg').onclick=()=>{
    const a=document.createElement('a')
    const blob=new Blob([draw(1136,true)],{type:'image/svg+xml;charset=utf-8'})
    a.href=URL.createObjectURL(blob)
    a.download='NoisyBench-Astra-same-frames-'+(means?'means':'differences')+t('-en','-zh')+'.svg'
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }
  return {
    restore(p){setMode(p.get('board')==='ablation'&&p.get('plot')==='means')},
    store(p){if(means)p.set('plot','means')}
  }
}
