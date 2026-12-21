let ctx, salida, activo = true;
export function despertar() {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      salida = ctx.createGain();
      salida.gain.value = activo ? 1 : 0;
      salida.connect(ctx.destination);
    }
    ctx.resume();
  } catch { ctx = null; }
}
export function silenciar(v) { activo = !v; if (ctx) salida.gain.value = activo ? 1 : 0; }

// Kalimba: una nota pura con un armónico que muere rápido.
export function nota(semitono, vol = .16, espera = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + espera, base = 261.63 * 2 ** (semitono / 12);
  for (const [f, v, d] of [[1, vol, 1.1], [3.01, vol * .3, .18], [6.2, vol * .12, .06]]) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = base * f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + .004);
    g.gain.exponentialRampToValueAtTime(.0008, t + d);
    o.connect(g).connect(salida);
    o.start(t);
    o.stop(t + d);
  }
}
const ESCALA = [0, 3, 5, 7, 10];
export const escalon = i => 12 * Math.floor(i / 5) + ESCALA[i % 5];
