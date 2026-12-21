/* Select an available default before the tracking player constructs its URL. */
(() => {
  const L=(zh,en)=>document.documentElement.lang==='zh'?zh:en;
  const scope=NBSelection(L);
  const ids=window.NBSelected?.paths||{};
  const active=Object.keys(scenes).filter(scene=>scope.included(ids[scene]));
  const u=new URL(location.href);
  const requested=u.searchParams.get('scene');
  if(!active.includes(requested)&&active.length){
    u.searchParams.set('scene',active[0]);
    history.replaceState(history.state,'',u);
  }
  window.addEventListener('DOMContentLoaded',()=>{
    const $=id=>document.getElementById(id);
    if(!active.length&&!Object.hasOwn(scenes,requested)){
      location.replace('../inventory/?lang='+document.documentElement.lang+'&build=58256fb17823'+'#skill-C3');
      return;
    }
    const choice=$('scene');
    const update=()=>{
      const scene=$('code').textContent;
      const id=ids[scene];
      for(const option of [...choice.options]){
        if(scope.included(ids[option.value]))continue;
        if(option.value!==scene)option.remove();
        else option.disabled=true;
      }
      for(const sign of [-1,1]){
        const b=$(sign<0?'prev':'next');
        const at=active.indexOf(scene);
        b.disabled=active.length<=Number(at!==-1);
        b.onclick=()=>{
          const idx=at===-1?(sign<0?active.length-1:0):(at+active.length+sign)%active.length;
          choice.value=active[idx];
          choice.dispatchEvent(new Event('change'));
        };
      }
      const tag=scope.badge(id,scope.archive||!scope.kept(id));
      tag.style.cssText='color:#ffd588;font-size:.88em;font-style:normal';
      tag.textContent=(id?id+' · ':'')+tag.textContent;
      $('prompt').prepend(tag,'　');
    };
    new MutationObserver(update).observe($('title'),{childList:true});
    update();
  },{once:true});
})();
