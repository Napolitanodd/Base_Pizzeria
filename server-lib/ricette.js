/* Grammi usati per UNA pizza. Sono valori indicativi: sostituiscili con le tue ricette. */
const impasto = (farina, acqua, lievito) => ({ [farina]: 150, acqua, lievito, sale: 4, olio: 3 });

module.exports = {
  impasti: {
    classico: impasto('farina00', 95, .5),
    lunga: impasto('farina00', 105, .3),
    integrale: impasto('farinaIntegrale', 100, .6),
    multicereali: impasto('farinaMulticereali', 100, .6),
    senzaglutine: impasto('farinaSenzaGlutine', 115, 1.5),
  },
  condimenti: {
    pomodoro: 80, fiordilatte: 90, bufala: 100, senzalattosio: 90, veg: 80, gorgonzola: 30, grana: 15, stracciatella: 50,
    cotto: 60, crudo: 50, salame: 40, salsiccia: 70, nduja: 25, mortadella: 60, tonno: 50, acciughe: 15,
    funghi: 50, cipolla: 30, peperoni: 60, olive: 20, melanzane: 60, zucchine: 60, patate: 70, friarielli: 70,
    rucola: 15, pomodorini: 60, basilico: 3, pesto: 20, pistacchi: 10, tartufo: 20, fichi: 30,
  },
  nomiBase: {
    farina00: 'Farina 00', farinaIntegrale: 'Farina integrale', farinaMulticereali: 'Farina multicereali',
    farinaSenzaGlutine: 'Farina senza glutine', acqua: 'Acqua', lievito: 'Lievito di birra', sale: 'Sale', olio: 'Olio extravergine',
  },
};
