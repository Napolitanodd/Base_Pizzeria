/* Modello 3D della pizza. Dopo le modifiche: npm run build */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// Numeri pseudo-casuali ripetibili: ogni ingrediente resta sempre allo stesso posto
function casuale(testo) {
  let h = 2166136261;
  for (const c of testo) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
}

const geometrie = {
  disco: s => new THREE.CylinderGeometry(s, s, .035, 24),
  palla: s => new THREE.SphereGeometry(s, 16, 12).scale(1, .55, 1),
  foglia: s => new THREE.SphereGeometry(s, 12, 8).scale(1, .12, .55),
  striscia: s => new THREE.CapsuleGeometry(s * .17, s * 1.5, 4, 8).rotateZ(Math.PI / 2).scale(1, .6, 1.4),
  anello: s => new THREE.TorusGeometry(s, s * .25, 8, 20).rotateX(Math.PI / 2),
  pezzo: s => new THREE.DodecahedronGeometry(s).scale(1, .65, 1),
};

const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const materiale = (colore, ruvido = .75) => new THREE.MeshStandardMaterial({ color: colore, roughness: ruvido });
const mesh = (geo, mat) => Object.assign(new THREE.Mesh(geo, mat), { castShadow: true, receiveShadow: true });

// Scena, luci, ridimensionamento e ciclo di disegno (fermo quando non si vede)
function palco(contenitore, ognifotogramma) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
  catch { return null; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  contenitore.append(renderer.domElement);
  const scena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 60);
  camera.position.set(0, 4.3, 4.3);
  camera.lookAt(0, 0, 0);
  scena.add(new THREE.HemisphereLight(0xfff4e0, 0x6b4a30, 2));
  const sole = new THREE.DirectionalLight(0xffffff, 1.6);
  sole.position.set(3, 6, 2);
  sole.castShadow = true;
  scena.add(sole);
  const riflesso = new THREE.PointLight(0x22d3f5, 12, 14);
  riflesso.position.set(-3.5, 1.5, -2);
  scena.add(riflesso);

  new ResizeObserver(() => {
    const w = contenitore.clientWidth, h = contenitore.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    // Sugli schermi stretti si allarga il campo per non tagliare la pizza
    camera.fov = w / h < 1.1 ? 2 * Math.atan(Math.tan(21 * Math.PI / 180) * 1.15 / (w / h)) * 180 / Math.PI : 40;
    camera.updateProjectionMatrix();
  }).observe(contenitore);

  let prima = 0;
  const giro = t => { const dt = Math.min((t - prima) / 1000 || 0, .05); prima = t; ognifotogramma(dt, t / 1000); renderer.render(scena, camera); };
  new IntersectionObserver(([v]) => renderer.setAnimationLoop(v.isIntersecting ? giro : null)).observe(contenitore);
  return { renderer, scena, camera };
}

function costruisciPizza() {
  const gruppo = new THREE.Group();
  const impasto = materiale('#e8b66a');
  const base = mesh(new THREE.CylinderGeometry(1.8, 1.75, .18, 64), impasto);
  // Cornicione irregolare
  const geoBordo = new THREE.TorusGeometry(1.75, .19, 20, 128);
  const pos = geoBordo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(pos, i);
    const a = Math.atan2(v.y, v.x);
    const centro = new THREE.Vector3(Math.cos(a) * 1.75, Math.sin(a) * 1.75, 0);
    v.sub(centro).multiplyScalar(1 + .13 * Math.sin(a * 11) + .09 * Math.sin(a * 23 + 1)).add(centro);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geoBordo.computeVertexNormals();
  const bordo = mesh(geoBordo.rotateX(Math.PI / 2), impasto);
  bordo.position.y = .09;
  const salsa = mesh(new THREE.CylinderGeometry(1.64, 1.64, .02, 64), materiale('#b8301f', .5));
  salsa.position.y = .1;
  const condimenti = new THREE.Group();
  gruppo.add(base, bordo, salsa, condimenti);

  let presenti = new Set();
  let aperta = 0, voluta = 0; // vista "scomposta" a strati

  function aggiorna(ids, coloreImpasto) {
    const C = window.Catalogo.ingredienti;
    impasto.color.set(coloreImpasto);
    salsa.visible = ids.includes('pomodoro');
    new Set(condimenti.children.map(m => m.geometry)).forEach(g => g.dispose());
    new Set(condimenti.children.map(m => m.material)).forEach(m => m.dispose());
    condimenti.clear();
    const ordine = ['formaggi', 'salumi', 'pesce', 'verdure', 'extra'];
    ids.filter(id => C[id].forma !== 'salsa')
      .sort((a, b) => ordine.indexOf(C[a].cat) - ordine.indexOf(C[b].cat))
      .forEach((id, livello) => {
        const c = C[id], rnd = casuale(id), geo = geometrie[c.forma](c.size), mat = materiale(c.colore);
        const sfasa = rnd() * Math.PI * 2;
        const nuovo = !presenti.has(id) && !calmo();
        for (let i = 0; i < c.n; i++) {
          // Disposizione a spirale aurea: copre bene tutta la pizza
          const r = 1.45 * Math.sqrt((i + .5) / c.n) + (rnd() - .5) * .14;
          const a = i * 2.39996 + sfasa;
          const m = mesh(geo, mat);
          const y = .125 + Math.min(livello, 8) * .022 + rnd() * .012;
          m.userData = { y, livello, caduta: nuovo ? 2 + rnd() * 1.5 : 0 };
          m.position.set(Math.cos(a) * r, y + m.userData.caduta, Math.sin(a) * r);
          m.rotation.y = rnd() * Math.PI * 2;
          condimenti.add(m);
        }
      });
    presenti = new Set(ids);
  }

  function anima(dt) {
    aperta += (voluta - aperta) * Math.min(1, dt * 5);
    salsa.position.y = .1 + aperta * .3;
    for (const m of condimenti.children) {
      const u = m.userData;
      if (u.caduta) u.caduta = Math.max(0, u.caduta - dt * (2 + u.caduta * 4));
      m.position.y = u.y + u.caduta + aperta * (.45 + u.livello * .28);
    }
  }
  return { gruppo, aggiorna, anima, scomponi: si => { voluta = si ? 1 : 0; } };
}

