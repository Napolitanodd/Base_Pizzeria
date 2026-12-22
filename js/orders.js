/* Invio e lettura ordini. Con `node server.js` usa il server (ordini condivisi fra
   dispositivi); aprendo i file direttamente usa localStorage (modalità demo). */
window.Ordini = (function () {
  const KEY = 'pizzeria-ordini';
  const online = location.protocol.startsWith('http');
  let demo = !online;
  let memoria = [];
  const leggi = () => { try { return JSON.parse(localStorage.getItem(KEY)) || memoria; } catch { return memoria; } };
  const scrivi = o => { memoria = o; try { localStorage.setItem(KEY, JSON.stringify(o)); } catch {} };

  async function api(path, opts = {}) {
    let pin = '';
    try { pin = sessionStorage.getItem('pin') || ''; } catch {}
    const res = await fetch(path, { ...opts, headers: { 'Content-Type': 'application/json', 'X-Pin': pin } });
    // Hosting statico (es. GitHub Pages): l'API non esiste
    if (!(res.headers.get('content-type') || '').includes('application/json')) { demo = true; return null; }
    const body = await res.json();
    if (!res.ok) throw Object.assign(new Error(body.errore || 'Errore'), { status: res.status });
    return body;
  }

  return {
    get demo() { return demo; },
    async invia(ordine) {
      if (!demo) { const r = await api('api/ordini', { method: 'POST', body: JSON.stringify(ordine) }); if (r) return r; }
      const tutti = leggi();
      const nuovo = { ...ordine, id: tutti.reduce((m, o) => Math.max(m, o.id), 0) + 1, stato: 'nuovo', creato: Date.now() };
      scrivi([...tutti, nuovo]);
      return nuovo;
    },
    async lista() {
      if (!demo) { const r = await api('api/ordini'); if (r) return r; }
      return leggi();
    },
    async stato(id, stato) {
      if (!demo) { const r = await api('api/ordini/' + id, { method: 'PATCH', body: JSON.stringify({ stato }) }); if (r) return r; }
      scrivi(leggi().map(o => o.id === id ? { ...o, stato } : o));
    },
  };
})();
