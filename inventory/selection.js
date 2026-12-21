/* The public selection is an allowlist. Missing IDs never enter the screened set. */
window.NBSelection = (L, directID) => {
  const selected = window.NBSelected;
  const tiers = ['L', 'M', 'H', 'X', 'R'];
  const ready = tiers.every(k => Array.isArray(selected?.[k]));
  const ids = new Set(ready ? tiers.flatMap(k => selected[k].flat()) : []);
  const kept = id => ids.has(id);
  const clips = tier => (tier ? [tier] : ['L','H']).flatMap(k=>ready ? selected[k].flat().filter(id=>id.startsWith('MX')) : []);
  const editionURL = (original, hash = location.hash) => {
    const u = new URL(location.href);
    if (original) u.searchParams.set('set', 'original');
    else u.searchParams.delete('set');
    u.hash = hash;
    return u.href;
  };
  const original = new URLSearchParams(location.search).get('set') === 'original';
  const archive = original || (!!directID && !kept(directID));
  if (archive && !original) history.replaceState(history.state, '', editionURL(true));
  const suffix = archive ? '&set=original' : '';
  const included = id => archive || kept(id);
  const state = (id, long = false) => !ready ? L('状态未知','Status unavailable') :
    kept(id) ? L('保留','Included') : long ? L('已退出当前版本','Removed from current set') : L('已退出','Removed');
  const badge = (id, full = false) => {
    const tag = document.createElement('em');
    tag.className = 'nb-status' + (kept(id) ? '' : ' nb-withheld');
    if(full)tag.style.whiteSpace='normal';
    tag.textContent = (full && kept(id) ? L('历史题号 · ','Historical ID · ') : '') + state(id, full);
    return tag;
  };
  const mount = (node, currentHash = location.hash) => {
    node.classList.add('nb-switch');
    const label = document.createElement('span');
    label.style.cssText = 'padding:3px 7px;color:#495b75';
    label.textContent = archive ? L('历史题号 · 含已退出','History · includes removed IDs') : L('当前题库','Current set');
    node.replaceChildren(label);
    if (archive) {
      node.style.flexWrap = 'wrap';
      node.style.maxWidth = '100%';
      const link = document.createElement('a');
      link.textContent = L('返回当前题库','Back to current set');
      link.href = editionURL(false, currentHash);
      label.title = L('部分素材和题面已更新，不能用于复现旧版评测。','Some clips and prompts have changed. This view cannot reproduce previous evaluations.');
      node.append(link);
    }
    if (!ready) {
      const warning = document.createElement('small');
      warning.textContent = L('筛选清单未载入','Selection unavailable');
      node.append(warning);
    }
  };
  // Both the standalone and embedded players use the existing visit protocol.
  const viewer = (doc,box,visit) => {
    const $ = selector => doc.querySelector(selector);
    const qID = n => 'Q'+String(n).padStart(3,'0');
    const key=$('#dialog-title .v-count');
    if(!key || key.dataset.selection)return;
    const no=Number(key.textContent);
    const q=NoisyData.items[no-1];
    if(!q)return;
    key.dataset.selection='1';
    const id=window.NBSelected?.aliases?.[qID(no)] || qID(no);
    {
      const note=badge(id,archive||!kept(id));
      note.style.cssText='font-style:normal;font-weight:600;color:'+(kept(id)?'#26604f':'#975006');
      $('.view-head .subtitle').prepend(note,' · ');
    }
    if(archive)return;
    const panel=$('#viewer');
    // Shift + Left/Right is the native player's other question navigation.
    if(!panel.dataset.navigation){
      panel.dataset.navigation='screened';
      panel.addEventListener('keydown',e=>{
        if(!e.shiftKey||e.altKey||e.ctrlKey||e.metaKey||e.target.matches('select,textarea,input:not([type=range])'))return;
        if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
        e.preventDefault();e.stopPropagation();
        const dir=e.key==='ArrowLeft'?'prev':'next';
        $('[data-do="'+dir+'"]')?.click();
      },true);
    }
    const matches=other=>box==='all'?true:box==='scene'?other.scene===q.scene:
      box==='p1'||box==='p2'?other.phase===Number(box[1]):other.group===q.group;
    const pool=NoisyData.items.filter(other=>kept(qID(other.no))&&matches(other));
    for(const direction of ['next','prev']){
      const b=$('[data-do="'+direction+'"]');
      if(!b)continue;
      const target=direction==='next'?pool.find(it=>it.no>no):pool.findLast(it=>it.no<no);
      b.disabled=!target;
      if(target)b.addEventListener('click',e=>{
        e.preventDefault();e.stopPropagation();
        visit(target.no);
      });
    }
  };
  return {archive, included, kept, clips, state, badge, mount, viewer, editionURL, suffix, ready,
    groups: k => ready ? selected[k].length : 0,
    count: k => ready ? selected[k].flat().length : 0,
    skeleton: archive ? 30 : ready ? selected.S : 0
  };
};
