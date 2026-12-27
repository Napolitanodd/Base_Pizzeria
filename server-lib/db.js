/* Archivio di ordini e magazzino.
   Con SUPABASE_URL e SUPABASE_SECRET_KEY i dati stanno nel database (restano nel tempo);
   senza, in file locali (sul piano gratuito di un hosting si perdono a ogni riavvio). */
const fs = require('fs');
const path = require('path');

const URL_DB = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const KEY = process.env.SUPABASE_SECRET_KEY || '';
const APERTI = ['nuovo', 'in preparazione', 'pronto'];

function suSupabase() {
  async function rest(pathname, { method = 'GET', body, headers = {} } = {}) {
    const auth = { apikey: KEY };
    if (KEY.startsWith('eyJ')) auth.Authorization = 'Bearer ' + KEY; // chiavi di vecchio tipo
    const res = await fetch(`${URL_DB}/rest/v1/${pathname}`, {
      method, headers: { ...auth, 'Content-Type': 'application/json', ...headers },
      body: body && JSON.stringify(body), signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      console.error('Database:', res.status, await res.text());
      throw Object.assign(new Error('Database non raggiungibile, avvisa il personale'), { status: 503 });
    }
    return res.json();
  }
  const ordine = r => ({ ...r.dati, id: r.id, stato: r.stato, creato: Date.parse(r.creato) });
  // Il database restituisce al massimo 1000 righe per volta
  async function tutte(query) {
    const out = [];
    for (let da = 0; ; da += 1000) {
      const pagina = await rest(`${query}&limit=1000&offset=${da}`);
      out.push(...pagina);
      if (pagina.length < 1000) return out;
    }
  }
  const ritorna = { Prefer: 'return=representation' };
  return {
    tipo: 'database',
    async aggiungiOrdine(dati) {
      const [r] = await rest('nexora_ordini', { method: 'POST', body: { dati, stato: 'nuovo' }, headers: ritorna });
      return ordine(r);
    },
    async aperti() {
      const lista = APERTI.map(s => `"${s}"`).join(',');
      return (await tutte(`nexora_ordini?select=*&order=id&stato=in.(${encodeURIComponent(lista)})`)).map(ordine);
    },
    async cambiaStato(id, stato) {
      const [r] = await rest(`nexora_ordini?id=eq.${id}`, { method: 'PATCH', body: { stato }, headers: ritorna });
      return r ? ordine(r) : null;
    },
    async tutti() { return (await tutte('nexora_ordini?select=*&order=id')).map(ordine); },
    async movimenti() {
      return (await tutte('nexora_magazzino?select=*&order=id')).map(r => ({ ingrediente: r.ingrediente, quantita: Number(r.quantita), creato: Date.parse(r.creato) }));
    },
    async aggiungiMovimento(m) { await rest('nexora_magazzino', { method: 'POST', body: m, headers: ritorna }); },
  };
}

function suFile(cartella) {
  const apri = nome => {
    const file = path.join(cartella, nome);
    let dati = [];
    try { dati = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    return { dati, salva: () => fs.writeFileSync(file, JSON.stringify(dati, null, 2)) };
  };
  const ordini = apri('ordini.json'), magazzino = apri('magazzino.json');
  return {
    tipo: 'file',
    async aggiungiOrdine(dati) {
      const o = { ...dati, id: ordini.dati.reduce((n, x) => Math.max(n, x.id), 0) + 1, stato: 'nuovo', creato: Date.now() };
      ordini.dati.push(o); ordini.salva();
      return o;
    },
    async aperti() { return ordini.dati.filter(o => APERTI.includes(o.stato)); },
    async cambiaStato(id, stato) {
      const o = ordini.dati.find(x => x.id === id);
      if (o) { o.stato = stato; ordini.salva(); }
      return o || null;
    },
    async tutti() { return ordini.dati; },
    async movimenti() { return magazzino.dati; },
    async aggiungiMovimento(m) { magazzino.dati.push({ ...m, creato: Date.now() }); magazzino.salva(); },
  };
}

module.exports = cartella => (URL_DB && KEY ? suSupabase() : suFile(cartella));
