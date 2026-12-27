# DEMO NEXORA

Base di un sito per pizzeria: menù (rosse, bianche, gourmet), personalizzazione di
ingredienti e impasto, chatbot con pizza 3D, invio ordini e pannello cucina.

## Provarlo

- **Senza installare nulla:** apri `index.html` con un doppio clic. Gli ordini restano
  nel browser (modalità demo); apri `cucina.html` per vederli.
- **Con gli ordini veri:** installa [Node.js](https://nodejs.org) 18 o successivo, poi
  `node server.js` e apri http://localhost:3000 (cucina: `/cucina.html`).
- **Da tablet in cucina (stessa rete Wi-Fi):** `HOST=0.0.0.0 PIN=scegli-un-pin node server.js`
  (su Windows PowerShell: `$env:HOST="0.0.0.0"; $env:PIN="scegli-un-pin"; node server.js`)

## Metterlo online (Render, piano gratuito)

1. Apri https://render.com/deploy?repo=https://github.com/Napolitanodd/Base_Pizzeria
2. Scegli il `PIN` della cucina (almeno 8 caratteri) e conferma.
3. Il sito sarà all'indirizzo assegnato da Render; la cucina su `/cucina.html`.

Limiti del piano gratuito: dopo 15 minuti senza traffico il server si ferma (il primo
accesso successivo richiede circa un minuto) e **gli ordini salvati vengono persi** a ogni
riavvio. Per un uso reale servono un piano a pagamento con disco o un database.

Il menù è un quaderno sfogliabile ([StPageFlip](https://github.com/Nodlik/StPageFlip), licenza MIT).

L'interfaccia è in 3D: vetrina interattiva (`js/effetti.js`), pizze animate (`src/pizza3d.js`)
e anteprima 3D nella personalizzazione.

## L'app

Il sito si installa come app (Android: **Installa app**; iPhone: Safari > Condividi >
**Aggiungi alla schermata Home**). In basso ci sono tre sezioni: **Ordina** (libera),
**Cucina** e **Gestione** (protette dalla password impostata in `PIN`).

## Account dei clienti

Il cliente può registrarsi con nome, email e password, rivedere i suoi ordini e
riordinare. Ordinare senza account resta possibile. Le password sono salvate solo come
impronta scrypt.

**Email** (verifica dell'indirizzo e recupero password): crea un account gratuito su
https://www.brevo.com, verifica un mittente e imposta su Render `BREVO_API_KEY` e
`EMAIL_MITTENTE`. Senza queste due variabili gli account funzionano senza verifica.

**Privacy**: la pagina `privacy.html` prende il titolare da `TITOLARE_NOME`,
`TITOLARE_INDIRIZZO` e `TITOLARE_EMAIL`. È un modello: falla controllare prima dell'uso reale.

## Database e gestione

La pagina `/gestione.html` (protetta dal PIN) mostra clienti, incassi, medie, pizze più
ordinate, consumi e magazzino. Per conservare i dati:

1. Crea un progetto su https://supabase.com.
2. In **SQL Editor** esegui `database/schema.sql`.
3. Su Render, in **Environment**, imposta `SUPABASE_URL` (indirizzo del progetto) e
   `SUPABASE_SECRET_KEY` (chiave segreta `sb_secret_...`). Non metterle mai nel codice.

Sul piano gratuito Supabase mette in pausa il progetto dopo una settimana di inattività.

## Personalizzare

Pizze, ingredienti, impasti, prezzi e allergeni sono in `js/data.js`.
La grafica è in `css/style.css`. Il 3D è in `src/pizza3d.js` (dopo le modifiche:
`npm install && npm run build`).

## Prima di usarlo con clienti veri

- Gli allergeni sono **di esempio**: vanno verificati sulle etichette dei fornitori.
- Il chatbot funziona a regole, non è un modello di intelligenza artificiale.
- Il cliente sceglie carta o contanti ma **paga di persona**; manca il pagamento online.
- Mancano account e un database (HTTPS lo fornisce l'hosting)
  (gli ordini sono salvati in `ordini.json`).
- GitHub Pages ospita solo la parte grafica: gli ordini resterebbero in modalità demo.
  Per la cucina serve un hosting che esegua `server.js`.
