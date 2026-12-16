(function () {
  'use strict';
  const button = document.querySelector('[data-studio-offline]');
  if (!button) return;
  const locale = Math.max(0, ['en','es','da'].indexOf(document.documentElement.lang.slice(0,2)));
  const messages = [
    ['Preparing editor…','Editor saved for offline use. Save projects separately.','Offline setup failed. Try again while online.','Offline setup is unavailable in this browser.'],
    ['Preparando el editor…','Editor disponible sin conexión. Guarda los proyectos por separado.','Error de preparación. Reintenta con conexión.','Este navegador no permite preparar el editor sin conexión.'],
    ['Klargør editor…','Editoren er gemt til offlinebrug. Gem projekter separat.','Klargøring mislykkedes. Prøv igen online.','Offlineklargøring er ikke tilgængelig i denne browser.']
  ][locale];
  const status = document.createElement('span');
  status.setAttribute('role','status');
  button.after(status);
  button.addEventListener('click', async () => {
    if (!navigator.serviceWorker || !window.caches) {
      status.textContent = messages[3];
      return;
    }
    button.disabled = true;
    status.textContent = messages[0];
    try {
      const scope = location.pathname.replace(/index\.html$/, '').replace(/\/?$/, '/');
      const cache = await caches.open('ac-studio-shell-v1:' + scope);
      const response = await fetch(scope, {cache:'reload',headers:{'X-Studio-Shell-Refresh':'1'}});
      if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) throw new Error('Editor unavailable');
      const page = new DOMParser().parseFromString(await response.clone().text(),'text/html');
      const resources = [...page.querySelectorAll('script[src], link[rel="stylesheet"][href]')]
        .map(element => new URL(element.getAttribute('src') || element.getAttribute('href'), response.url))
        .filter(url => url.origin === location.origin && /^\/assets\/(js|css)\//.test(url.pathname))
        .map(url => url.href);
      const fonts = ['DejaVuSans.ttf','DejaVuSans-Bold.ttf','DejaVuSerif.ttf','DejaVuSerif-Bold.ttf',
        'BricolageGrotesque-Text.ttf','BricolageGrotesque-Display.ttf'].map(name => '/assets/fonts/studio/' + name);
      await cache.addAll([...new Set([...resources, ...fonts, '/assets/js/creative-studio/procedural-audio-worker.js?v=20261207',
        '/assets/creative-studio/motion/parrot-atlas.png',
        '/assets/creative-studio/asset-packs/sand-dunes.svg','/assets/creative-studio/asset-packs/tidal-contours.svg'])]
        .map(url => new Request(url,{cache:'reload',headers:{'X-Studio-Shell-Refresh':'1'}})));
      await cache.put(scope,response);
      const registration = await navigator.serviceWorker.register(scope + 'offline-worker.js', {scope});
      const worker = registration.installing || registration.waiting || registration.active;
      if (!worker) throw new Error('Worker missing');
      if (worker.state !== 'activated') await new Promise((resolve,reject) => {
        const check = () => {
          if (!['activated','redundant'].includes(worker.state)) return;
          worker.removeEventListener('statechange',check);
          if (worker.state === 'activated') resolve();
          else reject(new Error('Worker unavailable'));
        };
        worker.addEventListener('statechange',check);
        check();
      });
      status.textContent = messages[1];
    } catch {
      status.textContent = messages[2];
    } finally {
      button.disabled = false;
    }
  });
})();
