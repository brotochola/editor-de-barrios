// ===================== caras.js — casas por caras planas con skew (WeedJS ≥ DX-DECOSKEW, PR #7) =====================
// Cada diseño del catálogo (casa, edificio, casilla, esquina, tapial, medianera, poste) se arma una sola vez en R3, sin
// rumbo y en modo kit (Houses.setKit): sus caras quedan en coordenadas de la casa y sus detalles chicos como accesorios.
// Lo que va al atlas, sin rumbo y sin repetir:
//   - las caras con dibujo propio (fachadas, medianeras, carteles…): planas, con su material, la oclusión del piso, la
//     saturación y un borde oscuro (el contorno), sin la luz, en piezas de hasta 128 px de mundo;
//   - las baldosas de material (techos): una por material, compartida por todas las casas, en piezas de hasta 6 m;
//   - los accesorios (tanque, aire, antena, maceta): un sprite de R3 cada uno, compartido (los que tienen frente, por
//     octavo de vuelta);
//   - las caras de color liso no van: se dibujan con la textura blanca del motor (_white) teñida;
//   - las paredes de material (revoque, ladrillo, ladrillo hueco, salpicré, hormigón, piedra: houses.js, modo kit) no van enteras:
//     su fondo son recortes de una baldosa compartida (la de revoque, gris, teñida del color de la pared), con las manchas (las que
//     corren desde arriba, la humedad y la sombra del piso) horneadas, y lo dibujado encima (ventanas, puertas, carteles, zócalos,
//     pintadas) va en recuadros con sólo eso, compartidos entre las casas que lo repiten;
//   - una pieza igual a otra (los mismos pixeles) va una sola vez.
// Para cada rumbo en que se usa un diseño (una "variante"): qué se ve; para cada pieza su lugar, escala y skew (la cara
// plana proyectada en la vista oblicua es un paralelogramo: escala + skewX + skewY la dibujan exacta), el tinte, hacia
// dónde mira y la altura de su centro (con eso WeedJS la ilumina como una superficie y le da la profundidad de su plano:
// DX-FACEDEPTH), la y de orden (la de su cara: el punto del piso que tiene debajo su borde más bajo) e innerZ (0 la cara, de 1 a
// 7 lo que va pegado en su plano: el desempate de la profundidad). Las paredes van enteras: quién tapa a quién lo decide la
// profundidad de cada plano, pixel por pixel.
const Caras = (() => {
  const { SF, K, SYN, CZ } = R3;
  const VIEW = R3.norm([-K, 1, -SYN / CZ]);
  const G = 1.25;   // la textura va por G y el tinte de cada cara es L/G ≤ 1
  // el contorno de cada cara: GROSOR px de textura por dentro de cada borde (2 a 30 px/m: 1,2 px de mundo, lo que suman el borde
  // de una hoja y el anillo de un árbol, y el anillo de un accesorio), en las caras lisas desde BORDE_MIN de lado (10 px de
  // textura: le quedan 6 de color)
  const GROSOR = 2, BORDE_MIN = .35;
  // innerZ de lo que va en el plano de una cara (el desempate de la profundidad de un mismo plano, DX-FACEDEPTH): la cara 0; lo dibujado
  // encima de una pared de material (ventanas, puertas, carteles pintados, zócalos), 1; las piezas de fachada de Gemini, 2; la ventana
  // prendida, 3; los carteles pegados, 4; los grafitis y las firmas, 5; las enredaderas, 6; el borde (el contorno), 7 (paredes.js usa
  // los de 4 a 6). Un accesorio parado sobre una cara (un tanque en el techo), 1
  const IZ = { cara: 0, dibujo: 1, fachada: 2, ventana: 3, cartel: 4, grafiti: 5, enredadera: 6, borde: 7, accesorio: 1 };
  const len = (v) => Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
  const rot = (c, s, v) => [c * v[0] - s * v[1], s * v[0] + c * v[1], v[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sc3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  // metros → px de mundo (vector, o punto desde el origen de la casa)
  const J = (v) => [SF * (v[0] + K * v[1]), -SF * (v[2] * CZ + v[1] * SYN)];
  const hexDe = (c) => (Math.max(0, Math.min(255, Math.round(c[0]))) << 16) | (Math.max(0, Math.min(255, Math.round(c[1]))) << 8) | Math.max(0, Math.min(255, Math.round(c[2])));

  // ---------- la luz de cada cara la pone WeedJS, según dónde están el sol y los faroles (lighting.faces). Acá sólo va la de
  // una superficie plana al sol, igual para todas, la de un techo en R3 (r3d.js render); WeedJS lleva esa superficie a 1
  const L = [.83, .83, .83];
  // color de R3 tras la saturación (sobre el color ya iluminado)
  function saturar(r, g, b) { const s = R3.LIGHT.sat, l = .3 * r + .59 * g + .11 * b; return [l + (r - l) * s, l + (g - l) * s, l + (b - l) * s]; }

  // ---------- texturas planas (RGBA), multiplicadas por G
  // cara con textura propia: en su espacio (u a la derecha, v hacia abajo), con AO del piso, saturación y contorno
  function textura(f) {
    const t = f.tex;   // (un triángulo de color liso no pasa por acá: va con TRI, la textura compartida)
    const w = t.w, h = t.h, d = new Uint8ClampedArray(w * h * 4), aoK = R3.LIGHT.ao;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = (x + .5) / w, v = (y + .5) / h; if (f.tri && u + v > 1) continue;
      const i = (y * t.w + x) * 4; if (t.d[i + 3] < 128) continue;
      const z = f.O[2] + u * f.E1[2] + v * f.E2[2], ao = 1 - 0.2 * aoK * Math.max(0, 1 - z / 0.7), c = saturar(t.d[i] * ao, t.d[i + 1] * ao, t.d[i + 2] * ao);
      const o = (y * w + x) * 4; d[o] = c[0] * G; d[o + 1] = c[1] * G; d[o + 2] = c[2] * G; d[o + 3] = 255;
    }
    if (!f.sinContorno) contorno({ w, h, d }); return { w, h, d };
  }
  // el borde de lo opaco, GROSOR px hacia adentro, llevado al oscuro de su color, como el de los árboles (Contorno.fuerza)
  function contorno(T) { const { w, h, d } = T, tA = Contorno.fuerza(R3.LIGHT.outline); if (tA <= 0) return;
    const borde = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = y * w + x; if (!d[k * 4 + 3]) continue;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1 || !d[(k - 1) * 4 + 3] || !d[(k + 1) * 4 + 3] || !d[(k - w) * 4 + 3] || !d[(k + w) * 4 + 3]) borde[k] = 1; }
    for (let s = 2; s <= GROSOR; s++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = y * w + x; if (!d[k * 4 + 3] || borde[k]) continue;
      if ((x > 0 && borde[k - 1] === s - 1) || (x < w - 1 && borde[k + 1] === s - 1) || (y > 0 && borde[k - w] === s - 1) || (y < h - 1 && borde[k + w] === s - 1)) borde[k] = s; }
    for (let k = 0; k < w * h; k++) if (borde[k]) { const i = k * 4, c = Contorno.oscuro(d[i], d[i + 1], d[i + 2]);
      for (let j = 0; j < 3; j++) d[i + j] = d[i + j] * (1 - tA) + c[j] * tA; } }
  // un recorte de la baldosa de un material (wq × hq m, desde la esquina), saturado y por G; sin contorno (se repite)
  function recorteMaterial(m, wq, hq) {
    const b = m.tex, w = Math.max(1, Math.min(b.w, Math.round(wq * R3.TD))), h = Math.max(1, Math.min(b.h, Math.round(hq * R3.TD))), d = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * b.w + x) * 4, o = (y * w + x) * 4, c = saturar(b.d[i], b.d[i + 1], b.d[i + 2]);
      d[o] = c[0] * G; d[o + 1] = c[1] * G; d[o + 2] = c[2] * G; d[o + 3] = b.d[i + 3] < 128 ? 0 : 255; }
    return { w, h, d };
  }
  // la misma textura girada: u' = v, v' = 1 − u (un techo en un rumbo donde su eje u sale vertical en pantalla)
  function transponer(T) {
    const w = T.h, h = T.w, d = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = (x * T.w + (T.w - 1 - y)) * 4, o = (y * w + x) * 4;
      d[o] = T.d[s]; d[o + 1] = T.d[s + 1]; d[o + 2] = T.d[s + 2]; d[o + 3] = T.d[s + 3]; }
    return { w, h, d };
  }
  // la textura traspuesta: u' = v, v' = u (un triángulo, u + v ≤ 1, queda igual: sirve para darlo vuelta sin cambiarlo)
  function trasponer(T) {
    const w = T.h, h = T.w, d = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = (x * T.w + y) * 4, o = (y * w + x) * 4;
      d[o] = T.d[s]; d[o + 1] = T.d[s + 1]; d[o + 2] = T.d[s + 2]; d[o + 3] = T.d[s + 3]; }
    return { w, h, d };
  }
  function hash(T) { let a = 0x811c9dc5 ^ T.w, b = 0x9e3779b9 ^ T.h;
    for (let i = 0; i < T.d.length; i += 4) { const v = T.d[i] | T.d[i + 1] << 8 | T.d[i + 2] << 16 | T.d[i + 3] << 24;
      a = Math.imul(a ^ v, 16777619); b = Math.imul(b ^ (v >>> 3), 2246822519); }
    return (a >>> 0).toString(36) + "." + (b >>> 0).toString(36) + "." + T.w + "x" + T.h; }
  const hashD = (d) => { let a = 0x811c9dc5; for (let i = 0; i < d.length; i++) a = Math.imul(a ^ (d[i] | 0), 16777619); return a >>> 0; };

  // ---------- la ventana prendida: el vidrio de una ventana en un color cálido, como con una luz adentro (va a la hoja «ventanas», que
  // WeedJS dibuja sin luz: unshaded), más claro donde el vidrio era más claro (el reflejo, arriba); la cortina, más pareja y clara.
  // val(x, y): 0 nada, 1 vidrio, 2 cortina; lum(x, y): la luminancia del dibujo (0 a 255). Recortada a lo que tiene; null si casi no
  // hay vidrio
  const CALIDO = [[214, 132, 58], [255, 214, 140]], CORTINA = [255, 226, 180];
  function panel(w, h, val, lum) {
    let x0 = w, y0 = h, x1 = -1, y1 = -1, n = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (val(x, y)) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (n < 6) return null;
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, d = new Uint8ClampedArray(bw * bh * 4);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const v = val(x, y); if (!v) continue;
      const o = ((y - y0) * bw + x - x0) * 4, t = Math.max(0, Math.min(1, (lum(x, y) - 30) / 140));
      const c = v === 2 ? CORTINA.map(k => k * (.82 + .18 * t)) : [0, 1, 2].map(k => CALIDO[0][k] + (CALIDO[1][k] - CALIDO[0][k]) * t);
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255; }
    return { T: { w: bw, h: bh, d }, x0, y0, w: bw, h: bh };
  }
  // ---------- dónde se puede pintar (paredes.js pone ahí grafitis y carteles, casa por casa): en celdas de CELDA texeles, lo liso
  // de cada pared que llega al piso: del color de la pared (sin aberturas, carteles, murales ni pintadas), entre 0,25 y 3,4 m, y
  // sin nada de la casa adelante. El color de la pared es la mediana de la textura; un pixel es pared si está a menos de lo que se
  // aleja el 85 % de los pixeles (con holgura: el revoque gastado, las manchas y la junta del ladrillo también son pared)
  const CELDA = 4, LIBRE = new WeakMap();
  function libreDe(T) {
    let m = LIBRE.get(T); if (m) return m;
    const { w, h, d } = T, nx = Math.floor(w / CELDA), ny = Math.floor(h / CELDA), H3 = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)]; let n = 0;
    for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 128) { H3[0][d[i * 4]]++; H3[1][d[i * 4 + 1]]++; H3[2][d[i * 4 + 2]]++; n++; }
    const med = H3.map(hh => { let s = 0; for (let v = 0; v < 256; v++) { s += hh[v]; if (s >= n / 2) return v; } return 0; });
    const dist = new Float32Array(w * h), HD = new Uint32Array(450);
    for (let i = 0; i < w * h; i++) { if (d[i * 4 + 3] <= 128) { dist[i] = 1e9; continue; }
      const v = Math.hypot(d[i * 4] - med[0], d[i * 4 + 1] - med[1], d[i * 4 + 2] - med[2]); dist[i] = v; HD[Math.min(449, v | 0)]++; }
    let p85 = 0; for (let s = 0; p85 < 450; p85++) { s += HD[p85]; if (s >= n * .85) break; }
    const tope = Math.max(24, p85 * 1.3), mask = new Uint8Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let malos = 0;
      for (let y = j * CELDA; y < (j + 1) * CELDA; y++) for (let x = i * CELDA; x < (i + 1) * CELDA; x++) if (dist[y * w + x] > tope) malos++;
      mask[j * nx + i] = malos <= 1 ? 1 : 0; }
    m = { nx, ny, mask }; LIBRE.set(T, m); return m;
  }
  // ---------- paredes de material compartido (t.fondo de houses.js): lo dibujado encima de la baldosa (lo que no es lo que la baldosa
  // puso en ese texel) en recuadros, cada uno una textura con sólo lo dibujado (saturado y por G; la humedad y la sombra del piso se
  // hornean después). null si la textura tiene agujeros (va como antes)
  function descomponer(T) {
    const { w, h, d } = T, fila = new Array(h).fill(null), dib = new Uint8Array(w * h), sombra = new Float32Array(w * h);
    for (const R of T.fondo) for (let y = R.y0; y < R.y1; y++) fila[y] = R;
    for (let y = 0; y < h; y++) { const R = fila[y];
      for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (d[i + 3] < 128) return null;
        if (!R) { dib[y * w + x] = 1; continue; }
        const m = R.m, j = (((y + (R.dy || 0)) % m.h) * m.w + x % m.w) * 3, c = R.col;
        const e0 = c ? c[0] * m.d[j] : m.d[j], e1 = c ? c[1] * m.d[j + 1] : m.d[j + 1], e2 = c ? c[2] * m.d[j + 2] : m.d[j + 2];
        if (Math.abs(d[i] - e0) > .5 || Math.abs(d[i + 1] - e1) > .5 || Math.abs(d[i + 2] - e2) > .5) { dib[y * w + x] = 1;
          // la pared oscurecida pareja (los tres canales por el mismo k < 1): una sombra, negro con alfa 1 − k (sirve sobre cualquier color)
          const k = d[i] / Math.max(1e-3, e0); if (k < .985 && k > .02 && Math.abs(d[i + 1] / Math.max(1e-3, e1) - k) < .01 && Math.abs(d[i + 2] / Math.max(1e-3, e2) - k) < .01) sombra[y * w + x] = 1 - k; } } }
    // las rayas a lo ancho de la pared (una cornisa, el borde de un zócalo, una sombra corrida): las filas con algo dibujado en más de
    // RAYA de su ancho, de a lo sumo 6 seguidas, van en su propia tira (pareja a lo largo: sus columnas se repiten). Si no, unían todas
    // las ventanas en un solo recuadro enorme y casi vacío, distinto en cada pared
    const RAYA = .6, cuenta = new Uint32Array(h), raya = new Uint8Array(h), cajas = [], dueno = new Int32Array(w * h).fill(-1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (dib[y * w + x]) cuenta[y]++;
    for (let y = 0; y < h;) { if (cuenta[y] < RAYA * w) { y++; continue; } let y2 = y; while (y2 < h && cuenta[y2] >= RAYA * w) y2++;
      if (y2 - y <= 6) { let x0 = 1e9, x1 = -1; for (let yy = y; yy < y2; yy++) { raya[yy] = 1; for (let x = 0; x < w; x++) if (dib[yy * w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; } }
        const id = cajas.length; cajas.push([x0, y, x1 + 1, y2]); for (let yy = y; yy < y2; yy++) for (let x = 0; x < w; x++) if (dib[yy * w + x]) dueno[yy * w + x] = id; }
      y = y2; }
    // lo demás: las celdas de CELDA texeles con algo dibujado, juntas por vecindad (8 vecinos): cada grupo, una cosa (una ventana, una
    // puerta, un cartel), con el recuadro justo de lo suyo; las que se pisan, juntas. Cada pixel es de su tira o de su cosa, de nada más
    const nx = Math.ceil(w / CELDA), ny = Math.ceil(h / CELDA), marca = new Uint8Array(nx * ny), grupo = new Int32Array(nx * ny).fill(-1);
    for (let y = 0; y < h; y++) { if (raya[y]) continue; for (let x = 0; x < w; x++) if (dib[y * w + x]) marca[((y / CELDA) | 0) * nx + ((x / CELDA) | 0)] = 1; }
    const cosas = [];
    for (let k = 0; k < nx * ny; k++) { if (!marca[k] || grupo[k] >= 0) continue; const id = cosas.length; cosas.push(null); const pila = [k]; grupo[k] = id;
      while (pila.length) { const q = pila.pop(), i = q % nx, j = (q / nx) | 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= ny) continue;
          const p = b * nx + a; if (marca[p] && grupo[p] < 0) { grupo[p] = id; pila.push(p); } } } }
    const caja = cosas.map(() => [1e9, 1e9, -1, -1]);
    for (let y = 0; y < h; y++) { if (raya[y]) continue; for (let x = 0; x < w; x++) { if (!dib[y * w + x]) continue; const g = grupo[((y / CELDA) | 0) * nx + ((x / CELDA) | 0)], c = caja[g];
      if (x < c[0]) c[0] = x; if (y < c[1]) c[1] = y; if (x + 1 > c[2]) c[2] = x + 1; if (y + 1 > c[3]) c[3] = y + 1; } }
    // las que se pisan, juntas (cada grupo apunta a su representante)
    const rep = caja.map((_, i) => i), raiz = (i) => { while (rep[i] !== i) i = rep[i] = rep[rep[i]]; return i; };
    for (let junte = true; junte;) { junte = false;
      for (let a = 0; a < caja.length; a++) { if (raiz(a) !== a) continue; for (let b = a + 1; b < caja.length; b++) { if (raiz(b) !== b) continue; const A = caja[a], B = caja[b];
        if (A[0] < B[2] && B[0] < A[2] && A[1] < B[3] && B[1] < A[3]) { caja[a] = [Math.min(A[0], B[0]), Math.min(A[1], B[1]), Math.max(A[2], B[2]), Math.max(A[3], B[3])]; rep[b] = a; junte = true; } } } }
    const idDe = new Map(); for (let g = 0; g < caja.length; g++) if (raiz(g) === g) { idDe.set(g, cajas.length); cajas.push(caja[g]); }
    for (let y = 0; y < h; y++) { if (raya[y]) continue; for (let x = 0; x < w; x++) if (dib[y * w + x]) dueno[y * w + x] = idDe.get(raiz(grupo[((y / CELDA) | 0) * nx + ((x / CELDA) | 0)])); }
    const piezas = cajas.map(([x0, y0, x1, y1], id) => { const bw = x1 - x0, bh = y1 - y0, o = new Uint8ClampedArray(bw * bh * 4);
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { if (dueno[y * w + x] !== id) continue; const k = ((y - y0) * bw + x - x0) * 4, sb = sombra[y * w + x];
        if (sb) { o[k + 3] = Math.round(sb * 255); continue; }
        const i = (y * w + x) * 4, c = saturar(d[i], d[i + 1], d[i + 2]); o[k] = c[0] * G; o[k + 1] = c[1] * G; o[k + 2] = c[2] * G; o[k + 3] = 255; }
      return { T: { w: bw, h: bh, d: o }, x0, y0, w: bw, h: bh }; });
    return { piezas };
  }
  // un recorte de una baldosa de pared (wq × hq m, desde la esquina): la gris, normalizada (el color lo pone el tinte de la pieza:
  // saturar(color)·L·max); la de color, saturada y por G, como un techo. bandas: las manchas que le tocan, [B, fila0, fila1] (las filas
  // de la tira que caen de arriba a abajo del recorte), horneadas (oscurecer por 1 − alfa; a lo largo, la tira empieza en el recorte)
  function recorteMuro(m, wq, hq, bandas = []) {
    const w = Math.max(1, Math.min(m.w, Math.round(wq * R3.TD))), h = Math.max(1, Math.min(m.h, Math.round(hq * R3.TD))), d = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const j = (y * m.w + x) * 3, o = (y * w + x) * 4;
      let f = 1; for (const [B, f0, f1] of bandas) { const br = Math.floor(f0 + (y + .5) / h * (f1 - f0)); if (br >= 0 && br < B.h) f *= 1 - B.d[(br * B.w + x % B.w) * 4 + 3] / 255; }
      if (m.gris) { d[o] = m.d[j] / m.max * 255 * f; d[o + 1] = m.d[j + 1] / m.max * 255 * f; d[o + 2] = m.d[j + 2] / m.max * 255 * f; }
      else { const c = saturar(m.d[j], m.d[j + 1], m.d[j + 2]); d[o] = c[0] * G * f; d[o + 1] = c[1] * G * f; d[o + 2] = c[2] * G * f; }
      d[o + 3] = 255; }
    return { w, h, d };
  }
  // las manchas de una cara de textura propia (una pared de material que no se pudo partir): pintadas en ella, como antes
  function aplicarCapas(T) {
    if (!T.capas || T.capasHechas) return; const k = R3.Tex.kit; R3.Tex.kit = null;
    try { for (const [tipo, a, b] of T.capas) { if (tipo === "runoff") T.runoff(a, b); else if (tipo === "humidity") T.humidity(a); } } finally { R3.Tex.kit = k; }
    T.capasHechas = true;
  }
  const dentro4 = (P, x, y) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], c = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
    if (Math.abs(c) < 1e-9) continue; if (!s) s = Math.sign(c); else if (Math.sign(c) !== s) return false; } return true; };

  // ---------- geometría en pantalla
  const area = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
  function caja(P) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of P) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); } return [x0, y0, x1, y1]; }
  const separadas = (A, B) => A[2] <= B[0] || B[2] <= A[0] || A[3] <= B[1] || B[3] <= A[1];
  // recorte de un polígono convexo por otro (Sutherland–Hodgman)
  function recortar(P, Q) {
    const sQ = Math.sign(area(Q)) || 1; let out = P;
    for (let i = 0; i < Q.length && out.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length], inp = out; out = [];
      const lado = (p) => sQ * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
      for (let j = 0; j < inp.length; j++) { const p = inp[j], q = inp[(j + 1) % inp.length], lp = lado(p), lq = lado(q);
        if (lp >= 0) out.push(p);
        if ((lp >= 0) !== (lq >= 0)) { const t = lp / (lp - lq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } }
    return out;
  }
  // elementos de una variante: caras (polígono y profundidad en cada punto) y accesorios (su rectángulo y una profundidad)
  function elementoCara(F) { const p0 = J(F.O), a = J(F.E1), b = J(F.E2);
    const poli = F.tri ? [p0, [p0[0] + a[0], p0[1] + a[1]], [p0[0] + b[0], p0[1] + b[1]]]
      : [p0, [p0[0] + a[0], p0[1] + a[1]], [p0[0] + a[0] + b[0], p0[1] + a[1] + b[1]], [p0[0] + b[0], p0[1] + b[1]]];
    const det = a[0] * b[1] - a[1] * b[0];
    return { poli, caja: caja(poli), centro: R3.dot(add(F.O, add(sc3(F.E1, .5), sc3(F.E2, .5))), VIEW),
      prof: (s) => { if (Math.abs(det) < 1e-9) return R3.dot(F.O, VIEW); const dx = s[0] - p0[0], dy = s[1] - p0[1];
        const al = (dx * b[1] - dy * b[0]) / det, be = (a[0] * dy - a[1] * dx) / det; return R3.dot(add(F.O, add(sc3(F.E1, al), sc3(F.E2, be))), VIEW); } }; }
  // orden de pintor: "A antes que B" donde se tapan (la de atrás en su punto común), orden topológico, las lejanas primero
  function ordenPintor(E) {
    const n = E.length, antes = Array.from({ length: n }, () => []), grado = new Int32Array(n);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      if (separadas(E[i].caja, E[j].caja)) continue;
      const I = recortar(E[i].poli, E[j].poli); if (I.length < 3 || Math.abs(area(I)) < .5) continue;
      let cx = 0, cy = 0; for (const q of I) { cx += q[0]; cy += q[1]; } const s = [cx / I.length, cy / I.length];
      const di = E[i].prof(s), dj = E[j].prof(s); if (Math.abs(di - dj) < 1e-4) continue;
      if (di > dj) { antes[i].push(j); grado[j]++; } else { antes[j].push(i); grado[i]++; }
    }
    const orden = [], hecho = new Uint8Array(n);
    while (orden.length < n) {
      let best = -1; for (let i = 0; i < n; i++) if (!hecho[i] && grado[i] === 0 && (best < 0 || E[i].centro > E[best].centro)) best = i;
      if (best < 0) for (let i = 0; i < n; i++) if (!hecho[i] && (best < 0 || E[i].centro > E[best].centro)) best = i;   // ciclo
      hecho[best] = 1; orden.push(best); for (const j of antes[best]) grado[j]--;
    }
    const rank = new Int32Array(n); orden.forEach((i, r) => rank[i] = r); return rank;
  }
  // ---------- todo el catálogo
  // entries: las claves del catálogo (cada una con su rumbo spec.a). Devuelve { piezas: [{nombre, T, x0, y0, w, h}],
  // variantes: { id: [[cuadro, dx, dy, sx, sy, kx, ky, tinte, sortDy, innerZ(, nx, ny, nz, z)], …] }, pies: { id: {foot, casters} } }
  function hornear(entries, DET, progreso = () => {}) {
    const TILE = Math.round(128 * DET), disenos = new Map(), texturas = new Map(), piezas = [], piezasV = [], variantes = {}, pies = {}, ranurasDe = {};
    const st = { caras: 0, lisas: 0, material: 0, compartidas: 0, propias: 0, accesorios: 0, repetidas: 0 };
    // una textura deduplicada, cortada en piezas de hasta cu × cv px (TILE), más 1 px de solape: su grilla de cuadros
    const hashDe = (T) => T.hsh ?? (T.hsh = hash(T));
    // una pieza igual a otra (los mismos pixeles, de otra textura o de otro lugar de la misma) usa su cuadro: va al atlas una vez
    const porContenido = new Map();
    function hashPieza(T, x0, y0, w, h) { let a = 0x811c9dc5 ^ w, b = 0x9e3779b9 ^ h;
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const i = (y * T.w + x) * 4, v = T.d[i] | T.d[i + 1] << 8 | T.d[i + 2] << 16 | T.d[i + 3] << 24;
        a = Math.imul(a ^ v, 16777619); b = Math.imul(b ^ (v >>> 3), 2246822519); }
      return (a >>> 0).toString(36) + "." + (b >>> 0).toString(36) + "." + w + "x" + h; }
    function registrar(T, prefijo, cu = TILE, cv = TILE) {
      const hsh = hashDe(T) + ":" + cu + "x" + cv; let e = texturas.get(hsh); if (e) return e;
      const id = texturas.size, grid = [];
      for (let y0 = 0; y0 < T.h; y0 += cv) for (let x0 = 0; x0 < T.w; x0 += cu) {
        const w = Math.min(T.w - x0, cu + 1), h = Math.min(T.h - y0, cv + 1);
        // recortada a lo que tiene (sin borde transparente); una pieza toda transparente no va (los huecos de un triángulo, de una reja)
        let a0 = 1e9, b0 = 1e9, a1 = -1, b1 = -1;
        for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (T.d[(y * T.w + x) * 4 + 3]) { if (x < a0) a0 = x; if (x > a1) a1 = x; if (y < b0) b0 = y; if (y > b1) b1 = y; }
        if (a1 < 0) continue;
        const nom = prefijo + id + "_" + (x0 / cu) + "_" + (y0 / cv), px0 = a0, py0 = b0, pw = a1 - a0 + 1, ph = b1 - b0 + 1;
        // (las ventanas prendidas, a su hoja: "ventanas")
        const hp = (prefijo === "v" ? "v|" : "") + hashPieza(T, px0, py0, pw, ph); let nombre = porContenido.get(hp);
        if (!nombre) { nombre = nom; (prefijo === "v" ? piezasV : piezas).push({ nombre, T, x0: px0, y0: py0, w: pw, h: ph }); porContenido.set(hp, nombre); st["px_" + prefijo] = (st["px_" + prefijo] || 0) + pw * ph; } else st.repetidas++;
        grid.push({ nombre, x0: px0, y0: py0, w: pw, h: ph }); }
      e = { id, w: T.w, h: T.h, grid }; texturas.set(hsh, e); return e;
    }
    // la mancha de abajo de una pared de material compartido, en una tira de BANDA_W m que se repite a lo largo: el alfa de cuánto
    // oscurece (oscurecer por f es tapar con negro de alfa 1 − f): la humedad (Tex.humidity) y la sombra del piso (la de textura(): 20 %
    // al pie, nada a 0,7 m). Se hornea en lo dibujado (el zócalo, las puertas); el fondo es un patrón, sin manchas
    const BANDA_W = 4, BANDAS = new Map(), FACHADAS = new Map(), PANELES = new Map();
    function banda(key, hm, alfa) { let B = BANDAS.get(key); if (B) return B;
      const w = Math.round(BANDA_W * R3.TD), h = Math.max(1, Math.round(hm * R3.TD)), d = new Uint8ClampedArray(w * h * 4), a = alfa(w, h);
      for (let k = 0; k < w * h; k++) d[k * 4 + 3] = Math.round(Math.min(1, Math.max(0, a[k])) * 255);
      B = { key, w, h, d, hm: h / R3.TD }; BANDAS.set(key, B); return B; }
    const pieBanda = (hm, ao) => { const hq = hm ? Math.round(hm * 10) / 10 : 0, aoK = R3.LIGHT.ao;
      return banda("p:" + hq + ":" + (ao ? 1 : 0), Math.max(ao ? .7 : 0, hq), (w, h) => { const hh = hq * R3.TD, prof = R3.vnoiseCiclico(w, 1, 4, R3.rng(0x4d1 + Math.round(hq * 10))), a = new Float32Array(w * h);
        for (let x = 0; x < w; x++) { const top = h - hh * (0.5 + 0.5 * prof[x]);
          for (let y = 0; y < h; y++) { const z = (h - y - .5) / R3.TD, fa = ao ? 1 - 0.2 * aoK * Math.max(0, 1 - z / 0.7) : 1;
            const fh = hh && y >= Math.max(0, top | 0) ? (Math.abs(y - top) < 1 ? 0.82 : 0.87 - 0.06 * (y - top) / hh) : 1;
            a[y * w + x] = 1 - fa * fh; } }
        return a; }); };
    // una medida en pedazos de una baldosa: n pedazos iguales, cada uno un recorte de un cuarto, media, tres cuartos o una baldosa
    // entera (en el alto, tercios), estirado lo que falte. Pocas medidas de recorte (antes, de medio en medio metro: hasta 12 × 7 por
    // material, y cada una iba al atlas)
    // (el dueño, 12/11: un patrón que se repite) baldosas enteras, n = las que entran redondeando, estiradas entre 0,75 y 1,5; si la medida
    // es menos de tres cuartos de baldosa, un recorte (media o un tercio), estirado
    const FR_ANCHO = [.5, 1], FR_ALTO = [1 / 3, 1];
    function trozos(total, baldosa, fr) { if (total >= .75 * baldosa) return [Math.max(1, Math.round(total / baldosa)), baldosa];
      const f = total / baldosa; let q = fr[0]; for (const x of fr) if (Math.abs(x - f) < Math.abs(q - f)) q = x; return [1, Math.round(q * baldosa * 1000) / 1000]; }
    // la pared de material de una cara (cacheada por diseño), o null
    function compartida(F0, fi, D) { if (!F0.tex || !F0.tex.fondo || F0.tri) return null;
      const k = "f:" + fi; let r = D.tex.get(k); if (r === undefined) { r = descomponer(F0.tex); D.tex.set(k, r); } return r; }
    // la y de orden de una cara y de todo lo que va en su plano (lo dibujado, las piezas de fachada, la ventana prendida, el borde, los
    // grafitis): el punto del piso que tiene debajo el medio de su borde más bajo (en una pared, su pie). La profundidad de su plano
    // (WeedJS, DX-FACEDEPTH) decide pixel por pixel quién tapa a quién; la y de orden queda para lo que no escribe profundidad, y las
    // piezas de un mismo plano llevan la misma, así innerZ las ordena. Una cara horizontal no tiene un borde más bajo: al ras del piso
    // (un patio, un escalón), el de atrás, así lo que se para encima va después; en alto (un techo plano, la tapa de un muro), el de
    // adelante: lo que se le superpone en pantalla está más lejos
    function sueloDe(F) {
      const C = F.tri ? [F.O, add(F.O, F.E1), add(F.O, F.E2)] : [F.O, add(F.O, F.E1), add(F.O, add(F.E1, F.E2)), add(F.O, F.E2)];
      const bordes = C.map((a, i) => [a, C[(i + 1) % C.length]]), zm = (b) => (b[0][2] + b[1][2]) / 2, yp = (b) => J([(b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2, 0])[1];
      let zMin = Infinity; for (const b of bordes) zMin = Math.min(zMin, zm(b));
      const ys = bordes.filter(b => zm(b) < zMin + .01).map(yp);
      return ys.length === 1 ? ys[0] : zMin <= .3 ? Math.min(...ys) : Math.max(...ys); }
    const BLANCO = { w: 8, h: 8, grid: [{ nombre: "_white", x0: 0, y0: 0, w: 8, h: 8 }] };
    // ---------- el contorno de afuera de cada casa, como el de un sprite de R3 (Contorno.aplicar: un anillo de TC px del sprite, 1,2 px
    // de mundo) y el de los árboles y los personajes: el borde de las caras queda adentro de cada una (GROSOR px de textura en su
    // plano, la línea entre dos caras), y la silueta de la casa en pantalla lleva además una tira de ANILLO px de mundo por fuera, del
    // oscuro del color de la cara que la forma, en su plano (su altura y su normal: WeedJS la ilumina y le da profundidad como a ella).
    // Silueta: el tramo de un borde de cara que, corrido medio px hacia afuera, no cae sobre otra cara ni sobre un accesorio de la casa
    const ANILLO = Math.max(1, Math.round(DET)) / DET;
    const porNombre = new Map(), promedios = new Map();
    // el color con que se ve una pieza: su textura (el promedio de lo opaco de su recorte) por su tinte
    function colorDe(t) {
      const tn = t.tn == null ? 0xffffff : t.tn, k = [(tn >> 16) & 255, (tn >> 8) & 255, tn & 255].map(v => v / 255);
      // (las piezas se van sumando mientras se hornean las variantes: el índice se pone al día cuando no encuentra una)
      let pz = porNombre.get(t.cuadro);
      if (!pz) { for (const q of piezas) porNombre.set(q.nombre, q); pz = porNombre.get(t.cuadro); }
      if (!pz) return k.map(v => v * 255);
      let m = promedios.get(t.cuadro);
      if (!m) { let r = 0, g = 0, b = 0, n = 0; const d = pz.T.d, w = pz.T.w;
        for (let y = pz.y0; y < pz.y0 + pz.h; y++) for (let x = pz.x0; x < pz.x0 + pz.w; x++) { const i = (y * w + x) * 4; if (d[i + 3] < 128) continue; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
        m = n ? [r / n, g / n, b / n] : [255, 255, 255]; promedios.set(t.cuadro, m); }
      return m.map((v, j) => v * k[j]); }
    const dentroDe = (p, P) => { let sg = 0;
      for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], c = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
        if (c === 0) continue; if (!sg) sg = Math.sign(c); else if (Math.sign(c) !== sg) return false; }
      return true; };
    function anilloDe(tiles, accs) {
      const caras = tiles.filter(t => !t.borde && !t.ventana && t.iz === IZ.cara), cubren = caras.map(t => t.poli).concat(accs.map(a => a.poli)), cj = cubren.map(caja);
      const cubierto = (p) => { for (let k = 0; k < cubren.length; k++) { const c = cj[k];
        if (p[0] < c[0] || p[0] > c[2] || p[1] < c[1] || p[1] > c[3]) continue; if (dentroDe(p, cubren[k])) return true; } return false; };
      // los tramos de silueta, agrupados por recta (dirección, lado, distancia al origen), color y plano: los de una misma recta que se
      // tocan van en una sola tira (una pared en cuadros de textura, un techo en baldosas, dan muchos tramos seguidos)
      const grupos = new Map();
      for (const t of caras) {
        const P = t.poli, sa = Math.sign(area(P)) || 1, tn = hexDe(Contorno.oscuro(...colorDe(t)));
        const plano = t.n ? t.n.map(v => Math.round(v * 100)).join(",") + ":" + Math.round(t.z * 20) : "-";
        for (let i = 0; i < P.length; i++) {
          const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .5) continue;
          let ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
          const nx = sa > 0 ? uy : -uy, ny = sa > 0 ? -ux : ux, n = Math.max(1, Math.ceil(L / .75));
          // la dirección de la recta según su normal de afuera (u a la izquierda de n), así un borde y el de la pieza vecina coinciden
          ux = -ny; uy = nx;
          const da = a[0] * ux + a[1] * uy, db = b[0] * ux + b[1] * uy, s0 = Math.min(da, db), lado = a[0] * nx + a[1] * ny;
          const clave = Math.round(Math.atan2(ny, nx) * 200) + "|" + Math.round(lado * 4) + "|" + tn + "|" + plano;
          let g = grupos.get(clave); if (!g) { g = { t, nx, ny, ux, uy, lado, tn, tramos: [] }; grupos.set(clave, g); }
          let ini = -1;
          const cerrar = (j) => { if (ini >= 0) g.tramos.push([s0 + ini / n * L, s0 + j / n * L]); ini = -1; };
          const sx = da <= db ? a : b;
          for (let j = 0; j < n; j++) { const d = (j + .5) / n * L;
            if (!cubierto([sx[0] + ux * d + nx * .5, sx[1] + uy * d + ny * .5])) { if (ini < 0) ini = j; } else cerrar(j); }
          cerrar(n);
        }
      }
      const out = [];
      for (const g of grupos.values()) {
        g.tramos.sort((p, q) => p[0] - q[0]);
        const runs = []; let cur = null;
        // (dos tramos a menos de 2 px van juntos; uno de menos de 2,5 px no va: las puntas de las tiras vecinas, ANILLO de largo, ya tapan
        // las esquinas, y eran un tercio de las tiras)
        for (const tr of g.tramos) { if (cur && tr[0] <= cur[1] + 2) cur[1] = Math.max(cur[1], tr[1]); else { if (cur) runs.push(cur); cur = [tr[0], tr[1]]; } }
        if (cur) runs.push(cur);
        for (const [d0, d1] of runs) { if (d1 - d0 < 2.5) continue; const o = [g.nx * g.lado, g.ny * g.lado]; out.push(tira(g.t, g.tn, o, g.ux, g.uy, g.nx, g.ny, d0, d1)); }
      }
      return out;
    }
    // si una tira de borde de adentro cae sobre la silueta: uno de sus lados largos tiene afuera, en más de la mitad de su largo, nada de
    // la casa (sus lados cortos, en la punta de una cara, no cuentan: también los tiene una tira de una esquina entre dos caras)
    function siluetaDe(tiles, accs) {
      const caras = tiles.filter(t => !t.borde && !t.ventana && t.iz === IZ.cara), cubren = caras.map(t => t.poli).concat(accs.map(a => a.poli)), cj = cubren.map(caja);
      const cubierto = (p) => { for (let k = 0; k < cubren.length; k++) { const c = cj[k];
        if (p[0] < c[0] || p[0] > c[2] || p[1] < c[1] || p[1] > c[3]) continue; if (dentroDe(p, cubren[k])) return true; } return false; };
      return (t) => {
        const P = t.poli; if (P.length !== 4) return false;
        const sa = Math.sign(area(P)) || 1, largos = P.map((a, i) => Math.hypot(P[(i + 1) % 4][0] - a[0], P[(i + 1) % 4][1] - a[1])), corto = Math.min(...largos);
        for (let i = 0; i < 4; i++) {
          const L = largos[i]; if (L < 3 * corto || L < 1) continue;
          const a = P[i], b = P[(i + 1) % 4], ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, nx = sa > 0 ? uy : -uy, ny = sa > 0 ? -ux : ux;
          const n = Math.max(2, Math.ceil(L / 1.5)); let libres = 0;
          for (let j = 0; j < n; j++) { const d = (j + .5) / n * L; if (!cubierto([a[0] + ux * d + nx * .5, a[1] + uy * d + ny * .5])) libres++; }
          if (libres * 2 > n) return true;
        }
        return false;
      };
    }
    // una tira del contorno de afuera: del tramo d0..d1 del borde (más ANILLO de cada punta, que tapa la esquina), ANILLO hacia afuera,
    // como una cara lisa (la textura blanca con escala y skew), en el plano de la cara t (la altura de su medio, de ese plano)
    function tira(t, tn, a, ux, uy, nx, ny, d0, d1) {
      const e0 = d0 - ANILLO, e1 = d1 + ANILLO, o = [a[0] + ux * e0, a[1] + uy * e0], A = [ux * (e1 - e0), uy * (e1 - e0)], B = [nx * ANILLO, ny * ANILLO];
      const c = [o[0] + (A[0] + B[0]) / 2, o[1] + (A[1] + B[1]) / 2];
      // la textura blanca se da vuelta sola: u sobre el más horizontal de los dos lados, así la escala y el skew quedan sanos
      const [U, V] = Math.abs(A[0]) * Math.abs(B[1]) >= Math.abs(B[0]) * Math.abs(A[1]) ? [A, B] : [B, A];
      const sx = U[0] / BLANCO.w, sy = V[1] / BLANCO.h, kx = V[0] / V[1], ky = U[1] / U[0];
      // la altura del medio de la tira en el plano de la cara: su punto de pantalla c con x = X·SF e y = −SF (Z·CZ + Y·SYN)
      let z = t.z;
      if (t.n) { const N = t.n, X0 = t.p[0] / SF, Z0 = t.z, Y0 = (-t.p[1] / SF - Z0 * CZ) / SYN, X = c[0] / SF, det = SYN * N[2] - CZ * N[1];
        if (Math.abs(det) > 1e-3) { const r1 = -c[1] / SF, r2 = N[1] * Y0 + N[2] * Z0 - N[0] * (X - X0); z = (SYN * r2 - N[1] * r1) / det; } }
      return { rank: t.rank, cuadro: "_white", p: c, sx, sy, kx, ky, tn, iz: IZ.borde, suelo: t.suelo, borde: true, bk: "anillo", n: t.n, z, el: t.el,
        poli: [o, [o[0] + A[0], o[1] + A[1]], [o[0] + A[0] + B[0], o[1] + A[1] + B[1]], [o[0] + B[0], o[1] + B[1]]] };
    }
    // medio cuadrado blanco (u + v ≤ 1): cualquier triángulo liso es su imagen con escala y skew, como una cara lisa lo es de _white.
    // Todos lo comparten, teñido de su color (antes cada triángulo iba al atlas con su textura: los techos de las esquinas con forma)
    // (128 texeles, y un texel y medio pasado de la diagonal: si no, entre el techo y la pared quedaba una rayita escalonada)
    const TRI = (() => { const n = 128, d = new Uint8ClampedArray(n * n * 4);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if ((x + .5) / n + (y + .5) / n > 1 + 1.5 / n) continue; const o = (y * n + x) * 4; d[o] = d[o + 1] = d[o + 2] = d[o + 3] = 255; }
      return registrar({ w: n, h: n, d }, "t"); })();
    // un accesorio: su sprite de R3 (iluminado, con contorno) por tipo y octavo de vuelta, y dónde cae su origen en él
    const sprites = new Map();
    function spriteAcc(a, oct) {
      const k = a.tipo + ":" + (a.kind || "") + ":" + (a.seed ?? "") + ":" + (a.wall ? 1 : 0) + (a.back ? 1 : 0) + (a.big ? 1 : 0) + ":" + oct;
      let e = sprites.get(k); if (e) return e;
      const res = Houses.accesorio(a, oct * Math.PI / 4).render({ groundShadow: false });
      const cv = res.canvas, d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
      const T = { w: cv.width, h: cv.height, d: new Uint8ClampedArray(d) }, reg = registrar(T, "a");
      e = { reg, ax: res.ax, ay: res.ay }; sprites.set(k, e); return e;
    }
    const claveDiseno = (spec) => { const { a, ph, ...resto } = spec; return JSON.stringify(resto); };   // (ph: el ángulo exacto de una pared)
    Houses.setKit(true);
    try {
    // primera pasada: las caras y piezas de cada variante
    const fase = [];
    entries.forEach((e, n) => {
      if (n % 16 === 0) progreso(n / entries.length * .3);
      const kd = claveDiseno(e.spec); let D = disenos.get(kd);
      if (!D) { const B3 = Barrio.build3D({ ...e.spec, a: 0, ph: undefined }), s = B3.sc;
        D = { faces: s.faces.filter(f => f.both || f.n[2] > -.5), casters: s.casters, acc: s.acc || [], tex: new Map(), puertas: B3.puertas || [], frenteY: B3.frenteY || 0 }; disenos.set(kd, D); }
      const phi = e.spec.ph != null ? e.spec.ph * Math.PI / 180 : World.ANG[e.spec.a], c = Math.cos(phi), s = Math.sin(phi), E = [], items = [], cands = [];
      // ---- caras visibles, en piezas planas: [textura (grilla), O, E1, E2 (el paralelogramo que cubre), tinte]
      for (let fi = 0; fi < D.faces.length; fi++) { const F0 = D.faces[fi]; let n3 = rot(c, s, F0.n);
        if (R3.dot(n3, VIEW) >= -1e-4) { if (!F0.both) continue; n3 = [-n3[0], -n3[1], -n3[2]]; }
        const F = { O: rot(c, s, F0.O), E1: rot(c, s, F0.E1), E2: rot(c, s, F0.E2), tri: F0.tri, n: n3 };
        const A = J(F.E1), B = J(F.E2); if (Math.hypot(A[0], A[1]) < .5 || Math.hypot(B[0], B[1]) < .5 || Math.abs(A[0] * B[1] - A[1] * B[0]) < 1) continue;   // de canto
        st.caras++; const sub = []; let desc = null, bordeBase = null;
        // una pared que llega al piso (lleva grafitis: ranuras)
        const zMin = Math.min(F.O[2], F.O[2] + F.E1[2], F.O[2] + F.E2[2], F.O[2] + F.E1[2] + F.E2[2]), pared = Math.abs(F.n[2]) < .1 && zMin <= .3;
        if (!F0.tex && !F0.tri) {
          // color liso: la textura blanca del motor, teñida con el color iluminado
          st.lisas++; const col = saturar(F0.col[0] * L[0], F0.col[1] * L[1], F0.col[2] * L[2]);
          sub.push({ reg: BLANCO, O: F.O, E1: F.E1, E2: F.E2, tinte: hexDe(col), girable: false, principal: true });
        } else if (!F0.tex) {
          // triángulo de color liso: el medio cuadrado compartido (TRI), teñido
          st.lisas++; const col = saturar(F0.col[0] * L[0], F0.col[1] * L[1], F0.col[2] * L[2]);
          sub.push({ reg: TRI, O: F.O, E1: F.E1, E2: F.E2, tinte: hexDe(col), girable: false, tri: true });
        } else if (F0.tex && F0.tex.mat && hashD(F0.tex.d) === F0.tex.limpia) {
          // material limpio (un techo): baldosas compartidas de hasta 6 m, cada una un recorte de medio metro en medio metro
          st.material++; const m = F0.tex.mat, Wm = len(F.E1), Hm = len(F.E2), [nx, wq] = trozos(Wm, m.tw, FR_ANCHO), [ny, hq] = trozos(Hm, m.th, [.5, 1]), mk = m.key + ":" + wq + "x" + hq;
          let T = D.tex.get(mk); if (!T) { T = recorteMaterial(m, wq, hq); D.tex.set(mk, T); }
          const tn = hexDe(L.map(v => v / G * 255));
          for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) sub.push({ T, O: add(F.O, add(sc3(F.E1, i / nx), sc3(F.E2, j / ny))), E1: sc3(F.E1, 1 / nx), E2: sc3(F.E2, 1 / ny), tinte: tn, girable: true, clave: mk, pre: "r" });
        } else if ((desc = compartida(F0, fi, D))) {
          // pared de material compartido: el fondo, un patrón (baldosas de su material repetidas y estiradas; capa 0), lo dibujado encima
          // (capa 2: con la humedad y la sombra del piso horneadas) y las piezas de fachada de Gemini (capa 3); cada capa encima de la de
          // abajo (ver el orden, más abajo). Las manchas que corren desde arriba ya no van (el fondo es el mismo en todas las paredes)
          st.compartidas++; const Tf = F0.tex, Wm = len(F.E1), Hm = len(F.E2), tnL = hexDe(L.map(v => v / G * 255)); let mayor = null;
          const hum = (Tf.capas || []).filter(c => c[0] === "humidity"), hm = hum.reduce((a, c) => Math.max(a, c[1]), 0), ho = hum.length ? hum[0][3] || 0 : 0;
          const P = pared || hum.length ? pieBanda(hm, pared && !ho) : null;
          for (const R of Tf.fondo) { const m = R.m, v0 = R.y0 / Tf.h, v1 = R.y1 / Tf.h, Hr = Hm * (v1 - v0); if (Hr <= 0) continue;
            if (!mayor || R.y1 - R.y0 > mayor.y1 - mayor.y0) mayor = R;
            const tw = m.w / R3.TD, th = m.h / R3.TD, [nx, wq] = trozos(Wm, tw, FR_ANCHO), [ny, hq] = trozos(Hr, th, FR_ALTO);
            const tn = R.col ? hexDe(saturar(R.col[0], R.col[1], R.col[2]).map(v => v * L[0] * m.max)) : tnL;
            for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a0 = i / nx, b0 = v0 + (v1 - v0) * j / ny, b1 = v0 + (v1 - v0) * (j + 1) / ny;
              // (sin manchas: el fondo es un patrón, el mismo en todas las paredes de ese material; la sombra del piso y la humedad
              // van horneadas en lo dibujado, el zócalo, las puertas)
              const mk = "m:" + m.key + ":" + wq + "x" + hq; let T = BANDAS.get(mk); if (!T) { T = recorteMuro(m, wq, hq, []); BANDAS.set(mk, T); }
              sub.push({ T, O: add(F.O, add(sc3(F.E1, a0), sc3(F.E2, b0))), E1: sc3(F.E1, 1 / nx), E2: sc3(F.E2, b1 - b0), tinte: tn, girable: true, clave: mk, capa: 0, pre: "m" }); } }
          // lo dibujado, con la humedad y la sombra del piso horneadas (a lo largo, la tira empieza en el recuadro)
          // las pintadas (houses.js, en su capa: t.pintadas), como lo dibujado: saturadas y por G, con su alfa
          const pint = (Tf.pintadas || []).map(q => { const o = new Uint8ClampedArray(q.d.length);
            for (let i = 0; i < q.d.length; i += 4) { if (!q.d[i + 3]) continue; const c = saturar(q.d[i], q.d[i + 1], q.d[i + 2]); o[i] = c[0] * G; o[i + 1] = c[1] * G; o[i + 2] = c[2] * G; o[i + 3] = q.d[i + 3]; }
            return { T: { w: q.w, h: q.h, d: o }, x0: q.x, y0: q.y, w: q.w, h: q.h }; });
          // las piezas de fachada de Gemini (t.blits): la imagen original una vez (por tinte), escalada a su recuadro en la cara; capa 3,
          // encima de lo dibujado (el vano y el marco de la ventana están debajo). El registro la corta en franjas regulares desde su borde
          for (const b of Tf.blits || []) { const im = R3.DECALS[b.name]; if (!im) continue; const kb = "fd:" + b.name + ":" + (b.tint ? b.tint.join(",") : ""); let T = FACHADAS.get(kb);
            if (!T) { const d = new Uint8ClampedArray(im.w * im.h * 4); let L = 0, nL = 0;
              if (b.tint) for (let k = 0; k < im.d.length; k += 4) if (im.d[k + 3] >= 128) { L += .3 * im.d[k] + .59 * im.d[k + 1] + .11 * im.d[k + 2]; nL++; }
              L = L / Math.max(1, nL);
              for (let k = 0; k < im.d.length; k += 4) { if (im.d[k + 3] < 128) continue; let c = [im.d[k], im.d[k + 1], im.d[k + 2]];
                if (b.tint) { const l = (.3 * c[0] + .59 * c[1] + .11 * c[2]) / L; c = b.tint.map(v => Math.min(255, v * l)); }
                const sc = saturar(c[0], c[1], c[2]); d[k] = sc[0] * G; d[k + 1] = sc[1] * G; d[k + 2] = sc[2] * G; d[k + 3] = 255; }
              T = { w: im.w, h: im.h, d }; FACHADAS.set(kb, T); }
            const bx = Math.max(0, b.x), by = Math.max(0, b.y), bx1 = Math.min(Tf.w, b.x + b.w), by1 = Math.min(Tf.h, b.y + b.h); if (bx1 <= bx || by1 <= by) continue;
            sub.push({ T, O: add(F.O, add(sc3(F.E1, b.x / Tf.w), sc3(F.E2, b.y / Tf.h))), E1: sc3(F.E1, b.w / Tf.w), E2: sc3(F.E2, b.h / Tf.h), tinte: tnL, girable: true, clave: kb, capa: 3, pre: "f", iz: IZ.fachada }); }
          desc.piezas.concat(pint).forEach((p, k) => { let T = p.T;
            // (fila de la tira = fila de la cara + c)
            if (P) { const c = P.h - ho - Tf.h; if (p.y0 + p.h + c > 0 && p.y0 + c < P.h) { const d = new Uint8ClampedArray(T.d);
              for (let y = 0; y < p.h; y++) { const br = p.y0 + y + c; if (br < 0 || br >= P.h) continue;
                for (let x = 0; x < p.w; x++) { const o = (y * p.w + x) * 4, f = 1 - P.d[(br * P.w + x % P.w) * 4 + 3] / 255; d[o] *= f; d[o + 1] *= f; d[o + 2] *= f; } }
              T = { w: p.w, h: p.h, d }; } }
            sub.push({ T, O: add(F.O, add(sc3(F.E1, p.x0 / Tf.w), sc3(F.E2, p.y0 / Tf.h))), E1: sc3(F.E1, p.w / Tf.w), E2: sc3(F.E2, p.h / Tf.h),
            tinte: tnL, girable: true, clave: "d" + fi + ":" + k, capa: 2, pre: "d", iz: IZ.dibujo }); });
          // el contorno (más abajo): del color del material de la región más grande
          if (mayor) { const m = mayor.m, c = mayor.col, sp = saturar(c ? c[0] * m.prom[0] : m.prom[0], c ? c[1] * m.prom[1] : m.prom[1], c ? c[2] * m.prom[2] : m.prom[2]);
            bordeBase = [sp[0] * L[0], sp[1] * L[1], sp[2] * L[2]]; }
        } else {
          // dibujo propio: la cara entera
          st.propias++; let T = D.tex.get(fi); if (!T) { if (F0.tex) aplicarCapas(F0.tex); T = textura(F0); D.tex.set(fi, T); }
          sub.push({ T, O: F.O, E1: F.E1, E2: F.E2, tinte: hexDe(L.map(v => v / G * 255)), girable: !F.tri, tri: F.tri, clave: fi, principal: !F.tri, pre: "p" });
        }
        // las ventanas prendidas: el vidrio de cada ventana que la casa pintó en esta cara (Tex.vidrio) y el de cada pieza de fachada que es
        // una ventana (t.blits, en una pared de material), cada uno su pieza, en el plano de la cara y encima de la ventana (innerZ 3)
        if (F0.tex && !F0.tri) { const Tf = F0.tex;
          (Tf.vid && Tf.vidrios || []).forEach((R, k) => { const key = "v:" + fi + ":" + k; let P = D.tex.get(key);
            if (P === undefined) { const [rx0, ry0, rx1, ry1] = R;
              P = panel(rx1 - rx0, ry1 - ry0, (x, y) => Tf.vid[(ry0 + y) * Tf.w + rx0 + x], (x, y) => { const i = ((ry0 + y) * Tf.w + rx0 + x) * 4; return .3 * Tf.d[i] + .59 * Tf.d[i + 1] + .11 * Tf.d[i + 2]; });
              if (P) { P.x0 += rx0; P.y0 += ry0; } D.tex.set(key, P); }
            if (P) { st.ventanas = (st.ventanas || 0) + 1;
              sub.push({ T: P.T, O: add(F.O, add(sc3(F.E1, P.x0 / Tf.w), sc3(F.E2, P.y0 / Tf.h))), E1: sc3(F.E1, P.w / Tf.w), E2: sc3(F.E2, P.h / Tf.h), tinte: 0xffffff, girable: true, clave: key, pre: "v", iz: IZ.ventana }); } });
          if (desc) for (const b of Tf.blits || []) { const vd = R3.vidrioDecal(b.name); if (!vd) continue; const im = R3.DECALS[b.name], key = "vd:" + b.name; let P = PANELES.get(key);
            if (P === undefined) { P = panel(im.w, im.h, (x, y) => vd[y * im.w + x], (x, y) => { const i = (y * im.w + x) * 4; return .3 * im.d[i] + .59 * im.d[i + 1] + .11 * im.d[i + 2]; }); PANELES.set(key, P); }
            if (P) { st.ventanas = (st.ventanas || 0) + 1; const kx = b.w / im.w, ky = b.h / im.h;
              sub.push({ T: P.T, O: add(F.O, add(sc3(F.E1, (b.x + P.x0 * kx) / Tf.w), sc3(F.E2, (b.y + P.y0 * ky) / Tf.h))), E1: sc3(F.E1, P.w * kx / Tf.w), E2: sc3(F.E2, P.h * ky / Tf.h), tinte: 0xffffff, girable: true, clave: key, pre: "v", iz: IZ.ventana }); } } }
        // el contorno de las caras de color liso y de los techos de material (las de dibujo propio lo traen en su textura): una
        // tira de GROSOR px de textura por dentro de cada borde, del color de la cara llevado a su oscuro (como contorno()), con
        // la textura blanca del motor. Cada parte de la casa lleva el suyo, como cada hoja de un árbol: también las caras chicas
        // (tapas de tapial, postes, aleros) desde BORDE_MIN de lado
        { const lisa = !F0.tex && !F0.tri, mat = F0.tex && F0.tex.mat && hashD(F0.tex.d) === F0.tex.limpia;
          if (((lisa && len(F0.E1) > BORDE_MIN && len(F0.E2) > BORDE_MIN) || mat || bordeBase) && Contorno.fuerza(R3.LIGHT.outline) > 0) {
            let base; if (bordeBase) base = bordeBase; else if (lisa) base = saturar(F0.col[0] * L[0], F0.col[1] * L[1], F0.col[2] * L[2]);
            else { const m = F0.tex.mat; if (!m.prom) { const d = m.tex.d; let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; } m.prom = [r / n, g / n, b / n]; }
              const sp = saturar(m.prom[0], m.prom[1], m.prom[2]); base = [sp[0] * L[0], sp[1] * L[1], sp[2] * L[2]]; }
            const os = Contorno.oscuro(base[0], base[1], base[2]), tA = Contorno.fuerza(R3.LIGHT.outline), tn = hexDe(base.map((v, j) => v + (os[j] - v) * tA)), th = GROSOR / R3.TD;
            const e1 = len(F.E1), e2 = len(F.E2), i1 = sc3(F.E1, th / e1), i2 = sc3(F.E2, th / e2), lejos1 = add(F.O, F.E1), lejos2 = add(F.O, F.E2);
            // (en una pared que llega al piso, sólo los costados: las esquinas de la casa; arriba y abajo los tapan el techo, el petil y el
            // piso. Una que no llega al piso, el piso de arriba o la caja del techo, los lleva todos: ahí abajo está el techo, no el piso; no
            // las bajas, la cara de adentro de un petil, que ya tiene la línea de su tapa)
            for (const [O, E1, E2] of (pared || (desc && Math.max(Math.abs(F.E1[2]), Math.abs(F.E2[2])) < 1.4) ? [] : [[F.O, F.E1, i2], [sub3(lejos2, i2), F.E1, i2]]).concat([[F.O, i1, F.E2], [sub3(lejos1, i1), i1, F.E2]])) {
              // la orientación que deja escala y skew sanos (la textura blanca es igual de cualquier lado)
              const A2 = J(E1), B2 = J(E2), la = Math.hypot(A2[0], A2[1]) || 1e-9, lb = Math.hypot(B2[0], B2[1]) || 1e-9;
              const qn = Math.min(Math.abs(A2[0]) / la, Math.abs(B2[1]) / lb), qt = Math.min(Math.abs(B2[0]) / lb, Math.abs(A2[1]) / la);
              const bk = desc ? "pared" : mat ? "techo" : Math.abs(F.n[2]) < .1 ? "lisaV" : "lisaH";
              sub.push(qt > qn ? { reg: BLANCO, O: add(O, E1), E1: E2, E2: sc3(E1, -1), tinte: tn, girable: false, borde: true, bk, iz: IZ.borde } : { reg: BLANCO, O, E1, E2, tinte: tn, girable: false, borde: true, bk, iz: IZ.borde }); } } }
        // orientación de cada pieza: la normal (u = E1) o la traspuesta (u = E2, v = −E1), la que deja escala y skew sanos
        for (const q of sub) { if (q.reg) continue;
          const A2 = J(q.E1), B2 = J(q.E2), la = Math.hypot(A2[0], A2[1]), lb = Math.hypot(B2[0], B2[1]);
          const qn = Math.min(Math.abs(A2[0]) / la, Math.abs(B2[1]) / lb), qt = Math.min(Math.abs(B2[0]) / lb, Math.abs(A2[1]) / la);
          if (q.girable && qt > qn) { const k = "t:" + q.clave; let Tt = D.tex.get(k); if (!Tt) { Tt = transponer(q.T); D.tex.set(k, Tt); }
            q.O = add(q.O, q.E1); const e1 = q.E1; q.E1 = q.E2; q.E2 = sc3(e1, -1); q.T = Tt; q.trans = true; }
          // un triángulo con dibujo propio (el hastial de un techo a dos aguas) no se gira: se traspone (con su u vertical en pantalla
          // la escala x salía 0 y no se veía)
          else if (q.tri && qt > qn) { const k = "s:" + q.clave; let Ts = D.tex.get(k); if (!Ts) { Ts = trasponer(q.T); D.tex.set(k, Ts); }
            const e1 = q.E1; q.E1 = q.E2; q.E2 = e1; q.T = Ts; q.trans = true; } }
        // la y de orden de la cara, la misma para todo lo que va en su plano (sueloDe)
        const el = elementoCara(F), idx = E.length, suelo = sueloDe(F); E.push(el);
        for (const q of sub) items.push({ el: idx, q, pared, F, suelo });
        // una pared que llega al piso, lisa o con su dibujo, sin trasponer: candidata para grafitis (ranuras, más abajo)
        // (dónde se puede pintar: como en las demás, lo que se parece al color de la pared, sobre la textura de la pared)
        if (pared && desc) cands.push({ el: idx, q: { O: F.O, E1: F.E1, E2: F.E2 }, F, T: F0.tex, caja: el.caja, suelo });
        else if (pared) { const q0 = sub.find(q => q.principal); if (q0 && !q0.trans) cands.push({ el: idx, q: q0, F, T: q0.reg === BLANCO ? null : q0.T, caja: el.caja, suelo }); }
      }
      fase.push({ e, D, phi, c, s, E, items, cands });
    });
    // segunda pasada: cada textura al atlas (una vez), los accesorios, el orden y lo demás de cada variante
    fase.forEach(({ e, D, phi, c, s, E, items, cands }, n) => {
      if (n % 16 === 0) progreso(.3 + .7 * n / fase.length);
      for (const it of items) { const q = it.q; if (!q || q.reg) continue; q.reg = registrar(q.T, q.pre || "c"); }
      // ---- accesorios: un sprite cada uno, parado en su punto
      for (const a of D.acc) { const P = rot(c, s, [a.x, a.y, a.z]), oct = a.tipo === "tanque" || a.tipo === "maceta" ? 0 : ((Math.round(phi / (Math.PI / 4)) % 8) + 8) % 8;
        const sp = spriteAcc(a, oct), p = J(P), k = 1 / DET, x0 = p[0] - sp.ax * k, y0 = p[1] - sp.ay * k, w = sp.reg.w * k, h = sp.reg.h * k;
        const poli = [[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]], dc = R3.dot(add(P, [0, 0, .5]), VIEW);
        st.accesorios++; const idx = E.length; E.push({ poli, caja: caja(poli), centro: dc, prof: () => dc });
        items.push({ el: idx, acc: { sp, p, P } }); }
      // ---- las piezas: cada una con la y de orden de su cara (sueloDe) y su innerZ (IZ). El orden de pintor (ordenPintor) queda para los
      // accesorios y para las ranuras de los grafitis
      const rank = ordenPintor(E), tiles = [], accs = [];
      for (const it of items) {
        const r = rank[it.el];
        if (it.acc) { const { sp, p, P } = it.acc, k = 1 / DET, x0 = p[0] - sp.ax * k, y0 = p[1] - sp.ay * k, w = sp.reg.w * k, h = sp.reg.h * k;
          // el sprite del accesorio: el cuadro entero, anclado donde cae su origen, sin skew
          const g = sp.reg.grid[0]; if (sp.reg.grid.length !== 1) console.warn("accesorio en más de una pieza", g.nombre);
          accs.push({ rank: r, cuadro: g.nombre, p: [x0 + w / 2, y0 + h / 2], sx: k, sy: k, kx: 0, ky: 0, tn: 0xffffff, iz: 0, suelo: J([P[0], P[1], 0])[1], acc: true, poli: [[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]] });
          continue; }
        let q = it.q; const T = q.reg;
        // una cara lisa (la textura blanca) o un triángulo liso (TRI) en la orientación que deja escala y skew sanos: con su borde u
        // vertical en pantalla (un techo plano en algunos rumbos) la escala x salía 0 y el skew y infinito (la pieza no se veía). La
        // blanca se da vuelta sola (u = E2, v = −E1); el medio cuadrado, traspuesto (u = E2, v = E1: es simétrico). (Una copia: las
        // ranuras de los grafitis siguen con la cara como es)
        if (T === BLANCO || T === TRI) { const A0 = J(q.E1), B0 = J(q.E2), la = Math.hypot(A0[0], A0[1]) || 1e-9, lb = Math.hypot(B0[0], B0[1]) || 1e-9;
          if (Math.min(Math.abs(B0[0]) / lb, Math.abs(A0[1]) / la) > Math.min(Math.abs(A0[0]) / la, Math.abs(B0[1]) / lb)) {
            const e1 = q.E1; q = T === TRI ? { ...q, E1: q.E2, E2: e1 } : { ...q, O: add(q.O, q.E1), E1: q.E2, E2: sc3(e1, -1) }; } }
        const A = J(q.E1), B = J(q.E2), a = [A[0] / T.w, A[1] / T.w], b = [B[0] / T.h, B[1] / T.h];
        const sx = a[0], sy = b[1], kx = b[0] / b[1], ky = a[1] / a[0];
        // la cara entera (una pared lisa es una sola pieza); una textura grande, en cuadros de hasta TILE texeles (el registro)
        for (const g of T.grid) {
          const cu = g.x0 + g.w / 2, cv = g.y0 + g.h / 2, P = add(q.O, add(sc3(q.E1, cu / T.w), sc3(q.E2, cv / T.h))), p = J(P);
          const q0 = add(q.O, add(sc3(q.E1, g.x0 / T.w), sc3(q.E2, g.y0 / T.h))), da = J(sc3(q.E1, g.w / T.w)), db = J(sc3(q.E2, g.h / T.h)), j0 = J(q0);
          tiles.push({ rank: r, cuadro: g.nombre, p, sx, sy, kx, ky, tn: q.tinte, iz: q.iz || IZ.cara, suelo: it.suelo, borde: !!q.borde, bk: q.bk, n: it.F.n, z: P[2], el: it.el, pre: q.pre, ventana: q.pre === "v",
            poli: q.tri ? [j0, [j0[0] + da[0], j0[1] + da[1]], [j0[0] + db[0], j0[1] + db[1]]] : [j0, [j0[0] + da[0], j0[1] + da[1]], [j0[0] + da[0] + db[0], j0[1] + da[1] + db[1]], [j0[0] + db[0], j0[1] + db[1]]] });
        }
      }
      // un accesorio es un sprite (no tiene plano): va sobre la cara que tiene detrás en pantalla y antes en el orden de pintor (un tanque,
      // sobre su techo; un aire, sobre su pared), con la y de orden de la más adelantada de ellas (si es más que la del piso que tiene debajo)
      // e innerZ 1, así se dibuja después
      tiles.sort((A, B) => A.rank - B.rank); accs.sort((A, B) => A.rank - B.rank);
      const cajas = tiles.map(t => caja(t.poli));
      for (const a of accs) { const ca = caja(a.poli); let sY = -Infinity;
        tiles.forEach((t, k) => { if (t.rank >= a.rank || t.suelo <= sY || separadas(ca, cajas[k])) return; const I = recortar(a.poli, t.poli); if (I.length >= 3 && Math.abs(area(I)) >= .5) sY = t.suelo; });
        if (sY > -Infinity) { a.suelo = Math.max(a.suelo, sY); a.iz = IZ.accesorio; } }
      // el contorno de afuera (anilloDe), y fuera las tiras de borde de adentro que caen sobre la silueta: ahí va el anillo, como en un
      // sprite de R3; quedan las de los bordes entre dos caras (la línea de una esquina, la del petil sobre el techo)
      // (un poste no: es finito, el anillo le doblaba el ancho)
      const conAnillo = e.spec.t !== "poste", anillo = conAnillo ? anilloDe(tiles, accs) : [], enSilueta = conAnillo ? siluetaDe(tiles, accs) : () => false;
      const todas = tiles.filter(t => !(t.borde && enSilueta(t))).concat(accs);
      ranurasDe[e.id] = ranuras(cands, todas, todas.map(t => caja(t.poli)), rank);
      for (const t of anillo) todas.push(t);
      const r4 = (v) => Math.round(v * 1e4) / 1e4;
      // piezas en el mundo, por clase (cuántas casas usan esta variante: e.n)
      for (const t of todas) { const k = "p_" + (t.acc ? "accesorio" : t.borde ? "borde" + (t.bk ? "_" + t.bk : "") : t.cuadro === "_white" ? "liso" : t.pre === "m" ? "fondo" : t.pre === "d" ? "dibujo" : t.pre === "f" ? "fachada" : t.pre === "r" ? "techo" : t.pre === "v" ? "ventana" : "propia"); st[k] = (st[k] || 0) + (e.n || 1); }
      // cada pieza: [cuadro, x, y (px de mundo desde el origen de la casa), escala x, escala y, skew x, skew y, tinte, y de orden (la de su
      // cara: px de mundo desde el origen de la casa), innerZ(, normal x, y, z (m del mundo, ya girada), altura del centro (m)(, 1: una
      // ventana prendida, de la hoja «ventanas»))]; sin normal, un accesorio. El lugar y la y de orden sin redondear: el exportador los pasa
      // al pie de la casa (y redondea igual las de un mismo plano, así la y de orden les queda igual)
      variantes[e.id] = todas.map(t => { const v = [t.cuadro, t.p[0], t.p[1], r4(t.sx), r4(t.sy), r4(t.kx), r4(t.ky), t.tn, t.suelo, t.iz];
        if (t.n) v.push(t.n[0], t.n[1], t.n[2], t.z); if (t.ventana) v.push(1); return v; });
      // el pie de la casa (de donde cuelgan el colisionador y la sombra): el punto más al frente de las cajas apoyadas
      let foot = [0, 0], fy = 1e9;
      for (const cs of D.casters) { if (cs.c[2] - cs.h[2] > .3) continue;
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const q = rot(c, s, [cs.c[0] + sx * cs.h[0] * cs.ax[0][0] + sy * cs.h[1] * cs.ax[1][0], cs.c[1] + sx * cs.h[0] * cs.ax[0][1] + sy * cs.h[1] * cs.ax[1][1], 0]);
          if (q[1] < fy - 1e-6) { fy = q[1]; foot = [q[0], q[1]]; } } }
      pies[e.id] = { foot, casters: D.casters.map(cs => ({ c: rot(c, s, cs.c), ax: cs.ax.map(v => rot(c, s, v)), h: cs.h, noGround: cs.noGround })),
        // las puertas del frente: de dónde a dónde (m, desde el origen de la casa) y hacia dónde es afuera
        puertas: D.puertas.map(([a, b]) => ({ a: rot(c, s, [a, D.frenteY, 0]), b: rot(c, s, [b, D.frenteY, 0]), afuera: rot(c, s, [0, -1, 0]) })) };
    });
    } finally { Houses.setKit(false); }
    return { piezas, piezasV, variantes, pies, ranuras: ranurasDe, nTexturas: texturas.size, nDisenos: disenos.size, st };
  }
  // las ranuras de una variante: para cada pared candidata, sus celdas libres y lo que paredes.js necesita para poner una pieza encima:
  // O (px de mundo desde el origen de la casa), a y b (px por texel a lo largo y hacia abajo), el tamaño en texeles, la y de orden de la
  // cara (suelo: px de mundo desde el origen), la normal, la geometría 3D (para la altura) y el largo (m)
  function ranuras(cands, tiles, cajas, rank) {
    const out = [];
    for (const c of cands) {
      const q = c.q, r = rank[c.el];
      const Tw = c.T ? c.T.w : Math.max(1, Math.round(len(q.E1) * R3.TD)), Th = c.T ? c.T.h : Math.max(1, Math.round(len(q.E2) * R3.TD));
      const nx = Math.floor(Tw / CELDA), ny = Math.floor(Th / CELDA); if (nx < 6 || ny < 6) continue;
      const A = J(q.E1), B = J(q.E2), a = [A[0] / Tw, A[1] / Tw], b = [B[0] / Th, B[1] / Th], O = J(q.O), base = c.T ? libreDe(c.T) : null, mask = new Uint8Array(nx * ny);
      let hay = 0;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        if (base ? !base.mask[j * base.nx + i] : (i < 1 || j < 1 || i >= nx - 1 || j >= ny - 1)) continue;   // las lisas, sin el borde
        if (c.T && [c.T.pintadas, c.T.blits].some(L => L && L.some(p => (i + 1) * CELDA > p.x && i * CELDA < p.x + p.w && (j + 1) * CELDA > p.y && j * CELDA < p.y + p.h))) continue;   // ni encima de una pintada o una pieza de fachada
        const z = q.O[2] + q.E1[2] * (i + .5) * CELDA / Tw + q.E2[2] * (j + .5) * CELDA / Th; if (z < .25 || z > 3.4) continue;
        mask[j * nx + i] = 1; hay++; }
      if (!hay) continue;
      // lo de la casa que tapa esta pared (va después en el orden de pintor: otra cara, un accesorio): sus celdas no
      for (let k = 0; k < tiles.length && hay; k++) { const t = tiles[k]; if (t.rank <= r || separadas(cajas[k], c.caja)) continue;
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const m = j * nx + i; if (!mask[m]) continue;
          const u = (i + .5) * CELDA, v = (j + .5) * CELDA; if (dentro4(t.poli, O[0] + a[0] * u + b[0] * v, O[1] + a[1] * u + b[1] * v)) { mask[m] = 0; hay--; } } }
      if (!hay) continue;
      out.push({ O, a, b, Tw, Th, nx, ny, mask, suelo: c.suelo, n: c.F.n.slice(), O3: q.O, E1: q.E1, E2: q.E2, L: len(q.E1) });
    }
    return out;
  }
  const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  return { hornear, G, L: L[0], CELDA };
})();
