(() => {
  const projectId = document.querySelector('meta[name="bnb-clarity-id"]')?.content || '';
  if (!/^[a-z0-9]{6,20}$/.test(projectId)) return;
  const scriptId = 'bnb-microsoft-clarity';
  let isLoaded = false;

  window.loadMicrosoftClarity = function loadMicrosoftClarity(analyticsAllowed) {
    if (
      !analyticsAllowed
      || isLoaded
      || window.location.pathname.startsWith('/admin')
    ) return;
    if (document.getElementById(scriptId)) {
      isLoaded = true;
      return;
    }
    isLoaded = true;

    (function (c, l, a, r, i, t, y) {
      c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
      t = l.createElement(r);
      t.id = scriptId;
      t.async = 1;
      t.src = `https://www.clarity.ms/tag/${i}`;
      y = l.getElementsByTagName(r)[0];
      y.parentNode.insertBefore(t, y);
    })(window, document, 'clarity', 'script', projectId);

    window.clarity('consent', true);
  };
})();
