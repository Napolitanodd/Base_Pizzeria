const C = require('../js/data.js');
const R = require('./ricette.js');

const giorno = ms => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(ms);
const arrot = n => Math.round(n * 100) / 100;
const nomi = Object.fromEntries([...Object.entries(R.nomiBase), ...Object.keys(R.condimenti).map(id => [id, C.ingredienti[id].nome])]);

function consumo(ordine) {
  const out = {};
  const usa = (id, g) => { out[id] = (out[id] || 0) + g; };
  for (const r of ordine.righe) {
    for (const [id, g] of Object.entries(R.impasti[r.impasto] || {})) usa(id, g * r.qta);
    for (const id of r.ing) usa(id, (R.condimenti[id] || 0) * r.qta);
  }
  return out;
}

function calcola(tutti, movimenti, ora = Date.now()) {
  const ordini = tutti.filter(o => o.stato !== 'annullato');
  const oggi = giorno(ora);
  const vuoto = () => ({ ordini: 0, clienti: 0, incasso: 0, pizze: 0, contanti: 0, carta: 0 });
  const totale = vuoto(), giorni = {}, pizze = {}, usato = {}, usatoOggi = {};

  for (const o of ordini) {
    const g = giorno(o.creato);
    const n = o.righe.reduce((s, r) => s + r.qta, 0);
    for (const t of [totale, giorni[g] ||= vuoto()]) {
      t.ordini++; t.clienti += o.persone || 1; t.incasso += o.totale; t.pizze += n;
      if (o.pagamento === 'carta' || o.pagamento === 'contanti') t[o.pagamento] += o.totale;
    }
    o.righe.forEach(r => { pizze[r.nome] = (pizze[r.nome] || 0) + r.qta; });
    for (const [id, q] of Object.entries(consumo(o))) {
      usato[id] = (usato[id] || 0) + q;
      if (g === oggi) usatoOggi[id] = (usatoOggi[id] || 0) + q;
    }
  }

  // Le medie si calcolano sui giorni in cui c'è stato almeno un ordine
  const attivi = Object.keys(giorni).length || 1;
  const medie = {
    clientiGiorno: arrot(totale.clienti / attivi),
    incassoGiorno: arrot(totale.incasso / attivi),
    spesaCliente: arrot(totale.incasso / (totale.clienti || 1)),
    scontrino: arrot(totale.incasso / (totale.ordini || 1)),
  };

  const ultimi = [];
  const mezzogiorno = Date.parse(oggi + 'T12:00:00Z'); // evita salti con l'ora legale
  for (let i = 13; i >= 0; i--) {
    const g = giorno(mezzogiorno - i * 864e5);
    ultimi.push({ giorno: g, ...(giorni[g] || vuoto()) });
  }

  // Giacenza = carichi - consumi avvenuti dopo il primo carico di quell'ingrediente
  const ingredienti = Object.keys(nomi).map(id => {
    const carichi = movimenti.filter(m => m.ingrediente === id);
    let giacenza = null;
    if (carichi.length) {
      const inizio = Math.min(...carichi.map(m => m.creato));
      giacenza = carichi.reduce((s, m) => s + m.quantita, 0) -
        ordini.filter(o => o.creato >= inizio).reduce((s, o) => s + (consumo(o)[id] || 0), 0);
    }
    const media = (usato[id] || 0) / attivi;
    return { id, nome: nomi[id], totale: arrot(usato[id] || 0), oggi: arrot(usatoOggi[id] || 0), mediaGiorno: arrot(media),
      giacenza: giacenza === null ? null : arrot(giacenza),
      giorniRimasti: giacenza === null || !media ? null : Math.max(0, Math.floor(giacenza / media)) };
  });

  return { totale, oggi: giorni[oggi] || vuoto(), giorniAttivi: Object.keys(giorni).length, medie, ultimi, ingredienti,
    top: Object.entries(pizze).sort((a, b) => b[1] - a[1]).slice(0, 8),
    annullati: tutti.length - ordini.length };
}

module.exports = { calcola, consumo, nomi };
