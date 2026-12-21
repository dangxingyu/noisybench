/* Frame-addressable measurement tracks for the private answer panel.
   The plots read source transforms. Each track has its own range. */
window.NBMeasurements=function(q,api){
 'use strict';
 const {L,T,num,esc}=api, curves=q.curves||[], a=q.source?.readings;
 const f=(v,d,u)=>v.toFixed(d).replace(/^-/,'−')+(!u?'':(u==='°'||u==='%'?'':' ')+u);
 const swatch=i=>i===0?'#145ad8':'#098467';
 const shots=a&&NBTakes[q.id], span=q.context.split_at_frame
 function shotInfo(){
   const extent=[a.threshold,...shots.values.flat()]
   const top=Math.max(...extent),bottom=Math.min(...extent)
   const range=Math.max(1e-8,top-bottom)
   const scale=v=>4.5+42*(top-v)/range
   const x=j=>500*j/(span-1)
   const display=v=>f(Math.abs(v)<.5*Math.pow(10,-a.digits)?0:v,a.digits,a.unit)
   const plot=(series,i)=>{
     const d='M'+series.map((v,j)=>x(j).toFixed(3)+' '+scale(v).toFixed(3)).join('L')
     const label=(i?'B':'A')+' · '+L('Frames','帧')+' '+(i*span)+'–'+(i*span+span-1)
     const threshold=scale(a.threshold).toFixed(3)
     const yes=q.source.truth[i]
     return `<div class="take-group" data-take="${i}" style="--paint:${swatch(i)}">
       <button type="button" class="pulse-row" data-at="${i*span}" title="${L('Go to start','跳到开头')}">
         <b>${label}</b><span>${display(a.values[i])}</span>
         <strong>${yes?L('Yes','达标'):L('No','未达')}</strong>
       </button>
       <div class="measure-rows">
        <div class="measure-canvas">
         <svg viewBox="0 0 500 51" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 ${threshold}H500" stroke="#576170" stroke-width="1.2" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>
          <path d="${d}" stroke="currentColor" fill="none" stroke-linejoin="round" stroke-width="2" vector-effect="non-scaling-stroke"/>
          <circle cx="499" cy="${scale(series.at(-1))}" r="2.9" fill="currentColor"/>
         </svg>
         <i class="measure-playhead"></i><i class="measure-point"></i>
        </div>
        <input type="range" class="measure-range" data-chart="${i}" aria-label="${label}" min="${i*span}" max="${(i+1)*span-1}" step="1" value="${i*span}">
       </div>
     </div>`
   }
   function render(){
     return `<div class="pulse-chart measured">
      <div class="measure-label"><span>${L('Final readings','最终读数')}</span>
       <span class="threshold-label">${L('Pass if','达标条件')} &gt; ${display(a.threshold)}</span></div>
      ${shots.values.map(plot).join('')}
      <div class="take-now"><span></span><b></b></div>
     </div>`
   }
   function attach(host,seek){
     const live=host.querySelector('.take-now')
     const charts=Array.from(host.querySelectorAll('.take-group'),el=>{
       const input=el.querySelector('.measure-range')
       input.oninput=()=>seek(input.valueAsNumber)
       return {el,input,head:el.querySelector('.measure-playhead'),pt:el.querySelector('.measure-point')}
     })
     return j=>{
       const which=Math.floor(j/span),t=j%span
       const v=shots.values[which][t],shot=which?'B':'A'
       live.firstElementChild.textContent=shot+' · '+L('Frame ','帧 ')+num(j)
       live.lastElementChild.textContent=display(v)
       live.style.setProperty('--paint',swatch(which))
       for(const [i,{el,input,head,pt}] of charts.entries()){
         const k=i*span+t,visible=which===i
         el.classList.toggle('now',visible)
         head.style.left=pt.style.left=(100*t/(span-1))+'%'
         pt.style.top=(100*scale(shots.values[i][t])/51)+'%'
         input.value=k
         input.setAttribute('aria-valuetext',L('Frame ','帧 ')+num(k)+', '+display(shots.values[i][t]))
       }
     }
   }
   return {render,attach}
 }
 const takes=shots?shotInfo():null;
 const visibility=q.noLegacy?null:NBVisibility(q,api);
 const coordinates=curves.map(({v})=>{
    const lo=Math.min(...v),hi=Math.max(...v),range=hi-lo;
    const path=v.map((y,j)=>[+(j/(q.n-1)*500).toFixed(3),range>1e-4?+(38-34*(y-lo)/range).toFixed(3):21]);
    return {lo,hi,path}
 });
 function plot(){
    if(!curves.length)return takes?.render()||''
    return `${visibility?.html()||''}<div class="measured">
      <div class="measure-label"><span>${L('Drag to inspect','拖动查看实测值')}</span>
         <span>${L('Frame','帧')} <b class="measure-t"></b></span></div>
      <div class="measure-rows">
      ${curves.map((m,i)=>{
       const {path,lo,hi}=coordinates[i],fill='measure-paint-'+i;
       const stroke='M'+path.map(p=>p.join(' ')).join('L')
       const title=esc(T(m.label));
       return `<div class="measure-track" style="--paint:${swatch(i)}">
       <div class="measure-label"><b>${title}</b><span data-measure="${i}"></span></div>
       <div class="measure-canvas">
       <svg viewBox="0 0 500 42" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="${fill}" x2="0%" y2="100%">
          <stop offset="0%" stop-color="currentColor" stop-opacity=".22"/>
          <stop offset="100%" stop-color="currentColor" stop-opacity=".025"/>
        </linearGradient></defs>
        <path d="${stroke}V42H0Z" fill="url(#${fill})"/>
        <path d="${stroke}" stroke="currentColor" fill="none" stroke-linejoin="round" stroke-width="1.65" vector-effect="non-scaling-stroke"/>
       </svg><i class="measure-playhead"></i><i class="measure-point"></i>
       </div></div>`
      }).join('')}
       <input class="measure-range" aria-label="${L('Scrub measured trajectory','沿实测曲线逐帧查看')}" type="range" min="0" max="${q.n-1}" step="1" value="0">
      </div>
      <div class="measure-endpoints" aria-hidden="true"><span>000</span><span>${num(q.n-1)}</span></div>
    </div>`
 }
 function bind(host,seek){
    if(!curves.length)return takes?.attach(host,seek)||null
    const sync=visibility?.bind(host,seek);
    const input=host.querySelector('.measure-range'),stamp=host.querySelector('.measure-t');
    const tracks=[...host.querySelectorAll('.measure-track')].map(el=>({
       head:el.querySelector('.measure-playhead'),pt:el.querySelector('.measure-point'),read:el.querySelector('[data-measure]')}));
    input.addEventListener('input',()=>seek(input.valueAsNumber));
    return j=>{
     sync?.(j);
     stamp.textContent=num(j);input.value=j;
     const speech=[L('Frame ','第 ')+j+L('',' 帧')];
     for(const [i,m] of curves.entries()){
       const {head,pt,read}=tracks[i],xy=coordinates[i].path[j];
       head.style.left=pt.style.left=(xy[0]*.2)+'%';pt.style.top=(100*xy[1]/42)+'%';
       read.textContent=f(m.v[j],m.digits,m.unit);
       speech.push(T(m.label)+' '+read.textContent)
     }
     input.setAttribute('aria-valuetext',speech.join(', '));
    }
 }
 return {plot,bind}
}
