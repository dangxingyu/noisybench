'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const put=(s,v)=>{$(s).textContent=v;};
const el=(tag,cl='',v='')=>{const o=document.createElement(tag);o.className=cl;o.textContent=v;return o};
const icon=id=>'<svg aria-hidden="true"><use href="#i-'+id+'"/></svg>';
const caption=(s,v)=>{const b=$(s);b.setAttribute('aria-label',v);b.title=v};
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const W=288,H=216,area=W*H,stride=area/8;
let N=0,rate=60;
const screen=$('#screen'),ctx=screen.getContext('2d',{alpha:false});
const low=el('canvas');low.width=W;low.height=H;
const mini=low.getContext('2d',{alpha:false}), frameData=mini.createImageData(W,H);
const pixels=new Uint32Array(frameData.data.buffer);
const l0=0xff000000,l1=0xffffffff;
const code=i=>String(i).padStart(2,'0');
const query=new URLSearchParams(location.search);
let lang=Number(query.get('lang')==='en'),index=0,mode='noise',pos=0,speed=1,running=false,seen=-1;
let field=null,colors=null,imgs=new Map(),loadingId=0,split=.5,revealing=0,pausedByDialog=false,operational=false;
const loading=new Map();
const {archive,high,state:clipState}=NBClipSet;
const state=()=>DECK.map(c=>({draft:c.questions.map(()=>''),done:false,skipped:false,correct:c.questions.map(()=>false)}));
let answers=state();
const active=()=>answers[index],card=()=>DECK[index],t=(z,e)=>lang?e:z;
const finished=()=>answers.filter(r=>r.done).length;
const corrects=()=>answers.reduce((n,r)=>n+r.correct.filter(Boolean).length,0);
const answered=()=>answers.reduce((n,r)=>n+(r.done?r.correct.length:0),0);
const perfect=r=>r.done&&r.correct.every(Boolean);
const labelName=q=>({carrier:t('承重关系','Carrier'),heading:t('奔跑朝向','Heading'),digits:t('辨认数字','Read digits'),rises:t('起始升降方向','Initial direction'),front:t('前后关系','Nearer digit'),phase:t('升降节奏','Timing')}[q.skill]);
const table=x=>x.trim().normalize('NFKC').toUpperCase().replace(/\s+/g,' ');

// The little half-tone arc illustrates a single bounce. It is flat when paused.
function dots(phase){
  const logo=$('#doodle'),g=logo.getContext('2d'),blue='#3045ea';
  g.clearRect(0,0,logo.width,logo.height);
  const p=phase*1.0;
  for(let j=0;j<25;j++){
    let h=j/24, x=10+h*334,y=58+29*Math.sin(2*Math.PI*(h*1.48-p));
    let s=1.6+5.5*Math.pow(Math.sin(Math.PI*h),.8);
    for(let k=0;k<4;k++){
      let dy=k===0?0:(k===1?1:k===2?-1:2)*13;
      g.globalAlpha=k===0?1:k===3?.16:.38;
      g.fillStyle=blue;g.beginPath();g.arc(x,y+dy,s*(k===0?1:.68),0,Math.PI*2);g.fill();
    }
  }
  g.globalAlpha=1;
}
function unpackMX(b64,n){
  const raw=atob(b64),a=new Uint8Array(n*stride);
  let i=0,j=0;
  while(i<raw.length){
    const code=raw.charCodeAt(i++),count=(code&127)+1;
    if(j+count>a.length || (!(code&128)&&i+count>raw.length))throw Error('Invalid run');
    if(code&128)j+=count;
    else for(let k=0;k<count;k++)a[j++]=raw.charCodeAt(i++);
  }
  if(j!==a.length)throw Error('Truncated field');
  for(let k=stride;k<a.length;k++)a[k]^=a[k-stride];
  return a;
}
// One unit is a 120 Hz slot. Consecutive callbacks can differ by up to
// 4 ms when each stamp has 2 ms jitter. Quantize the interval, then bound
// total drift to just under half a slot using elapsed time. This also
// handles fractional refresh rates, missed frames and 240 Hz half-slots.
function phaseClock48(){
 let first=null,prev=0,phase=0
 return (now,band)=>{
   if(first===null){first=prev=now;return 0}
   now=Math.max(now,prev)
   const exact=(now-first)*.12,delta=(now-prev)*.12
   prev=now
   const step=Math.abs(delta-.5)<.015 ? .5 : Math.round(delta)
   const next=Math.min(exact+band,Math.max(exact-band,phase+step))
   phase=Math.max(phase,next)
   return phase
 }
}

