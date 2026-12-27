'use strict';
const $=s=>document.getElementById(s),base=document.body.dataset.root+'/',spec=window.nbScenes;

const btn=(s,f)=>{let b=document.createElement('button');b.textContent=s;b.onclick=f;return b};
const hidden=(...arr)=>arr.forEach(x=>x.hidden=true);
const raw=$('raw'),ctx=raw.getContext('2d',{alpha:false}),film=$('film'),ref=$('ref'),pictures=$('pictures'),pc=pictures.getContext('2d');
const files=new Map(),local=location.protocol==='file:';
window.feed=(name,value)=>{const box=files.get(name);if(box)box.resolve(Uint8Array.from(atob(value),c=>c.charCodeAt(0)))};
window.NB={load(o){files.get('memes/web/'+o.id+'.rgb.js')?.resolve(o.frames)}};
function js(name){
 if(files.has(name))return files.get(name).task;
 const p={};files.set(name,p);
 p.task=new Promise((resolve,reject)=>{
   p.resolve=resolve;
   const s=document.createElement('script');s.src=base+name+(name.endsWith('.bin')?'.js':'');
   s.onload=s.onerror=()=>{files.delete(name);s.remove();reject(Error('Missing resource'))};document.head.append(s);
 });return p.task
}
const video=name=>base+name;
async function load(name){
 if(local)return js(name);
 const result=await fetch(base+name);if(!result.ok)throw Error('Clip failed');return new Uint8Array(await result.arrayBuffer())
}
const area={scene:'Scenes',cartoon:'Cartoons',basic:'Basic',meme:'Memes'};
const saved=new Map(),revealed=new Set(),drafts=new Map();
let row,all,list,cam,active,clip,kind,index,pos=0,start,end,total,stamp=0,initial=0,run=false,rid,epoch=0,ready=false,colors,imgs,aa,packed,im,pixels,options;
const urlTarget=()=>{
 const id=location.hash.slice(1);
 return spec.tasks.find(x=>x.id===id||(id.startsWith('Q')&&x.kind==='camera'&&x.source===id))||spec.tasks.find(x=>x.kind===document.body.dataset.mode)
}
function marks(){
 const n=all.filter(r=>saved.has(r.id)).length;
 $('download').textContent='Export'+' · '+n;$('download').disabled=n===0;
 $('save').textContent=saved.has(row.id)?'Saved':'Save answer';
 $('save').disabled=!$('answer').value.trim()||saved.has(row.id);
}
$('download').onclick=()=>{
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob(all.filter(t=>saved.has(t.id)).map(t=>JSON.stringify({id:t.id,answer:saved.get(t.id)})+'\n'),{type:'application/x-ndjson'}));
 a.download=cam?'camera-answers.jsonl':'scene-descriptions.jsonl';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
};
function headings(r){
 cam=r.kind==='camera';all=spec.tasks.filter(t=>t.kind===r.kind);
 document.documentElement.lang='en';
 $('bank').textContent='Task library';$('bank').href=local?'https://dangxingyu.github.io/noisybench/inventory/':base+'inventory/?lang='+'en';

 $('tabs').replaceChildren(...['qa','camera'].map((k,i)=>{
  const b=btn(['Scene QA','Camera'][i],()=>headings(spec.tasks.find(t=>t.kind===k)));
  b.setAttribute('aria-pressed',k===r.kind);return b
 }));
 document.querySelector('h1').textContent=cam?'Which path did the camera take?':'What happens in the scene?';
 $('lead').textContent=cam?'26 scenes · Four synchronized paths':'75 clips · One sentence per clip';
 $('tier').hidden=cam;
 $('tier').replaceChildren(...['all',...Object.keys(area)].map(k=>new Option((k==='all'?'All':area[k])+' · '+all.filter(x=>k==='all'||x.area===k).length,k)));
 $('tier').value='all';$('next').textContent='Next';$('before').textContent='Previous';
 $('noise').textContent='Noise';$('colour').textContent='Colour';
 $('review').textContent='Reference';$('answer').placeholder='Describe the action in one sentence…';
 const prompt=spec[r.kind], split=prompt.indexOf(cam?'?':'.')+1;
 document.querySelector('h2').textContent=prompt.slice(0,split);
 $('cue').textContent=prompt.slice(split).trim();
 $('explain').textContent=cam?'The paths show camera position projected onto the initial right and forward axes. Scrub to compare.':'Answers are kept during this visit. Export them for independent grading in the evaluation suite.';
 $('answer').hidden=$('save').hidden=cam;$('tracks').hidden=!cam;
 filter(r)
}
function filter(r){
 list=all.filter(t=>cam||$('tier').value==='all'||t.area===$('tier').value);
 $('items').replaceChildren(...list.map((t,i)=>new Option(String(i+1).padStart(2,'0')+' · '+(cam?t.title:area[t.area]+' '+t.group),t.id)));
 openRow(Math.max(0,list.indexOf(r)))
}
function showFacts(){
 revealed.add(row.id);$('feedback').hidden=false;$('review').hidden=true;
 const node=$('feedback');node.replaceChildren();
 const strong=document.createElement('strong');strong.textContent=cam?'Matching path '+row.key:'Reference';
 const p=document.createElement('p');node.append(strong,p);
 if(cam){
  const [x,z]=row.paths['ABCD'.indexOf(row.key)].at(-1);
  const s=Math.abs(x)>Math.abs(z)?(x>0?'right':'left'):(z>0?'forward':'backward');
  p.textContent='The camera moves mainly '+s+'. Check the foreground and background in the colour view.';
  for(const c of options)c.button.className=c.key===row.key?'ok':c.key===saved.get(row.id)?'miss':''
 }else{
  p.textContent=row.reference;
  const ul=document.createElement('ul');row.facts.forEach((pair,i)=>{
    const li=document.createElement('li');li.textContent=['Subject','Action','Detail'][i]+' · '+pair;ul.append(li)
  });node.append(ul)
 }
}
function resetPaths(){
 options=[];$('tracks').replaceChildren();
 if(!cam)return;
 for(const [j,pts]of row.paths.entries()){
  const key='ABCD'[j],b=btn('',()=>{
   saved.set(row.id,key);for(const option of options)option.button.setAttribute('aria-pressed',option.key===key);
   marks();showFacts()
  });
  b.setAttribute('aria-pressed',saved.get(row.id)===key);
  const c=document.createElement('canvas');c.width=c.height=320;const a=document.createElement('b');a.textContent=key;b.append(a,c);$('tracks').append(b);
  const g=c.getContext('2d');g.translate(160,160);g.scale(2,2);
  options.push({g,key,button:b,points:pts.map(([x,y])=>[x*.00585,-y*.00585])})
 }
}
function updatePaths(k){
 for(const {g,points}of options){
   g.clearRect(-80,-80,160,160);
   g.lineWidth=.7;g.strokeStyle='#dce4f1';g.beginPath();g.moveTo(-66,0);g.lineTo(66,0);g.moveTo(0,-66);g.lineTo(0,66);g.stroke();
   for(const radius of[28,56]){g.beginPath();g.arc(0,0,radius,0,Math.PI*2);g.stroke()}
   function line(n,col){g.strokeStyle=col;g.lineCap='round';g.lineWidth=3;g.beginPath();g.moveTo(0,0);for(let i=1;i<=n;i++)g.lineTo(...points[i]);g.stroke()}
   line(points.length-1,'#b4c3dd');line(k,'#1950c7');
   g.beginPath();g.arc(0,0,5,0,2*Math.PI);g.strokeStyle='#23344f';g.lineWidth=1.5;g.fillStyle='white';g.fill();g.stroke();
   g.beginPath();g.arc(...points[k],5,0,2*Math.PI);g.fillStyle='#154aca';g.fill()
 }
}
function stop(){
 run=false;cancelAnimationFrame(rid);film.pause();ref.pause();
 $('play').textContent='Play'
}
function refresh(k){
 pos=k;$('clock').textContent=String(k+1).padStart(3,'0')+' / '+total;$('seek').value=k;updatePaths(k);
 const n=start+k;
 if(active===raw&&packed){
  for(let a=0,b=n*clip.w*clip.h/8;a<pixels.length;){
   const v=packed[b++];
   for(let i=7;i>=0;i--)pixels[a++]=clip.cells?((v>>i)&1?0xffdcdcdc:0xff282828):((v>>i)&1?0xffffffff:0xff000000)
  }
  ctx.putImageData(im,0,0);
  aa?.render(im)
 }else if(active===pictures&&colors){
   for(let j=0;j<8;j++){
    const f=(n+j)%clip.n;if(imgs.has(f))continue;
    const pic=new Image();let gen=epoch;pic.onload=()=>{if(gen===epoch&&active===pictures&&start+pos===f)pc.drawImage(pic,0,0)};
    imgs.set(f,pic);pic.src='data:image/webp;base64,'+colors[f]
   }
   const cur=imgs.get(n);if(cur.complete&&cur.naturalWidth)pc.drawImage(cur,0,0);
   if(imgs.size>24)for(const i of imgs.keys())if((i-n+clip.n)%clip.n>10)imgs.delete(i)
 }
}
function frame(now){
 if(!run)return;
 let k;
 if(active.tagName==='VIDEO'){
   k=Math.floor(active.currentTime*clip.fps+.0001)-start;
   if(k>=total||active.ended){active.currentTime=(start+.1)/clip.fps;k=0;active.play().catch(()=>stop())}
   k=Math.max(0,k)
 }else k=(initial+Math.floor(Math.max(now-stamp,0)*clip.fps*.001*Number($('speed').value)))%total;
 if(k!==pos)refresh(k);rid=requestAnimationFrame(frame)
}
function play(){
 if(!ready)return;
 cancelAnimationFrame(rid);initial=pos;stamp=performance.now();run=true;$('play').textContent='Pause';
 if(active.tagName==='VIDEO'){const a=active;a.playbackRate=+$('speed').value;a.play().catch(()=>{if(active===a&&a.paused)stop()})}
 rid=requestAnimationFrame(frame)
}
function seek(k){
 stop();if(!ready)return;
 k=Math.max(0,Math.min(total-1,k));if(active.tagName==='VIDEO')active.currentTime=(start+k+.15)/clip.fps;refresh(k)
}
function failed(){
 stop();ready=false;$('wait').hidden=false;$('wait').textContent='Could not load this clip. Click to retry.'
}
async function display(rgb,autoplay){
 const gen=++epoch;stop();ready=false;
 $('noise').setAttribute('aria-pressed',!rgb);$('colour').setAttribute('aria-pressed',rgb);
 $('wait').textContent='Loading…';$('wait').hidden=false;
 $('play').disabled=$('seek').disabled=true;
 hidden(raw,film,ref,pictures);
 const el=active=rgb?(clip.rgbFrames?pictures:ref):(clip.kind==='movie'?film:raw);
 try{
   if(el===raw){
     if(!packed){
       const buf=await load(clip.file);if(gen!==epoch)return;
       const decoded=await NBUnpack48(buf,clip);if(gen!==epoch)return;
       if(decoded.length*8!==clip.w*clip.h*clip.n)throw Error('Wrong raster size');
       packed=decoded;raw.width=clip.w;raw.height=clip.h;im=ctx.createImageData(clip.w,clip.h);pixels=new Uint32Array(im.data.buffer)
     }
   }else if(el===pictures){
     if(!colors){
      const a=await js(clip.rgbFrames);if(gen!==epoch)return;
      colors=a;imgs=new Map();const head=new Image();head.src='data:image/webp;base64,'+a[start+pos];await head.decode();if(gen!==epoch)return;
      pictures.width=head.naturalWidth;pictures.height=head.naturalHeight;imgs.set(start+pos,head)
     }
   }else{
     const url=video(rgb?clip.rgb:clip.file);
     if(el.dataset.clip!==url||el.readyState<1){
       // Some hosts serve entire MP4s without HTTP byte ranges. Make the playhead seekable.
       let src=url;
       if(!local){
         const res=await fetch(url);if(!res.ok)throw Error('Clip unavailable');
         const bytes=await res.arrayBuffer();if(gen!==epoch)return;
         src=URL.createObjectURL(new Blob([bytes],{type:'video/mp4'}))
       }
       if(el.mediaURL)URL.revokeObjectURL(el.mediaURL);
       el.mediaURL=local?null:src;el.dataset.clip=url;
       await new Promise((ok,bad)=>{
        el.onloadedmetadata=ok;el.onerror=bad;el.src=src;el.preload='auto';el.load()
       });
       if(gen!==epoch)return;
     }
     if(Math.abs(el.duration*clip.fps-clip.n)>1)throw Error('Clock mismatch');
     const target=(start+pos+.1)/clip.fps;
     el.currentTime=target;
     if(el.seeking)await new Promise((ok,bad)=>{el.onseeked=ok;el.onerror=bad});
     if(gen!==epoch)return;
     if(Math.abs(el.currentTime-target)*clip.fps>=1)throw Error('Seek failed');
   }
   if(gen!==epoch)return;
   el.hidden=false;
   if(el===raw&&!aa)aa=window.NBSoft.attach(raw,{mini:true,after:$('switch'),zh:false});
   $('wait').hidden=true;ready=true;$('play').disabled=$('seek').disabled=false;refresh(pos);if(autoplay&&!document.hidden)play()
 }catch(e){if(gen===epoch){console.error(e.message);failed()}}
}
function openRow(j){
 ++epoch;stop();aa?.stop();aa=colors=imgs=packed=im=pixels=null;
 for(const a of [film,ref]){
  a.onseeked=a.onloadedmetadata=a.onerror=null;a.removeAttribute('src');a.load();
  if(a.mediaURL)URL.revokeObjectURL(a.mediaURL);
  a.mediaURL=null;delete a.dataset.clip
 }
 row=list[j];index=j;clip=spec.assets[row.source];pos=0;
 start=row.start||0;end=row.stop||clip.n;total=end-start;
 const url=new URL(location.href);url.hash=row.id;history.replaceState(null,'',url);
 $('items').value=row.id;$('count').textContent=(j+1)+' / '+list.length;
 $('before').disabled=!j;$('next').disabled=j+1===list.length;
 $('answer').value=drafts.get(row.id)||saved.get(row.id)||'';
 $('tag').textContent=area[row.area]+'  /  '+row.id;
 $('seek').max=total-1;$('seek').value=0;
 $('fps').textContent=(total/clip.fps).toFixed(1)+' s · '+clip.fps+' fps';
 $('colour').hidden=!(clip.rgb||clip.rgbFrames);$('noise').textContent=clip.kind==='movie'&&row.source.startsWith('B')?'Dots':'Noise';
 $('feedback').hidden=true;$('review').hidden=false;
 resetPaths();if(revealed.has(row.id))showFacts();
 const alt=spec.tasks.find(x=>x.group===row.group&&x.kind!==row.kind);
 $('related').hidden=!alt;
 if(alt){$('related').textContent=cam?'Same scene · Description':'Same scene · Camera path';$('related').href='#'+alt.id;$('related').onclick=e=>{e.preventDefault();headings(alt)}}
 marks();display(false,!matchMedia('(prefers-reduced-motion:reduce)').matches)
}

