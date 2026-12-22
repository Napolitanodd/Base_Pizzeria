/* Catalogo: modifica qui pizze, ingredienti, impasti e prezzi.
   Usato sia dal browser sia dal server (che ricalcola i prezzi). */
(function (root) {
  // forma: disco | palla | foglia | striscia | anello | pezzo
  const I = (nome, cat, prezzo, allergeni, forma, colore, n, size) =>
    ({ nome, cat, prezzo, allergeni, forma, colore, n, size });

  const ingredienti = {
    pomodoro:     I('Pomodoro San Marzano', 'base', 0, [], 'salsa', '#b8301f'),
    fiordilatte:  I('Fior di latte', 'formaggi', 1.5, ['latte', 'lattosio'], 'disco', '#f6efdc', 9, .2),
    bufala:       I('Mozzarella di bufala', 'formaggi', 3, ['latte', 'lattosio'], 'disco', '#fffaf0', 6, .27),
    senzalattosio:I('Mozzarella senza lattosio', 'formaggi', 2, ['latte'], 'disco', '#f3ead0', 9, .2),
    veg:          I('Mozzarella vegetale', 'formaggi', 2, ['soia'], 'disco', '#efe3b4', 9, .19),
    gorgonzola:   I('Gorgonzola', 'formaggi', 2, ['latte', 'lattosio'], 'pezzo', '#cfd6b0', 12, .09),
    grana:        I('Scaglie di grana', 'formaggi', 1.5, ['latte', 'lattosio', 'uova'], 'striscia', '#f2d98a', 18, .09),
    stracciatella:I('Stracciatella', 'formaggi', 3, ['latte', 'lattosio'], 'palla', '#fffdf6', 7, .15),
    cotto:        I('Prosciutto cotto', 'salumi', 2, [], 'disco', '#e79a94', 8, .22),
    crudo:        I('Prosciutto crudo', 'salumi', 3, [], 'striscia', '#b5484a', 10, .24),
    salame:       I('Salame piccante', 'salumi', 2, ['lattosio'], 'disco', '#9e2a22', 14, .15),
    salsiccia:    I('Salsiccia', 'salumi', 2, [], 'pezzo', '#8a5a3c', 14, .09),
    nduja:        I('Nduja', 'salumi', 2, [], 'pezzo', '#c23b17', 10, .09),
    mortadella:   I('Mortadella al pistacchio', 'salumi', 3, ['frutta a guscio'], 'disco', '#e8a7a3', 8, .23),
    tonno:        I('Tonno', 'pesce', 2.5, ['pesce'], 'pezzo', '#c99b7d', 14, .09),
    acciughe:     I('Acciughe', 'pesce', 2, ['pesce'], 'striscia', '#6b4634', 10, .17),
    funghi:       I('Funghi freschi', 'verdure', 1.5, [], 'disco', '#c8a882', 14, .12),
    cipolla:      I('Cipolla rossa', 'verdure', 1, [], 'anello', '#8e3b73', 12, .13),
    peperoni:     I('Peperoni', 'verdure', 1.5, [], 'striscia', '#e0a21b', 16, .17),
    olive:        I('Olive nere', 'verdure', 1, [], 'anello', '#2b2024', 18, .065),
    melanzane:    I('Melanzane grigliate', 'verdure', 1.5, [], 'disco', '#5b3a5e', 9, .17),
    zucchine:     I('Zucchine', 'verdure', 1.5, [], 'disco', '#9ab65a', 12, .14),
    patate:       I('Patate al forno', 'verdure', 1.5, [], 'pezzo', '#e3b75c', 14, .11),
    friarielli:   I('Friarielli', 'verdure', 2, [], 'foglia', '#3f5c23', 18, .15),
    rucola:       I('Rucola', 'verdure', 1, [], 'foglia', '#4f7d2a', 22, .14),
    pomodorini:   I('Pomodorini', 'verdure', 1.5, [], 'palla', '#d8341f', 12, .11),
    basilico:     I('Basilico', 'extra', .5, [], 'foglia', '#2f7a2c', 7, .17),
    pesto:        I('Pesto di basilico', 'extra', 1.5, ['latte', 'lattosio', 'frutta a guscio'], 'pezzo', '#5c8a1e', 16, .06),
    pistacchi:    I('Granella di pistacchio', 'extra', 2, ['frutta a guscio'], 'pezzo', '#8fae4a', 40, .035),
    tartufo:      I('Crema al tartufo', 'extra', 3, ['latte', 'lattosio'], 'pezzo', '#4a3b2a', 18, .055),
    fichi:        I('Fichi caramellati', 'extra', 2.5, [], 'palla', '#6d2f45', 8, .12),
  };

  const impasti = {
    classico:     { nome: 'Classico', prezzo: 0,   allergeni: ['glutine'], colore: '#e8b66a', note: 'Farina tipo 0, 24 ore di lievitazione' },
    lunga:        { nome: 'Lunga lievitazione 72h', prezzo: 1.5, allergeni: ['glutine'], colore: '#dca455', note: 'Più alveolato, contiene glutine' },
    integrale:    { nome: 'Integrale', prezzo: 1,  allergeni: ['glutine'], colore: '#a9743f', note: 'Più fibre' },
    multicereali: { nome: 'Multicereali', prezzo: 1.5, allergeni: ['glutine', 'soia', 'sesamo'], colore: '#bb8749', note: 'Con semi' },
    senzaglutine: { nome: 'Senza glutine', prezzo: 2.5, allergeni: [], colore: '#efcd8e', note: 'Farine di riso e mais' },
  };

  const P = (id, nome, tipo, prezzo, ing) => ({ id, nome, tipo, prezzo, ing });
  const pizze = [
    P('margherita', 'Margherita', 'rosse', 7, ['pomodoro', 'fiordilatte', 'basilico']),
    P('marinara', 'Marinara con acciughe', 'rosse', 7.5, ['pomodoro', 'acciughe', 'olive', 'basilico']),
    P('diavola', 'Diavola', 'rosse', 9, ['pomodoro', 'fiordilatte', 'salame']),
    P('capricciosa', 'Capricciosa', 'rosse', 10, ['pomodoro', 'fiordilatte', 'cotto', 'funghi', 'olive']),
    P('tonnocipolla', 'Tonno e cipolla', 'rosse', 9.5, ['pomodoro', 'fiordilatte', 'tonno', 'cipolla']),
    P('quattroformaggi', 'Quattro formaggi', 'bianche', 10, ['fiordilatte', 'gorgonzola', 'grana', 'stracciatella']),
    P('salsicciafriarielli', 'Salsiccia e friarielli', 'bianche', 10, ['fiordilatte', 'salsiccia', 'friarielli']),
    P('boscaiola', 'Boscaiola', 'bianche', 9.5, ['fiordilatte', 'funghi', 'salsiccia']),
    P('ortolana', 'Ortolana bianca', 'bianche', 9, ['fiordilatte', 'melanzane', 'zucchine', 'peperoni']),
    P('pistacchiosa', 'Pistacchiosa', 'gourmet', 14, ['fiordilatte', 'mortadella', 'stracciatella', 'pistacchi']),
    P('tartufata', 'Tartufata', 'gourmet', 14, ['fiordilatte', 'tartufo', 'patate', 'grana']),
    P('crudobufala', 'Crudo e bufala', 'gourmet', 13.5, ['pomodorini', 'bufala', 'crudo', 'rucola']),
    P('calabra', 'Nduja e fichi', 'gourmet', 13, ['fiordilatte', 'nduja', 'fichi', 'cipolla']),
  ];

  const PREZZO_BASE = 5; // pizza costruita da zero
  const allergeni = ['glutine', 'lattosio', 'latte', 'uova', 'pesce', 'soia', 'sesamo', 'frutta a guscio'];

  // item: { pizzaId | null, impasto, ing: [id], qta }
  function prezzoUnitario(item) {
    const imp = impasti[item.impasto];
    const pizza = pizze.find(p => p.id === item.pizzaId);
    let tot = imp.prezzo + (pizza ? pizza.prezzo : PREZZO_BASE);
    // Nelle pizze del menù si pagano solo gli ingredienti non previsti dalla ricetta.
    // La sostituzione della mozzarella costa solo la differenza.
    const incluse = pizza ? [...pizza.ing] : [];
    for (const id of item.ing) {
      const k = incluse.indexOf(id);
      if (k >= 0) { incluse.splice(k, 1); continue; }
      const swap = ['senzalattosio', 'veg'].includes(id) ? incluse.indexOf('fiordilatte') : -1;
      if (swap >= 0) { incluse.splice(swap, 1); tot += ingredienti[id].prezzo - ingredienti.fiordilatte.prezzo; }
      else tot += ingredienti[id].prezzo;
    }
    return Math.round(tot * 100) / 100;
  }

  function allergeniDi(item) {
    const set = new Set(impasti[item.impasto].allergeni);
    item.ing.forEach(id => ingredienti[id].allergeni.forEach(a => set.add(a)));
    return [...set];
  }

  const api = { ingredienti, impasti, pizze, allergeni, PREZZO_BASE, prezzoUnitario, allergeniDi };
  if (typeof module !== 'undefined') module.exports = api; else root.Catalogo = api;
})(this);