// Preserve fractional source frames across speed changes. The quiz and
// the paired view share this timer but maintain independent playheads.
function mxClock(){
  let last=null,elapsed=0,previous=0,carry=0,timer=phaseClock48();
  function reset(){last=null;elapsed=previous=carry=0;timer=phaseClock48()}
  function step(now,fps,limit){
    if(last!==null)elapsed+=Math.max(0,Math.min(limit,now-last));
    last=Math.max(last??now,now);
    const slots=timer(elapsed,fps>60 ? .24 : .49);
    carry+=(slots-previous)*fps/120;
    previous=slots;
    const n=Math.max(0,Math.floor(carry+(fps>60 ? .5 : 1e-8)));
    carry-=n;
    return n
  }
  return {reset,step}
}
const quizTime=mxClock();
document.addEventListener('visibilitychange',quizTime.reset);
const mxVersions={"bc3643e655e99de0ad49.bits":"7480421cbad6","bc3643e655e99de0ad49.rgb":"f5fa843501c0","b5f1cf4c6d4f1aad1274.bits":"ce9f99083653","b5f1cf4c6d4f1aad1274.rgb":"7f5aa72ed67f","0554172942822567aefc.bits":"a41d4679361e","0554172942822567aefc.rgb":"38183426be42","f234d38b14bdebf80a80.bits":"718945942fc4","f234d38b14bdebf80a80.rgb":"e3701e378e44","c0f95014b7c05a196129.bits":"afbfa1552fff","c0f95014b7c05a196129.rgb":"4cb095323a60","8b0ab7d9af13dd5305ae.bits":"a9642919c64b","8b0ab7d9af13dd5305ae.rgb":"c1124c6686d1","121d1c23e7d01c7e859c.bits":"36f11ad204ca","121d1c23e7d01c7e859c.rgb":"8b7ba39638ec","ed6928a434c3d989edd4.bits":"ab96d1f031b7","ed6928a434c3d989edd4.rgb":"a8d7f46a42b0"};
function media(key){
  if(window.INLINE&&Object.hasOwn(window.INLINE,key))return Promise.resolve(window.INLINE[key]);
  if(loading.has(key))return loading.get(key).promise;
  let resolve,reject;
  const promise=new Promise((a,b)=>{resolve=a;reject=b});
  const tag=el('script');tag.src='web/'+key+'.js?v='+mxVersions[key];
  const fail=()=>{tag.remove();loading.delete(key);reject(Error(key))};
  tag.onerror=fail;
  tag.onload=()=>{if(loading.has(key))fail()};
  loading.set(key,{resolve,reject,tag,promise});
  document.head.append(tag);return promise;
}
window.NB={load(data){
  const key=data.id+(data.kind==='noise'?'.bits':'.rgb'),a=loading.get(key);
  if(a){loading.delete(key);a.tag.remove();a.resolve(data)}
}};
function fail(){
  $('#loading').hidden=false;
  $('#loading').textContent=t('这段素材没有读到。点这里重试，或检查解压后的 web 文件夹。','Clip unavailable. Click to retry, or check that the web folder is present.');
  $('#loading').onclick=e=>{e.stopPropagation();go(index)};
  playing(false);
}
let loopClip=true;
function showLoop(){
  const b=$('#loop');
  b.textContent=loopClip?t('循环','Loop'):t('单次','Once');
  b.setAttribute('aria-pressed',String(loopClip));
  b.setAttribute('aria-label',t('循环播放','Loop playback'));
  b.title=loopClip?t('改为单次播放','Stop at the end'):t('改为循环播放','Repeat the clip');
}
function playing(on){
  if(on&&field&&!loopClip&&pos>=N-1){pos=0;seen=-1;draw()}
  quizTime.reset();running=on&&!!field;
  $('#play use').setAttribute('href','#i-'+(running?'pause':'play'));
  caption('#play',running?t('暂停','Pause'):t('播放','Play'));
}
function getStill(k){
  if(!colors)return null;
  if(!imgs.has(k)){
    const pic=new Image();pic.decoding='async';
    pic.onload=()=>{if(imgs.get(k)===pic&&Math.floor(pos)===k&&mode!=='noise'&&mode!=='trace'){seen=-1;draw()}};
    pic.onerror=()=>{if(imgs.get(k)===pic)fail()};
    pic.src='data:image/webp;base64,'+colors[k];imgs.set(k,pic)
  }
  return imgs.get(k)
}
function small(k,delta=false){
  let off=k*stride,prev=(k===0?1:k-1)*stride;
  for(let j=0,w=0;j<stride;j++){
    const byte=delta?(field[off+j]^field[prev+j]):field[off+j];
    for(let bit=7;bit>=0;bit--)pixels[w++]=byte&(1<<bit)?l1:l0;
  }
  mini.putImageData(frameData,0,0);ctx.imageSmoothingEnabled=false;
  ctx.drawImage(low,0,0,screen.width,screen.height);
}
function draw(){
  if(!field)return;
  const k=Math.floor(pos);
  if(k===seen&&!revealing)return;
  const ref=mode==='color'||mode==='split'||revealing;
  let img;
  if(ref){
    img=getStill(k);
    for(let j=1;j<=9;j++)getStill((k+j)%N);
    for(const id of imgs.keys())if((id-k+N)%N>11&&(id-k+N)%N<N-2)imgs.delete(id);
    if(!img||!img.complete||!img.naturalWidth)return;
  }
  seen=k;
  if(mode!=='color'||revealing)small(k,mode==='trace');
  if(ref){
    ctx.save();ctx.imageSmoothingEnabled=true;
    if(mode==='split'||revealing){
      let x=split;
      if(revealing){
        const a=Math.min(1,(performance.now()-revealing)/520);
        x=a*a*(3-2*a);
        if(a>=1)revealing=0;
      }
      ctx.beginPath();ctx.rect(0,0,ctx.canvas.width*x,ctx.canvas.height);ctx.clip()
    }
    ctx.drawImage(img,0,0,screen.width,screen.height);ctx.restore()
  }
  $('#seek').value=k;$('#seek').style.setProperty('--pos',(100*k/(N-1))+'%');
  $('#counter').value=code(k+1)+' / '+N;
  dots(reduced.matches?0:k/N);
}

