(() => {
  const system = matchMedia('(prefers-color-scheme: dark)');
  const apply = () => {
    const chosen = localStorage.getItem('theme');
    document.documentElement.dataset.theme = chosen ?? (system.matches ? 'dark' : 'light');
  };
  system.addEventListener('change', apply);
  apply();
})();

// Back would show the page as the last person left it, also after signing out.
addEventListener('pageshow', (event) => event.persisted && location.reload());

// Asks what every page of an office needs while the app itself is still on its way. `src/ui/api.ts` picks it up.
(() => {
  const last = localStorage.getItem('last-office');
  const office = location.pathname === '/' ? last : /^\/o\/(\d+)/.exec(location.pathname)?.[1];
  if (!office) return;
  const first = ['/api/me', '/api/offices'];
  if (office === last) first.push(`/api/offices/${office}/home`);
  window.asked = new Map(first.map((path) => [path, fetch(path)]));
})();
