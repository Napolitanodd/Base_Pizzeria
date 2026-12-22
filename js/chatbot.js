/* Assistente guidato (a regole, senza servizi esterni). Per collegare un modello AI
   basta sostituire la funzione `capisci` con una chiamata al proprio server. */
(function () {
  const C = window.Catalogo;
  const { $, el, euro, intolleranze, conflitti, aggiungi } = window.App;

  const passi = ['impasto', 'formaggi', 'salumi', 'verdure', 'extra', 'fine'];
  const domande = {
    impasto: 'Ciao, sono il pizzaiolo virtuale! Se hai intolleranze selezionale in alto. Che impasto preferisci?',
    formaggi: 'Ora i condimenti, partendo da pomodoro e formaggi. Tocca per aggiungere o togliere, poi vai avanti.',
    salumi: 'Vuoi salumi o pesce?',
    verdure: 'E le verdure?',
    extra: 'Ultimo tocco?',
    fine: 'La tua pizza è pronta! Premi "Aggiungi all\'ordine".',
  };
  let stato, passo;

  const vista = window.Pizza3D ? window.Pizza3D.crea($('#pizza3d')) : null;
  if (!vista) $('#pizza3d').textContent = 'Anteprima 3D non disponibile su questo dispositivo.';

  const scorri = () => { $('#messaggi').scrollTop = $('#messaggi').scrollHeight; };
  const dice = (testo, chi = 'bot') => { $('#messaggi').append(el('div', { className: 'msg ' + chi, textContent: testo })); scorri(); };

  function aggiorna() {
    vista?.aggiorna(stato.ing, C.impasti[stato.impasto].colore);
    const item = { pizzaId: null, ...stato }, avv = conflitti(C.allergeniDi(item));
    $('#riepilogo').replaceChildren(
      el('b', { textContent: euro(C.prezzoUnitario(item)) }),
      el('span', { textContent: ` · ${C.impasti[stato.impasto].nome} · ${stato.ing.map(i => C.ingredienti[i].nome).join(', ') || 'ancora senza condimenti'}` }),
      el('small', { textContent: 'Allergeni: ' + (C.allergeniDi(item).join(', ') || 'nessuno') }),
      ...(avv.length ? [el('small', { className: 'allarme', textContent: 'Attenzione, contiene: ' + avv.join(', ') })] : []));
  }

  function toggle(id, forza) {
    const c = C.ingredienti[id], presente = stato.ing.includes(id);
    const metti = forza ?? !presente;
    if (metti && !presente) {
      const no = conflitti(c.allergeni);
      if (no.length) return dice(`${c.nome} contiene ${no.join(', ')}: non lo aggiungo.`);
      stato.ing.push(id);
    } else if (!metti) stato.ing = stato.ing.filter(i => i !== id);
    aggiorna();
    opzioni();
  }

  function scegliImpasto(id) {
    const no = conflitti(C.impasti[id].allergeni);
    if (no.length) return dice(`L'impasto ${C.impasti[id].nome} contiene ${no.join(', ')}: scegline un altro.`);
    stato.impasto = id;
    aggiorna();
    if (passi[passo] === 'impasto') avanti(); else opzioni();
  }

  const chip = (testo, onclick, attivo) => el('button', { type: 'button', textContent: testo, onclick, className: attivo ? 'attivo' : '' });

  function opzioni() {
    const p = passi[passo];
    let chips = [];
    if (p === 'impasto') chips = Object.entries(C.impasti).filter(([, m]) => !conflitti(m.allergeni).length)
      .map(([id, m]) => chip(m.nome, () => { dice(m.nome, 'io'); scegliImpasto(id); }));
    else if (p === 'fine') chips = [chip('Ricomincia', inizia)];
    else {
      const categorie = p === 'salumi' ? ['salumi', 'pesce'] : p === 'formaggi' ? ['base', 'formaggi'] : [p];
      chips = Object.entries(C.ingredienti).filter(([, c]) => categorie.includes(c.cat) && !conflitti(c.allergeni).length)
        .map(([id, c]) => chip(c.prezzo ? `${c.nome} +${euro(c.prezzo)}` : c.nome, () => toggle(id), stato.ing.includes(id)));
      chips.push(chip('Avanti →', avanti));
    }
    $('#risposte').replaceChildren(...chips);
    scorri();
  }

  function avanti() { passo = Math.min(passo + 1, passi.length - 1); dice(domande[passi[passo]]); opzioni(); }

  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const sinonimi = {
    pomodoro: ['pomodoro', 'sugo'], fiordilatte: ['fior di latte', 'fiordilatte', 'mozzarella'], bufala: ['mozzarella di bufala', 'bufala'],
    senzalattosio: ['mozzarella senza lattosio', 'delattosata'], veg: ['mozzarella vegetale', 'mozzarella vegana'], grana: ['grana', 'parmigiano'],
    cotto: ['cotto'], crudo: ['crudo'], salame: ['salame', 'salamino'], mortadella: ['mortadella'],
    pomodorini: ['pomodorini'], pistacchi: ['pistacch'], pesto: ['pesto'], tartufo: ['tartufo'], fichi: ['fichi'],
    funghi: ['funghi'], cipolla: ['cipoll'], peperoni: ['peperon'], olive: ['olive'], melanzane: ['melanzan'],
    zucchine: ['zucchin'], patate: ['patat'], acciughe: ['acciug', 'alici'],
  };

  function capisci(frase) {
    let t = norm(frase);
    if (/ricomincia|da capo/.test(t)) return inizia();
    if (/avanti|basta|nient|no grazie/.test(t) && passi[passo] !== 'fine') return avanti();
    let fatto = false, togli = false;
    // Il verbo vale per tutti gli ingredienti che seguono, fino al verbo successivo
    for (let parte of t.split(/,| e | ma |(?=\b(?:togli|leva|rimuovi|senza|aggiungi|metti)\b)/)) {
      if (/\b(togli|leva|rimuovi|no)\b|\bsenza\b(?! (lattosio|glutine))/.test(parte)) togli = true;
      if (/\b(aggiungi|metti|voglio|con)\b/.test(parte)) togli = false;
      if (/senza glutine/.test(parte)) { fatto = true; scegliImpasto('senzaglutine'); continue; }
      const imp = Object.entries(C.impasti).find(([, m]) => parte.includes(norm(m.nome).split(' ')[0]) && !parte.includes('senza'));
      if (imp) { fatto = true; scegliImpasto(imp[0]); continue; }
      // Prima i nomi più lunghi, così "pomodorini" non diventa "pomodoro"
      const trovati = Object.keys(C.ingredienti)
        .flatMap(id => (sinonimi[id] || [norm(C.ingredienti[id].nome)]).map(s => [id, s]))
        .sort((a, b) => b[1].length - a[1].length);
      for (const [id, s] of trovati) {
        if (!parte.includes(s)) continue;
        parte = parte.replace(s, ' ');
        fatto = true;
        toggle(id, !togli);
      }
    }
    if (fatto) dice('Ecco la tua pizza aggiornata.');
    else dice('Non ho capito. Prova con "aggiungi rucola" o "togli cipolla", oppure usa i pulsanti.');
  }

  // Click e tasto Invio gestiti a mano: alcuni riquadri protetti bloccano l'invio dei moduli
  const invia = () => {
    const frase = $('#chat-input').value.trim();
    if (!frase) return;
    $('#chat-input').value = '';
    etichetta();
    dice(frase, 'io');
    capisci(frase);
  };
  // Un solo pulsante: con del testo scritto invia il messaggio, altrimenti aggiunge la pizza all'ordine
  const etichetta = () => { $('#chat-invia').textContent = $('#chat-input').value.trim() ? 'Invia' : 'Aggiungi all\'ordine'; };
  function ordina() {
    if (conflitti(C.allergeniDi(stato)).length) return dice('La pizza contiene un allergene che hai segnalato: modificala prima.');
    aggiungi({ pizzaId: null, ...stato });
    inizia();
    dice('Pizza aggiunta! La trovi in "Ordine", in alto. Per farne un\'altra, scegli l\'impasto.');
  }
  $('#chat-input').oninput = etichetta;
  $('#chat-invia').onclick = () => $('#chat-input').value.trim() ? invia() : ordina();
  $('#chat-input').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); invia(); } };

  document.addEventListener('intolleranze', () => {
    const tolti = stato.ing.filter(i => conflitti(C.ingredienti[i].allergeni).length);
    stato.ing = stato.ing.filter(i => !tolti.includes(i));
    if (tolti.length) dice('Ho tolto per le tue intolleranze: ' + tolti.map(i => C.ingredienti[i].nome).join(', ') + '.');
    if (intolleranze.has('glutine') && stato.impasto !== 'senzaglutine') { stato.impasto = 'senzaglutine'; dice('Ho impostato l\'impasto senza glutine.'); }
    else if (conflitti(C.impasti[stato.impasto].allergeni).length) { stato.impasto = 'classico'; dice('Ho cambiato impasto: controlla gli allergeni.'); }
    aggiorna(); opzioni();
  });

  function inizia() {
    $('#chat-input').value = '';
    stato = { impasto: intolleranze.has('glutine') ? 'senzaglutine' : 'classico', ing: [] };
    passo = 0;
    $('#messaggi').replaceChildren();
    dice(domande.impasto);
    aggiorna(); opzioni();
  }
  inizia();
})();
