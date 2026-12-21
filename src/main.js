import '@fontsource/londrina-solid/latin-400.css';
import '@fontsource/londrina-solid/latin-900.css';
import './estilo.css';
import * as THREE from 'three';
import { FIGURAS, pintar } from './figuras.js';
import { campo, esculpir, centroGordo, LADO } from './escultura.js';
import * as S from './sonido.js';

const $ = id => document.getElementById(id);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { PI, exp, abs, sin, min, max, floor, random } = Math;
const mezcla = (a, b, t) => a + (b - a) * t;
const suave = t => t * t * (3 - 2 * t);
const CLAVE = 'sombra-secreta', TOPE = 12;
const lienzo = $('escena');

// ---------- Escena ----------
const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false; // solo se recalcula cuando algo se mueve
const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(35, 1, .1, 100);
const muro = new THREE.Mesh(new THREE.PlaneGeometry(90, 60), new THREE.MeshLambertMaterial({ emissive: '#2a1570' })); // la emisión tiñe la sombra de violeta
muro.receiveShadow = true;
const foco = new THREE.SpotLight('#fff4dc', 4.3, 0, .86, .5, 0);
foco.castShadow = true;
foco.shadow.mapSize.setScalar(matchMedia('(pointer: coarse)').matches ? 2048 : 4096);
foco.shadow.camera.near = 5;
foco.shadow.camera.far = 40;
foco.shadow.bias = -.0004;
const ambiente = new THREE.AmbientLight('#8f7bff', .85);
const escultura = new THREE.Group(), ojos = new THREE.Group();
escena.add(muro, foco, foco.target, ambiente, escultura, ojos);

// Motas de polvo en el haz de luz
const motas = (() => {
  const p = new Float32Array(150 * 3);
  for (let i = 0; i < 150; i++) p.set([(random() - .5) * 22, (random() - .5) * 16, 2 + random() * 14], i * 3);
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ color: '#fff', size: .045, transparent: true, opacity: .55, depthWrite: false }));
})();
escena.add(motas);

const MUROS = ['#f7c12e', '#f58fb0', '#6cc3e6', '#f36b42', '#9ccf5c', '#bf9bea'];
const RECORTES = ['#1f4fd1', '#ff5a3c', '#ffd23f', '#149a6b', '#ff8fbe', '#fff8ea', '#3a1f78'];
const materiales = RECORTES.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .6, side: THREE.DoubleSide }));

// ---------- Disposición: escultura a un lado, sombra al otro ----------
const C = V(0, 0, 0), M = V(0, 0, 9), P = V(0, 0, 18);
let vertical = null;
function disponer() {
  const a = innerWidth / innerHeight, v = a < 1.15;
  renderer.setPixelRatio(min(devicePixelRatio, 1.75));
  renderer.setSize(innerWidth, innerHeight, false);
  camara.aspect = a;
  camara.fov = 2 * Math.atan(v ? max(.44, 4.3 / (22 * a)) : max(.31, 9 / (22 * a))) * 180 / PI;
  camara.updateProjectionMatrix();
  if (v === vertical) return;
  vertical = v;
  if (v) { C.set(0, 2.9, 0); M.set(0, -1.7, 9); } else { C.set(4.1, .1, 0); M.set(-2.9, -.2, 9); }
  P.copy(M).multiplyScalar(2).sub(C);
  foco.position.copy(P);
  foco.target.position.set(C.x * .3, C.y * .5, 0);
  if (actual) montar();
}

// ---------- Partida ----------
let guardado = { resueltas: [], mias: [], ultima: 0 };
try {
  const g = JSON.parse(localStorage.getItem(CLAVE));
  if (Array.isArray(g?.resueltas) && Array.isArray(g.mias)) guardado = { ...guardado, ...g };
} catch { /* sin almacenamiento */ }
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(guardado)); return true; } catch { return false; } };

