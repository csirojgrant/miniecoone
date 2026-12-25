// Sets light or dark before the page is drawn, so it does not flash. Loaded as a plain script for that reason.
{
  let saved = null;
  try {
    saved = localStorage.getItem('theme');
  } catch {
    // Storage can be blocked. The device setting is used instead.
  }
  const deviceIsDark = matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = saved ?? (deviceIsDark ? 'dark' : 'light');
}
