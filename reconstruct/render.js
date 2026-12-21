// Camera A defines a right/down/forward frame. All geometry stays in that frame.
const Lab3D = (() => {
  'use strict';
  const W = 288, H = 192, N = W * H, samples = N03.frames;
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const sum = (a, b, t = 1) => [a[0] + t * b[0], a[1] + t * b[1], a[2] + t * b[2]];
  const mix = (a, b, t) => sum(a, sum(b, a, -1), t);
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const transform = (c, v) => [dot(c[0],v)+c[0][3], dot(c[1],v)+c[1][3], dot(c[2],v)+c[2][3]];
  const shadeAxis = N03.shadeAxis;
  const center = [0.0314, 0.0045, 0.1661];

  function unpack(bytes) {
    let offset = 0;
    const base = new Float32Array(N * 3), indices = new Uint32Array(N);
    const models = N03.meshes.map(m => {
      const points = new Float32Array(m.vertices * 4);
      const triangles = new Uint32Array(m.faces * 3);
      let n = 0, k = 0;
      for (let grid = 0; grid < m.grids; grid++) {
        const flags = new Uint8Array(bytes, offset, N);
        offset += N;
        const stream = new Float32Array(bytes, offset);
        let count = 0;
        for (let i = 0; i < N; i++) {
          if (!(flags[i] & 16)) continue;
          if (flags[i] & 32) {
            for (let j = 0; j < 3; j++) base[i * 3 + j] = stream[count++];
          }
          indices[i] = n;
          for (let j = 0; j < 3; j++) points[n * 4 + j] = base[i * 3 + j];
          points[n * 4 + 3] = flags[i] >> 6;
          n++;
        }
        offset += count * 4;
        for (let i = 0; i < N; i++) {
          for (let j = 0; j < 4; j++) {
            if (!(flags[i] & (1 << j))) continue;
            for (const d of N03.patterns[j]) triangles[k++] = indices[i+d];
          }
        }
      }
      if (n !== m.vertices || k !== triangles.length) throw Error('Invalid mesh dimensions');
      const paths = m.poses[0].map((_, i) => m.poses.map(p => p[i].map(row => row[3])));
      return { points, triangles, paths };
    });
    if (offset !== bytes.byteLength) throw Error('Invalid mesh data');
    return models;
  }

  // Between the eight submitted poses, playback interpolates translations only.
  function position(path, frame) {
    const k = Math.max(1, samples.findIndex(f => f >= frame));
    return mix(path[k - 1], path[k], (frame - samples[k - 1]) / (samples[k] - samples[k - 1]));
  }

  function camera(state, width, height) {
    const { yaw, pitch, zoom, frame, sensor } = state;
    let rows, f;
    if (sensor) {
      rows = N03.camera[frame].slice(0, 3);
      f = N03.focal[frame] * Math.min(width / W, height / H);
    } else {
      const a = Math.sin(yaw), b = Math.cos(yaw), c = Math.sin(pitch), d = Math.cos(pitch);
      rows = [[b, 0, -a], [-a * c, d, -b * c], [a * d, c, b * d]];
      const focus = state.model === 2
        ? (state.overhead ? [.055,-.003,.238] : [.041,-.003,.214]) : center;
      rows.forEach((r, i) => r.push((i === 2 ? (state.model === 2 ? .241 : .196) : 0) - dot(r, focus)));
      f = zoom * Math.min(width, 1.75 * height);
    }
    const project = p => {
      const [x, y, z] = transform(rows, p);
      return [width / 2 + x * f / z, height / 2 + y * f / z, z];
    };
    return { rows, f, project };
  }

  const rgb = (r,g,b) => 0xff000000 | (Math.min(255,b)<<16) | (Math.min(255,g)<<8) | Math.min(255,r);
  function color(depth, motion, intensity, point) {
    if (motion === 2) {
      const d = clamp((depth-.214)/.027,0,1), t = d*d*(3-2*d);
      return rgb((147-122*t)*intensity,(255-87*t)*intensity,(209-44*t)*intensity);
    }
    if (motion) {
      const d = clamp((depth-.112)/.011,0,1), t = d*d*(3-2*d);
      return rgb((255-12*t)*intensity,(214-173*t)*intensity,(105-94*t)*intensity);
    }
    const fog = clamp(Math.log2(depth*8)*.2,0,1);
    const scale = point ? .76 - fog*.47 : (.35-.21*fog)*intensity;
    return rgb((94+10*fog)*scale, (202-77*fog)*scale, (255-79*fog)*scale);
  }

  // Lighting stays in world space. The example poses are translations, so the
  // normals and edges do not change when the part moves.
  function prepare({points:p, triangles:t, paths}) {
    const layers = paths.map(path => ({vertices:[],faces:[],edges:new Map(),sparse:[],path}));
    const colors = new Uint32Array(t.length / 3), dots = new Uint32Array(p.length / 4);
    const ref = new Float32Array(dots.length);
    for (let j=0; j<dots.length; j++) {
      const i = j*4, part = p[i+3];
      layers[part].vertices.push(j);
      ref[j] = shadeAxis[0]*p[i] + shadeAxis[1]*p[i+1] + shadeAxis[2]*p[i+2] + shadeAxis[3];
      dots[j] = color(ref[j],part,1.17,true);
      // Only the translucent copies use a subset of vertices.
      if (part && Math.abs(Math.sin(j*12.9898)*43758.5453)%1 < .23) layers[part].sparse.push(j);
    }
    for (let f=0; f<colors.length; f++) {
      const a = t[f*3], b = t[f*3+1], c = t[f*3+2], part = p[a*4+3];
      layers[part].faces.push(f);
      const u = a*4, v = b*4, e = c*4;
      const ax = p[v]-p[u], ay = p[v+1]-p[u+1], az = p[v+2]-p[u+2];
      const dx = p[e]-p[u], dy = p[e+1]-p[u+1], dz = p[e+2]-p[u+2];
      const nx = ay*dz-az*dy, ny = az*dx-ax*dz, nz = ax*dy-ay*dx;
      const norm = Math.sqrt(nx*nx+ny*ny+nz*nz+1e-30);
      const rim = Math.abs(.31*nx+.85*ny-.42*nz)/norm;
      const light = Math.abs(-.60*nx+.20*ny-.77*nz)/norm;
      const intensity = .39 + .73*light + .24*rim + .26*Math.pow(rim,7);
      colors[f] = color((ref[a]+ref[b]+ref[c])/3, part, intensity, false);
      if (part) for (let i=0; i<3; i++) {
        const edges = layers[part].edges;
        const j = t[f*3+i], k = t[f*3+(i+1)%3], key = Math.min(j,k)*dots.length+Math.max(j,k);
        if (edges.has(key)) edges.delete(key);
        else edges.set(key,[j,k]);
      }
    }
    for (const layer of layers) {
      layer.faces = new Uint32Array(layer.faces);
      layer.vertices = new Uint32Array(layer.vertices);
      layer.edges = new Uint32Array([...layer.edges.values()].flat());
      layer.sparse = new Uint32Array(layer.sparse);
    }
    return {layers, colors, dots, p, t};
  }

  function create(canvas, data) {
    const models = unpack(data), prepared = models.map(prepare);
    const ctx = canvas.getContext('2d');
    const capacity = Math.max(...N03.meshes.map(m => m.vertices));
    const xx = new Float32Array(capacity), yy = new Float32Array(capacity), zz = new Float32Array(capacity);
    let hidden = 0;
    let image, depth, pixels, backdrop, fixedDepth, cached, cam, current;
    let w = 0, h = 0;

    function project(list, delta) {
      const {p} = current;
      const [a,b,c] = cam.rows, focal = cam.f;
      const tx = a[3]+dot(a,delta), ty = b[3]+dot(b,delta), tz = c[3]+dot(c,delta);
      for (let k=0; k<list.length; k++) {
        const j = list[k], i = j*4, x=p[i], y=p[i+1], z=p[i+2];
        const d = c[0]*x + c[1]*y + c[2]*z + tz;
        zz[j] = d > N03.near ? 1/d : 0;
        xx[j] = w/2 + (a[0]*x + a[1]*y + a[2]*z + tx) * focal * zz[j] - .5;
        yy[j] = h/2 + (b[0]*x + b[1]*y + b[2]*z + ty) * focal * zz[j] - .5;
      }
    }

    function cloud(list, dotsOnly) {
      const {dots} = current;
      const size = w > 1020 || dotsOnly ? 2 : 1;
      for (let i=0; i<list.length; i++) {
        const j=list[i], x=Math.round(xx[j]), y=Math.round(yy[j]);
        if (zz[j] === 0 || x<0 || y<0 || x>w-size || y>h-size) continue;
        const at = y*w+x;
        if (zz[j] < depth[at]*.997) continue;
        depth[at] = zz[j];
        pixels[at] = dots[j];
        if (size === 2) pixels[at+1] = pixels[at+w] = pixels[at+w+1] = dots[j];
      }
    }

    // Reciprocal camera depth is affine in screen coordinates.
    function raster(faces, moving) {
      const {t,colors} = current;
      for (let i=0; i<faces.length; i++) {
        const id=faces[i], j=t[id*3], k=t[id*3+1], l=t[id*3+2];
        if (!(zz[j] && zz[k] && zz[l])) continue;
        const x0 = xx[j], y0 = yy[j];
        const x1 = Math.max(0, Math.ceil(Math.min(x0,xx[k],xx[l])));
        const x2 = Math.min(w-1, Math.floor(Math.max(x0,xx[k],xx[l])));
        const y1 = Math.max(0, Math.ceil(Math.min(y0,yy[k],yy[l])));
        const y2 = Math.min(h-1, Math.floor(Math.max(y0,yy[k],yy[l])));
        if (x1>x2 || y1>y2) continue;
        const bx=xx[k]-x0, by=yy[k]-y0, cx=xx[l]-x0, cy=yy[l]-y0;
        const area = bx*cy - by*cx;
        if (Math.abs(area) < 1e-7) continue;
        const col = colors[id];
        const edge = 0xff000000 | ((col & 0xfefefe) >>> 1) + ((col & 0xfcfcfc) >>> 2);
        const edgeWidth = moving ? Math.min(.15,.26/Math.sqrt(Math.abs(area))) : 0;
        const ds=cy/area, db=-by/area, zj=zz[j], zk=zz[k]-zj, zl=zz[l]-zj;
        for (let y=y1; y<=y2; y++) {
          let s=((x1-x0)*cy-(y-y0)*cx)/area, b=((y-y0)*bx-(x1-x0)*by)/area;
          for (let x=x1, idx=y*w+x1; x<=x2; x++,idx++,s+=ds,b+=db) {
            if (s<0 || b<0 || s+b>1) continue;
            const inv=zj+zk*s+zl*b;
            if (inv>depth[idx]) {
              depth[idx]=inv;
              pixels[idx]=Math.min(s,b,1-s-b)<edgeWidth ? edge : col;
            }
          }
        }
      }
    }

    function echo(x,y,inv,weight,mint) {
      if (x<0 || x>=w || y<0 || y>=h || inv<=0) return;
      const j = x+y*w;
      if (inv<depth[j]) return;
      const v = pixels[j] || 0xff160f0c, keep = 1-weight;
      pixels[j] = rgb((v&255)*keep + (mint?70:255)*weight, (v>>8&255)*keep + (mint?229:148)*weight, (v>>16&255)*keep + (mint?189:51)*weight);
    }
    function ghosts({edges,sparse,path,vertices}, mint) {
      for (const delta of path) {
        project(vertices, delta);
        for (let i=0; i<sparse.length; i++) {
          const j = sparse[i], x=Math.round(xx[j]), y=Math.round(yy[j]);
          echo(x,y,zz[j],.16,mint);
          if (w>700) { echo(x+1,y,zz[j],.09,mint); echo(x,y+1,zz[j],.09,mint); }
        }
        for (let i=0; i<edges.length; i+=2) {
          const j = edges[i], k = edges[i+1];
          const x = xx[j], y = yy[j], dx = xx[k]-x, dy=yy[k]-y;
          const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))));
          for (let s=0; s<n; s++) {
            const t=s/n;
            echo(Math.round(x+t*dx), Math.round(y+t*dy), zz[j]+t*(zz[k]-zz[j]), .25,mint);
          }
        }
      }
    }

    function render(state) {
      const {width,height} = canvas.getBoundingClientRect();
      if (!width || !height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2, 1200/width, 960/height);
      const wide = Math.max(1,Math.round(width*ratio)), tall = Math.max(1,Math.round(height*ratio));
      if (w!==wide || h!==tall) {
        canvas.width = w = wide;
        canvas.height = h = tall;
        image = ctx.createImageData(w,h);
        pixels = new Uint32Array(image.data.buffer);
        depth = new Float32Array(w*h);
        backdrop = new Uint32Array(w*h);
        fixedDepth = new Float32Array(w*h);
        cached = null;
      }
      cam = camera(state,w,h);
      current = prepared[state.model];
      const [fixed] = current.layers;
      hidden = state.hidden;
      const moving = current.layers.slice(1).filter((_,i) => !(hidden & (2 << i)));
      // Cache the stationary surfaces and eight translucent copies only while
      // the orbit camera is fixed. Camera A uses its true per-frame matrix.
      const key = [state.yaw,state.pitch,state.zoom,state.model,state.trail,state.dots,hidden].join('/');
      if (!state.sensor && cached===key) {
        pixels.set(backdrop);
        depth.set(fixedDepth);
      } else {
        pixels.fill(0);
        depth.fill(0);
        if (!(hidden & 1)) {
          project(fixed.vertices,[0,0,0]);
          if (!state.dots) raster(fixed.faces,false);
          cloud(fixed.vertices,state.dots);
        }
        if (state.trail && !state.sensor) {
          for (const layer of moving) ghosts(layer, layer === current.layers[2]);
        }
        cached = null;
        if (!state.sensor) {
          backdrop.set(pixels);
          fixedDepth.set(depth);
          cached = key;
        }
      }
      for (const layer of moving) {
        project(layer.vertices,position(layer.path,state.frame));
        if (state.dots) cloud(layer.vertices,true);
        else raster(layer.faces,true);
      }
      ctx.putImageData(image,0,0);
    }

    // Select an actual projected vertex in a small screen-space radius.
    // Skip points hidden by nearer triangles and all ghost illustrations.
    function pick(clientX, clientY) {
      if (!current) return null;
      const rect = canvas.getBoundingClientRect();
      const x = (clientX-rect.left)*w/rect.width-.5, y = (clientY-rect.top)*h/rect.height-.5;
      let best = (11*w/rect.width)**2, selected = null;
      for (let i=0; i<current.p.length/4; i++) {
        if (hidden & (1 << current.p[i*4+3])) continue;
        const cost = (xx[i]-x)**2 + (yy[i]-y)**2;
        if (cost>=best || zz[i]===0) continue;
        const u = Math.round(xx[i]), v = Math.round(yy[i]);
        if (u<0 || v<0 || u>=w || v>=h || zz[i]<depth[u+v*w]*.98) continue;
        best = cost;
        selected = i;
      }
      return selected;
    }

    return { models, render, pick };
  }
  return { create, camera, center, sum, position, clamp };
})();