function tick(now){
  if(running&&!document.hidden&&field){
    const next=pos+quizTime.step(now,rate*speed,110);
    if(!loopClip&&next>=N){pos=N-1;playing(false);draw()}
    else pos=next%N;
  }
  if(running||revealing)draw();
  requestAnimationFrame(tick)
}
function seek(k){playing(false);pos=Math.max(0,Math.min(k,N-1));seen=-1;revealing=0;draw()}
function modeBar(){
  const holder=$('#modes');holder.hidden=!active().done;
  holder.replaceChildren();
  if(active().done)for(const [value,z,en] of [['noise','噪声','Noise'],['trace','帧差','Change'],['split','对照','Split'],['color','原片','Color']]){
    if(!card().hasColor&&(value==='split'||value==='color'))continue;
    const button=el('button','',t(z,en));button.dataset.mode=value;
    button.setAttribute('aria-pressed',String(mode===value));
    button.onclick=()=>change(value);holder.append(button)
  }
  $('#drag').hidden=mode!=='split';$('#drag').style.left=(100*split)+'%';
  $('#visual').classList.toggle('compare',mode==='split');
  const hint=$('#hint');hint.replaceChildren();
  if(mode==='split')hint.textContent=t('拖动白线，在同一帧对照彩色和噪声。','Drag the divider to compare the same instant.');
  else if(mode==='trace')hint.textContent=t('白点表示与相邻帧不同的像素。这个视图只供复盘。','White dots changed between adjacent frames. Review only.');
  else if(mode==='color')hint.textContent=t('彩色原片和噪声逐帧对应。切换视图可保留当前进度。','The color and noise views stay on the same frame.');
  else {hint.append(el('kbd','',t('空格','Space')),el('span','',t('点画面暂停。停住的那一帧里，你还能认出它吗？','Pause the clip. Can you still see the shape when it stops?')))}
}
async function change(value,wipe=false){
  if(!field||(value!=='noise'&&!active().done))return;
  if(!card().hasColor&&(value==='split'||value==='color')){value='trace';wipe=false}
  const file=card().id,epoch=++loadingId;
  if(value==='split'||value==='color'){
    if(!colors){
      let data;
      try{data=await media(file+'.rgb')}catch{if(loadingId===epoch)fail();return}
      if(loadingId!==epoch)return;
      colors=data.frames;
      if(data.fps!==rate||data.n!==N||colors.length!==N){fail();return}
    }
  }
  mode=value;seen=-1;split=.5;revealing=wipe&&!reduced.matches?performance.now():0;
  modeBar();draw();
}
async function go(i){
  if(i<0||i>=DECK.length)return;
  const token=++loadingId;
  playing(false);mode='noise';field=null;colors=null;imgs=new Map();index=i;split=.5;revealing=0;pos=0;seen=-1;
  N=card().frames;rate=card().fps;
  $('#seek').max=N-1;$('#seek').value=0;$('#seek').style.setProperty('--pos','0%');
  $('#counter').value=code(1)+' / '+N;
  const loadingBox=$('#loading');
  loadingBox.textContent='···';loadingBox.onclick=null;loadingBox.hidden=false;
  $('#play').disabled=true;$('#seek').disabled=true;
  updateText();renderQuestions();modeBar();
  const key=card().id;
  try{
    const packet=await media(key+'.bits');if(loadingId!==token)return;
    if(packet.id!==key||packet.n!==N||packet.fps!==rate||packet.encoding!=='xor-rle')
      throw Error('Stale clip');
    field=unpackMX(packet.b64,N);
    loadingBox.hidden=true;
    $('#play').disabled=false;$('#seek').disabled=false;updateButtons();draw();
    if($('#modal').open)pausedByDialog=!reduced.matches;
    else playing(!reduced.matches);
    operational=true;
  }catch{if(loadingId===token)fail()}
}

