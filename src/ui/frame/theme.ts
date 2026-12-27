export const theme = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

/** Choosing what the system has anyway follows the system again. */
export function switchTheme() {
  const next = theme() === 'dark' ? 'light' : 'dark';
  const system = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  if (next === system) localStorage.removeItem('theme');
  else localStorage.setItem('theme', next);
  document.documentElement.dataset.theme = next;
}
