import * as THREE from 'three';

// Truco del juego: la silueta se corta en trozos y cada trozo se coloca en un punto distinto
// del cono de luz que va del foco (P) a la pared. Desde el foco todos encajan; desde
// cualquier otro ángulo solo parecen recortes flotando.

const N = 168; // resolución de la rejilla; el borde queda vacío
const ESCALA = 100 / (N - 16);
export const aHoja = i => (i - 8) * ESCALA; // rejilla -> hoja de 100 x 100

// Imagen -> campo suave: positivo dentro de la silueta.
export function campo(pintarEn) {
  const l = document.createElement('canvas');
  l.width = l.height = N;
  const c = l.getContext('2d', { willReadFrequently: true });
  c.translate(8, 8);
  pintarEn(c, N - 16);
  const px = c.getImageData(0, 0, N, N).data;
  let a = new Float32Array(N * N), area = 0;
  for (let i = 0; i < a.length; i++) { a[i] = px[i * 4 + 3] / 255; area += a[i]; }
  const b = new Float32Array(N * N);
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { // desenfoque 3 x 3
    let s = 0;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) s += a[(y + j) * N + x + i] * (2 - Math.abs(i)) * (2 - Math.abs(j));
    b[y * N + x] = s / 16;
  }
  return { f: b.map(v => (v - .5) * 2.4), area: area / (N - 16) ** 2 };
}

// Contornos del campo (marching squares), con el interior siempre al mismo lado.
function contornos(f) {
  const sig = new Map(), pos = new Map();
  const H = (x, y) => (y * N + x) * 2, W = (x, y) => (y * N + x) * 2 + 1;
  const corte = (a, b) => a / (a - b);
  for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) {
    const a = f[y * N + x], b = f[y * N + x + 1], c = f[(y + 1) * N + x + 1], d = f[(y + 1) * N + x];
    const k = (a > 0) | (b > 0) << 1 | (c > 0) << 2 | (d > 0) << 3;
    if (!k || k === 15) continue;
    const T = H(x, y), R = W(x + 1, y), B = H(x, y + 1), L = W(x, y);
    if (a > 0 !== b > 0) pos.set(T, [x + corte(a, b), y]);
    if (b > 0 !== c > 0) pos.set(R, [x + 1, y + corte(b, c)]);
    if (d > 0 !== c > 0) pos.set(B, [x + corte(d, c), y + 1]);
    if (a > 0 !== d > 0) pos.set(L, [x, y + corte(a, d)]);
    const s = { 1: [T, L], 2: [R, T], 3: [R, L], 4: [B, R], 5: [T, L, B, R], 6: [B, T], 7: [B, L], 8: [L, B], 9: [T, B], 10: [R, T, L, B], 11: [R, B], 12: [L, R], 13: [T, R], 14: [L, T] }[k];
    for (let i = 0; i < s.length; i += 2) sig.set(s[i], s[i + 1]);
  }
  const vueltas = [];
  while (sig.size) {
    const ini = sig.keys().next().value, v = [];
    let e = ini;
    while (sig.has(e)) { v.push(pos.get(e)); const n = sig.get(e); sig.delete(e); e = n; }
    if (v.length > 3) vueltas.push(simplificar(v).map(([x, y]) => new THREE.Vector2(aHoja(x), aHoja(y))));
  }
  return vueltas.filter(v => v.length > 2);
}
function simplificar(v) {
  const usar = new Uint8Array(v.length), m = v.length >> 1, n = v.length;
  usar[0] = usar[m] = 1;
  const pila = [[0, m], [m, n]];
  while (pila.length) {
    const [i, j] = pila.pop(), a = v[i], b = v[j % n];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    let peor = .14, k = -1;
    for (let q = i + 1; q < j; q++) { const d = Math.abs((v[q][0] - a[0]) * dy - (v[q][1] - a[1]) * dx) / l; if (d > peor) { peor = d; k = q; } }
    if (k > 0) { usar[k] = 1; pila.push([i, k], [k, j]); }
  }
  return v.filter((_, i) => usar[i]);
}
const dentro = (p, v) => {
  let r = false;
  for (let i = 0, j = v.length - 1; i < v.length; j = i++)
    if (v[i].y > p.y !== v[j].y > p.y && p.x < (v[j].x - v[i].x) * (p.y - v[i].y) / (v[j].y - v[i].y) + v[i].x) r = !r;
  return r;
};

