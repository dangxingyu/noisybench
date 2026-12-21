// Orthographic orbit over the calibrated A0 coordinate system. Every image plane
// and ray uses the pose of one measured frame. There is no interpolated pose.
const Studio = (canvas) => {
  const {W,H,add,sub,mul,norm,dot,unit,mid,cross,clamp}=geo;
  const ctx=canvas.getContext('2d'), gold='#ffca77', mint='#56f6bf', hue=['#81d6ff','#c7a4ff'];
  const films=[0,1].map(()=>document.createElement('canvas'));
  films.forEach(f=>{ f.width=W; f.height=H; });
  let width=1,height=1,scale=1,center,basis,anchor,extent=1,zoom=1,yaw=0,pitch=0;
  let state,source=null,held=-1,drag=null,poses=[];
  const axes=[[1,0,0],[0,1,0],[0,0,1]];
  function resize() {
    width=canvas.clientWidth;height=canvas.clientHeight;
    const dpr=Math.min(2.5,devicePixelRatio||1);
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    render();
  }
  function texture(bits,t) {
    if(bits===source&&held===t)return;
    source=bits;held=t;
    films.forEach((film,i)=>{
      const c=film.getContext('2d');
      if(bits)c.putImageData(geo.frame(bits,i,t,c.createImageData(W,H)),0,0);
      else c.clearRect(0,0,W,H);
    });
  }
  // Face the camera baseline so the two cones are easy to separate at the seed.
  function initialBasis(a,b,p) {
    const x=unit(sub(p,mid(a,b)));
    const z=unit(cross(x,sub(b,a))),y=cross(z,x);
    const sign=y[1]<0?-1:1;
    return [x,mul(y,sign),mul(z,sign)];
  }
  function orient() {
    const [x,y,z]=anchor;
    const right=add(mul(x,Math.cos(yaw)),mul(z,Math.sin(yaw)));
    const front=cross(right,y);
    const down=add(mul(y,Math.cos(pitch)),mul(front,-Math.sin(pitch)));
    const roll=-.285;
    basis=[
      add(mul(right,Math.cos(roll)),mul(down,-Math.sin(roll))),
      add(mul(right,Math.sin(roll)),mul(down,Math.cos(roll))),
      cross(right,down)
    ];
  }
  function world(p) {
    const d=sub(p,center);
    return [width/2+scale*dot(d,basis[0]),height/2+scale*dot(d,basis[1]),dot(d,basis[2])];
  }
  function line(points,color,lw=1,dash=[],fill=null) {
    ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    if(fill){ctx.fillStyle=fill;ctx.fill()}
    ctx.lineWidth=lw;ctx.setLineDash(dash);ctx.strokeStyle=color;ctx.stroke();ctx.setLineDash([]);
  }
  function dotAt([x,y],r,fill,stroke,weight=1,diamond=false) {
    ctx.beginPath();
    if(diamond){ctx.moveTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r,y);ctx.closePath()}
    else ctx.arc(x,y,r,0,Math.PI*2);
    if(fill){ctx.fillStyle=fill;ctx.fill()}
    if(stroke){ctx.lineWidth=weight;ctx.strokeStyle=stroke;ctx.stroke()}
  }
  function label([x,y],text,color,size=13,align='center') {
    ctx.fillStyle=color;ctx.font='580 '+size+'px DM, sans-serif';ctx.textAlign=align;ctx.textBaseline='middle';
    ctx.fillText(text,x,y);
  }
  function grid(scene) {
    const s=scene.start[2], spacing=(state.closeUp?extent:s)/10;
    const floor=[0,state.closeUp?center[1]+.32*extent:.385*s+scene.start[1],0];
    // XZ construction grid. Clip its edges softly, including at grazing angles.
    const fade=ctx.createRadialGradient(width/2,height/2,0,width/2,height/2,width*.56);
    fade.addColorStop(0,'#b7d9fa30');fade.addColorStop(.7,'#9faece16');fade.addColorStop(1,'#a5afcf00');
    ctx.save();ctx.globalAlpha=clamp(Math.abs(basis[2][1])*4,.12,1);
    const cx=Math.round(center[0]/spacing), cz=Math.round(center[2]/spacing);
    for(let n=-33;n<=33;n++){
      const gx=(cx+n)*spacing, gz=(cz+n)*spacing,y=floor[1];
      line([world([gx,y,(cz-34)*spacing]),world([gx,y,(cz+34)*spacing])],fade,.78);
      line([world([(cx-34)*spacing,y,gz]),world([(cx+34)*spacing,y,gz])],fade,.78);
    }
    ctx.restore();
    if (state.reference) {
      const p=state.reference, foot=world([p[0],floor[1],p[2]]);
      line([world(p),foot],gold+'68',1,[3,5]);
      dotAt(foot,2,gold+'68');
    }
  }
  function triad() {
    const origin=[48,height-92],L=24;
    if (width<450) return;
    axes.forEach((a,i)=>{
      const d=[dot(basis[0],a),dot(basis[1],a)],end=add(origin,mul(d,L));
      if(norm(d)>.23) {
        line([origin,end],'#b2bacaae',1.25);dotAt(end,2,'#c3cbda');
        label(add(end,mul(unit(d),10)),'xyz'[i],'#b2bacac9',12);
      }
    });
  }
  function frustum(cam,i,dist) {
    const z=dist*cam.f/W;
    const face=[[0,0],[W,0],[W,H],[0,H]].map(uv=>cam.point(uv,z));
    return {i,cam,z,face,origin:cam.center};
  }
  function drawCamera({i,origin,face,cam,z}) {
    const O=world(origin), points=face.map(world), color=hue[i];
    for (let j=0;j<4;j++) {
      const next=points[(j+1)%4];
      line([O,points[j],next],color+'a6',1,[],color+'10');
    }
    // Orthographic projection maps the entire pinhole image plane affinely.
    const [a,b,,d]=points;
    ctx.save();
    ctx.transform((b[0]-a[0])/W,(b[1]-a[1])/W,(d[0]-a[0])/H,(d[1]-a[1])/H,a[0],a[1]);
    ctx.fillStyle='#191c23';ctx.fillRect(0,0,W,H);
    if(source){ctx.globalAlpha=.56;ctx.drawImage(films[i],0,0)}
    ctx.restore();
    line([...points,points[0]],color,1.45,[],color+'3f');
    line([a,b],color,2.8);
    dotAt(O,4,color,'#0c0d12',1.5);
    if (state.reference) {
      const uv=cam.project(state.reference), marker=world(cam.point(uv,z));
      dotAt(marker,3,gold,'#10131a',1.1);
    }
    if (state.uv[i]) dotAt(world(cam.point(state.uv[i],z)),4,mint,'#12131a',1.4,true);
  }
  function beam(a,b,color,strong) {
    const u=world(a),v=world(b);
    const g=ctx.createLinearGradient(u[0],u[1],v[0],v[1]);
    g.addColorStop(0,color+'66');g.addColorStop(.4,color);g.addColorStop(1,strong?gold:color);
    line([u,v],color+'16',5);line([u,v],g,1.45);
  }
  function marker(p,color,current,pick=false) {
    const loc=world(p);
    if (current) {
      ctx.save();ctx.shadowColor=color;ctx.shadowBlur=16;
      dotAt(loc,6.25,color,'#13151c',1.5,pick);ctx.restore();
      dotAt(loc,12,color+'11',color+'dc',1.1,pick);
    } else dotAt(loc,pick?5:4,color,'#0c0d10',1.35,pick);
  }
  function render() {
    if(!state||!width||!height)return;
    const {scene,rig,k,path,guess,guesses,uv,reference,review}=state;
    orient();
    const s=scene.start[2];
    const cameras=poses[k].slice();
    // Keep scale and framing fixed as the cameras move. No hidden point enters
    // this fit, even indirectly. An estimate outside the rig extends the bounds.
    const fits=state.closeUp?path.slice():[...poses.flatMap(cs=>cs.flatMap(c=>[c.origin,...c.face])),...path];
    if(guess&&!state.closeUp)fits.push(guess.xyz);
    const ranges=basis.map(axis=>{
      const coords=fits.map(p=>dot(axis,p));
      return [Math.min(...coords),Math.max(...coords)];
    });
    center=basis.reduce((p,axis,i)=>add(p,mul(axis,(ranges[i][0]+ranges[i][1])*.5)),[0,0,0]);
    const bounds=ranges.map(([lo,hi])=>hi-lo);
    extent=Math.max(...fits.map(p=>norm(sub(p,center))))*2;
    scale=zoom*Math.min((width-66)/Math.max(bounds[0],.54*extent),(height-126)/Math.max(bounds[1],.42*extent));
    ctx.clearRect(0,0,width,height);
    ctx.save();ctx.beginPath();ctx.rect(0,39,width,height-81);ctx.clip();
    ctx.lineJoin='round';ctx.lineCap='round';
    grid(scene);
    if(state.closeUp){
      line(path.map(world),gold+'da',1.85,[4,4]);
      const used=path.map(p=>world(p).slice(0,2));
      const order=[k,...path.map((_,i)=>i).filter(i=>i!==k)];
      const distanceToGuides=point=>{
        let closest=Infinity;
        for(let n=1;n<path.length;n++){
          const a=used[n-1],ab=sub(used[n],a);
          const u=clamp(dot(sub(point,a),ab)/Math.max(dot(ab,ab),1e-8),0,1);
          closest=Math.min(closest,norm(sub(add(a,mul(ab,u)),point)));
        }
        return closest;
      };
      for (let i of order) {
        const p=used[i];
        let pos,quality=-Infinity;
        if (p[0]<0 || p[0]>width || p[1]<39 || p[1]>height-42)continue;
        for(let j=0;j<16;j++){
          const rad=j*Math.PI/8;
          const spot=add(p,[22*Math.sin(rad),-22*Math.cos(rad)]);
          if(spot[0]<15||spot[0]>width-15||spot[1]<49||spot[1]>height-53)continue;
          const score=Math.min(distanceToGuides(spot),...used.map(q=>norm(sub(spot,q))))-Math.abs(Math.sin(rad));
          if(score>quality){quality=score;pos=spot}
        }
        if(pos && (i===k||quality>15)){
          used.push(pos);
          label(pos,String(scene.times[i]),i===k?gold:'#dadbe2',i===k?15:12);
        }
        if(guesses[i])line([world(path[i]),world(guesses[i].xyz)],mint+'99',1.1,[2,4]);
      }
      path.forEach((p,i)=>{if(i!==k)marker(p,gold,false)});
      guesses.forEach((g,i)=>{if(g&&i!==k)marker(g.xyz,mint,false,true)});
      marker(reference,gold,true);
      if(guess)marker(guess.xyz,mint,true,true);
      ctx.restore();triad();return;
    }
    if(review) {
      for(const i of [0,1]){
        const points=poses.map(cs=>world(cs[i].origin));
        line(points,hue[i]+'81',1.1,[2,5]);
        points.forEach((p,n)=>{if(n!==k)dotAt(p,2.5,hue[i]+'c8','#0d1017',1)});
      }
      line(path.map(world),gold+'f8',1.85,[4,4]);
    }
    cameras.sort((p,q)=>world(q.origin)[2]-world(p.origin)[2]);
    cameras.forEach(drawCamera);
    if(reference)rig.forEach((c,i)=>beam(c.center,reference,hue[i],true));
    if(guess){
      rig.forEach((c,i)=>beam(c.center,guess.ends[i],mint,false));
      line(guess.ends.map(world),mint,1.5,[3,2]);
      if(reference)line([world(guess.xyz),world(reference)],'#fff9',1,[3,3]);
    }else uv.forEach((p,i)=>{
      if(p)line([world(rig[i].center),world(rig[i].point(p,s))],mint,1.3,[4,4]);
    });
    // Explicitly distinguish the known start and the selected measurement.
    path.forEach((p,i)=>{if(i!==k)marker(p,gold,false)});
    guesses.forEach((g,i)=>{if(g&&i!==k) marker(g.xyz,mint,false,true)});
    if(reference)marker(reference,gold,true);
    if(guess)marker(guess.xyz,mint,true,true);
    const xy=p=>world(p).slice(0,2),origins=rig.map(c=>xy(c.center));
    const avoid=[...origins,...path.map(xy),...cameras.flatMap(c=>c.face.map(xy))];
    const near=(p,q)=>norm(sub(p,q));
    // Place each A/B caption in a free direction around its optical center.
    origins.forEach((o,i)=>{
      if(o[0]<0||o[0]>width||o[1]<39||o[1]>height-42)return;
      const toward=xy(rig[i].point([W/2,H/2],s*.1)),angle=Math.atan2(o[1]-toward[1],o[0]-toward[0]);
      let best=-Infinity,pos;
      for(let j=-8;j<8;j++){
        const rad=angle+j*Math.PI/8;
        const p=add(o,[22*Math.cos(rad),22*Math.sin(rad)]);
        if(p[0]<13||p[0]>width-13||p[1]<52||p[1]>height-55)continue;
        const score=Math.min(...avoid.map(q=>near(p,q)),23)-Math.abs(j)*.65;
        if(score>best){best=score;pos=p}
      }
      if(!pos)return;
      avoid.push(pos);
      dotAt(pos,10.5,'#12151b',hue[i]+'bb');label(pos,i?'B':'A',hue[i],13);
    });
    ctx.restore();triad();
  }
  function reset() {yaw=.57;pitch=0;zoom=1;render()}
  function update(next) {
    const changed=state?.scene!==next.scene;
    if(state?.closeUp!==next.closeUp)zoom=1;
    state=next;texture(state.bits,state.scene.times[state.k]);
    if(changed) {
      const [a,b]=state.scene.cameras.map(r=>geo.camera(r[0]).center);
      anchor=initialBasis(a,b,state.scene.start);
      poses=state.rigs.map(r=>{
        const s=state.scene.start[2],separation=norm(sub(r[0].center,r[1].center))/s;
        return r.map((c,i)=>frustum(c,i,s*clamp(.17+separation*.14,.18,.34)));
      });
      reset();
    }else render();
  }
  function magnify(factor) {zoom=clamp(zoom*factor,.6,5);render()}
  const angle=.009;
  canvas.addEventListener('pointerdown',e=>{
    if (!e.isPrimary||e.button!==0)return;
    drag={x:e.clientX,y:e.clientY,yaw,pitch};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if (!drag||!e.isPrimary)return;
    yaw=drag.yaw+(e.clientX-drag.x)*angle;
    pitch=clamp(drag.pitch-(e.clientY-drag.y)*angle,-1.55,1.55);
    render();
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null});
  canvas.addEventListener('keydown',e=>{
    switch(e.key){
      case 'ArrowLeft': yaw-=.12;break;
      case 'ArrowRight': yaw+=.12;break;
      case 'ArrowUp': pitch=Math.min(1.55,pitch+.12);break;
      case 'ArrowDown': pitch=Math.max(-1.55,pitch-.12);break;
      case '+':case '=':magnify(1.2);break;
      case '-':magnify(1/1.2);break;
      case 'Home':reset();break;
      default:return;
    }
    e.preventDefault();render();
  });
  document.getElementById('out').onclick=()=>magnify(1/1.25);
  document.getElementById('in').onclick=()=>magnify(1.25);
  document.getElementById('home').onclick=reset;
  new ResizeObserver(resize).observe(canvas);
  return {update};
};
