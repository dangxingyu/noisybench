// Independent random phases in the native texture grid, not in CSS or display pixels.
// The seed uses the question and shot, never the take number, answer, or playback time.
(function(root) {
  function mix(x) {
    x=Math.imul(x^(x>>>16),0x7feb352d);
    x=Math.imul(x^(x>>>15),0x846ca68b);
    return (x^(x>>>16))>>>0;
  }
  function render(input,mask,config,mode) {
    const {w,h,n,group,cuts}=config;
    const stride=w>>3, size=stride*h;
    if(!['renew','drift'].includes(mode)||w%8||input.length!==n*size||mask.length!==n*size)
      throw Error('Invalid Skeleton background layer');
    const out=new Uint8Array(input.length);
    const planes=Array.from({length:8},()=>new Uint8Array(size));
    const field=new Uint8Array(size);
    let seed,start=0,shot=0;
    for(let t=0;t<n;t++) {
      if(!t||cuts.includes(t)) {
        start=t;
        for(const layer of planes)layer.fill(0);
        seed=mix(0xb496311d ^ (Number(group.slice(1))<<8) ^ (shot++));
        for(let i=0;i<size;i++) {
          field[i]=mix(seed^i);
          const phases=mix(seed^0x40000000^i);
          for(let b=0;b<8;b++) {
            const phase=(phases>>>(3*b))&7;
            planes[phase][i]|=1<<b;
          }
        }
      }
      const age=t-start;
      const phase=planes[(age-1)&7];
      const epoch=(1+((age-1)>>3))<<16;
      const shift=mode==='drift'?(age%h)*stride:0;
      for(let i=0,off=t*size;i<size;i++) {
        if(age&&phase[i])field[i]^=(field[i]^mix(seed^epoch^i))&phase[i];
        let j=i+shift;
        if(j>=size)j-=size;
        const pos=off+j,protect=mask[pos];
        out[pos]=(input[pos]&protect)|(field[i]&~protect);
      }
    }
    return out;
  }
  if(typeof module==='object'&&module.exports)module.exports=render;
  else root.render=render;
})(typeof window==='object'?(window.NBSkeletonNoise={}):{});
(() => {
  const api=window.NBSkeletonNoise;
  const shots={"Q003":[288,192,240,0,"Q003-c9a3a18d7d.gzbin"],"Q037":[288,192,309,0,"Q037-433598e3df.gzbin"],"Q043":[288,192,254,0,"Q043-33b87814fc.gzbin"],"Q071":[288,192,160,0,"Q071-893f156c8b.gzbin"],"Q071-2":[288,192,160,0,"Q071-2-3539e978e4.gzbin"],"Q071-3":[288,192,160,0,"Q071-3-269506fca2.gzbin"],"Q071-4":[288,192,160,0,"Q071-4-30f22eb9f4.gzbin"],"Q161":[288,192,190,0,"Q161-61ada3eef1.gzbin"],"Q161-2":[288,192,190,0,"Q161-2-ccb3fdea5c.gzbin"],"Q161-3":[288,192,190,0,"Q161-3-5747170f26.gzbin"],"Q161-4":[288,192,190,0,"Q161-4-026ba0b9c2.gzbin"],"Q111":[288,192,160,0,"Q111-f56c454c97.gzbin"],"Q111-2":[288,192,160,0,"Q111-2-26464ad55c.gzbin"],"Q111-3":[288,192,160,0,"Q111-3-c7a10ee805.gzbin"],"Q111-4":[288,192,160,0,"Q111-4-ccea72613e.gzbin"],"Q126":[288,192,160,0,"Q126-dd7198e9ce.gzbin"],"Q126-2":[288,192,160,0,"Q126-2-98bae84983.gzbin"],"Q126-3":[288,192,160,0,"Q126-3-169f1dc084.gzbin"],"Q126-4":[288,192,160,0,"Q126-4-b8edff4620.gzbin"],"Q136":[288,192,216,0,"Q136-1ee7cb8841.gzbin"],"Q136-2":[288,192,216,0,"Q136-2-e08c958c0a.gzbin"],"Q136-3":[288,192,216,0,"Q136-3-24bf83c606.gzbin"],"Q136-4":[288,192,216,0,"Q136-4-46a4d439a7.gzbin"],"Q061":[288,192,160,0,"Q061-e933ca2b66.gzbin"],"Q061-2":[288,192,160,0,"Q061-2-bc43ae19b2.gzbin"],"Q061-3":[288,192,160,0,"Q061-3-9b07aa9740.gzbin"],"Q061-4":[288,192,160,0,"Q061-4-556e93b2e2.gzbin"],"Q168":[320,180,190,0,"Q168-bb33069dd9.gzbin"],"Q168-2":[320,180,190,0,"Q168-2-ede7813cec.gzbin"],"Q168-3":[320,180,190,0,"Q168-3-beb3cf246c.gzbin"],"Q168-4":[320,180,190,0,"Q168-4-e15308289b.gzbin"],"Q176":[320,180,240,120,"Q176-5cce12c7f8.gzbin"],"Q176-2":[320,180,240,120,"Q176-2-43d0e39e19.gzbin"],"Q176-3":[320,180,240,120,"Q176-3-6252125e05.gzbin"],"Q176-4":[320,180,240,120,"Q176-4-800cfbfc6a.gzbin"],"Q188":[320,180,190,0,"Q188-2afcea88fe.gzbin"],"Q188-2":[320,180,190,0,"Q188-2-c50fd132b7.gzbin"],"Q188-3":[320,180,190,0,"Q188-3-5295a0001d.gzbin"],"Q188-4":[320,180,190,0,"Q188-4-8a43c0265e.gzbin"],"Q193":[320,180,372,0,"Q193-260e2f2540.gzbin"],"Q193-2":[320,180,372,0,"Q193-2-f9c6e012b4.gzbin"],"Q193-3":[320,180,372,0,"Q193-3-7790136191.gzbin"],"Q193-4":[320,180,372,0,"Q193-4-e5ce131470.gzbin"]};
  const pick=q=>shots[q.id+(q.slot>1?'-'+q.slot:'')];
  const packed=(src,w,h,n)=>{
    // Basic tasks have 2 by 2 cells. Generate exactly one value per cell.
    const input=new Uint8Array(w*h*n/8);
    for(let y=0,j=0;y<h*n;y++) {
      let start=y*(w>>1);
      for(let x=0;x<w/8;x++){
        const m=src[start++]<<8|src[start++];
        let v=0;
        for(let bit=15;bit>0;bit-=2)v=v*2+((m>>>bit)&1);
        input[j++]=v;
      }
    }
    return input;
  };
  const wide=Uint8Array.from({length:16},(_,m)=>{
    let v=0;for(let b=3;b>=0;b--)v=v*4+((m>>>b)&1)*3;return v;
  });
  function expand(src,w,h,n){
    const dst=new Uint8Array(src.length*4);
    for(let y=0,j=0,k=0;y<h*n;y++) {
      const start=k;
      for(let x=0;x<w/8;x++){
        const b=src[j++];dst[k++]=wide[b>>>4];dst[k++]=wide[b&15];
      }
      dst.copyWithin(k,start,k);k+=k-start;
    }
    return dst;
  }
  api.supports=q=>!!pick(q);
  api.update=async function(bytes,q,mode,signal){
    const shot=pick(q);
    if(!shot||mode==='fixed')return bytes;
    const [w,h,n,cut,file]=shot;
    const cells=q.cells,scale=cells?2:1;
    if(q.w!==scale*w||q.h!==scale*h||n!==q.n||bytes.length!==2+q.w*q.h*n/8)
      throw Error('Mismatched background dimensions');
    const path='dynamic/'+file;
    const response=await fetch(path,{signal});
    if(!response.ok)throw Error('Missing geometry');
    const compressed=new Uint8Array(await response.arrayBuffer());
    const mask=await NBUnpack48(compressed,{w,h,n,cells:false});
    if(signal.aborted)throw new DOMException('Cancelled','AbortError');
    const src=bytes.subarray(2);
    const raw=api.render(cells?packed(src,w,h,n):src,mask,
      {group:q.id,w,h,n,cuts:cut?[cut]:[]},mode);
    bytes.set(cells?expand(raw,w,h,n):raw,2);
    return bytes;
  };
})();
