/* Optional same-frame trials. The webpage is a review surface, not the model input. */
(()=>{
  const d=$('#modal'),data=window.NB_TWINS;
  if(!data){$('#duel').hidden=true;return}
  const anchor=data.at;
  let game=null,launch=0;
  const scenes=[
    ['哪一段是人背着熊？','Which clip shows the person carrying the bear?', 1,
      ['熊背人','Bear carries human'],['人背熊','Human carries bear']],
    ['哪一段从左到右是 67？','Which clip reads 67 from left to right?', 0,['67','67'],['76','76']],
    ['哪一段里，7 从 6 前面穿过？','In which clip does 7 pass in front of 6?',1,
      ['6 在前','6 in front'],['7 在前','7 in front']]
  ];
  function unpack(str){
    const raw=atob(str),a=new Uint8Array(N*stride);
    let i=0,j=0;
    while(i<raw.length){
      const code=raw.charCodeAt(i++),n=(code&127)+1;
      if(code&128)j+=n;
      else for(let k=0;k<n;k++)a[j++]=raw.charCodeAt(i++);
    }
    if(i!==raw.length||j!==a.length)throw Error('Invalid motion data');
    for(let k=stride;k<a.length;k++)a[k]^=a[k-stride];
    return a
  }
  function open(which){
    const epoch=++launch;
    const body=dialog(t('同帧挑战','Same frame'));
    d.classList.add('paired');
    const meta=scenes[which],order=(Math.random()<.5?[1,0]:[0,1]);
    const intro=el('div','pairintro');
    const txt=el('span','',t('第 49 帧的 62,208 个像素完全相同。','At frame 49, all 62,208 pixels match.'));
    const tabs=el('div','duetabs');
    for(let i=0;i<3;i++){
      const b=el('button','',String(i+1));
      b.setAttribute('aria-label',t('第 '+(i+1)+' 组','Pair '+(i+1)));
      b.setAttribute('aria-pressed',String(i===which));
      b.onclick=()=>open(i);tabs.append(b)
    }
    intro.append(txt,tabs);
    const task=el('strong','task',meta[lang]);
    const panels=el('div','twos');
    const controls=el('div','twincontrols');
    const start=el('button','primary'),back=el('button','return',t('回到同一帧','Matching frame'));
    start.id='doublePlay';back.id='doubleReset';
    const view=el('button','');view.id='doubleView';view.hidden=true;
    const counter=el('output','count-duo');
    const track=el('input');track.type='range';track.id='doubleSeek';track.min=0;track.max=N-1;
    track.setAttribute('aria-label',t('同步逐帧查看','Scrub both clips'));
    const footer=el('div','duofooter'),status=el('span','',t('播放后选 A 或 B。本轮不计分。','Press play, then pick A or B. These rounds are unscored.'));
    status.setAttribute('role','status');
    const next=el('button','duonext',which===2?t('回到试答','Back to quiz'):t('下一组','Next pair'));
    next.insertAdjacentHTML('beforeend',icon('next'));
    next.onclick=()=>which===2?d.close():open(which+1);
    footer.append(status,next);
    controls.append(start,back,track,counter,view);
    body.append(intro,task,panels,controls,footer);
    let at=anchor,on=false,played=false,chosen=-1,rgb=false,shown=-1,last=performance.now();
    const panes=order.map((n,p)=>{
      const id=data.groups[which][n],a=unpack(data.fields[id]);
      const panel=el('div','twin'),can=el('canvas'),ctx=can.getContext('2d',{alpha:false});
      can.width=W*3;can.height=H*3;
      const buf=el('canvas');buf.width=W;buf.height=H;
      const blit=buf.getContext('2d'),img=blit.createImageData(W,H),pix=new Uint32Array(img.data.buffer);
      const name=p===0?'A':'B',button=el('button','vote',name);
      can.setAttribute('role','img');can.setAttribute('aria-label',t('画面 ','Clip ')+name);
      button.type='button';button.id='pick'+name;button.disabled=true;
      button.onclick=()=>vote(p);can.onclick=()=>start.click();
      panel.append(can,button);panels.append(panel);
      return {id,a,ctx,button,name,buf,blit,img,pix,cache:new Map(),frames:null}
    });
    function picture(p,k){
      if(!p.frames)return null;
      if(!p.cache.has(k)){
        const im=new Image();im.decoding='async';im.src='data:image/webp;base64,'+p.frames[k];
        p.cache.set(k,im)
      }
      return p.cache.get(k);
    }
    function draw(){
      const k=Math.floor(at);
      if(shown===k)return;
      const color=rgb&&panes.every(p=>!!p.frames);
      if(color){
        const items=panes.map(p=>picture(p,k));
        if(on)for(const p of panes)picture(p,(k+1)%N);
        if(items.some(im=>!im.complete||!im.naturalWidth))return;
      }
      panes.forEach(p=>{
        if(color){p.ctx.imageSmoothingEnabled=true;p.ctx.drawImage(picture(p,k),0,0,W*3,H*3)}
        else{
          let out=0;
          for(let i=0;i<stride;i++){
            const byte=p.a[k*stride+i];
            for(let j=128;j;j>>=1)p.pix[out++]=(byte&j)?l1:l0;
          }
          p.blit.putImageData(p.img,0,0);
          p.ctx.imageSmoothingEnabled=false;p.ctx.drawImage(p.buf,0,0,W*3,H*3)
        }
      });
      shown=k;track.value=k;counter.textContent=code(k+1)+' / 96';
    }
    function update(){
      start.innerHTML=icon(on?'pause':'play')+ (on?t('暂停','Pause'):t('播放','Play'));
      view.textContent=rgb?t('看噪声','Noise'):t('看彩色','Color');
      panes.forEach(p=>p.button.disabled=!played||chosen!==-1);
      shown=-1;draw()
    }
    function play(value){
      on=value;last=performance.now();
      if(on)played=true;
      update()
    }
    function loop(now){
      if(launch!==epoch||!d.open)return;
      if(on&&!document.hidden)at=(at+Math.max(0,Math.min(100,now-last))*rate/1000)%N;
      last=now;draw();requestAnimationFrame(loop)
    }
    async function vote(i){
      if(!played||chosen!==-1)return;
      chosen=i;
      const answer=order.indexOf(meta[2]),good=answer===chosen;
      status.textContent=good?t('答对了。','Correct.'):t('答案是 '+panes[answer].name+'。','The answer is '+panes[answer].name+'.');
      status.className=good?'duogood':'duobad';
      panes.forEach((p,j)=>{
        p.button.textContent=p.name+' · '+meta[3+order[j]][lang];
        p.button.classList.toggle('correct',j===answer);
        p.button.classList.toggle('wrong',j!==answer&&j===i);
      });
      rgb=true;update();
      try{
        const pictures=await Promise.all(panes.map(p=>media(p.id+'.rgb')));
        if(launch!==epoch)return;
        panes.forEach((p,j)=>p.frames=pictures[j].frames);
        view.hidden=false;update()
      }catch{
        if(launch===epoch){rgb=false;status.textContent=t('无法加载彩色原片。','Color clips unavailable.');update()}
      }
    }
    start.onclick=()=>play(!on);
    back.onclick=()=>{at=anchor;rgb=false;play(false)};
    view.onclick=()=>{rgb=!rgb;update()};
    track.oninput=()=>{played=true;at=Number(track.value);play(false)};
    game={start,seek(delta){played=true;at=clampFrame(Math.floor(at)+delta);play(false)}};
    function clampFrame(k){return Math.min(N-1,Math.max(k,0))}
    update();requestAnimationFrame(loop);
    d.scrollTop=0;start.focus({preventScroll:true})
  }
  d.addEventListener('close',()=>{launch++;game=null;d.classList.remove('paired')});
  d.addEventListener('keydown',e=>{
    if(!game||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();game.start.click()}
    if((e.key==='ArrowLeft'||e.key==='ArrowRight')&&e.target.tagName!=='INPUT'){
      e.preventDefault();game.seek(e.key==='ArrowLeft'?-1:1)
    }
  });
  $('#duel').onclick=()=>open(0);
  if(['1','2','3'].includes(query.get('duel')))open(Number(query.get('duel'))-1)
})();
