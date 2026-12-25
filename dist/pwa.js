(() => {
  let pendingPrompt=null;
  const installed=()=>window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true;
  const sync=()=>document.querySelectorAll('[data-install-app]').forEach(button=>{button.disabled=installed();button.querySelector('.install-label').textContent=installed()?'Aplikacja zainstalowana':'Zainstaluj aplikację'});
  window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();pendingPrompt=event;sync()});
  window.addEventListener('appinstalled',()=>{pendingPrompt=null;sync()});
  document.addEventListener('DOMContentLoaded',()=>{
    sync();const help=document.querySelector('#install-help');
    document.querySelector('#close-install-help').onclick=()=>help.close();
    help.addEventListener('click',event=>{if(event.target===help)help.close()});
    const showHelp=()=>{
      const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
      document.querySelector('#install-instructions').textContent=ios?'Na iPhonie lub iPadzie otwórz stronę w Safari. Wybierz Udostępnij → Dodaj do ekranu początkowego.':'W Chrome otwórz menu ⋮ i wybierz „Zainstaluj Hippo Lift” lub „Dodaj do ekranu głównego”. Na komputerze możesz też użyć ikony instalacji po prawej stronie paska adresu. Jeśli tej opcji jeszcze nie ma, odśwież stronę i spróbuj ponownie. W przeglądarce wbudowanej w inną aplikację otwórz najpierw ten adres w Chrome.';
      help.showModal();
    };
    document.querySelectorAll('[data-install-app]').forEach(button=>button.onclick=async()=>{
      document.querySelector('#mobile-menu')?.close();
      if(installed())return;
      if(!pendingPrompt){showHelp();return}
      const prompt=pendingPrompt;pendingPrompt=null;
      try{await prompt.prompt();await prompt.userChoice}catch{showHelp()}finally{sync()}
    });
    if('serviceWorker' in navigator){navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'}).catch(()=>{ /* Installation help stays available if service workers are unavailable. */ })}
  });
})();
