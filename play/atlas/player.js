window.NB_PUBLIC=true;
window.createViewer=function(api){
'use strict';
const {L,T,esc,groupName,icon,round,num,skill,sceneName,scene,button,segment,url,onClose}=api;
const dialog=document.getElementById('viewer'), $=s=>dialog.querySelector(s), $$=s=>Array.from(dialog.querySelectorAll(s));
const wordOptions={
 side:{left:['Left','左侧'],right:['Right','右侧']},axis:{x:['x','x'],y:['y','y'],z:['z','z']},
 spin:{clockwise:['Clockwise','顺时针'],counterclockwise:['Counterclockwise','逆时针']},
 slip:{turn:['Rigid turn','刚性共转'],slide:['Slip','相对滑动']},
 half:{first:['First half','前半段'],second:['Second half','后半段']}
};
let q,pool,idx,reading,vid,ref,geometry,timeline,svg,out,mode,opened,playWhenReady,pauseSync,clock,cleanup=null,chosen,marks;
let boxes=[],drawing=false,startXY=null,temp=null,tick=0,activeTime=0,displayed=0,speed=1,dragging=false;
let previousFocus=null,measurements=null,frameReadout=null;
/* nb-points-47 */
let nbPointVideo=null;
const book=NBResponseBook(api);
let entry=null;
const clamp=(i,l,h)=>Math.max(l,Math.min(i,h));
const timeAt=t=>{
 const j=clamp(t,0,q.n-1);
 if(mode===1&&q.referenceFps)return (Math.round(j*q.referenceFps/q.fps)+.14)/q.referenceFps;
 return (j+.14)/q.fps;
};
const frameAt=t=>clamp(Math.floor(t*q.fps+.0001),0,q.n-1);
const stamp=t=>num(t);
const arrowButton=(action,text,kind,disabled=false)=>round('',kind,text,`data-do="${action}" ${disabled?'disabled':''}`);
const jump=(f,title='')=>`<button class="at-frame" type="button" data-at="${f}">${title?esc(title)+' ':''}${num(f)}</button>`;
const lab=t=>`<div class="eyeline">${esc(t)}</div>`;
const fmt=n=>String(Number(n.toFixed(4)));
const human=x=>Array.isArray(x)?'['+x.map(n=>typeof n==='number'?fmt(n):human(n)).join(', ')+']':String(x);
const label=t=>`<span class="now-label">${esc(t)}</span>`;
const angle=M=>Math.acos(clamp((M[0][0]+M[1][1]+M[2][2]-1)/2,-1,1))*180/Math.PI;
// Static geometry changes when the scene or queried pair changes.
// Moving the cursor alone leaves both SVG paths and the cut boundaries intact.
let lastRig=null;
function rigPlot(scene,highlight){
 const tag=highlight.join(',');
 if(lastRig?.scene===scene&&lastRig.tag===tag)return lastRig;
 const raw=scene.centres.map(([x,y,z])=>[.86*x-.5*z,.3*x+.5*z+.84*y]);
 const cuts=new Set(scene.cuts||[]);
 function project(lo,hi,cx,cy,w,h){
  const segment=raw.slice(lo,hi+1),xs=segment.map(p=>p[0]),ys=segment.map(p=>p[1]);
  const x=Math.min(...xs),y=Math.min(...ys),dx=Math.max(...xs)-x,dy=Math.max(...ys)-y;
  const scale=Math.min(w/(dx||1e-6),h/(dy||1e-6));
  const xy=segment.map(([a,b])=>[cx+(a-x-dx/2)*scale,cy+(b-y-dy/2)*scale].map(z=>+z.toFixed(3)));
  const path=xy.map(([a,b],i)=>(!i||cuts.has(lo+i)?'M':'L')+a+' '+b).join('');
  return {at:i=>xy[i-lo],path,lo,hi};
 }
 const all=project(0,raw.length-1,180,55,305,82);
 const [i,j]=highlight;
 let local=null;
 if(highlight.length===2&&0<=i&&i<j&&j<raw.length){
  const a=all.at(i),b=all.at(j);
  if(Math.hypot(a[0]-b[0],a[1]-b[1])<18)local=project(i,j,222,150,215,43);
 }
 return lastRig={scene,tag,all,local};
}
function rigFigure(scene,t=0,highlight=[]){
 const {all,local}=rigPlot(scene,highlight);
 const dot=(xy,r,c)=>xy?`<circle cx="${xy[0]}" cy="${xy[1]}" r="${r}" fill="${c}" stroke="#fff" stroke-width="1.6"/>`:'';
 function plot(g,id,query){
  const p=g.at(t);
  return `<path d="${g.path}" fill="none" stroke="#de493b" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
    ${query?'':dot(g.at(0),4.3,'#242733')}
    ${highlight.map(i=>dot(g.at(i),4.6,'#d93123')).join('')}
    <g id="${id}" visibility="${p?'visible':'hidden'}" transform="translate(${p||[0,0]})">
      <circle r="7.5" stroke="#fff" stroke-width="4.5" fill="none"/>
      <circle r="7.5" stroke="#2463ef" stroke-width="2.6" fill="none"/>
    </g>`;
 }
 const zoom=local?`<path d="M12 110H348" stroke="#c8cfd9"/>
   <text x="14" y="144" font-size="12" font-weight="600" fill="#323c4f">${L('Detail','局部放大')}</text>
   <text x="14" y="161" font-size="12" fill="#323c4f">${local.lo}–${local.hi}</text>
   ${plot(local,'rigDetailCursor',true)}`:'';
 return `<svg class="rig" viewBox="0 0 360 ${local?190:110}" aria-hidden="true">${plot(all,'rigCursor',false)}${zoom}</svg>`;
}
function moveRig(diag,scene,f,hi){
 const {all,local}=rigPlot(scene,hi);
 function move(id,xy){
  const node=diag.querySelector('#'+id);
  if(!node)return;
  node.setAttribute('visibility',xy?'visible':'hidden');
  if(xy)node.setAttribute('transform','translate('+xy+')');
 }
 move('rigCursor',all.at(f));
 if(local)move('rigDetailCursor',local.at(f));
}
function posePanel(a){
 const rows=a.R.map((r,i)=>r.concat([a.translation[i]]));
 return `<div class="matrix-panel"><span>R</span><span>t</span><div>${rows.flatMap(r=>r.map(z=>`<code>${z.toFixed(4)}</code>`)).join('')}</div></div>
   <p class="muted">${L('Rotation','旋转角')} ${angle(a.R).toFixed(2)}° · ‖t‖ ${Math.hypot(...a.translation).toFixed(3)}</p>`
}
// The stereo clip stores two synchronized views consecutively. Navigation below
// uses absolute film frames. The point and calibration tables use time within a view.
function pathURL(){
 const remote=window.NB_PUBLIC ?? /\/play\/(?:index\.html)?$/.test(location.pathname);
 const params=new URLSearchParams({lang:L('en','zh'),scene:q.scene});params.set('build','9f8e69e9ac65');
 if(opened)params.set('review','1');
 return (remote?'../':'')+'paths/index.html?'+params;
}
function pathTools(){
 const {times,split_at_frame:split}=q.context;
 const row=(camera,offset)=>`<div class="surface-frames"><strong>${camera}</strong>${times.map(t=>{
   const f=offset+t,name=camera+' · t = '+t+' · '+L('frame ','帧 ')+f;
   return `<button type="button" class="at-frame" data-at="${f}" aria-label="${name}" title="${name}">${f}</button>`
 }).join('')}</div>`;
 return `<div class="surface-tools">
   <div class="surface-pair"><span id="surface-now"></span>
     <a id="surface-open" href="${pathURL()}" target="_blank" rel="noopener">${icon('cube')}${L('Open both views in 3D','打开双视角三维图')}${icon('enter')}</a>
   </div>${row('A',0)}${row('B',split)}
 </div>`;
}
function pathSeed(){
 const c=q.context;
 const rows=c.times.map((t,j)=>`<div class="surface-rig"><b>t = ${t}</b>
   <code>A [${c.rig_A[j].join(', ')}]</code>
   <code>B [${c.rig_B[j].join(', ')}]</code></div>`).join('');
 return `<div class="surface-seed">
   <div><strong>xyz0</strong><span>[${c.xyz0.join(', ')}]</span></div>
   <div><strong>xy0</strong><span>A [${c.xy0[0].join(', ')}] &nbsp; B [${c.xy0[1].join(', ')}]</span></div>
   <details>
     <summary>${L('Camera calibration','相机标定')}</summary>
     <p>${L('Principal point','主点')} [${c.principal.join(', ')}] px</p>
     <p>${L('Pixel offsets','像素采样偏移')} &nbsp; A [${c.sample_offset[0].join(', ')}] &nbsp; B [${c.sample_offset[1].join(', ')}]</p>
     <p>[f_px, qx, qy, qz, qw, tx, ty, tz]</p>${rows}
   </details></div>`;
}
function pathOverlay(i){
 const c=q.context,view=Number(i>=c.split_at_frame),t=i-view*c.split_at_frame,j=c.times.indexOf(t);
 const camera=view?'B':'A';
 $('#surface-now').textContent=camera+' · t = '+t;
 const xy=j===0?c.xy0[view]:opened&&j>0?q.surfaceUV?.[j]?.[view]:null;
 if(!xy)return '';
 const [x,y]=xy;
 return `<g class="surface-mark" data-camera="${camera}" data-time="${t}" fill="none">
   <circle cx="${x}" cy="${y}" r="7" stroke="#0b101c" stroke-width="5" vector-effect="non-scaling-stroke"/>
   <circle cx="${x}" cy="${y}" r="7" stroke="#ffca64" stroke-width="2.4" vector-effect="non-scaling-stroke"/>
   <circle cx="${x}" cy="${y}" r="1.6" fill="#ffca64" stroke="#070a11" stroke-width="1.25" vector-effect="non-scaling-stroke"/>
 </g>`;
}
function context(){
 const c=q.context;
 if(q.fmt==='path3d')return pathSeed();
 if(reading)return `<div class="frame-list">${c.frames.map(i=>jump(i)).join('')}</div>`;
 if(q.fmt==='boxes')return `<div class="row initial">${jump(c.seed_frame,L('Seed','初始帧'))}<code>${human(c.seed_box_xyxy)}</code></div>
   <div class="frame-list">${c.frames.map(i=>jump(i)).join('')}</div>`;
 if(q.fmt==='camera')return `<div class="frame-list">${jump(c.frame_i,'i')+jump(c.frame_j,'j')}</div>
   <div class="technical"><code>f = ${human(c.focal_length_pixels)} px</code><code>c = ${human(c.principal_point_xy)}</code><code>δ = ${human(c.sample_offset_xy)}</code></div>`;
 if(q.skill==='scene_ocr')return `<div class="frame-list">${jump(0,L('Scene','环境'))+jump(c.split_at_frame,L('Close-up','近景'))}</div>`;
 if(c.split_at_frame)return `<div class="frame-list">${jump(0,L('First clip','前段'))+jump(c.split_at_frame,L('Second clip','后段'))}</div>`;
 if(c.measurement_frames)return `<div class="frame-list">${c.measurement_frames.map(i=>jump(i)).join('')}</div>`;
 if(c.window)return `<div class="frame-list">${jump(c.window[0],L('Start','起'))+jump(c.window[1]-1,L('End','止'))}</div>`;
 return ''
}
function answerOptions(){
 if(q.choices)return Object.entries(T(q.choices));
 return Object.entries(wordOptions[q.fmt]||{}).map(([k,p])=>[k,T(p)]);
}
function form(){
 const opts=answerOptions();
 if(opts.length)return `<div class="answers" id="answer-choices">${opts.map(([k,text],i)=>`<button class="option" data-answer="${k}" aria-pressed="false"><b>${q.choices?k:i+1}</b><span>${esc(text)}</span></button>`).join('')}</div>`;
 if(['count','frame','code','text3','text4'].includes(q.fmt)){
   const number=['count','frame'].includes(q.fmt);
   return `<div class="your-answer"><input type="${number?'number':'text'}" ${number?'min="0" step="1"':'maxlength="32"'} autocomplete="off" autocapitalize="off" aria-label="${L('Your answer','你的答案')}" placeholder="${L('Your answer','你的答案')}" id="your-value">
      ${q.fmt==='frame'?button('clock',L('Use current frame','填入当前帧'),'data-do="useframe"','btn sm'):''}</div>`
 }
 if(q.fmt==='boxes')return `<div class="draw-ui"><div class="row">${button('show',L('Draw boxes','手动画框'),'data-do="draw"','btn sm')}<span id="draw-count">0 / 8</span></div>
   <div id="draw-tools" hidden><p>${L('Draw around visible parts only. If the target is fully hidden, use the button below.','只框住目标在这一帧可见的部分。完全遮挡时按下方按钮。')}</p>
   ${button('',L('Hidden in this frame','该帧完全不可见'),'data-do="hidden"','linkbtn')}</div></div>`;
 return entry?.form()||''
}
function scoring(){
 switch(q.fmt){
  case 'path3d':{
    const limit=Number((.02*q.context.xyz0[2]).toPrecision(7));
    return L('PCK is the fraction of seven positions with 3D error at or below 2% of the starting depth (about '+limit+' here). The seed is excluded.','PCK 是后续七个位置中，三维误差不超过起始深度 2%（本题约为 '+limit+'）的比例。起点不计分。');
  }
  case 'frame':return L('A hit is within 125 ms (±'+Math.floor(q.fps/8)+' frames). The ±3-frame result is diagnostic.','误差不超过 125 毫秒（±'+Math.floor(q.fps/8)+' 帧）即命中。±3 帧结果仅供参考。');
  case 'camera':case 'pose':return L('Rotation angle error and translation error. A joint hit is within 5° and 0.1 units.','报告旋转角误差、平移误差，以及是否同时落在 5° 和 0.1 单位内。');
  case 'boxes':return L('Report IoU on visible targets and F1 for both states. Recovery requires every hidden probe in a gap to be marked hidden and the next visible box to reach IoU ≥ 0.50.','可见帧算框的交并比。可见、遮挡两类各算 F1。一段遮挡的计分点全部填零框，且重现后的首个计分框 IoU ≥ 0.50，计为一次成功找回。');
  case 'point96':case 'point_track':return L("On frames with a visible reference centre, report mean Euclidean error and the fraction within 6 px on the 288 × 192 grid. Visibility F1 uses all "+q.n+" frames, with visible as the positive class.","仅对真值圆心可见帧，按 288 × 192 网格报告平均欧氏误差及误差不超过 6 像素的比例。全部 "+q.n+" 帧以可见为正类计算 F1。");
  case 'translation2':case 'se2':return L('Euclidean error in cells. A hit requires translation within ¼ cell and any requested turn within 5° modulo 360°.','平移按格点欧氏误差计，命中容差为四分之一格。如有转动，周期角度误差还需在 5° 内。');
  case 'count':return L('Exact match and absolute count error.','计数完全匹配及绝对误差。');
  case 'code':case 'text3':case 'text4':return L('Exact transcription and character error rate.','报告精确匹配和字符错误率。');
  case 'mesh':return L('Depth agreement within 5%, moving-surface depth, scene-flow recall and static-surface recall.','评估 5% 阈值内的深度一致性、运动表面深度、场景流召回和静止区域召回。');
  default:return L('Exact match.','按选项完全匹配计分。')
 }
}
function review(){
 const src=q.source||{},a=q.answer,c=q.context,opts=answerOptions();
 let value='',body='',foot='',at=[];
 if(opts.length){
   const txt=opts.find(([key])=>key===a)[1];
   value=(q.choices?a+' · ':'')+esc(txt)
 }else if(q.fmt==='frame'){value=L('Frame ','第 ')+a+L('',' 帧');at=[a]}
 else if(q.fmt==='path3d'){
   value=L('Seven 3D positions','七个三维位置');
 }
 else if(q.fmt==='boxes'){
   value=L('Eight target boxes','八个目标框');
   body+=`<div class="answer-frames">${a.map((b,j)=>`<div>${jump(c.frames[j])}<code>${human(b)}</code></div>`).join('')}</div>`
 }else if((q.fmt==='point96'||q.fmt==='point_track')){
   value=L('Centre trajectory','圆心轨迹');
   body=`<p class="muted">${L('Only the solid portion counts toward position accuracy. The dashed portion shows the simulated hidden path for context.','实线为计分的可见轨迹，虚线仅展示模拟中的被挡轨迹。')}</p>`;
 }else if(['camera','pose'].includes(q.fmt)){
   value=q.fmt==='camera'?'Tᵢ←ⱼ':'[ R | t ]';body=posePanel(a);
   if(q.fmt==='camera'){body+=rigFigure(scene(q.scene),displayed,[c.frame_i,c.frame_j])}
 }else value=esc(human(a));
 if(src.peak_frame!==undefined)at=[src.peak_frame];
 else if(src.observations)at=src.observations.filter(x=>Number.isInteger(x)&&x<q.n);
 if(at.length)body+=`<div class="frame-list">${at.map(i=>jump(i)).join('')}</div>`;
 if(q.skill==='scene_ocr'){
  body+=`<figure class="parallax"><div><figure><img width="288" height="192" src="atlas/parallax/${q.id}-still.png?v=993f8e0f6185" alt=""><figcaption>${L('One frame','单帧')}</figcaption></figure>
    <figure><img width="288" height="192" src="atlas/parallax/${q.id}.png?v=993f8e0f6185" alt=""><figcaption>${L('Movement in the close-up','近景中的变化')}</figcaption></figure></div></figure>`
 }
 foot=q.evidence?T(q.evidence):'';
 const has=chosen!=null&&chosen!=='';
 let verdict=has?(String(chosen)===String(a)?L('Match','匹配'):L('Different','未匹配')):'';
 if(has&&opts.length&&String(chosen)!==String(a)) {
   const item=opts.find(([code])=>code===chosen);
   if(item)body='<p class="prior-choice">'+L('Your choice','你的选择')+' · '+esc((q.choices?chosen+' · ':'')+item[1])+'</p>'+body;
 }
 if(q.fmt==='frame'&&has)verdict='Δ '+Math.abs(Number(chosen)-a)+L(' frames',' 帧');
 return `<div class="answer-body">${lab(L('Reference','参考答案')+(verdict?'  ·  '+verdict:''))}<h3>${value}</h3>${entry?.results(a)||''}${body}
   ${measurements.plot()}
   ${foot?`<p class="evidence-copy">${esc(foot)}</p>`:''}
   <p class="muted">${scoring()}</p>
   <button class="linkbtn" data-do="saveAnswer">${icon('download')}${L('Reference JSON','参考答案 JSON')}</button></div>`
}
function paint(i){
 const c=q.context;
 let art='';
 const rect=(box,color='#6bffd2',dash=false)=>{
   if(!box||!box[2])return '';
   const [x,y,X,Y]=box;
   return `<rect x="${x}" y="${y}" width="${X-x}" height="${Y-y}" fill="none" stroke="#09242d" stroke-width="4" vector-effect="non-scaling-stroke" opacity=".75"/><rect x="${x}" y="${y}" width="${X-x}" height="${Y-y}" fill="none" stroke="${color}" stroke-width="2.3" vector-effect="non-scaling-stroke" ${dash?'stroke-dasharray="5 3"':''}/>`
 };
 function trail(p,vis){
   let d='',hidden='',prev=null,old=-1;
   p.forEach((a,j)=>{
    if(a&&prev){
      const gap=vis&&(!vis[j]||!vis[j-1])?1:0;
      const seg=(gap===old?'':'M'+prev)+'L'+a;
      if(gap)hidden+=seg;else d+=seg
      old=gap
    }else old=-1;
    prev=a
   });
   return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="${d}" stroke="#12243a" stroke-width="4" vector-effect="non-scaling-stroke" opacity=".7"/>
    <path d="${d}" stroke="#ffce56" stroke-width="2.25" vector-effect="non-scaling-stroke"/>
    <path d="${hidden}" stroke="#ffce56" stroke-width="2.5" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/></g>`
 }
 const mark=(x,y,r=2,color='#ffcb41')=>`<circle cx="${x}" cy="${y}" r="${r}" stroke="#232b3a" stroke-width="1.3" vector-effect="non-scaling-stroke" fill="${color}"/>`;
 if(q.fmt==='boxes'){
   if(i===c.seed_frame)art+=rect(c.seed_box_xyxy,'#99c7ff');
   const j=c.frames.indexOf(i);
   if(j>=0&&boxes[j])art+=rect(boxes[j],'#fe8664',opened);
   if(temp)art+=rect(temp,'#fe9469');
   if(opened&&i>=c.seed_frame){
     const pass=NBBoxes[q.id],curve=pass.slice(c.seed_frame,i+1).map(([x,y,X,Y])=>X?[(x+X)/2,(y+Y)/2]:null);
     art+=trail(curve);
     for(const f of c.frames)if(f<=i&&curve[f-c.seed_frame])art+=mark(...curve[f-c.seed_frame],1.9);
     art+=rect(pass[i]);
   }
 }
 if(q.fmt==='path3d')art+=pathOverlay(i);
 if((q.fmt==='point96'||q.fmt==='point_track'))art+=entry?.drawing(i)||'';
 if((q.fmt==='point96'||q.fmt==='point_track')&&opened){
    const p=q.answer.slice(0,entry?.slots().length?q.n:i+1).map(([x,y])=>[q.w*x,q.h*y]);
    art+=trail(p,q.answer.map(a=>a[2]));
    art+=mark(...p[i],q.w/95,q.answer[i][2]?'#6bffd2':'#ffd979')
 }
 if(q.skill==='scene_ocr'&&opened)art=rect(NBBoxes[q.id][i]);
 if(opened&&marks)art+=marks.draw(i);
 svg.innerHTML=art;
 const note=$('#ff');let info='';
 if(c.split_at_frame&&q.fmt!=='path3d')info=i<c.split_at_frame?L('First clip','前段'):L('Second clip','后段');
 if(q.skill==='scene_ocr')info=i<c.split_at_frame?L('Scene','环境'):L('Close-up','近景');
 if(q.fmt==='boxes'&&c.seed_frame===i)info=L('Seed frame','初始帧');
 if(q.fmt==='boxes'&&c.frames.includes(i))info=L('Target ','目标帧 ')+(c.frames.indexOf(i)+1)+'/8';
 if(q.fmt==='frame'&&opened&&i===q.answer)info=L('Reference frame','参考帧');
 if(q.fmt==='boxes'&&opened&&!NBBoxes[q.id][i][2])info+=(info?' · ':'')+L('Fully hidden','完全遮挡');
 note.hidden=!info;if(info)note.textContent=info;
}
function geometryInfo(){return ''}
function helpText(){
 if(reading)return L('One persistent mesh with part transforms at eight instants.','提交共享拓扑的网格及八个时刻的部件变换。');
 return T(q.format)
}
function showPanel(){
 const meta=q.phase===1?L('Controlled','基础实验'):sceneName(q.scene);
 const label1=reading?L('Reconstruction','独立重建'):groupName(q.group);
 const desc=reading?L('Dynamic scene reconstruction','动态场景重建'):skill(q);
 return `<div class="view-head sides">
   <div class="row head-left"><span class="color-mark" style="background:${reading?'#47556b':NBMap.colors[q.group][0]}"></span>
   <div><h2 id="dialog-title">${esc(label1)} <span class="v-count">${reading?'':num(q.no)}</span></h2><div class="subtitle">${esc(meta)} · ${esc(desc)}</div></div></div>
   <div class="row view-nav">
    ${pool.length>1?arrowButton('prev',L('Previous question','上一题'),'prev',idx===0)+arrowButton('next',L('Next question','下一题'),'next',idx===pool.length-1):''}
    ${round('closeviewer','close',L('Close','关闭'),'data-dismiss="viewer"')}
   </div>
 </div>
 <div class="review-grid"><div class="left-film">
   ${q.quartet?`<div class="nb-four"><span>${L('Take 1 of 4','当前为片段 1 / 4')}</span><a target="_top" href="../skeleton/?lang=${L('en','zh')}&amp;build=9f8e69e9ac65#Q${num(q.no)}">${L('Compare all four takes','对比同题的四段视频')}</a></div>`:''}
   <div class="player" id="stage">
    <div id="screen" style="aspect-ratio:${q.w}/${q.h};--ar:${q.w/q.h}">
      <video id="input-video" playsinline muted preload="auto" disablepictureinpicture></video>
      <video id="ref-video" playsinline muted preload="none" disablepictureinpicture hidden></video>
      ${dual()?'<video id="part-video" playsinline muted preload="none" disablepictureinpicture hidden></video>':''}
      <svg id="overlay" aria-hidden="true" viewBox="0 0 ${q.w} ${q.h}" preserveAspectRatio="none"></svg>
      <span id="build" role="status">${L('Loading motion…','正在加载画面…')}</span><span id="ff" hidden></span><div class="play-icon" hidden>${icon('play')}</div>
      <div id="media-error" hidden>${L('Playback unavailable. Reload to try again.','暂时无法播放。请重新载入试题。')}</div>
    </div>
    <div class="playbar"><div class="range-wrap"><div id="mark-strip"></div>
       <input type="range" min="0" max="${q.n-1}" step="1" value="0" id="scrub" aria-label="${L('Frame','帧号')}"></div>
       <div class="sides play-tools"><div class="row">
       ${arrowButton('play',L('Play / pause','播放或暂停'),'play')}
       ${arrowButton('stepback',L('Previous frame','上一帧'),'rev')+arrowButton('step',L('Next frame','下一帧'),'step')}
       <span class="clock"><b id="current">000</b> <span>/ ${num(q.n-1)}</span></span></div>
       <div class="row">
       <select aria-label="${L('Speed','播放速度')}" id="rate">${[.25,.5,1,1.5,2].map(r=>`<option value="${r}" ${r===speed?'selected':''}>${r}×</option>`).join('')}</select>
       ${arrowButton('full',L('Enlarge video','放大画面'),'focus')}
       </div></div></div>
    <div id="landmark-key" class="landmark-keys" role="group" aria-label="${L('Measurement overlays','实测标注')}" hidden></div>
   </div>
   ${q.fmt==='path3d'?pathTools():''}
   <div class="sides modes">
    <div id="modes"></div>
    ${window!==window.parent?button('link',L('Share','分享'),'data-share-q','linkbtn share-q'):''}
   </div>
   <p id="media-note" class="muted"></p>
   <div class="film-facts">${esc(T(NoisyData.textures[q.texture]))} <i></i> ${q.w} × ${q.h} <i></i> ${q.n} ${L('frames','帧')} <i></i> ${q.fps} fps</div>
 </div>
 <div class="question-side">
   <div class="eyeline">${reading?L('Separate track','单独计分'):'Phase '+q.phase} &nbsp; · &nbsp; ${L('Frame numbers start at 0','帧号从 0 开始')}</div>
   <p class="question">${esc(T(q.questions))}</p>
   ${q.phase===2&&q.fmt!=='camera'?'<a target="_top" href="../scene/?lang='+L('en','zh')+'#DESC-'+q.scene+'">'+L('Describe this scene','同场景 · 一句话问答')+'</a>':''}
   ${context()}<p class="format-guide">${esc(helpText())}</p>
   ${reading?geometryInfo():form()}
   <div class="review-actions">${button('eye',reading?L('Show scene film','查看场景视频'):L('Reveal reference','显示参考答案'),'data-do="reveal"','btn dark')}
   ${!reading&&answerOptions().length?'<button hidden type="button" data-do="choices" aria-expanded="false" aria-controls="answer-choices" class="linkbtn">'+L('Show choices','查看选项')+'</button>':''}</div>
   ${entry?.footer()||''}
   <div id="solution" hidden></div>
 </div></div>`;
}
function dual(){
 return !q.noLegacy&&q.skill==='paired_motion'&&NBPairColour.includes(q.scene)
}
function modes(){
 const opts=[[0,L('Input','输入')],[1,modeTitle()]];
 if(dual())opts.push([2,L('Geometry','几何')]);
 return opts
}
function modeTitle(){
 if(dual()||(q.skill==='paired_motion'&&q.noLegacy))return L('Colour','彩色');
 if(q.texture==='pointlight')return L('Trails','运动拖影');
 if(q.skill==='paired_motion'||q.phase===1&&q.scene.charAt(0)==='D'||q.phase===1&&q.scene.charAt(0)==='V')return L('Geometry','几何');
 return L('Reference','参考画面')
}
function modeNote(){
 if(q.fmt==='path3d')return opened?
   L('Gold marks the same surface point at each measured time. Each column pairs two synchronized frames.','金色标记表示各采样时刻的同一个表面点。上下两行同列的画面对应同一时刻。'):
   L('Gold marks the starting point in both views. Each column pairs two synchronized frames.','金色标记表示两个视角下的起点。上下两行同列的画面对应同一时刻。');
 if(!opened)return L('Press Space to play. Use ← and → to step one frame.','空格播放或暂停，左右方向键逐帧查看。');
 if(mode===0)return L('Input view. Reference overlays are for review only.','输入画面。复核时的叠加标注不提供给模型。');
 if(mode===1&&q.referenceFps===60)return L('Colour and input share the same 60 fps timeline.','彩色对照与噪声输入共用 60 fps 时间轴。');
 if(q.noLegacy&&q.skill==='paired_motion')return L('Synchronized reference clip for this view. The model sees only the input.','当前视角的同步参考画面。模型只接收输入视频。');
 if(q.skill==='paired_motion'){
   if(mode===1&&dual())return L('The contour follows the visible part. The dot projects its 3D anchor, even behind another surface.','轮廓沿实测部件的可见区域绘制。圆点是三维锚点的投影，被遮挡时也显示。');
   return L('Geometry view. Teal marks the assembly, orange the measured part.','几何回放中，青色标出组件，橙色标出测量部件。')
 }
 if(marks)return marks.note;
 if(q.texture==='pointlight')return L('A fading trail shows earlier positions of all points.','拖影显示所有光点最近经过的位置。');
 if(q.fmt==='boxes')return L('Green encloses visible pixels. The path breaks at full occlusion. The colour view is for review only.','绿框仅覆盖可见部分，完全遮挡时不显示框。彩色参考画面只用于人工复核。');
 if(q.phase===1)return L('Same design and motion with the original geometric rendering.','保留同一组几何和运动，查看着色或轮廓。');
 return L('Reference film at the same time. Excluded from the model packet.','同步的参考画面只用于人工复核。')
}
let run=0,currentMedia=null;
function playerState(){
 const btn=$('[data-do="play"]');if(!btn)return;
 const playing=!!currentMedia.nbCue||!currentMedia.paused&&!currentMedia.ended;
 btn.innerHTML=icon(playing?'pause':'play');
 $('.play-icon').hidden=playing||drawing||entry?.editing()||!$('#media-error').hidden
}
function update(f,force=false){
 if(!dialog.open||(!force&&f===displayed))return;
 displayed=f;timeline.value=String(f);frameReadout?.(f);entry?.focusAt(f);
 timeline.style.setProperty('--done',(100*f/(q.n-1))+'%');
 $('#current').textContent=stamp(f);
 $$('.at-frame').forEach(b=>b.classList.toggle('current',+b.dataset.at===f));
 if(svg)paint(f);
 const diag=$('.rig');
 if(diag&&q.phase===2){
   const c=q.context;
   const hi=reading?c.frames:[c.frame_i,c.frame_j];
   moveRig(diag,scene(q.scene),f,hi)
 }
}
function present(media){
 if(media!==currentMedia||!media.isConnected||!dialog.open)return;
 ref.hidden=media!==ref;vid.hidden=media!==vid;
 if(geometry)geometry.hidden=media!==geometry
}
function seek(f,stop=true,automatic=false,resume=false){
 if(!automatic){run++;playWhenReady=false}
 if(stop){window.NBDisplay?.unprime(currentMedia);currentMedia.pause()}
 const i=clamp(Math.round(f),0,q.n-1);
 const media=currentMedia, requested=timeAt(i),ticket=run;
 if(media.tagName==='CANVAS'){
   media.currentTime=requested;
   if(media.readyState>=2)present(media);
   if(resume&&playWhenReady)play(media)
 }
 else{
   // When the user scrubs quickly, only send the last position to the
   // decoder. Identical overlapping seeks can strand a paused video.
   cancelAnimationFrame(media.seekRequest);
   media.seekRequest=requestAnimationFrame(()=>{
     media.seekRequest=0;
     if(media!==currentMedia||!media.isConnected||!dialog.open)return;
     if(media.readyState<1)return;
     if(Math.abs(media.currentTime-requested)>.00001||media.readyState<2)media.currentTime=requested;
     if(!media.seeking&&media.readyState>=2)present(media);
     if(ticket===run&&resume&&playWhenReady)play(media)
   });
 }
 update(i,true);
 playerState()
}
/* nb-viewport-48 */
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden||!dialog.open||!currentMedia)return;
 playWhenReady=false;
 if(currentMedia.nbCue||!currentMedia.paused)seek(displayed);
});
function play(v=currentMedia){
 if(!v||v!==currentMedia||!dialog.open||document.hidden)return;
 if(v.ended)seek(0);
 v.playbackRate=speed;
 v.muted=true;
 // nb-atlas-start-48
 const ticket=run
 const active=()=>ticket===run&&v===currentMedia&&dialog.open&&!document.hidden
 function begin(){
   if(!active())return
   const promise=v.play()
   if(promise)promise.catch(()=>{if(active())playerState()})
 }
 if(v.tagName==='VIDEO'&&window.NBDisplay&&q.fps===60){
   NBDisplay.prime(v,displayed,active,begin)
   if(v.nbCue)playerState()
 }else begin()
}
function toggle(){
 entry?.stop();
 if(drawing)endDraw();
 const resume=!currentMedia.nbCue&&(currentMedia.paused||currentMedia.ended);
 if(currentMedia.readyState<1){showMode(mode,!playWhenReady,displayed);return}
 run++;playWhenReady=resume;
 if(resume)play()
 else if(currentMedia.tagName==='VIDEO'){seek(displayed);playerState()}
 else currentMedia.pause()
}
function showMode(next,continuePlay=!!currentMedia.nbCue||!currentMedia.paused||!!(playWhenReady&&(currentMedia.readyState<2||currentMedia.seekRequest)),f=displayed){
 const serial=++run;mode=next;playWhenReady=continuePlay;
 window.NBDisplay?.unprime(vid);window.NBDisplay?.unprime(ref)
 vid.pause();ref.pause();geometry?.pause();
 currentMedia=mode===2?geometry:mode===1?ref:vid;
 // Leave the previous frame visible until the replacement arrives at the requested time.
 $('#media-error').hidden=!currentMedia.dataset.unavailable;
 $('#modes').innerHTML=opened&&(q.fmt!=='path3d'||q.ref)?segment(modes(),mode,'mode',L('Display','显示模式')):label(L('Model input','模型输入'));
 $('#media-note').textContent=modeNote();
 const media=currentMedia;
 $('#build').hidden=media.readyState>=1||!!media.dataset.unavailable;
 function ready(){
   if(media!==currentMedia||!media.isConnected||!dialog.open)return;
   // A manual seek cancels autoplay, not the loaded state of the current media.
   $('#build').hidden=true;
   media.onloadedmetadata=null;
   media.playbackRate=speed;
   seek(serial===run?f:displayed,true,true,serial===run&&continuePlay)
 }
 if(media.readyState>=1)ready();else{
   media.onloadedmetadata=ready;
   if(mode&&!media.getAttribute('src')){
     NBClip(media,mode===2?'atlas/geometry/'+q.scene+'.mp4':'atlas/reference/'+q.ref+(q.basicRev47?'?v='+q.basicRev47:''))
   }
 }
}
/* nb-cadence48 */
// nb-matchclock-48
const samplePicture=el=>el.tagName==='VIDEO'&&window.NBDisplay?.canSample;
function motion(stamp){
 const media=currentMedia;
 if(!dialog.open)return;
 if(!media.seekRequest&&!media.paused&&(!media.seeking||window.NBFrames?.wrapping(media))&&!dragging){
   if(samplePicture(media)){
     if(media.readyState>=2||window.NBFrames?.wrapping(media))update(frameAt(NBDisplay.timeOf(media,stamp)))
   }else if(!media.requestVideoFrameCallback)update(frameAt(media.paintAt&&stamp!==undefined?media.paintAt(stamp):media.currentTime))
 }
 clock=requestAnimationFrame(motion)
}
function switchToRaster(){
 if(q.texture==='pointlight'||q.directVideo||vid.tagName==='CANVAS')return false;
 const old=vid, showing=currentMedia===old;
 const resume=old.readyState===0?playWhenReady:!old.paused;
 old.onerror=old.onpause=old.onseeked=old.onplay=old.onplaying=null;
 stopWatching(old);old.pause();old.removeAttribute('src');old.load();
 vid=NBPixels(q);vid.id='input-video';vid.hidden=!showing;
 old.replaceWith(vid);observe(vid);
 if(q.no>=1&&q.no<=46&&(q.recipe||q.exactGray||q.cells))vid.nbBasic47=window.NBBasic?.attach(vid);
 else if(q.no>50&&q.texture!=='pointlight')vid.nbBasic47=window.NBSoft?.attach(vid,{/* nb-spatial-AA */scene:q.phase===2&&q.texture==='binary',zh:L('en','zh')==='zh',after:document.getElementById('media-note')});
 if(showing){currentMedia=vid;showMode(0,resume,displayed)}
 vid.begin();return true
}
function stopWatching(media){
 media.onloadedmetadata=null;
 if(media.nbVideoFrame!=null)media.cancelVideoFrameCallback?.(media.nbVideoFrame);
 media.nbVideoFrame=null
}
function observe(media){
 media.loop=true;media.muted=true;
 const current=()=>media===currentMedia&&dialog.open;
 media.onplay=media.onplaying=()=>{if(current())playerState()};
 media.onpause=()=>{
   if(!current())return;
   if(media.tagName==='CANVAS'&&media.readyState>=1&&!dragging)update(frameAt(media.currentTime));
   playerState()
 };
 media.onseeked=()=>{
   if(current()&&!media.seekRequest&&!media.seeking){
     present(media);
     if(!dragging&&(media.paused||!media.requestVideoFrameCallback))update(frameAt(media.currentTime))
   }
 };
 media.onerror=()=>{
   if(media===vid&&dialog.open&&switchToRaster())return;
   if(current()&&(media.getAttribute('src')||media.dataset.unavailable)){$('#build').hidden=true;$('#media-error').hidden=false;playerState()}
 };
 if(media.requestVideoFrameCallback&&!samplePicture(media)){
   function frame(_,info){
    if(!dialog.open||!media.isConnected||media.nbVideoFrame===null)return;
    if(current()&&!media.hidden&&!media.seekRequest&&!media.paused&&!dragging&&!media.seeking)update(frameAt(info.mediaTime));
    media.nbVideoFrame=media.requestVideoFrameCallback(frame)
   }
   media.nbVideoFrame=media.requestVideoFrameCallback(frame)
 }
}
function marksFor(){
 let c=q.context;
 if(q.fmt==='path3d')return [...c.times,...c.times.map(t=>t+c.split_at_frame)];
 if(q.fmt==='boxes')return [c.seed_frame,...c.frames];
 if((q.fmt==='point96'||q.fmt==='point_track'))return entry?.slots()||[];
 if(reading)return c.frames;
 if(q.fmt==='camera')return [c.frame_i,c.frame_j];
 if(c.measurement_frames)return c.measurement_frames;
 if(c.split_at_frame)return [c.split_at_frame];
 if(c.window)return [...c.window.slice(0,1),c.window[1]-1];
 return []
}
function markStrip(){
 const marks=marksFor();
 $('#mark-strip').innerHTML=marks.map(i=>`<i style="left:${100*i/(q.n-1)}%"></i>`).join('')+
   (opened&&q.fmt==='frame'?`<i class="amber" style="left:${100*q.answer/(q.n-1)}%"></i>`:'');
}
function resolve(f){
 if(Number.isFinite(f))return clamp(f,0,q.n-1);
 if(q.fmt==='path3d'){
   const {times,split_at_frame:split}=q.context, t=displayed%split;
   const sample=times.includes(t)&&t>0?t:times.slice(1).reduce((a,b)=>Math.abs(b-t)<Math.abs(a-t)?b:a);
   return displayed-t+sample;
 }
 if(q.fmt==='boxes')return q.context.seed_frame;
 if(q.fmt==='frame')return q.answer;
 if(q.fmt==='camera')return q.context.frame_i;
 if(q.source?.peak_frame!==undefined)return q.source.peak_frame;
 if(q.source?.observations?.length)return clamp(q.source.observations[0],0,q.n-1);
 return displayed
}
function choiceView(expanded=false){
 const control=$('[data-do="choices"]');if(!control)return;
 control.hidden=!opened;control.textContent=expanded?L('Hide choices','收起选项'):L('Show choices','查看选项');
 control.setAttribute('aria-expanded',String(expanded));
 $('#answer-choices').hidden=opened&&!expanded;
 $('.format-guide').hidden=opened;
}
function reveal(at=undefined){
 opened=!opened;
 entry?.setReview(opened);
 if(drawing)endDraw();
 const btn=$('[data-do="reveal"]');
 btn.innerHTML=icon('eye')+ (opened?(reading?L('Hide scene film','隐藏场景视频'):L('Hide reference','收起参考')):(reading?L('Show scene film','查看场景视频'):L('Reveal reference','显示参考答案')));
 btn.classList.toggle('dark',!opened);
 choiceView();
 $$('.option').forEach(b=>{
    b.disabled=opened;b.classList.toggle('correct',opened&&q.answer===b.dataset.answer);
    b.classList.toggle('incorrect',opened&&chosen===b.dataset.answer&&chosen!==q.answer)
 });
 const test=$('#your-value');
 if(test){
    chosen=entry.literal();test.disabled=opened;
    $('.your-answer').hidden=opened&&(chosen===null||chosen==='');
    $('.format-guide').hidden=opened
 }
 for(let b of $$('[data-do="draw"],[data-do="useframe"]'))b.disabled=opened;
 let x=$('#solution');x.hidden=!opened||reading;
 marks=NBLandmarks(opened&&!reading&&!q.noLegacy?q:null,api,$('#landmark-key'),()=>paint(displayed));
 paint(displayed);
 measurements=opened&&!reading?NBMeasurements(q,api):null;
 x.innerHTML=measurements?review():'';
 entry?.display();
 frameReadout=measurements?.bind(x,seek);frameReadout?.(displayed);
 markStrip();
 const f=opened?resolve(at):displayed;
 if(q.fmt==='path3d'){
   $('#surface-open').href=pathURL();
   showMode(0,false,f);
 }else showMode(opened?1:0,opened&&!Number.isFinite(at)&&!['camera','frame','code'].includes(q.fmt)&&!q.source?.observations,f);
 if(!reading)url({q:q.id,scene:document.querySelector('#scene-detail[open]')?q.scene:'',review:opened?'1':'',at:opened?String(f):''});
 if(q.fmt==='path3d'){
   const panel=$('.question-side');
   if(innerWidth>880)panel.scrollTop=opened?$('.review-actions').getBoundingClientRect().top-panel.getBoundingClientRect().top+panel.scrollTop-15:0;
   else if(opened){
     const y=$('.review-actions').getBoundingClientRect().top-dialog.getBoundingClientRect().top;
     if(y>dialog.clientHeight*.5)dialog.scrollTop+=y-115;
   }
 }else if(answerOptions().length||test||$('#estimator')){
   const panel=$('.question-side');panel.scrollTop=0;
   if(innerWidth<=880&&opened){
    const top=$('.review-actions').getBoundingClientRect().top-dialog.getBoundingClientRect().top;
    if(top>dialog.clientHeight*.59)dialog.scrollTop+=top-128;
   }
 }else if(opened&&!reading&&innerWidth>880){
   const panel=$('.question-side');
   if(panel.scrollHeight>panel.clientHeight){
    const margin=Math.min(116,panel.clientHeight*.26);
    const y=x.getBoundingClientRect().top-panel.getBoundingClientRect().top+panel.scrollTop;
    panel.scrollTo({top:Math.min(y-margin,panel.scrollHeight-panel.clientHeight),behavior:document.body.classList.contains('paused')?'instant':'smooth'})
   }
 }
}
function updateBoxCount(){
 $('#draw-count').textContent=boxes.filter(Boolean).length+' / 8';
 $$('.at-frame').forEach(x=>x.classList.toggle('filled',!!boxes[q.context.frames.indexOf(+x.dataset.at)]));
 const done=boxes.filter(Boolean).length===8;
 if(done)endDraw();
}
function endDraw(){
 drawing=false;temp=null;startXY=null;
 const b=$('[data-do="draw"]');if(!b)return;
 $('#screen').classList.remove('drawing');$('#draw-tools').hidden=true;
 b.innerHTML=icon('show')+L('Draw boxes','手动画框');playerState();paint(displayed)
}
function beginDraw(){
 if(drawing)return endDraw();
 drawing=true;
 $('#screen').classList.add('drawing');$('#draw-tools').hidden=false;
 $('[data-do="draw"]').innerHTML=icon('close')+L('Done','完成');
 const j=q.context.frames.findIndex((x,i)=>!boxes[i]);
 seek(q.context.frames[j<0?0:j]);
}
function addBox(box){
 let j=q.context.frames.indexOf(displayed);
 if(j<0)return;
 boxes[j]=box;temp=null;startXY=null;entry?.edited();
 const next=q.context.frames.findIndex((x,i)=>i>j&&!boxes[i]);
 updateBoxCount();
 if(next>=0)seek(q.context.frames[next]);else update(displayed,true)
}
function setupDrawing(){
 const el=$('#screen');
 function xy(ev){
   const b=el.getBoundingClientRect();
   return [clamp(Math.round((ev.clientX-b.left)*q.w/b.width),0,q.w),clamp(Math.round((ev.clientY-b.top)*q.h/b.height),0,q.h)]
 }
 el.onpointerdown=e=>{
  if(!drawing||!q.context.frames.includes(displayed)||e.button>0)return;
  e.preventDefault();el.setPointerCapture(e.pointerId);startXY=xy(e);
 };
 el.onpointermove=e=>{
  if(!drawing||!startXY)return;
  const [x,y]=startXY,[X,Y]=xy(e);temp=[Math.min(x,X),Math.min(y,Y),Math.max(x,X),Math.max(y,Y)];paint(displayed);
 };
 el.onpointercancel=()=>{startXY=null;temp=null;paint(displayed)};
 el.onpointerup=e=>{
   if(!drawing||!startXY)return;
   if(el.hasPointerCapture(e.pointerId))el.releasePointerCapture(e.pointerId);
   if(temp&&temp[2]>temp[0]&&temp[3]>temp[1])addBox(temp);
   else el.onpointercancel();
 }
}
function saveJSON(value,filename){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)+'\n'],{type:'application/json'}));
 a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function swap(step){
 if(idx+step<0||idx+step>=pool.length)return;
 open(pool[idx+step],pool)
}
let releaseDisplay=null;
function quit(){
 vid?.nbBasic47?.stop();
 releaseDisplay?.();releaseDisplay=null;
 nbPointVideo?.destroy();nbPointVideo=null;
 marks=measurements=frameReadout=null;
 run++;cancelAnimationFrame(clock);
 for(let v of [vid,ref,geometry])if(v){window.NBDisplay?.unprime(v);stopWatching(v);cancelAnimationFrame(v.seekRequest);v.pause();v.onerror=v.onseeked=v.onplay=v.onpause=v.onplaying=null;v.releaseClip?.();v.removeAttribute('src');v.load()}
 if(dialog.classList.contains('wide-player'))dialog.classList.remove('wide-player')
}
function act(key){
 switch(key){
   case 'play':toggle();break;
   case 'full':dialog.classList.toggle('wide-player');dialog.scrollTop=0;break;
   case 'step':seek(displayed+1);break;
   case 'stepback':seek(displayed-1);break;
   case 'useframe':$('#your-value').value=String(displayed);entry?.input(String(displayed));break;
   case 'prev':swap(-1);break;
   case 'next':swap(1);break;
   case 'reveal':reveal();break;
   case 'choices':choiceView($('#answer-choices').hidden);break;
   case 'draw':beginDraw();break;
   case 'hidden':if(drawing)addBox([0,0,0,0]);break;
   case 'saveAnswer':saveJSON({id:q.id,answer:q.answer},'reference-'+num(q.no)+'.json');break;
   case 'schema':saveJSON(scene(q.scene).rec.schema,'mesh-format.json');break;
 }
}
dialog.addEventListener('click',e=>{
 if(e.target===dialog){
    const b=dialog.getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close();
    return
 }
 const btn=e.target.closest('button');
 if(!btn)return;
 const d=btn.dataset;
 if(d.do)act(d.do);
 if(d.mode!==undefined)showMode(+d.mode);
 if(d.at!==undefined){
   seek(+d.at);
   if(q.fmt==='path3d'&&innerWidth<=880&&$('#stage').getBoundingClientRect().top<$('.view-head').getBoundingClientRect().bottom-5)
     dialog.scrollTop=0;
   if(opened&&!reading)url({q:q.id,scene:document.querySelector('#scene-detail[open]')?q.scene:'',review:'1',at:String(displayed)});
   if(drawing&&q.fmt==='boxes'&&!q.context.frames.includes(+d.at))endDraw()
 }
 if(d.answer&&!opened){
    chosen=d.answer;entry?.choice(chosen);
    $$('.option').forEach(x=>x.setAttribute('aria-pressed',String(x===btn)))
 }
});
dialog.addEventListener('cancel',e=>{
 if(dialog.classList.contains('wide-player')){e.preventDefault();dialog.classList.remove('wide-player')}
 else if(drawing){e.preventDefault();endDraw()}
 else if(entry?.editing()){e.preventDefault();entry.stop()}
});
dialog.addEventListener('close',()=>{
  quit();dialog.replaceChildren();onClose();
  if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true})
});
dialog.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||e.target.matches('select,textarea,input:not([type=range])'))return;
 if(e.key.toLowerCase()==='m'&&opened&&marks&&!e.repeat){e.preventDefault();marks.toggle();return}
 if(e.key===' '){
    if(e.target.closest('.question-side button,.view-nav button,.modes button,.landmark-keys button'))return;
    e.preventDefault();toggle()
 }else if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault();const d=e.key==='ArrowRight'?1:-1;
    if(e.shiftKey)swap(d);else seek(displayed+d)
 }else if(e.key==='Home'||e.key==='End'){e.preventDefault();seek(e.key==='Home'?0:q.n-1)}
});
function open(item,group,bookmark){
 if(item.fmt==='camera'&&!new URLSearchParams(location.search).has('archive')){
   location.replace('../camera/?lang='+L('en','zh')+'#Q'+num(item.no));return;
 }
 if(!dialog.open)previousFocus=document.activeElement;
 else quit();
 q=item;pool=group;idx=pool.findIndex(x=>x.id===item.id);
 reading=q.fmt==='mesh';displayed=0;opened=false;mode=0;drawing=false;temp=null;startXY=null;boxes=[];dragging=false;chosen=null;
 entry=reading?null:book.bind(q,{
   frame:()=>displayed,seek,repaint:()=>{paint(displayed);markStrip();playerState()},
   clear:()=>{
     chosen=null;
     $$('.option').forEach(b=>b.setAttribute('aria-pressed','false'));
     if(drawing)endDraw();
     if(q.fmt==='boxes')updateBoxCount();
   }
 });
 if(entry){boxes=entry.boxes;chosen=entry.selected()}
 dialog.innerHTML=showPanel();
 if(!dialog.open)dialog.showModal();
 vid=$('#input-video');ref=$('#ref-video');geometry=$('#part-video');timeline=$('#scrub');svg=$('#overlay');
 if(q.texture==='pointlight')nbPointVideo=window.NBPointPlayback?.video(vid,q.id,$('#media-note'),null,ref);
 currentMedia=vid;markStrip();
 /* nb-basic-47 */
 if(q.texture==='pointlight'){
   releaseDisplay=window.NBDisplay?.attach({host:$('#screen'),width:q.w,height:q.h,reference:ref,alternate:vid});
 }
 if(q.no>=1&&q.no<=46&&q.texture!=='pointlight'){
   releaseDisplay=window.NBDisplay?.attach({host:$('#screen'),width:2*q.w,height:2*q.h,reference:ref});
 }
 if(q.texture==='binary'&&q.no>=51&&q.no<=200){
   releaseDisplay=window.NBDisplay?.attach({host:$('#screen'),width:q.w,height:q.h,reference:ref});
 }
 $('#rate').onchange=e=>{speed=+e.target.value;currentMedia.playbackRate=speed};
 let lastDraw=0;
 $('#screen').onclick=e=>{if(!drawing&&!entry?.editing()&&performance.now()-lastDraw>260)toggle()};
 if(chosen)$$('.option').forEach(b=>b.setAttribute('aria-pressed',String(chosen===b.dataset.answer)));
 entry?.attach();
 if(q.fmt==='boxes'){
  setupDrawing();if(boxes.length)updateBoxCount();
  $('#screen').addEventListener('pointerup',()=>{if(drawing)lastDraw=performance.now()},true)
 }
 timeline.oninput=()=>seek(+timeline.value);
 timeline.onpointerdown=()=>{dragging=true;run++;playWhenReady=false;window.NBDisplay?.unprime(currentMedia);currentMedia.pause()};
 timeline.onchange=timeline.onpointercancel=timeline.onlostpointercapture=timeline.onpointerup=()=>dragging=false;
 observe(vid);observe(ref);if(geometry)observe(geometry);
 const seed=q.context.seed_frame??0;
 update(seed,true);showMode(0,q.fmt!=='path3d'&&(!document.body.classList.contains('paused')||q.fmt!=='boxes'),seed);
 if(q.directVideo)NBClip(vid,'atlas/updates/'+q.clip);
 else if(q.fmt==='path3d')switchToRaster();
 else if(q.texture!=='pointlight')switchToRaster();
 else {NBClip(vid,'sparse/'+q.clip)}
 dialog.scrollTop=0;motion();$('#closeviewer').focus({preventScroll:true});
 url({q:reading?'':q.id,rec:reading?q.scene:'',scene:document.querySelector('#scene-detail[open]')?q.scene:''})
 if(!reading&&bookmark?.get('review')==='1'){
    const n=bookmark.get('at');
    reveal(n!==null&&/^\d{1,4}$/.test(n)&&+n<q.n?+n:undefined);
 }
}
return {open}
};
