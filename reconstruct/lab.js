(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  let zh = (new URLSearchParams(location.search).get('lang') || navigator.language || 'en').toLowerCase().startsWith('zh');
  const t = (en, cn) => zh ? cn : en;
  const home = model => model === 2 ? {yaw:.807, pitch:.47, zoom:.824} : {yaw:.27,pitch:-.28,zoom:.798};
  const count = N03.camera.length, lastFrame = count - 1, crossing = N03.frames[3];
  const state = {...home(2), model:2, frame:crossing, dots:false, sensor:false, trail:true, hidden:0, overhead:false};
  const visible = part => !(state.hidden & (1 << part));
  const samples = N03.frames, clamp = Lab3D.clamp;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const wrapper = $('.viewport'), surface = $('#mesh'), overlay = $('#path');
  const signal = $('#signal'), ctx = signal.getContext('2d', {alpha:false});
  const shot = ctx.createImageData(signal.width, signal.height);
  const pins = [$('#sensor-pin'), $('#sensor-far')];
  const depths = [null, $('#near-z'), $('#far-z')];
  const partButtons = $$('[data-part]');
  const markerGroup = $('#markers'), seek = $('#seek'), frameLabel = $('#frame');
  const jump = $('#previous'), skip = $('#forward');
  const play = $('#power'), playback = $('#signal-switch');
  const guide = $('#explain'), camera = $('#sensor'), trail = $('#trail-toggle'), dots = $('#points');
  let mesh, frames, operating = false, wantsPlay = !reduced.matches, onScreen = true;
  let picked = null, raf = null, defaults;
  let speed = 1, epoch = null, frameOrigin = state.frame;
  const metrics = [
    ['depth_f05_heldout', 'Depth F-score', '深度 F 分数',
     'Twice the number of depth hits divided by the sum of the reference and predicted positive-depth counts. A hit allows up to 5% relative error.',
     '深度命中数的两倍，除以参考与预测的正深度点数之和。相对误差不超过 5% 算命中。'],
    ['moving_depth_f05_heldout', 'Moving depth F-score', '运动部分的深度 F 分数',
     'Use the same formula on moving points only. A hit requires both surfaces to be classified as moving.',
     '只在两边的运动点上计算深度 F 分数。命中时，两边都必须判定该点在运动。'],
    ['moving_flow_recall_heldout', 'Motion recall', '运动召回率',
     'Of the reference moving points, how many have correct depth, a moving prediction and a 3D displacement within tolerance?',
     '参考运动点中，同时命中深度、判为运动且三维位移误差在允许范围内的比例。'],
    ['still_recall_heldout', 'Still-point recall', '静止点召回率',
     'Of the reference still points, how many have correct depth and are predicted to be still?',
     '参考静止点中，预测深度命中且判为静止的比例。']
  ];
  const words = $$('[data-zh]').map(node => [node, node.innerHTML]);
  const labels = $$('[data-label]').map(node => [node, node.getAttribute('aria-label')]);
  const alt = $('.photo img').alt;
  const field = new URL(location.href);
  const suppliedFrame = field.searchParams.get('frame');
  if (suppliedFrame && /^\d+$/.test(suppliedFrame) && +suppliedFrame <= lastFrame) {
    state.frame = +suppliedFrame;
    wantsPlay = false;
  }
  const mode = field.searchParams.get('mesh');
  state.model = mode === 'static' ? 0 : ['early','moving','single'].includes(mode) ? 1 : 2;
  Object.assign(state,home(state.model),{hidden:state.model===2 ? 1 : 0});

  function setHint(el, text) {
    el.setAttribute('aria-label', text);
    el.title = text;
  }
  function setPressed(el, enabled) {
    el.setAttribute('aria-pressed', String(enabled));
  }
  function setCopy() {
    const lang = t('en','zh');
    document.documentElement.lang = lang;
    document.title = t('Cable cars from noise', '从噪点到缆车') + ' · NoisyBench';
    for (const [node, en] of words) node.innerHTML = t(en, node.dataset.zh);
    for (const [node, en] of labels) {
      const msg = t(en, node.dataset.label);
      if (node.tagName === 'BUTTON') setHint(node, msg);
      else node.setAttribute('aria-label', msg);
    }
    $('.photo img').alt = t(alt, $('.photo img').dataset.alt);
    for (const node of $$('[data-return]')) node.href = '../?lang=' + lang+'&build=3592cfe818ea' + '#' + node.dataset.return;
    for (const button of markerGroup.children) setHint(button, t('Scored frame ', '评分帧 ') + button.dataset.frame);
    const open = $$('#plot details').map(node => node.open);
    $('#plot').replaceChildren();
    $('#precise').replaceChildren();
    metrics.forEach(([name, en, cn, text, desc], i) => {
      const values = N03.meshes.map(m => m.scores[name]);
      const metric = document.createElement('div');
      metric.className = 'metric';
      const title = document.createElement('details');
      title.innerHTML = '<summary><h4>' + t(en,cn) + '</h4></summary><p>' + t(text,desc) + '</p>';
      title.open = Boolean(open[i]);
      metric.append(title);
      const bars = document.createElement('div');
      bars.className = 'comparisons';
      const exact = document.createElement('dl'), term = document.createElement('dt');
      term.textContent = name;
      exact.append(term);
      values.forEach((v, j) => {
        const label = $$('.key span')[j].textContent;
        const line = document.createElement('dd');
        line.textContent = label + '　' + v;
        exact.append(line);
        const row = document.createElement('div');
        row.className = 'row';
        row.style.setProperty('--value', (v * 100) + '%');
        row.setAttribute('role', 'img');
        row.setAttribute('aria-label', label + ' ' + (100*v).toFixed(2) + '%');
        row.title = label + '　' + name + ' = ' + v;
        row.innerHTML = '<div><i></i></div><span>' + (100*v).toFixed(2) + '%</span>';
        bars.append(row);
      });
      metric.append(bars);
      $('#plot').append(metric);
      $('#precise').append(exact);
    });
    updateControls();
  }

  function updateControls() {
    const m = N03.meshes[state.model], count = m.faces.toLocaleString('en-US');
    for (const btn of $$('[data-model]')) setPressed(btn, +btn.dataset.model === state.model);
    setPressed(camera, state.sensor);
    setPressed(dots, state.dots);
    const movingShown = (state.model > 0 && visible(1)) || (state.model === 2 && visible(2));
    setPressed(trail, state.trail && movingShown && !state.sensor);
    trail.disabled = !movingShown || state.sensor;
    setPressed($('#overhead'), state.overhead && !state.sensor);
    $('#layers').hidden = !state.model;
    $('.viewer').classList.toggle('cars-only',state.model === 2 && !visible(0));
    $('[data-part="1"] span').textContent = state.model === 2 ? t('Near','近车') : t('Patch','运动层');
    for (const button of partButtons) {
      const part = +button.dataset.part;
      const label = button.querySelector('span').textContent;
      button.hidden = part > state.model;
      setPressed(button, visible(part));
      button.disabled = visible(part) && (state.hidden | 1 << part) === (1 << (state.model+1))-1;
      setHint(button, button.disabled ? label : (visible(part) ? t('Hide ', '隐藏') : t('Show ', '显示')) + label);
    }
    $('.viewer').classList.toggle('sensor', state.sensor);
    const note = $('.hint span');
    note.textContent = state.sensor ? t('Input view', '输入视角') : t('Drag to orbit','拖动旋转');
    $('.hint svg use').setAttribute('href', state.sensor ? '#camera' : '#orbit');
    setHint(camera, state.sensor ? t('Return to orbit view','返回旋转视角') : t('Look through the input camera','切换到输入相机视角'));
    const fixed = '<span class="sky">' + t('blue','蓝色') + '</span>';
    const moving = '<span class="warm">' + t('orange','橙色') + '</span>';
    const mint = '<span class="mint">' + t('mint','薄荷绿') + '</span>';
    $('#crossing').hidden = state.model !== 2;
    $('#crossing').textContent = state.sensor && state.model === 2 && state.frame === crossing && !wantsPlay && visible(2)
      ? (visible(1) ? t('Hide near car','隐藏近车') : t('Show near car','显示近车'))
      : t('See the crossing','查看交会');
    const guideText = state.model === 2
      ? state.sensor && state.frame === crossing && !wantsPlay && visible(2) && !state.dots && state.trail && !visible(0)
        ? (visible(1)
            ? t('The ' + mint + ' ring marks a point hidden behind the near car.', mint + '圆环标出了被近车遮挡的一个点。')
            : t('The far car was behind the near one. Its predicted surface is incomplete.', '远车原本被近车遮住了。它的预测表面并不完整。'))
        : t('The ' + moving + ' and ' + mint + ' cars move in opposite directions. Pick a vertex for its 3D motion.',
           moving + '近车与' + mint + '远车反向行驶。点选顶点查看三维位移。')
      : state.model
      ? t('The ' + moving + ' patch moves. The ' + fixed + ' mesh stays fixed. Pick a vertex for its 3D motion.',
          moving + '部分整体平移，' + fixed + '部分静止。点选顶点，查看三维位移。')
      : t('The ' + fixed + ' mesh stays fixed. Only the input camera moves. Pick a vertex to check.',
          fixed + '网格全部静止，只有输入相机在动。点选顶点，查看三维位移。');
    const total = state.dots ? m.vertices.toLocaleString('en-US') : count;
    const unit = state.dots ? t(' vertices. ', ' 个顶点。') : t(' triangles. ', ' 个三角面。');
    guide.innerHTML = state.model===2
      ? guideText : total + unit + guideText;
    if (state.model===2) guide.title = t('Full submission, ', '完整提交共 ') + total + unit;
    else guide.removeAttribute('title');
    inspect();
    const symbol = wantsPlay ? '#pause' : '#play';
    for (const button of [play, playback]) {
      button.querySelector('use').setAttribute('href', symbol);
      setHint(button, wantsPlay ? t('Pause video and mesh','暂停视频和网格') : t('Play video and mesh','播放视频和网格'));
    }
    setHint($('#rate'), t('Playback speed ','播放速度 ') + speed + '×');
    $('#rate').textContent = speed + '×';
    $('#closer').disabled = state.zoom >= 2.6;
    $('#farther').disabled = state.zoom <= .42;
  }

  function trajectory(part) {
    return mesh.models[state.model].paths[part];
  }
  function inspect() {
    const box = $('#inspection');
    $('#instructions').hidden = !!picked;
    box.hidden = !picked;
    if (!picked) return;
    const i = samples.findLastIndex(n => n <= state.frame);
    const j = i === 7 ? 6 : i + 1;
    const path = trajectory(picked.motion);
    const vector = Lab3D.sum(path[j], path[i], -1);
    const id = $('#vertex');
    id.className = ['sky','warm','mint'][picked.motion];
    const part = picked.motion === 2 ? t('Far','远车') : picked.motion === 1
      ? (state.model === 2 ? t('Near','近车') : t('Patch','运动层')) : t('Fixed','静止');
    id.textContent = part + t(' · Vertex ', ' · 顶点 ') + picked.id;
    const depth = projectA(picked.point,path)[2];
    $('#point-z').textContent = t('Depth in A ', 'A 机位深度 ') + depth.toFixed(5);
    $('#interval').textContent = t('Frames ', '帧 ') + samples[i] + ' → ' + samples[j];
    $('#components').textContent = 'Δ (' + vector.map(v => v.toFixed(5)).join(', ') + ')';
    $('#distance').textContent = t('Distance ', '位移长度 ') + Math.hypot(...vector).toFixed(5);
  }
  function frameUI() {
    if (picked) inspect();
    seek.value = state.frame;
    $('.track').style.setProperty('--tick', state.frame / lastFrame * 100 + '%');
    frameLabel.firstChild.nodeValue = String(state.frame).padStart(String(lastFrame).length, '0');
    for (const marker of markerGroup.children) {
      marker.classList.toggle('past', +marker.dataset.frame <= state.frame);
      if (+marker.dataset.frame === state.frame) marker.setAttribute('aria-current', 'step');
      else marker.removeAttribute('aria-current');
    }
    seek.setAttribute('aria-valuetext', t('Frame ' + state.frame, '第 ' + state.frame + ' 帧'));
  }

  // Each track follows a real submitted vertex near its part's centre.
  function representative(model, part) {
    let best = Infinity, id;
    const p = model.points, focus = [...Lab3D.center];
    if (part) {
      focus.fill(0);
      let count = 0;
      for (let i=0; i<p.length; i+=4) if (p[i+3] === part) {
        for (let axis=0; axis<3; axis++) focus[axis] += p[i+axis];
        count++;
      }
      for (let axis=0; axis<3; axis++) focus[axis] /= count;
    }
    for (let i=0; i<p.length; i+=4) {
      if (p[i+3] !== part) continue;
      const d = Math.hypot(p[i]-focus[0],p[i+1]-focus[1],p[i+2]-focus[2]);
      if (d < best) {best=d; id=i/4;}
    }
    return id;
  }
  function projectA(point,path) {
    const pos = Lab3D.sum(point, Lab3D.position(path, state.frame));
    return Lab3D.camera({...state, sensor:true}, 288, 192).project(pos);
  }
  function drawTrail() {
    for (const pin of pins) pin.hidden = true;
    const model = mesh.models[state.model], tracks = [];
    for (let part=1; part<model.paths.length; part++) {
      const index = 4 * defaults[state.model][part];
      const point = picked?.motion === part ? picked.point : model.points.subarray(index,index+3);
      const path = trajectory(part);
      const projection = projectA(point,path);
      depths[part].textContent = projection[2].toFixed(3);
      if (visible(part) && (picked?.motion === part || (!picked && state.trail))) {
        tracks.push({point,path,projection,part});
      }
    }
    if (picked && !picked.motion) {
      const path = trajectory(0);
      tracks.push({point:picked.point,path,projection:projectA(picked.point,path),part:0});
    }
    overlay.hidden = !tracks.length;
    if (!tracks.length) return;
    const w = overlay.clientWidth, h = overlay.clientHeight, ratio = Math.min(window.devicePixelRatio, 2);
    if (!w || !h) return;
    const ctx = overlay.getContext('2d');
    if (overlay.width !== Math.round(w * ratio) || overlay.height !== Math.round(h * ratio)) {
      overlay.width = Math.round(w * ratio); overlay.height = Math.round(h * ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.clearRect(0,0,w,h);
    const {project} = Lab3D.camera(state, w, h);
    const ring = ([x,y], r) => {
      ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill(); ctx.stroke();
    };
    for (const {point,path,projection,part} of tracks) {
      const pin = pins[part === 2 ? 1 : 0];
      pin.classList.toggle('still', !part);
      pin.hidden = projection[2] <= N03.near || projection[0] < 0 || projection[0] >= 288 || projection[1] < 0 || projection[1] >= 192;
      pin.style.left = projection[0] * 100 / 288 + '%';
      pin.style.top = projection[1] * 100 / 192 + '%';
      const here = project(Lab3D.sum(point,Lab3D.position(path,state.frame)));
      if (here[2] <= N03.near) continue;
      const accent = ['#91caf6','#ffcf83','#7af6c7'][part];
      if (part && state.trail && !state.sensor) {
        const points = path.map(d => project(Lab3D.sum(point,d)));
        ctx.beginPath();
        for (const [x,y] of points) ctx.lineTo(x,y);
        ctx.lineWidth = 3; ctx.strokeStyle = '#11121680'; ctx.stroke();
        ctx.lineWidth = 1; ctx.strokeStyle = accent; ctx.stroke();
        ctx.strokeStyle = accent; ctx.fillStyle = '#161819'; ctx.lineWidth = 1.4;
        for (const p of points) ring(p, w > 580 ? 3.5 : 2.4);
        // Both trajectories have eight samples, with opposite directions of travel.
        const [x,y] = points.at(-1), [u,v] = points[0];
        if (Math.hypot(x-u,y-v) > 35) {
          ctx.save();
          ctx.translate(x,y); ctx.rotate(Math.atan2(y-v,x-u));
          ctx.beginPath(); ctx.moveTo(5,-3); ctx.lineTo(10,0); ctx.lineTo(5,3); ctx.stroke();
          ctx.restore();
        }
      }
      ctx.fillStyle = '#17181b'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ring(here, w > 580 ? 7.5 : 5.5);
      ctx.fillStyle = accent; ctx.strokeStyle = 'transparent'; ring(here, w > 580 ? 3.5 : 2.5);
    }
  }

  function redraw(changeFrame = false) {
    if (changeFrame) {
      frameUI();
      if (frames) {
        const offset = state.frame * signal.width * signal.height / 8;
        const u32 = new Uint32Array(shot.data.buffer);
        for (let i=0; i < u32.length; ++i) {
          const bit = (frames[offset + (i >> 3)] >> (i & 7)) & 1;
          u32[i] = bit ? 0xffffffff : 0xff000000;
        }
        ctx.putImageData(shot, 0, 0);
      }
    }
    if (mesh) {
      if (!changeFrame || state.model || state.sensor) mesh.render(state);
      drawTrail();
    }
  }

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

  function tick(now) {
    if (!operating) return;
    if (epoch === null) frameOrigin = state.frame;
    const elapsed = displayElapsed(now) + 0.25;
    const i = (frameOrigin + Math.floor(elapsed * N03.fps * speed / 1000)) % count;
    if (state.frame !== i) { state.frame = i; redraw(true); }
    raf = requestAnimationFrame(tick);
  }
  function sync() {
    const animate = wantsPlay && !document.hidden && onScreen && mesh && frames;
    if (animate && !operating) {
      epoch = null;
      operating = true;
      raf = requestAnimationFrame(tick);
    }
    if (!animate) { operating = false; cancelAnimationFrame(raf); }
  }
  function playPause() {
    wantsPlay = !wantsPlay;
    updateControls(); sync();
  }
  function goto(i) {
    wantsPlay = false;
    state.frame = i;
    sync(); updateControls(); redraw(true);
  }
  function zoom(factor) {
    if (state.sensor) return;
    state.zoom = clamp(state.zoom * factor, .42, 2.6);
    updateControls(); redraw();
  }
  function orbit(x, y) {
    if (state.sensor) return;
    state.overhead = false;
    setPressed($('#overhead'), false);
    state.yaw -= x;
    state.pitch = clamp(state.pitch - y, -1.45, 1.45);
    redraw();
  }
  function reset() {
    Object.assign(state, home(state.model), {sensor:false,overhead:false});
    updateControls(); redraw();
  }

  for (const frame of samples) {
    const marker = document.createElement('button');
    marker.textContent = frame;
    marker.dataset.frame = frame;
    marker.style.left = frame / lastFrame * 100 + '%';
    marker.addEventListener('click', () => goto(frame));
    markerGroup.append(marker);
  }
  for (const button of $$('[data-model]')) button.addEventListener('click', () => {
    picked = null;
    const old = home(state.model);
    state.model = +button.dataset.model;
    if (state.yaw === old.yaw && state.pitch === old.pitch && state.zoom === old.zoom) Object.assign(state,home(state.model));
    state.hidden = state.model===2 ? 1 : 0;
    updateControls(); redraw();
  });
  $('#crossing').addEventListener('click', () => {
    if (state.sensor && state.frame === crossing && !wantsPlay && visible(2)) {
      $('[data-part="1"]').click();
      return;
    }
    Object.assign(state,{sensor:true,hidden:1,dots:false,trail:true});
    goto(crossing);
  });
  $('#overhead').addEventListener('click', () => {
    if (state.overhead && !state.sensor) return reset();
    Object.assign(state,{sensor:false,overhead:true,yaw:.55,pitch:Math.PI/2,zoom:state.model===2 ? .585 : .68});
    updateControls(); redraw();
  });
  for (const button of partButtons) button.addEventListener('click', () => {
    const part = +button.dataset.part;
    state.hidden ^= 1 << part;
    if (picked && !visible(picked.motion)) picked = null;
    updateControls(); redraw();
  });
  for (const [button, key] of [[camera,'sensor'], [dots,'dots'], [trail,'trail']]) {
    button.addEventListener('click', () => {
      state[key] = !state[key];
      updateControls(); redraw();
    });
  }
  for (const button of [play, playback]) button.addEventListener('click', playPause);
  seek.addEventListener('input', () => goto(+seek.value));
  jump.addEventListener('click', () => goto([...samples].reverse().find(i => i < state.frame) ?? lastFrame));
  skip.addEventListener('click', () => goto(samples.find(i => i > state.frame) ?? 0));
  $('#rate').addEventListener('click', () => {
    speed = speed === 1 ? .5 : speed === .5 ? .25 : 1;
    epoch = null;
    updateControls();
  });
  $('#language').addEventListener('click', () => {
    zh = !zh;
    const url = new URL(location.href);
    url.searchParams.set('build','3592cfe818ea');url.searchParams.set('lang', t('en','zh'));
    history.replaceState({},'',url);
    setCopy(); frameUI(); redraw();
  });
  $('#restore').addEventListener('click', reset);
  $('#closer').addEventListener('click', () => zoom(1.25));
  $('#farther').addEventListener('click', () => zoom(.8));
  function selectVertex(id) {
    if (id === null || !mesh) return;
    const p = mesh.models[state.model].points;
    picked = {id, motion:p[4*id+3], point:p.subarray(id*4,id*4+3)};
    wantsPlay = false;
    sync(); updateControls(); redraw();
  }
  function clearVertex() {
    picked = null;
    updateControls(); redraw();
  }
  $('#clear').addEventListener('click', clearVertex);
  let start;
  const pointers = new Map();
  const span = () => {
    const [p,q] = pointers.values();
    return Math.hypot(p.clientX-q.clientX,p.clientY-q.clientY);
  };
  surface.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    start = pointers.size ? null : e;
    pointers.set(e.pointerId,e);
    surface.setPointerCapture(e.pointerId);
  });
  surface.addEventListener('pointermove', e => {
    const old = pointers.get(e.pointerId);
    if (!old) return;
    if (start) {
      if (Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY) < 5) return;
      start = null;
    }
    const before = pointers.size === 2 ? span() : 0;
    pointers.set(e.pointerId,e);
    if (before > 1) zoom(span()/before);
    else if (pointers.size === 1) {
      orbit((e.clientX-old.clientX)*4/surface.clientWidth,(e.clientY-old.clientY)*3/surface.clientHeight);
    }
  });
  surface.addEventListener('pointerup', e => {
    if (start && mesh && pointers.size === 1) {
      const id = mesh.pick(e.clientX,e.clientY);
      if (id === null) clearVertex();
      else selectVertex(id);
    }
    start = null;
  });
  for (const type of ['pointercancel','pointerup','lostpointercapture']) {
    surface.addEventListener(type,e=>pointers.delete(e.pointerId));
  }
  surface.addEventListener('keydown', e => {
    const actions = {
      ArrowRight: () => orbit(.1,0), ArrowLeft: () => orbit(-.1,0),
      ArrowDown: () => orbit(0,.1), ArrowUp: () => orbit(0,-.1),
      '+': () => zoom(1.15), '=': () => zoom(1.15), '-': () => zoom(1/1.15),
      Home: reset, ' ':playPause, Escape:clearVertex,
      Enter: () => {
        if (!mesh) return;
        const available = [1,2,0].filter(part => part <= state.model && visible(part));
        const next = (available.indexOf(picked?.motion) + 1) % available.length;
        selectVertex(defaults[state.model][available[next]]);
      }
    };
    if (Object.hasOwn(actions,e.key)) { e.preventDefault(); actions[e.key](); }
  });
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', () => {
    if (reduced.matches && wantsPlay) playPause();
  });
  new IntersectionObserver(([entry]) => {onScreen=entry.isIntersecting;sync();})
    .observe($('.theatre'));
  new ResizeObserver(() => {
    const area = wrapper.getBoundingClientRect();
    const w = Math.min(area.width, area.height * 1.5);
    for (const item of [overlay, surface]) {
      item.style.width = state.sensor ? w+'px' : '';
      item.style.height = state.sensor ? w/1.5+'px' : '';
    }
    redraw();
  }).observe(wrapper);
  window.addEventListener('resize', () => redraw());

  async function binary(file) {
    const result = await fetch(file);
    if (!result.ok) throw Error(file + ' unavailable');
    return result.arrayBuffer();
  }
  setCopy(); frameUI();
  Promise.all([binary('scene.bin'),binary('signal.bin?v=8b6f8eee52d8')]).then(([data, bits]) => {
    if (bits.byteLength !== signal.width*signal.height*count/8) throw Error('Unexpected signal size');
    frames = new Uint8Array(bits);
    mesh = Lab3D.create(surface, data);
    defaults = mesh.models.map(m => m.paths.map((_,part) => representative(m,part)));
    $('#loading').hidden = true;
    redraw(true);
    if (!state.model) redraw();
    sync();
  }).catch(error => {
    wantsPlay = false; sync(); updateControls();
    console.error(error);
    $('#loading').hidden = false;
    $('#loading').textContent = t('Unable to load the 3D view. Reload or download the task files below.',
                                    '三维视图载入失败。请重新加载，或在下方下载任务文件。');
  });
})();
