/* Password e sessioni dei clienti, solo con il modulo crypto di Node.
   La password non viene mai salvata: si conserva un'impronta scrypt con sale casuale. */
const crypto = require('crypto');
const scrypt = require('util').promisify(crypto.scrypt);

const SEGRETO = process.env.SUPABASE_SECRET_KEY
  ? crypto.createHmac('sha256', process.env.SUPABASE_SECRET_KEY).update('sessioni-clienti').digest()
  : crypto.randomBytes(32); // senza database le sessioni scadono al riavvio

const uguali = (a, b) => a.length === b.length && crypto.timingSafeEqual(a, b);
const firma = dati => crypto.createHmac('sha256', SEGRETO).update(dati).digest('base64url');

async function cifra(password) {
  const sale = crypto.randomBytes(16);
  return sale.toString('hex') + ':' + (await scrypt(password, sale, 32)).toString('hex');
}

async function verifica(password, salvata) {
  const [sale, impronta] = salvata.split(':');
  return uguali(await scrypt(password, Buffer.from(sale, 'hex'), 32), Buffer.from(impronta, 'hex'));
}

// Gettone firmato valido 30 giorni
function crea(id) {
  const dati = Buffer.from(JSON.stringify({ id, fine: Date.now() + 30 * 864e5 })).toString('base64url');
  return dati + '.' + firma(dati);
}

function leggi(req) {
  const [dati, f] = String(req.headers.authorization || '').replace(/^Bearer /, '').split('.');
  if (!dati || !f || !uguali(Buffer.from(f), Buffer.from(firma(dati)))) return null;
  const { id, fine } = JSON.parse(Buffer.from(dati, 'base64url'));
  return fine > Date.now() ? id : null;
}

module.exports = { cifra, verifica, crea, leggi };
