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
const posta = require('./server-lib/email.js');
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
const TIPI = { '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg' };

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
  const intolleranze = (Array.isArray(b.intolleranze) ? b.intolleranze : []).filter(a => C.allergeni.includes(a));
  if (intolleranze.length && !b.consenso) throw new Error('Serve il consenso per comunicare le intolleranze alla cucina');
  return {
    pagamento: b.pagamento, pagaCon,
    nome, tavolo, note: testo(b.note, 300),
    persone: Math.min(30, Math.max(1, Math.round(Number(b.persone)) || 1)),
    intolleranze,
    righe, totale,
  };
}

// Indirizzo usato nei link delle email: mai preso dalla richiesta del browser
const BASE = (process.env.BASE_URL || process.env.RENDER_EXTERNAL_URL || `http://localhost:${PORT}`).replace(/\/+$/, '');
const pubblico = c => ({ nome: c.nome, email: c.email });
const sessione = c => ({ token: account.crea(c), cliente: pubblico(c) });

// Il cliente di un gettone, se è ancora valido per la sua password attuale
async function daGettone(gettone, scopo) {
  const t = account.leggi(gettone, scopo);
  const c = t && await archivio.clientePerId(t.id);
  return c && account.legame(c) === t.v ? c : null;
}

// Al massimo 3 email l'ora per indirizzo, per non riempire la casella di nessuno
const puoScrivere = indirizzo => !troppi('posta:' + indirizzo, 3, 3600000);
const mandaVerifica = c => posta.invia(c.email, 'Conferma la tua email',
  `Per attivare il tuo account DEMO NEXORA apri questo link (vale 24 ore):\n\n${BASE}/#verifica=${account.crea(c, 'verifica', 24)}\n\nSe non ti sei registrato tu, ignora questa email.`);

