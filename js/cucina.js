(function () {
  const C = window.Catalogo;
  const el = (tag, props = {}, ...figli) => { const e = Object.assign(document.createElement(tag), props); e.append(...figli.filter(Boolean)); return e; };
  const euro = n => Number(n).toFixed(2).replace('.', ',') + ' €';
  const prossimo = { nuovo: ['in preparazione', 'Inizia'], 'in preparazione': ['pronto', 'Pronto'], pronto: ['consegnato', 'Consegnato'] };
  const info = document.querySelector('#info');
  let ultimo = '';

  async function aggiorna() {
    try {
      const ordini = (await window.Ordini.lista()).filter(o => !['consegnato', 'annullato'].includes(o.stato));
      info.textContent = (window.Ordini.demo ? 'Modalità demo (solo questo browser). ' : '') + (ordini.length ? `${ordini.length} ordini aperti` : 'Nessun ordine in attesa.');
      const firma = JSON.stringify(ordini.map(o => [o.id, o.stato]));
      if (firma === ultimo) return;
      ultimo = firma;
      document.querySelector('#ordini').replaceChildren(...ordini.map(o => el('article', { className: 'card' },
        el('h3', { textContent: `n. ${o.id} · ${o.tavolo ? 'Tavolo ' + o.tavolo : 'Asporto'}` }),
        el('small', { textContent: `${o.nome} · ${new Date(o.creato).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })} · ${o.stato}` }),
        o.intolleranze?.length ? el('p', { className: 'allarme', textContent: 'INTOLLERANZE: ' + o.intolleranze.join(', ') }) : null,
        ...o.righe.map(r => {
          const originale = C.pizze.find(p => p.id === r.pizzaId);
          const tolti = originale ? originale.ing.filter(i => !r.ing.includes(i)) : [];
          return el('div', { className: 'voce' },
            el('b', { textContent: `${r.qta}× ${r.nome}` }),
            el('span', { textContent: 'Impasto: ' + C.impasti[r.impasto].nome }),
            el('small', { textContent: r.ing.map(i => C.ingredienti[i].nome).join(', ') || 'Senza condimenti' }),
            tolti.length ? el('small', { className: 'allarme', textContent: 'SENZA: ' + tolti.map(i => C.ingredienti[i].nome).join(', ') }) : null);
        }),
        o.note ? el('p', { textContent: 'Note: ' + o.note }) : null,
        o.pagamento ? el('p', { className: 'pagamento', textContent: `Da incassare ${euro(o.totale)} · ` + (o.pagamento === 'carta' ? 'CARTA (POS)' :
          'CONTANTI' + (o.pagaCon ? ` · paga con ${euro(Number(o.pagaCon))}, resto ${euro(o.pagaCon - o.totale)}` : '')) }) : null,
        el('button', { className: 'btn', textContent: prossimo[o.stato][1],
          onclick: async () => { await window.Ordini.stato(o.id, prossimo[o.stato][0]); aggiorna(); } }),
        // Due tocchi per annullare: gli ordini annullati non contano negli incassi
        el('button', { textContent: 'Annulla ordine', onclick: async e => {
          if (e.target.dataset.sicuro) { await window.Ordini.stato(o.id, 'annullato'); return aggiorna(); }
          e.target.dataset.sicuro = '1'; e.target.textContent = 'Tocca di nuovo per annullare';
        } }))));
    } catch (e) {
      if (e.status === 401) {
        clearInterval(timer);
        const pin = prompt('PIN della cucina');
        if (pin) { sessionStorage.setItem('pin', pin); location.reload(); }
      }
      info.textContent = 'Errore: ' + e.message;
    }
  }
  const timer = setInterval(aggiorna, 3000);
  aggiorna();
})();
