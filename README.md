# Base_Pizzeria

Base di un sito per pizzeria: menù (rosse, bianche, gourmet), personalizzazione di
ingredienti e impasto, chatbot con pizza 3D, invio ordini e pannello cucina.

## Provarlo

- **Senza installare nulla:** apri `index.html` con un doppio clic. Gli ordini restano
  nel browser (modalità demo); apri `cucina.html` per vederli.
- **Con gli ordini veri:** installa [Node.js](https://nodejs.org) 18 o successivo, poi
  `node server.js` e apri http://localhost:3000 (cucina: `/cucina.html`).
- **Da tablet in cucina (stessa rete Wi-Fi):** `HOST=0.0.0.0 PIN=scegli-un-pin node server.js`
  (su Windows PowerShell: `$env:HOST="0.0.0.0"; $env:PIN="scegli-un-pin"; node server.js`)

## Personalizzare

Pizze, ingredienti, impasti, prezzi e allergeni sono in `js/data.js`.
La grafica è in `css/style.css`. Il 3D è in `src/pizza3d.js` (dopo le modifiche:
`npm install && npm run build`).

## Prima di usarlo con clienti veri

- Gli allergeni sono **di esempio**: vanno verificati sulle etichette dei fornitori.
- Il chatbot funziona a regole, non è un modello di intelligenza artificiale.
- Mancano pagamenti, HTTPS, account, limite alle richieste e un database
  (gli ordini sono salvati in `ordini.json`).
- GitHub Pages ospita solo la parte grafica: gli ordini resterebbero in modalità demo.
  Per la cucina serve un hosting che esegua `server.js`.
