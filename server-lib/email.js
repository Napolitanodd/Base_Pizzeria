/* Invio email con Brevo (API via HTTPS: il piano gratuito di Render blocca l'SMTP).
   Si attiva solo con BREVO_API_KEY e EMAIL_MITTENTE. */
// trim: incollando è facile portarsi dietro spazi o un "a capo"
const CHIAVE = (process.env.BREVO_API_KEY || '').trim();
const MITTENTE = (process.env.EMAIL_MITTENTE || '').trim();
// Solo il tipo di chiave, mai il valore: l'API accetta quelle che iniziano con xkeysib-
const tipoChiave = CHIAVE.startsWith('xkeysib-') ? 'API (corretta)' : CHIAVE.startsWith('xsmtpsib-') ? 'SMTP (sbagliata: serve la chiave API)' : 'non riconosciuta';

async function invia(a, oggetto, testo) {
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST', signal: AbortSignal.timeout(10000),
    headers: { 'api-key': CHIAVE, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sender: { name: 'DEMO NEXORA', email: MITTENTE }, to: [{ email: a }], subject: oggetto, textContent: testo }),
  });
  if (!res.ok) {
    console.error('Email:', res.status, await res.text());
    throw Object.assign(new Error('Non riesco a inviare l\'email, riprova più tardi'), { status: 503 });
  }
}

module.exports = { attiva: !!(CHIAVE && MITTENTE), tipoChiave, invia };
