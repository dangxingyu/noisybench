/* The benchmark home manages the embedded player. Direct player links use the same rules. */
(() => {
  if (window !== parent) return;
  const scope = NBSelection((zh,en) => document.documentElement.lang === 'zh' ? zh : en);
  const box = new URLSearchParams(location.search).get('box');
  const visit = item => {
    if (location.protocol === 'file:') {
      const u = new URL(location.href);
      u.searchParams.set('n',item);
      location.replace(u);
    } else window.postMessage({nb:'visit',item,box},location.origin);
  };
  const refresh = () => scope.viewer(document,box,visit);
  new MutationObserver(refresh).observe(document.getElementById('viewer'),{childList:true});
  refresh();
})();
