/* 3D motion studies. Each file contains one set of Blender meshes, four pose tracks
   and a calibrated camera. Colour and surface-noise passes share the exact geometry. */
(function(global){
'use strict'
const surfaceVS=`#version 300 es
precision highp float;
precision highp int;
layout(location=0) in ivec3 localP;
layout(location=1) in int color;
layout(location=2) in int bone;
uniform highp sampler2D poses;
uniform mat4 camera;
out vec3 worldP;

flat out vec3 albedo;
void main(){
  vec4 p=vec4(vec3(localP)*(1./16384.),1.);
  worldP=vec3(dot(p,texelFetch(poses,ivec2(0,bone),0)),
              dot(p,texelFetch(poses,ivec2(1,bone),0)),
              dot(p,texelFetch(poses,ivec2(2,bone),0)));

  albedo=vec3(color&255,(color>>8)&255,(color>>16)&255)/255.;
  gl_Position=camera*vec4(worldP,1.);
}`
const surfaceFS=`#version 300 es
precision highp float;
precision highp int;
in vec3 worldP;
flat in vec3 albedo;
uniform vec3 eye;
uniform bool water;
out vec4 pix;
void main(){
 vec3 normal=normalize(cross(dFdx(worldP),dFdy(worldP)));
 vec3 light=normalize(vec3(-.53,-.46,.83));
 vec3 toEye=normalize(eye-worldP);
 float hemi=normal.z*.5+.5;
 float front=dot(normal,light);
 float key=smoothstep(-.36,.83,front);
 vec3 wrap=mix(vec3(.68,.71,.78),vec3(.85,.92,.98),hemi);
 vec3 col=albedo*(wrap+key*vec3(.265,.218,.148));
 vec3 halfV=normalize(toEye+light);
 float shine=pow(max(0.,dot(normal,halfV)),32.)*.085;
 float rim=pow(max(0.,1.-dot(toEye,normal)),3.)*.65;
 col+=shine+vec3(.102,.143,.17)*rim;
 if(water){
  float caustic=sin(6.*worldP.x+2.5*sin(5.*worldP.y))*cos(5.*worldP.z+sin(4.*worldP.x));
  col*=vec3(.95,1.,1.012)+.045*caustic;
  col=mix(col,vec3(.052,.412,.536),smoothstep(3.,19.,distance(eye,worldP))*.92);
 }
 pix=vec4(col,1.);
}`
const rng=`
uint spread(uint x){
 x^=x>>16u; x*=0x7feb352du; x^=x>>15u; x*=0x846ca68bu; return x^(x>>16u);
}
float normalAt(ivec2 q,uint seed){
 uint k=spread((uint(q.x)+4096u*uint(q.y))^spread(seed+3704081u));
 vec2 u=(vec2(k&65535u,k>>16u)+.5)/65536.;
 return sqrt(-2.*log(u.x))*cos(u.y*6.28318530718);
}`
const flowVS=`#version 300 es
precision highp float;
precision highp int;
layout(location=0) in ivec3 localP;
layout(location=2) in int bone;
uniform highp sampler2D poses;
uniform mat4 view0,view1,view2;
uniform int shift;
out vec4 posA,posB;
flat out int id;
vec4 world(vec4 a,int k){
  return vec4(dot(a,texelFetch(poses,ivec2(k,bone),0)),
              dot(a,texelFetch(poses,ivec2(k+1,bone),0)),
              dot(a,texelFetch(poses,ivec2(k+2,bone),0)),1.);
}
void main(){
  vec4 a=vec4(vec3(localP)*(1./16384.),1.);
  vec4 p=view0*world(a,0);
  vec4 x=view1*world(a,3);
  vec4 y=view2*world(a,6);
  gl_Position=shift==1?x:(shift==2?y:p);
  posA=shift==0?x:p;
  posB=y;
  id=bone;
}`
// Every target pixel must round-trip to the same pixel through its anchor. This makes
// the transport a partial injection, including at expansion and occlusion boundaries.
// Unmatched pixels are replenished before any common image-space filtering.
const flowFS=`#version 300 es
precision highp float;
precision highp int;
uniform int shift;
uniform ivec2 grid;
uniform sampler2D aback,bback;
uniform uvec3 seeds;
uniform vec2 mixAB;
in vec4 posA,posB;
flat in int id;
out vec4 pix;
${rng}
ivec2 screen(vec4 p){
 return p.w<=.018 ? ivec2(-1) : ivec2(floor((p.xy/p.w*.5+.5)*vec2(grid)));
}
bool inside(ivec2 q){return all(greaterThanEqual(q,ivec2(0)))&&all(lessThan(q,grid));}
ivec4 packPoint(ivec2 q){
 return ivec4(q.x&255,q.y&255,((q.x>>8)<<4)|(q.y>>8),1+(id%254));
}
float carry(sampler2D tx,vec4 src,ivec2 p,uint seed,uint fresh){
 ivec2 q=screen(src);
 if(inside(q)){
   ivec4 u=ivec4(round(texelFetch(tx,q,0)*255.));
   if(all(equal(u,packPoint(p))))return normalAt(q,seed);
 }
 return normalAt(p,fresh);
}
void main(){
 if(shift!=0){
   ivec2 q=screen(posA);
   pix=inside(q)?vec4(packPoint(q))/255.:vec4(0.);
   return;
 }
 ivec2 p=ivec2(gl_FragCoord.xy);
 float a=carry(aback,posA,p,seeds.x,seeds.z);
 float b=carry(bback,posB,p,seeds.y,seeds.z+1u);
 pix=vec4(vec3(.5+.142*(a*mixAB.x+b*mixAB.y)),1.);
}`
const quadVS=`#version 300 es
out vec2 uv;
void main(){
 vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
 uv=p;
 gl_Position=vec4(p*2.-1.,0.,1.);
}`
const quadFS=`#version 300 es
precision highp float;
uniform sampler2D tex;
uniform highp sampler2D depth;
uniform vec2 grid;
uniform bool grain;
in vec2 uv;
out vec4 color;
uniform uint fresh;
uniform float fine;
${rng}
float point(vec2 p){
 vec4 t=texture(tex,p);
 if(t.a>.999)return t.r-.5;
 return normalAt(ivec2(p*grid),fresh)*.142;
}
float z(vec2 q){return .018/(1.-texture(depth,q).r*(1.-.018/168.));}
void main(){
 const mat2 R=mat2(-.73737,.67549,-.67549,-.73737);
 vec3 rgb=texture(tex,uv).rgb;
 if(grain){
  // Separable screen-wide filter with taps [1,4,6,4,1] or [1,2,1].
  float w0=mix(.375,.5,fine),w1=(1.-w0)*.5;
  vec2 stepv=mix(1.2,1.,fine)/grid;
  vec2 x=vec2(stepv.x,0.),y=vec2(0.,stepv.y);
  float t=w0*w0*point(uv);
  t+=w0*w1*(point(uv-x)+point(uv+x)+point(uv-y)+point(uv+y));
  t+=w1*w1*(point(uv-x-y)+point(uv+x-y)+point(uv-x+y)+point(uv+x+y));
  color=vec4(vec3(.5+t*1.23/mix(.2734375,.375,fine)),1.);
  return;
 }
 float d=z(uv);
 if(d>140.){color=vec4(rgb,1.);return;}
 vec2 v=vec2(0.,1.);
 float occ=0.;
 // Opposing depth neighbours cancel planar slopes without a normal buffer.
 for(int i=0;i<8;i++){
   float r=(1.55+float(i)*1.79)*grid.y/540.;
   vec2 offset=v*r/grid;
   vec2 dz=(d-vec2(z(uv+offset),z(uv-offset)))/d;
   vec2 a=clamp((dz-.0015)*grid.y/(1.15*r),-1.,1.);
   vec2 roll=1.-smoothstep(vec2(.028),vec2(.275),dz);
   occ+=clamp(dot(a,roll),0.,1.);
   v=R*v;
 }
 float shade=1.-.32*(occ/8.);
 rgb*=vec3(shade,shade,shade*.92+.08);
 vec2 u=uv-.5;
 rgb*=1.035-dot(u,u)*.11;
 color=vec4(rgb,1.);
}`
const cache=new Map()
async function load(url){
 if(cache.has(url))return cache.get(url)
 const job=(async()=>{
  const res=await fetch(url)
  if(!res.ok)throw new Error('Motion data '+res.status)
  const bytes=await res.arrayBuffer(),test=new Uint8Array(bytes)
  const buf=test[0]===31&&test[1]===139?await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():bytes
  const [flag,n,V,F,N,S]=new Uint32Array(buf,0,6)
  const lim=4*(6+5*V+3*F+4*S+12*N*n+16*4*n)
  if(flag!==0x314d424e||lim!==buf.byteLength||!n||n>500||V>1e6||S>2000)throw new Error('Bad geometry packet')
  let ptr=24
  function take(len,Cls=Int32Array){const a=new Cls(buf,ptr,len);ptr+=len*4;return a}
  const delta=(a,k)=>{for(let i=k;i<a.length;i++)a[i]+=a[i-k];return a}
  const vertices=delta(take(5*V),5),triangles=delta(take(3*F),1),index=take(4*S),poses=take(12*N*n),cam=take(16*4*n,Float32Array)
  for(let k=0;k<N;k++)delta(poses.subarray(k*12*n,(k+1)*12*n),12)
  const pos=new Float32Array(poses.length)
  for(let j=0;j<pos.length;j++)pos[j]=poses[j]/65536
  return {n,V,F,N,S,vertices,triangles,index,pos,cam}
 })()
 cache.set(url,job)
 if(cache.size>3)cache.delete(cache.keys().next().value)
 try{return await job}catch(e){cache.delete(url);throw e}
}
function init(canvas){
 const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'})
 if(!gl)throw new Error('WebGL 2 unavailable')
 const G=gl
 function shader(t,s){
  const k=gl.createShader(t);gl.shaderSource(k,s);gl.compileShader(k)
  if(!gl.getShaderParameter(k,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(k))
  return k
 }
 function prog(v,f){
  const p=gl.createProgram(),vs=shader(G.VERTEX_SHADER,v),fs=shader(G.FRAGMENT_SHADER,f)
  gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p))
  gl.deleteShader(vs);gl.deleteShader(fs)
  const u={}
  for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
    const name=gl.getActiveUniform(p,i).name
    u[name]=gl.getUniformLocation(p,name)
  }
  return {p,u}
 }
 const main=prog(surfaceVS,surfaceFS),post=prog(quadVS,quadFS),flow=prog(flowVS,flowFS)
 function tx(slot,type=G.TEXTURE_2D,filter=G.NEAREST){
  const t=gl.createTexture();gl.activeTexture(G.TEXTURE0+slot);gl.bindTexture(type,t)
  gl.texParameteri(type,G.TEXTURE_MIN_FILTER,filter);gl.texParameteri(type,G.TEXTURE_MAG_FILTER,filter)
  for(let param of [G.TEXTURE_WRAP_S,G.TEXTURE_WRAP_T])gl.texParameteri(type,param,type===G.TEXTURE_2D?G.CLAMP_TO_EDGE:G.REPEAT)
  return t
 }
 const color=tx(0,G.TEXTURE_2D,G.LINEAR),dep=tx(1),bones=tx(2),anchors=[tx(3),tx(4)]
 const ab=anchors.map(()=>gl.createFramebuffer()),adz=gl.createRenderbuffer()
 gl.disable(G.DITHER)
 const fb=gl.createFramebuffer()
 let w=0,h=0
 function resize(){
  if(w===canvas.width&&h===canvas.height)return
  w=canvas.width;h=canvas.height
  gl.bindFramebuffer(G.FRAMEBUFFER,fb)
  gl.activeTexture(G.TEXTURE0);gl.bindTexture(G.TEXTURE_2D,color)
  gl.texImage2D(G.TEXTURE_2D,0,G.RGBA8,w,h,0,G.RGBA,G.UNSIGNED_BYTE,null)
  gl.framebufferTexture2D(G.FRAMEBUFFER,G.COLOR_ATTACHMENT0,G.TEXTURE_2D,color,0)
  gl.activeTexture(G.TEXTURE1);gl.bindTexture(G.TEXTURE_2D,dep)
  gl.texImage2D(G.TEXTURE_2D,0,G.DEPTH_COMPONENT24,w,h,0,G.DEPTH_COMPONENT,G.UNSIGNED_INT,null)
  gl.framebufferTexture2D(G.FRAMEBUFFER,G.DEPTH_ATTACHMENT,G.TEXTURE_2D,dep,0)
  if(gl.checkFramebufferStatus(G.FRAMEBUFFER)!==G.FRAMEBUFFER_COMPLETE)throw new Error('Incomplete render target')
  gl.bindRenderbuffer(G.RENDERBUFFER,adz)
  gl.renderbufferStorage(G.RENDERBUFFER,G.DEPTH_COMPONENT24,w,h)
  for(let k=0;k<2;k++){
   gl.bindFramebuffer(G.FRAMEBUFFER,ab[k]);gl.activeTexture(G.TEXTURE3+k)
   gl.texImage2D(G.TEXTURE_2D,0,G.RGBA8,w,h,0,G.RGBA,G.UNSIGNED_BYTE,null)
   gl.framebufferTexture2D(G.FRAMEBUFFER,G.COLOR_ATTACHMENT0,G.TEXTURE_2D,anchors[k],0)
   gl.framebufferRenderbuffer(G.FRAMEBUFFER,G.DEPTH_ATTACHMENT,G.RENDERBUFFER,adz)
   if(gl.checkFramebufferStatus(G.FRAMEBUFFER)!==G.FRAMEBUFFER_COMPLETE)throw new Error('Motion target unsupported')
  }
  gl.viewport(0,0,w,h)
 }
 const VAO=gl.createVertexArray(),vbuf=gl.createBuffer(),ibuf=gl.createBuffer()
 gl.bindVertexArray(VAO)
 gl.bindBuffer(G.ARRAY_BUFFER,vbuf)
 gl.vertexAttribIPointer(0,3,G.INT,20,0)
 gl.vertexAttribIPointer(1,1,G.INT,20,12)
 gl.vertexAttribIPointer(2,1,G.INT,20,16)
 for(let i=0;i<3;i++)gl.enableVertexAttribArray(i)
 gl.bindBuffer(G.ELEMENT_ARRAY_BUFFER,ibuf)
 gl.bindVertexArray(null)
 let data,frame,water=false
 function bind(d,sea=false){
  data=d;water=sea
  gl.bindVertexArray(VAO)
  gl.bindBuffer(G.ARRAY_BUFFER,vbuf)
  gl.bufferData(G.ARRAY_BUFFER,d.vertices,G.STATIC_DRAW)
  gl.bufferData(G.ELEMENT_ARRAY_BUFFER,d.triangles,G.STATIC_DRAW)
  gl.activeTexture(G.TEXTURE2)
  gl.texImage2D(G.TEXTURE_2D,0,G.RGBA32F,9,d.S,0,G.RGBA,G.FLOAT,null)
  frame=new Float32Array(d.S*36)
  gl.bindVertexArray(null)
 }
 const matrices=Array.from({length:3},()=>new Float32Array(16)),eye=new Float32Array(3)
 function show(v,j,style='color',seed=1){
  resize()
  const {S,n,F,pos,index,cam}=data
  j=Math.max(0,Math.min(n-1,Math.round(j)))
  const grain=style!=='color',period=31
  const left=Math.floor(j/period)*period,right=Math.min(n-1,left+period)
  const times=[j,left,right]
  for(let l=0;l<(grain?3:1);l++){
   for(let k=0;k<S;++k){
    const src=(index[v*S+k]*n+times[l])*12
    for(let c=0;c<12;c++)frame[36*k+12*l+c]=pos[src+c]
   }
   const q=(v*n+times[l])*16
   for(let i=0;i<4;i++)for(let k=0;k<4;k++)matrices[l][i*4+k]=cam[q+4*k+i]
  }
  gl.activeTexture(G.TEXTURE2);gl.texSubImage2D(G.TEXTURE_2D,0,0,0,9,S,G.RGBA,G.FLOAT,frame)
  gl.bindVertexArray(VAO);gl.enable(G.DEPTH_TEST)
  if(grain){
   const u=flow.u
   gl.useProgram(flow.p)
   gl.uniform1i(u.poses,2)
   gl.uniform2i(u.grid,w,h)
   for(let k=0;k<3;k++)gl.uniformMatrix4fv(u['view'+k],false,matrices[k])
   gl.uniform3ui(u.seeds,seed+left,seed+right,seed+100000+2*j)
   const f=(j-left)/Math.max(right-left,1)*Math.PI*.5
   gl.uniform2f(u.mixAB,Math.cos(f),Math.sin(f))
   gl.clearColor(0,0,0,0)
   gl.uniform1i(u.aback,0);gl.uniform1i(u.bback,0)
   for(let k=0;k<2;k++){
    gl.bindFramebuffer(G.FRAMEBUFFER,ab[k])
    gl.clear(G.COLOR_BUFFER_BIT|G.DEPTH_BUFFER_BIT)
    gl.uniform1i(u.shift,k+1)
    gl.drawElements(G.TRIANGLES,F*3,G.UNSIGNED_INT,0)
   }
   gl.bindFramebuffer(G.FRAMEBUFFER,fb)
   gl.uniform1i(u.aback,3);gl.uniform1i(u.bback,4)
   gl.clear(G.COLOR_BUFFER_BIT|G.DEPTH_BUFFER_BIT)
   gl.uniform1i(u.shift,0)
  }else{
   const a=(v*n+j)*16
   eye.fill(0)
   for(let i of [0,4,12]){
    const c=a+i,sc=-cam[c+3]/(cam[c]**2+cam[c+1]**2+cam[c+2]**2)
    for(let k=0;k<3;k++)eye[k]+=cam[c+k]*sc
   }
   gl.bindFramebuffer(G.FRAMEBUFFER,fb)
   gl.useProgram(main.p);gl.uniform1i(main.u.poses,2);gl.uniform1i(main.u.water,water)
   gl.uniformMatrix4fv(main.u.camera,false,matrices[0]);gl.uniform3fv(main.u.eye,eye)
   gl.clearColor(...(water?[.07,.50,.65,1]:[.63,.84,.95,1]))
   gl.clear(G.COLOR_BUFFER_BIT|G.DEPTH_BUFFER_BIT)
  }
  gl.drawElements(G.TRIANGLES,F*3,G.UNSIGNED_INT,0)
  gl.bindVertexArray(null)
  gl.bindFramebuffer(G.FRAMEBUFFER,null);gl.disable(G.DEPTH_TEST)
  gl.useProgram(post.p)
  gl.uniform1ui(post.u.fresh,seed+840000+j)
  gl.uniform1f(post.u.fine,style==='fine'?1:0)
  gl.uniform1i(post.u.tex,0);gl.uniform1i(post.u.depth,1)
  gl.uniform2f(post.u.grid,w,h);gl.uniform1i(post.u.grain,grain)
  gl.drawArrays(G.TRIANGLES,0,3)
 }
 return {bind,show,canvas,error:()=>gl.getError(),lost:()=>gl.isContextLost(),clear(){data=null}}
}
global.NBMotion3D={load,init}
})(globalThis)
