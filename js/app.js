/* Menù, personalizzazione, carrello e invio ordine. */
(function () {
  const C = window.Catalogo;
  const $ = s => document.querySelector(s);
  const euro = n => n.toFixed(2).replace('.', ',') + ' €';
  const el = (tag, props = {}, ...figli) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...figli.filter(Boolean));
    return e;
  };

  const intolleranze = new Set();
  let carrello = [];
  let pagamento = ''; // resta scelto mentre si modifica il carrello

  const conflitti = lista => lista.filter(a => intolleranze.has(a));

  // Adatta una ricetta alle intolleranze: sostituisce quando può, altrimenti toglie.
  function adatta(ing, impasto = 'classico') {
    if (intolleranze.has('glutine')) impasto = 'senzaglutine';
    const out = [];
    for (let id of ing) {
      if (conflitti(C.ingredienti[id].allergeni).length && ['fiordilatte', 'bufala', 'stracciatella'].includes(id)) {
        id = ['senzalattosio', 'veg'].find(s => !conflitti(C.ingredienti[s].allergeni).length) || id;
      }
      if (!conflitti(C.ingredienti[id].allergeni).length) out.push(id);
    }
    return { ing: out, impasto };
  }

  function aggiungi(item) {
    const chiave = r => [r.pizzaId, r.impasto, ...r.ing].join('|');
    const uguale = carrello.find(r => chiave(r) === chiave(item));
    if (uguale) uguale.qta = Math.min(20, uguale.qta + 1);
    else carrello.push({ ...item, ing: [...item.ing], qta: 1 });
    aggiornaConta();
  }
  const aggiornaConta = () => { $('#conta').textContent = carrello.reduce((s, r) => s + r.qta, 0); };
  const nomeDi = r => (C.pizze.find(p => p.id === r.pizzaId) || { nome: 'La mia pizza' }).nome;

  const CATEGORIE = ['rosse', 'bianche', 'gourmet'];
  const maiuscola = t => t[0].toUpperCase() + t.slice(1);

  // Impagina il quaderno: copertina, pagine con 3 pizze al massimo, retro
  const pagine = [{ copertina: true }];
  const inizioCategoria = {};
  CATEGORIE.forEach(c => {
    const lista = C.pizze.filter(p => p.tipo === c);
    inizioCategoria[c] = pagine.length;
    const quante = Math.max(1, Math.ceil(lista.length / 3));
    const perPagina = Math.ceil(lista.length / quante);
    for (let i = 0; i < quante; i++) pagine.push({ categoria: c, pizze: lista.slice(i * perPagina, (i + 1) * perPagina), segue: i > 0 });
  });
  if (pagine.length % 2 === 0) pagine.push({ appunti: true });
  pagine.push({ retro: true });

  const fogli = pagine.map((pag, i) => {
    const foglio = el('div', { className: 'pagina ' + (pag.copertina || pag.retro ? 'copertina' : i % 2 ? 'sinistra' : 'destra') });
    if (pag.copertina || pag.retro) foglio.dataset.density = 'hard';
    return foglio;
  });

  function voceMenu(p) {
    const all = C.allergeniDi({ impasto: 'classico', ing: p.ing }), avv = conflitti(all);
    return el('article', { className: 'voce-menu' },
      el('div', { className: 'titolo' }, el('h3', { textContent: p.nome }), el('b', { textContent: euro(p.prezzo) })),
      el('p', { textContent: p.ing.map(i => C.ingredienti[i].nome).join(', ') }),
      el('small', { textContent: 'Allergeni: ' + (all.join(', ') || 'nessuno') }),
      avv.length ? el('small', { className: 'allarme', textContent: 'Da adattare: contiene ' + avv.join(', ') }) : null,
      el('button', { type: 'button', className: 'btn', textContent: 'Personalizza', onclick: () => personalizza(p) }));
  }

  function disegnaMenu() {
    pagine.forEach((pag, i) => {
      let figli;
      if (pag.copertina) figli = [el('div', { className: 'etichetta' }, el('span', { textContent: 'DEMO NEXORA' }), el('strong', { textContent: 'Il menù' })),
        el('p', { textContent: 'Sfoglia →' })];
      else if (pag.retro) figli = [el('div', { className: 'etichetta' }, el('span', { textContent: 'Buon appetito!' }))];
      else if (pag.appunti) figli = [el('h2', { textContent: 'Appunti' })];
      else figli = [el('h2', { textContent: maiuscola(pag.categoria) + (pag.segue ? ' (segue)' : '') }),
        ...pag.pizze.map(voceMenu), el('span', { className: 'numero', textContent: i })];
      fogli[i].replaceChildren(el('div', { className: 'interno' }, ...figli));
    });
  }

  const libro = $('#pizze');
  libro.append(...fogli);
  let sfoglio = null;
  let pagina = 0;

  function segnaPagina() {
    // Con due pagine affiancate, l'indice è quello della pagina di sinistra
    const corrente = pagine.slice(pagina, pagina + 2).find(p => p.categoria)?.categoria;
    [...$('#tabs').children].forEach((b, k) => b.classList.toggle('attivo', CATEGORIE[k] === corrente));
    $('#pag-stato').textContent = pagina === 0 ? 'Copertina' : pagina >= pagine.length - 1 ? 'Fine' : maiuscola(corrente || 'appunti');
    $('#pag-indietro').disabled = pagina === 0;
    $('#pag-avanti').disabled = pagina >= pagine.length - 1;
    // Il quaderno chiuso (una sola copertina) resta al centro
    const doppia = sfoglio && sfoglio.getOrientation() === 'landscape';
    libro.style.transform = !doppia ? '' : pagina === 0 ? 'translateX(-25%)' : pagina >= pagine.length - 1 ? 'translateX(25%)' : '';
  }

  function avviaQuaderno() {
    if (!window.St) { libro.classList.add('senza-sfoglio'); $('.sfoglia').hidden = true; return; }
    const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
    sfoglio = new window.St.PageFlip(libro, {
      width: 380, height: 570, size: 'stretch', minWidth: 280, maxWidth: 420, minHeight: 420, maxHeight: 630,
      showCover: true, maxShadowOpacity: .45, flippingTime: calmo ? 100 : 850,
      mobileScrollSupport: true, disableFlipByClick: true,
    });
    sfoglio.loadFromHTML(fogli);
    sfoglio.on('flip', e => { pagina = e.data; segnaPagina(); });
    sfoglio.on('changeOrientation', () => segnaPagina());
    $('#pag-indietro').onclick = () => sfoglio.flipPrev();
    $('#pag-avanti').onclick = () => sfoglio.flipNext();
    $('#menu').onkeydown = e => {
      if (e.key === 'ArrowRight') sfoglio.flipNext();
      if (e.key === 'ArrowLeft') sfoglio.flipPrev();
    };
  }

  function vaiA(categoria) {
    if (!sfoglio) return fogli[inizioCategoria[categoria]].scrollIntoView({ block: 'center' });
    sfoglio.turnToPage(inizioCategoria[categoria]);
    pagina = sfoglio.getCurrentPageIndex();
    segnaPagina();
  }
  $('#tabs').replaceChildren(...CATEGORIE.map(c => el('button', { type: 'button', textContent: maiuscola(c), onclick: () => vaiA(c) })));

  // Anteprima 3D dentro la finestra di personalizzazione (creata una volta sola)
  const anteprima = el('div', { className: 'anteprima3d' });
  let visore;

  function personalizza(p) {
    const dlg = $('#personalizza');
    const scelta = adatta(p.ing);
    const attivi = new Set(scelta.ing);
    let impasto = scelta.impasto;
    // Ingredienti della ricetta più le eventuali sostituzioni
    const elenco = [...new Set([...p.ing, ...scelta.ing])];
    const item = () => ({ pizzaId: p.id, impasto, ing: elenco.filter(i => attivi.has(i)) });

    function disegna() {
      const it = item(), avv = conflitti(C.allergeniDi(it));
      dlg.replaceChildren(...[
        el('h3', { textContent: p.nome }),
        anteprima,
        el('h4', { textContent: 'Ingredienti (togli la spunta per rimuoverli)' }),
        ...elenco.map(id => el('label', {},
          el('input', { type: 'checkbox', checked: attivi.has(id),
            onchange: e => { e.target.checked ? attivi.add(id) : attivi.delete(id); disegna(); visore?.aggiorna(item().ing, C.impasti[impasto].colore); } }),
          ` ${C.ingredienti[id].nome}`,
          C.ingredienti[id].allergeni.length ? el('small', { textContent: ` (${C.ingredienti[id].allergeni.join(', ')})` }) : null)),
        el('h4', { textContent: 'Impasto' }),
        ...Object.entries(C.impasti).map(([id, m]) => el('label', {},
          el('input', { type: 'radio', name: 'impasto', checked: id === impasto, onchange: () => { impasto = id; disegna(); visore?.aggiorna(item().ing, C.impasti[impasto].colore); } }),
          ` ${m.nome}${m.prezzo ? ' +' + euro(m.prezzo) : ''} `, el('small', { textContent: m.note }))),
        avv.length ? el('p', { className: 'allarme', textContent: 'Attenzione, contiene: ' + avv.join(', ') }) : null,
        el('div', { className: 'riga' },
          el('button', { className: 'btn chiaro', textContent: 'Annulla', onclick: () => dlg.close() }),
          el('button', { className: 'btn', textContent: 'Aggiungi · ' + euro(C.prezzoUnitario(it)),
            onclick: () => { aggiungi(it); dlg.close(); } }))].filter(Boolean));
    }
    disegna();
    dlg.showModal();
    if (visore === undefined) visore = window.Pizza3D?.crea(anteprima) || null;
    if (!visore) anteprima.hidden = true;
    visore?.aggiorna(item().ing, C.impasti[impasto].colore);
  }

  function disegnaCarrello(messaggio) {
    const dlg = $('#carrello');
    const vecchi = Object.fromEntries(['nome', 'tavolo', 'persone', 'note', 'pagaCon'].map(n => [n, dlg.querySelector(`[name=${n}]`)?.value || '']));
    const totale = carrello.reduce((s, r) => s + C.prezzoUnitario(r) * r.qta, 0);
    const righe = carrello.map((r, i) => {
      const avv = conflitti(C.allergeniDi(r));
      const cambia = d => { r.qta = Math.min(20, r.qta + d); if (r.qta < 1) carrello.splice(i, 1); aggiornaConta(); disegnaCarrello(); };
      return el('div', { className: 'voce' },
        el('b', { textContent: `${r.qta}× ${nomeDi(r)} · ${euro(C.prezzoUnitario(r) * r.qta)}` }),
        el('small', { textContent: `${C.impasti[r.impasto].nome}: ${r.ing.map(x => C.ingredienti[x].nome).join(', ') || 'senza condimenti'}` }),
        avv.length ? el('small', { className: 'allarme', textContent: 'Contiene: ' + avv.join(', ') }) : null,
        el('div', {}, el('button', { textContent: '−', ariaLabel: 'Una in meno', onclick: () => cambia(-1) }),
          el('button', { textContent: '+', ariaLabel: 'Una in più', onclick: () => cambia(1) })));
    });
    const campo = (name, placeholder, required) => el('input', { name, placeholder, required, value: vecchi[name] || (name === 'nome' ? window.Account?.nome || '' : ''), maxLength: name === 'note' ? 300 : name === 'nome' ? 60 : 30 });
    // Contanti: si può indicare la banconota per preparare il resto
    const pagaCon = campo('pagaCon', 'Con quanto paghi? (facoltativo, per il resto)');
    Object.assign(pagaCon, { type: 'number', step: '0.01', min: totale.toFixed(2), max: 1000, inputMode: 'decimal' });
    const nota = el('small', {});
    const aggiornaPagamento = () => {
      pagaCon.hidden = pagaCon.disabled = pagamento !== 'contanti';
      nota.textContent = pagamento === 'carta' ? 'Pagherai con il POS alla cassa o alla consegna.' : '';
    };
    const scelta = (valore, testo) => el('label', { className: 'metodo' },
      el('input', { type: 'radio', name: 'pagamento', value: valore, required: true, checked: pagamento === valore,
        onchange: () => { pagamento = valore; aggiornaPagamento(); } }),
      el('span', { textContent: testo }));
    const metodi = el('fieldset', {}, el('legend', { textContent: 'Come vuoi pagare?' }),
      el('div', { className: 'metodi' }, scelta('contanti', '💶 Contanti'), scelta('carta', '💳 Carta')), pagaCon, nota);
    aggiornaPagamento();
    const persone = campo('persone', 'Quante persone siete?');
    Object.assign(persone, { type: 'number', min: 1, max: 30, step: 1, inputMode: 'numeric' });
    // Le intolleranze sono dati sulla salute: si inviano solo con il consenso
    const consenso = intolleranze.size ? el('label', { className: 'consenso' },
      el('input', { type: 'checkbox', name: 'consenso', required: true }),
      ` Acconsento a comunicare alla cucina le mie intolleranze (${[...intolleranze].join(', ')})`) : '';
    const form = el('form', {},
      campo('nome', 'Il tuo nome', true), campo('tavolo', 'Tavolo (vuoto se asporto)'), persone, campo('note', 'Note per la cucina'), consenso, metodi,
      el('a', { href: 'privacy.html', textContent: 'Informativa privacy' }),
      el('button', { type: 'button', className: 'btn', textContent: 'Manda l\'ordine in cucina', disabled: !carrello.length }));
    const bottone = form.querySelector('button');
    const manda = async () => {
      if (bottone.disabled || !form.reportValidity()) return;
      bottone.disabled = true;
      try {
        const dati = Object.fromEntries(new FormData(form));
        const ordine = await window.Ordini.invia({ ...dati, persone: Number(dati.persone) || 1, intolleranze: [...intolleranze], totale,
          righe: carrello.map(r => ({ ...r, nome: nomeDi(r), unitario: C.prezzoUnitario(r) })) });
        carrello = []; pagamento = ''; aggiornaConta(); form.reset();
        disegnaCarrello(`Ordine n. ${ordine.id} inviato in cucina!` + (window.Ordini.demo ? ' (modalità demo: resta in questo browser)' : ''));
      } catch (err) {
        bottone.disabled = false;
        form.append(el('p', { className: 'allarme', textContent: 'Invio non riuscito: ' + err.message }));
      }
    };
    bottone.onclick = manda;
    form.onkeydown = e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); manda(); } };
    dlg.replaceChildren(...[
      el('div', { className: 'riga' }, el('h3', { textContent: 'Il tuo ordine' }),
        el('button', { className: 'btn chiaro', textContent: 'Chiudi', onclick: () => dlg.close() })),
      messaggio ? el('p', { className: 'ok', textContent: messaggio }) : null,
      ...(righe.length ? righe : [el('p', { textContent: 'Il carrello è vuoto.' })]),
      el('h4', { textContent: 'Totale ' + euro(totale) }), form].filter(Boolean));
  }
  $('#apri-carrello').onclick = () => { disegnaCarrello(); $('#carrello').showModal(); };

  $('#filtri').replaceChildren(...C.allergeni.map(a => el('button', { textContent: a, ariaPressed: 'false',
    onclick: e => {
      intolleranze.has(a) ? intolleranze.delete(a) : intolleranze.add(a);
      e.target.ariaPressed = String(intolleranze.has(a));
      e.target.classList.toggle('attivo', intolleranze.has(a));
      disegnaMenu();
      document.dispatchEvent(new Event('intolleranze'));
    } })));

  disegnaMenu();
  avviaQuaderno();
  segnaPagina();
  window.App = { $, el, euro, intolleranze, conflitti, adatta, aggiungi, personalizza };
})();
