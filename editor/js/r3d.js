// ===================== r3d.js — mini renderizador de sprites 3D (cámara del juego) =====================
// Mundo en metros: x = este, y = norte, z = arriba. Proyección oblicua, sin corrimiento (K = 0), inclinada lo que diga el knob
// «Inclinación de la cámara» (CFG.v.inclinacion, 30° por defecto):
//   sx = (x + K*y) * S      sy = -(z*cos(inclinación) + y*sin(inclinación)) * S       (S = 18 px/m en el sprite final)
// Todo el editor la lee de acá (R3.K, R3.SYN, R3.CZ): el exportador la escribe en META y el demo la usa tal cual. Se fija al cargar el
// editor, antes que cualquier otro módulo (los rumbos de World.ANG, la cámara del visor y sus shaders la toman al cargar): cambiar el
// knob recarga la página (main.js), así todos ven la misma.
const R3 = (() => {
  const SF = 18, SS = 2, K = 0;
  let CZ = 0, SYN = 0;
  const DECALS = {};   // piezas de fachada (Gemini) cargadas por el editor: {nombre: {w, h, d}}
  // detalle: las texturas y los sprites se dibujan a SF·DET px/m (el juego los muestra a 1/DET, como a los personajes LPC).
  // DET = 1 deja todo como antes (el visor 3D del editor); la exportación sube a 5/3 (30 px/m).
  let DET = 1, TD = SF, S = TD * SS;
  function setDetalle(d) { DET = d; TD = SF * d; S = TD * SS; }
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let VIEW = [0, 1, 0];
  // la inclinación de la cámara (grados): el piso se aplasta a sin, las alturas a cos (12 decimales: 30° da SYN = 0,5 justo)
  function setInclinacion(g) { const a = (+g || 30) * Math.PI / 180; SYN = +Math.sin(a).toFixed(12); CZ = +Math.cos(a).toFixed(12); VIEW = norm([-K, 1, -SYN / CZ]); }
  setInclinacion(typeof CFG !== "undefined" && CFG.v ? CFG.v.inclinacion : 30);
  let SUN = norm([-0.52, -0.62, 0.62]);
  const LIGHT = { amb: .56, sun: .66, ao: 1, sat: 1.16, outline: .82, outlineWidth: 1.2 };
  function setLight(c) { const az = c.solAz * Math.PI / 180, el = c.solEl * Math.PI / 180;
    SUN = [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)];
    LIGHT.amb = c.ambI; LIGHT.sun = c.solI; LIGHT.ao = c.ao; LIGHT.sat = c.sat; LIGHT.outline = c.contorno; LIGHT.outlineWidth = c.contornoAncho ?? 1.2; }
  const SUNC = [1.08, 0.99, 0.86], SKY = [0.70, 0.78, 0.95], BOUNCE = [0.62, 0.55, 0.46];
  const proj = (x, y, z, s = SF) => [(x + K * y) * s, -(z * CZ + y * SYN) * s];

  // ---------- azar y ruido
  function rng(seed) { let a = seed >>> 0; const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.int = (a0, b0) => a0 + Math.floor(f() * (b0 - a0 + 1)); f.uni = (a0, b0) => a0 + f() * (b0 - a0); f.uniform = f.uni; f.pick = (arr) => arr[Math.floor(f() * arr.length)]; return f; }
  function vnoise(w, h, scale, r) {
    const gw = Math.ceil(w / scale) + 2, gh = Math.ceil(h / scale) + 2, g = new Float32Array(gw * gh);
    for (let i = 0; i < g.length; i++) g[i] = r();
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) { const fy = y / scale, iy = Math.floor(fy); let ty = fy - iy; ty = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < w; x++) { const fx = x / scale, ix = Math.floor(fx); let tx = fx - ix; tx = tx * tx * (3 - 2 * tx);
        const a = g[iy * gw + ix], b = g[iy * gw + ix + 1], c = g[(iy + 1) * gw + ix], d = g[(iy + 1) * gw + ix + 1];
        out[y * w + x] = (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty; } }
    return out;
  }
  const clamp = (v) => v < 0 ? 0 : v > 255 ? 255 : v;
  const mul = (c, f) => [clamp(c[0] * f), clamp(c[1] * f), clamp(c[2] * f)];
  const add = (c, d) => [clamp(c[0] + d), clamp(c[1] + d), clamp(c[2] + d)];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  // el mismo ruido, pero que se repite cada w × h (para una baldosa sin costura): la grilla da la vuelta
  function vnoiseCiclico(w, h, scale, r) {
    const gx = Math.max(1, Math.round(w / scale)), gy = Math.max(1, Math.round(h / scale)), g = new Float32Array(gx * gy), out = new Float32Array(w * h);
    for (let i = 0; i < g.length; i++) g[i] = r();
    for (let y = 0; y < h; y++) { const fy = y / h * gy, iy = Math.floor(fy); let ty = fy - iy; ty = ty * ty * (3 - 2 * ty); const a0 = (iy % gy) * gx, a1 = ((iy + 1) % gy) * gx;
      for (let x = 0; x < w; x++) { const fx = x / w * gx, ix = Math.floor(fx); let tx = fx - ix; tx = tx * tx * (3 - 2 * tx); const b0 = ix % gx, b1 = (ix + 1) % gx;
        out[y * w + x] = (g[a0 + b0] * (1 - tx) + g[a0 + b1] * tx) * (1 - ty) + (g[a1 + b0] * (1 - tx) + g[a1 + b1] * tx) * ty; } }
    return out;
  }

  // ---------- texturas pintadas (18 px/m)
  const px = (m) => Math.round(m * TD);
  // ---------- el vidrio de las ventanas (la ventana prendida de noche: caras.js la exporta aparte, en la hoja «ventanas», sin luz)
  // las piezas de fachada de Gemini que son ventanas (las de vidrieras de locales no: sus paredes azules parecen vidrio)
  const VENTANAS_FD = /^fd_(ventana_|ed_ventana_|ed_balcon_cerrado$|ed_balcon_puerta$|ed_bano$)/;
  // un pixel de vidrio en el dibujo de Gemini: frío (más azul que rojo) y no muy claro
  const esVidrio = (r, g, b) => b > r + 6 && b >= g - 6 && .3 * r + .59 * g + .11 * b < 200;
  // dónde está el vidrio de una pieza de fachada que es una ventana (por pixel, 1), o null: los pixeles fríos, sin las líneas de un pixel
  // (el borde de un marco: un vidrio tiene vecino de vidrio a un costado y arriba o abajo) ni las manchas de menos de 12 pixeles
  function vidrioDecal(name) {
    const im = DECALS[name]; if (!im || !VENTANAS_FD.test(name)) return null; if (im.vid !== undefined) return im.vid;
    const w = im.w, h = im.h, m = new Uint8Array(w * h), m2 = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) if (im.d[i * 4 + 3] >= 128 && esVidrio(im.d[i * 4], im.d[i * 4 + 1], im.d[i * 4 + 2])) m[i] = 1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!m[i]) continue;
      if ((x > 0 && m[i - 1] || x < w - 1 && m[i + 1]) && (y > 0 && m[i - w] || y < h - 1 && m[i + w])) m2[i] = 1; }
    const comp = new Int32Array(w * h).fill(-1), tam = []; let n = 0;
    for (let i = 0; i < w * h; i++) { if (!m2[i] || comp[i] >= 0) continue; const pila = [i], k = tam.length; comp[i] = k; let c = 0;
      while (pila.length) { const q = pila.pop(), x = q % w, y = (q / w) | 0; c++;
        for (const p of [x > 0 ? q - 1 : -1, x < w - 1 ? q + 1 : -1, y > 0 ? q - w : -1, y < h - 1 ? q + w : -1]) if (p >= 0 && m2[p] && comp[p] < 0) { comp[p] = k; pila.push(p); } }
      tam.push(c); }
    for (let i = 0; i < w * h; i++) { m2[i] = m2[i] && tam[comp[i]] >= 12 ? 1 : 0; n += m2[i]; }
    im.vid = n ? m2 : null; return im.vid;
  }
  class Tex {
    constructor(wm, hm, seed, col = [200, 200, 200], a = 255) {
      this.w = Math.max(1, px(wm)); this.h = Math.max(1, px(hm));
      this.d = new Float32Array(this.w * this.h * 4); this.r = rng(seed);
      // el vidrio de sus ventanas: vid, por texel (0 nada, 1 vidrio, 2 cortina detrás del vidrio: de noche también se ve la luz); vidrios,
      // el recuadro de cada ventana [x0, y0, x1, y1]. Lo que se pinta después encima (el parante del medio, una persiana, un postigo
      // cerrado, un texto) lo borra: rect, p y blit sacan el vidrio donde pintan
      this.vid = null; this.vidrios = null;
      for (let i = 0; i < this.w * this.h; i++) { this.d[i * 4] = col[0]; this.d[i * 4 + 1] = col[1]; this.d[i * 4 + 2] = col[2]; this.d[i * 4 + 3] = a; }
    }
    static fromPx(w, h, seed, col = [0, 0, 0], a = 0) { const t = new Tex(0.01, 0.01, seed); t.w = w; t.h = h; t.d = new Float32Array(w * h * 4);
      for (let i = 0; i < w * h; i++) { t.d[i * 4] = col[0]; t.d[i * 4 + 1] = col[1]; t.d[i * 4 + 2] = col[2]; t.d[i * 4 + 3] = a; } return t; }
    // una ventana: su vidrio en el recuadro (y su cortina en las tiras [x0, x0 + cw) y [x1 − cw, x1)); con mascara(x, y), sólo donde dice
    vidrio(x0, y0, x1, y1, cw = 0, mascara = null) { x0 = Math.max(0, x0 | 0); y0 = Math.max(0, y0 | 0); x1 = Math.min(this.w, x1 | 0); y1 = Math.min(this.h, y1 | 0);
      if (x1 <= x0 || y1 <= y0) return; if (!this.vid) this.vid = new Uint8Array(this.w * this.h);
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { if (mascara && !mascara(x, y)) continue; this.vid[y * this.w + x] = cw && (x < x0 + cw || x >= x1 - cw) ? 2 : 1; }
      (this.vidrios || (this.vidrios = [])).push([x0, y0, x1, y1]); }
    rect(x0, y0, x1, y1, c, a = 255) { x0 = Math.max(0, x0 | 0); y0 = Math.max(0, y0 | 0); x1 = Math.min(this.w, x1 | 0); y1 = Math.min(this.h, y1 | 0);
      if (this.vid) for (let y = y0; y < y1; y++) this.vid.fill(0, y * this.w + x0, y * this.w + Math.max(x0, x1));
      if (Tex.kit && this.fondo && Tex.kit.rect(this, x0, y0, x1, y1, c, a)) return;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * this.w + x) * 4; this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = a; } }
    shade(x0, y0, x1, y1, f) { x0 = Math.max(0, x0 | 0); y0 = Math.max(0, y0 | 0); x1 = Math.min(this.w, x1 | 0); y1 = Math.min(this.h, y1 | 0);
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * this.w + x) * 4; this.d[i] *= f; this.d[i + 1] *= f; this.d[i + 2] *= f; } }
    tint(x0, y0, x1, y1, c, t) { x0 = Math.max(0, x0 | 0); y0 = Math.max(0, y0 | 0); x1 = Math.min(this.w, x1 | 0); y1 = Math.min(this.h, y1 | 0);
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * this.w + x) * 4; for (let k = 0; k < 3; k++) this.d[i + k] += (c[k] - this.d[i + k]) * t; } }
    p(x, y, c) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = (y * this.w + x) * 4; this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = 255;
      if (this.vid) this.vid[y * this.w + x] = 0; }
    get(x, y) { const i = (y * this.w + x) * 4; return [this.d[i], this.d[i + 1], this.d[i + 2], this.d[i + 3]]; }
    // pega una pieza de fachada (R3.DECALS[name] = {w, h, d: RGBA bytes}) estirada a w×h, sin suavizar; devuelve false si no está
    // tint: recolorea conservando el sombreado (luminancia de cada pixel relativa a la media de la pieza)
    blit(name, x, y, w, h, tint) { const im = DECALS[name]; if (!im) return false;
      if (Tex.kit && this.fondo && Tex.kit.blit(this, name, x, y, w, h, tint)) return true; x = Math.round(x); y = Math.round(y); w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
      if (tint && im.L == null) { let s = 0, n = 0; for (let k = 0; k < im.d.length; k += 4) if (im.d[k + 3] >= 128) { s += .3 * im.d[k] + .59 * im.d[k + 1] + .11 * im.d[k + 2]; n++; } im.L = s / Math.max(1, n); }
      const vd = vidrioDecal(name);   // una ventana: su vidrio queda marcado (después de pintarla, así borra el vidrio que tapa)
      for (let j = 0; j < h; j++) { const yy = y + j; if (yy < 0 || yy >= this.h) continue; const sy = Math.min(im.h - 1, ((j + .5) * im.h / h) | 0);
        for (let i = 0; i < w; i++) { const xx = x + i; if (xx < 0 || xx >= this.w) continue; const sx = Math.min(im.w - 1, ((i + .5) * im.w / w) | 0), k = (sy * im.w + sx) * 4;
          if (im.d[k + 3] < 128) continue; const o = (yy * this.w + xx) * 4;
          if (tint) { const l = (.3 * im.d[k] + .59 * im.d[k + 1] + .11 * im.d[k + 2]) / im.L; this.d[o] = Math.min(255, tint[0] * l); this.d[o + 1] = Math.min(255, tint[1] * l); this.d[o + 2] = Math.min(255, tint[2] * l); }
          else { this.d[o] = im.d[k]; this.d[o + 1] = im.d[k + 1]; this.d[o + 2] = im.d[k + 2]; } this.d[o + 3] = 255;
          if (this.vid) this.vid[yy * this.w + xx] = 0; } }
      if (vd) this.vidrio(x, y, x + w, y + h, 0, (xx, yy) => vd[Math.min(im.h - 1, ((yy - y + .5) * im.h / h) | 0) * im.w + Math.min(im.w - 1, ((xx - x + .5) * im.w / w) | 0)]);
      return true; }
    // las filas y0..y1. Una pared de material compartido (Tex.kit) lleva su fondo (dy: la fila de la baldosa donde empieza) y sus
    // manchas: las que corren desde arriba, si el recorte llega a ellas (o: cuántas filas de la tira quedan arriba del recorte); la
    // humedad, igual desde abajo
    crop(y0, y1) { y0 = Math.max(0, y0 | 0); y1 = Math.min(this.h, y1 | 0); const t = Tex.fromPx(this.w, Math.max(1, y1 - y0), 1); t.d.set(this.d.subarray(y0 * this.w * 4, y1 * this.w * 4)); t.r = this.r;
      if (this.fondo) { const f = []; for (const R of this.fondo) { const a = Math.max(R.y0, y0), b = Math.min(R.y1, y1); if (b > a) f.push({ ...R, y0: a - y0, y1: b - y0, dy: (R.dy || 0) + y0 }); }
        if (f.length) { t.fondo = f; if (this.capas) t.capas = this.capas.map(([k, a, b, o]) => [k, a, b, (o || 0) + (k === "runoff" ? y0 : this.h - y1)]); } }
      // sus piezas de fachada (las que caen en el recorte: enteras, corridas; la pieza se recorta sola contra el borde de la cara)
      if (this.blits && t.fondo) for (const b of this.blits) { if (b.y + b.h <= y0 || b.y >= y1) continue; (t.blits || (t.blits = [])).push({ ...b, y: b.y - y0 }); }
      // y sus pintadas (las que caen en el recorte, cortadas a él)
      if (this.pintadas && t.fondo) for (const p of this.pintadas) { const a = Math.max(p.y, y0), b = Math.min(p.y + p.h, y1); if (b <= a) continue;
        const h = b - a, d = p.d.slice((a - p.y) * p.w * 4, (b - p.y) * p.w * 4); (t.pintadas || (t.pintadas = [])).push({ x: p.x, y: a - y0, w: p.w, h, d }); }
      // y el vidrio de sus ventanas (las que caen en el recorte, cortadas a él)
      if (this.vid) { t.vid = this.vid.slice(y0 * this.w, y1 * this.w);
        for (const [a, b, c, d] of this.vidrios || []) { const v0 = Math.max(b, y0), v1 = Math.min(d, y1); if (v1 > v0) (t.vidrios || (t.vidrios = [])).push([a, v0 - y0, c, v1 - y0]); } }
      return t; }
    // ---- materiales
    stucco(col, wear = 1, y0 = 0, y1 = this.h) {
      if (Tex.kit && Tex.kit.fondo(this, "stucco", col, wear, y0, y1)) return;
      const w = this.w, h = y1 - y0; if (h <= 0) return;
      const n1 = vnoise(w, h, 14, this.r), n2 = vnoise(w, h, 3, this.r), hue = vnoise(w, h, 22, this.r), st = vnoise(w, 1, 3, this.r);
      const alt = [col[0] * 1.05, col[1] * 0.98, col[2] * 0.9];
      for (let y = 0; y < h; y++) {
        const gy = 1.04 - 0.1 * (y / h);
        for (let x = 0; x < w; x++) {
          const k = y * w + x, i = ((y + y0) * w + x) * 4;
          const t = Math.min(1, Math.max(0, (hue[k] - .35) * 1.6));
          let f = (1 + 0.035 * (n1[k] - .5) + 0.06 * (n2[k] - .5) + 0.05 * (this.r() - .5)) * gy;
          const streak = Math.max(0, (st[x] - .58) * 2.2) * Math.max(0, 1 - y / (h * .7));
          f *= 1 - 0.1 * streak * wear;
          for (let c = 0; c < 3; c++) this.d[i + c] = (col[c] + (alt[c] - col[c]) * t * .6) * f;
          this.d[i + 3] = 255;
        }
      }
    }
    brick(col = [174, 92, 62], y0 = 0, y1 = this.h, course = Math.max(3, Math.round(3 * DET)), blen = Math.max(8, Math.round(8 * DET)), mortar = [198, 186, 164]) {
      if (Tex.kit && Tex.kit.fondo(this, "brick", col, mortar, y0, y1)) return;
      for (let y = y0; y < y1; y++) { const row = (y / course) | 0, off = (row % 2) * (blen >> 1);
        for (let x = 0; x < this.w; x++) {
          const i = (y * this.w + x) * 4, mm = (y % course) === course - 1 || ((x + off) % blen) === 0;
          let c;
          if (mm) c = mul(mortar, 0.9 + 0.12 * this.r());
          else { const bid = row * 7919 + (((x + off) / blen) | 0) * 104729, v = (Math.sin(bid * 0.001234) * 43758.5453) % 1, vv = v < 0 ? v + 1 : v;
            c = mul(col, (0.8 + 0.34 * vv) * ((y % course) === 0 ? 1.08 : 1) * (0.97 + 0.06 * this.r())); }
          this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = 255;
        } }
    }
    // piedra Mar del Plata: lajas irregulares (celdas de Voronoi sobre una grilla con ruido) con junta oscura hundida
    piedra(y0 = 0, y1 = this.h, tonos = [[204, 178, 132], [184, 156, 112], [214, 196, 158], [168, 140, 100], [196, 170, 140], [150, 134, 112]]) {
      if (Tex.kit && Tex.kit.fondo(this, "piedra", null, null, y0, y1)) return;
      const S = Math.max(4, Math.round(6 * DET)), gw = Math.ceil(this.w / S) + 2, gh = Math.ceil((y1 - y0) / S) + 2, pts = [];
      for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) pts.push([(i - .5 + this.r()) * S * (1 + .25 * ((j % 2) - .5)), (j - .5 + this.r() * .9) * S * .8, this.r.pick(tonos), .9 + .2 * this.r()]);
      for (let y = y0; y < y1; y++) { const ly = y - y0, gj = Math.floor(ly / (S * .8));
        for (let x = 0; x < this.w; x++) { const gi = Math.floor(x / S); let d1 = 1e9, d2 = 1e9, b = null;
          for (let j = gj - 1; j <= gj + 2; j++) for (let i = gi - 1; i <= gi + 2; i++) { if (i < 0 || j < 0 || i >= gw || j >= gh) continue; const q = pts[j * gw + i], d = (q[0] - x) ** 2 + (q[1] - ly) ** 2;
            if (d < d1) { d2 = d1; d1 = d; b = q; } else if (d < d2) d2 = d; }
          const k = (y * this.w + x) * 4, edge = Math.sqrt(d2) - Math.sqrt(d1);
          let c = b ? mul(b[2], b[3] * (.94 + .1 * this.r())) : [180, 160, 120];
          if (edge < 1.1) c = mul(c, .5); else if (edge < 2.1) c = mul(c, .82);              // junta y borde de la laja
          this.d[k] = c[0]; this.d[k + 1] = c[1]; this.d[k + 2] = c[2]; this.d[k + 3] = 255; } }
    }
    // salpicré: revoque grueso salpicado (granulado fino con puntos claros y oscuros)
    salpicre(col, y0 = 0, y1 = this.h) {
      if (Tex.kit && Tex.kit.fondo(this, "salpicre", col, null, y0, y1)) return;
      for (let y = y0; y < y1; y++) for (let x = 0; x < this.w; x++) { const k = (y * this.w + x) * 4, v = this.r(), f = v < .12 ? .82 : v > .9 ? 1.1 : .96 + .06 * this.r();
        this.d[k] = col[0] * f; this.d[k + 1] = col[1] * f; this.d[k + 2] = col[2] * f; this.d[k + 3] = 255; }
    }
    hueco(y0 = 0, y1 = this.h) {      // ladrillo hueco: bloques con agujeros, juntas desprolijas
      if (Tex.kit && Tex.kit.fondo(this, "hueco", null, null, y0, y1)) return;
      const CH = Math.max(5, Math.round(5 * DET)), CL = Math.max(12, Math.round(12 * DET)), hy0 = Math.round(CH * .25), hy1 = Math.round(CH * .6), step = Math.max(3, Math.round(3 * DET));
      for (let y = y0; y < y1; y++) { const row = (y / CH) | 0, off = (row % 2) * (CL >> 1), ly = y % CH;
        for (let x = 0; x < this.w; x++) {
          const lx = (x + off) % CL, i = (y * this.w + x) * 4;
          let c;
          if ((ly === CH - 1 || lx === 0) && this.r() < 0.92) c = mul([168, 162, 150], 0.85 + 0.25 * this.r());
          else { const bid = row * 7919 + (((x + off) / CL) | 0) * 104729, v0 = (Math.sin(bid * 0.00731) * 9341.53) % 1, v = v0 < 0 ? v0 + 1 : v0;
            c = mul([214, 124, 82], 0.82 + 0.28 * v);
            if (ly >= hy0 && ly <= hy1 && lx % step === step - 1 && lx > 1 && lx < CL - 1) c = mul(c, 0.52);
            if (ly === 0) c = mul(c, 1.08);
            if (ly === 0 && this.r() < 0.12) c = [176, 170, 158]; }
          this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = 255;
        } }
    }
    concrete(col = [170, 168, 162], wear = 1) {
      if (Tex.kit && Tex.kit.fondo(this, "concrete", col, wear, 0, this.h)) return;
      const n = vnoise(this.w, this.h, 5, this.r), g = vnoise(this.w, this.h, 8, this.r);
      for (let k = 0; k < this.w * this.h; k++) { const f = (1 + 0.08 * (n[k] - .5) + 0.06 * (this.r() - .5)) * (1 - Math.min(.14, Math.max(0, (g[k] - .5) * .4 * wear)));
        this.d[k * 4] = col[0] * f; this.d[k * 4 + 1] = col[1] * f; this.d[k * 4 + 2] = col[2] * f; this.d[k * 4 + 3] = 255; }
    }
    humidity(hm = 0.7) {
      if (Tex.kit && Tex.kit.capa(this, "humidity", hm, 0)) return;
      const hh = px(hm), prof = vnoise(this.w, 1, 4, this.r);
      for (let x = 0; x < this.w; x++) { const top = this.h - hh * (0.5 + 0.5 * prof[x]);
        for (let y = Math.max(0, top | 0); y < this.h; y++) { const i = (y * this.w + x) * 4; if (this.d[i + 3] < 1) continue;
          const f = Math.abs(y - top) < 1 ? 0.82 : 0.87 - 0.06 * (y - top) / hh; this.d[i] *= f; this.d[i + 1] *= f; this.d[i + 2] *= f * 0.98; } }
    }
    runoff(depth = 0.6, amt = 1) {   // manchas que bajan desde el borde de arriba
      if (Tex.kit && Tex.kit.capa(this, "runoff", depth, amt)) return;
      const hh = px(depth), st = vnoise(this.w, 1, 2, this.r);
      for (let x = 0; x < this.w; x++) { const L = hh * (0.3 + st[x] * 1.2);
        for (let y = 0; y < Math.min(this.h, L); y++) { const i = (y * this.w + x) * 4, f = 1 - 0.13 * amt * (1 - y / L); this.d[i] *= f; this.d[i + 1] *= f; this.d[i + 2] *= f; } }
    }
    peel(n = 2) {
      for (let k = 0; k < n; k++) {
        if (this.h < 16 || this.w < 16) return;
        const cx = this.r.int(6, this.w - 7), cy = this.r.int(6, this.h - 7), rw = this.r.int(5, 11), rh = this.r.int(4, 7);
        for (let y = cy - rh - 2; y < cy + rh + 2; y++) for (let x = cx - rw - 2; x < cx + rw + 2; x++) {
          if (x < 0 || y < 0 || x >= this.w || y >= this.h) continue;
          const d = ((x - cx) / rw) ** 2 + ((y - cy) / rh) ** 2, wob = 0.35 * Math.sin(x * 1.7 + y * 2.3);
          if (d < 1 + wob) { const b = (y % 3 !== 2 && (x + ((y / 3) | 0) * 4) % 8 !== 0) ? [172, 90, 62] : [190, 176, 156]; this.p(x, y, mul(b, 0.85 + 0.25 * this.r())); }
          else if (d < 1.4 + wob) { const i = (y * this.w + x) * 4; this.d[i] *= 1.1; this.d[i + 1] *= 1.1; this.d[i + 2] *= 1.08; }
        }
      }
    }
    // la exportación por caras (houses.js, modo kit) pone acá { fondo(t, tipo, a, b, y0, y1), capa(t, tipo, a, b), rect(t, x0, y0, x1, y1, c, a) }
    // (rect: un rectángulo del color de la pared por k es la pared oscurecida; blit: una pieza de fachada va aparte, escalada). El material de una
    // pared sale de una baldosa compartida y las manchas se anotan en vez de pintarse (caras.js las dibuja como piezas compartidas).
    // Devuelven false si no corresponde (una textura chica): entonces se pinta como siempre
    static kit = null;
    toImageData() { const a = new Uint8ClampedArray(this.w * this.h * 4); for (let i = 0; i < a.length; i++) a[i] = this.d[i]; return new ImageData(a, this.w, this.h); }
  }

  // ---------- escena
  class Scene {
    constructor() { this.faces = []; this.casters = []; this.c = 1; this.s = 0; this.tx = 0; this.ty = 0; this._id = 0; }
    setXform(phi, tx = 0, ty = 0) { this.c = Math.cos(phi); this.s = Math.sin(phi); this.tx = tx; this.ty = ty; }
    P(p) { return [this.c * p[0] - this.s * p[1] + this.tx, this.s * p[0] + this.c * p[1] + this.ty, p[2]]; }
    V(v) { return [this.c * v[0] - this.s * v[1], this.s * v[0] + this.c * v[1], v[2]]; }
    nid() { return ++this._id; }
    // cara: O arriba-izquierda vista desde afuera, E1 hacia la derecha, E2 hacia abajo
    quad(O, E1, E2, tex, opt = {}) {
      const f = { O: this.P(O), E1: this.V(E1), E2: this.V(E2), fid: opt.fid || this.nid(), tri: !!opt.tri, both: !!opt.both };
      f.n = norm(cross(f.E2, f.E1));
      if (tex instanceof Tex) f.tex = tex; else f.col = tex;
      this.faces.push(f); return f.fid;
    }
    box(x0, y0, z0, x1, y1, z1, t = {}) {
      const fid = t.fid || this.nid(), dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
      if (t.front != null) this.quad([x0, y0, z1], [dx, 0, 0], [0, 0, -dz], t.front, { fid });
      if (t.back != null) this.quad([x1, y1, z1], [-dx, 0, 0], [0, 0, -dz], t.back, { fid });
      if (t.right != null) this.quad([x1, y0, z1], [0, dy, 0], [0, 0, -dz], t.right, { fid });
      if (t.left != null) this.quad([x0, y1, z1], [0, -dy, 0], [0, 0, -dz], t.left, { fid });
      if (t.top != null) this.quad([x0, y1, z1], [dx, 0, 0], [0, -dy, 0], t.top, { fid });
      if (t.cast !== false) {
        const c = this.P([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]);
        this.casters.push({ c, ax: [this.V([1, 0, 0]), this.V([0, 1, 0]), [0, 0, 1]], h: [dx / 2, dy / 2, dz / 2], fid });
      }
      return fid;
    }
    // ---------- render
    // opt.mapas: la casa como un solo sprite de WeedJS con mapas (para compararla con sus caras): cada cara con la luz plana de caras.js
    // (L = .83, la oclusión del piso, sin sol, sin sombras ni oclusión de rincones: la luz la pone WeedJS), y además su mapa de alturas
    // (alto: R·256 + G en 1/64 px del sprite) y su mapa de normales (normal: en el espacio de la cámara, verde para arriba, como OpenGL)
    render(opt = {}) {
      const plano = !!opt.mapas;
      const faces = this.faces.filter(f => f.both || dot(f.n, VIEW) < -1e-4);
      for (const f of faces) if (f.both && dot(f.n, VIEW) >= 0) f.n = [-f.n[0], -f.n[1], -f.n[2]];
      let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
      for (const f of faces) for (const c of [f.O, [f.O[0] + f.E1[0], f.O[1] + f.E1[1], f.O[2] + f.E1[2]], [f.O[0] + f.E2[0], f.O[1] + f.E2[1], f.O[2] + f.E2[2]], [f.O[0] + f.E1[0] + f.E2[0], f.O[1] + f.E1[1] + f.E2[1], f.O[2] + f.E1[2] + f.E2[2]]]) {
        const p = proj(c[0], c[1], c[2], S); minx = Math.min(minx, p[0]); miny = Math.min(miny, p[1]); maxx = Math.max(maxx, p[0]); maxy = Math.max(maxy, p[1]); }
      if (!isFinite(minx)) return null;
      // margen: lo que el filtro deja + el contorno de afuera (TC px del sprite final)
      const TC = opt.outline === false ? 0 : Math.max(1, Math.round(DET)), PAD = 4 + SS * (TC + 1);
      minx = Math.floor((minx - PAD) / SS) * SS; miny = Math.floor((miny - PAD) / SS) * SS;
      let W = Math.ceil(maxx + PAD - minx), H = Math.ceil(maxy + PAD - miny); W += (SS - W % SS) % SS; H += (SS - H % SS) % SS;
      const N = W * H, zb = new Float32Array(N).fill(Infinity), col = new Float32Array(N * 3), fi = new Int32Array(N).fill(-1), pos = new Float32Array(N * 3);
      // con mapas: el lugar de cada muestra en su cara (u, v), para su borde de adentro
      const uvS = plano ? new Float32Array(N * 2) : null;
      const J = (v) => [S * (v[0] + K * v[1]), -S * (v[2] * CZ + v[1] * SYN)];
      faces.forEach((f, idx) => {
        const a = J(f.E1), b = J(f.E2), det = a[0] * b[1] - a[1] * b[0];
        if (Math.abs(det) < 1e-6) return;
        const i00 = b[1] / det, i01 = -b[0] / det, i10 = -a[1] / det, i11 = a[0] / det;
        const s0 = proj(f.O[0], f.O[1], f.O[2], S); s0[0] -= minx; s0[1] -= miny;
        const xs = [s0[0], s0[0] + a[0], s0[0] + b[0], s0[0] + a[0] + b[0]], ys = [s0[1], s0[1] + a[1], s0[1] + b[1], s0[1] + a[1] + b[1]];
        const bx0 = Math.max(0, Math.floor(Math.min(...xs))), bx1 = Math.min(W, Math.ceil(Math.max(...xs)) + 1);
        const by0 = Math.max(0, Math.floor(Math.min(...ys))), by1 = Math.min(H, Math.ceil(Math.max(...ys)) + 1);
        const dO = dot(f.O, VIEW), dE1 = dot(f.E1, VIEW), dE2 = dot(f.E2, VIEW);
        const t = f.tex, tw = t ? t.w : 0, th = t ? t.h : 0, td = t ? t.d : null, fc = f.col;
        for (let y = by0; y < by1; y++) { const dy = y + .5 - s0[1];
          for (let x = bx0; x < bx1; x++) { const dx = x + .5 - s0[0];
            const u = i00 * dx + i01 * dy, v = i10 * dx + i11 * dy;
            if (u < 0 || u >= 1 || v < 0 || v >= 1 || (f.tri && u + v > 1)) continue;
            const k = y * W + x, d = dO + u * dE1 + v * dE2;
            if (d >= zb[k] - 1e-5) continue;
            let r, g, bb;
            if (td) { const ti = (Math.min(th - 1, (v * th) | 0) * tw + Math.min(tw - 1, (u * tw) | 0)) * 4; if (td[ti + 3] < 128) continue; r = td[ti]; g = td[ti + 1]; bb = td[ti + 2]; }
            else { r = fc[0]; g = fc[1]; bb = fc[2]; }
            zb[k] = d; col[k * 3] = r; col[k * 3 + 1] = g; col[k * 3 + 2] = bb; fi[k] = idx;
            pos[k * 3] = f.O[0] + u * f.E1[0] + v * f.E2[0]; pos[k * 3 + 1] = f.O[1] + u * f.E1[1] + v * f.E2[1]; pos[k * 3 + 2] = f.O[2] + u * f.E1[2] + v * f.E2[2];
            if (uvS) { uvS[k * 2] = u; uvS[k * 2 + 1] = v; }
          } }
      });
      // ---- sombras: poda en espacio de luz
      const e1 = norm(cross(SUN, [0, 0, 1])), e2 = cross(SUN, e1);
      const cs = this.casters.map(c => { let lo1 = Infinity, hi1 = -Infinity, lo2 = Infinity, hi2 = -Infinity;
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
          const p = [c.c[0] + sx * c.h[0] * c.ax[0][0] + sy * c.h[1] * c.ax[1][0] + sz * c.h[2] * c.ax[2][0],
                     c.c[1] + sx * c.h[0] * c.ax[0][1] + sy * c.h[1] * c.ax[1][1] + sz * c.h[2] * c.ax[2][1],
                     c.c[2] + sx * c.h[0] * c.ax[0][2] + sy * c.h[1] * c.ax[1][2] + sz * c.h[2] * c.ax[2][2]];
          const a1 = dot(p, e1), a2 = dot(p, e2); lo1 = Math.min(lo1, a1); hi1 = Math.max(hi1, a1); lo2 = Math.min(lo2, a2); hi2 = Math.max(hi2, a2); }
        return { ...c, lo1, hi1, lo2, hi2, ld: c.ax.map(a => dot(SUN, a)) }; });
      const out = new Float32Array(N * 4);
      const fid = new Int32Array(N).fill(-1);
      for (let k = 0; k < N; k++) {
        const f_ = fi[k]; if (f_ < 0) continue;
        const f = faces[f_], n = f.n; fid[k] = f.fid;
        const P = [pos[k * 3] + n[0] * .02, pos[k * 3 + 1] + n[1] * .02, pos[k * 3 + 2] + n[2] * .02];
        const ndl = plano ? 0 : Math.max(0, dot(n, SUN));
        let shadow = false;
        if (ndl > 0) { const a1 = dot(P, e1), a2 = dot(P, e2);
          for (const c of cs) { if (c.fid === f.fid || a1 < c.lo1 || a1 > c.hi1 || a2 < c.lo2 || a2 > c.hi2) continue;
            let tmin = 0, tmax = 1e9, ok = true;
            for (let j = 0; j < 3 && ok; j++) { const o = (P[0] - c.c[0]) * c.ax[j][0] + (P[1] - c.c[1]) * c.ax[j][1] + (P[2] - c.c[2]) * c.ax[j][2], dd = c.ld[j];
              if (Math.abs(dd) < 1e-9) { if (Math.abs(o) > c.h[j]) ok = false; }
              else { let t1 = (-c.h[j] - o) / dd, t2 = (c.h[j] - o) / dd; if (t1 > t2) [t1, t2] = [t2, t1]; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) ok = false; } }
            if (ok) { shadow = true; break; } } }
        const hz = 0.5 + 0.5 * n[2], z = P[2];
        let L = [0, 0, 0];
        for (let j = 0; j < 3; j++) L[j] = plano ? L_PLANA : LIGHT.amb * (SKY[j] * hz + BOUNCE[j] * (1 - hz)) + (shadow ? 0 : LIGHT.sun * ndl * SUNC[j]);
        const ao = 1 - 0.2 * LIGHT.ao * Math.max(0, 1 - z / 0.7);
        for (let j = 0; j < 3; j++) out[k * 4 + j] = col[k * 3 + j] * L[j] * ao;
        out[k * 4 + 3] = 255;
      }
      // ---- oclusión de rincones (por profundidad de pantalla)
      const occ = new Float32Array(N);
      const OFF = [[0, -3], [-3, 0], [3, 0], [0, 3], [-2, -2], [2, -2], [0, -7], [-6, -2], [6, -2]].map(([a, b]) => [Math.round(a * DET), Math.round(b * DET)]);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x; if (fi[k] < 0) continue;
        let o = 0; for (const [ox, oy] of OFF) { const xx = x + ox, yy = y + oy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const kk = yy * W + xx; if (fi[kk] >= 0 && zb[kk] < zb[k] - 0.25 && zb[kk] > zb[k] - 3) o++; }
        occ[k] = o; }
      if (!plano) for (let k = 0; k < N; k++) if (fi[k] >= 0 && occ[k] > 0) { const f = 1 - Math.min(0.32 * LIGHT.ao, occ[k] * 0.055 * LIGHT.ao); out[k * 4] *= f; out[k * 4 + 1] *= f; out[k * 4 + 2] *= f * 1.02; }
      // ---- realce de color (más saturación y contraste)
      for (let k = 0; k < N; k++) { if (fi[k] < 0) continue; const i = k * 4, l = 0.3 * out[i] + 0.59 * out[i + 1] + 0.11 * out[i + 2];
        for (let j = 0; j < 3; j++) out[i + j] = l + (out[i + j] - l) * LIGHT.sat; }
      // ---- con mapas, el borde de adentro de cada cara como en caras.js: GROSOR px de textura (2 a TD px/m) por dentro de sus lados, en
      // su plano, llevado al oscuro de su color (Contorno.fuerza); una pared que llega al piso sólo en sus costados (los lados de E2), las
      // demás caras en los cuatro. Nada donde ese lado es la silueta (del otro lado no hay casa): ahí va el anillo de afuera
      if (plano) {
        const th = 2 / TD, tA = Contorno.fuerza(LIGHT.outline), paso = 1.5 / S;
        const libre = (P) => { const p = proj(P[0], P[1], P[2], S), x = Math.floor(p[0] - minx), y = Math.floor(p[1] - miny);
          return x < 0 || y < 0 || x >= W || y >= H || fi[y * W + x] < 0; };
        for (let k = 0; k < N; k++) { if (fi[k] < 0) continue;
          const f = faces[fi[k]], u = uvS[k * 2], v = uvS[k * 2 + 1], L1 = Math.hypot(f.E1[0], f.E1[1], f.E1[2]), L2 = Math.hypot(f.E2[0], f.E2[1], f.E2[2]);
          const zs = [f.O[2], f.O[2] + f.E1[2], f.O[2] + f.E2[2], f.O[2] + f.E1[2] + f.E2[2]], soloLados = Math.abs(f.n[2]) < .1 && Math.min(...zs) < .05;
          // los lados: [distancia (m), hacia dónde se sale de la cara por él]
          const lados = [[u * L1, [-f.E1[0] / L1, -f.E1[1] / L1, -f.E1[2] / L1]], [(1 - u) * L1, [f.E1[0] / L1, f.E1[1] / L1, f.E1[2] / L1]]];
          if (!soloLados && !f.tri) lados.push([v * L2, [-f.E2[0] / L2, -f.E2[1] / L2, -f.E2[2] / L2]], [(1 - v) * L2, [f.E2[0] / L2, f.E2[1] / L2, f.E2[2] / L2]]);
          let borde = false;
          for (const [d, sale] of lados) { if (d >= th) continue;
            const P = [pos[k * 3] + sale[0] * (d + paso), pos[k * 3 + 1] + sale[1] * (d + paso), pos[k * 3 + 2] + sale[2] * (d + paso)];
            if (!libre(P)) { borde = true; break; } }
          if (!borde) continue;
          const i = k * 4, c = Contorno.oscuro(out[i], out[i + 1], out[i + 2]);
          for (let j = 0; j < 3; j++) out[i + j] = out[i + j] * (1 - tA) + c[j] * tA;
        }
      }
      // ---- aristas: donde una cara tapa a otra que está más lejos (el borde del techo sobre la fachada, un tanque sobre el techo)
      // se marcan acá, a doble resolución, y se oscurecen después de la reducción: 1 px del sprite final, no medio
      const arista = new Uint8Array(N);
      if (opt.outline !== false && !plano) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x; if (fi[k] < 0) continue;
        for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + ox, yy = y + oy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const kk = yy * W + xx; if (fi[kk] >= 0 && fid[kk] !== fid[k] && zb[kk] - zb[k] > 0.3) { arista[k] = 1; break; } } }
      // ---- reducción 2x
      const w2 = W / SS, h2 = H / SS, img = new ImageData(w2, h2), oscurecer = new Uint8Array(w2 * h2);
      const zM = plano ? new Float32Array(w2 * h2) : null, nM = plano ? new Float32Array(w2 * h2 * 3) : null, cub = plano ? new Uint8Array(w2 * h2) : null;
      for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) { let r = 0, g = 0, b = 0, a = 0, ar = 0;
        for (let yy = 0; yy < SS; yy++) for (let xx = 0; xx < SS; xx++) { const kk = (y * SS + yy) * W + x * SS + xx, i = kk * 4, al = out[i + 3] / 255; r += out[i] * al; g += out[i + 1] * al; b += out[i + 2] * al; a += al; ar |= arista[kk];
          if (plano && fi[kk] >= 0) { const q = y * w2 + x, n = faces[fi[kk]].n; zM[q] += pos[kk * 3 + 2]; nM[q * 3] += n[0]; nM[q * 3 + 1] += n[1]; nM[q * 3 + 2] += n[2]; cub[q]++; } }
        const o = (y * w2 + x) * 4; oscurecer[y * w2 + x] = ar; if (a > 0) { img.data[o] = r / a; img.data[o + 1] = g / a; img.data[o + 2] = b / a; img.data[o + 3] = a / (SS * SS) * 255; } }
      // ---- contornos, como los de los árboles, los personajes LPC y los autos (contorno.js): las aristas, llevadas al oscuro de
      // su color (Contorno.fuerza), y la silueta, un anillo duro de TC px por fuera (TC = DET: el juego muestra las casas a 1/DET,
      // así mide 1 px de mundo)
      if (opt.outline !== false && LIGHT.outline > 0) {
        const tA = Contorno.fuerza(LIGHT.outline), d = img.data;
        for (let k = 0; k < w2 * h2; k++) if (oscurecer[k] && d[k * 4 + 3]) { const i = k * 4, c = Contorno.oscuro(d[i], d[i + 1], d[i + 2]);
          for (let j = 0; j < 3; j++) d[i + j] = d[i + j] * (1 - tA) + c[j] * tA; }
        Contorno.aplicar(d, w2, h2, TC);
      }
      const canvas = document.createElement("canvas"); canvas.width = w2; canvas.height = h2; canvas.getContext("2d").putImageData(img, 0, 0);
      const res = { canvas, ax: -minx / SS, ay: -miny / SS };
      if (plano) Object.assign(res, mapas(img, w2, h2, zM, nM, cub));
      if (opt.groundShadow) res.shadow = this.groundShadow();
      return res;
    }
    // sombra proyectada al piso (polígonos), a escala final
    groundShadow() {
      const polys = [];
      let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
      for (const c of this.casters) { if (c.noGround) continue;
        const pts = [];
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
          const p = [c.c[0] + sx * c.h[0] * c.ax[0][0] + sy * c.h[1] * c.ax[1][0] + sz * c.h[2] * c.ax[2][0],
                     c.c[1] + sx * c.h[0] * c.ax[0][1] + sy * c.h[1] * c.ax[1][1] + sz * c.h[2] * c.ax[2][1],
                     c.c[2] + sx * c.h[0] * c.ax[0][2] + sy * c.h[1] * c.ax[1][2] + sz * c.h[2] * c.ax[2][2]];
          const t = Math.max(0, p[2]) / Math.max(.05, SUN[2]), g = [p[0] - SUN[0] * t, p[1] - SUN[1] * t];
          const s = proj(g[0], g[1], 0); pts.push(s); minx = Math.min(minx, s[0]); maxx = Math.max(maxx, s[0]); miny = Math.min(miny, s[1]); maxy = Math.max(maxy, s[1]); }
        polys.push(hull(pts)); }
      if (!polys.length) return null;
      minx = Math.floor(minx) - 1; miny = Math.floor(miny) - 1;
      const cv = document.createElement("canvas"); cv.width = Math.max(1, Math.ceil(maxx - minx) + 2); cv.height = Math.max(1, Math.ceil(maxy - miny) + 2);
      const g = cv.getContext("2d"); g.fillStyle = "#000";
      for (const p of polys) { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x - minx, y - miny) : g.moveTo(x - minx, y - miny)); g.closePath(); g.fill(); }
      return { canvas: cv, ax: -minx, ay: -miny };
    }
  }
  // la luz plana de una cara en caras.js (su L): la que WeedJS lleva a 1 con el sol de frente
  const L_PLANA = .83;
  // los mapas de WeedJS de un sprite de R3 (render con opt.mapas): de cada pixel con color, su altura (la media de las muestras que lo cubren,
  // en px del sprite: m · TD) y su normal (la suma de las de sus muestras, pasada al espacio de la cámara de WeedJS: x a la derecha, y
  // arriba en la pantalla, z hacia quien mira; con el piso a SYN y las alturas a CZ, como makeShapes.mjs del motor). Lo que tiene color y
  // ninguna muestra (el contorno de afuera, un pixel de borde) toma el de un vecino que sí, de a un anillo por vez
  function mapas(img, w, h, zM, nM, cub) {
    const z = new Float32Array(w * h), nx = new Float32Array(w * h), ny = new Float32Array(w * h), nz = new Float32Array(w * h), listo = new Uint8Array(w * h);
    for (let q = 0; q < w * h; q++) { if (!cub[q]) continue;
      const ax = nM[q * 3], ay = nM[q * 3 + 1], az = nM[q * 3 + 2];
      // del mundo del editor (x este, y norte, z arriba) a la cámara de WeedJS
      const cx = ax, cy = ay * SYN + az * CZ, cz = -ay * CZ + az * SYN, l = Math.sqrt(cx * cx + cy * cy + cz * cz) || 1;
      z[q] = zM[q] / cub[q] * TD; nx[q] = cx / l; ny[q] = cy / l; nz[q] = cz / l; listo[q] = 1; }
    for (let anillo = 0; anillo < 4; anillo++) { const nuevos = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = y * w + x; if (listo[q] || !img.data[q * 4 + 3]) continue;
        let b = -1; for (const [ox, oy] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const xx = x + ox, yy = y + oy;
          if (xx >= 0 && yy >= 0 && xx < w && yy < h && listo[yy * w + xx] === 1) { b = yy * w + xx; break; } }
        if (b >= 0) nuevos.push([q, b]); }
      for (const [q, b] of nuevos) { z[q] = z[b]; nx[q] = nx[b]; ny[q] = ny[b]; nz[q] = nz[b]; listo[q] = 2; }
      for (const [q] of nuevos) listo[q] = 1;
      if (!nuevos.length) break; }
    const alto = new ImageData(w, h), normal = new ImageData(w, h);
    for (let q = 0; q < w * h; q++) { if (!listo[q]) continue; const v = Math.max(0, Math.min(65535, Math.round(z[q] * 64))), i = q * 4;
      alto.data[i] = v >> 8; alto.data[i + 1] = v & 255; alto.data[i + 3] = 255;
      normal.data[i] = Math.round((nx[q] + 1) * 127.5); normal.data[i + 1] = Math.round((ny[q] + 1) * 127.5); normal.data[i + 2] = Math.round((nz[q] + 1) * 127.5); normal.data[i + 3] = 255; }
    const lienzo = (d) => { const c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d").putImageData(d, 0, 0); return c; };
    return { alto: lienzo(alto), normal: lienzo(normal) };
  }
  function hull(P) { const p = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = []; for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    up.pop(); lo.pop(); return lo.concat(up); }

  // ---------- fuente 5x7
  const FONT = { A: "01110 10001 10001 11111 10001 10001 10001", B: "11110 10001 10001 11110 10001 10001 11110", C: "01111 10000 10000 10000 10000 10000 01111",
    D: "11110 10001 10001 10001 10001 10001 11110", E: "11111 10000 10000 11110 10000 10000 11111", F: "11111 10000 10000 11110 10000 10000 10000",
    G: "01111 10000 10000 10011 10001 10001 01111", H: "10001 10001 10001 11111 10001 10001 10001", I: "11111 00100 00100 00100 00100 00100 11111",
    J: "00111 00010 00010 00010 00010 10010 01100", K: "10001 10010 10100 11000 10100 10010 10001", L: "10000 10000 10000 10000 10000 10000 11111",
    M: "10001 11011 10101 10101 10001 10001 10001", N: "10001 11001 10101 10011 10001 10001 10001", O: "01110 10001 10001 10001 10001 10001 01110",
    P: "11110 10001 10001 11110 10000 10000 10000", Q: "01110 10001 10001 10001 10101 10010 01101", R: "11110 10001 10001 11110 10100 10010 10001",
    S: "01111 10000 10000 01110 00001 00001 11110", T: "11111 00100 00100 00100 00100 00100 00100", U: "10001 10001 10001 10001 10001 10001 01110",
    V: "10001 10001 10001 10001 10001 01010 00100", W: "10001 10001 10001 10101 10101 10101 01010", X: "10001 10001 01010 00100 01010 10001 10001",
    Y: "10001 10001 01010 00100 00100 00100 00100", Z: "11111 00001 00010 00100 01000 10000 11111", "0": "01110 10011 10101 10101 11001 10001 01110",
    "1": "00100 01100 00100 00100 00100 00100 01110", "2": "01110 10001 00001 00010 00100 01000 11111", "3": "11110 00001 00001 01110 00001 00001 11110",
    "4": "00010 00110 01010 10010 11111 00010 00010", "5": "11111 10000 11110 00001 00001 10001 01110", "6": "00110 01000 10000 11110 10001 10001 01110",
    "7": "11111 00001 00010 00100 01000 01000 01000", "8": "01110 10001 10001 01110 10001 10001 01110", "9": "01110 10001 10001 01111 00001 00010 01100",
    "!": "00100 00100 00100 00100 00100 00000 00100", "-": "00000 00000 00000 11111 00000 00000 00000", ".": "00000 00000 00000 00000 00000 00000 00100", " ": "00000 00000 00000 00000 00000 00000 00000" };
  const TS = () => DET >= 1.5 ? 2 : 1;
  const textW = (s, bold = true) => (s.length * (bold ? 7 : 6) - 1) * TS();
  function text(t, s, x0, y0, c, bold = true, shadow = null, wobble = 0) {
    let x = x0;
    for (const ch of s) { const rows = (FONT[ch] || FONT[" "]).split(" "), dy = wobble ? t.r.int(-wobble, wobble) : 0;
      const k = TS();
      rows.forEach((row, gy) => { for (let gx = 0; gx < 5; gx++) if (row[gx] === "1") for (const bx of bold ? [0, 1] : [0]) for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) {
        const X = x + (gx + bx) * k + a, Y = y0 + (gy + dy) * k + b; if (shadow) t.p(X + k, Y + k, shadow); t.p(X, Y, c); } });
      x += (bold ? 7 : 6) * k; }
  }
  return { SF, K, get CZ() { return CZ; }, get SYN() { return SYN; }, setInclinacion, DECALS, vidrioDecal, setDetalle, get DET() { return DET; }, get TD() { return TD; }, proj, norm, dot, cross, LIGHT, SUNC, SKY, BOUNCE, hull, rng, vnoise, vnoiseCiclico, mul, add, mix, clamp, px, Tex, Scene, text, textW, setLight, get SUN() { return SUN; } };
})();
