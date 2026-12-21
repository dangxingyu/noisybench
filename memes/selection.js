/* Keep the public ID for each clip. Removed IDs are only reachable via history. */
window.NBClipSet=(()=>{
  const scope=NBSelection((zh,en)=>document.documentElement.lang.startsWith('zh')?zh:en);
  const requested=(new URLSearchParams(location.search).get('clip')||'').toUpperCase();
  const ref=requested.slice(0,4);
  const low=new Set(scope.clips('L')),high=new Set(scope.clips('H'));
  const current=DECK.map(c=>({...c,questions:c.questions.filter(q=>low.has(q.label)||high.has(q.label))}))
    .filter(c=>c.questions.length);
  const retired=DECK.some(c=>c.questions.some(q=>q.label===requested&&!scope.kept(q.label)));
  const archive=scope.archive||retired||(DECK.some(c=>c.ref===ref)&&!current.some(c=>c.ref===ref));
  if(!archive)DECK.splice(0,DECK.length,...current);
  if(archive&&!scope.archive)history.replaceState(history.state,'',scope.editionURL(true));
  return {ref,archive,high,kept:scope.kept,state:scope.state};
})();
