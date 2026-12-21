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
  // Camera x, y and w are unchanged. Reallocate 24-bit depth precision
  // to the measured range of these scenes; keep both passes identical.
  gl_Position.z=((168.0+0.24)*gl_Position.w-2.0*0.24*168.0)/(168.0-0.24);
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
 vec3 normal=cross(dFdx(worldP),dFdy(worldP));
 normal*=inversesqrt(max(dot(normal,normal),1.e-27));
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
uniform vec2 anchorScale;
uniform int shift;
out vec4 posA,posB;
flat out int id;
flat out vec4 phase;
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
  // Camera x, y and w are unchanged. Reallocate 24-bit depth precision
  // to the measured range of these scenes; keep both passes identical.
  gl_Position.z=((168.0+0.24)*gl_Position.w-2.0*0.24*168.0)/(168.0-0.24);
  // Guard band: retain off-camera correspondences during a pan.
  if(shift!=0)gl_Position.xy*=anchorScale;
  posA=shift==0?x:p;
  posB=y;
  id=bone;
  phase=texelFetch(poses,ivec2(9,bone),0);
}`
// Every target pixel must round-trip to the same pixel through its anchor. This makes
// the transport a partial injection, including at expansion and occlusion boundaries.
// Unmatched pixels are replenished before any common image-space filtering.
const flowFS=`#version 300 es
precision highp float;
precision highp int;
uniform int shift;
uniform ivec2 grid,pad;
uniform highp sampler2D aback,bback;
uniform highp sampler2D recent;
uniform bool recover;
uniform uvec3 seeds;
uniform uint stationarySeed;
uniform bool locked;
uniform vec2 mixAB;
in vec4 posA,posB;
flat in int id;
flat in vec4 phase;
out vec4 pix;
${rng}
ivec2 screen(vec4 p){
 return p.w<=0.24 ? ivec2(-1) : ivec2(floor((p.xy/p.w*.5+.5)*vec2(grid)));
}
bool inside(ivec2 q){return all(greaterThanEqual(q,ivec2(0)))&&all(lessThan(q,grid));}
ivec4 packPoint(ivec2 q){
 return ivec4(q.x&255,q.y&255,((q.x>>8)<<4)|(q.y>>8),1+id);
}
vec2 carry(highp sampler2D tx,vec4 src,ivec2 p,uint seed){
 if(src.w<=0.24||src.w>168.)return vec2(0.);
 ivec2 q=screen(src)+pad;
 if(all(greaterThanEqual(q,ivec2(0)))&&all(lessThan(q,grid+2*pad))){
   ivec4 u=ivec4(round(texelFetch(tx,q,0)*255.));
   if(all(equal(u,packPoint(p))))return vec2(normalAt(q,seed),1.);
 }
 return vec2(0.);
}
void main(){
 if(shift!=0){
   ivec2 q=screen(posA);
   pix=inside(q)?vec4(packPoint(q))/255.:vec4(0.);
   return;
 }
 ivec2 p=ivec2(gl_FragCoord.xy);
 // With a locked camera, each visible point of bone zero has exactly
 // the same image coordinate in every pose. Assign its independent
 // noise once, using a disjoint seed. No per-frame resampling or blending.
 if(locked && id==0){
   pix=vec4(vec3(.5+.142*normalAt(p,stationarySeed)),1.);
   return;
 }
 // A surface seen by just one anchor can still carry its full sample.
 // Each surviving anchor is injective; their random fields are independent.
 // Faces turning through a full flip may face away at BOTH distant anchors.
 // Recover from the nearby pair at the exact same pixel, never a previous frame.
 uvec2 pair=locked?uvec2(phase.xy):seeds.xy;
 vec2 weights=locked?phase.zw:mixAB;
 // A repeated pose at a locked viewpoint has a single independent
 // sample in its own stream. The overscan shift matches carry().
 if(pair.x==pair.y){
   pix=vec4(vec3(.5+.142*normalAt(p+pad,pair.x)),1.);
   return;
 }
 vec2 a=carry(aback,posA,p,pair.x);
 vec2 b=carry(bback,posB,p,pair.y);
 float n;
 if(a.y+b.y==0.){
   if(recover){pix=texelFetch(recent,p,0);return;}
   n=normalAt(p,seeds.z);
 }else n=a.y*b.y>0.?dot(weights,vec2(a.x,b.x)):a.x+b.x;
 pix=vec4(vec3(.5+.142*n),1.);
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
precision highp int;
uniform highp sampler2D tex;
uniform highp sampler2D depth;
uniform vec2 grid;
uniform bool grain;
in vec2 uv;
out vec4 color;
uniform uint fresh;
uniform float fine;
uniform float ss;
${rng}
float filled(ivec2 q){
 // Missing geometry must enter the same bilinear and Gaussian resolve, not a
 // separate point sample. Use distinct padding outside the visible viewport.
 if(all(greaterThanEqual(q,ivec2(0)))&&all(lessThan(q,ivec2(grid)))){
   vec4 t=texelFetch(tex,q,0);
   if(t.a>.5)return t.r-.5;
 }
 float z=normalAt(q+ivec2(16),fresh)*.142;
 return round(clamp(z+.5,0.,1.)*255.)/255.-.5;
}
float point(vec2 p){
 vec4 t=texture(tex,p);
 vec2 at=p*grid-.5;
 if(t.a>.999 && all(greaterThanEqual(at,vec2(0.))) && all(lessThan(at,grid-1.)))return t.r-.5;
 ivec2 q=ivec2(floor(at));
 vec2 f=fract(at);
 return mix(mix(filled(q),filled(q+ivec2(1,0)),f.x),
            mix(filled(q+ivec2(0,1)),filled(q+ivec2(1)),f.x),f.y);
}
float z(vec2 q){return 0.24/(1.-texture(depth,q).r*(1.-0.24/168.));}
void main(){
 const mat2 R=mat2(-.73737,.67549,-.67549,-.73737);
 vec3 rgb=texture(tex,uv).rgb;
 if(grain){
  // Twenty subpixels per axis at quarter-pixel raster spacing.
  // Each adjacent pair is resolved by a single bilinear lookup.
  if(ss>3.){
   // Symmetric stencil fitted to the half-pixel filter's exact
   // covariance at all output lags from zero to four.
   float span4[5],wt4[5];
   span4[0]=mix(0.984460230,0.971930373,fine);
   wt4[0]=mix(0.707453386,0.812254888,fine);
   span4[1]=mix(2.956388598,2.916379065,fine);
   wt4[1]=mix(0.566217120,0.524596421,fine);
   span4[2]=mix(4.933211057,4.862515992,fine);
   wt4[2]=mix(0.363359654,0.218255299,fine);
   span4[3]=mix(6.905826410,6.814442747,fine);
   wt4[3]=mix(0.184540891,0.058473630,fine);
   span4[4]=mix(8.867977123,8.753872455,fine);
   wt4[4]=mix(0.076960435,0.010497948,fine);
   float sum=0.;
   for(int k=0;k<5;k++){
    for(int j=0;j<5;j++){
     vec2 d=vec2(span4[k],span4[j])/grid;
     sum+=wt4[k]*wt4[j]*(point(uv+d)+point(uv-d)+point(uv+vec2(d.x,-d.y))+point(uv+vec2(-d.x,d.y)));
    }
   }
   color=vec4(vec3(.5+1.23*sum),1.);
   return;
  }
  // Ten samples per axis packed in five bilinear taps. The center tap
  // covers both subpixels. Normalize variance across the entire image.
  vec2 span=mix(vec2(1.88852543,3.78760808),vec2(1.78887373,3.64164174),fine);
  vec3 wt=mix(vec3(1.00798448,.65700092,.18147969),vec3(1.16331459,.52131609,.04542371),fine);
  float t=wt.x*wt.x*point(uv);
  for(int k=0;k<2;k++){
    vec2 ex=vec2(span[k],0.)/grid,ey=vec2(0.,span[k])/grid;
    t+=wt[0]*wt[k+1]*(point(uv-ex)+point(uv+ex)+point(uv-ey)+point(uv+ey));
    for(int j=0;j<2;j++){
      vec2 d=vec2(span[k],span[j])/grid;
      t+=wt[k+1]*wt[j+1]*(point(uv+d)+point(uv-d)+point(uv+vec2(-d.x,d.y))+point(uv+vec2(d.x,-d.y)));
    }
  }
  color=vec4(vec3(.5+1.23*t),1.);
  return;
 }
 // Spatial reconstruction at a single instant. Resolve the native
 // multisample footprint with a compact separable, nonnegative kernel.
 vec2 dxy=vec2(ss>3.?1.80:1.27)/grid;
 float center=ss>3.?.415:.676;
 float side=(1.-center)*.5;
 rgb=rgb*(center*center)
   +center*side*(texture(tex,uv+vec2(dxy.x,0)).rgb+texture(tex,uv-vec2(dxy.x,0)).rgb+
                 texture(tex,uv+vec2(0,dxy.y)).rgb+texture(tex,uv-vec2(0,dxy.y)).rgb)
   +side*side*(texture(tex,uv+dxy).rgb+texture(tex,uv-dxy).rgb+
               texture(tex,uv+vec2(dxy.x,-dxy.y)).rgb+texture(tex,uv+vec2(-dxy.x,dxy.y)).rgb);
 float occ=0.;
 vec2 v=vec2(0.,1.);
 for(int k=0;k<4;k++){
   vec2 start=uv+(vec2(float(k%2),float(k/2))-.5)*(.5*ss)/grid;
   float d=z(start);
   if(d>140.)continue;
   for(int i=0;i<5;i++){
     float r=(1.45+float(i)*2.99)*grid.y/540.;
     vec2 offset=v*r/grid;
     vec2 dz=(d-vec2(z(start+offset),z(start-offset)))/d;
     vec2 a=clamp((dz-.0015)*grid.y/(1.15*r),-1.,1.);
     vec2 roll=1.-smoothstep(vec2(.028),vec2(.275),dz);
     occ+=clamp(dot(a,roll),0.,1.);
     v=R*v;
   }
 }
 float shade=1.-.29*(occ/20.);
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
// The geometry stores its own key count. At each display sample, evaluate
// continuous rigid motion between them. Interpolate symmetric stretch separately
// so a spinning part cannot shrink. Reflected but consistent rigs are valid.
function transpose(A){return [A[0],A[3],A[6],A[1],A[4],A[7],A[2],A[5],A[8]]}
function product(A,B){
 const C=new Float64Array(9)
 for(let j=0;j<9;j+=3)for(let i=0;i<3;i++)C[i+j]=A[j]*B[i]+A[j+1]*B[i+3]+A[j+2]*B[i+6]
 return C
}
function polar(A){
 let m=A.slice()
 for(let k=0;k<10;k++){
  const [a,b,c,d,e,f,g,h,i]=m
  const w=[e*i-f*h,f*g-d*i,d*h-e*g,c*h-b*i,a*i-c*g,b*g-a*h,b*f-c*e,c*d-a*f,a*e-b*d]
  const det=w[0]*a+w[1]*b+w[2]*c
  if(Math.abs(det)<1.e-10)throw Error('Degenerate pose')
  let err=0
  for(let x=0;x<9;x++){const delta=.5*(w[x]/det-m[x]);m[x]+=delta;err+=delta*delta}
  if(err<1.e-18)break
 }
 return m
}
function rotationAt(A,B,u){
 // R1 R0^T is a proper rotation even when both bases are reflected.
 const M=product(B,transpose(A))
 let x=M[7]-M[5],y=M[2]-M[6],z=M[3]-M[1]
 const d=Math.hypot(x,y,z),tr=M[0]+M[4]+M[8]-1
 if(d<1.e-9){if(tr<0.)throw Error('Ambiguous half-turn');return A}
 x/=d;y/=d;z/=d
 const a=u*Math.atan2(d,tr),s=Math.sin(a),c=Math.cos(a),h=1-c
 return product([c+x*x*h,x*y*h-z*s,x*z*h+y*s,x*y*h+z*s,c+y*y*h,y*z*h-x*s,x*z*h-y*s,y*z*h+x*s,c+z*z*h],A)
}
function keyPose(pos,o){
 const A=[pos[o],pos[o+1],pos[o+2],pos[o+4],pos[o+5],pos[o+6],pos[o+8],pos[o+9],pos[o+10]]
 const R=polar(A)
 return {R,H:product(transpose(R),A)}
}
function betweenPoses(frame,d,pos,o,u,cache){
 if(u===0){for(let k=0;k<12;k++)frame[d+k]=pos[o+k];return}
 const get=i=>{let v=cache.get(i);if(!v){v=keyPose(pos,i);cache.set(i,v)}return v}
 const a=get(o),b=get(o+12)
 const R=rotationAt(a.R,b.R,u),H=a.H.map((v,i)=>v+(b.H[i]-v)*u),m=product(R,H)
 for(let k=0;k<3;k++){
  for(let l=0;l<3;l++)frame[d+4*k+l]=m[k*3+l]
  frame[d+4*k+3]=pos[o+4*k+3]+(pos[o+4*k+15]-pos[o+4*k+3])*u
 }
}
function lens(cam,o){
 let basis=[],center=[0,0,0],len=[]
 for(const i of [0,4,12]){
   const k=o+i,h=Math.hypot(cam[k],cam[k+1],cam[k+2]);len.push(h)
   for(let j=0;j<3;j++){basis.push(cam[k+j]/h);center[j]-=cam[k+j]*cam[k+3]/(h*h)}
 }
 return {basis:polar(basis),center,len}
}
function cameraAt(out,cam,o,u){
 if(u===0){
   for(let i=0;i<4;i++)for(let k=0;k<4;k++)out[i*4+k]=cam[o+4*k+i]
   return
 }
 const a=lens(cam,o),b=lens(cam,o+16)
 const B=rotationAt(a.basis,b.basis,u),pt=a.center.map((x,i)=>x+(b.center[i]-x)*u)
 for(let r=0;r<3;r++){
   const j=r===2?3:r,len=a.len[r]+(b.len[r]-a.len[r])*u
   let t=0
   for(let k=0;k<3;k++){out[4*k+j]=B[3*r+k]*len;t-=pt[k]*out[4*k+j]}
   out[12+j]=t
 }
 for(let k=0;k<4;k++)out[k*4+2]=out[k*4+3]*(168.+.24)/(168.-.24)-(k===3?2*168.*.24/(168.-.24):0.)
}
function anchorWindow(j,n,period){
 // Distribute the remainder, never force a nearly instantaneous last refresh.
 const end=n-1,count=Math.max(1,Math.round(end/period))
 let k=Math.min(count-1,Math.floor(j*count/Math.max(end,1)))
 while(k>0&&j<Math.round(k*end/count))k--
 while(k<count-1&&j>=Math.round((k+1)*end/count))k++
 return [Math.round(k*end/count),Math.round((k+1)*end/count)]
}


// Group identical poses into a single anchor. Pauses delimit motion
// intervals so planted shoes, waiting props and a stopped vehicle
// never cross-fade between different anchor seeds while stationary.
function poseTimeline(d,k){
 const timeline=[],starts=[],stops=[],n=d.n,pos=d.pos
 for(let i=0;i<n;i++){
   let same=i>0
   for(let r=0;same&&r<12;r++){
     const j=(k*n+i)*12+r
     if(pos[j]!==pos[j-12])same=false
   }
   if(!same)starts.push(i)
   timeline.push(starts.length-1)
 }
 for(let i=0;i<starts.length;i++){
   if(i===0||i===starts.length-1||starts[i]+1<starts[i+1])stops.push(i)
 }
 return {timeline,starts,stops}
}
function posePair(clock,j,period){
 const {timeline,starts,stops}=clock
 const base=Math.floor(j),fraction=j-base
 let t=timeline[base]
 if(fraction)t+=(timeline[base+1]-timeline[base])*fraction
 let k=0
 while(k+1<stops.length && stops[k+1]<=t)k++
 const s=stops[k]
 if(s===t)return [starts[s],starts[s],0]
 const [a,b]=anchorWindow(t-s,stops[k+1]-s+1,period)
 // Use one sample exactly at a knot, even behind an earlier occluder.
 if(s+a===t)return [starts[s+a],starts[s+a],0]
 return [starts[s+a],starts[s+b],(t-s-a)/(b-a)*Math.PI*.5]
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
 const color=tx(0,G.TEXTURE_2D,G.LINEAR),dep=tx(1),bones=tx(2),anchors=[tx(3),tx(4)],recent=tx(5)
 const ab=anchors.map(()=>gl.createFramebuffer()),adz=gl.createRenderbuffer()
 gl.disable(G.DITHER)
 const fb=gl.createFramebuffer()
 /* nb-quad-tile-48 */
 // The original resolve must run at (0,0). Translating the viewport can
 // change interpolated UVs. Reuse one RGBA8 target and only copy integers.
 let cell=null,attempted=false
 function quadReady(){
  if(attempted)return !!cell
  attempted=true
  const target=gl.createFramebuffer(),storage=gl.createRenderbuffer()
  if(target&&storage){
   gl.bindFramebuffer(G.FRAMEBUFFER,target)
   gl.bindRenderbuffer(G.RENDERBUFFER,storage)
   gl.renderbufferStorage(G.RENDERBUFFER,G.RGBA8,640,360)
   gl.framebufferRenderbuffer(G.FRAMEBUFFER,G.COLOR_ATTACHMENT0,G.RENDERBUFFER,storage)
   const ok=gl.checkFramebufferStatus(G.FRAMEBUFFER)===G.FRAMEBUFFER_COMPLETE
   gl.bindFramebuffer(G.FRAMEBUFFER,null);gl.bindRenderbuffer(G.RENDERBUFFER,null)
   if(ok){cell=target;return true}
  }
  if(target)gl.deleteFramebuffer(target)
  if(storage)gl.deleteRenderbuffer(storage)
  return false
 }
 let cachedColor=null,w=0,h=0,mx=0,my=0,aw=0,ah=0
 function resize(colorOnly,width,height){
  // Resolve spatial samples inside one pose. Do not multisample the
  // categorical correspondence buffers: interpolating point IDs is invalid.
  const scale=width<=1024&&(colorOnly||!locked)?4:2
  const rw=scale*width,rh=scale*height
  if(rw<2||rh<2||rw>4096||rh>4096)throw new RangeError('Canvas exceeds correspondence packing')
  if(w===rw&&h===rh&&cachedColor===colorOnly)return
  cachedColor=colorOnly
  w=rw;h=rh
  // Only the grain pass needs overscan. Parallel tracking has
  // strictly horizontal background motion. The vertical guard band
  // only covers animated actors that leave the frame.
  mx=colorOnly?0:Math.min(176*scale,(4096-w)>>1);my=colorOnly?0:Math.min((locked?94:24)*scale,(4096-h)>>1)
  gl.bindFramebuffer(G.FRAMEBUFFER,fb)
  gl.activeTexture(G.TEXTURE0);gl.bindTexture(G.TEXTURE_2D,color)
  gl.texImage2D(G.TEXTURE_2D,0,G.RGBA8,w,h,0,G.RGBA,G.UNSIGNED_BYTE,null)
  gl.framebufferTexture2D(G.FRAMEBUFFER,G.COLOR_ATTACHMENT0,G.TEXTURE_2D,color,0)
  gl.activeTexture(G.TEXTURE1);gl.bindTexture(G.TEXTURE_2D,dep)
  gl.texImage2D(G.TEXTURE_2D,0,G.DEPTH_COMPONENT24,w,h,0,G.DEPTH_COMPONENT,G.UNSIGNED_INT,null)
  gl.framebufferTexture2D(G.FRAMEBUFFER,G.DEPTH_ATTACHMENT,G.TEXTURE_2D,dep,0)
  if(gl.checkFramebufferStatus(G.FRAMEBUFFER)!==G.FRAMEBUFFER_COMPLETE)throw new Error('Incomplete render target')
 }
 function allocateAnchors(){
  if(aw===w&&ah===h)return
  gl.activeTexture(G.TEXTURE5)
  gl.texImage2D(G.TEXTURE_2D,0,G.RGBA8,w,h,0,G.RGBA,G.UNSIGNED_BYTE,null)
  gl.bindRenderbuffer(G.RENDERBUFFER,adz)
  gl.renderbufferStorage(G.RENDERBUFFER,G.DEPTH_COMPONENT24,w+2*mx,h+2*my)
  for(let k=0;k<2;k++){
   gl.bindFramebuffer(G.FRAMEBUFFER,ab[k]);gl.activeTexture(G.TEXTURE3+k)
   gl.texImage2D(G.TEXTURE_2D,0,G.RGBA8,w+2*mx,h+2*my,0,G.RGBA,G.UNSIGNED_BYTE,null)
   gl.framebufferTexture2D(G.FRAMEBUFFER,G.COLOR_ATTACHMENT0,G.TEXTURE_2D,anchors[k],0)
   gl.framebufferRenderbuffer(G.FRAMEBUFFER,G.DEPTH_ATTACHMENT,G.RENDERBUFFER,adz)
   if(gl.checkFramebufferStatus(G.FRAMEBUFFER)!==G.FRAMEBUFFER_COMPLETE)throw new Error('Motion target unsupported')
  }
  aw=w;ah=h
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
 let data,frame,water=false,locked=false,clocks=[],shared=[],period=31
 const poseCache=new Map()
 function bind(d,sea=false){
  if(!d||d.S>255||d.S<1||d.S>gl.getParameter(G.MAX_TEXTURE_SIZE))throw new Error('Unsupported pose count')
  // Eight-bit attachment reserves zero for an empty sample.
  data=d;water=sea;poseCache.clear()
  locked=d.cam.every((x,i)=>x===d.cam[i%16])
  clocks=Array.from({length:d.N},(_,i)=>poseTimeline(d,i))
  // Compress exact world-and-camera holds in the moving-shot clock.
  // Every frame is still evaluated from its own pose and projection.
  shared=Array.from({length:4},(_,v)=>{
    const timeline=[],starts=[],stops=[]
    for(let j=0;j<d.n;j++){
      let held=j>0
      const src=(v*d.n+j)*16
      for(let i=0;held&&i<16;i++)held=d.cam[src+i]===d.cam[src+i-16]
      for(let k=0;held&&k<d.S;k++){
        const t=clocks[d.index[v*d.S+k]].timeline
        held=t[j]===t[j-1]
      }
      if(!held)starts.push(j)
      timeline.push(starts.length-1)
    }
    for(let j=0;j<starts.length;j++){
      if(j===0||j===starts.length-1||starts[j]+1<starts[j+1])stops.push(j)
    }
    return {timeline,starts,stops}
  })
  // Fast parallel tracking benefits from shorter spans to keep visible
  // correspondences inside the guard band. All takes use the same rate.
  let fastest=0
  for(let v=0;v<4;v++)for(let j=1;j<d.n;j++){
    const p=(v*d.n+j)*16
    fastest=Math.max(fastest,Math.abs(d.cam[p+3]-d.cam[p-13]))
  }
  period=fastest>.135?13:31
  gl.bindVertexArray(VAO)
  gl.bindBuffer(G.ARRAY_BUFFER,vbuf)
  gl.bufferData(G.ARRAY_BUFFER,d.vertices,G.STATIC_DRAW)
  gl.bufferData(G.ELEMENT_ARRAY_BUFFER,d.triangles,G.STATIC_DRAW)
  gl.activeTexture(G.TEXTURE2)
  gl.texImage2D(G.TEXTURE_2D,0,G.RGBA32F,10,d.S,0,G.RGBA,G.FLOAT,null)
  frame=new Float32Array(d.S*40)
  gl.bindVertexArray(null)
 }
 const matrices=Array.from({length:3},()=>new Float32Array(16)),eye=new Float32Array(3)
 function show(v,j,style='color',seed=1,tile=-1){
  if(style!=='color')draw(v,j,style,seed+1800000,true,tile)
  draw(v,j,style,seed,false,tile)
 }
 function draw(v,j,style,seed,local,tile){
  const width=tile<0?canvas.width:640,height=tile<0?canvas.height:360
  resize(style==='color',width,height);gl.viewport(0,0,w,h)
  const {S,n,F,pos,index,cam}=data
  if(!Number.isFinite(j)||!Number.isInteger(v)||v<0||v>3||!['color','noise','fine'].includes(style))throw Error('Invalid frame, version or mode')
  j=Math.max(0,Math.min(n-1,j))
  const grain=style!=='color'
  if(grain)allocateAnchors()
  const [left,right,angle]=posePair(shared[v],j,local?(period<20?5:7):period)
  if(!locked&&left===right)j=left
  const times=[j,left,right]
  for(let k=0;k<S;++k){
   const track=index[v*S+k],offset=k*40
   if(locked&&grain){
     const [a,b,f]=posePair(clocks[track],j,local?7:31)
     times[1]=a;times[2]=b
     // Distinct anchor namespaces for asynchronously moving objects.
     const stream=seed+512*k
     frame[offset+36]=stream+a
     frame[offset+37]=stream+b
     frame[offset+38]=Math.cos(f)
     frame[offset+39]=Math.sin(f)
   }
   for(let l=0;l<(grain?3:1);l++){
    const base=Math.floor(times[l]),src=(track*n+base)*12
    const u=locked&&clocks[track].timeline[base]===clocks[track].timeline[base+1]?0:times[l]-base
    betweenPoses(frame,offset+12*l,pos,src,u,poseCache)
   }
  }
  for(let l=0;l<(grain?3:1);l++){
   const t=locked?0:times[l],base=Math.floor(t)
   cameraAt(matrices[l],cam,(v*n+base)*16,t-base)
  }
  gl.activeTexture(G.TEXTURE2);gl.texSubImage2D(G.TEXTURE_2D,0,0,0,10,S,G.RGBA,G.FLOAT,frame)
  gl.bindVertexArray(VAO);gl.enable(G.DEPTH_TEST)
  if(grain){
   const u=flow.u
   gl.useProgram(flow.p)
   gl.uniform1i(u.recent,local?0:5)
   gl.uniform1i(u.recover,!local)
   gl.uniform1i(u.locked,locked)
   gl.uniform1ui(u.stationarySeed,seed+470000)
   gl.uniform1i(u.poses,2)
   gl.uniform2i(u.grid,w,h);gl.uniform2i(u.pad,mx,my)
   gl.uniform2f(u.anchorScale,w/(w+2*mx),h/(h+2*my))
   gl.viewport(0,0,w+2*mx,h+2*my)
   for(let k=0;k<3;k++)gl.uniformMatrix4fv(u['view'+k],false,matrices[k])
   gl.uniform3ui(u.seeds,seed+left,seed+right,seed+100000+Math.round(5*j))
   const f=angle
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
   gl.framebufferTexture2D(G.FRAMEBUFFER,G.COLOR_ATTACHMENT0,G.TEXTURE_2D,local?recent:color,0)
   gl.viewport(0,0,w,h)
   gl.uniform1i(u.aback,3);gl.uniform1i(u.bback,4)
   gl.clear(G.COLOR_BUFFER_BIT|G.DEPTH_BUFFER_BIT)
   gl.uniform1i(u.shift,0)
  }else{
   const m=matrices[0]
   eye.fill(0)
   for(let i of [0,1,3]){
    const sc=-m[12+i]/(m[i]**2+m[4+i]**2+m[8+i]**2)
    for(let k=0;k<3;k++)eye[k]+=m[4*k+i]*sc
   }
   gl.bindFramebuffer(G.FRAMEBUFFER,fb)
   gl.useProgram(main.p);gl.uniform1i(main.u.poses,2);gl.uniform1i(main.u.water,water)
   gl.uniformMatrix4fv(main.u.camera,false,matrices[0]);gl.uniform3fv(main.u.eye,eye)
   gl.clearColor(...(water?[.07,.50,.65,1]:[.63,.84,.95,1]))
   gl.clear(G.COLOR_BUFFER_BIT|G.DEPTH_BUFFER_BIT)
  }
  gl.drawElements(G.TRIANGLES,F*3,G.UNSIGNED_INT,0)
  gl.bindVertexArray(null)
  if(local)return
  gl.bindFramebuffer(G.FRAMEBUFFER,tile<0?null:cell);gl.disable(G.DEPTH_TEST)
  gl.viewport(0,0,width,height)
  gl.useProgram(post.p)
  gl.uniform1ui(post.u.fresh,seed+840000)
  gl.uniform1f(post.u.ss,w/width)
  gl.uniform1f(post.u.fine,style==='fine'?1:0)
  gl.uniform1i(post.u.tex,0);gl.uniform1i(post.u.depth,1)
  gl.uniform2f(post.u.grid,w,h);gl.uniform1i(post.u.grain,grain)
  gl.drawArrays(G.TRIANGLES,0,3)
  if(tile>=0){
    const x=(tile%2)*width,y=(1-(tile>>1))*height
    gl.bindFramebuffer(G.DRAW_FRAMEBUFFER,null)
    gl.blitFramebuffer(0,0,width,height,x,y,x+width,y+height,G.COLOR_BUFFER_BIT,G.NEAREST)
    gl.bindFramebuffer(G.READ_FRAMEBUFFER,null)
  }
 }
 return {bind,show,quadReady,canvas,error:()=>gl.getError(),lost:()=>gl.isContextLost(),clear(){data=null}}
}
global.NBMotion3D={load,init}
})(globalThis)
