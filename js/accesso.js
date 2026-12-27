/* Schermata di accesso per Cucina e Gestione. La password la controlla il server. */
(function () {
  const el = (tag, props = {}, ...figli) => { const e = Object.assign(document.createElement(tag), props); e.append(...figli); return e; };
  const leggi = () => { try { return sessionStorage.getItem('pin'); } catch { return null; } };

  if (leggi()) {
    document.querySelector('header nav').append(el('button', { type: 'button', className: 'btn chiaro', textContent: 'Esci',
      onclick: () => { sessionStorage.removeItem('pin'); location.href = 'index.html'; } }));
  }

  window.Accesso = {
    chiedi() {
      if (document.querySelector('.accesso')) return;
      sessionStorage.removeItem('pin');
      const campo = el('input', { type: 'password', name: 'password', autocomplete: 'current-password', required: true });
      const errore = el('p', { className: 'allarme' }); errore.setAttribute('role', 'alert');
      const form = el('form', { className: 'card' },
        el('h2', { textContent: '🔒 Area riservata' }),
        el('label', {}, 'Password', campo), errore,
        el('button', { className: 'btn', textContent: 'Entra' }));
      form.onsubmit = async e => {
        e.preventDefault();
        errore.textContent = '';
        try {
          const res = await fetch('api/ordini', { headers: { 'X-Pin': campo.value } });
          if (res.ok) { sessionStorage.setItem('pin', campo.value); location.reload(); return; }
          errore.textContent = res.status === 429 ? 'Troppi tentativi, attendi 5 minuti.' : res.status === 401 ? 'Password errata.' : 'Server non disponibile, riprova.';
        } catch { errore.textContent = 'Connessione assente, riprova.'; }
        campo.select();
      };
      document.querySelector('main').hidden = true;
      document.body.append(el('div', { className: 'accesso' }, form));
      campo.focus();
    },
  };
})();