// Corta la silueta en `n` trozos (celdas de Voronoi) y devuelve sus polígonos con huecos.
function trocear(f, n, r) {
  const libres = [];
  for (let i = 0; i < f.length; i++) if (f[i] > .3) libres.push(i);
  const xy = i => [i % N, Math.floor(i / N)];
  const semillas = [];
  while (semillas.length < n) { // cada semilla, lejos de las demás
    let mejor, dm = -1;
    for (let k = 0; k < 9; k++) {
      const p = xy(libres[Math.floor(r() * libres.length)]);
      const d = Math.min(1e9, ...semillas.map(s => Math.hypot(s[0] - p[0], s[1] - p[1])));
      if (d > dm) { dm = d; mejor = p; }
    }
    semillas.push(mejor);
  }
  const campos = semillas.map(() => new Float32Array(N * N).fill(-1));
  for (let i = 0; i < f.length; i++) {
    if (f[i] < -1.15) continue;
    const [x, y] = xy(i), d = semillas.map(s => Math.hypot(s[0] - x, s[1] - y));
    let a = 0, b = -1;
    for (let k = 1; k < n; k++) if (d[k] < d[a]) { b = a; a = k; } else if (b < 0 || d[k] < d[b]) b = k;
    for (let k = 0; k < n; k++) // +0.9: los trozos se solapan un pelo para que no se cuele la luz
      campos[k][i] = Math.max(-1, Math.min(f[i], (k === a ? d[b] - d[a] : d[a] - d[k]) + .9));
  }
  const trozos = [];
  for (const c of campos) {
    const v = contornos(c), area = p => THREE.ShapeUtils.area(p);
    const fuera = v.filter(p => area(p) > 0), huecos = v.filter(p => area(p) < 0);
    for (const p of fuera) if (area(p) > .6) trozos.push({ borde: p, huecos: huecos.filter(h => dentro(h[0], p)) });
  }
  return trozos;
}

export const LADO = .072; // hoja -> pared
// Construye las piezas. P = foco, C = centro de la figura en la pared, M = centro de la escultura.
export function esculpir({ f, n, r, P, C, M }) {
  const trozos = trocear(f, n, r), t = trozos.length;
  const profundidad = trozos.map((_, i) => (i + .5) / t).sort(() => r() - .5);
  return trozos.map(({ borde, huecos }, i) => {
    const grosor = .01 + r() * .018, medio = .405 + profundidad[i] * .19, k0 = medio - grosor / 2, k1 = medio + grosor / 2;
    const pts = [borde, ...huecos], caras = THREE.ShapeUtils.triangulateShape(borde, huecos), todos = pts.flat(), v = [];
    const en = (q, k) => {
      const x = C.x + (q.x - 50) * LADO, y = C.y - (q.y - 50) * LADO;
      return [P.x + (x - P.x) * k - M.x, P.y + (y - P.y) * k - M.y, P.z + (C.z - P.z) * k - M.z];
    };
    for (const [a, b, c] of caras) {
      v.push(...en(todos[a], k0), ...en(todos[b], k0), ...en(todos[c], k0));
      v.push(...en(todos[c], k1), ...en(todos[b], k1), ...en(todos[a], k1));
    }
    for (const l of pts) for (let j = 0; j < l.length; j++) {
      const a = l[j], b = l[(j + 1) % l.length];
      v.push(...en(a, k0), ...en(a, k1), ...en(b, k0), ...en(b, k0), ...en(a, k1), ...en(b, k1));
    }
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    geo.computeVertexNormals();
    return { geo, k1, x: borde.reduce((s, p) => s + p.x, 0) / borde.length };
  });
}

// Punto más "gordo" de la silueta: ahí van los ojos de los dibujos propios.
export function centroGordo(f) {
  let m = [50, 50], mejor = -1;
  for (let y = 8; y < N - 8; y += 3) for (let x = 8; x < N - 8; x += 3) {
    let d = 0;
    if (f[y * N + x] <= 0) continue;
    for (d = 1; d < 40; d++) {
      let ok = true;
      for (let a = 0; a < 12 && ok; a++) {
        const i = Math.round(x + Math.cos(a * .5236) * d), j = Math.round(y + Math.sin(a * .5236) * d);
        ok = i >= 0 && j >= 0 && i < N && j < N && f[j * N + i] > 0;
      }
      if (!ok) break;
    }
    if (d > mejor) { mejor = d; m = [aHoja(x), aHoja(y)]; }
  }
  return { x: m[0], y: m[1], radio: mejor * ESCALA };
}
