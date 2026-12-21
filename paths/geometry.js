// Coordinates are those of camera A at frame zero. Image coordinates are continuous.
const geo = (() => {
  const W = 288, H = 192, stride = W * H / 8;
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,s) => a.map(v=>v*s);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const norm = a => Math.hypot(...a);
  const unit = a => mul(a,1/norm(a));
  const cross = ([x,y,z],[X,Y,Z]) => [y*Z-z*Y,z*X-x*Z,x*Y-y*X];
  const mid = (a,b) => mul(add(a,b),.5);
  const clamp = (v,lo,hi) => Math.max(lo,Math.min(v,hi));
  function camera([f,qx,qy,qz,qw,...translation]) {
    // Inverse rotation maps camera directions back to A0.
    const [x,y,z,w] = unit([-qx,-qy,-qz,qw]), v=[x,y,z];
    const rotate = a => add(a,mul(cross(v,add(mul(a,w),cross(v,a))),2));
    const right = rotate([1,0,0]), down = rotate([0,1,0]), front = rotate([0,0,1]);
    const center = rotate(mul(translation,-1));
    const local = p => [right,down,front].map(axis=>dot(axis,p));
    const direction = ([u,v]) => rotate([(u-W/2)/f,(v-H/2)/f,1]);
    const point = (uv,d) => add(center,mul(direction(uv),d));
    const ray = uv => unit(direction(uv));
    const project = xyz => {
      const [x,y,z] = local(sub(xyz,center));
      return [f*x/z+W/2,f*y/z+H/2];
    };
    return {center,right,down,front,f,local,point,ray,project};
  }
  function epipolar(a,uv,b) {
    // The epipolar plane in B gives the line ax + by + c = 0 on its image.
    const [x,y,z] = b.local(cross(sub(a.center,b.center),a.ray(uv)));
    if (Math.hypot(x,y)<1e-12) return [];
    const c = z*b.f-x*W/2-y*H/2;
    if (Math.abs(x)>Math.abs(y)) return [0,H].map(v=>[-(y*v+c)/x,v]);
    return [0,W].map(u=>[u,-(x*u+c)/y]);
  }
  function estimate([a,b],[uv,st]) {
    if (!uv || !st) return null;
    const p=a.ray(uv), q=b.ray(st), base=sub(b.center,a.center);
    const c=dot(p,q), denom=1-c*c;
    if (denom<1e-12) return null;
    const ta=(dot(base,p)-c*dot(base,q))/denom;
    const tb=(c*dot(base,p)-dot(base,q))/denom;
    if (ta<=0||tb<=0) return null;
    const ends=[add(a.center,mul(p,ta)),add(b.center,mul(q,tb))];
    return {ends,xyz:mid(...ends)};
  }
  function score(scene,k,guess) {
    if (!k||!guess) return null;
    const distance=norm(sub(guess.xyz,scene.points[k-1]));
    return {distance,hit:distance<=.02*scene.start[2]};
  }
  function frame(bits,cam,t,image) {
    const frames=bits.length/(2*stride);
    if (!Number.isInteger(frames) || !Number.isInteger(t) || t<0 || t>=frames || (cam!==0 && cam!==1)) throw Error('Bad stereo frame');
    const start=(cam*frames+t)*stride, out=image.data;
    for (let i=start,k=0;i<start+stride;i++) {
      const byte=bits[i];
      for(let bit=7;bit>=0;bit--) {
        const value=((byte>>bit)&1)*255;
        out[k++]=value; out[k++]=value; out[k++]=value; out[k++]=255;
      }
    }
    return image;
  }
  return {W,H,stride,add,sub,mul,dot,norm,unit,cross,mid,clamp,camera,epipolar,estimate,score,frame};
})();
