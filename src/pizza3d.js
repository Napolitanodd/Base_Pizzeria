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

function crea(contenitore) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
  catch { return null; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  contenitore.append(renderer.domElement);

  const scena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 50);
  camera.position.set(0, 4.3, 4.3);
  const controlli = new OrbitControls(camera, renderer.domElement);
  Object.assign(controlli, { enablePan: false, enableDamping: true, minDistance: 3, maxDistance: 8,
    maxPolarAngle: Math.PI * .46, autoRotate: !matchMedia('(prefers-reduced-motion: reduce)').matches, autoRotateSpeed: 1 });

  scena.add(new THREE.HemisphereLight(0xfff4e0, 0x6b4a30, 2));
  const sole = new THREE.DirectionalLight(0xffffff, 1.6);
  sole.position.set(3, 6, 2);
  sole.castShadow = true;
  scena.add(sole);

  const materiale = (colore, ruvido = .75) => new THREE.MeshStandardMaterial({ color: colore, roughness: ruvido });
  const mesh = (geo, mat) => Object.assign(new THREE.Mesh(geo, mat), { castShadow: true, receiveShadow: true });

  const tagliere = mesh(new THREE.CylinderGeometry(2.3, 2.3, .14, 64), materiale('#8a5a33', .9));
  tagliere.position.y = -.17;
  scena.add(tagliere);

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
  scena.add(base, bordo, salsa);

  const condimenti = new THREE.Group();
  scena.add(condimenti);

  function aggiorna(ids, coloreImpasto) {
    const C = window.Catalogo.ingredienti;
    impasto.color.set(coloreImpasto);
    salsa.visible = ids.includes('pomodoro');
    condimenti.children.forEach(m => { m.geometry.dispose(); m.material.dispose(); });
    condimenti.clear();
    const ordine = ['formaggi', 'salumi', 'pesce', 'verdure', 'extra'];
    ids.filter(id => C[id].forma !== 'salsa')
      .sort((a, b) => ordine.indexOf(C[a].cat) - ordine.indexOf(C[b].cat))
      .forEach((id, livello) => {
        const c = C[id], rnd = casuale(id), geo = geometrie[c.forma](c.size), mat = materiale(c.colore);
        const sfasa = rnd() * Math.PI * 2;
        for (let i = 0; i < c.n; i++) {
          // Disposizione a spirale aurea: copre bene tutta la pizza
          const r = 1.45 * Math.sqrt((i + .5) / c.n) + (rnd() - .5) * .14;
          const a = i * 2.39996 + sfasa;
          // Il primo pezzo crea geometria e materiale, gli altri li condividono
          const m = mesh(geo, mat);
          m.position.set(Math.cos(a) * r, .125 + Math.min(livello, 8) * .022 + rnd() * .012, Math.sin(a) * r);
          m.rotation.y = rnd() * Math.PI * 2;
          condimenti.add(m);
        }
      });
  }

  new ResizeObserver(() => {
    const w = contenitore.clientWidth, h = contenitore.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = w < h ? 52 : 40;
    camera.updateProjectionMatrix();
  }).observe(contenitore);
  renderer.setAnimationLoop(() => { controlli.update(); renderer.render(scena, camera); });
  return { aggiorna };
}

window.Pizza3D = { crea };
