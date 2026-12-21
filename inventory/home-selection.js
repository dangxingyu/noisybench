/* Keep the original players and their deep links. Only the public index is projected. */
(() => {
'use strict';
const $ = (s, root=document) => root.querySelector(s);
const all = (s, root=document) => [...root.querySelectorAll(s)];
const L = (zh,en) => document.documentElement.lang === 'zh' ? zh : en;
const qID = n => 'Q'+String(+n).padStart(3,'0');
const taskID = hash => {
  const m = /^#(basic|mid|q|rebuild)-([A-Z0-9]+)$/.exec(hash);
  if (!m) return '';
  const id = m[1]==='q' ? qID(m[2]) : ({basic:'B',mid:'M',rebuild:'3D-'})[m[1]]+m[2];
  return Object.hasOwn(NBIndex.tag,id) || (m[1]==='rebuild' && Object.hasOwn(NBStudies.selection,m[2])) ? id : '';
};
const scope = NBSelection(L);
const {archive, included, kept} = scope;
const tag = (node,id,full=false) => {
  if (archive || !kept(id) || id===taskID(location.hash)) node.append(' ', scope.badge(id,full&&(archive||!kept(id))));
};
const observe = (el,update,config={childList:true}) => {
  if (!el) return;
  update();
  new MutationObserver(update).observe(el,config);
};
const text = (selector,value) => { const node=$(selector); if(node)node.textContent=value };
const original = L('旧版 · ','Earlier edition · ');
const label = node => node.prepend(original);
const basic = Object.keys(NBIndex.tag).filter(id=>id[0]==='B' && included(id));
const lowClips=scope.clips('L'), highClips=scope.clips('H');
const clips=new Map(scope.clips().map(id=>[id.slice(0,4),id]));
// Historical clip groups contain both question IDs. Only one is scored today.
const size = k => archive ? ({L:86+2*lowClips.length,M:40,H:150+2*highClips.length,R:10})[k] : scope.count(k);
const groups = k => archive ? ({L:28+lowClips.length,M:10,H:30+highClips.length})[k] : scope.groups(k);
const total = size('L')+size('M')+size('H');
const groupTotal = groups('L')+groups('M')+groups('H');
const questions = n => L(n+' 题',n+(n===1?' question':' questions'));
const selector = document.createElement('div');
$('#inv-label small').remove();
$('#inv-label').after(selector);
selector.style.marginRight='auto';
scope.mount(selector,'inventory');
text('#inv-label span',L('主卷 '+total+' 题',total+' core questions'));
text('#try-skeleton span+span',questions(scope.skeleton));
text('#resources-links [data-subset] span',L('Skeleton 小卷','Skeleton')+' · '+questions(scope.skeleton));
for(const link of all('.nb-track')){
  const k=link.dataset.iv;
  $('span',link).textContent=L(groups(k)+' 组',groups(k)+(groups(k)===1?' group':' groups'))+' · '+questions(size(k));
}
if(archive){
  for(const a of all('a[data-iv],a[data-subset],.nm-end a[href^="inventory/"]')){
    const u=new URL(a.href);u.searchParams.set('set','original');a.href=u.href;
  }
}
// The evaluation table always reports the current set, including on historical links.
if(scope.ready){
  const output={text3:1,text4:1,code:1,frame:2,translation2:3,se2:3,pose:4,camera:5,point96:6,boxes:7,path3d:8};
  const bins=Array(10).fill(0);
  bins[0]=scope.count('M')+clips.size+window.NBSelected.L.flat().filter(id=>id.startsWith('B')).length;
  bins[9]=scope.count('R');
  for(const q of NoisyData.items)if(kept(qID(q.no)))bins[output[q.fmt]??0]++;
  all('.xr-table tbody tr').forEach((row,i)=>$('td',row).textContent=bins[i]);
  const n=bins.slice(0,9).reduce((sum,count)=>sum+count,0),recon=bins[9];
  text('.xr-sub',L('当前主卷 '+n+' 题，按输出类型分别计分。动态重建单独评测，覆盖 '+recon+' 个场景的 '+2*recon+' 条未见相机轨迹。',
    'The current core has '+n+' questions, scored by output type. Dynamic reconstruction is scored separately on '+2*recon+' held-out camera paths across '+recon+' scenes.'));
}
if(!archive)$('.nf-download')?.remove();
const clipLink=$('[data-core-clips]');
if(clips.size){
  clipLink.href='memes/?lang='+document.documentElement.lang;
  $('small',clipLink).textContent=questions(clips.size);
}else clipLink.remove();
text('.nm-end a[href^="inventory/"]',L('查看全部 '+groupTotal+' 组 →','All '+groupTotal+' groups →'));
text('.nm-band[data-band="1"] a[href="#basic"]',L(basic.length+' 光点题 →',basic.length+' point lights →'));
text('.nm-band a[href="#controls"]',L((size('L')-basic.length-(archive?2:1)*lowClips.length)+' 噪声题 →',(size('L')-basic.length-(archive?2:1)*lowClips.length)+' in noise →'));
text('.nm-band a[href="#animated"]',questions(size('M'))+' →');
text('.nm-band[data-band="2"] .nm-row p',L('同一题干配不同动作，答案随动作变化。','The same prompt can have different answers as the motion changes.'));
text('.nm-band[data-band="3"] .nm-row p',L('选择场景，查看相关题目和重建任务。','Open a scene to explore its questions and reconstruction task.'));
text('.nm-band a[href="#scenes"]',L('查看场景 →','Scenes →'));

// The map layout and downloadable artwork describe the original benchmark.
// The controls and lists in each cell follow the active set.
const byCue = new Map();
const tier = id => id.startsWith('MX') ? (highClips.includes(id)?2:0) :
  id[0]==='M' ? 1 : id[0]==='Q' && +id.slice(1)>50 ? 2 : 0;
const idOf = a => {
  const ref=/[?&]clip=(MX\d{2})/.exec(a.href||'')?.[1];
  return ref ? clips.get(ref)||ref : taskID(a.hash);
};
function filterLinks(nodes){
  for(const a of nodes){
    const id=idOf(a);
    if(!id)continue;
    if(!included(id))a.remove();
    else if(!kept(id)){
      a.title=scope.state(id)+' · '+a.title;
      a.setAttribute('aria-label',scope.state(id)+' · '+(a.getAttribute('aria-label')||a.textContent));
      a.style.textDecoration='line-through';
    }
  }
}
function mapTable(){
  for(const row of all('.ns-line')){
    const cue=row.dataset.ability, recon=cue==='rebuild';
    filterLinks(all('.ns-sample',row));
    for(const group of all('.nx-group,.nx-kind',row))if(!$('.ns-sample',group))group.remove();
    const samples=all('.ns-sample',row);
    byCue.set(cue,samples);
    $('.ns-toggle small',row).textContent=samples.length;
    if(recon) $('h3',row.previousElementSibling).textContent=L('动态重建 · 单独计分','Reconstruction · separate track');
    const examples=all('.ns-examples > *',row);
    examples.forEach((node,col)=>{
      const pool=recon?samples:samples.filter(a=>tier(idOf(a))===col);
      const chosen=recon?pool[col]:pool.find(a=>idOf(a)===idOf(node))||pool[0];
      if(!chosen){
        const dash=document.createElement('span');dash.className='nx-blank';dash.textContent='–';
        node.replaceWith(dash);return;
      }
      let link=node;
      if(idOf(node)!==idOf(chosen)){
        link=chosen.cloneNode(false);link.className='ns-feature';
        if(!recon)link.append(document.createElement('b'));
        const name=document.createElement('span');
        name.textContent=idOf(chosen);
        link.append(name);node.replaceWith(link);
      }
      if(!recon)$('b',link).textContent=pool.length;
      link.setAttribute('aria-label',chosen.getAttribute('aria-label'));
      if(!kept(idOf(chosen)))link.style.textDecoration='line-through';
    });
  }
  const totals=[0,0,0];
  for(const [cue,items] of byCue)if(cue!=='rebuild')for(const link of items)totals[tier(idOf(link))]++;
  all('.nx-cols').forEach(head=>all('b',head).forEach((b,j)=>b.textContent=totals[j]));
  text('.nf-key > div:first-child span',L('数字为图中题量，色块沿用旧版布局。','Labels count the questions shown. Areas follow the earlier layout.'));
  text('.nf-key > div:first-child span+span',L('灰色为重建。','Gray marks reconstruction.'));
  text('.nf-download span',L('下载旧版图','Save earlier map'));
  if(archive){
    $('.nf-head > p')?.remove();
    text('.nf-head > div > p',L('划线题目已退出。图中只列当前 '+clips.size+' 道短片题，同组另外 '+clips.size+' 个历史题号可在题库查询。',
      'Crossed-out questions have been removed. The map shows the '+clips.size+' current clip questions. The index lists '+clips.size+' more historical IDs for those clips.'));
  }
}
function mapArt(){
  for(const group of all('.nf-family')){
    const samples=byCue.get(group.dataset.cue);
    const badge=$('.nf-label',group);
    $('b',badge).textContent=samples.length;
    badge.setAttribute('aria-label',$('span',badge).textContent+' · '+samples.length);
    const originalCells=all('.nf-example',group);
    for(const a of originalCells){
      const id=idOf(a);
      if(!included(id))a.remove();
      else if(!kept(id)){
        a.dataset.hint+=' · '+scope.state(id);
        a.setAttribute('aria-label',a.getAttribute('aria-label')+' · '+scope.state(id));
        a.style.filter='grayscale(75%)';
      }
    }
    const cells=all('.nf-example',group);
    if(cells.length===originalCells.length)continue;
    if(!cells.length){
      // A compact layout may have used just one illustration for this skill.
      // Reuse an existing study only when its corresponding item is selected.
      const studies={Q013:'shift',Q015:'moveDisc',Q016:'moveDisc',B27:'monowalk',B07:'coherence',
        Q043:'occlude',Q029:'parallax',Q011:'turn',Q003:'plates',Q037:'slit',Q027:'relay'};
      const sample=samples.find(a=>Object.hasOwn(studies,idOf(a)));
      if(sample){
        const a=sample.cloneNode(false),id=idOf(a);
        a.className='nf-example';a.dataset.example=id;
        a.dataset.hint=(a.getAttribute('aria-label')||id).split(' · ').slice(0,2).join(' · ');
        a.removeAttribute('title');
        a.style.cssText='inset:0;--wash:0;--ink:var(--pen);--tint:var(--color);padding-top:min(26%, 28px)';
        a.innerHTML=NBArt.fig(studies[id]);
        group.append(a);
        continue;
      }
      const button=document.createElement('button');
      button.type='button';button.className='nf-example';button.dataset.showCue=group.dataset.cue;
      button.style.cssText='inset:0;width:100%;color:white;font-size:22px;padding:20px 0 0;--wash:0;background-color:var(--color)';
      button.setAttribute('aria-label',badge.getAttribute('aria-label'));
      button.textContent=samples.length?'→':'–';
      group.append(button);
      continue;
    }
    // Expand surviving illustrations to fill each row without stretching their artwork.
    const rows=new Map();
    for(const cell of cells){
      const key=cell.style.top;
      if(!rows.has(key))rows.set(key,[]);
      rows.get(key).push(cell);
    }
    let y=0;
    for(const row of rows.values()){
      const w=100/row.length,h=100/rows.size;
      row.forEach((a,i)=>{
        Object.assign(a.style,{left:w*i+'%',top:y+'%',width:w+'%',height:h+'%'});
        $('svg',a).setAttribute('preserveAspectRatio','xMidYMid meet');
      });
      y+=h;
    }
  }
}
mapTable();
observe($('.nf-stage'),mapArt);

// Scope the point-light dialog, the controlled-trial list and the related links.
observe($('#motion-trial'),()=>{
  const modal=$('#motion-trial'),id=modal.dataset.key;
  if(id==='B'){
    filterLinks(all('[data-jump]',modal));
    for(const row of all('.nm-list > div',modal))if(!$('a',row))row.remove();
    text('.nm-index h2',L('稀疏点题','Point lights')+' · '+basic.length);
    text('.nm-index h2 + p',L('题目由 Haven Feng 设计。','Point-light trials by Haven Feng.'));
    if(archive)$('.nm-index h2 + p').append(' '+L('划线题目已退出当前版本。','Crossed-out questions have been removed from this version.'));
  }else if(id?.startsWith('B') && Object.hasOwn(NBIndex.tag,id)){
    tag($('.nm-num',modal),id,true);
    const links=all('.nm-bottom a',modal);
    const i=basic.indexOf(id), n=basic.length;
    if(i<0){links[0].remove();links[2].remove();links[1].textContent=L('当前题库','Current set');return}
    links[0].hash='#basic-'+basic[(i+n-1)%n].slice(1);
    links[1].textContent=(i+1)+' / '+n;
    links[2].hash='#basic-'+basic[(i+1)%n].slice(1);
  }
});
observe($('#nm-same'),()=>filterLinks(all('.nt-links a')));
observe($('#nt-controls'),()=>{
  filterLinks(all('.nc-grid a'));
  for(const row of all('.nc-grid section > div,.nc-grid section'))if(!$('a',row))row.remove();
  text('.nc-top small',size('L')-basic.length-(archive?2:1)*lowClips.length);
  text('#nt-controls .nt-foot',L('不同纹理和动作下的运动线索。','Explore motion cues across textures and actions.'));
});
const controlsHeading=()=>{
  if(location.hash==='#controls')text('#nm-question',archive?L('划线题目已退出当前版本。','Crossed-out questions have been removed from this version.'):L('按运动线索或纹理选题。','Choose a question by motion cue or texture.'));
};
window.addEventListener('hashchange',controlsHeading);
controlsHeading();
filterLinks(all('.nm-tile[data-sample]'));

// Reuse the cartoon studio's own routing. Group links, takes and Next skip excluded IDs.
const mid = NBStudies.groups.flatMap(g=>g.versions.map(v=>v.id)).filter(included);
const midHash = id => '#mid-'+id.slice(1);
const groupOf = id => Math.floor((+id.slice(1)-1)/4);
const firstMid = id => mid.find(candidate=>groupOf(candidate)===groupOf(id));
const studio=$('#animated');
for(const a of all('.mv-menu a, .mv-tile, .nb-columns a[href^="#mid-"]')){
  const id=idOf(a),first=firstMid(id);
  if(!first){a.remove();continue}
  if(first!==id)a.hash=midHash(first);
}
text('.mv-head p',L('同一题组共用题干，每版动画对应一个动作。','Each group pairs a single prompt with different motions.'));
if(mid.length!==40)label($('.mv-foot'));
if(!archive&&!mid.includes(NB3DPage.current)&&!location.hash.startsWith('#mid-')){
  if(!mid.length)studio.hidden=true;
  else {
    const x=scrollX,y=scrollY;
    NB3DPage.route(midHash(mid[0]));
    window.scrollTo({left:x,top:y,behavior:'instant'});
  }
}
observe($('.mv-takes'),()=>{
  const current=NB3DPage.current;
  const kicker=$('.mv-kicker > span');
  tag(kicker,current,true);
  for(const a of all('.mv-takes a,.mv-keys a')){
    const id=idOf(a);
    if(kept(id))continue;
    if(!archive && current!==id && a.closest('.mv-takes')){a.remove();continue}
    a.title=scope.state(id);
    a.setAttribute('aria-label',id+' · '+scope.state(id));
    a.style.textDecoration='line-through';
    if(a.closest('.mv-keys'))a.textContent+=' · '+scope.state(id);
  }
  const incomplete=NBStudies.groups[groupOf(current)].versions.some(v=>!included(v.id));
  if(incomplete&&$('#mv-all').getAttribute('aria-pressed')==='true')$('#mv-all').click();
  $('#mv-all').hidden=$('#mv-evidence').hidden=incomplete;
  const next=mid[(mid.indexOf(current)+1)%mid.length];
  if(next)$('#mv-next').textContent=(groupOf(next)===groupOf(current)?L('下一版','Next take'):L('下一组','Next group'))+' →';
});
observe($('#mv-review'),()=>{
  for(const a of all('.mv-evidence-list a'))if(!kept(idOf(a)))tag($('b',a),idOf(a));
});
studio.addEventListener('click',event=>{
  const b=event.target.closest('#mv-next,.mv-menu [data-series]');
  if(!b||archive||!mid.length||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const id=b.id==='mv-next'?mid[(mid.indexOf(NB3DPage.current)+1)%mid.length]:idOf(b);
  const normal=b.id==='mv-next'?(+NB3DPage.current.slice(1)%40)+1:+b.dataset.series*4+1;
  if(!id || +id.slice(1)===normal)return;
  event.preventDefault();event.stopPropagation();
  const x=scrollX,y=scrollY,hash=midHash(id);
  history.replaceState(history.state,'',hash);
  NB3DPage.route(hash);
  if(b.id==='mv-next')window.scrollTo({left:x,top:y,behavior:'instant'});
},true);

// Scope the wall, domain counts and scene-to-scene navigation to the same IDs.
const pathScenes=Object.keys(window.NBSelected?.paths||{}).filter(s=>included(NBSelected.paths[s]));
const reconScenes=Object.keys(NBStudies.selection).filter(s=>included('3D-'+s));
const scenesWithTasks=new Set(NoisyData.items.filter(q=>q.phase===2&&included(qID(q.no))).map(q=>q.scene));
for(const id of reconScenes)scenesWithTasks.add(id);
const wall=all('#worlds [data-show]');
const shows=(button,domain)=>domain==='selected'?reconScenes.includes(button.dataset.show):
  scenesWithTasks.has(button.dataset.show)&&(domain==='all'||button.dataset.domainType===domain);
for(const tab of all('#domains [data-domain]')){
  const n=wall.filter(tile=>shows(tile,tab.dataset.domain)).length;
  $('span',tab).textContent=n;
  tab.disabled=!n;
}
observe($('#domains'),()=>{
  const domain=$('#domains [aria-pressed="true"]')?.dataset.domain||'all';
  for(const tile of wall)tile.hidden=!shows(tile,domain);
},{subtree:true,attributes:true,attributeFilter:['aria-pressed']});
for(const tile of all('.nm-tile[href^="#scene-"]'))if(!scenesWithTasks.has(tile.dataset.sample))tile.remove();
for(const a of all('[data-two-views]')){
  if(!pathScenes.length){a.remove();continue}
  const u=new URL(a.href);
  if(!pathScenes.includes(a.dataset.twoViews))u.searchParams.set('scene',pathScenes[0]);
  if(archive)u.searchParams.set('set','original');
  a.href=u.href;
  if(a.closest('.nb-rec-action'))a.textContent=L('双机位三维轨迹 · '+pathScenes.length+' 题 →','Two-view tracking · '+questions(pathScenes.length)+' →');
}
if(!reconScenes.length){
  $('.nb-rec-action a[href="#recon"]').remove();
  $('#domains [data-domain="selected"]').hidden=true;
}
function sceneNav(panel,scene){
  if(archive)return;
  const recon=location.hash.startsWith('#rebuild-');
  const domain=$('#domains [aria-pressed="true"]')?.dataset.domain||'all';
  const native=wall.filter(t=>domain==='selected'?Object.hasOwn(NBStudies.selection,t.dataset.show):
    domain==='all'||t.dataset.domainType===domain).map(t=>t.dataset.show);
  const order=recon?Object.keys(NBStudies.selection):native.includes(scene)?native:wall.map(t=>t.dataset.show);
  const pool=order.filter(id=>recon||domain==='selected'?reconScenes.includes(id):scenesWithTasks.has(id));
  const i=order.indexOf(scene);
  for(const sign of [-1,1]){
    const b=$('[data-sc="'+(sign<0?'prev':'next')+'"]',panel);
    b.disabled=pool.length<=Number(pool.includes(scene));
    if(b.disabled)continue;
    const step=d=>order[(i+order.length+sign*d)%order.length];
    if(pool.includes(step(1)))continue;
    let distance=2;
    while(distance<=order.length&&!pool.includes(step(distance)))distance++;
    b.addEventListener('click',e=>{
      e.preventDefault();e.stopPropagation();
      location.replace((recon?'#rebuild-':'#scene-')+step(distance));
    },true);
  }
}
observe($('#nbScene'),()=>{
  const panel=$('#nbScene .nb-worldAside');
  if(!panel)return;
  const prompts=all('.nb-prompt',panel);
  const scene=NoisyData.items[+prompts[0].dataset.open-1].scene;
  for(const p of prompts){
    const id=qID(p.dataset.open);
    if(!included(id))p.remove();else tag($('b',p),id);
  }
  const keptN=all('.nb-prompt',panel).length;
  $('h3',panel).textContent=keptN?(archive?L('历史题号 · ','Historical IDs · '):'')+questions(keptN):L('此场景没有入选题目','No selected questions in this scene');
  sceneNav($('#nbScene'),scene);
  const rec=$('.nb-rec',panel),id='3D-'+scene;
  if(rec){
    if(!included(id) && !rec.open)rec.remove();else tag($('summary',rec),id,true);
  }
  for(const a of all('.nb-point',panel)){
    const path=NoisyData.items.find(q=>q.scene===scene&&q.skill==='surface_path');
    if(a.getAttribute('href').startsWith('paths/') && path && !included(qID(path.no)))a.remove();
    else if(a.getAttribute('href').startsWith('paths/')){
      if(archive)a.href+='&set=original';
    }else label(a);
  }
});

// The embedded viewer announces each new question, including internal pagination.
// Its own visit protocol preserves answers and media loading when skipping an item.
let box='';
document.addEventListener('click',e=>{
  if(e.target.closest('[data-open]'))box=$('#nbScene').open?'scene':'all';
},true);
function preserveEdition(){
  if(archive && !new URLSearchParams(location.search).has('set'))
    history.replaceState(history.state,'',scope.editionURL(true));
}
if(archive)window.addEventListener('click',preserveEdition);
function player(){
  const frame=$('#nbTask[open] iframe');
  const doc=frame?.contentDocument;
  if(!doc)return;
  scope.viewer(doc,box,n=>frame.contentWindow.postMessage({nb:'visit',item:n,box},location.origin));
}
window.addEventListener('message',e=>{
  if(e.origin!==location.origin || e.source!==$('#nbTask iframe')?.contentWindow)return;
  if(e.data?.nb==='close')box='';
  if(['page','ready'].includes(e.data?.nb))player();
  preserveEdition();
});
player();

// Film chapters still play in their original order. Only offer in-set exercises.
const filmLink=$('.ft-related');
observe(filmLink,()=>{const id=idOf(filmLink);filmLink.hidden=!!id&&!included(id)||filmLink.hash.startsWith('#scene-')&&!scenesWithTasks.has(filmLink.hash.slice(7))},
  {attributes:true,attributeFilter:['href']});
observe($('#ft-index ol'),()=>{
  filterLinks(all('#ft-index ol a'));
  for(const a of all('#ft-index ol a[href^="#scene-"]'))if(!scenesWithTasks.has(a.hash.slice(7)))a.remove();
});
})();
