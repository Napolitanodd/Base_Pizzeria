// Server senza dipendenze: serve il sito e riceve gli ordini per la cucina.
const http = require('http');
const fs = require('fs');
const path = require('path');
const C = require('./js/data.js');

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '127.0.0.1';
const PIN = process.env.PIN || '';
const archivio = require('./server-lib/db.js')(__dirname);
const account = require('./server-lib/account.js');
const { calcola, nomi } = require('./server-lib/statistiche.js');
const LOCALE = ['127.0.0.1', 'localhost', '::1'].includes(HOST);
if (!LOCALE && PIN.length < 8) {
  console.error('Server esposto in rete: imposta un PIN di almeno 8 caratteri.');
  process.exit(1);
}

// Freni contro gli abusi: ordini al minuto e tentativi di PIN sbagliati
const contatori = new Map();
function troppi(chiave, max, ms) {
  const ora = Date.now();
  if (contatori.size > 5000) contatori.clear();
  let c = contatori.get(chiave);
  if (!c || ora > c.fine) contatori.set(chiave, c = { n: 0, fine: ora + ms });
  return ++c.n > max;
}
const bloccato = (chiave, max) => { const c = contatori.get(chiave); return !!c && Date.now() <= c.fine && c.n >= max; };
// Dietro un proxy (hosting) l'ultimo indirizzo della lista è quello aggiunto dal proxy
// Su Render l'indirizzo vero del visitatore è in cf-connecting-ip
const cliente = req => String((process.env.RENDER && req.headers['cf-connecting-ip']) ||req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',').pop().trim();
const STATI = ['nuovo', 'in preparazione', 'pronto', 'consegnato', 'annullato'];
const TIPI = { '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg' };

const json = (res, code, body) => {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
};
const testo = (v, max) => String(v ?? '').trim().slice(0, max);
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

// Controlla l'ordine e ricalcola i prezzi: non ci si fida di quelli del browser.
function valida(b) {
  const nome = testo(b.nome, 60), tavolo = testo(b.tavolo, 30);
  if (!nome) throw new Error('Manca il nome');
  if (!Array.isArray(b.righe) || !b.righe.length || b.righe.length > 30) throw new Error('Carrello non valido');
  const righe = b.righe.map(r => {
    const qta = Number(r.qta);
    if (!has(C.impasti, r.impasto) || !Array.isArray(r.ing) || r.ing.length > 30 ||
        !r.ing.every(i => has(C.ingredienti, i)) || !Number.isInteger(qta) || qta < 1 || qta > 20)
      throw new Error('Pizza non valida');
    const pizza = C.pizze.find(p => p.id === r.pizzaId);
    const item = { pizzaId: pizza ? pizza.id : null, impasto: r.impasto, ing: r.ing, qta };
    return { ...item, nome: pizza ? pizza.nome : 'La mia pizza', unitario: C.prezzoUnitario(item) };
  });
  const totale = Math.round(righe.reduce((s, r) => s + r.unitario * r.qta, 0) * 100) / 100;
  if (!['contanti', 'carta'].includes(b.pagamento)) throw new Error('Scegli come pagare: carta o contanti');
  const pagaCon = b.pagamento === 'contanti' && b.pagaCon ? Number(b.pagaCon) : null;
  if (pagaCon !== null && !(pagaCon >= totale && pagaCon <= 1000)) throw new Error('Importo in contanti non valido');
  return {
    pagamento: b.pagamento, pagaCon,
    nome, tavolo, note: testo(b.note, 300),
    persone: Math.min(30, Math.max(1, Math.round(Number(b.persone)) || 1)),
    intolleranze: (Array.isArray(b.intolleranze) ? b.intolleranze : []).filter(a => C.allergeni.includes(a)),
    righe, totale,
  };
}