// Visore con rotazione libera e zoom (costruttore e personalizzazione)
function crea(contenitore) {
  let controlli, pizza;
  const p = palco(contenitore, dt => { pizza.anima(dt); controlli.update(); });
  if (!p) return null;
  pizza = costruisciPizza();
  controlli = new OrbitControls(p.camera, p.renderer.domElement);
  Object.assign(controlli, { enablePan: false, enableDamping: true, minDistance: 3, maxDistance: 8,
    maxPolarAngle: Math.PI * .46, autoRotate: !calmo(), autoRotateSpeed: 1 });
  const tagliere = mesh(new THREE.CylinderGeometry(2.3, 2.3, .14, 64), materiale('#8a5a33', .9));
  tagliere.position.y = -.17;
  p.scena.add(tagliere, pizza.gruppo);
  return { aggiorna: pizza.aggiorna };
}

// Pizza sospesa in apertura: si trascina, si inclina col puntatore, si scompone
function vetrina(contenitore) {
  let pizza, orbite, anello;
  let giro = 0, spinta = 0, presa = null;
  const punta = { x: 0, y: 0 };
  const p = palco(contenitore, (dt, t) => {
    if (presa === null) { spinta *= .95; giro += spinta + (calmo() ? 0 : dt * .25); }
    pizza.anima(dt);
    pizza.gruppo.rotation.y = giro;
    pizza.gruppo.rotation.x += (punta.y * .22 - pizza.gruppo.rotation.x) * .06;
    pizza.gruppo.rotation.z += (-punta.x * .18 - pizza.gruppo.rotation.z) * .06;
    if (!calmo()) {
      pizza.gruppo.position.y = Math.sin(t * 1.4) * .07;
      orbite.rotation.y -= dt * .35;
      orbite.children.forEach((m, i) => { m.rotation.x += dt * .6; m.rotation.z += dt * .4; m.position.y = m.userData.y + Math.sin(t * 1.2 + i) * .18; });
    }
  });
  if (!p) return null;
  pizza = costruisciPizza();
  p.camera.position.set(0, 4.6, 5.8);
  p.camera.lookAt(0, .2, 0);
  // Anello luminoso nel colore del marchio e ingredienti in orbita
  anello = new THREE.Mesh(new THREE.TorusGeometry(2.35, .018, 8, 160), new THREE.MeshBasicMaterial({ color: '#22d3f5' }));
  anello.rotation.set(Math.PI / 2 - .28, .18, 0);
  orbite = new THREE.Group();
  const volanti = [['foglia', .2, '#2f7a2c'], ['palla', .15, '#d8341f'], ['anello', .15, '#2b2024'], ['palla', .17, '#fff7e6'], ['disco', .18, '#9e2a22']];
  for (let i = 0; i < 15; i++) {
    const [forma, size, colore] = volanti[i % volanti.length];
    const m = mesh(geometrie[forma](size), materiale(colore));
    const a = i / 15 * Math.PI * 2, r = 2.5 + (i % 3) * .22;
    m.userData.y = .1 + ((i * 7) % 5 - 2) * .22;
    m.position.set(Math.cos(a) * r, m.userData.y, Math.sin(a) * r);
    m.rotation.set(i, i * 2, 0);
    orbite.add(m);
  }
  p.scena.add(pizza.gruppo, anello, orbite);

  const tela = p.renderer.domElement;
  tela.style.touchAction = 'pan-y'; // sul telefono la pagina si può ancora scorrere
  tela.addEventListener('pointerdown', e => { presa = e.clientX; spinta = 0; tela.setPointerCapture(e.pointerId); });
  tela.addEventListener('pointermove', e => {
    const r = tela.getBoundingClientRect();
    if (!calmo()) { punta.x = (e.clientX - r.left) / r.width * 2 - 1; punta.y = (e.clientY - r.top) / r.height * 2 - 1; }
    if (presa !== null) { spinta = (e.clientX - presa) * .012; giro += spinta; presa = e.clientX; }
  });
  const lascia = () => { presa = null; punta.x = punta.y = 0; };
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => tela.addEventListener(n, lascia));
  return { aggiorna: pizza.aggiorna, scomponi: pizza.scomponi };
}

window.Pizza3D = { crea, vetrina };
