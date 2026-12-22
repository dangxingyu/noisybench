(() => {
  'use strict';
  const $=id=>document.getElementById(id), all=s=>[...document.querySelectorAll(s)];
  const {W,H,stride,clamp}=geo, ids=Object.keys(scenes);
  const url=new URL(location.href), params=url.searchParams;
  const studio=Studio($('world'));
  const views=all('.sensor'), pixels=all('.noise'), labels=all('.coords');
  const drawings=pixels.map(p=>p.getContext('2d',{alpha:false}));
  const rgba=drawings.map(c=>c.createImageData(W,H));
  const saved=new Map();
  let closeUp=false,zh=document.documentElement.lang==='zh',review=params.get('review')==='1';
  let id,scene,rigs,marks,guesses,bits,loader,frame=0,held=0,k=0,fps=60,frames=0,playing=false;
  let epoch=null,origin=0,request=0,drag=null,detail=0,loading=true,failed=false,step=1,markButtons=[];
  const t=(en,cn)=>zh?cn:en, dot=i=>i?'B':'A';
  const fmt=(v,digits=4)=>v.map(x=>x.toFixed(digits)).join(', ');
  const truePoint=i=>(!i||review)?(i===0?scene.start:scene.points[i-1]):null;
  const trueUV=i=>i===0?scene.startPixel:review&&i>0?scene.pixels[i-1]:[null,null];
  const sampleName=n=>t('Frame '+n,'第 '+n+' 帧');
  const cam=i=>t('Camera ','相机 ')+dot(i);
  const inFrame=()=>k>0&&!!bits&&!playing;
  function saveURL(){
    params.set('scene',id);
    params.set('build','3592cfe818ea');params.set('lang',zh?'zh':'en');
    if(review)params.set('review','1');else params.delete('review');
    history.replaceState(null,'',url);
    $('backlink').href='../?lang='+(zh?'zh':'en')+'&build=3592cfe818ea'+'#tasks';
  }
  function language(){
    document.documentElement.lang=zh?'zh':'en';
    for (const el of all('[data-zh]')){
      el.dataset.en??=el.textContent;el.textContent=t(el.dataset.en,el.dataset.zh);
    }
    for (const el of all('[data-label]')){
      el.dataset.aria??=el.getAttribute('aria-label');
      const label=t(el.dataset.aria,el.dataset.label);
      el.setAttribute('aria-label',label);
      if (el.tagName==='BUTTON')el.title=label;
    }
    $('scene').replaceChildren(...ids.map(s=>new Option(s+'   '+scenes[s].title[+zh],s)));
  }
  function screen(){
    const title=scene.title[+zh];
    $('scene').value=id;
    $('title').textContent=title;
    $('code').textContent=id;
    document.title=title+t(' · 3D point tracking',' · 三维点跟踪')+' · NoisyBench';
    $('prompt').textContent=t(
      'Track the marked spot on '+scene.target[0]+'. Pick a numbered frame and mark it in both views.',
      '跟踪'+scene.target[1]+'上的同一个点。选择带编号的帧，在两幅画面中分别标出它的位置。');
    const limit=(.02*scene.start[2]).toFixed(6);
    $('threshold').textContent=t(
      'A hit is within 2% of the starting depth, about '+limit+' units here. The score (PCK) is the fraction of hits across all seven later frames. The starting point is given.',
      '误差不超过起始深度的 2%（本题约为 '+limit+'）算命中。得分（PCK）是后续七帧的命中比例。起点已给出，不计分。');
    $('report-title').textContent=id+t(' positions',' 的坐标');
    markButtons=scene.times.map((n,i)=>{
      const b=document.createElement('button');
      b.textContent=n;b.style.left=(100*n/(frames-1))+'%';
      b.setAttribute('aria-label',sampleName(n));
      b.onclick=()=>seek(n);return b;
    });
    $('ticks').replaceChildren(...markButtons);
    loadingIndicator();saveURL();buttonLabels();paint(true);
  }
  function buttonLabels(){
    const name=playing?t('Pause','暂停'):t('Play','播放');
    $('power').title=name;$('power').setAttribute('aria-label',name);
    $('power').querySelector('use').setAttribute('href',playing?'#pause':'#play');
    const reveal=review?t('Hide path','隐藏轨迹'):t('Reveal path','显示轨迹');
    $('reveal').querySelector('span').textContent=reveal;
    $('reveal').setAttribute('aria-pressed',String(review));
    $('review').textContent=reveal;
  }
  function loadingIndicator(){
    $('loading').hidden=!loading&&!failed;
    $('loading').querySelector('span').textContent=failed?t('The two camera views could not load.','无法载入双视角视频。'):t('Loading both views…','正在载入双视角视频…');
    $('retry').hidden=!failed;
    for(const b of [$('power'),...all('.open')])b.disabled=!bits;
  }
  async function fetchPixels(){
    loader?.abort();
    loader=new AbortController();
    const {signal}=loader;
    bits=null;loading=true;failed=false;loadingIndicator();
    // A new scene has already taken ownership of the frame labels.
    for(const c of drawings)c.clearRect(0,0,W,H);
    try{
      const raw=await NBViews.read(scene.file.slice(0,-4),signal,frames);
      if(raw.length!==2*frames*stride)throw new Error('shape');
      if(signal.aborted)return;
      bits=raw;
    }catch(err){
      if(signal.aborted)return;
      failed=true;
    }
    loading=false;loadingIndicator();paint(true);
  }
  function select(s){
    pause();
    const previous=scene;
    id=Object.hasOwn(scenes,s)?s:'N03';scene=scenes[id];
    frames=scene.frames;
    if(!previous || fps===previous.fps)fps=scene.fps;
    $('fps').value=String(fps);
    $('seek').max=frames-1;
    $('last-frame').textContent=frames-1;
    frame=k=held=0;drag=null;closeUp=false;
    rigs=scene.times.map((_,i)=>scene.cameras.map(r=>geo.camera(r[i])));
    if(!saved.has(id))saved.set(id,scene.times.map(()=>[null,null]));
    marks=saved.get(id);
    guesses=marks.map((pair,i)=>geo.estimate(rigs[i],pair));
    fetchPixels();screen();
  }
  function pause(){
    if(!playing)return;
    cancelAnimationFrame(request);playing=false;buttonLabels();
  }
  function seek(n){pause();frame=clamp(n,0,frames-1);paint(true)}
  // Display cadence. One slot is half a 60 Hz source frame. RAF may round
  // timestamps to whole milliseconds, so first check adjacent differences.
  // Keep the presentation time within 5 ms of the monotonic elapsed time.
  let lastStamp=0, slots=0, displayMs=0, aligned=true;
  function displayElapsed(now){
    if(epoch===null){
      epoch=lastStamp=now;
      slots=displayMs=0;
      aligned=true;
      return 0;
    }
    const delta=now-lastStamp, actual=Math.max(0,now-epoch);
    lastStamp=now;
    const step=Math.round(delta*120/1000);
    // Only bridge missed refreshes if the preceding interval was also regular.
    if(step>0&&(step<=4||aligned)&&Math.abs(delta-step*1000/120)<=1.05){
      aligned=true;
      slots+=step;
      const drift=actual-slots*1000/120;
      // Rephase once beyond half a slot, with hysteresis against rounding.
      if(Math.abs(drift)>5)slots=Math.round(actual*120/1000);
      displayMs=Math.max(displayMs,slots*1000/120);
    }else if(delta!==0){
      // A nonstandard refresh interval or a stall follows elapsed time.
      slots=Math.round(actual*120/1000);
      aligned=false;
      displayMs=Math.max(displayMs,actual);
    }
    return displayMs;
  }

  function play(now){
    if(!playing)return;
    if(epoch===null)origin=fps===0?held:frame;
    const elapsed=displayElapsed(now)+0.25;
    const steps=fps===0?Math.floor(elapsed/950):Math.floor(elapsed*fps/1000);
    const next=fps===0?scene.times[(origin+steps)%scene.times.length]:(origin+steps)%frames;
    if(next!==frame){frame=next;paint()}
    request=requestAnimationFrame(play);
  }
  function toggle(){
    if(!bits)return;
    if(!playing && fps===0)frame=scene.times[held];
    if(playing){pause();paint(true);return}
    playing=true;epoch=null;buttonLabels();paint(true);request=requestAnimationFrame(play);
  }
  function moveSample(dir){
    const times=scene.times;
    const n=dir>0?times.find(n=>n>frame):times.slice().reverse().find(n=>n<frame);
    seek(n??times[dir>0?0:7]);
  }
  function paint(force=false){
    const prev=held,prevK=k;
    held=scene.times.reduce((i,n,j)=>n<=frame?j:i,0);
    k=scene.times[held]===frame?held:-1;
    $('seek').value=frame;$('number').textContent=frame;
    $('seek').parentElement.style.setProperty('--at',100*frame/(frames-1)+'%');
    markButtons.forEach((b,i)=>{
      if(i===k)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');
      b.classList.toggle('done',!!guesses[i]);
    });
    if(bits)for(let i=0;i<2;i++)drawings[i].putImageData(geo.frame(bits,i,frame,rgba[i]),0,0);
    overlays();
    if(force||held!==prev)show3D();
    if(force)report();
    else if(k!==prevK){
      // Keep the table in step without rebuilding its focused buttons.
      const rows=$('samples').rows;
      if(prevK>=0)rows[prevK].querySelector('button').removeAttribute('aria-current');
      if(k>=0)rows[k].querySelector('button').setAttribute('aria-current','true');
    }
    if(force||!playing)hint();
  }
  function show3D(){
    const ref=truePoint(held);
    $('focus').hidden=!review;
    $('focus').setAttribute('aria-pressed',String(closeUp));
    $('focus').querySelector('span').textContent=closeUp?t('Show cameras','显示相机'):t('Path detail','轨迹特写');
    $('rigtime').textContent='3D · '+sampleName(scene.times[held]);
    $('ref').textContent=review?t('Reference','参考轨迹'):t('Start','起点');
    $('prediction').hidden=!marks.some(pair=>pair.some(Boolean));
    studio.update({scene,rigs,rig:rigs[held],k:held,bits,uv:marks[held],guess:guesses[held],guesses,
      closeUp,reference:ref,path:review?[scene.start,...scene.points]:[scene.start],review});
  }
  function hint(){
    const picked=k>0&&marks[k].some(Boolean),guess=k>0&&guesses[k],ref=k>=0&&truePoint(k);
    const pt=p=>'<b>('+fmt(p)+')</b>';
    const est=p=>'<b class="guess">('+fmt(p)+')</b>';
    let msg;
    if(playing)msg=t('3D holds each sample until the next numbered frame.','三维图停在最近经过的采样帧，直到下一个编号。');
    else if(k<0)msg=t('Only numbered frames have camera poses. Choose one to place a mark.','只在带编号的帧提供相机位姿。请选一帧进行标记。');
    else if(!k)msg=t('Starting point','起点')+' '+pt(ref);
    else if(guess){
      msg=t('Your point ','你的估计 ')+est(guess.xyz);
      if(review){
        const {distance,hit}=geo.score(scene,k,guess);
        msg+=' · '+t('Error ','误差 ')+distance.toFixed(5)+' · '+(hit?t('Hit','命中'):t('Miss','未命中'));
      }
    }else if(picked){
      const i=marks[k][0]?1:0;
      msg=marks[k][i]?t('The rays diverge. Adjust a mark along the dashed guide.','两条视线发散。请沿虚线调整标记。'):
        t('Now mark the match in camera '+dot(i)+', along the dashed line.','在相机 '+dot(i)+' 的虚线上标记对应点。');
    }else if(ref)msg=t('Reference point ','参考点 ')+pt(ref);
    else msg=t('Select the spot in either view. A line will guide your second mark.','在任一画面中标记目标，另一幅画面会出现辅助线。');
    $('status').innerHTML=msg;
    $('clear').hidden=playing||!picked;
    step=playing?held+1:k<0?Math.min(7,held+1):k+1;
    if(step>7)step=0;
    $('advance').querySelector('span').textContent=step===0?t('Back to start','回到起点'):t('Go to frame ','前往第 ')+scene.times[step]+t('',' 帧');
    $('advance').hidden=playing;
  }
  function report(){
    let count=0,hits=0;
    const rows=scene.times.map((n,i)=>{
      const row=document.createElement('tr');
      const btn=document.createElement('button');
      btn.textContent=n;btn.setAttribute('aria-label',sampleName(n));
      if(i===k)btn.setAttribute('aria-current','true');
      btn.onclick=()=>{seek(n);toPlayer()};
      row.insertCell().append(btn);
      const coords=p=>p?p.map((x,j)=>'<span>'+x.toFixed(4)+(j===2?'':', ')+'</span>').join(''):'—';
      row.insertCell().innerHTML=coords(truePoint(i));
      row.insertCell().innerHTML=coords(guesses[i]?.xyz);
      const cell=row.insertCell();
      cell.textContent='—';
      if(guesses[i]){
        count++;
        if(review){
          const r=geo.score(scene,i,guesses[i]);if(r.hit)hits++;
          const msg=r.hit?t('Hit','命中'):t('Miss','未命中');
          cell.innerHTML='<span class="'+(r.hit?'pass':'miss')+'">'+msg+'</span> '+r.distance.toFixed(5);
        }
      }
      return row;
    });
    $('samples').replaceChildren(...rows);
    $('result').textContent=review&&count===7?'PCK '+(100*hits/7).toFixed(1)+'% · '+hits+'/7':
      count+'/7 '+t('marked','已标记')+(review&&count?t(' · '+hits+' hits',' · 命中 '+hits):'');
  }
  function toPlayer(){document.querySelector('header').scrollIntoView({block:'start'})}
  function overlays(){
    views.forEach((v,index)=>{
      if(index===2&&!$('detail').open)return;
      const i=index===2?detail:index,j=1-i;
      const ref=trueUV(k)[i],pick=k>0&&marks[k][i];
      v.classList.toggle('edit',inFrame());
      const xy=pick||ref;
      const value=xy?'('+fmt(xy,1)+')':'';
      if(index<2)labels[index].textContent=value;
      else{
        drawings[index].drawImage(pixels[i],0,0);
        $('detail').querySelector('strong').textContent=cam(i)+' · '+sampleName(frame);
        $('detail').querySelector('.bar span').textContent=value;
        $('detail-hint').textContent=k>0?t('Drag or use arrow keys to adjust.','拖动或按方向键微调。'):k===0?t('Starting point','起点'):t('Choose a numbered frame to mark.','在带编号的帧上标记。');
        $('switch').textContent=cam(j)+' →';
      }
      const overlay=v.querySelector('.overlay'),width=v.getBoundingClientRect().width;
      const dpr=Math.min(3,devicePixelRatio||1),height=width*H/W;
      const w=Math.round(width*dpr),h=Math.round(height*dpr);
      if(overlay.width!==w||overlay.height!==h){overlay.width=w;overlay.height=h}
      const c=overlay.getContext('2d');
      c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,width,height);
      const px=width/W;
      if(inFrame()&&marks[k][j]){
        const line=geo.epipolar(rigs[k][j],marks[k][j],rigs[k][i]);
        if(line.length){
          const [a,b]=line;
          c.beginPath();c.moveTo(a[0]*px,a[1]*px);c.lineTo(b[0]*px,b[1]*px);
          c.lineWidth=3;c.strokeStyle='#070b11';c.stroke();
          c.setLineDash([5,4]);c.lineWidth=1.6;c.strokeStyle='#63f4c0';c.stroke();c.setLineDash([]);
        }
      }
      function show(uv,color,diamond) {
        const x=uv[0]*px,y=uv[1]*px,r=clamp(width*.031,6,11)+(diamond?2:0);
        c.save();c.translate(x,y);if(diamond)c.rotate(Math.PI*.25);
        c.beginPath();
        if(diamond)c.rect(-r*.72,-r*.72,1.44*r,1.44*r);else c.arc(0,0,r,0,Math.PI*2);
        c.lineWidth=5;c.strokeStyle='#0a0b0f';c.stroke();
        c.lineWidth=2.4;c.strokeStyle=color;c.stroke();
        c.beginPath();c.arc(0,0,2,0,Math.PI*2);c.lineWidth=2;c.strokeStyle='#0a0b0f';c.stroke();
        c.fillStyle=color;c.fill();c.restore();
      }
      if(ref)show(ref,'#ffcb72',false);
      if(pick)show(pick,'#5bffbd',true);
    });
  }
  function mark(i,xy){
    if(!inFrame())return;
    marks[k][i]=xy?[clamp(xy[0],0,W),clamp(xy[1],0,H)]:null;
    guesses[k]=geo.estimate(rigs[k],marks[k]);
    markButtons[k].classList.toggle('done',!!guesses[k]);
    overlays();show3D();hint();
    if(!drag)report();
  }
  function edit(v,idx) {
    const index=()=>idx===2?detail:idx;
    const position=e=>{
      const box=v.getBoundingClientRect();
      return [(e.clientX-box.left)*W/box.width,(e.clientY-box.top)*H/box.height];
    };
    v.addEventListener('pointerdown',e=>{
      if(e.button!==0||!e.isPrimary||!inFrame())return;
      v.setPointerCapture(e.pointerId);drag={v,id:e.pointerId};
      mark(index(),position(e));
    });
    v.addEventListener('pointermove',e=>{
      if(drag?.v===v&&drag.id===e.pointerId)mark(index(),position(e));
    });
    v.addEventListener('lostpointercapture',()=>{drag=null;report()});
    v.addEventListener('keydown',e=>{
      if(!inFrame())return;
      const i=index(),delta=e.shiftKey ? .1 : 1,xy=(marks[k][i]||[W/2,H/2]).slice();
      switch(e.key){
        case 'ArrowLeft':xy[0]-=delta;break;
        case 'ArrowRight':xy[0]+=delta;break;
        case 'ArrowUp':xy[1]-=delta;break;
        case 'ArrowDown':xy[1]+=delta;break;
        case 'Enter':break;
        case 'Backspace':case 'Delete':e.preventDefault();mark(i,null);return;
        default:return;
      }
      e.preventDefault();mark(i,xy);
    });
    new ResizeObserver(overlays).observe(v);
  }
  views.forEach(edit);
  all('.open').forEach((b,i)=>b.onclick=()=>{
    pause();paint(true);detail=i;
    $('detail').showModal();overlays();$('large').focus();
  });
  $('switch').onclick=()=>{detail=1-detail;overlays();$('large').focus()};
  $('close').onclick=()=>$('detail').close();
  $('detail').addEventListener('click',e=>{
    if(e.target!==$('detail'))return;
    const r=$('detail').getBoundingClientRect();
    if(e.clientX<r.x||e.clientX>r.right||e.clientY<r.y||e.clientY>r.bottom)$('detail').close();
  });
  $('language').onclick=()=>{zh=!zh;language();screen()};
  $('retry').onclick=fetchPixels;
  $('scene').onchange=e=>select(e.target.value);
  $('prev').onclick=()=>select(ids[(ids.indexOf(id)+ids.length-1)%ids.length]);
  $('next').onclick=()=>select(ids[(ids.indexOf(id)+1)%ids.length]);
  $('focus').onclick=()=>{closeUp=!closeUp;show3D()};
  $('reveal').onclick=()=>{
    pause();closeUp=false;review=!review;saveURL();buttonLabels();paint(true);
  };
  $('review').onclick=()=>$('reveal').click();
  $('to-player').onclick=toPlayer;
  $('clear').onclick=()=>{if(k>0){marks[k]=[null,null];guesses[k]=null;paint(true)}};
  $('advance').onclick=()=>seek(scene.times[step]);
  $('before').onclick=()=>moveSample(-1);
  $('after').onclick=()=>moveSample(1);
  $('power').onclick=toggle;
  $('seek').oninput=e=>seek(+e.target.value);
  $('fps').onchange=e=>{
    fps=+e.target.value;epoch=null;
    if(fps===0){frame=scene.times[held];paint(true)}
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing){pause();paint(true)}});
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||$('detail').open)return;
    if(e.target.closest('button,select,a,input,.sensor,summary,#world'))return;
    if(e.key===' '){e.preventDefault();toggle()}
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();const dir=e.key==='ArrowLeft'?-1:1;
      if(e.shiftKey)moveSample(dir);else seek(frame+dir);
    }
  });
  language();select(params.get('scene'));
})();