function updateText(){
  showLoop();
  document.documentElement.lang=t('zh-Hans','en');
  put('#title',t('看动作，猜梗','Catch the meme'));
  put('#sub',archive?t('历史题号 · 含已退出','History · includes removed IDs'):t('主卷短片','Core clips'));
  {
    const u=new URL(location.href);
    u.searchParams.delete('set');u.searchParams.delete('scene');
    u.searchParams.set('build','9f8e69e9ac65');u.searchParams.set('lang',t('zh','en'));u.searchParams.set('clip',card().ref);
    history.replaceState(history.state,'',u);
  }
  document.title='NoisyBench · '+$('#title').textContent;
  put('#lang span',t('English','中文'));
  put('#help span',t('玩法','How to play'));
  put('#duel span',t('同帧挑战','Same frame'));caption('#duel',t('同帧挑战','Same-frame challenge'));
  caption('#help',t('玩法','How to play'));caption('#lang',t('Switch to English','切换到中文'));
  caption('#results',t('查看成绩','View score'));
  caption('#prev',t('上一段','Previous clip'));caption('#next',t('下一段','Next clip'));
  caption('#seek',t('逐帧查看','Seek by frame'));caption('#replay',t('从头播放','Restart clip'));
  caption('#speed',t('播放速度','Playback speed'));caption('#close',t('关闭','Close'));
  caption('#expand',document.body.classList.contains('expanded')?t('缩小','Exit theater'):t('放大','Theater mode'));
  caption('#play',running?t('暂停','Pause'):t('播放','Play'));
  $('#screen').setAttribute('aria-label',t(N/rate+' 秒短片。点画面暂停或播放。',N/rate+' seconds. Click to pause or play.'));
  $('#prev').disabled=index===0;$('#next').disabled=index===DECK.length-1;
  const question=card().questions[0];
  const tier=high.has(question.label)?t('完整场景','Full scenes'):t('基础实验','Basic stimuli');
  put('#num',card().ref.slice(2));
  put('#category',archive?t('历史题号','Historical IDs'):tier+' · '+labelName(question));
  const count=finished();
  $('#results').hidden=archive;
  put('#results span',t('成绩 ','Score ')+corrects()+' / '+answered());
  if(!count)put('#results span',t('成绩','Score'));
  put('#progress',t('已完成 ','Done ')+count+' / '+DECK.length);
  $('.pbar i').style.width=(100*count/DECK.length)+'%';
  const tabs=$('#navigator');tabs.replaceChildren();
  DECK.forEach((c,i)=>{
    const a=answers[i],b=el('button','film'+(a.done?' finished':'')+(perfect(a)?' perfect':''),c.ref.slice(2));
    b.dataset.clip=i;b.setAttribute('aria-current',String(i===index));
    const num=a.correct.filter(Boolean).length;
    const hint=c.questions.map(q=>q.label).join(' · ')+' · '+(archive?c.category[lang]:labelName(c.questions[0]))+(a.done&&!archive?' · '+num+'/'+c.questions.length:'');
    b.title=hint;b.setAttribute('aria-label',hint);
    if(perfect(a)&&!archive)b.insertAdjacentHTML('beforeend',icon('check'));
    else if(a.done)b.insertAdjacentHTML('beforeend',icon(a.skipped?'right':'score'));
    b.onclick=()=>navigate(i);
    tabs.append(b)
  });
  const legend=$('#legend');legend.replaceChildren();
  const total=DECK.reduce((n,c)=>n+c.questions.length,0);
  const info=el('span','',t(DECK.length+' 段短片，'+total+' 问',DECK.length+' clips, '+total+' questions'));
  info.append(el('small','','　·　'+rate+' fps'));
  const done=el('button','',t('查看成绩','See results'));done.insertAdjacentHTML('beforeend',icon('next'));done.onclick=results;
  if(archive){
    done.textContent=t('返回当前题库','Back to current set');
    done.onclick=()=>location.assign('./?lang='+t('zh','en')+'&build=9f8e69e9ac65');
  }
  legend.append(info,done);
}
function navigate(i){
  go(i);
  if(!document.body.classList.contains('expanded')&&$('.lead').getBoundingClientRect().bottom<0){
    $('.lead').scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'});
  }
}
function filled(q,a){
  const val=table(a);
  return q.skill==='digits'?/^[0-9]{2}$/.test(val):q.skill==='front'?/^[0-9]$/.test(val):q.options.some(o=>o[0]===a)
}
function updateButtons(){
  const r=active(),next=$('#commit');
  next.disabled=!field||(!r.done&&!card().questions.every((q,j)=>filled(q,r.draft[j])));
  next.innerHTML=(r.done?(finished()===DECK.length?(archive?t('返回当前题库','Back to current set'):t('看成绩','See results')):t('下一段','Next clip')):t(card().hasColor?'揭晓原片':'揭晓答案','Reveal'))+icon('next');
  const skip=$('#skip');skip.disabled=!field;
  skip.textContent=r.done?t('再看一遍','Replay'):t('跳过看答案','Skip & reveal');
  skip.title=r.done?t('从头播放','Play from the start'):archive?t('查看参考答案','View reference'):t('跳过本段记 0 分','Skip this clip for zero points');
}
function renderQuestions(){
  const c=card(),r=active(),host=$('#fields');host.replaceChildren();
  c.questions.forEach((q,j)=>{
    const group=el('fieldset');
    const header=el('legend','',q.text[lang]);header.id='heading-'+j;
    const code=el('small','',q.label+(archive?' · '+clipState(q.label):''));
    code.style.color=archive&&!NBClipSet.kept(q.label)?'#975006':'#445779';
    header.prepend(code,'　');group.append(header);
    if(q.options.length){
      const choices=el('div','choices');
      for(const [value,zh,en]of q.options){
        const checked=r.draft[j]===value,correct=value===q.key;
        const option=el('label','choice'+(r.done?' frozen'+(correct?' good':checked?' bad':''):''));
        const input=el('input');input.type='radio';input.name='q'+j;input.value=value;
        input.checked=checked;input.disabled=r.done;
        input.onchange=()=>{if(!r.done){r.draft[j]=value;updateButtons()}};
        const dot=el('span','radio');
        if(r.done&&(correct||checked))dot.innerHTML=icon(correct?'check':'x');
        const text=el('span','',q.skill==='carrier'?(value==='person'?t('人背着熊','The person'):t('熊驮着人','The bear')):t(zh,en));
        option.append(input,text,dot);choices.append(option);
      }
      group.append(choices);
    }else{
      const a=el('input','answer'+(r.done?(r.correct[j]?' good':' bad'):''));
      a.name='q'+j;a.type='text';a.autocapitalize='characters';a.spellcheck=false;a.autocomplete='off';
      a.setAttribute('aria-labelledby',header.id);
      a.inputMode='numeric';
      a.placeholder=q.skill==='digits'?t('输入两位数字','Two digits'):t('输入一位数字','One digit');
      a.maxLength=q.skill==='digits'?2:1;a.readOnly=r.done;a.value=r.done&&r.skipped?q.key:r.draft[j];
      if(r.done&&r.skipped)a.className='answer good';
      a.oninput=()=>{r.draft[j]=a.value;updateButtons()};group.append(a);
      if(r.done&&!r.skipped&&!r.correct[j])group.append(el('div','answerNote',t('正确答案为 ','Expected ')+q.key))
    }
    host.append(group)
  });
  const fb=$('#feedback');fb.hidden=!r.done;fb.replaceChildren();
  if(r.done){
    const grade=archive?t('参考答案','Reference'):r.skipped?t('本段已跳过','Skipped'):t('答对 ','Score ')+r.correct.filter(Boolean).length+' / '+c.questions.length;
    fb.append(el('strong','',grade));
  }
  updateButtons();
}
function submit(skip=false){
  if(!field)return;
  const r=active();
  if(r.done){
    for(let d=1;d<=DECK.length;d++){
      let i=(d+index)%DECK.length;
      if(!answers[i].done){navigate(i);return}
    }
    if(archive)location.assign('./?lang='+t('zh','en')+'&build=9f8e69e9ac65');else results();
    return
  }
  if(!skip&&$('#commit').disabled)return;
  r.done=true;r.skipped=skip;
  r.correct=card().questions.map((q,j)=>!skip&&table(q.key)===table(r.draft[j]));
  if(skip)r.draft=card().questions.map(()=>'');
  updateText();renderQuestions();modeBar();
  change(card().hasColor?'color':'trace',card().hasColor);
  if($('#screen').getBoundingClientRect().top< -100)$('#player').scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'});
}
function replay(){if(!field)return;pos=0;seen=-1;playing(true);draw()}
function dialog(title){
  const d=$('#modal');
  if(!d.open){pausedByDialog=pausedByDialog||running;playing(false)}
  put('#dialogTitle',title);const body=$('#dialogBody');body.replaceChildren();
  if(!d.open)d.showModal();
  return body;
}
function help(){
  const d=dialog(t('怎么玩？','How to play'));
  for(const text of [
    t('每段以每秒 60 帧循环播放。点「循环」可切换为单次播放。按空格或点画面暂停，拖动进度条逐帧看。','Each clip loops at 60 frames per second. Tap Loop to stop at the end. Tap the picture or press Space to pause. Scrub the bar to inspect a frame.'),
    archive?t('历史题号仅供查询。','Historical questions are shown for reference.'):t('每段一问，答对得 1 分。跳过该段记 0 分。','Each clip has one question worth one point. Skipping a clip scores zero.'),
    !card().hasColor?t('揭晓后，帧差视图会标出相邻两帧发生变化的位置。','After answering, Change shows which pixels differ between adjacent frames.'):t('揭晓后，试试「帧差」或拖动「对照」里的白线。帧差只显示相邻两帧发生变化的位置。','After revealing the scene, try Change or drag the divider in Split. Change shows which pixels differ between adjacent frames.'),
    archive?t('可从题单下方返回当前题库。','Use the link below the clips to return to the current set.'):t('这些短片题计入主卷。作答只在本页保留，刷新前可以导出。','These questions count toward the core set. Answers stay on this page. Download them before refreshing.')
  ])d.append(el('p','',text));
  const ok=el('button','primary',t('继续','Continue'));ok.onclick=()=>$('#modal').close();d.append(ok);
}
function download(){
  const rows=[];
  DECK.forEach((c,i)=>{const r=answers[i];if(!r.done)return;
    c.questions.forEach((q,j)=>rows.push(JSON.stringify({id:q.id,answer:r.skipped?null:r.draft[j]})))});
  const link=el('a');link.href=URL.createObjectURL(new Blob([rows.join('\n')+'\n'],{type:'application/x-ndjson'}));
  link.download='NoisyBench-meme-answers.jsonl';link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),5000);
}
function results(){
  const body=dialog(t('我的成绩','My score'));
  const cnt=finished(),grade=corrects();
  body.append(el('p','',t('完成 '+cnt+' / '+DECK.length+' 段，答对 '+grade+' / '+answered()+' 问。','Completed '+cnt+' of '+DECK.length+' clips. Correct answers '+grade+' / '+answered()+'.')));
  const stats={};
  DECK.forEach((c,i)=>c.questions.forEach((q,j)=>{
    const k=labelName(q);stats[k]??=[0,0];
    if(answers[i].done){stats[k][1]++;stats[k][0]+=Number(answers[i].correct[j])}
  }));
  for(const [k,[a,b]]of Object.entries(stats)){
    const row=el('div','resultrow');row.append(el('span','label',k),el('strong','',b?a+' / '+b:'—'));body.append(row)
  }
  const actions=el('div','report-actions');
  const reset=el('button','',t('重新开始','Reset'));reset.id='reset';reset.disabled=!cnt;
  reset.onclick=()=>{
    const pane=dialog(t('清空本轮作答？','Clear these answers?'));
    pane.append(el('p','',t('重新开始会清除所有片段的进度。','Resetting clears progress for all clips.')));
    const a=el('div','report-actions'),no=el('button','',t('返回','Cancel')),yes=el('button','primary',t('清空并重来','Clear and restart'));
    no.onclick=results;yes.onclick=()=>{answers=state();pausedByDialog=false;$('#modal').close();go(0)};
    a.append(no,yes);pane.append(a)
  };
  const save=el('button','primary',t('导出作答','Save answers'));
  save.insertAdjacentHTML('afterbegin',icon('download'));save.disabled=!cnt;save.onclick=download;
  actions.append(reset,save);body.append(actions)
}

