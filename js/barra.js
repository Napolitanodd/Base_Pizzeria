/* Barra dell'app con le tre sezioni, installazione sul telefono. */
(function () {
  const sezioni = [['index.html', '🍕', 'Ordina'], ['cucina.html', '👨‍🍳', 'Cucina'], ['gestione.html', '📊', 'Gestione']];
  const qui = location.pathname.split('/').pop() || 'index.html';
  const barra = document.createElement('nav');
  barra.className = 'barra-app';
  barra.setAttribute('aria-label', 'Sezioni');
  for (const [file, icona, nome] of sezioni) {
    const a = document.createElement('a');
    a.href = file;
    if (file === qui) a.setAttribute('aria-current', 'page');
    const i = document.createElement('span'); i.textContent = icona; i.setAttribute('aria-hidden', 'true');
    a.append(i, nome + (file === 'index.html' ? '' : ' 🔒'));
    barra.append(a);
  }
  document.body.append(barra);

  if (!location.protocol.startsWith('http')) return;
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

  const giaInstallata = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const posto = document.querySelector('.intro');
  if (giaInstallata || !posto) return;
  const bottone = document.createElement('button');
  bottone.type = 'button'; bottone.className = 'btn chiaro'; bottone.textContent = '📲 Installa l\'app';
  const aiuto = document.createElement('p'); aiuto.setAttribute('role', 'status');
  let invito = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); invito = e; });
  bottone.onclick = async () => {
    if (invito) { invito.prompt(); await invito.userChoice; invito = null; return; }
    aiuto.textContent = /iphone|ipad|ipod/i.test(navigator.userAgent)
      ? 'Su iPhone: apri il sito con Safari, tocca Condividi e poi "Aggiungi alla schermata Home".'
      : 'Apri il menu del browser (⋮) e scegli "Installa app" o "Aggiungi a schermata Home".';
  };
  posto.append(bottone, aiuto);
})();
