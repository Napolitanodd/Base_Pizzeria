/* Vetrina 3D in apertura ed effetti di profondità. */
(function () {
  const C = window.Catalogo;
  const { $, euro, personalizza } = window.App;

  const scelte = ['margherita', 'diavola', 'crudobufala', 'pistacchiosa', 'calabra', 'ortolana']
    .map(id => C.pizze.find(p => p.id === id)).filter(Boolean);
  if (!scelte.length) scelte.push(...C.pizze);
  const vista = window.Pizza3D?.vetrina($('#vetrina3d'));
  let n = 0;
  function mostra(passo) {
    n = (n + passo + scelte.length) % scelte.length;
    const p = scelte[n];
    $('#v-nome').textContent = p.nome;
    $('#v-prezzo').textContent = euro(p.prezzo);
    vista?.aggiorna(p.ing, C.impasti.classico.colore);
  }
  $('#v-prima').onclick = () => mostra(-1);
  $('#v-dopo').onclick = () => mostra(1);
  $('#v-ordina').onclick = () => personalizza(scelte[n]);
  $('#v-scomponi').onclick = e => {
    const aperta = e.target.getAttribute('aria-pressed') !== 'true';
    e.target.setAttribute('aria-pressed', aperta);
    e.target.textContent = aperta ? 'Ricomponi la pizza' : 'Scomponi gli strati';
    vista?.scomponi(aperta);
  };
  if (!vista) { $('#vetrina3d').hidden = true; $('#v-scomponi').hidden = true; }
  mostra(0);

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Il logo si inclina seguendo il puntatore
  const intro = $('.intro'), logo = $('.marchio');
  intro.onpointermove = e => {
    const r = intro.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    logo.style.transform = `perspective(700px) rotateY(${x * 28}deg) rotateX(${-y * 22}deg)`;
  };
  intro.onpointerleave = () => { logo.style.transform = ''; };

  // Le sezioni si "alzano" mentre entrano nello schermo
  if (window.IntersectionObserver) {
    const entra = new IntersectionObserver(voci => voci.forEach(v => {
      if (!v.isIntersecting) return;
      v.target.classList.add('su');
      entra.unobserve(v.target);
      // tolta la trasformazione, le finestre e il quaderno lavorano in piano
      v.target.addEventListener('transitionend', () => v.target.classList.remove('entra', 'su'), { once: true });
    }), { threshold: .05 });
    document.querySelectorAll('.intolleranze, #crea').forEach(s => { s.classList.add('entra'); entra.observe(s); });
  }
})();
