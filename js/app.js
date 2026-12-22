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
  let categoria = 'rosse';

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

  function disegnaMenu() {
    $('#tabs').replaceChildren(...['rosse', 'bianche', 'gourmet'].map(c =>
      el('button', { className: c === categoria ? 'attivo' : '', textContent: c[0].toUpperCase() + c.slice(1),
        onclick: () => { categoria = c; disegnaMenu(); } })));
    $('#pizze').replaceChildren(...C.pizze.filter(p => p.tipo === categoria).map(p => {
      const avv = conflitti(C.allergeniDi({ impasto: 'classico', ing: p.ing }));
      return el('article', { className: 'card' },
        el('h3', { textContent: p.nome }),
        el('p', { textContent: p.ing.map(i => C.ingredienti[i].nome).join(', ') }),
        el('small', { textContent: 'Allergeni: ' + (C.allergeniDi({ impasto: 'classico', ing: p.ing }).join(', ') || 'nessuno') }),
        avv.length ? el('small', { className: 'allarme', textContent: 'Da adattare: contiene ' + avv.join(', ') }) : null,
        el('div', { className: 'riga' },
          el('b', { textContent: euro(p.prezzo) }),
          el('button', { className: 'btn', textContent: 'Personalizza', onclick: () => personalizza(p) })));
    }));
  }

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
      dlg.replaceChildren(
        el('h3', { textContent: p.nome }),
        el('h4', { textContent: 'Ingredienti (togli la spunta per rimuoverli)' }),
        ...elenco.map(id => el('label', {},
          el('input', { type: 'checkbox', checked: attivi.has(id),
            onchange: e => { e.target.checked ? attivi.add(id) : attivi.delete(id); disegna(); } }),
          ` ${C.ingredienti[id].nome}`,
          C.ingredienti[id].allergeni.length ? el('small', { textContent: ` (${C.ingredienti[id].allergeni.join(', ')})` }) : null)),
        el('h4', { textContent: 'Impasto' }),
        ...Object.entries(C.impasti).map(([id, m]) => el('label', {},
          el('input', { type: 'radio', name: 'impasto', checked: id === impasto, onchange: () => { impasto = id; disegna(); } }),
          ` ${m.nome}${m.prezzo ? ' +' + euro(m.prezzo) : ''} `, el('small', { textContent: m.note }))),
        avv.length ? el('p', { className: 'allarme', textContent: 'Attenzione, contiene: ' + avv.join(', ') }) : null,
        el('div', { className: 'riga' },
          el('button', { className: 'btn chiaro', textContent: 'Annulla', onclick: () => dlg.close() }),
          el('button', { className: 'btn', textContent: 'Aggiungi · ' + euro(C.prezzoUnitario(it)),
            onclick: () => { aggiungi(it); dlg.close(); } })));
    }
    disegna();
    dlg.showModal();
  }

  function disegnaCarrello(messaggio) {
    const dlg = $('#carrello');
    const vecchi = Object.fromEntries(['nome', 'tavolo', 'note'].map(n => [n, dlg.querySelector(`[name=${n}]`)?.value || '']));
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
    const campo = (name, placeholder, required) => el('input', { name, placeholder, required, value: vecchi[name], maxLength: name === 'note' ? 300 : name === 'nome' ? 60 : 30 });
    const form = el('form', {},
      campo('nome', 'Il tuo nome', true), campo('tavolo', 'Tavolo (vuoto se asporto)'), campo('note', 'Note per la cucina'),
      el('button', { type: 'button', className: 'btn', textContent: 'Manda l\'ordine in cucina', disabled: !carrello.length }));
    const bottone = form.querySelector('button');
    const manda = async () => {
      if (bottone.disabled || !form.reportValidity()) return;
      bottone.disabled = true;
      try {
        const dati = Object.fromEntries(new FormData(form));
        const ordine = await window.Ordini.invia({ ...dati, intolleranze: [...intolleranze], totale,
          righe: carrello.map(r => ({ ...r, nome: nomeDi(r), unitario: C.prezzoUnitario(r) })) });
        carrello = []; aggiornaConta(); form.reset();
        disegnaCarrello(`Ordine n. ${ordine.id} inviato in cucina!` + (window.Ordini.demo ? ' (modalità demo: resta in questo browser)' : ''));
      } catch (err) {
        bottone.disabled = false;
        form.append(el('p', { className: 'allarme', textContent: 'Invio non riuscito: ' + err.message }));
      }
    };
    bottone.onclick = manda;
    form.onkeydown = e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); manda(); } };
    dlg.replaceChildren(
      el('div', { className: 'riga' }, el('h3', { textContent: 'Il tuo ordine' }),
        el('button', { className: 'btn chiaro', textContent: 'Chiudi', onclick: () => dlg.close() })),
      messaggio ? el('p', { className: 'ok', textContent: messaggio }) : null,
      ...(righe.length ? righe : [el('p', { textContent: 'Il carrello è vuoto.' })]),
      el('h4', { textContent: 'Totale ' + euro(totale) }), form);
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
  window.App = { $, el, euro, intolleranze, conflitti, adatta, aggiungi };
})();
