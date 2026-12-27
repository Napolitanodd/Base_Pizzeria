/* Account dei clienti: registrazione, accesso, storico ordini e "Riordina". */
(function () {
  const { el, euro } = window.App;
  const C = window.Catalogo;
  const KEY = 'nexora-token';
  const bottone = document.querySelector('#apri-account');
  const dlg = document.querySelector('#account');
  const token = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const salva = t => { try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch {} };
  let cliente = null;

  async function api(path, metodo = 'GET', body) {
    const res = await fetch(path, { method: metodo, body: body && JSON.stringify(body),
      headers: { 'Content-Type': 'application/json', ...(token() ? { Authorization: 'Bearer ' + token() } : {}) } });
    if (!(res.headers.get('content-type') || '').includes('application/json')) throw new Error('gli account funzionano solo con il server attivo');
    const out = await res.json();
    if (!res.ok) throw Object.assign(new Error(out.errore), { status: res.status });
    return out;
  }

  const imposta = c => {
    cliente = c;
    bottone.textContent = c ? '👤 ' + c.nome.split(' ')[0].slice(0, 12) : '👤 Accedi';
  };
  window.Account = { get nome() { return cliente?.nome || ''; } };

  const testa = titolo => el('div', { className: 'riga' }, el('h3', { textContent: titolo }),
    el('button', { type: 'button', className: 'btn chiaro', textContent: 'Chiudi', onclick: () => dlg.close() }));

  function modulo(nuovo, avviso) {
    const campo = (name, etichetta, props) => el('label', {}, etichetta, el('input', { name, required: true, ...props }));
    const errore = el('p', { className: 'allarme', textContent: avviso || '' });
    errore.setAttribute('role', 'alert');
    const form = el('form', { className: 'modulo' },
      nuovo ? campo('nome', 'Nome', { autocomplete: 'name', maxLength: 60 }) : null,
      campo('email', 'Email', { type: 'email', autocomplete: 'email', maxLength: 120 }),
      campo('password', nuovo ? 'Password (almeno 8 caratteri)' : 'Password',
        { type: 'password', autocomplete: nuovo ? 'new-password' : 'current-password', minLength: nuovo ? 8 : 1, maxLength: 200 }),
      nuovo ? el('small', { textContent: 'Salviamo nome, email e i tuoi ordini per mostrarti lo storico. Puoi eliminare l\'account quando vuoi.' }) : null,
      errore, el('button', { className: 'btn', textContent: nuovo ? 'Crea account' : 'Entra' }),
      el('button', { type: 'button', className: 'btn chiaro', textContent: nuovo ? 'Ho già un account' : 'Registrati', onclick: () => modulo(!nuovo) }));
    form.onsubmit = async e => {
      e.preventDefault();
      errore.textContent = '';
      try {
        const out = await api(nuovo ? 'api/account' : 'api/accesso', 'POST', Object.fromEntries(new FormData(form)));
        salva(out.token);
        imposta(out.cliente);
        await profilo();
      } catch (err) { errore.textContent = err.message; }
    };
    dlg.replaceChildren(testa(nuovo ? 'Crea il tuo account' : 'Accedi'), form);
  }

  function riordina(o) {
    for (const r of o.righe) {
      // Salta quello che nel frattempo è uscito dal listino
      if (!C.impasti[r.impasto] || !r.ing.every(i => C.ingredienti[i])) continue;
      for (let i = 0; i < r.qta; i++) window.App.aggiungi({ pizzaId: r.pizzaId, impasto: r.impasto, ing: r.ing });
    }
    dlg.close();
    document.querySelector('#apri-carrello').click();
  }

  async function profilo() {
    let dati;
    try { dati = await api('api/account'); }
    catch (err) {
      if (err.status === 401) { salva(); imposta(null); return modulo(false, 'Accedi di nuovo.'); }
      return dlg.replaceChildren(testa('Account'), el('p', { className: 'allarme', textContent: err.message }));
    }
    imposta(dati.cliente);
    const password = el('input', { type: 'password', autocomplete: 'current-password', placeholder: 'Password', ariaLabel: 'Password per confermare' });
    const esito = el('p', { className: 'allarme' });
    dlg.replaceChildren(testa('Ciao, ' + dati.cliente.nome), el('small', { textContent: dati.cliente.email }),
      el('h4', { textContent: 'I tuoi ordini' }),
      ...(dati.ordini.length ? dati.ordini.map(o => el('div', { className: 'voce' },
        el('b', { textContent: `${new Date(o.creato).toLocaleDateString('it-IT')} · ${euro(o.totale)} · ${o.stato}` }),
        el('small', { textContent: o.righe.map(r => `${r.qta}× ${r.nome}`).join(', ') }),
        el('button', { type: 'button', className: 'btn chiaro', textContent: 'Riordina', onclick: () => riordina(o) })))
        : [el('p', { textContent: 'Ancora nessun ordine.' })]),
      el('button', { type: 'button', className: 'btn', textContent: 'Esci', onclick: () => { salva(); imposta(null); dlg.close(); } }),
      el('details', {}, el('summary', { textContent: 'Elimina account' }),
        el('p', { textContent: 'Email e password vengono cancellate; il tuo nome viene tolto dagli ordini.' }), password,
        el('button', { type: 'button', textContent: 'Elimina definitivamente', onclick: async () => {
          try { await api('api/account', 'DELETE', { password: password.value }); salva(); imposta(null); modulo(false, 'Account eliminato.'); }
          catch (err) { esito.textContent = err.message; }
        } }), esito));
  }

  bottone.onclick = () => {
    token() ? (dlg.replaceChildren(testa('Account'), el('p', { textContent: 'Caricamento…' })), profilo()) : modulo(false);
    dlg.showModal();
  };
  imposta(null);
  if (token()) api('api/account').then(d => imposta(d.cliente)).catch(e => { if (e.status === 401) salva(); });
})();
