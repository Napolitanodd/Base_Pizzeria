(function () {
  const $ = s => document.querySelector(s);
  const el = (tag, props = {}, ...figli) => { const e = Object.assign(document.createElement(tag), props); e.append(...figli); return e; };
  const euro = n => n.toLocaleString('it-IT', { style: 'currency', currency: 'EUR' });
  const num = n => n.toLocaleString('it-IT', { maximumFractionDigits: 1 });
  const peso = g => Math.abs(g) >= 1000 ? (g / 1000).toLocaleString('it-IT', { maximumFractionDigits: 2 }) + ' kg' : num(g) + ' g';
  const data = g => g.slice(8) + '/' + g.slice(5, 7);
  let timer;

  async function api(path, opts = {}) {
    const res = await fetch(path, { ...opts, headers: { 'Content-Type': 'application/json', 'X-Pin': sessionStorage.getItem('pin') || '' } });
    if (!(res.headers.get('content-type') || '').includes('application/json')) throw new Error('questa pagina funziona solo con il server attivo');
    const body = await res.json();
    if (!res.ok) throw Object.assign(new Error(body.errore), { status: res.status });
    return body;
  }

  const numeri = (id, voci) => $(id).replaceChildren(...voci.map(([nome, valore]) =>
    el('div', { className: 'card' }, el('small', { textContent: nome }), el('strong', { textContent: valore }))));
  const tabella = (id, testa, righe) => $(id).replaceChildren(
    el('thead', {}, el('tr', {}, ...testa.map(t => el('th', { textContent: t })))),
    el('tbody', {}, ...righe.map(r => el('tr', {}, ...r.map(c => el('td', { textContent: c }))))));

  function disegna(s) {
    $('#info').textContent = s.archivio === 'database' ? 'Dati salvati nel database.'
      : 'ATTENZIONE: database non collegato. Questi dati si perdono quando il server si riavvia.';
    $('#info').className = s.archivio === 'database' ? 'ok' : 'allarme';
    numeri('#oggi', [['Clienti', num(s.oggi.clienti)], ['Ordini', num(s.oggi.ordini)], ['Pizze', num(s.oggi.pizze)],
      ['Incasso', euro(s.oggi.incasso)], ['di cui contanti', euro(s.oggi.contanti)], ['di cui carta', euro(s.oggi.carta)]]);
    numeri('#medie', [['Media clienti al giorno', num(s.medie.clientiGiorno)], ['Media incasso al giorno', euro(s.medie.incassoGiorno)],
      ['Spesa media per cliente', euro(s.medie.spesaCliente)], ['Scontrino medio', euro(s.medie.scontrino)],
      ['Clienti totali', num(s.totale.clienti)], ['Incasso totale', euro(s.totale.incasso)],
      ['Giorni con ordini', num(s.giorniAttivi)], ['Ordini annullati', num(s.annullati)], ['Account registrati', num(s.registrati)]]);
    const max = Math.max(1, ...s.ultimi.map(g => g.incasso));
    const mostra = g => { $('#dettaglio').textContent = `${data(g.giorno)}: ${euro(g.incasso)}, ${g.clienti} clienti, ${g.pizze} pizze`; };
    $('#grafico').replaceChildren(...s.ultimi.map(g => {
      const barra = el('i'); barra.style.height = (g.incasso / max * 100) + '%';
      return el('button', { type: 'button', title: `${data(g.giorno)}: ${euro(g.incasso)}`, ariaLabel: `${data(g.giorno)}: ${euro(g.incasso)}`,
        onmouseenter: () => mostra(g), onfocus: () => mostra(g), onclick: () => mostra(g) }, barra, el('span', { textContent: g.giorno.slice(8) }));
    }));
    mostra(s.ultimi.at(-1));
    tabella('#giorni', ['Giorno', 'Clienti', 'Pizze', 'Incasso'], s.ultimi.map(g => [data(g.giorno), g.clienti, g.pizze, euro(g.incasso)]));
    tabella('#top', ['Pizza', 'Quantità'], s.top.length ? s.top : [['Ancora nessun ordine', '']]);
    tabella('#clienti', ['Nome', 'Email', 'Email confermata', 'Registrato il'], s.clienti.length ? s.clienti.map(c =>
      [c.nome, c.email, c.verificata ? '✅ sì' : '❌ no', c.creato ? new Date(c.creato).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' }) : '—'])
      : [['Ancora nessun cliente registrato', '', '', '']]);
    const select = $('#carico select');
    if (!select.options.length) select.append(...s.ingredienti.map(i => new Option(i.nome, i.id)));
    // Prima quelli che stanno finendo, poi i più consumati
    const righe = [...s.ingredienti].sort((a, b) => (a.giorniRimasti ?? 1e9) - (b.giorniRimasti ?? 1e9) || b.totale - a.totale);
    tabella('#magazzino', ['Ingrediente', 'Usato oggi', 'Media al giorno', 'Usato in totale', 'In magazzino', 'Autonomia'],
      righe.map(i => [i.nome, peso(i.oggi), peso(i.mediaGiorno), peso(i.totale), i.giacenza === null ? '—' : peso(i.giacenza),
        i.giacenza !== null && i.giacenza <= 0 ? 'ESAURITO' : i.giorniRimasti === null ? '—' : (i.giorniRimasti <= 2 ? '⚠ ' : '') + i.giorniRimasti + ' giorni']));
    $('#contenuto').hidden = false;
  }

  async function aggiorna() {
    try { disegna(await api('api/statistiche')); }
    catch (e) {
      if (e.status === 401) {
        clearInterval(timer);
        window.Accesso.chiedi();
      }
      $('#info').textContent = 'Errore: ' + e.message;
      $('#info').className = 'allarme';
    }
  }

  $('#carico').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      await api('api/magazzino', { method: 'POST', body: JSON.stringify({ ingrediente: f.get('ingrediente'), quantita: Number(f.get('kg')) * 1000 }) });
      e.target.kg.value = '';
      await aggiorna();
    } catch (err) { $('#info').textContent = 'Carico non registrato: ' + err.message; $('#info').className = 'allarme'; }
  };
  timer = setInterval(aggiorna, 30000);
  aggiorna();
})();