let actual = null, piezas = [], giro = { x: 0, y: 0 }, inercia = { x: 0, y: 0 }, estado = 'jugar', tGana = 0, reloj = 0, pistas = 0, tiempo = 0, ayuda = null, tocado = false;
const raton = { x: 0, y: 0 };

function azar(semilla) {
  let a = semilla;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function imagen(src) {
  return new Promise((si, no) => { const i = new Image(); i.onload = () => si(i); i.onerror = no; i.src = src; });
}

async function abrir(id) { // id: número de nivel, o la clave de un dibujo propio
  const mia = typeof id === 'string' ? guardado.mias.find(m => m.id === id) : null;
  if (!mia && !FIGURAS[id]) id = 0;
  const n = mia ? guardado.mias.indexOf(mia) + 2 : id;
  let f;
  if (mia) { const i = await imagen(mia.img); f = campo((c, t) => c.drawImage(i, 0, 0, t, t)).f; } else f = campo((c, t) => pintar(c, FIGURAS[id], t)).f;
  let vista;
  if (mia) {
    const g = centroGordo(f), s = min(1.4, max(.5, g.radio / 9)), dx = 5.5 * s;
    vista = [[g.x - dx, g.y, s], [g.x + dx, g.y, s]];
  } else vista = FIGURAS[id].ojos;
  const r = azar(mia ? parseInt(id.slice(1), 36) | 0 : id * 77 + 5);
  actual = { id, f, ojos: vista, nombre: mia ? mia.nombre : FIGURAS[id].nombre, trozos: mia ? 16 : min(24, 9 + floor(id * 1.4)), semilla: floor(r() * 1e9), color: MUROS[n % MUROS.length] };
  // Siempre empieza lejos de la solución y sin quedar del revés
  giro.y = (r() < .5 ? -1 : 1) * (1.15 + r() * 1.1);
  giro.x = (r() < .5 ? -1 : 1) * (.55 + r() * .65);
  actual.inicio = { ...giro };
  if (!mia) { guardado.ultima = id; guardar(); }
  empezar();
  montar();
}
function empezar() {
  Object.assign(giro, actual.inicio);
  inercia.x = inercia.y = reloj = pistas = 0;
  ayuda = null;
  estado = 'jugar';
  document.body.classList.remove('ganado');
  $('victoria').hidden = true;
  const mia = typeof actual.id === 'string';
  $('nivel').textContent = mia ? 'Figura tuya' : `${actual.id + 1} de ${FIGURAS.length}`;
  muro.material.color.set(actual.color);
  document.documentElement.style.setProperty('--muro', actual.color);
  ojos.visible = false;
  for (const p of piezas) { p.m.position.set(0, 0, 0); p.m.scale.setScalar(1); p.cayo = false; }
}
function montar() {
  for (const p of piezas) { escultura.remove(p.m); p.m.geometry.dispose(); }
  const r = azar(actual.semilla), muroN = MUROS.indexOf(actual.color);
  // No se usa el color de recorte que se perdería contra la pared
  const mats = materiales.filter((_, i) => i !== [2, 4, -1, 1, -1, -1][muroN]);
  let ultimo = -1;
  piezas = esculpir({ f: actual.f, n: actual.trozos, r, P, C, M }).sort((a, b) => a.x - b.x).map((g, i) => {
    let c;
    do c = floor(r() * mats.length); while (c === ultimo);
    ultimo = c;
    const m = new THREE.Mesh(g.geo, mats[c]);
    m.castShadow = m.receiveShadow = true;
    escultura.add(m);
    return { m, s: .996 / g.k1, espera: .35 + i * .07 };
  });
  ojos.clear();
  for (const [x, y, s] of actual.ojos) {
    const o = new THREE.Group(), b = new THREE.Mesh(new THREE.CircleGeometry(.3, 32), new THREE.MeshBasicMaterial({ color: '#fff' }));
    const borde = new THREE.Mesh(new THREE.CircleGeometry(.36, 32), new THREE.MeshBasicMaterial({ color: '#281a4a' }));
    const n = new THREE.Mesh(new THREE.CircleGeometry(.16, 24), new THREE.MeshBasicMaterial({ color: '#281a4a' }));
    borde.position.z = -.01;
    n.position.z = .01;
    [borde, b, n].forEach((x, i) => { // siempre por encima de los recortes
      x.renderOrder = 10 + i;
      x.material.depthTest = false;
      x.material.transparent = true;
    });
    o.add(borde, b, n);
    o.position.set((x - 50) * LADO, (50 - y) * LADO, 0);
    o.userData = { n, s };
    ojos.add(o);
  }
}

const q = new THREE.Quaternion(), qx = new THREE.Quaternion(), qy = new THREE.Quaternion(), EX = V(1, 0, 0), EY = V(0, 1, 0);
function orientar() {
  q.multiplyQuaternions(qx.setFromAxisAngle(EX, giro.x), qy.setFromAxisAngle(EY, giro.y));
  escultura.quaternion.copy(q);
  return 2 * Math.acos(min(1, abs(q.w))) * 180 / PI;
}
const redondo = a => a - Math.round(a / (2 * PI)) * 2 * PI;

function ganar() {
  estado = 'gana';
  tGana = 0;
  // Se elige la vuelta más corta hasta la posición exacta
  giro.x = redondo(giro.x); giro.y = redondo(giro.y);
  if (abs(giro.x) > PI / 2 && abs(giro.y) > PI / 2) { // la misma orientación escrita de otra forma
    giro.x -= PI * Math.sign(giro.x); giro.y -= PI * Math.sign(giro.y);
  }
  actual.desde = { ...giro };
  [0, 7, 12].forEach((s, i) => S.nota(s, .14, i * .05));
  if (!guardado.resueltas.includes(actual.id)) { guardado.resueltas.push(actual.id); guardar(); }
  document.body.classList.add('ganado');
}
function celebrar() {
  estado = 'vivo';
  const n = actual.nombre, mia = typeof actual.id === 'string';
  $('nombre').textContent = `¡Es ${n}!`;
  const s = Math.round(reloj), t = s < 60 ? `${s} s` : `${floor(s / 60)} min ${s % 60} s`;
  $('resumen').textContent = `La descubriste en ${t}${pistas ? ` con ${pistas} ${pistas === 1 ? 'pista' : 'pistas'}` : ' y sin pistas'}.`;
  $('borrar').hidden = !mia;
  $('siguiente').textContent = mia ? 'Seguir jugando' : actual.id === FIGURAS.length - 1 ? 'Volver a la primera' : 'Siguiente';
  $('victoria').hidden = false;
  $('siguiente').focus({ preventScroll: true });
  [12, 15, 19, 24].forEach((x, i) => S.nota(x, .15, i * .09));
}

// ---------- Bucle ----------
let calorVisto = '';
function medir(ang) {
  const alReves = abs(abs(redondo(giro.y)) - PI) < .3 && abs(redondo(giro.x)) < .3;
  const [t, fondo, letra] = alReves ? ['Casi, pero está de espaldas', '#281a4a', '#fff8ea'] : ang < 16 ? ['¡Te quemas!', '#e8320f', '#fff'] : ang < 36 ? ['Caliente', '#ff9a2e', '#281a4a'] : ang < 70 ? ['Tibio', '#ffe07a', '#281a4a'] : ['Frío', '#d9efff', '#281a4a'];
  if (t !== calorVisto) { $('calor').textContent = calorVisto = t; $('calor').style.background = fondo; $('calor').style.color = letra; }
}
const camMeta = V(0, 0, 22);
function paso(dt) {
  tiempo += dt;
  if (!actual) return;
  escultura.position.copy(M);
  let cerca = 0;
  if (estado === 'jugar') {
    if (tocado) reloj += dt;
    if (teclas.size) {
      const k = 1.5 * dt, t = c => teclas.has(c);
      giro.y += (t('ArrowRight') - t('ArrowLeft')) * k;
      giro.x += (t('ArrowDown') - t('ArrowUp')) * k;
    }
    if (ayuda) {
      ayuda.t = min(1, ayuda.t + dt / 1.1);
      const e = suave(ayuda.t);
      giro.x = mezcla(ayuda.x, ayuda.x2, e); giro.y = mezcla(ayuda.y, ayuda.y2, e);
      if (ayuda.t === 1) ayuda = null;
    } else if (!dedos.size) {
      giro.x += inercia.x; giro.y += inercia.y;
      const f = exp(-dt * 5);
      inercia.x *= f; inercia.y *= f;
    }
    const ang = orientar();
    cerca = max(0, 1 - ang / 70);
    medir(ang);
    if (ang < (dedos.size || teclas.size ? 4.5 : 8)) ganar();
  } else {
    tGana += dt;
    const e = suave(min(1, tGana / .35));
    giro.x = actual.desde.x * (1 - e); giro.y = actual.desde.y * (1 - e);
    orientar();
    cerca = 1;
    // Cada pieza viaja por su propio rayo de luz: la sombra no cambia mientras se arma el mosaico.
    let listas = 0;
    piezas.forEach((p, i) => {
      const t = min(1, max(0, (tGana - p.espera) / .75)), k = mezcla(1, p.s, t * t * (2.2 - 1.2 * t));
      p.m.scale.setScalar(k);
      p.m.position.set((P.x - M.x) * (1 - k), (P.y - M.y) * (1 - k), (P.z - M.z) * (1 - k));
      if (t === 1) { listas++; if (!p.cayo) { p.cayo = true; S.nota(S.escalon(i % 15), .1); } }
    });
    if (listas === piezas.length) {
      if (estado === 'gana') { estado = 'vivo'; actual.nace = tiempo + .25; ojos.visible = true; setTimeout(celebrar, 450); }
      const t = tiempo - actual.nace, salto = max(0, sin(t * 4.2)) * (t > 0 ? .28 * exp(-t * .25) + .04 : 0);
      escultura.position.y += salto;
      ojos.position.set(C.x + (P.x - C.x) * .04, C.y + (P.y - C.y) * .04 + salto, .72);
      const parpadeo = (t % 3.4) > 3.25 ? .1 : 1;
      for (const o of ojos.children) {
        const nace = min(1, max(0, t * 4)), s = o.userData.s * (nace < 1 ? nace * (1.6 - .6 * nace) : 1);
        o.scale.set(max(.001, s), max(.001, s * parpadeo), 1);
        o.userData.n.position.x += (raton.x * .13 - o.userData.n.position.x) * .15;
        o.userData.n.position.y += (raton.y * .13 - o.userData.n.position.y) * .15;
      }
    }
  }
  foco.intensity = 3.7 + cerca * 1.1;
  const gana = estado !== 'jugar';
  if (!gana) camMeta.set(raton.x * .7, raton.y * .45, 22);
  else if (vertical) camMeta.set(raton.x * .3, C.y - 1.9 + raton.y * .2, 21);
  else camMeta.set(C.x - 3.1 + raton.x * .4, C.y + raton.y * .3, 17.5);
  camara.position.lerp(camMeta, 1 - exp(-dt * (gana ? 2.2 : 5)));
  const mp = motas.geometry.attributes.position;
  for (let i = 0; i < mp.count; i++) { let y = mp.getY(i) + dt * (.05 + (i % 7) * .02); if (y > 8) y = -8; mp.setY(i, y); mp.setX(i, mp.getX(i) + sin(tiempo * .4 + i) * dt * .08); }
  mp.needsUpdate = true;
}

// ---------- Controles ----------
const dedos = new Map(), teclas = new Set();
let ultimoMov = 0;
function primerGesto() {
  S.despertar();
  if (!tocado) { tocado = true; $('consigna').style.opacity = 0; }
}
lienzo.addEventListener('pointerdown', e => {
  primerGesto();
  try { lienzo.setPointerCapture(e.pointerId); } catch { /* puntero sintético */ }
  dedos.set(e.pointerId, [e.clientX, e.clientY]);
  inercia.x = inercia.y = 0;
  ayuda = null;
});
lienzo.addEventListener('pointermove', e => {
  raton.x = e.clientX / innerWidth * 2 - 1;
  raton.y = 1 - e.clientY / innerHeight * 2;
  const d = dedos.get(e.pointerId);
  if (!d || estado !== 'jugar') return;
  const k = .0065 / dedos.size, dx = (e.clientX - d[0]) * k, dy = (e.clientY - d[1]) * k;
  d[0] = e.clientX; d[1] = e.clientY;
  giro.y += dx; giro.x += dy;
  inercia.x = dy * .25; inercia.y = dx * .25;
  ultimoMov = e.timeStamp;
});
for (const t of ['pointerup', 'pointercancel']) lienzo.addEventListener(t, e => {
  dedos.delete(e.pointerId);
  if (e.timeStamp - ultimoMov > 60) inercia.x = inercia.y = 0; // si paró antes de soltar, se queda donde la dejó
});
addEventListener('keydown', e => {
  if (!e.code.startsWith('Arrow') || document.querySelector('dialog[open]') || estado !== 'jugar') return;
  e.preventDefault();
  primerGesto();
  ayuda = null;
  teclas.add(e.code);
});
addEventListener('keyup', e => teclas.delete(e.code));
addEventListener('blur', () => { teclas.clear(); dedos.clear(); });

$('pista').onclick = () => {
  if (estado !== 'jugar' || ayuda) return;
  primerGesto();
  pistas++;
  S.nota(5, .12);
  const x = redondo(giro.x), y = redondo(giro.y); // acerca a poco menos de la mitad del camino
  Object.assign(giro, { x, y });
  ayuda = { t: 0, x, y, x2: x * .55, y2: y * .55 };
  inercia.x = inercia.y = 0;
};
$('siguiente').onclick = () => abrir(typeof actual.id === 'string' ? guardado.ultima : (actual.id + 1) % FIGURAS.length);
$('repetir').onclick = empezar;
$('sonido').onclick = e => {
  const si = e.currentTarget.getAttribute('aria-pressed') !== 'true';
  e.currentTarget.setAttribute('aria-pressed', si);
  S.despertar();
  S.silenciar(!si);
  S.nota(7);
};
for (const b of document.querySelectorAll('.cerrar')) b.onclick = () => b.closest('dialog').close();

// ---------- Galería ----------
function cuadro(id, src, texto, etiqueta) {
  const b = document.createElement('button');
  b.setAttribute('aria-label', etiqueta);
  if (src) { const i = new Image(); i.src = src; i.alt = ''; b.append(i); } else b.textContent = texto;
  b.onclick = () => { $('galeria').close(); abrir(id); };
  return b;
}
$('abrir-galeria').onclick = () => {
  const l = document.createElement('canvas'), c = l.getContext('2d');
  l.width = l.height = 160;
  $('cuadros').replaceChildren(...FIGURAS.map((f, i) => {
    if (!guardado.resueltas.includes(i)) return cuadro(i, null, i + 1, `Figura ${i + 1}, sin resolver`);
    c.clearRect(0, 0, 160, 160);
    c.fillStyle = c.strokeStyle = '#281a4a';
    pintar(c, f, 160);
    return cuadro(i, l.toDataURL(), '', f.nombre);
  }));
  $('mias').replaceChildren(...guardado.mias.map((m, i) => guardado.resueltas.includes(m.id) ? cuadro(m.id, m.img, '', m.nombre) : cuadro(m.id, null, '?', `Tu figura ${i + 1}, sin resolver`)));
  $('t-mias').hidden = $('mias').hidden = !guardado.mias.length;
  $('galeria').showModal();
};

// ---------- Dibujar ----------
const hoja = $('hoja'), tinta = hoja.getContext('2d');
const CONSEJO = $('consejo').textContent;
let trazo = null, borrando = false;
$('abrir-dibujo').onclick = () => { $('consejo').textContent = CONSEJO; $('dibujo').showModal(); };
const enHoja = e => { const r = hoja.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 640, (e.clientY - r.top) / r.height * 640]; };
function trazar(a, b) {
  tinta.globalCompositeOperation = borrando ? 'destination-out' : 'source-over';
  tinta.strokeStyle = '#281a4a';
  tinta.lineWidth = +$('grosor').value;
  tinta.lineCap = tinta.lineJoin = 'round';
  tinta.beginPath();
  tinta.moveTo(...a);
  tinta.lineTo(b[0] + .01, b[1]);
  tinta.stroke();
}
hoja.addEventListener('pointerdown', e => { try { hoja.setPointerCapture(e.pointerId); } catch { /* puntero sintético */ } trazo = enHoja(e); trazar(trazo, trazo); });
hoja.addEventListener('pointermove', e => { if (trazo) { const p = enHoja(e); trazar(trazo, p); trazo = p; } });
for (const t of ['pointerup', 'pointercancel']) hoja.addEventListener(t, () => { trazo = null; });
const herramienta = g => { borrando = g; $('goma').setAttribute('aria-pressed', g); $('pincel').setAttribute('aria-pressed', !g); };
$('pincel').onclick = () => herramienta(false);
$('goma').onclick = () => herramienta(true);
$('limpiar').onclick = () => { tinta.clearRect(0, 0, 640, 640); herramienta(false); };
$('crear').onclick = () => {
  // Se centra y se agranda para que siempre llene la pared
  const px = tinta.getImageData(0, 0, 640, 640).data;
  let x0 = 640, y0 = 640, x1 = -1, y1 = -1, n = 0;
  for (let y = 0; y < 640; y += 2) for (let x = 0; x < 640; x += 2) if (px[(y * 640 + x) * 4 + 3] > 127) { n++; x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); }
  if (n < 1200) { $('consejo').textContent = 'Falta tinta: dibuja algo un poco más grande.'; return; }
  if (guardado.mias.length >= TOPE) { $('consejo').textContent = `Ya tienes ${TOPE} figuras. Resuelve una y bórrala para hacer espacio.`; return; }
  const lado = max(x1 - x0, y1 - y0) + 4, l = document.createElement('canvas'), c = l.getContext('2d');
  l.width = l.height = 200;
  const k = 192 / lado;
  c.drawImage(hoja, 100 - (x0 + x1) / 2 * k, 100 - (y0 + y1) / 2 * k, 640 * k, 640 * k);
  const m = { id: 'm' + Date.now().toString(36), nombre: $('titulo').value.trim() || 'un secreto', img: l.toDataURL() };
  guardado.mias.push(m);
  guardar();
  $('titulo').value = '';
  $('limpiar').click();
  $('dibujo').close();
  abrir(m.id);
};
$('borrar').onclick = () => {
  guardado.mias = guardado.mias.filter(m => m.id !== actual.id);
  guardado.resueltas = guardado.resueltas.filter(i => i !== actual.id);
  guardar();
  abrir(guardado.ultima);
};

// ---------- Inicio ----------
addEventListener('resize', disponer);
disponer();
camara.position.copy(camMeta);
abrir(guardado.ultima);
if (import.meta.env.DEV) window.juego = { abrir, giro, ver: () => ({ estado, id: actual.id, piezas: piezas.length, giro: { ...giro } }) };
let antes = performance.now(), huellaVista = '';
renderer.setAnimationLoop(ahora => {
  const dt = min(.1, max(.001, (ahora - antes) / 1000));
  antes = ahora;
  paso(dt);
  const huella = `${giro.x},${giro.y},${escultura.position.y},${piezas[0]?.m.uuid},${estado === 'gana' ? tGana : estado}`;
  if (huella !== huellaVista) { huellaVista = huella; renderer.shadowMap.needsUpdate = true; }
  renderer.render(escena, camara);
});