$('tier').onchange=()=>filter(null);$('items').onchange=()=>openRow($('items').selectedIndex);
$('before').onclick=()=>openRow(index-1);$('next').onclick=()=>openRow(index+1);
$('raw').style.background='#121723';
$('colour').onclick=()=>display(true,run);$('noise').onclick=()=>display(false,run);
$('screen').onclick=$('play').onclick=()=>{if(!ready){display(false,true);return}run?stop():play()};
$('seek').oninput=()=>seek(+$('seek').value);
$('speed').onchange=()=>{if(run)play()};
$('answer').oninput=()=>{drafts.set(row.id,$('answer').value);saved.delete(row.id);marks()};
$('save').onclick=()=>{if(!cam&&$('answer').value.trim()){saved.set(row.id,$('answer').value.trim());marks()}};
$('review').onclick=showFacts;
window.addEventListener('keydown',e=>{
 if(e.target.closest('textarea,select,button,input')||e.ctrlKey||e.metaKey||!ready)return;
 if(e.code==='Space'){e.preventDefault();$('play').click()}
 if(e.code==='ArrowRight'||e.code==='ArrowLeft'){e.preventDefault();seek(pos+(e.code==='ArrowRight'?1:-1))}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
window.addEventListener('hashchange',()=>headings(urlTarget()));
headings(urlTarget());
