document.addEventListener('DOMContentLoaded', () => {
  const menu = document.querySelector('#mobile-menu');
  const more = document.querySelector('#mobile-more');
  const theme = document.querySelector('#mobile-theme');
  const openMenu = () => { menu.showModal(); more.setAttribute('aria-expanded', 'true'); };
  more.onclick = openMenu;
  document.querySelector('#close-mobile-menu').onclick = () => menu.close();
  menu.addEventListener('click', event => { if (event.target === menu) menu.close(); });
  menu.addEventListener('close', () => more.setAttribute('aria-expanded', 'false'));
  menu.querySelectorAll('[data-mobile-view]').forEach(button => {
    button.onclick = () => { menu.close(); document.querySelector(`nav [data-view="${button.dataset.mobileView}"]`).click(); };
  });
  document.querySelector('#mobile-home').onclick = () => document.querySelector('nav [data-view="home"]').click();
  const account = () => { menu.close(); document.querySelector('#account').click(); };
  document.querySelector('#mobile-account').onclick = account;
  document.querySelector('#menu-account').onclick = account;
  const syncTheme = () => {
    const dark = document.documentElement.dataset.theme === 'dark';
    theme.setAttribute('aria-checked', String(dark));
    theme.querySelector('.theme-icon').textContent = dark ? '☾' : '☀';
  };
  theme.onclick = () => { document.querySelector('#theme-toggle').click(); syncTheme(); };
  new MutationObserver(syncTheme).observe(document.documentElement, { attributes:true,attributeFilter:['data-theme'] });
  syncTheme();
  const syncNavigation = () => {
    const view = document.body.dataset.view;
    more.classList.toggle('active', ['history','exercises'].includes(view));
    document.querySelectorAll('nav [data-view]').forEach(button => {
      if (button.dataset.view === view) button.setAttribute('aria-current','page'); else button.removeAttribute('aria-current');
    });
    menu.querySelectorAll('[data-mobile-view]').forEach(button => {
      if (button.dataset.mobileView === view) button.setAttribute('aria-current','page'); else button.removeAttribute('aria-current');
    });
  };
  new MutationObserver(syncNavigation).observe(document.body,{attributes:true,attributeFilter:['data-view']});
  syncNavigation();
});

document.addEventListener('DOMContentLoaded', () => {
  document.querySelector('#mobile-start-training').onclick = () => document.querySelector('nav [data-view="training"]').click();
});
