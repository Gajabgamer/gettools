// Runs before the stylesheet and app entry, including on slow connections.
(() => {
  const html = document.documentElement;
  try {
    const mode = localStorage.getItem('theme');
    if (mode === 'dark' || mode === 'light') html.style.colorScheme = mode;
  } catch {
    /* The system theme also works with storage disabled. */
  }
  const recover = () => {
    if (!document.querySelector('#root > .gt-boot')) return;
    html.classList.add('gt-failed');
  };
  window.addEventListener(
    'error',
    (event) => {
      if (
        event.target instanceof HTMLScriptElement &&
        event.target.type === 'module'
      )
        recover();
    },
    true
  );
  setTimeout(recover, 12000);
})();
