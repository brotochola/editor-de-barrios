// ===================== arboles.js — árboles procedurales (esqueleto tipo L-system en 3D, follaje en racimos) =====================
// Cada árbol se dibuja en la misma proyección oblicua del barrio (18 px/m, corrimiento K, altura × CZ) y se parte en piezas:
// el tronco (fijo) y cada rama principal con sus ramitas y su follaje (anclada en su base, para que se meza en WeedJS).
// Las ramas no son de cada árbol: cada especie dibuja una vez una librería de LIB ramas y su cima, y cada tipo de árbol (su
// esqueleto: el tronco, dónde salen y hacia dónde van sus ramas) usa para cada rama la de la librería que va más para ese lado,
// girada lo que falte, en espejo si hace falta y estirada a su largo. El tronco sí es de cada tipo.
// El editor muestra el árbol armado con esas mismas piezas; la exportación las guarda en una hoja de sprites.
const Arboles = (() => {
  // Se dibujan a 1/0,6 de la densidad del barrio y se muestran al 0,6, igual que los personajes LPC del juego:
  // así hojas y personas tienen el mismo tamaño de píxel y el mismo filtrado.
  const ESCALA = .6, K = R3.K, SYN = R3.SYN, CZ = R3.CZ, SF = R3.SF / ESCALA;
  // otoño: CALVOS de los racimos ya quedaron pelados (sólo la rama) y a los demás les queda HOJAS de sus hojas; en total
  // les queda ~1/8: se ven las ramas y bastante a través de la copa
  const CALVOS = .5, HOJAS = .25;
  // las ramas, más finas que el tronco del que salen (RAMA_FINA de lo que les tocaba): dejan ver a través del árbol
  const RAMA_FINA = .6;
  // los árboles de vereda de Buenos Aires pasan los techos: la altura de cada especie, por ALTURA (la copa, más abierta), y
  // RAMAS_MAS ramas principales más que las de su especie (sin hojas, se ve el esqueleto)
  const ALTURA = 1.5, RAMAS_MAS = 1;
  // especies: colores de hoja (claro, medio, oscuro), forma y tamaño. "rico" = qué tanto aparecen en zonas ricas (0..1)
  const ESPECIES = {
    fresno:    { hojas: [[150, 196, 82], [92, 150, 58], [44, 92, 40]], alto: [4.0, 5.6], copa: 1.15, ramas: [3, 4], abre: .62, hoja: 1, rico: .5 },
    platano:   { hojas: [[164, 200, 96], [104, 160, 64], [52, 102, 44]], alto: [5.0, 6.5], copa: 1.35, ramas: [3, 5], abre: .7, hoja: 1.25, rico: .7 },
    paraiso:   { hojas: [[110, 168, 70], [60, 120, 48], [28, 72, 36]], alto: [3.4, 4.7], copa: 1.05, ramas: [3, 4], abre: .78, hoja: .9, rico: .35 },
    jacaranda: { hojas: [[196, 150, 236], [150, 104, 210], [96, 62, 150]], alto: [4.0, 5.3], copa: 1.2, ramas: [3, 4], abre: .85, hoja: 1, rico: .6, flor: true },
    tipa:      { hojas: [[214, 196, 86], [168, 158, 58], [104, 104, 40]], alto: [4.3, 5.9], copa: 1.25, ramas: [3, 5], abre: .8, hoja: .9, rico: .55 },
    otono:     { hojas: [[244, 176, 70], [214, 124, 40], [146, 72, 30]], alto: [3.7, 5.3], copa: 1.1, ramas: [3, 4], abre: .66, hoja: 1, rico: .4 },
    // propias de un barrio (sólo salen si el barrio las pide: Parque Chas). Tilo: copa redonda y tupida, verde oscuro;
    // crespón: arbolito de vereda angosta, flores rosas; ficus: copa densa y lustrosa, verde muy oscuro
    tilo:      { hojas: [[150, 186, 78], [84, 134, 52], [40, 82, 36]], alto: [4.2, 5.6], copa: 1.3, ramas: [4, 5], abre: .55, hoja: 1.15, rico: .6, propia: true },
    crespon:   { hojas: [[244, 170, 206], [212, 112, 168], [148, 64, 112]], alto: [2.8, 3.8], copa: .9, ramas: [3, 4], abre: .8, hoja: .85, rico: .5, flor: true, propia: true },
    ficus:     { hojas: [[96, 150, 74], [52, 108, 50], [24, 64, 32]], alto: [3.8, 5.0], copa: 1.35, ramas: [4, 5], abre: .6, hoja: 1.2, rico: .5, propia: true },
  };
  const VARIANTES = 3;
  const TIPOS = Object.keys(ESPECIES).flatMap(e => Array.from({ length: VARIANTES }, (_, v) => e + "_" + v));
  const TRONCO = [[150, 108, 72], [104, 72, 48], [62, 42, 30]];
  const OUT = [24, 30, 18];
  const cache = new Map();

  // elegir un tipo: en las zonas ricas más plátanos y jacarandás, en las pobres más paraísos y fresnos. pesos (opcional,
  // de un barrio real): {especie: peso}, en vez de la riqueza; sin pesos no salen las especies propias de un barrio
  function pick(r, riqueza = .5, pesos = null) {
    if (pesos) { const ks = Object.keys(pesos).filter(k => ESPECIES[k]); let t = r() * ks.reduce((a, k) => a + pesos[k], 0), e = ks[0];
      for (const k of ks) { t -= pesos[k]; if (t <= 0) { e = k; break; } } return e + "_" + r.int(0, VARIANTES - 1); }
    const ks = Object.keys(ESPECIES).filter(k => !ESPECIES[k].propia); let tot = 0; const w = ks.map(k => { const q = 1 - Math.abs(ESPECIES[k].rico - riqueza) * 1.2; tot += Math.max(.08, q); return Math.max(.08, q); });
    let t = r() * tot, e = ks[0]; for (let i = 0; i < ks.length; i++) { t -= w[i]; if (t <= 0) { e = ks[i]; break; } }
    return e + "_" + r.int(0, VARIANTES - 1);
  }

  // ---- esqueleto: tronco + ramas (recursivo, como un L-system con ángulos y largos que decaen)
  // (nRamas: cuántas ramas principales, en vez de las de la especie; la cima va en su propia capa, n + 1)
  function esqueleto(tipo, nRamas = 0) {
    const [esp, v] = tipo.split("_"), E = ESPECIES[esp], r = R3.rng(0x7a3e + v * 977 + esp.length * 131 + esp.charCodeAt(0) * 17);
    const H = r.uni(E.alto[0], E.alto[1]) * ALTURA, troncoH = H * r.uni(.32, .42), segs = [], racimos = [];
    const rot = (d, ax, a) => { // Rodrigues
      const c = Math.cos(a), s = Math.sin(a), k = ax, dot = k[0] * d[0] + k[1] * d[1] + k[2] * d[2];
      return [d[0] * c + (k[1] * d[2] - k[2] * d[1]) * s + k[0] * dot * (1 - c), d[1] * c + (k[2] * d[0] - k[0] * d[2]) * s + k[1] * dot * (1 - c), d[2] * c + (k[0] * d[1] - k[1] * d[0]) * s + k[2] * dot * (1 - c)]; };
    const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
    const perp = (d) => norm(Math.abs(d[2]) < .9 ? [-d[1], d[0], 0] : [1, 0, 0]);
    // tronco recto en 3 tramos (el dibujo del tronco es uno solo para todos, estirado: las ramas salen de él; los sorteos de la curva
    // de antes quedan, así lo demás no cambia)
    r.uni(-.08, .08); r.uni(-.08, .08); const d = [0, 0, 1], rad0 = .16 + H * .012; let p = [0, 0, 0], rad = rad0;
    for (let i = 0; i < 3; i++) { const L = troncoH / 3, q = [p[0] + d[0] * L, p[1] + d[1] * L, p[2] + d[2] * L]; segs.push({ a: p, b: q, r0: rad, r1: rad * .92, rama: 0 }); p = q; rad *= .92; r.uni(-.1, .1); r.uni(-.1, .1); }
    const n0 = r.int(E.ramas[0], E.ramas[1]) + RAMAS_MAS, n = nRamas || n0, yaw0 = r() * Math.PI * 2;
    function rama(a, dir, L, rr, prof, id) {
      const b = [a[0] + dir[0] * L, a[1] + dir[1] * L, a[2] + dir[2] * L]; segs.push({ a, b, r0: rr, r1: rr * .7, rama: id });
      if (prof >= 3 || L < .7) { racimos.push({ c: b, R: (.85 + r() * .5) * E.copa, rama: id, punta: true }); return; }   // la punta de una rama
      if (prof >= 1 && r() < .55) racimos.push({ c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], R: (.6 + r() * .3) * E.copa, rama: id });
      const hijos = prof === 0 ? 2 + (r() < .5 ? 1 : 0) : 2, ax0 = perp(dir);
      for (let h = 0; h < hijos; h++) {
        const ax = rot(ax0, dir, (h / hijos) * Math.PI * 2 + r.uni(-.5, .5));
        let nd = norm(rot(dir, ax, r.uni(.35, .7) * (prof === 0 ? 1 : .9)));
        nd = norm([nd[0], nd[1], nd[2] + .25]);                 // las ramas buscan la luz
        rama(b, nd, L * r.uni(.62, .78), rr * .68, prof + 1, id);
      }
    }
    for (let i = 0; i < n; i++) {
      const yaw = yaw0 + (i / n) * Math.PI * 2 + r.uni(-.35, .35), pitch = E.abre * r.uni(.75, 1.15);
      const dir = norm([Math.cos(yaw) * Math.sin(pitch), Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch)]);
      const base = segs[2].a.map((x, k) => x + (segs[2].b[k] - x) * r.uni(.3, 1));
      rama(base, dir, (H - troncoH) * r.uni(.42, .55), rad * .72 * RAMA_FINA, 0, i + 1);
    }
    // la cima, sobre el tronco (desde y grosor: la guía que la une a él, que se ve cuando la cima pierde las hojas)
    r.int(0, n - 1);   // (la rama a la que iba la cima: ahora va en su capa)
    racimos.push({ c: [p[0], p[1], p[2] + (H - troncoH) * .55], R: 1.2 * E.copa, rama: n + 1, cima: true, desde: p, grosor: rad * .55 * RAMA_FINA });
    return { E, H, segs, racimos, n, r, cima: p, troncoH, rad0 };
  }

  // proyección al sprite (pie del árbol = 0,0; px enteros los hace el que dibuja)
  const PX = (x, y, z) => [(x + K * y) * SF, -(y * SYN + z * CZ) * SF];
  const prof = (x, y, z) => y - z * .35;          // mayor = más lejos de la cámara (se dibuja antes)

  // ---- dibujo estilo LPC: racimos de hojas como manchas redondeadas con 4 tonos y contorno oscuro, ramas con contorno,
  // y pocos racimos (separados) para que se vea a través de la copa
  const hex = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
  const PAL = {   // [contorno, muy oscuro, oscuro, medio, claro, brillo]
    fresno:    [0x14260c, 0x223f12, 0x33601a, 0x4c8624, 0x72ae34, 0xa6d458].map(hex),
    platano:   [0x18280e, 0x2a4614, 0x3e6a1e, 0x5a9028, 0x84b83c, 0xb8de64].map(hex),
    paraiso:   [0x0f1e0a, 0x1a3410, 0x274e16, 0x3a721e, 0x58982a, 0x88c048].map(hex),
    jacaranda: [0x24163c, 0x3a2662, 0x553a8c, 0x7656b4, 0x9c7ed8, 0xcab2f2].map(hex),
    tipa:      [0x2a260c, 0x454010, 0x645c18, 0x8a8024, 0xb4a836, 0xdcd266].map(hex),
    otono:     [0x2e1608, 0x4e240c, 0x783812, 0xa8541c, 0xd27e2c, 0xf2b25a].map(hex),
    tilo:      [0x13240c, 0x1f3a12, 0x2f561a, 0x467a24, 0x689e34, 0x9cc85a].map(hex),
    crespon:   [0x3a1428, 0x5c1e3e, 0x86305a, 0xb44c80, 0xdc7aa8, 0xf6b6d2].map(hex),
    ficus:     [0x0c1a0a, 0x16300f, 0x234a17, 0x346820, 0x4e8a2c, 0x78b048].map(hex),
  };
  // el contorno de cada racimo: el tono oscuro de la hoja, oscurecido un poco (no casi negro)
  for (const k in PAL) PAL[k][0] = PAL[k][2].map(v => Math.round(v * .62));
  const BARK = [0xa07a52, 0x74553a, 0x4e3824, 0x3a2818, 0x3c2a1a].map(hex);   // luz, medio, sombra, contorno, surco
  // ---- pinta un esqueleto en capas: 0 el tronco, 1..n cada rama con su follaje, n + 1 la cima (con su guía). soloTronco: sólo la
  // capa 0 (las ramas de un árbol salen de la librería de su especie)
  // giros (opcional): por rama, {x, y, c, s}: su dibujo girado sobre su base (px de pantalla) antes de pintarlo
  function pintar(sk, tipo, soloTronco, giros = null, paraMapas = false) {
    const { E, segs, racimos, n, r } = sk, esp = tipo.split("_")[0], pal = PAL[esp] || PAL.fresno;
    const segmentos3D = paraMapas ? segs.map((sg) => ({ a: sg.a, b: sg.b, r0: sg.r0, r1: sg.r1 })) : null, hojas3D = paraMapas ? [] : null;
    const P2 = (q, rama) => { const [x, y] = PX(...q), g = giros && giros[rama]; if (!g) return [x, y]; const dx = x - g.x, dy = y - g.y; return [g.x + dx * g.c - dy * g.s, g.y + dx * g.s + dy * g.c]; };
    // luz en pantalla: de arriba a la izquierda (como el sol del barrio visto desde la cámara)
    const LX = -.55, LY = -.6, LZ = .58;
    // elementos: tramos de rama y racimos, cada uno con su rama (0 = tronco) y su profundidad
    const el = [];
    for (const sg of segs) { if (soloTronco && sg.rama) continue; const m = [(sg.a[0] + sg.b[0]) / 2, (sg.a[1] + sg.b[1]) / 2, (sg.a[2] + sg.b[2]) / 2]; el.push({ t: 0, sg, rama: sg.rama, d: prof(...m) }); }
    // la cima flota sobre el tronco: con pocas hojas se vería suelta, así que una guía la une a él
    if (!soloTronco) for (const c of racimos) if (c.cima) { const a = c.desde, b = c.c;
      el.push({ t: 0, sg: { a, b, r0: c.grosor, r1: c.grosor * .6, rama: c.rama }, rama: c.rama, d: prof((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2) }); }
    // un azar aparte para el otoño (el mismo para <tipo> y <tipo>_c), así el esqueleto y las hojas que quedan son los de la copa llena
    const [, vv] = tipo.split("_"), cae = R3.rng(0x0702 + vv * 977 + esp.length * 131 + esp.charCodeAt(0) * 17);
    // menos racimos y más chicos que el follaje "lleno": deja huecos entre ellos
    // follaje: cada racimo es una nube de "rosetas" (5 a 7 hojas en punta que salen de un centro), como en los árboles
    // dibujados del barrio. Las de arriba a la izquierda, más claras; las de abajo y de adentro, más oscuras.
    const LW = (() => { const v = [-.55, -.38, .74], l = Math.hypot(...v); return v.map(x => x / l); })(), Htop = Math.max(...racimos.map(c => c.c[2])) || 1;
    // otoño: a cada racimo se le sortea si ya quedó pelado, y a cada roseta si ya se cayó
    // (toda rama termina en hojas, el dueño 12/11: los racimos de las puntas y la cima nunca faltan ni quedan pelados; los del medio de
    // una rama, sí)
    if (!soloTronco) for (const c of racimos) { const fijo = c.punta || c.cima; if (r() < .16 && !fijo) continue;
      const Rm = c.R * .62, N = Math.round(Rm * Rm * 34 * E.hoja), calvo = cae() < (tipo.endsWith("_7") ? CALVOS * .6 : CALVOS), deja = calvo && !fijo ? 0 : HOJAS;   // (la librería, menos peladas, y la cima nunca: las comparten todos los árboles de la especie)
      // ninguna hoja flota (el dueño, 12/11): del punto del racimo en la rama (su extremo o su medio) salen de 3 a 5 ramitas finas,
      // hacia afuera y algo arriba, y cada roseta va sobre una de ellas (apenas corrida: la toca). Un racimo pelado deja sus ramitas
      const nT = 3 + r.int(0, 2), ramitas = [];
      for (let j = 0; j < nT; j++) { const u = r() * 2 - 1, th = r() * Math.PI * 2, sq = Math.sqrt(1 - u * u); let dir = [sq * Math.cos(th), sq * Math.sin(th), .25 + .75 * Math.abs(u)];
        const l = Math.hypot(dir[0], dir[1], dir[2]); dir = dir.map(v => v / l); const len = Rm * (.6 + r() * .4);
        const b = [c.c[0] + dir[0] * len, c.c[1] + dir[1] * len, c.c[2] + dir[2] * len * .85]; ramitas.push({ a: c.c, b });
        if (segmentos3D) segmentos3D.push({ a: c.c, b, r0: .02, r1: .01 });
        el.push({ t: 0, sg: { a: c.c, b, r0: .02, r1: .01, rama: c.rama, fina: true }, rama: c.rama, d: prof((c.c[0] + b[0]) / 2, (c.c[1] + b[1]) / 2, (c.c[2] + b[2]) / 2) }); }
      for (let k = 0; k < N; k++) {
        const tw = ramitas[k % nT], punta = k < nT, sT = punta ? 1 : .3 + r() * .7, jit = () => (r() - .5) * .08;
        const p3 = [tw.a[0] + (tw.b[0] - tw.a[0]) * sT + jit(), tw.a[1] + (tw.b[1] - tw.a[1]) * sT + jit(), tw.a[2] + (tw.b[2] - tw.a[2]) * sT + jit()];
        const dd = [p3[0] - c.c[0], p3[1] - c.c[1], p3[2] - c.c[2]], dl = Math.hypot(dd[0], dd[1], dd[2]) || 1, n3 = dd.map(v => v / dl), rr = dl;
        if (!punta && n3[1] > .55 && r() < .6) continue;                                     // las de atrás casi no se ven: menos trabajo
        const lit = n3[0] * LW[0] + n3[1] * LW[1] + n3[2] * LW[2], ao = (1 - Math.min(1, p3[2] / Htop)) * .9 + (rr < Rm * .7 ? .5 : 0);
        const tono = Math.max(1, Math.min(4, Math.round(3.3 + lit * 1.5 - ao * .8 + (r() - .5) * .6)));
        el.push({ t: 1, p: p3, normal3: n3, tono, rama: c.rama, d: prof(...p3), n: 5 + r.int(0, 2), rot: r() * Math.PI * 2, L: (3.6 + r() * 1.6) * SF / 30, brillo: lit > .55 && r() < .6, cayo: cae() >= deja && !(punta && (fijo || deja)) });   // la de la punta de cada ramita, en un racimo con hojas, no se cae
      } }
    el.sort((p, q) => q.d - p.d);
    // caja total
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const grow = (px, py, m) => { x0 = Math.min(x0, px - m); x1 = Math.max(x1, px + m); y0 = Math.min(y0, py - m); y1 = Math.max(y1, py + m); };
    for (const e of el) { if (e.t === 0) { for (const q of [e.sg.a, e.sg.b]) { const [px, py] = P2(q, e.rama); grow(px, py, e.sg.r0 * SF + 3); } }
      else { const [px, py] = P2(e.p, e.rama); grow(px, py, e.L * 2 + 3); } }
    x0 = Math.floor(x0) - 2; y0 = Math.floor(y0) - 2; x1 = Math.ceil(x1) + 2; y1 = Math.ceil(y1) + 2;
    const Wc = x1 - x0, Hc = y1 - y0;
    // una capa por rama (0 = tronco)
    const capas = Array.from({ length: n + 2 }, () => new Uint8ClampedArray(Wc * Hc * 4));
    const put = (buf, x, y, c, a = 255) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= Wc || y >= Hc) return; const i = (y * Wc + x) * 4; buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; buf[i + 3] = a; };
    const disc = (buf, cx, cy, rad, fn) => { const R2 = rad * rad; for (let y = Math.floor(cy - rad); y <= Math.ceil(cy + rad); y++) for (let x = Math.floor(cx - rad); x <= Math.ceil(cx + rad); x++) {
      const dx = x + .5 - cx, dy = y + .5 - cy, d2 = dx * dx + dy * dy; if (d2 <= R2) fn(x, y, dx / rad, dy / rad, d2 / R2); } };
    // una hoja en punta: más ancha a un tercio del largo; contorno 1 px más oscuro, base oscura y punta más clara
    const hoja = (buf, x, y, ux, uy, len, wid, T, brilla) => { const l = Math.hypot(ux, uy); ux /= l; uy /= l; len *= l;
      const hw = (t) => t < 0 || t > 1 ? -1 : wid * Math.pow(t < .35 ? t / .35 : (1 - t) / .65, .7);
      const xa = Math.floor(Math.min(x, x + ux * len) - wid - 2), xb = Math.ceil(Math.max(x, x + ux * len) + wid + 2), ya = Math.floor(Math.min(y, y + uy * len) - wid - 2), yb = Math.ceil(Math.max(y, y + uy * len) + wid + 2);
      for (const pase of [0, 1]) for (let py = ya; py <= yb; py++) for (let px = xa; px <= xb; px++) {
        const dx = px + .5 - x, dy = py + .5 - y, t = (dx * ux + dy * uy) / len, v = Math.abs(dx * -uy + dy * ux), w = hw(t);
        if (pase === 0) { if (w >= 0 ? v <= w + 1 : (t > -1.2 / len && t < 1 + 1.2 / len && v < 1)) put(buf, px, py, pal[Math.max(0, T - 2)]); continue; }
        if (w < 0 || v > w) continue;
        let k = t < .3 ? T - 1 : T; if (t > .62 && (brilla || (dx * -uy + dy * ux) * (uy - ux) < 0)) k = T + 1; if (brilla && t > .78) k = 5;
        put(buf, px, py, pal[Math.max(1, Math.min(5, k))]); } };
    const esCorteza = (buf, x, y) => { if (x < 0 || y < 0 || x >= Wc || y >= Hc) return false; const i = (y * Wc + x) * 4; if (!buf[i + 3]) return false;
      for (let k = 0; k < 3; k++) if (buf[i] === BARK[k][0] && buf[i + 1] === BARK[k][1] && buf[i + 2] === BARK[k][2]) return true; return false; };
    for (const e of el) {
      const buf = capas[e.rama];
      if (e.t === 0) {   // rama: primero todo el contorno del tramo, después la corteza (luz de un lado, surcos a lo largo)
        const sg = e.sg, [ax, ay] = P2(sg.a, e.rama), [bx, by] = P2(sg.b, e.rama), L = Math.hypot(bx - ax, by - ay), steps = Math.max(1, Math.ceil(L)), tx = (bx - ax) / (L || 1), ty = (by - ay) / (L || 1);
        // una ramita (la de un racimo): una línea de 1 px de corteza, sin contorno (con el de una rama quedaba gruesa)
        if (sg.fina) { for (let i = 0; i <= steps; i++) { const t = i / steps; put(buf, ax + (bx - ax) * t - x0, ay + (by - ay) * t - y0, BARK[2]); } continue; }
        const base = sg.rama === 0 && sg.a[2] === 0;
        for (const pase of [0, 1]) for (let i = 0; i <= steps; i++) { const t = i / steps, x = ax + (bx - ax) * t - x0, y = ay + (by - ay) * t - y0;
          const rad = Math.max(.7, (sg.r0 + (sg.r1 - sg.r0) * t) * SF * (base ? 1 + .4 * Math.pow(Math.max(0, 1 - t * 6), 2) : 1));
          // contorno sin la media tapa de atrás del arranque: donde una rama sale de otra no queda la raya oscura
          if (pase === 0) disc(buf, x, y, rad + 1, (px, py) => { if ((px + .5 - (ax - x0)) * tx + (py + .5 - (ay - y0)) * ty < .5) return; if (!esCorteza(buf, px, py)) put(buf, px, py, BARK[3]); });
          else disc(buf, x, y, rad, (px, py) => {
            const dx = px + .5 - x, dy = py + .5 - y, side = (dx * -ty + dy * tx) / rad;                 // -1..1 a través de la rama
            let c = side < -.45 ? BARK[0] : side > .4 ? BARK[2] : BARK[1];
            if (rad > 2.5 && ((Math.round(side * rad * .9 + 7) & 3) === 0) && ((px * 3 + py * 5) & 3)) c = BARK[4];   // surcos
            put(buf, px, py, c); }); }
      } else {           // roseta: centro oscuro y hojas en punta (contorno, cuerpo, punta clara del lado de la luz)
        // una que se cayó gasta el azar de sus hojas (el ángulo y el largo de cada una) sin pintar: las demás no cambian
        if (e.cayo) { for (let k = 0; k < 2 * e.n; k++) r(); continue; }
        const [cx, cy] = P2(e.p, e.rama), X = cx - x0, Y = cy - y0, T = e.tono, gr = giros && giros[e.rama];
        disc(buf, X, Y, e.L * .32, (px, py) => put(buf, px, py, pal[Math.max(0, T - 2)]));
        const hojas = []; for (let k = 0; k < e.n; k++) { const a = e.rot + k / e.n * Math.PI * 2 + (r() - .5) * .5; hojas.push(a); }
        hojas.sort((p, q) => Math.sin(p) - Math.sin(q));                             // las que apuntan hacia abajo (hacia la cámara), al final
        for (const a of hojas) { const hx = Math.cos(a), hy = Math.sin(a) * .78, len = e.L * (.85 + r() * .3), wid = Math.max(1.2, e.L * .3);
          hoja(buf, X, Y, gr ? hx * gr.c - hy * gr.s : hx, gr ? hx * gr.s + hy * gr.c : hy, len, wid, T, e.brillo && Math.sin(a) < .2);
          if (hojas3D) hojas3D.push({ p: e.p, n: e.normal3, angle: a, len: len / SF, wid: wid / SF }); }
      }
    }
    // tronco pintado a la cal ("<tipo>_c", árboles de vereda): la corteza del tronco, blanca hasta 1,2 m, con el borde de arriba
    // desparejo (pincelada a mano) y la cal gastada en los surcos
    if (tipo.endsWith("_c")) { const [fx, fy] = PX(0, 0, 0), c0 = capas[0], top = fy - y0 - 1.2 * CZ * SF;
      const CAL = [[240, 238, 230], [222, 220, 212], [180, 180, 176], [84, 82, 78], [200, 198, 190]];
      for (let y = Math.max(0, Math.floor(top - 3)); y < Hc; y++) for (let x = 0; x < Wc; x++) { const i = (y * Wc + x) * 4; if (!c0[i + 3]) continue;
        if (y < top + ((x * 7 + 3) % 5) - 2) continue;
        for (let k = 0; k < 5; k++) if (c0[i] === BARK[k][0] && c0[i + 1] === BARK[k][1] && c0[i + 2] === BARK[k][2]) { const c = CAL[k]; c0[i] = c[0]; c0[i + 1] = c[1]; c0[i + 2] = c[2]; break; } } }
    if (segmentos3D) for (const c of racimos) if (c.cima) segmentos3D.push({ a: c.desde, b: c.c, r0: c.grosor, r1: c.grosor * .6 });
    return { capas, x0, y0, Wc, Hc, segmentos3D, hojas3D };
  }
  // la base de cada capa (m): el pie del tronco, el arranque de cada rama, la cima desde lo alto del tronco
  const basesDe = (sk) => { const B = [[0, 0, 0]]; for (let i = 1; i <= sk.n; i++) { const sg = sk.segs.find(q => q.rama === i); B.push(sg ? sg.a : [0, 0, 0]); } B.push(sk.cima); return B; };
  // hacia dónde va cada rama en pantalla, desde su base: el ángulo y la distancia (px) al centro de sus tramos y racimos
  function rumbos(sk) { const B = basesDe(sk), out = [];
    for (let i = 1; i <= sk.n + 1; i++) { let sx = 0, sy = 0, k = 0; const sum = (q) => { const [x, y] = PX(...q); sx += x; sy += y; k++; };
      for (const sg of sk.segs) if (sg.rama === i) { sum(sg.a); sum(sg.b); } for (const c of sk.racimos) if (c.rama === i) sum(c.c);
      const [bx, by] = PX(...B[i]), dx = k ? sx / k - bx : 0, dy = k ? sy / k - by : -1;
      out[i] = { ang: Math.atan2(dy, dx), d: Math.max(1, Math.hypot(dx, dy)) }; }
    return out; }
  // una capa recortada a su contenido, con el ancla en su base (b: m) y su contorno (contorno.js: 1 px por fuera, que a la escala
  // del juego mide 0,6 px de mundo; en la base de una rama no, que sale de otra rama: r0, el grosor de la rama en su base)
  function cortar(P, d, b, r0) { const { x0, y0, Wc, Hc } = P;
    {
      let a = 1e9, bb = 1e9, e = -1, f = -1;
      for (let y = 0; y < Hc; y++) for (let x = 0; x < Wc; x++) if (d[(y * Wc + x) * 4 + 3]) { if (x < a) a = x; if (x > e) e = x; if (y < bb) bb = y; if (y > f) f = y; }
      if (e < 0) return null;
      const T = typeof Contorno === "undefined" ? 0 : Math.max(1, Contorno.grosor(ESCALA) - 1);
      const w = e - a + 1 + 2 * T, h = f - bb + 1 + 2 * T, cut = document.createElement("canvas"); cut.width = w; cut.height = h;
      const id = new ImageData(w, h); for (let y = 0; y < h - 2 * T; y++) id.data.set(d.subarray(((y + bb) * Wc + a) * 4, ((y + bb) * Wc + a + w - 2 * T) * 4), ((y + T) * w + T) * 4);
      const [bx, by] = PX(...b), ux = bx - x0 - a + T, uy = by - y0 - bb + T;
      if (T) { const R = r0 ? r0 * SF + T + 2 : 0; Contorno.aplicar(id.data, w, h, T, R ? (x, y) => (x + .5 - ux) ** 2 + (y + .5 - uy) ** 2 < R * R : null); }
      cut.getContext("2d").putImageData(id, 0, 0);
      return { canvas: cut, ax: ux / w, ay: uy / h, w, h };
    }
  }
  // ---- la librería de una especie: LIB ramas (de un esqueleto propio, con las ramas repartidas alrededor) y su cima, cada una con
  // su nombre (<especie>_r<k>, <especie>_cima), su pieza y su largo en pantalla. Las ramas, paradas: su dibujo girado sobre su base
  // hasta que va derecho para arriba (la caja más chica: el dueño, 12/11), antes de pintarlo (así el pixel art queda nítido); el
  // juego las gira a su ángulo
  const LIB = 4, ARRIBA = -Math.PI / 2, libs = new Map();
  function libreria(esp) {
    let L = libs.get(esp); if (L) return L;
    const sk = esqueleto(esp + "_7", LIB), B = basesDe(sk), ru = rumbos(sk), giros = [];
    for (let i = 1; i <= sk.n; i++) { const [x, y] = PX(...B[i]), th = ARRIBA - ru[i].ang; giros[i] = { x, y, c: Math.cos(th), s: Math.sin(th) }; }
    const P = pintar(sk, esp + "_7", false, giros); L = [];
    for (let i = 1; i <= sk.n + 1; i++) { const sg = sk.segs.find(q => q.rama === i), pz = cortar(P, P.capas[i], B[i], i <= sk.n && sg ? sg.r0 : 0);
      if (pz) L.push({ nombre: esp + (i > sk.n ? "_cima" : "_r" + (i - 1)), cima: i > sk.n, ...pz, d: ru[i].d, ang: i > sk.n ? ru[i].ang : ARRIBA }); }
    libs.set(esp, L); return L;
  }
  // ---- el tronco: uno solo para todos los árboles (la corteza es la misma), recto, de TRONCO_H m y TRONCO_R m de radio; cada árbol lo
  // estira a su alto y su grosor. Con cal (los de vereda), otro
  const TRONCO_H = 3, TRONCO_R = .22, troncos = new Map();
  function troncoComun(cal) {
    const k = cal ? "tronco_c" : "tronco"; let T = troncos.get(k); if (T) return T;
    const segs = []; let p = [0, 0, 0], rad = TRONCO_R;
    for (let i = 0; i < 3; i++) { const q = [0, 0, p[2] + TRONCO_H / 3]; segs.push({ a: p, b: q, r0: rad, r1: rad * .92, rama: 0 }); p = q; rad *= .92; }
    const sk = { E: ESPECIES.fresno, segs, racimos: [], n: 0, r: R3.rng(0x7a3e), cima: p }, P = pintar(sk, cal ? "tronco_0_c" : "tronco_0", true);
    T = { nombre: k, ...cortar(P, P.capas[0], [0, 0, 0], 0) }; troncos.set(k, T); return T;
  }
  const difAng = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add3 = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
  const MAP_COLOR = [128, 128, 128];
  function tubo3D(scene, a, b, r0, r1) {
    const axis = R3.norm(sub3(b, a)), ref = Math.abs(axis[2]) < .9 ? [0, 0, 1] : [0, 1, 0];
    const u = R3.norm(R3.cross(axis, ref)), v = R3.norm(R3.cross(axis, u)), lados = 8;
    for (let i = 0; i < lados; i++) {
      const t0 = i * Math.PI * 2 / lados, t1 = (i + 1) * Math.PI * 2 / lados;
      const radial0 = [u[0] * Math.cos(t0) + v[0] * Math.sin(t0), u[1] * Math.cos(t0) + v[1] * Math.sin(t0), u[2] * Math.cos(t0) + v[2] * Math.sin(t0)];
      const radial1 = [u[0] * Math.cos(t1) + v[0] * Math.sin(t1), u[1] * Math.cos(t1) + v[1] * Math.sin(t1), u[2] * Math.cos(t1) + v[2] * Math.sin(t1)];
      const p = add3(a, radial0, r0), q = add3(a, radial1, r0), end0 = add3(b, radial0, r1), end1 = add3(b, radial1, r1);
      scene.quad(p, sub3(q, p), sub3(end0, p), MAP_COLOR, { both: true, tri: true });
      scene.quad(q, sub3(end1, q), sub3(end0, q), MAP_COLOR, { both: true, tri: true });
    }
  }
  function renderMapas(tipo, tree) {
    const baseTipo = tipo.replace(/_c$/, ""), sk = esqueleto(baseTipo), p = pintar(sk, tipo, false, null, true), scene = new R3.Scene(), detail = R3.DET;
    for (const sg of p.segmentos3D) tubo3D(scene, sg.a, sg.b, sg.r0, sg.r1);
    for (const leaf of p.hojas3D) {
      const n = R3.norm(leaf.n), ref = Math.abs(n[2]) < .9 ? [0, 0, 1] : [1, 0, 0];
      const tangent = R3.norm(R3.cross(ref, n)), bitangent = R3.norm(R3.cross(n, tangent));
      const u = [tangent[0] * Math.cos(leaf.angle) + bitangent[0] * Math.sin(leaf.angle),
        tangent[1] * Math.cos(leaf.angle) + bitangent[1] * Math.sin(leaf.angle),
        tangent[2] * Math.cos(leaf.angle) + bitangent[2] * Math.sin(leaf.angle)];
      const v = R3.norm(R3.cross(n, u)), origin = add3(add3(leaf.p, u, -leaf.len / 2), v, -leaf.wid / 2);
      scene.quad(origin, [u[0] * leaf.len, u[1] * leaf.len, u[2] * leaf.len],
        [v[0] * leaf.wid, v[1] * leaf.wid, v[2] * leaf.wid], MAP_COLOR, { both: true });
    }

    let model;
    R3.setDetalle(5 / 3);
    try { model = scene.render({ mapas: true, outline: false }); }
    finally { R3.setDetalle(detail); }
    if (!model) throw new Error(`No se pudieron generar los mapas 3D de ${tipo}`);

    const w = tree.canvas.width, h = tree.canvas.height, src = tree.canvas.getContext("2d").getImageData(0, 0, w, h);
    const mh = model.alto.getContext("2d").getImageData(0, 0, model.canvas.width, model.canvas.height);
    const mn = model.normal.getContext("2d").getImageData(0, 0, model.canvas.width, model.canvas.height);
    const known = new Uint8Array(w * h), height = new ImageData(w, h), normal = new ImageData(w, h);
    const dx = Math.round(tree.ox - model.ax), dy = Math.round(tree.oy - model.ay), mw = model.canvas.width, mheight = model.canvas.height;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (!src.data[i + 3]) continue;
      const mx = x - dx, my = y - dy;
      if (mx < 0 || my < 0 || mx >= mw || my >= mheight) continue;
      const j = (my * mw + mx) * 4;
      if (!mh.data[j + 3] || !mn.data[j + 3]) continue;
      height.data.set(mh.data.subarray(j, j + 4), i);
      normal.data.set(mn.data.subarray(j, j + 4), i);
      height.data[i + 3] = normal.data[i + 3] = 255;
      known[y * w + x] = 1;
    }
    for (let ring = 0; ring < 8; ring++) {
      const fill = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const q = y * w + x, i = q * 4;
        if (known[q] || !src.data[i + 3]) continue;
        for (const [ox, oy] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
          const xx = x + ox, yy = y + oy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const b = yy * w + xx;
          if (!known[b]) continue;
          fill.push([q, b]); break;
        }
      }
      for (const [q, b] of fill) {
        height.data.set(height.data.subarray(b * 4, b * 4 + 4), q * 4);
        normal.data.set(normal.data.subarray(b * 4, b * 4 + 4), q * 4);
        known[q] = 1;
      }
      if (!fill.length) break;
    }
    const lienzo = (data) => {
      const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
      canvas.getContext("2d").putImageData(data, 0, 0); return canvas;
    };
    return { alto: lienzo(height), normal: lienzo(normal) };
  }
  // ---- un tipo de árbol: el tronco común, estirado a su alto y su grosor, y, de la librería de su especie, para cada rama la de largo
  // más parecido, sin repetir si se puede, girada a su ángulo (las de la librería van paradas), una sí y una no en espejo, y estirada
  // a su largo; la cima, la de la especie
  function render(tipo) {
    if (cache.has(tipo)) return cache.get(tipo);
    const esp = tipo.split("_")[0], sk = esqueleto(tipo.replace(/_c$/, "")), B = basesDe(sk), ru = rumbos(sk), L = libreria(esp);
    const piezas = [], tr = troncoComun(tipo.endsWith("_c"));
    if (tr.canvas) { const [bx, by] = PX(...B[0]); piezas.push({ ...tr, i: 0, dx: bx, dy: by, prof: prof(...B[0]), sway: false, rot: 0, sx: sk.rad0 / TRONCO_R, sy: sk.troncoH / TRONCO_H }); }
    const usadas = new Set(), semilla = [...tipo].reduce((a, ch) => a + ch.charCodeAt(0), 0);
    for (let i = 1; i <= sk.n + 1; i++) { const cima = i > sk.n, q = ru[i]; let mejor = null;
      for (const l of L) { if (l.cima !== cima) continue;
        const d = Math.abs(Math.log(q.d / l.d)) + (usadas.has(l.nombre) ? .5 : 0);
        if (!mejor || d < mejor.d) mejor = { l, esp2: cima || ((i + semilla) & 1) ? 1 : -1, ang: l.ang, d }; }
      if (!mejor) continue; usadas.add(mejor.l.nombre);
      const k = Math.max(.75, Math.min(1.3, q.d / mejor.l.d)), [bx, by] = PX(...B[i]);
      piezas.push({ nombre: mejor.l.nombre, canvas: mejor.l.canvas, ax: mejor.l.ax, ay: mejor.l.ay, w: mejor.l.w, h: mejor.l.h, i, dx: bx, dy: by, prof: prof(...B[i]), sway: true,
        rot: cima ? 0 : difAng(q.ang, mejor.ang), sx: mejor.esp2 * k, sy: k }); }
    // orden dentro del árbol: las ramas de atrás antes que el tronco, las de adelante después
    piezas.sort((p, q) => q.prof - p.prof || (p.i === 0 ? -1 : q.i === 0 ? 1 : 0));
    const it = piezas.findIndex(q => q.i === 0); piezas.forEach((p, k) => p.z = k - it);
    // árbol completo (para el editor y la silueta de la sombra): las piezas en ese orden, cada una girada, en espejo y estirada
    // sobre su base. La caja: la de todas las piezas así puestas
    let a0 = 1e9, b0 = 1e9, a1 = -1e9, b1 = -1e9;
    for (const p of piezas) { const c = Math.cos(p.rot), s = Math.sin(p.rot);
      for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const lx = (u - p.ax) * p.w * p.sx, ly = (v - p.ay) * p.h * p.sy, X = p.dx + lx * c - ly * s, Y = p.dy + lx * s + ly * c;
        a0 = Math.min(a0, X); a1 = Math.max(a1, X); b0 = Math.min(b0, Y); b1 = Math.max(b1, Y); } }
    const fx0 = Math.floor(a0) - 1, fy0 = Math.floor(b0) - 1, Wc = Math.ceil(a1) + 1 - fx0, Hc = Math.ceil(b1) + 1 - fy0;
    const full = document.createElement("canvas"); full.width = Wc; full.height = Hc; const fg = full.getContext("2d"); fg.imageSmoothingEnabled = false;
    for (const p of piezas) { fg.save(); fg.translate(p.dx - fx0, p.dy - fy0); fg.rotate(p.rot); fg.scale(p.sx, p.sy); fg.drawImage(p.canvas, -p.ax * p.w, -p.ay * p.h); fg.restore(); }
    // versión a la escala del barrio (filtrada como la ve el juego), para el editor
    const vw = Math.max(1, Math.round(Wc * ESCALA)), vh = Math.max(1, Math.round(Hc * ESCALA)), vis = document.createElement("canvas"); vis.width = vw; vis.height = vh;
    const vg = vis.getContext("2d"); vg.imageSmoothingEnabled = true; vg.imageSmoothingQuality = "high"; vg.drawImage(full, 0, 0, vw, vh);
    const res = { tipo, canvas: full, ox: -fx0, oy: -fy0, w: Wc, h: Hc, piezas, radio: sk.segs[0].r0, escala: ESCALA, vista: { canvas: vis, ox: -fx0 * ESCALA, oy: -fy0 * ESCALA, w: vw, h: vh } };
    cache.set(tipo, res); return res;
  }
  function clear() { cache.clear(); libs.clear(); troncos.clear(); }
  return { ESPECIES, TIPOS, ESCALA, pick, render, renderMapas, clear };
})();
