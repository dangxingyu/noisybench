'use strict';
// The films can be viewed without changing any quiz answer or the current trial.
(()=>{
  const box=$('#modal'),openButton=$('#cinema'),pack=window.NB_FILMS;
  if(!pack){openButton.hidden=true;return}
  const labels={
    ride:['秦始皇骑北极熊','Emperor on bear'],
    carry:['北极熊骑秦始皇','Bear on emperor'],
    swap:['途中换位','Trading places']
  };
  let epoch=0,current=null;
  function show(which,view='rgb'){
    const token=++epoch, active=()=>token===epoch&&box.open;
    const host=dialog(t('沙漠三幕','Desert shorts'));
    box.classList.add('screening');
    const data=pack[which],n=data.frames;
    let frame=0,playing=false,scale=1,previous=0,display=-1,ready=false;
    let bytes=null,images=[],nextFrame=0;
    const poster=el('div','filmstage'),canvas=el('canvas'),ctx=canvas.getContext('2d',{alpha:false});
    const raw=el('canvas');raw.width=W;raw.height=H;
    const cx=raw.getContext('2d',{alpha:false}),block=cx.createImageData(W,H),buf=new Uint32Array(block.data.buffer);
    canvas.width=864;canvas.height=648;canvas.setAttribute('aria-label',labels[which][lang]);
    const curtain=el('div','filmwait',t('载入中…','Loading…'));
    const tabs=el('div','films'),title=el('div','filmtitle');
    function button(where,id,name,fn,svg){
      const b=el('button','',name);b.type='button';b.id=id;b.title=name;b.setAttribute('aria-label',name);
      if(svg)b.innerHTML=icon(svg);b.onclick=fn;where.append(b);return b
    }
    for(const id of Object.keys(labels)){
      const b=button(tabs,'film-'+id,labels[id][lang],()=>show(id,view));
      b.setAttribute('aria-pressed',String(id===which));
    }
    const modes=el('div','filmlooks'),choices=[
      ['rgb',t('原片','Color')],['bits',t('噪声','Noise')],['split',t('对照','Split')]
    ];
    const players=el('div','filmwell'),transport=el('div','transport');
    const playButton=button(transport,'filmPlay',t('播放','Play'),()=>play(!playing),'play');
    button(transport,'filmReplay',t('重播','Restart'),()=>{frame=0;play(true)},'replay');
    const seek=el('input');seek.id='filmSeek';seek.type='range';seek.min=0;seek.max=n-1;seek.value=0;
    seek.setAttribute('aria-label',t('逐帧查看','Seek by frame'));seek.oninput=()=>seekTo(Number(seek.value));
    const counter=el('output','filmcount');counter.id='filmCounter';transport.append(seek,counter);
    const timing=button(transport,'filmSpeed','1×',()=>{
      scale=scale===1?.5:scale===.5?.25:1;
      timing.textContent=scale+'×';timing.setAttribute('aria-label',t('倍速 ','Speed ')+scale+'×')
    });
    for(const [key,name] of choices){
      const b=button(modes,'film-'+key,name,()=>{view=key;display=-1;paint();highlight()});
      b.setAttribute('aria-pressed',String(view===key))
    }
    function highlight(){for(const [key] of choices)$('#film-'+key).setAttribute('aria-pressed',String(view===key))}
    const steps=el('div','filmstep');
    button(steps,'filmBack',t('上一帧','Previous frame'),()=>seekTo(Math.floor(frame)-1),'left');
    button(steps,'filmNext',t('下一帧','Next frame'),()=>seekTo(Math.floor(frame)+1),'right');
    poster.onclick=()=>play(!playing);
    poster.append(canvas,curtain);players.append(poster,transport);
    title.append(modes,el('span','filmdata',(n/rate)+t(' 秒',' s')+' · 24 fps'),steps);
    host.append(tabs,players,title);
    if(which==='swap'){
      const line=el('div','filmbonus'),prompt=el('span','filmquiz',t('哪一帧，靴子第一次着地？','At which frame does a boot first hit the sand?'));
      const actions=el('div','filmjumps');line.append(prompt,actions);
      button(actions,'filmAnswer',t('看答案','Reveal'),()=>{
        const a=data.land,b=data.lastPaw;
        actions.replaceChildren();prompt.textContent=t('地面接触','Ground contact');
        for(const [i,name]of [[a,t('靴子首落','First footfall')],[b,t('熊爪离地前','Last paw contact')]]){
          button(actions,'filmJump'+i,name+' · '+(i+1),()=>seekTo(i))
        }
        seekTo(a)
      });
      host.append(line)
    }else{
      const c=DECK.findIndex(x=>x.id===data.id);
      const line=el('div','filmbonus');
      line.append(el('span','',t('观察脚步和身体朝向。','Watch the footfalls and the direction of travel.')));
      if(c>=0&&!archive)button(line,'filmTrial',t('打开主卷题目','Open core question'),()=>{
        pausedByDialog=false;box.close();go(c)
      });
      host.append(line)
    }
    function paint(){
      if(!active()||!ready)return;
      const k=Math.min(n-1,Math.floor(frame));if(display===k)return;
      seek.value=k;counter.textContent=String(k+1).padStart(n>100?3:2,'0')+' / '+n;
      for(let j=0;j<8;j++)warm((k+j)%n);
      for(const idx of Object.keys(images)){
        const gap=(Number(idx)+n-k)%n;
        if(gap>9&&gap<n-3)delete images[idx]
      }
      const pic=images[k];
      if(view!=='bits'&&(!pic.complete||!pic.naturalWidth))return;
      display=k;canvas.dataset.frame=String(k);canvas.dataset.mode=view;
      if(view!=='bits'){
        ctx.imageSmoothingEnabled=true;ctx.drawImage(pic,0,0,864,648)
      }
      if(view!=='rgb'){
        for(let i=0,j=0;i<stride;i++){
          let b=bytes[k*stride+i];for(let mask=128;mask;mask>>=1)buf[j++]=b&mask?l1:l0
        }
        cx.putImageData(block,0,0);
        ctx.imageSmoothingEnabled=false;
        const width=view==='bits'?W:W/2;
        ctx.drawImage(raw,0,0,width,H,0,0,width*3,648);
        if(view==='split'){ctx.fillStyle='#fff';ctx.fillRect(431,0,2,648)}
      }
    }
    function play(on){
      playing=ready&&on;
      playButton.innerHTML=icon(playing?'pause':'play');
      const name=playing?t('暂停','Pause'):t('播放','Play');
      playButton.setAttribute('aria-label',name);playButton.title=name;
      previous=performance.now();paint()
    }
    function seekTo(f){frame=Math.max(0,Math.min(n-1,f));play(false)}
    function loop(now){
      if(!active())return;
      if(playing&&!document.hidden){
        frame=(frame+Math.max(0,Math.min(80,now-previous))*scale*rate/1000)%n;
        paint()
      }
      previous=now;nextFrame=requestAnimationFrame(loop)
    }
    let stills;
    function warm(k){
      if(images[k])return images[k];
      const p=new Image();images[k]=p;p.decoding='async';
      p.onload=()=>{if(active()&&ready&&images[k]===p&&Math.floor(frame)===k)paint()};
      p.onerror=()=>{if(active()&&images[k]===p)retry()};
      p.src='data:image/webp;base64,'+stills[k];
      return p
    }
    function retry(){
      if(!active())return;ready=false;play(false);curtain.hidden=false;
      curtain.textContent=t('重新载入','Retry');curtain.onclick=e=>{e.stopPropagation();show(which,view)}
    }
    current={play:()=>play(!playing),step:delta=>seekTo(Math.floor(frame)+delta),stop:()=>cancelAnimationFrame(nextFrame)};
    seek.disabled=playButton.disabled=true;
    Promise.all([media(data.id+'.bits'),media(data.id+'.rgb')]).then(async([noise,color])=>{
      if(!active())return;
      const txt=atob(noise.b64);if(txt.length!==n*stride||color.frames.length!==n)throw Error('Incomplete take');
      bytes=Uint8Array.from(txt,s=>s.charCodeAt(0));stills=color.frames;
      await Promise.all([0,1,2].map(k=>warm(k).decode()));
      if(!active())return;
      ready=true;seek.disabled=playButton.disabled=false;curtain.hidden=true;
      play(!reduced.matches);nextFrame=requestAnimationFrame(loop)
    }).catch(retry);
    box.scrollTop=0;$('#film-'+which).focus({preventScroll:true})
  }
  box.addEventListener('close',()=>{
    if(current){current.stop();current=null;epoch++;box.classList.remove('screening');$('#dialogBody').replaceChildren()}
  });
  box.addEventListener('keydown',e=>{
    if(!current||e.metaKey||e.altKey||e.ctrlKey)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();current.step(e.key==='ArrowLeft'?-1:1)
    }else if(e.code==='Space'&&!['filmBack','filmNext','filmAnswer','filmTrial','filmSpeed'].includes(e.target.id)){
      e.preventDefault();current.play()
    }
  });
  openButton.onclick=()=>show('swap');
  if(Object.hasOwn(labels,query.get('scene'))&&!box.open){
    show(query.get('scene'),query.get('view')==='noise'?'bits':query.get('view')==='split'?'split':'rgb')
  }
})();
