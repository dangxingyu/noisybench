window.NBClipSet=(()=>{
  const requested=(new URLSearchParams(location.search).get('clip')||'').toUpperCase();
  const ref=requested.slice(0,4);
  const labels=new Set(DECK.map(c=>c.questions[0].label));
  const high=new Set(DECK.filter(c=>c.detailed).map(c=>c.questions[0].label));
  return {ref,archive:false,high,kept:q=>labels.has(q),state:()=>''};
})();