// Registrazione, accesso, profilo ed eliminazione dell'account dei clienti
async function clienti(req, res, percorso) {
  const pubblico = c => ({ nome: c.nome, email: c.email });
  const ip = cliente(req);
  if (percorso === 'account' && req.method === 'POST') {
    if (troppi('registra:' + ip, 10, 3600000)) return json(res, 429, { errore: 'Troppe registrazioni, riprova più tardi' });
    const b = await corpo(req);
    const nome = testo(b.nome, 60), email = testo(b.email, 120).toLowerCase(), password = String(b.password ?? '');
    if (!nome) return json(res, 400, { errore: 'Manca il nome' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(res, 400, { errore: 'Email non valida' });
    if (password.length < 8 || password.length > 200) return json(res, 400, { errore: 'La password deve avere almeno 8 caratteri' });
    const c = await archivio.creaCliente({ nome, email, password: await account.cifra(password) });
    return json(res, 201, { token: account.crea(c.id), cliente: pubblico(c) });
  }
  if (percorso === 'accesso' && req.method === 'POST') {
    const b = await corpo(req);
    const email = testo(b.email, 120).toLowerCase(), password = String(b.password ?? '').slice(0, 200);
    if (bloccato('login:' + ip, 20) || bloccato('login:' + email, 10)) return json(res, 429, { errore: 'Troppi tentativi, attendi 5 minuti' });
    const c = await archivio.clientePerEmail(email);
    if (!c || !await account.verifica(password, c.password)) {
      troppi('login:' + ip, 20, 300000); troppi('login:' + email, 10, 300000);
      return json(res, 401, { errore: 'Email o password errate' });
    }
    return json(res, 200, { token: account.crea(c.id), cliente: pubblico(c) });
  }
  const id = account.leggi(req);
  const c = id && await archivio.clientePerId(id);
  if (!c) return json(res, 401, { errore: 'Accedi di nuovo' });
  if (percorso === 'account' && req.method === 'GET') {
    const ordini = (await archivio.ordiniDi(c.id)).map(({ id, creato, stato, totale, righe }) => ({ id, creato, stato, totale, righe }));
    return json(res, 200, { cliente: pubblico(c), ordini });
  }
  if (percorso === 'account' && req.method === 'DELETE') {
    if (bloccato('login:' + c.email, 10)) return json(res, 429, { errore: 'Troppi tentativi, attendi 5 minuti' });
    if (!await account.verifica(String((await corpo(req)).password ?? '').slice(0, 200), c.password)) {
      troppi('login:' + c.email, 10, 300000);
      return json(res, 400, { errore: 'Password errata' });
    }
    await archivio.eliminaCliente(c.id);
    return json(res, 200, { ok: true });
  }
  return json(res, 405, { errore: 'Metodo non ammesso' });
}

const corpo = req => new Promise((ok, ko) => {
  let s = '';
  req.on('data', d => { s += d; if (s.length > 50000) { req.destroy(); ko(new Error('Troppo grande')); } });
  req.on('end', () => { try { ok(JSON.parse(s)); } catch { ko(new Error('JSON non valido')); } });
});

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x').pathname;
    const a = url.match(/^\/api\/(account|accesso)$/);
    if (a) return await clienti(req, res, a[1]);
    const m = url.match(/^\/api\/(ordini|statistiche|magazzino)(?:\/(\d{1,12}))?$/);
    if (m) {
      const [, cosa, id] = m;
      // L'unica operazione pubblica è inviare un ordine
      if (cosa === 'ordini' && !id && req.method === 'POST') {
        if (troppi('ordini:' + cliente(req), 30, 60000)) return json(res, 429, { errore: 'Troppi ordini ravvicinati, riprova tra un minuto' });
        const dati = valida(await corpo(req)), clienteId = account.leggi(req);
        return json(res, 201, await archivio.aggiungiOrdine(clienteId ? { ...dati, clienteId } : dati));
      }
      if (PIN && bloccato('pin:' + cliente(req), 10)) return json(res, 429, { errore: 'Troppi tentativi, attendi 5 minuti' });
      if (PIN && req.headers['x-pin'] !== PIN) {
        if (req.headers['x-pin']) troppi('pin:' + cliente(req), 10, 300000);
        return json(res, 401, { errore: 'PIN richiesto' });
      }
      if (cosa === 'ordini' && !id && req.method === 'GET') return json(res, 200, await archivio.aperti());
      if (cosa === 'ordini' && id && req.method === 'PATCH') {
        const { stato } = await corpo(req);
        const o = STATI.includes(stato) && await archivio.cambiaStato(Number(id), stato);
        return o ? json(res, 200, o) : json(res, 400, { errore: 'Richiesta non valida' });
      }
      if (cosa === 'statistiche' && !id && req.method === 'GET') {
        const [ordini, movimenti, registrati] = await Promise.all([archivio.tutti(), archivio.movimenti(), archivio.contaClienti()]);
        return json(res, 200, { archivio: archivio.tipo, registrati, ...calcola(ordini, movimenti) });
      }
      if (cosa === 'magazzino' && !id && req.method === 'POST') {
        const b = await corpo(req), quantita = Number(b.quantita);
        if (!has(nomi, b.ingrediente) || !Number.isFinite(quantita) || !quantita || Math.abs(quantita) > 1e7)
          return json(res, 400, { errore: 'Carico non valido' });
        await archivio.aggiungiMovimento({ ingrediente: b.ingrediente, quantita });
        return json(res, 201, { ok: true });
      }
      return json(res, 405, { errore: 'Metodo non ammesso' });
    }
    // Solo i file pubblici del sito
    const file = url === '/' ? '/index.html' : url;
    if (!/^\/(index\.html|cucina\.html|gestione\.html|sw\.js|manifest\.webmanifest|css\/[\w-]+\.css|js\/[\w-]+\.js|img\/[\w-]+\.(jpg|png))$/.test(file)) { res.writeHead(404); return res.end('Non trovato'); }
    const dati = await fs.promises.readFile(path.join(__dirname, file));
    res.writeHead(200, { 'Content-Type': TIPI[path.extname(file)] + (/\.(jpg|png)$/.test(file) ? '' : '; charset=utf-8') });
    res.end(dati);
  } catch (e) {
    if (!res.headersSent) json(res, e.status || 400, { errore: e.message });
  }
}).listen(PORT, HOST, () => console.log(`Sito: http://localhost:${PORT}  Cucina: http://localhost:${PORT}/cucina.html`));
