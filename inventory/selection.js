/* The public routes and counts all use the selected question IDs. */
(() => {
  'use strict';
  const address=new URL(location.href);
  if(address.searchParams.has('set')){
    address.searchParams.delete('set');
    history.replaceState(history.state,'',address.href);
  }
  const table=window.NBSelected;
  const tiers=['L','M','H','R'];
  const ready=tiers.every(t=>Array.isArray(table?.[t]));
  const all=t=>ready?(table[t]||[]).flat():[];
  const selected=new Set(tiers.flatMap(all));
  const kept=id=>selected.has(id);
  const canonical=id=>Object.hasOwn(table?.aliases||{},id)?table.aliases[id]:id;
  const qid=no=>'Q'+String(+no).padStart(3,'0');
  const question=no=>kept(canonical(qid(no)));
  const clips=t=>(t?[t]:['L','H']).flatMap(k=>all(k).filter(id=>id.startsWith('MX')));
  const count=t=>all(t).length;
  const groups=t=>ready?(table[t]||[]).length:0;
  const sceneIDs=rows=>new Set([...rows.filter(q=>q.phase===2&&kept(qid(q.no))).map(q=>q.scene),...all('R').map(id=>id.slice(3))]);
  const home=(hash,sceneIDs)=>{
    const q=/^#q-(\d{1,3})$/i.exec(hash);
    if(q){
      const id=canonical(qid(q[1]));
      return !kept(id)?'#inventory':id[0]==='B'?'#basic-'+id.slice(1):'#q-'+id.slice(1);
    }
    const clip=/^#(basic|mid)-(\d+)$/i.exec(hash);
    if(clip){
      const k=clip[1].toLowerCase(),id=(k==='basic'?'B':'M')+String(+clip[2]).padStart(2,'0');
      return kept(id)?'#'+k+'-'+id.slice(1):k==='basic'?'#basic':'#animated';
    }
    const scene=/^#(scene|rebuild)-(.+)$/i.exec(hash);
    if(scene){
      const id=scene[2].toUpperCase(),rebuild=scene[1].toLowerCase()==='rebuild';
      if(rebuild)return kept('3D-'+id)?'#rebuild-'+id:'#recon';
      return sceneIDs.has(id)?'#scene-'+id:'#scenes';
    }
    if(['#same','#same-row','#same-wind'].includes(hash))return hash;
    if(/^#(?:same|order|cartoon)(?:-|$)/.test(hash))return kept('B28')?'#basic-28':'#basic';
    return hash;
  };
  window.NBActive=Object.freeze({ready,kept,canonical,qid,question,sceneIDs,home,count,groups,clips});
  window.NBSelection=L=>{
    const state=id=>kept(id)?L('保留','Included'):L('未收录','Unavailable');
    const badge=id=>{
      const node=document.createElement('em');
      node.className='nb-status';node.textContent=state(id);
      return node;
    };
    const mount=node=>{
      node.classList.add('nb-switch');
      const label=document.createElement('span');
      label.style.cssText='padding:3px 7px;color:#495b75';
      label.textContent=ready?L('当前题库','Current set'):L('筛选清单未载入','Selection unavailable');
      node.replaceChildren(label);
    };
    const viewer=doc=>{
      const count=doc.querySelector('#dialog-title .v-count');
      const subtitle=doc.querySelector('.view-head .subtitle');
      if(!count||!subtitle||count.dataset.selection)return;
      count.dataset.selection='1';
      const id=canonical(qid(count.textContent));
      if(id.startsWith('B'))subtitle.prepend(id+' · ');
    };
    // Callers that still pass an edition flag always receive the current address.
    const editionURL=(_,hash=location.hash)=>{
      const u=new URL(location.href);u.searchParams.delete('set');u.hash=hash;return u.href;
    };
    return {archive:false,included:kept,kept,clips,state,badge,mount,viewer,editionURL,
            suffix:'',ready,count,groups,skeleton:ready?table.S:0};
  };
})();