$('#play').onclick=()=>playing(!running);
$('#replay').onclick=replay;
$('#loop').onclick=()=>{loopClip=!loopClip;showLoop()};
$('#seek').onpointerdown=()=>{if(running)playing(false)};
$('#seek').oninput=e=>seek(+e.target.value);
$('#speed').onclick=()=>{speed=({1:.5,.5:.25,.25:1.5,1.5:1})[speed];put('#speed',speed+'×')};
$('#expand').onclick=()=>{
  const on=document.body.classList.toggle('expanded');
  $('#expand use').setAttribute('href',on?'#i-min':'#i-max');
  caption('#expand',on?t('缩小','Exit theater'):t('放大','Theater mode'));
  $('#question').inert=on;$('.top').inert=on;$('.tray').inert=on;
};
$('#prev').onclick=()=>navigate(index-1);
$('#next').onclick=()=>navigate(index+1);
$('#quiz').onsubmit=e=>{e.preventDefault();submit()};
$('#skip').onclick=()=>{if(active().done)replay();else submit(true)};
$('#help').onclick=help;$('#results').onclick=results;
$('#close').onclick=()=>$('#modal').close();
$('#modal').onclose=()=>{
  if($('#modal').open)return;
  if(pausedByDialog)playing(true);
  pausedByDialog=false
};
$('#modal').onclick=e=>{if(e.target!==$('#modal'))return;const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)e.target.close()};
$('#lang').onclick=()=>{lang=1-lang;updateText();renderQuestions();modeBar()};
const visual=$('#visual');
function move(e){
  if(mode!=='split')return;
  const rect=visual.getBoundingClientRect();
  split=Math.min(.99,Math.max(.01,(e.clientX-rect.left)/rect.width));
  $('#drag').style.left=split*100+'%';seen=-1;draw()
}
visual.onpointerdown=e=>{if(mode==='split'){visual.setPointerCapture(e.pointerId);move(e)}};
visual.onpointermove=e=>{if(visual.hasPointerCapture(e.pointerId))move(e)};
visual.onclick=()=>{if(mode!=='split'&&field)playing(!running)};
document.addEventListener('keydown',e=>{
  if(e.metaKey||e.altKey||e.ctrlKey||$('#modal').open)return;
  if(e.key==='Escape'&&document.body.classList.contains('expanded')){$('#expand').click();return}
  if(e.target.matches('input:not([type=range]),textarea'))return;
  if(e.code==='Space'&&!e.target.matches('button')){e.preventDefault();playing(!running)}
  if(['ArrowLeft','ArrowRight'].includes(e.key)&&field){
    e.preventDefault();seek(Math.floor(pos)+(e.key==='ArrowLeft'?-1:1))
  }
});
if(DECK.length){
  const narrow=matchMedia('(max-width: 740px)');
  const columns=()=>$('#navigator').style.gridTemplateColumns=archive?'':'repeat('+Math.min(DECK.length,narrow.matches?4:8)+', minmax(0,1fr))';
  narrow.addEventListener('change',columns);columns();
  go(Math.max(0,DECK.findIndex(c=>c.ref===NBClipSet.ref)));
  requestAnimationFrame(tick);
}else location.replace('../inventory/?lang='+t('zh','en')+'&build=9f8e69e9ac65'+'#main');
