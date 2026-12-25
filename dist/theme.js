(() => {
  const root = document.documentElement;
  const storageKey = 'hippo-lift-theme';
  let theme = 'light';
  try { if (localStorage.getItem(storageKey) === 'dark') theme = 'dark'; } catch {}
  const apply = value => {
    theme = value;
    root.dataset.theme = value;
    root.style.colorScheme = value;
    const button = document.querySelector('#theme-toggle');
    if (button) {
      button.setAttribute('aria-checked', String(value === 'dark'));
      button.querySelector('.theme-icon').textContent = value === 'dark' ? '☾' : '☀';
    }
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', value === 'dark' ? '#19171f' : '#faf9f6');
  };
  apply(theme);
  document.addEventListener('DOMContentLoaded', () => {
    apply(theme);
    document.querySelector('#theme-toggle').onclick = () => {
      apply(theme === 'dark' ? 'light' : 'dark');
      try { localStorage.setItem(storageKey, theme); } catch {}
    };
  });
  window.addEventListener('storage', event => {
    if (event.key === storageKey) apply(event.newValue === 'dark' ? 'dark' : 'light');
  });
})();