// Account dei clienti: registrazione, verifica, accesso, recupero, profilo ed eliminazione
async function clienti(req, res, percorso) {
  const ip = cliente(req);
  const nuovaPassword = p => p.length >= 8 && p.length <= 200;
  const emailDi = b => testo(b.email, 120).toLowerCase();
  const controlla = () => json(res, 201, { daVerificare: true });

  if (percorso === 'account' && req.method === 'POST') {
    if (troppi('registra:' + ip, 10, 3600000)) return json(res, 429, { errore: 'Troppe registrazioni, riprova più tardi' });
    const b = await corpo(req);
    const nome = testo(b.nome, 60), email = emailDi(b), password = String(b.password ?? '');
    if (!nome) return json(res, 400, { errore: 'Manca il nome' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(res, 400, { errore: 'Email non valida' });
    if (!nuovaPassword(password)) return json(res, 400, { errore: 'La password deve avere almeno 8 caratteri' });
    const dati = { nome, email, password: await account.cifra(password) };
    if (!posta.attiva) return json(res, 201, sessione(await archivio.creaCliente(dati)));
    if (!puoScrivere(email)) return json(res, 429, { errore: 'Ti abbiamo già scritto, controlla la posta o riprova tra un\'ora' });
    const esistente = await archivio.clientePerEmail(email);
    // Stessa risposta in ogni caso: non si rivela chi ha un account
    if (esistente?.verificata) {
      await posta.invia(email, 'Hai già un account', `Hai già un account DEMO NEXORA. Entra da ${BASE} oppure usa "Password dimenticata?".`);
      return controlla();
    }
    await mandaVerifica(esistente ? await archivio.aggiornaCliente(esistente.id, dati) : await archivio.creaCliente(dati));
    return controlla();
  }

  if (percorso === 'accesso' && req.method === 'POST') {
    const b = await corpo(req);
    const email = emailDi(b), password = String(b.password ?? '').slice(0, 200);
    if (bloccato('login:' + ip, 20) || bloccato('login:' + email, 10)) return json(res, 429, { errore: 'Troppi tentativi, attendi 5 minuti' });
    const c = await archivio.clientePerEmail(email);
    if (!c || !await account.verifica(password, c.password)) {
      troppi('login:' + ip, 20, 300000); troppi('login:' + email, 10, 300000);
      return json(res, 401, { errore: 'Email o password errate' });
    }
    if (posta.attiva && !c.verificata) {
      if (puoScrivere(email)) await mandaVerifica(c);
      return json(res, 403, { errore: 'Prima conferma la tua email: controlla la posta, anche nello spam' });
    }
    return json(res, 200, sessione(c));
  }

  // Il link da solo non basta: serve anche la password scelta, così nessuno attiva account a nome tuo
  if (percorso === 'verifica' && req.method === 'POST') {
    const b = await corpo(req);
    const c = await daGettone(b.token, 'verifica');
    if (!c) return json(res, 400, { errore: 'Link scaduto o non valido: prova ad accedere per riceverne un altro' });
    if (bloccato('login:' + c.email, 10)) return json(res, 429, { errore: 'Troppi tentativi, attendi 5 minuti' });
    if (!await account.verifica(String(b.password ?? '').slice(0, 200), c.password)) {
      troppi('login:' + c.email, 10, 300000);
      return json(res, 400, { errore: 'Password errata' });
    }
    return json(res, 200, sessione(await archivio.aggiornaCliente(c.id, { verificata: true })));
  }

  if (percorso === 'recupero' && req.method === 'POST') {
    if (!posta.attiva) return json(res, 503, { errore: 'Il recupero della password non è ancora attivo: chiedi al locale' });
    if (troppi('recupero:' + ip, 10, 3600000)) return json(res, 429, { errore: 'Troppe richieste, riprova più tardi' });
    const email = emailDi(await corpo(req));
    const c = await archivio.clientePerEmail(email);
    // Invio senza attendere: la risposta è identica anche per email sconosciute
    if (c && puoScrivere(email)) posta.invia(email, 'Scegli una nuova password',
      `Per scegliere una nuova password apri questo link (vale 1 ora):\n\n${BASE}/#password=${account.crea(c, 'password', 1)}\n\nSe non l'hai chiesto tu, ignora questa email.`).catch(e => console.error(e.message));
    return json(res, 200, { ok: true });
  }

  if (percorso === 'nuova-password' && req.method === 'POST') {
    const b = await corpo(req), password = String(b.password ?? '');
    const c = await daGettone(b.token, 'password');
    if (!c) return json(res, 400, { errore: 'Link scaduto o già usato: richiedine un altro' });
    if (!nuovaPassword(password)) return json(res, 400, { errore: 'La password deve avere almeno 8 caratteri' });
    // Chi riceve il link ha dimostrato di leggere quella casella
    return json(res, 200, sessione(await archivio.aggiornaCliente(c.id, { password: await account.cifra(password), verificata: true })));
  }

  if (percorso !== 'account') return json(res, 405, { errore: 'Metodo non ammesso' });
  const c = await daGettone(req.headers.authorization);
  if (!c) return json(res, 401, { errore: 'Accedi di nuovo' });
  if (req.method === 'GET') {
    const ordini = (await archivio.ordiniDi(c.id)).map(({ id, creato, stato, totale, righe }) => ({ id, creato, stato, totale, righe }));
    return json(res, 200, { cliente: pubblico(c), ordini });
  }
  if (req.method === 'DELETE') {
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

const html = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const corpo = req => new Promise((ok, ko) => {
  let s = '';
  req.on('data', d => { s += d; if (s.length > 50000) { req.destroy(); ko(new Error('Troppo grande')); } });
  req.on('end', () => { try { ok(JSON.parse(s)); } catch { ko(new Error('JSON non valido')); } });
});

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x').pathname;
    const a = url.match(/^\/api\/(account|accesso|verifica|recupero|nuova-password)$/);
    if (a) return await clienti(req, res, a[1]);
    const m = url.match(/^\/api\/(ordini|statistiche|magazzino)(?:\/(\d{1,12}))?$/);
    if (m) {
      const [, cosa, id] = m;
      // L'unica operazione pubblica è inviare un ordine
      if (cosa === 'ordini' && !id && req.method === 'POST') {
        if (troppi('ordini:' + cliente(req), 30, 60000)) return json(res, 429, { errore: 'Troppi ordini ravvicinati, riprova tra un minuto' });
        const dati = valida(await corpo(req)), clienteId = (await daGettone(req.headers.authorization))?.id;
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
        const [ordini, movimenti, elenco] = await Promise.all([archivio.tutti(), archivio.movimenti(), archivio.elencoClienti()]);
        return json(res, 200, { archivio: archivio.tipo, registrati: elenco.length, clienti: elenco, ...calcola(ordini, movimenti) });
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
    if (!/^\/(index\.html|cucina\.html|gestione\.html|privacy\.html|sw\.js|manifest\.webmanifest|css\/[\w-]+\.css|js\/[\w-]+\.js|img\/[\w-]+\.(jpg|png)|font\/[\w-]+\.woff2)$/.test(file)) { res.writeHead(404); return res.end('Non trovato'); }
    const dati = await fs.promises.readFile(path.join(__dirname, file));
    res.writeHead(200, { 'Content-Type': TIPI[path.extname(file)] + (/\.(jpg|png|woff2)$/.test(file) ? '' : '; charset=utf-8') });
    // I dati del titolare della privacy si impostano sul server, non nel codice
    res.end(file === '/privacy.html' ? String(dati).replace(/\{\{(TITOLARE_\w+)\}\}/g, (_, k) => html(process.env[k] || 'da completare')) : dati);
  } catch (e) {
    if (!res.headersSent) json(res, e.status || 400, { errore: e.message });
  }
}).listen(PORT, HOST, () => {
  console.log(`Sito: http://localhost:${PORT}  Cucina: http://localhost:${PORT}/cucina.html`);
  // Solo presenza, mai i valori: serve a capire dai registri cosa è configurato
  const stato = nome => `${nome} ${process.env[nome] ? 'presente' : 'MANCANTE'}`;
  console.log(`Email ${posta.attiva ? 'attive' : 'NON attive'} (${stato('BREVO_API_KEY')}, ${stato('EMAIL_MITTENTE')}, tipo di chiave: ${posta.tipoChiave})`);
});
