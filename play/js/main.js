(() => {
'use strict';
const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s)),D=NoisyData;
const esc=v=>String(v??'').replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]));
const path={
 link:'M9 15L15 9M10 6L12 4A5.65 5.65 0 0 1 20 12L17 15M14 18L12 20A5.65 5.65 0 0 1 4 12L7 9',
  compare:'M4 4H20Q22 4 22 6V18Q22 20 20 20H4Q2 20 2 18V6Q2 4 4 4Z M12 2V22 M6 9L9 12L6 15 M18 9L15 12L18 15',
  lang:'M2 12a10 10 0 1 1 20 0 10 10 0 1 1-20 0 M2 12H22 M12 2C6 6 6 18 12 22C18 18 18 6 12 2',
  download:'M12 3v12 M6 10l6 6 6-6M3 16v4h18v-4',
  play:'M6 3L21 12L6 21Z',pause:'M8 5V19M16 5V19',
  focus:'M9 4H4V9M15 4H20V9M4 15V20H9M15 20H20V15',
  search:'M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0M15 15l6 6',
  next:'M9 5L16 12L9 19',prev:'M15 5L8 12L15 19',up:'M5 12L12 5L19 12M12 5V20',
  right:'M4 12H20M13 5L20 12L13 19',back:'M20 12H4M11 5L4 12L11 19',
  plus:'M4 12H20M12 4V20',close:'M6 6L18 18M18 6L6 18',
  enter:'M6 18L18 6 M7 6H18V17',
  check:'M4 12L9 17L20 6',minus:'M5 12H19',warning:'M12 6V13M12 17v.3M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0',
  info:'M2 12a10 10 0 1 1 20 0 10 10 0 1 1-20 0 M12 11V17M12 7V7.5',
  film:'M3 4H21V20H3Z M7 4V20M17 4V20M3 9H7M3 15H7M17 9H21M17 15H21',
  eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM8.5 12a3.5 3.5 0 1 1 7 0 3.5 3.5 0 1 1 -7 0',
  cube:'M3 7L12 2L21 7V17L12 22L3 17Z M3 7L12 12L21 7 M12 12V22',
  cursor:'M4 3L11 21L13 13L21 10Z',
  link:'M10 14L14 10M11 7L14 4A4 4 0 0 1 20 10L17 13M13 17L10 20A4 4 0 0 1 4 14L7 11',
  lock:'M5 10H19V21H5Z M8 10V7A4 4 0 0 1 16 7V10M12 14V17',
  copy:'M9 9H20V21H9ZM15 6V3H4V15H6',step:'M6 5L15 12L6 19ZM19 5V19',rev:'M18 5L9 12L18 19ZM5 5V19',
  clock:'M3 12A9 9 0 1 1 21 12A9 9 0 1 1 3 12M12 6V12L16 15',
  show:'M4 9V5H9M15 5H20V9M4 15V19H9M15 19H20V15M9 12H15M12 9V15',
  filter:'M3 7h6M13 7h8M3 17h11M18 17h3M13 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0'
};
const icon=n=>`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="${n==='play'?'currentColor':'none'}" stroke="currentColor" stroke-width="${n==='pause'?3.6:1.9}" stroke-linecap="round" stroke-linejoin="round"><path d="${path[n]}"/></svg>`;
const num=v=>String(v).padStart(3,'0');
const pref=(k,x)=>{try{if(x!==undefined)localStorage.setItem('noisybench.'+k,x);return localStorage.getItem('noisybench.'+k)}catch(_){return null}};
const query=new URLSearchParams(location.search);
const params=()=>new URLSearchParams(location.hash.slice(1));
let cn=(query.get('lang')||pref('lang')||'zh')==='zh',phase=0,group='',texture='',search='',take=12,domain='',view='tasks';
let paused=pref('paused')===null?matchMedia('(prefers-reduced-motion:reduce)').matches:pref('paused')==='1';
let dialogPool=[],activeScene='',focusPrev=null;
const L=(en,zh)=>cn?zh:en, T=v=>v[Number(cn)], scene=s=>D.scenes.find(a=>a.id===s),sceneName=s=>cn?scene(s).name:scene(s).en;
const groupName=n=>T(D.groups[n].name),skill=q=>D.skills[q.skill][1+Number(cn)];
const desc=q=>q.phase===1?skill(q)+' · '+T(D.textures[q.texture]):sceneName(q.scene)+' · '+skill(q);
const subject=q=>q.phase===1?T(D.textures[q.texture]):sceneName(q.scene);
const round=(id,action,name,attr='')=>`<button type="button" class="round" ${id?'id="'+id+'"':''} aria-label="${esc(name)}" title="${esc(name)}" ${attr}>${icon(action)}</button>`;
const button=(key,label,attr='',klass='btn')=>`<button type="button" class="${klass}" ${attr}>${key?icon(key):''}${esc(label)}</button>`;
function segment(names,active,key,label){
 return `<div class="segment" role="group" aria-label="${esc(label)}">${names.map(([id,t,c])=>`<button data-${key}="${id}" aria-pressed="${id===active}">${esc(t)}${c?`<small>${c}</small>`:''}</button>`).join('')}</div>`
}
document.documentElement.lang=cn?'zh':'en'
document.body.classList.toggle('paused',matchMedia('(prefers-reduced-motion:reduce)').matches)
const active=()=>$('#viewer').open
const envelope=window.parent!==window
function notify(type,state={}){
 if(envelope)window.parent.postMessage({nb:type,...state},location.origin)
}
function url(extra={}){
 const q=D.items.find(x=>x.id===extra.q)
 if(!q)return
 const args={item:q.no,review:extra.review==='1',at:extra.at||''}
 if(envelope)notify('page',args)
 else{
  const u=new URL(location.href)
  u.searchParams.set('n',q.no)
  if(args.review)u.searchParams.set('review',1);else u.searchParams.delete('review')
  if(args.at)u.searchParams.set('at',args.at);else u.searchParams.delete('at')
  history.replaceState({},'',u)
 }
}
const viewer=createViewer({L,T,esc,groupName,icon,round,num,skill,sceneName,scene,button,segment,url,onClose:()=>{
 if(envelope)notify('close');else location.replace('../?lang='+L('en','zh')+'&build=9e39c426d348'+'#tasks')
}})
const currentQuestions=D.items.filter(x=>NBActive.question(x.no))
function openNo(no,box,review,at){
 const q=currentQuestions.find(x=>x.no===Number(no))
 if(!q){
   if(!envelope)location.replace('../inventory/?lang='+L('en','zh')+'&build=9e39c426d348'+'#main')
   return
 }
 const choices=currentQuestions.filter(x=>x===q||NBActive.kept(NBActive.qid(x.no)))
 let pool=box==='scene'?choices.filter(r=>r.scene===q.scene):box==='p1'?choices.filter(r=>r.phase===1):box==='p2'?choices.filter(r=>r.phase===2):box==='all'?choices:choices.filter(r=>r.group===q.group)
 const bookmark=new URLSearchParams()
 if(review)bookmark.set('review','1')
 if(/^\d+$/.test(String(at)))bookmark.set('at',at)
 viewer.open(q,pool,bookmark)
}
document.addEventListener('click',e=>{
 if(e.target.closest('[data-dismiss="viewer"]'))$('#viewer').close()
 if(e.target.closest('[data-share-q]'))notify('share')
})
addEventListener('message',e=>{
 if(e.origin!==location.origin||e.source!==parent)return
 if(e.data?.nb==='visit')openNo(e.data.item,e.data.box,e.data.review,e.data.at)
 if(e.data?.nb==='end'&&active())$('#viewer').close()
})
let q=Number(query.get('n'))
if(q>=1&&q<=200)openNo(q,query.get('box'),query.get('review')==='1',query.get('at'))
else if(!envelope)location.replace('../?lang='+L('en','zh')+'&build=9e39c426d348'+'#tasks')
notify('ready')
})();
