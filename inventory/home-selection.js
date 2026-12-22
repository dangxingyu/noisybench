/* The rendered task map and viewer use the same current ID list as the index. */
(() => {
  'use strict';
  const $=(s,root=document)=>root.querySelector(s);
  const all=(s,root=document)=>Array.from(root.querySelectorAll(s));
  const text=(s,value,root)=>{const node=$(s,root);if(node)node.textContent=value};
  const L=(zh,en)=>document.documentElement.lang==='zh'?zh:en;
  const scope=NBSelection(L),{count,groups,kept}=scope;
  const total=count('L')+count('M')+count('H');
  const groupN=groups('L')+groups('M')+groups('H');
  const questionN=n=>L(n+' 题',n+(n===1?' question':' questions'));
  const basic=Object.keys(NBIndex.tag).filter(id=>id[0]==='B'&&kept(id));
  const noise=count('L')-basic.length-scope.clips('L').length;
  const observe=(el,fn)=>{
    if(!el)return;
    fn();new MutationObserver(fn).observe(el,{childList:true});
  };
  $('#inv-label small')?.remove();
  const selector=document.createElement('div');
  $('#inv-label').after(selector);selector.style.marginRight='auto';scope.mount(selector);
  text('#inv-label span',L('主卷 '+total+' 题',total+' core questions'));
  for(const link of all('.nb-track')){
    const k=link.dataset.iv;
    text('span',L(groups(k)+' 组',groups(k)+' groups')+' · '+questionN(count(k)),link);
  }
  const clips=$('[data-core-clips]');
  if(clips){
    clips.href='memes/?lang='+document.documentElement.lang+'&build=e04f19f7f531';
    text('small',questionN(scope.clips().length),clips);
  }
  text('.nm-end a[href^="inventory/"]',L('查看全部 '+groupN+' 组 →','All '+groupN+' groups →'));
  text('.nm-band[data-band="1"] a[href="#basic"]',L(basic.length+' 光点题 →',basic.length+' point lights →'));
  text('.nm-band a[href="#controls"]',L(noise+' 噪声题 →',noise+' in noise →'));
  text('.nm-band a[href="#animated"]',questionN(count('M'))+' →');
  text('.nm-band[data-band="2"] .nm-row p',L('同一题干配不同动作，答案随动作变化。','The same prompt can have different answers as the motion changes.'));
  text('.nm-band[data-band="3"] .nm-row p',L('选择场景，查看相关题目和重建任务。','Open a scene to explore its questions and reconstruction task.'));
  text('.nm-band a[href="#scenes"]',L('查看场景 →','Scenes →'));
  text('.mv-head p',L('同一题组共用题干，每版动画对应一个动作。','Each group pairs a single prompt with different motions.'));
  $('.nf-download')?.remove();
  text('.nf-key > div:first-child span',L('数字表示每类题量。','Labels show question counts.'));
  text('.nf-key > div:first-child span+span',L('灰色为重建。','Gray marks reconstruction.'));
  for(const row of all('.ns-line[data-ability="rebuild"]'))text('h3',L('动态重建 · 单独计分','Reconstruction · separate track'),row.previousElementSibling);
  const paths=Object.keys(window.NBSelected?.paths||{}).filter(s=>kept(NBSelected.paths[s]));
  for(const a of all('[data-two-views]')){
    if(!paths.length){a.remove();continue}
    if(!paths.includes(a.dataset.twoViews)){
      const u=new URL(a.href);u.searchParams.set('scene',paths[0]);a.href=u.href;
    }
    if(a.closest('.nb-rec-action'))a.textContent=L('双机位三维轨迹 · '+paths.length+' 题 →','Two-view tracking · '+questionN(paths.length)+' →');
  }
  observe($('#motion-trial'),()=>{
    const dialog=$('#motion-trial');
    if(dialog.dataset.key!=='B')return;
    text('.nm-index h2',L('稀疏点题','Point lights')+' · '+basic.length,dialog);
    text('.nm-index h2 + p',L('题目由 Haven Feng 设计。','Point-light trials by Haven Feng.'),dialog);
  });
})();
