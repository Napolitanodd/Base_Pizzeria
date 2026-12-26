// Server senza dipendenze: serve il sito e riceve gli ordini per la cucina.
const http = require('http');
const fs = require('fs');
const path = require('path');
const C = require('./js/data.js');

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '127.0.0.1';
const PIN = process.env.PIN || '';
const FILE = path.join(__dirname, 'ordini.json');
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
// Dietro un proxy (hosting) l'ultimo indirizzo della lista è quello aggiunto dal proxy
const cliente = req => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',').pop().trim();
const STATI = ['nuovo', 'in preparazione', 'pronto', 'consegnato'];
const TIPI = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg' };

let ordini = [];
try { ordini = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch {}
const salva = () => fs.writeFileSync(FILE, JSON.stringify(ordini, null, 2));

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
    intolleranze: (Array.isArray(b.intolleranze) ? b.intolleranze : []).filter(a => C.allergeni.includes(a)),
    righe, totale,
  };
}

const corpo = req => new Promise((ok, ko) => {
  let s = '';
  req.on('data', d => { s += d; if (s.length > 50000) { req.destroy(); ko(new Error('Troppo grande')); } });
  req.on('end', () => { try { ok(JSON.parse(s)); } catch { ko(new Error('JSON non valido')); } });
});

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x').pathname;
    const m = url.match(/^\/api\/ordini(?:\/(\d+))?$/);
    if (m) {
      if (req.method === 'POST' && !m[1]) {
        if (troppi('ordini:' + cliente(req), 30, 60000)) return json(res, 429, { errore: 'Troppi ordini ravvicinati, riprova tra un minuto' });
        if (ordini.length >= 500) ordini = ordini.filter(x => x.stato !== 'consegnato');
        if (ordini.length >= 500) return json(res, 503, { errore: 'Coda piena, avvisa il personale' });
        const o = { ...valida(await corpo(req)), id: ordini.reduce((n, x) => Math.max(n, x.id), 0) + 1, stato: 'nuovo', creato: Date.now() };
        ordini.push(o); salva();
        return json(res, 201, o);
      }
      if (PIN && req.headers['x-pin'] !== PIN) {
        if (req.headers['x-pin'] && troppi('pin:' + cliente(req), 10, 300000)) return json(res, 429, { errore: 'Troppi tentativi, attendi 5 minuti' });
        return json(res, 401, { errore: 'PIN richiesto' });
      }
      if (req.method === 'GET' && !m[1]) return json(res, 200, ordini);
      if (req.method === 'PATCH' && m[1]) {
        const o = ordini.find(x => x.id === Number(m[1]));
        const { stato } = await corpo(req);
        if (!o || !STATI.includes(stato)) return json(res, 400, { errore: 'Richiesta non valida' });
        o.stato = stato; salva();
        return json(res, 200, o);
      }
      return json(res, 405, { errore: 'Metodo non ammesso' });
    }
    // Solo i file pubblici del sito
    const file = url === '/' ? '/index.html' : url;
    if (!/^\/(index\.html|cucina\.html|css\/[\w-]+\.css|js\/[\w-]+\.js|img\/[\w-]+\.jpg)$/.test(file)) { res.writeHead(404); return res.end('Non trovato'); }
    const dati = await fs.promises.readFile(path.join(__dirname, file));
    res.writeHead(200, { 'Content-Type': TIPI[path.extname(file)] + (file.endsWith('.jpg') ? '' : '; charset=utf-8') });
    res.end(dati);
  } catch (e) {
    if (!res.headersSent) json(res, 400, { errore: e.message });
  }
}).listen(PORT, HOST, () => console.log(`Sito: http://localhost:${PORT}  Cucina: http://localhost:${PORT}/cucina.html`));
