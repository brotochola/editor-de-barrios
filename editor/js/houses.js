// ===================== houses.js — casas del conurbano (frente, contrafrente, medianeras) =====================
// Coordenadas locales en metros: frente sobre y=0 mirando a -y (hacia la calle), x de 0 a W, fondo hacia +y.
const Houses = (() => {
  const { Tex, Scene, rng, mul, add, mix, px, text, textW } = R3;
  const WALLS = [[222, 198, 156], [212, 182, 140], [232, 212, 174], [198, 164, 124], [226, 158, 124], [158, 190, 206], [118, 186, 176],
    [234, 226, 208], [216, 180, 108], [186, 196, 148], [108, 148, 196], [204, 118, 90], [182, 176, 166], [226, 204, 188], [168, 206, 160], [238, 222, 150],
    [240, 196, 196], [196, 222, 226], [214, 232, 196], [246, 226, 160], [232, 176, 150], [206, 190, 222], [250, 244, 232], [160, 196, 170]];
  const SHUTTER = [[44, 92, 64], [32, 82, 70], [38, 70, 104], [110, 64, 38], [52, 52, 58], [128, 40, 38]];
  const WOOD = [120, 74, 44];
  const SHOPS = [["KIOSCO", [200, 34, 34]], ["ALMACEN", [36, 120, 64]], ["VERDULERIA", [40, 128, 56]], ["CARNICERIA", [196, 32, 36]],
    ["PANADERIA", [214, 150, 70]], ["FERRETERIA", [34, 78, 160]], ["FARMACIA", [24, 96, 168]], ["PELUQUERIA", [34, 36, 46]], ["LIBRERIA", [36, 86, 168]],
    ["ROTISERIA", [214, 108, 30]], ["PIZZERIA", [186, 44, 36]], ["DESPENSA", [140, 36, 86]], ["POLLERIA", [222, 160, 40]], ["LAVADERO", [50, 140, 196]],
    ["BAR", [150, 28, 30]], ["FIAMBRERIA", [120, 40, 30]], ["CERRAJERIA", [214, 166, 30]], ["FOTOCOPIAS", [60, 64, 150]], ["VETERINARIA", [50, 140, 90]],
    ["TALLER", [36, 70, 150]], ["MERCERIA", [180, 60, 120]], ["REMIS", [30, 30, 36]], ["AUTOSERVICIO", [200, 40, 40]], ["GOMERIA", [34, 34, 40]]];
  const GOODS = { VERDULERIA: [[232, 120, 30], [214, 44, 36], [100, 170, 60], [240, 200, 50], [140, 70, 120]], CARNICERIA: [[196, 60, 56], [232, 160, 150], [240, 232, 222]],
    POLLERIA: [[240, 200, 140], [230, 170, 100]], PANADERIA: [[212, 150, 80], [232, 194, 124], [176, 108, 50]], FARMACIA: [[240, 240, 240], [60, 160, 220], [230, 80, 90]],
    LIBRERIA: [[60, 110, 200], [230, 200, 60], [220, 70, 70], [240, 240, 230]], FERRETERIA: [[196, 60, 40], [60, 100, 180], [160, 160, 160], [230, 190, 40]] };
  let GF = 3.2, UF = 2.9; const PAR = 0.85;
  // ninguna casa ni edificio pasa de pisosMax (2: más alto tapa la vista de la cámara)
  const PISOS = () => Math.max(1, (typeof CFG !== "undefined" && CFG.v.pisosMax) || 2);
  // frente de local de Gemini para cada rubro
  const LOC = { PANADERIA: "panaderia", CARNICERIA: "carniceria", POLLERIA: "carniceria", FIAMBRERIA: "carniceria", VERDULERIA: "verduleria", FERRETERIA: "ferreteria",
    CERRAJERIA: "ferreteria", GOMERIA: "ferreteria", TALLER: "ferreteria", KIOSCO: "kiosco", LIBRERIA: "kiosco", FOTOCOPIAS: "kiosco", FARMACIA: "farmacia", VETERINARIA: "farmacia",
    PELUQUERIA: "peluqueria", ALMACEN: "almacen", DESPENSA: "almacen", AUTOSERVICIO: "almacen", BAR: "almacen", ROTISERIA: "almacen", PIZZERIA: "panaderia", MERCERIA: "kiosco" };

  // frentes del Barrio Coreano (Av. Carabobo): Gemini, locales_02
  const CO = ["mercado", "restaurante", "ropa", "peluqueria", "panaderia", "iglesia", "karaoke", "almacen"];

  // ---------- piezas pintadas
  // el vidrio de una ventana (o de una vidriera), con cortinas a los costados si toca. prender: queda marcado en la textura (Tex.vidrio)
  // para la ventana prendida de noche (caras.js); el de una puerta no
  function glass(t, x0, y0, x1, y1, curtains = true, prender = true) {
    for (let y = y0; y < y1; y++) { const f = (y - y0) / Math.max(1, y1 - y0); t.rect(x0, y, x1, y + 1, mix([108, 134, 158], [32, 42, 58], f)); }
    for (let k = 0; k < x1 - x0; k++) if (k % 11 < 3) for (let j = 0; j < 3; j++) { const yy = y0 + ((k * .8) | 0) + j; if (yy < y1) t.tint(x0 + k, yy, x0 + k + 1, yy + 1, [206, 226, 240], .5); }
    let cw = 0;
    if (curtains && t.r() < .65) { const cc = t.r.pick([[236, 230, 214], [222, 200, 160], [204, 220, 232], [230, 196, 196], [200, 220, 190]]); cw = Math.max(2, ((x1 - x0) / 4) | 0);
      t.rect(x0, y0, x0 + cw, y1, mul(cc, .92)); t.rect(x1 - cw, y0, x1, y1, mul(cc, .92)); for (let x = x0; x < x0 + cw; x += 2) t.shade(x, y0, x + 1, y1, .88); }
    if (prender) t.vidrio(x0, y0, x1, y1, cw);
  }
  // pieza de Gemini para cada estilo (si está cargada); si no, el dibujo procedural de siempre
  const pieza = (style, w, h) => style === "lama" ? null : style === "persiana" && h > px(1.8) && R3.DECALS.fd_persiana_madera ? "fd_persiana_madera" : style === "arco" ? "fd_ventana_arco" : style === "persiana" ? "fd_ventana_persiana" : style === "reja" ? "fd_ventana_reja" : style === "cerrado" ? null
    : h < px(.75) ? "fd_ventana_bano" : "fd_ventana_madera";
  // c: el color de la persiana cerrada o de la cortina de enrollar (style "lama": la de aluminio o de madera, bajada), si no, al azar
  function windowDecal(t, x, y, w, h, style, wall, c) { return azarDe(t, x, y, w, h, 1 + style.length, () => windowDecal_(t, x, y, w, h, style, wall, c)); }
  function windowDecal_(t, x, y, w, h, style, wall, c0) {
    if (style === "lama") { const c = c0 || [226, 226, 222]; t.rect(x - 1, y - 1, x + w + 1, y + h + 1, mul(wall, .55)); reveal(t, x, y, w, h, wall);
      const rv = Math.max(2, Math.round(px(.09))); t.rect(x + rv, y + rv, x + w - rv, y + rv + 2, mul(c, .7));
      for (let yy = y + rv + 2; yy < y + h; yy++) t.rect(x + rv, yy, x + w - rv, yy + 1, mul(c, (yy - y) % 2 ? 1 : .86));
      for (let xx = x; xx < x + w; xx += 2) t.shade(xx, y + h + 2, xx + 1, y + h + 2 + t.r.int(2, 6), .93); return; }
    const pz = pieza(style, w, h);
    if (pz && R3.DECALS[pz]) { t.rect(x - 1, y - 1, x + w + 1, y + h + 1, mul(wall, .55)); reveal(t, x, y, w, h, wall); const rv = Math.max(2, Math.round(px(.09)));
      t.blit(pz, x + rv, y + rv + 1, w - rv * 2, h - rv - 1 + (pz === "fd_ventana_bano" ? 0 : Math.round(h * .06)));
      for (let xx = x; xx < x + w; xx += 2) t.shade(xx, y + h + 3, xx + 1, y + h + 3 + t.r.int(2, 9), .93); return; }
    if (style === "reja") style = "none";
    t.rect(x - 1, y - 1, x + w + 1, y + h + 1, mul(wall, .5)); t.rect(x, y, x + w, y + h, mul(wall, .72));
    const fr = t.r() < .65 ? [236, 232, 222] : mul(WOOD, 1.1);
    t.rect(x + 1, y + 1, x + w, y + h, fr); glass(t, x + 3, y + 3, x + w - 2, y + h - 2); t.rect(x + (w >> 1), y + 3, x + (w >> 1) + 1, y + h - 2, fr);
    t.shade(x + 1, y + 1, x + w, y + 3, .68); t.shade(x + 1, y + 1, x + 3, y + h, .76);
    if (style === "persiana") { const ph = ((h - 4) * t.r.uniform(.3, .85)) | 0; for (let yy = y + 3; yy < y + 3 + ph; yy++) t.rect(x + 3, yy, x + w - 2, yy + 1, (yy - y) % 2 ? [178, 152, 112] : [140, 116, 84]); t.rect(x - 1, y - 4, x + w + 1, y - 1, [204, 198, 186]); }
    if (style === "cerrado") { const sc = c0 || t.r.pick(SHUTTER); t.rect(x + 2, y + 2, x + w - 1, y + h - 1, sc); for (let yy = y + 3; yy < y + h - 1; yy += 2) t.shade(x + 2, yy, x + w - 1, yy + 1, .7); t.rect(x + (w >> 1), y + 2, x + (w >> 1) + 1, y + h - 1, mul(sc, .5)); }
    for (let xx = x; xx < x + w; xx += 2) t.shade(xx, y + h + 2, xx + 1, y + h + 2 + t.r.int(2, 9), .92);
  }
  // vano con espesor de pared: jamba de arriba en sombra (la luz viene de arriba a la izquierda), jamba izquierda en sombra, derecha iluminada
  function reveal(t, x, y, w, h, wall) { const rv = Math.max(2, Math.round(px(.09)));
    t.rect(x, y, x + w, y + h, mul(wall, .74)); t.rect(x, y, x + w, y + rv + 1, mul(wall, .42)); t.rect(x, y, x + rv, y + h, mul(wall, .55)); t.rect(x + w - rv, y + rv, x + w, y + h, mul(wall, .9)); }
  // las puertas y portones del frente que se está dibujando (px de su textura): las plantas y las cosas no van delante
  let PUERTAS = null;
  const abrePuertas = (t) => { PUERTAS = { t, l: [] }; };
  const cierraPuertas = () => { const k = px(1), l = PUERTAS ? PUERTAS.l.map(([a, b]) => [Math.round(a / k * 100) / 100, Math.round(b / k * 100) / 100]) : []; PUERTAS = null; return l; };
  const anotaPuerta = (t, x, w) => { if (PUERTAS && t === PUERTAS.t) PUERTAS.l.push([x, x + w]); };
  // c: el color de una puerta de chapa (si no, al azar)
  function doorDecal(t, x, y, w, h, kind, wall, c) { return azarDe(t, x, y, w, h, 20 + kind.length, () => doorDecal_(t, x, y, w, h, kind, wall, c)); }
  function doorDecal_(t, x, y, w, h, kind, wall, c0) {
    anotaPuerta(t, x, w);
    t.rect(x - 1, y - 1, x + w + 1, y + h, mul(wall, .5));
    if (R3.DECALS.fd_puerta_madera) { reveal(t, x, y, w, h, wall); const rv = Math.max(2, Math.round(px(.09))); x += rv; y += rv + 1; w -= rv * 2; h -= rv + 1; }
    const dc = c0 && kind !== "madera" ? c0 : kind === "madera" || !R3.DECALS.fd_puerta_chapa ? null : t.r.pick([[38, 40, 46], [34, 84, 58], [120, 36, 32], [58, 78, 110], [196, 192, 182], [30, 60, 40], [150, 150, 154], [150, 150, 154]]);
    const pz = kind === "chorizo" ? "fd_puerta_chorizo" : kind === "vidrio" ? "fd_puerta_vidrio" : kind === "madera" ? "fd_puerta_madera" : "fd_puerta_chapa";
    if (t.blit(R3.DECALS[pz] ? pz : kind === "chapa" ? "fd_puerta_chapa" : "fd_puerta_madera", x, y, w, h, dc && dc[0] !== 150 && pz === "fd_puerta_chapa" ? mul(dc, 1.25) : null)) {
      const nx = x + w + 3, cuelga = (n, wm, z) => { const d = R3.DECALS[n]; if (d && nx + px(wm) < t.w) { t.blit(n, nx, y + px(z), px(wm), Math.round(px(wm) * d.h / d.w)); return true; } return false; };
      if (t.r() < .3) cuelga("fd_numero", .18, .55); else if (t.r() < .2) cuelga("fd_azulejo_virgen", .2, .45); else if (t.r() < .3) cuelga(t.r() < .5 ? "fd_medidor" : "fd_nicho_medidor", .4, .4);
      if (t.r() < .35 && R3.DECALS.fd_farolito) { const d = R3.DECALS.fd_farolito, fw = px(.3); if (x - fw - 3 > 0) t.blit("fd_farolito", x - fw - 3, y - px(.1), fw, Math.round(fw * d.h / d.w)); }
      return; }
    if (kind === "madera") { const c = mul(WOOD, t.r.uniform(.8, 1.2)); t.rect(x, y, x + w, y + h, c);
      for (const [a0, b0, a1, b1] of [[3, 3, w - 3, (h >> 1) - 2], [3, (h >> 1) + 1, w - 3, h - 3]]) { t.rect(x + a0, y + b0, x + a1, y + b1, mul(c, .86)); t.rect(x + a0, y + b0, x + a1, y + b0 + 1, mul(c, .58)); t.rect(x + a0, y + b0, x + a0 + 1, y + b1, mul(c, .6)); t.rect(x + a0, y + b1 - 1, x + a1, y + b1, mul(c, 1.25)); }
      for (let yy = y; yy < y + h; yy += 2) t.shade(x, yy, x + w, yy + 1, .97); }
    else { const c = c0 || t.r.pick([[38, 40, 46], [34, 84, 58], [120, 36, 32], [58, 78, 110], [196, 192, 182], [30, 60, 40]]); t.rect(x, y, x + w, y + h, c);
      glass(t, x + 3, y + 3, x + w - 3, y + (h >> 1) - 1, false, false); for (let xx = x + 4; xx < x + w - 3; xx += 3) t.rect(xx, y + 3, xx + 1, y + (h >> 1) - 1, [22, 22, 24]); t.rect(x + 2, y + (h >> 1) + 1, x + w - 2, y + h - 2, mul(c, .86)); }
    t.shade(x, y, x + w, y + 2, .6); t.shade(x, y, x + 2, y + h, .7);
    t.p(x + w - 4, y + (h >> 1) + 2, [236, 206, 100]); t.p(x + w - 3, y + (h >> 1) + 2, [176, 146, 60]);
    const nx = x + w + 3; if (nx + 8 < t.w) { t.rect(nx, y + 6, nx + 8, y + 11, [40, 40, 46]); t.rect(nx + 1, y + 7, nx + 7, y + 10, [232, 232, 226]); for (const k of [2, 4, 6]) t.p(nx + k, y + 8, [40, 40, 46]); }
  }
  function shutterDecal(t, x, y, w, h, up = 0) { return azarDe(t, x, y, w, h, 40 + Math.round(up * 10), () => shutterDecal_(t, x, y, w, h, up)); }
  function shutterDecal_(t, x, y, w, h, up = 0) {
    anotaPuerta(t, x, w);
    if (!up && t.blit("fd_persiana_local", x - 1, y - Math.round(h * .12), w + 2, h + Math.round(h * .12))) return;
    t.rect(x - 1, y - 3, x + w + 1, y, [104, 104, 102]); const top = y + ((h * up) | 0); t.rect(x, y, x + w, top, [26, 24, 24]);
    const base = t.r.pick([[150, 152, 156], [132, 134, 138], [64, 100, 140], [60, 120, 90], [176, 170, 160]]);
    for (let yy = top; yy < y + h; yy++) t.rect(x, yy, x + w, yy + 1, mul(base, [1.14, 1, .76][(yy - top) % 3]));
    t.shade(x, y, x + 2, y + h, .7); t.shade(x + w - 2, y, x + w, y + h, .8);
    for (let i = 0; i < 3; i++) { const sx = t.r.int(x, x + w - 6); t.shade(sx, top, sx + 4, y + h, .93); }
  }
  function portonDecal(t, x, y, w, h, c) { return azarDe(t, x, y, w, h, 60, () => portonDecal_(t, x, y, w, h, c)); }
  function portonDecal_(t, x, y, w, h, c0) { anotaPuerta(t, x, w); const c = c0 || t.r.pick([[36, 96, 66], [58, 78, 118], [126, 46, 36], [54, 54, 60], [196, 192, 182], [180, 140, 60]]);
    if (t.blit("fd_porton", x, y, w, h, c[0] === 36 ? null : mul(c, 1.2))) return;
    for (let xx = x; xx < x + w; xx++) t.rect(xx, y, xx + 1, y + h, mul(c, [1.12, 1, .8, .94][(xx - x) % 4])); t.rect(x, y, x + w, y + 2, mul(c, .6)); t.rect(x + (w >> 1), y, x + (w >> 1) + 1, y + h, mul(c, .5)); t.shade(x, y, x + 2, y + h, .7); }
  function goodsDecal(t, x0, y0, x1, y1, shop) {
    const pal = GOODS[shop] || [[220, 60, 50], [244, 206, 60], [60, 140, 220], [244, 244, 236], [80, 180, 90], [240, 140, 40]];
    t.rect(x0, y0, x1, y1, [46, 40, 36]);
    for (let yy = y0 + 1; yy < y1 - 1; yy += 5) { t.rect(x0, yy + 4, x1, yy + 5, [156, 132, 98]); for (let xx = x0 + 1; xx < x1 - 1; xx += 3) if (t.r() < .82) t.rect(xx, yy + 1, xx + 2, yy + 4, mul(t.r.pick(pal), t.r.uniform(.85, 1.1))); }
    for (let k = 0; k < x1 - x0; k++) if (k % 19 < 4) for (let j = 0; j < 4; j++) { const yy = y0 + (k >> 1) + j; if (yy < y1) t.tint(x0 + k, yy, x0 + k + 1, yy + 1, [206, 224, 236], .45); }
    t.shade(x0, y0, x1, y0 + 2, .6);
  }
  // pintadas: graffiti.js (relevamiento de las paredes porteñas: aerosol, de pintor, poesía, firmas, bombas). CTX dice dónde:
  // lo pone cada constructor (casa pobre, villa) antes de pintar
  let CTX = {};
  // ---------- modo kit (caras.js: casas por caras con skew). Los detalles chicos (tanque, aire, antena, maceta) no se
  // arman con cajas: se anotan en sc.acc y el exportador los dibuja como un sprite compartido cada uno (como el tanque
  // de los props). Los techos salen de una baldosa de material canónica: una cara de techo a la que no se le dibujó nada
  // encima se dibuja en el juego con esa baldosa, compartida entre todas las casas (t.mat, t.limpia).
  let KIT = false; const MATS = new Map();
  const TEJAS = [[182, 84, 54], [170, 96, 64], [150, 72, 50]];   // colores de teja francesa
  function setKit(v) { KIT = !!v; Tex.kit = KIT ? { fondo: fondoKit, capa: capaKit, rect: rectKit, blit: blitKit } : null; }
  const hashD = (d) => { let a = 0x811c9dc5; for (let i = 0; i < d.length; i++) a = Math.imul(a ^ (d[i] | 0), 16777619); return a >>> 0; };
  function baldosa(key, tw, th, make) { key += "@" + R3.DET; let m = MATS.get(key); if (!m) { m = { key, tw, th, tex: make(tw, th) }; MATS.set(key, m); } return m; }
  // una textura W × H hecha con la baldosa repetida: lo que se ve en el editor; la cara limpia la arma el exportador
  function deBaldosa(W, H, m, seed) {
    const t = new Tex(W, H, seed), b = m.tex;
    for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) { const i = (y * t.w + x) * 4, j = ((y % b.h) * b.w + (x % b.w)) * 4;
      t.d[i] = b.d[j]; t.d[i + 1] = b.d[j + 1]; t.d[i + 2] = b.d[j + 2]; t.d[i + 3] = b.d[j + 3]; }
    t.mat = m; t.limpia = hashD(t.d); return t;
  }
  // paredes de material compartido (modo kit): el revoque, el ladrillo, el ladrillo hueco, el salpicré, el hormigón y la piedra de una
  // pared salen de una baldosa que se repite desde la esquina de arriba a la izquierda de la textura, la misma para todas las paredes
  // (la de revoque, salpicré y hormigón, en gris: por el color de cada pared). Las manchas que corren y la humedad no se pintan: se
  // anotan (t.capas). caras.js arma la pared con recortes de la baldosa, las manchas y lo dibujado encima (ventanas, puertas, carteles,
  // zócalos) como piezas compartidas. Lo chico (de menos de 1 m × 0,5 m) se pinta como siempre
  const MUROS = new Map();
  // una baldosa: { key, w, h (texeles), d (RGB por texel: el factor de cada canal si es gris, si no el color), gris, prom, max }
  function muroDe(tipo, a, b) {
    const gris = tipo === "stucco" || tipo === "salpicre" || tipo === "concrete", DET = R3.DET;
    const key = tipo + (tipo === "brick" ? ":" + a.map(Math.round).join(",") : tipo === "concrete" ? ":" + Math.round(b * 4) / 4 : "") + "@" + DET;
    let m = MUROS.get(key); if (m) return m;
    let sem = 0x51ed27; for (let i = 0; i < key.length; i++) sem = Math.imul(sem ^ key.charCodeAt(i), 16777619);
    const r = rng(sem >>> 0), W0 = px(6), H0 = px(3), V = R3.vnoiseCiclico;   // (6 m de ancho: con 3, las piezas pasaban el tope de decoraciones de WeedJS)
    let w = W0, h = H0, d;
    const cada = (f) => { d = new Float32Array(w * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = f(x, y, y * w + x), o = (y * w + x) * 3; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; } };
    if (tipo === "stucco") {   // Tex.stucco sin el degradé de arriba abajo ni las chorreaduras (ésas van aparte: runoff)
      const n1 = V(w, h, 14, r), n2 = V(w, h, 3, r), hue = V(w, h, 22, r);
      cada((x, y, k) => { const t = Math.min(1, Math.max(0, (hue[k] - .35) * 1.6)) * .6, f = 1 + 0.035 * (n1[k] - .5) + 0.06 * (n2[k] - .5) + 0.05 * (r() - .5);
        return [f * (1 + .05 * t), f * (1 - .02 * t), f * (1 - .1 * t)]; });
    } else if (tipo === "salpicre") cada(() => { const v = r(), f = v < .12 ? .82 : v > .9 ? 1.1 : .96 + .06 * r(); return [f, f, f]; });
    else if (tipo === "concrete") { const n = V(w, h, 5, r), g = V(w, h, 8, r), wear = Math.round(b * 4) / 4;
      cada((x, y, k) => { const f = (1 + 0.08 * (n[k] - .5) + 0.06 * (r() - .5)) * (1 - Math.min(.14, Math.max(0, (g[k] - .5) * .4 * wear))); return [f, f, f]; }); }
    else if (tipo === "brick") { const course = Math.max(3, Math.round(3 * DET)), blen = Math.max(8, Math.round(8 * DET)), mortar = [198, 186, 164];
      w = blen * Math.max(1, Math.round(W0 / blen)); h = 2 * course * Math.max(1, Math.round(H0 / (2 * course))); const nb = w / blen;
      cada((x, y) => { const row = (y / course) | 0, off = (row % 2) * (blen >> 1), mm = (y % course) === course - 1 || ((x + off) % blen) === 0;
        if (mm) return mul(mortar, 0.9 + 0.12 * r());
        const bid = row * 7919 + ((((x + off) / blen) | 0) % nb) * 104729, v = (Math.sin(bid * 0.001234) * 43758.5453) % 1, vv = v < 0 ? v + 1 : v;
        return mul(a, (0.8 + 0.34 * vv) * ((y % course) === 0 ? 1.08 : 1) * (0.97 + 0.06 * r())); }); }
    else if (tipo === "hueco") { const CH = Math.max(5, Math.round(5 * DET)), CL = Math.max(12, Math.round(12 * DET)), hy0 = Math.round(CH * .25), hy1 = Math.round(CH * .6), step = Math.max(3, Math.round(3 * DET));
      w = CL * Math.max(1, Math.round(W0 / CL)); h = 2 * CH * Math.max(1, Math.round(H0 / (2 * CH))); const nb = w / CL;
      cada((x, y) => { const row = (y / CH) | 0, off = (row % 2) * (CL >> 1), ly = y % CH, lx = (x + off) % CL;
        if ((ly === CH - 1 || lx === 0) && r() < 0.92) return mul([168, 162, 150], 0.85 + 0.25 * r());
        const bid = row * 7919 + ((((x + off) / CL) | 0) % nb) * 104729, v0 = (Math.sin(bid * 0.00731) * 9341.53) % 1, v = v0 < 0 ? v0 + 1 : v0;
        let c = mul([214, 124, 82], 0.82 + 0.28 * v);
        if (ly >= hy0 && ly <= hy1 && lx % step === step - 1 && lx > 1 && lx < CL - 1) c = mul(c, 0.52);
        if (ly === 0) c = mul(c, 1.08);
        if (ly === 0 && r() < 0.12) c = [176, 170, 158];
        return c; }); }
    else {   // piedra Mar del Plata (Tex.piedra), con las lajas en una grilla que da la vuelta
      const S = Math.max(4, Math.round(6 * DET)), SV = S * .8, gw = Math.max(2, Math.round(W0 / S)), gh = Math.max(2, Math.round(H0 / SV));
      w = gw * S; h = Math.round(gh * SV); const tonos = [[204, 178, 132], [184, 156, 112], [214, 196, 158], [168, 140, 100], [196, 170, 140], [150, 134, 112]], pts = [];
      for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) pts.push([(i - .5 + r()) * S, (j - .5 + r() * .9) * SV, r.pick(tonos), .9 + .2 * r()]);
      cada((x, y) => { const gi = Math.floor(x / S), gj = Math.floor(y / SV); let d1 = 1e9, d2 = 1e9, best = null;
        for (let j = gj - 1; j <= gj + 2; j++) for (let i = gi - 1; i <= gi + 2; i++) { const ii = ((i % gw) + gw) % gw, jj = ((j % gh) + gh) % gh, q = pts[jj * gw + ii];
          const px0 = q[0] + Math.floor(i / gw) * w, py0 = q[1] + Math.floor(j / gh) * h, dd = (px0 - x) ** 2 + (py0 - y) ** 2;
          if (dd < d1) { d2 = d1; d1 = dd; best = q; } else if (dd < d2) d2 = dd; }
        const edge = Math.sqrt(d2) - Math.sqrt(d1); let c = mul(best[2], best[3] * (.94 + .1 * r()));
        if (edge < 1.1) c = mul(c, .5); else if (edge < 2.1) c = mul(c, .82);
        return c; }); }
    let p0 = 0, p1 = 0, p2 = 0, mx = 0; for (let i = 0; i < d.length; i += 3) { p0 += d[i]; p1 += d[i + 1]; p2 += d[i + 2]; mx = Math.max(mx, d[i], d[i + 1], d[i + 2]); }
    const n = d.length / 3; m = { key, w, h, d, gris, prom: [p0 / n, p1 / n, p2 / n], max: mx }; MUROS.set(key, m); return m;
  }
  function fondoKit(t, tipo, a, b, y0, y1) {
    y0 = Math.max(0, y0 | 0); y1 = Math.min(t.h, y1 | 0);
    if (!KIT || t.w < px(1) || y1 - y0 < px(.5)) return false;
    const m = muroDe(tipo, a, b), col = m.gris ? a : null;
    for (let y = y0; y < y1; y++) { const fila = (y % m.h) * m.w;
      for (let x = 0; x < t.w; x++) { const j = (fila + x % m.w) * 3, i = (y * t.w + x) * 4;
        if (col) { t.d[i] = col[0] * m.d[j]; t.d[i + 1] = col[1] * m.d[j + 1]; t.d[i + 2] = col[2] * m.d[j + 2]; }
        else { t.d[i] = m.d[j]; t.d[i + 1] = m.d[j + 1]; t.d[i + 2] = m.d[j + 2]; }
        t.d[i + 3] = 255; } }
    (t.fondo || (t.fondo = [])).push({ m, col: col ? col.slice() : null, y0, y1 });
    return true;
  }
  // la región de fondo de una fila (la última que la cubre) y lo que la baldosa puso en un texel
  const regionDe = (t, y) => { let R = null; for (const q of t.fondo) if (y >= q.y0 && y < q.y1) R = q; return R; };
  // en una pared de material compartido, un rectángulo del color de la pared por k (mul(wall, k): el vano y el marco de una ventana,
  // un zócalo oscuro) es la pared misma oscurecida (o aclarada) por k: caras.js lo guarda como sombra (negro translúcido), que sirve
  // sobre cualquier color de pared. Si no es parejo (otro color, o el rectángulo cruza regiones de colores distintos), como siempre
  function rectKit(t, x0, y0, x1, y1, c, a) {
    if (!KIT || a !== 255 || x1 <= x0 || y1 <= y0) return false;
    let col = null; for (let y = y0; y < y1; y++) { const R = regionDe(t, y); if (!R || !R.col) return false; if (!col) col = R.col; else if (R.col[0] !== col[0] || R.col[1] !== col[1] || R.col[2] !== col[2]) return false; }
    const k = c[0] / col[0]; if (!(k > 0 && k < 1.25) || Math.abs(c[1] / col[1] - k) > .012 || Math.abs(c[2] / col[2] - k) > .012) return false;
    for (let y = y0; y < y1; y++) { const R = regionDe(t, y), m = R.m, fila = ((y + (R.dy || 0)) % m.h) * m.w;
      for (let x = x0; x < x1; x++) { const j = (fila + x % m.w) * 3, i = (y * t.w + x) * 4; t.d[i] = col[0] * m.d[j] * k; t.d[i + 1] = col[1] * m.d[j + 1] * k; t.d[i + 2] = col[2] * m.d[j + 2] * k; t.d[i + 3] = 255; } }
    return true;
  }
  // en modo kit, una pieza de fachada (Gemini: ventanas, puertas, frentes de local, cortinas) pegada en una pared de material no se
  // pinta: se anota (t.blits: cuál, dónde, de qué tamaño, su tinte) y caras.js la pone como pieza propia que usa la imagen original
  // una sola vez, escalada a cada uso
  function blitKit(t, name, x, y, w, h, tint) { if (!KIT) return false;
    (t.blits || (t.blits = [])).push({ name, x: Math.round(x), y: Math.round(y), w: Math.max(1, Math.round(w)), h: Math.max(1, Math.round(h)), tint: tint ? tint.map(Math.round) : null }); return true; }
  // en modo kit, cada ventana, puerta, cortina o portón de una pared de material saca su azar de su tamaño, su clase y una de VAR_DIB
  // variantes (por dónde está), no del sorteo de la casa: el mismo dibujo se repite igual y va una sola vez al atlas (caras.js)
  const VAR_DIB = 3;
  function azarDe(t, x, y, w, h, k, fn) { if (!KIT || !t.fondo) return fn(); const r0 = t.r;
    t.r = rng(((Math.round(w) * 73856093) ^ (Math.round(h) * 19349663) ^ (k * 83492791) ^ (((((Math.round(x) * 7 + Math.round(y) * 13) % VAR_DIB) + VAR_DIB) % VAR_DIB + 1) * 2654435761)) >>> 0);
    try { return fn(); } finally { t.r = r0; } }
  // las manchas de una pared de material compartido: se anotan (caras.js las pone encima como piezas compartidas)
  function capaKit(t, tipo, a, b) { if (!KIT || !t.fondo) return false; (t.capas || (t.capas = [])).push([tipo, a, b, 0]); return true; }
  const acc = (sc, a) => { (sc.acc || (sc.acc = [])).push(a); };
  // un accesorio solo, en el origen, para dibujarlo como sprite (caras.js)
  function accesorio(a, phi) { const sc = new Scene(); sc.setXform(phi); const k = KIT; KIT = false;
    try { if (a.tipo === "tanque") tank(sc, 0, 0, 0, a.seed, a.kind, true); else if (a.tipo === "aire") ac(sc, 0, 0, 0, a.seed, a.wall, a.back);
      else if (a.tipo === "antena") antenna(sc, 0, 0, 0); else if (a.tipo === "maceta") plant(sc, 0, 0, 0, a.seed, a.big);
      else if (a.tipo === "mueble") mueble(sc, a.kind, 0, 0, 0, a.seed, 0); } finally { KIT = k; }
    return sc; }
  // en modo kit, en una pared de material compartido, la pintada va en una capa aparte (t.pintadas: su recuadro y sus pixeles con
  // alfa) y caras.js la pone como pieza propia: la misma pintada, en muchas paredes, va una sola vez al atlas
  function pintada(t, x0, x1, y, r) { if (typeof Graffiti === "undefined") return false;
    if (!KIT || !t.fondo) return Graffiti.pintar(t, x0, x1, y, r, CTX);
    const L = Tex.fromPx(t.w, t.h, 1); if (!Graffiti.pintar(L, x0, x1, y, r, { ...CTX, capa: t })) return false;
    let a = t.w, b = t.h, e = -1, f = -1;
    for (let yy = 0; yy < t.h; yy++) for (let xx = 0; xx < t.w; xx++) if (L.d[(yy * t.w + xx) * 4 + 3] > 0) { if (xx < a) a = xx; if (xx > e) e = xx; if (yy < b) b = yy; if (yy > f) f = yy; }
    if (e < 0) return true;
    const w = e - a + 1, h = f - b + 1, d = new Uint8ClampedArray(w * h * 4);
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) { const i = ((b + yy) * t.w + a + xx) * 4, o = (yy * w + xx) * 4; d[o] = L.d[i]; d[o + 1] = L.d[i + 1]; d[o + 2] = L.d[i + 2]; d[o + 3] = L.d[i + 3]; }
    (t.pintadas || (t.pintadas = [])).push({ x: a, y: b, w, h, d }); return true; }
  function rejaTex(wm, hm, seed) { const t = new Tex(wm, hm, seed, [0, 0, 0], 0), c = [24, 24, 28];
    for (let x = 1; x < t.w; x += 4) t.rect(x, 0, x + 1, t.h, c); for (const y of [1, t.h >> 1, t.h - 2]) t.rect(0, y, t.w, y + 1, c); for (let x = 1; x < t.w; x += 4) { t.p(x - 1, 3, c); t.p(x + 1, 3, c); } return t; }
  // textura hecha de una pieza de Gemini (lo demás transparente), para usarla en una cara 3D (rejas, barandas de hierro)
  // uno de la lista que esté cargado (siempre una sola tirada del sorteo, falten o no)
  const PLWc = () => typeof CFG !== "undefined" ? (CFG.v.plantas ?? 1) : 1;
  const pickD = (rr, list) => { const n = list[Math.floor(rr() * list.length)]; return R3.DECALS[n] ? n : list[0]; };
  const decalTex = (name, wm, hm, rep = 1) => { if (!R3.DECALS[name]) return null; const t = Tex.fromPx(px(wm), px(hm), 1); const w = Math.round(t.w / rep);
    for (let k = 0; k < rep; k++) t.blit(name, k * w, 0, k === rep - 1 ? t.w - k * w : w, t.h); return t; };
  const solid = (wm, hm, c, seed, kind = "concrete") => { const t = new Tex(wm, hm, seed); if (kind === "concrete") t.concrete(c); else if (kind === "stucco") t.stucco(c); else t.rect(0, 0, t.w, t.h, c); return t; };

  // ---------- objetos
  // el tanque de agua: en una de cada seis casas, no en todas (todos iguales, repetidos, se notaban). Sale de la semilla, no del
  // sorteo de la casa: lo demás no cambia (siempre: el sprite del accesorio, que caras.js dibuja una vez)
  function tank(sc, x, y, z, seed, kind = "negro", siempre = false) {
    if (!siempre && ((Math.imul(seed ^ 0x2c1b3c6d, 0x297a2d39) >>> 8) % 6) !== 0) return;
    if (KIT) return acc(sc, { tipo: "tanque", x, y, z, seed: 1, kind });
    const R = .55;
    if (kind === "negro") { const h = 1.15, t = new Tex(2 * R, h, seed);
      for (let xx = 0; xx < t.w; xx++) { const u = (xx + .5) / t.w * 2 - 1, f = .6 + .6 * Math.max(0, -u * .6 + Math.sqrt(Math.max(0, 1 - u * u)) * .7); t.rect(xx, 0, xx + 1, t.h, mul([52, 52, 60], f)); }
      for (const yy of [px(.35), px(.7)]) t.shade(0, yy, t.w, yy + 1, .55);
      const top = new Tex(2 * R, 2 * R, seed + 1, [0, 0, 0], 0);
      for (let yy = 0; yy < top.h; yy++) for (let xx = 0; xx < top.w; xx++) { const u = (xx + .5) / top.w * 2 - 1, v = (yy + .5) / top.h * 2 - 1; if (u * u + v * v <= 1) top.p(xx, yy, u * u + v * v > .2 ? mul([72, 72, 82], 1.15 - .25 * (u + v)) : [90, 90, 100]); }
      sc.box(x - R, y - R, z + .12, x + R, y + R, z + .12 + h, { front: t, back: t, left: t, right: t, top });
      sc.box(x - R - .1, y - R - .1, z, x + R + .1, y + R + .1, z + .12, { front: [150, 146, 138], back: [150, 146, 138], left: [130, 126, 120], right: [120, 118, 112], top: [176, 172, 164] });
    } else { const t = solid(1, .9, [188, 186, 178], seed); sc.box(x - .5, y - .5, z, x + .5, y + .5, z + .9, { front: t, back: t, left: [150, 148, 142], right: [150, 148, 142], top: [206, 204, 196] }); }
  }
  function ac(sc, x, y, z, seed, wallMounted = true, back = false) {
    if (KIT) return acc(sc, { tipo: "aire", x, y, z, seed: 1, wall: wallMounted, back });
    const t = new Tex(.8, .55, seed, [226, 226, 222]); for (let xx = 2; xx < t.w - 4; xx += 2) t.rect(xx, 2, xx + 1, t.h - 2, [150, 150, 150]); t.rect(t.w - 6, 2, t.w - 2, t.h - 2, [120, 120, 124]);
    const y0 = back ? y : y - (wallMounted ? .3 : 0), y1 = back ? y + (wallMounted ? .3 : .3) : y + (wallMounted ? 0 : .3);
    sc.box(x, y0, z, x + .8, y1, z + .55, { front: t, back: t, left: [196, 196, 192], right: [196, 196, 192], top: [236, 236, 232] });
  }
  function antenna(sc, x, y, z) { if (KIT) return acc(sc, { tipo: "antena", x, y, z }); sc.box(x, y, z, x + .05, y + .05, z + 1.9, { front: [96, 96, 102], back: [96, 96, 102], left: [80, 80, 86], right: [80, 80, 86], cast: false });
    [.8, .6, .45].forEach((w, k) => sc.box(x - w / 2, y, z + 1.7 - k * .3, x + w / 2, y + .04, z + 1.73 - k * .3, { front: [120, 120, 126], back: [120, 120, 126], top: [140, 140, 146], cast: false })); }
  function plant(sc, x, y, z, seed, big = false) {
    if (KIT) return acc(sc, { tipo: "maceta", x, y, z, seed: seed % 6, big: !!big });
    const r = rng(seed); sc.box(x, y, z, x + .35, y + .3, z + .3, { front: [176, 92, 56], back: [176, 92, 56], left: [140, 72, 44], right: [140, 72, 44], top: [110, 70, 50] });
    const w = big ? .65 : .45, h = big ? .75 : .45, t = new Tex(w, h, seed, [0, 0, 0], 0);
    for (let i = 0; i < t.w * t.h * .8; i++) { const xx = r.int(0, t.w - 1), yy = r.int(0, t.h - 1); if (((xx / t.w - .5) ** 2) / .25 + ((yy / t.h - .65) ** 2) / .4 < 1) t.p(xx, yy, r.pick([[56, 120, 56], [84, 150, 66], [40, 96, 48], [110, 170, 80]])); }
    if (r() < .4) t.p(t.w >> 1, 2, [226, 60, 80]);
    sc.quad([x + .175 - w / 2, y + .15, z + .3 + h], [w, 0, 0], [0, 0, -h], t, { both: true });
  }
  // ---- lo que hay en las terrazas porteñas. Cada mueble, centrado en (x, y), con su frente hacia −y girado rot cuartos de vuelta. v: cuál de
  // sus colores. En modo kit, un accesorio (un sprite por mueble, color y octavo de vuelta: caras.js)
  const PLAST = [[238, 238, 234], [52, 96, 66], [238, 238, 234]], LONA = [[[206, 62, 52], [240, 236, 224]], [[44, 92, 160], [240, 236, 224]], [[222, 170, 62], [240, 236, 224]], [[62, 120, 78], [240, 236, 224]]];
  const gris = (c) => ({ front: c, back: mul(c, .9), left: mul(c, .85), right: mul(c, .75), top: add(c, 14) });
  function mueble(sc, kind, x, y, z, v = 0, rot = 0) {
    if (KIT) return acc(sc, { tipo: "mueble", kind, x, y, z, seed: v, rot });
    // se arma derecho, en su propia escena, y pasa a la de la casa girado y en su lugar
    const m = new Scene(), phi = Math.atan2(sc.s, sc.c) + rot * Math.PI / 2, o = sc.P([x, y, 0]); m.setXform(phi, o[0], o[1]);
    const caja = (x0, y0, z0, x1, y1, z1, c, cast = false) => m.box(x0, y0, z + z0, x1, y1, z + z1, { ...(Array.isArray(c) ? gris(c) : c), cast });
    if (kind === "parrilla") { const w = 1.3, h = 1.65, t = new Tex(w, h, 90 + v), lad = v % 2 === 0; if (lad) t.brick(); else { t.stucco([226, 220, 206], .8); }
      // la leña abajo, la boca con la parrilla y las brasas, la campana
      const X = (a) => px(a), Z = (a) => px(h - a); t.rect(X(.2), Z(.6), X(w - .2), Z(.08), [44, 34, 30]); for (let k = 0; k < 5; k++) t.rect(X(.26 + k * .16), Z(.28), X(.36 + k * .16), Z(.1), [122, 84, 54]);
      t.rect(0, Z(.78), t.w, Z(.7), [150, 146, 138]); t.rect(X(.14), Z(1.3), X(w - .14), Z(.78), [30, 26, 24]); t.rect(X(.2), Z(.92), X(w - .2), Z(.88), [196, 92, 40]); for (let a = .2; a < w - .22; a += .1) t.rect(X(a), Z(1.0), X(a) + 1, Z(.94), [120, 120, 124]);
      const lado = new Tex(.65, h, 91 + v); if (lad) lado.brick(); else lado.stucco([206, 200, 186], .8);
      m.box(-w / 2, -.32, z, w / 2, .33, z + h, { front: t, back: lado, left: lado, right: lado, top: [160, 152, 142] });
      const ch = new Tex(.45, .8, 92 + v); if (lad) ch.brick(); else ch.stucco([216, 210, 196], .8);
      m.box(-.22, -.12, z + h, .23, .3, z + h + .8, { front: ch, back: ch, left: ch, right: ch, top: [60, 54, 50] }); }
    else if (kind === "mesa") { const c = v === 2 ? [150, 104, 66] : PLAST[v]; caja(-.45, -.45, .69, .45, .45, .75, c, true); caja(-.07, -.07, 0, .07, .07, .69, mul(c, .7)); caja(-.28, -.04, 0, .28, .04, .05, mul(c, .7)); caja(-.04, -.28, 0, .04, .28, .05, mul(c, .7)); }
    else if (kind === "silla") { const c = v === 2 ? [150, 104, 66] : PLAST[v]; caja(-.22, -.22, .4, .22, .22, .45, c); caja(-.22, .17, .45, .22, .22, .86, c);
      for (const [a, b] of [[-.22, -.22], [.17, -.22], [-.22, .17], [.17, .17]]) caja(a, b, 0, a + .05, b + .05, .4, mul(c, .8)); }
    else if (kind === "reposera") { const [a, b] = LONA[v % 4], t = new Tex(.6, 1.2, 93); for (let xx = 0; xx < t.w; xx++) t.rect(xx, 0, xx + 1, t.h, ((xx / Math.max(1, px(.1))) | 0) % 2 ? b : a);
      m.box(-.3, -.75, z + .24, .3, .35, z + .3, { ...gris([232, 230, 224]), top: t, cast: true }); m.quad([-.3, .78, z + .78], [.6, 0, 0], [0, -.45, -.5], t, { both: true });
      for (const [p, q] of [[-.3, -.7], [.25, -.7], [-.3, .3], [.25, .3]]) caja(p, q, 0, p + .05, q + .05, .24, [214, 212, 206]); }
    else if (kind === "sombrilla") { const [a, b] = LONA[v % 4], q = 1.05, A = [0, 0, z + 2.45], C = [[-q, -q], [q, -q], [q, q], [-q, q]]; caja(-.03, -.03, 0, .03, .03, 2.4, [214, 212, 206]); caja(-.22, -.22, 0, .22, .22, .1, [120, 120, 124]);
      for (let k = 0; k < 4; k++) { const [p, s] = [C[k], C[(k + 1) % 4]]; m.quad(A, [p[0], p[1], -.5], [s[0], s[1], -.5], k % 2 ? b : a, { tri: true, both: true }); }
      m.casters.push({ c: m.P([0, 0, z + 2.1]), ax: [m.V([1, 0, 0]), m.V([0, 1, 0]), [0, 0, 1]], h: [q * .8, q * .8, .1], fid: -3 }); }
    else if (kind === "pelopincho") { const w = 2.2, d = 1.5, h = .6, t = (L) => { const u = new Tex(L, h, 94); u.rect(0, 0, u.w, u.h, [60, 126, 190]); u.rect(0, 0, u.w, px(.12), [236, 236, 232]); for (let xx = 0; xx < u.w; xx += Math.max(2, px(.5))) u.rect(xx, 0, xx + 1, u.h, [226, 226, 222]); return u; };
      const ag = new Tex(w, d, 95); for (let yy = 0; yy < ag.h; yy++) for (let xx = 0; xx < ag.w; xx++) { const e = Math.min(xx, yy, ag.w - 1 - xx, ag.h - 1 - yy); ag.p(xx, yy, e < 1 ? [236, 236, 232] : mul([104, 196, 222], .94 + .12 * Math.sin(xx * .5 + yy * .9))); }
      m.box(-w / 2, -d / 2, z, w / 2, d / 2, z + h, { front: t(w), back: t(w), left: t(d), right: t(d), top: ag }); }
    else if (kind === "maceton") { const c = [[176, 92, 56], [206, 200, 190], [70, 74, 80]][v % 3], alto = [.95, .7, 1.15][v % 3], w = .7, t = new Tex(w, alto, 96 + v, [0, 0, 0], 0), q = t.r;
      caja(-.22, -.22, 0, .22, .22, .4, { ...gris(c), top: [84, 60, 44] }, true);
      const V = [[56, 120, 56], [84, 150, 66], [40, 96, 48], [110, 170, 80]]; for (let i = 0; i < t.w * t.h * .9; i++) { const xx = q.int(0, t.w - 1), yy = q.int(0, t.h - 1); if (((xx / t.w - .5) ** 2) / .22 + ((yy / t.h - .55) ** 2) / .24 < 1) t.p(xx, yy, q.pick(V)); }
      if (v === 1) for (let i = 0; i < 8; i++) { const xx = q.int(1, t.w - 2), yy = q.int(1, (t.h * .6) | 0); if (t.get(xx, yy)[3] > 128) t.p(xx, yy, [224, 70, 96]); }
      t.rect((t.w >> 1) - 1, t.h - px(.25), (t.w >> 1) + 1, t.h, [92, 66, 46]);
      m.quad([-w / 2, 0, z + .38 + alto], [w, 0, 0], [0, 0, -alto], t, { both: true }); m.quad([0, -w / 2, z + .38 + alto], [0, w, 0], [0, 0, -alto], t, { both: true }); }
    else if (kind === "jardinera") { const L = 1.2, t = new Tex(L, .45, 97 + v, [0, 0, 0], 0), q = t.r, F = [[228, 70, 84], [244, 196, 70], [232, 232, 240], [190, 96, 190]][v % 4];
      caja(-L / 2, -.16, 0, L / 2, .16, .32, { ...gris(v % 2 ? [176, 92, 56] : [196, 190, 180]), top: [84, 60, 44] }, true);
      for (let i = 0; i < t.w * t.h * 1.4; i++) { const xx = q.int(0, t.w - 1), yy = q.int((t.h * (.15 + .25 * Math.abs(Math.sin(xx * .7)))) | 0, t.h - 1); t.p(xx, yy, q() < .16 ? F : q.pick([[56, 120, 56], [84, 150, 66], [44, 100, 50]])); }
      m.quad([-L / 2, -.06, z + .74], [L, 0, 0], [0, 0, -.45], t, { both: true }); m.quad([-L / 2, .08, z + .7], [L, 0, 0], [0, 0, -.42], t, { both: true }); }
    else if (kind === "quincho") { const w = 2.8, d = 2.2; for (const [a, b] of [[-w / 2, -d / 2], [w / 2 - .1, -d / 2], [-w / 2, d / 2 - .1], [w / 2 - .1, d / 2 - .1]]) caja(a, b, 0, a + .1, b + .1, 2.25, [120, 84, 56]);
      m.box(-w / 2 - .15, -d / 2 - .15, z + 2.25, w / 2 + .15, d / 2 + .15, z + 2.33, { front: [112, 78, 52], back: [112, 78, 52], left: [96, 66, 44], right: [88, 60, 40], top: v % 2 ? chapaTexBase(w + .3, d + .3, 98, false) : (() => { const t = new Tex(w + .3, d + .3, 99); t.stucco([176, 144, 100], .6); for (let yy = 0; yy < t.h; yy += Math.max(2, px(.14))) t.shade(0, yy, t.w, yy + 1, .72); return t; })() }); }
    else if (kind === "cajon") { const c = [[176, 128, 78], [208, 60, 48], [58, 96, 160]][v % 3]; caja(-.25, -.18, 0, .25, .18, .3, c, true); if (v === 0) caja(-.2, -.16, .3, .28, .16, .58, mul(c, .9), true); }
    else if (kind === "ladrillos") { const t = new Tex(.8, .5, 100); t.hueco(); m.box(-.4, -.3, z, .4, .3, z + .5, { front: t, back: t, left: t, right: t, top: [196, 112, 76] }); }
    const d0 = sc._id; for (const f of m.faces) { f.fid += d0; sc.faces.push(f); } for (const c of m.casters) { if (c.fid > 0) c.fid += d0; sc.casters.push(c); } sc._id += m._id;
  }
  // la terraza armada: lo que la gente tiene arriba. T: {x0, y0, x1, y1, z} el piso (adentro del parapeto), seed, wealth, tomado: rectángulos
  // ocupados [x0, y0, x1, y1] (el cuartito, la chimenea), dentro(x, y): para una planta que no es un rectángulo. Sorteo propio (rt)
  function terraza(sc, T, seed, wealth, tomado = [], dentro = null) {
    const rt = rng(seed ^ 0x5be0cd19), { x0, y0, x1, y1, z } = T, w = x1 - x0, d = y1 - y0; if (w < 2.2 || d < 2 || rt() > (wealth < .35 ? .6 : .78)) return;
    const libre = (a, b, c, e) => { if (a < x0 || b < y0 || c > x1 || e > y1) return false; for (const q of tomado) if (a < q[2] && c > q[0] && b < q[3] && e > q[1]) return false;
      return !dentro || (dentro(a, b) && dentro(c, b) && dentro(a, e) && dentro(c, e)); };
    // un mueble de ancho mw y hondo md (girado cambian) en cualquier lugar libre, o contra una pared
    const poner = (kind, mw, md, v, pared, rots = [0, 1, 2, 3]) => { for (let k = 0; k < 14; k++) { const rot = rt.pick(rots), [a, b] = rot & 1 ? [md, mw] : [mw, md]; if (a > w || b > d) continue;
        let x = x0 + a / 2 + rt() * (w - a), y = y0 + b / 2 + rt() * (d - b);
        // contra una pared: el frente (−y girado) mira hacia adentro
        if (pared) { if (rot === 0) y = y1 - b / 2; else if (rot === 2) y = y0 + b / 2; else if (rot === 1) x = x0 + a / 2; else x = x1 - a / 2; }
        if (!libre(x - a / 2, y - b / 2, x + a / 2, y + b / 2)) continue;
        tomado.push([x - a / 2 - .12, y - b / 2 - .12, x + a / 2 + .12, y + b / 2 + .12]); mueble(sc, kind, x, y, z, v, rot); return [x, y, rot]; }
      return null; };
    const macetas = (n) => { for (let k = 0; k < n; k++) { const q = rt(); if (q < .4) poner("maceton", .55, .55, rt.int(0, 2), true, [0, 1, 3]); else if (q < .65) poner("jardinera", 1.25, .4, rt.int(0, 3), true); else { const p = poner("jardinera", 1.25, .4, rt.int(0, 3), true, [0]); if (!p) poner("maceton", .55, .55, rt.int(0, 2), true); } } };
    // la mesa con sus sillas mirándola, y a veces la sombrilla
    const comedor = (v) => { const L = 2.1; if (w < L || d < L) { poner("silla", .5, .5, v, false); return; }
      for (let k = 0; k < 10; k++) { const x = x0 + L / 2 + rt() * (w - L), y = y0 + L / 2 + rt() * (d - L); if (!libre(x - L / 2, y - L / 2, x + L / 2, y + L / 2)) continue;
        tomado.push([x - L / 2, y - L / 2, x + L / 2, y + L / 2]); mueble(sc, "mesa", x, y, z, v, 0);
        // (la silla, con el respaldo hacia afuera: su frente, −y, mira a la mesa)
        for (const [dx, dy, rot] of [[0, .72, 0], [-.72, 0, 1], [0, -.72, 2], [.72, 0, 3]]) if (rt() < .75) mueble(sc, "silla", x + dx, y + dy, z, v, rot);
        if (rt() < .4) mueble(sc, "sombrilla", x, y, z, rt.int(0, 3), 0); return; }
      poner("silla", .5, .5, v, false); };
    const q = rt(), rico = wealth > .5, v = rt.pick([0, 0, 1, 2]);
    if (q < .36) { const p = poner("parrilla", 1.4, .8, rt.int(0, 1), true, [0, 0, 1, 3]); if (p && rico && rt() < .3 && w > 4.5 && d > 4) poner("quincho", 3, 2.4, rt.int(0, 1), false, [0]); comedor(v); macetas(rt.int(0, 3)); }          // parrilla y mesa
    else if (q < .56) { if (rt() < .45 && w > 3 && d > 3) { const a = Math.min(w - .4, rt.uni(2.4, 4)), b = Math.min(d - .4, rt.uni(2, 3)), gx = x0 + rt() * (w - a), gy = y0 + rt() * (d - b);   // jardín: macetas, césped sintético
        if (!dentro && libre(gx, gy, gx + a, gy + b)) sc.quad([gx, gy + b, z + .03], [a, 0, 0], [0, -b, 0], roofTex(a, b, "cesped", seed + 140)); }
      macetas(rt.int(3, 6)); const n = rt.int(1, 2); for (let k = 0; k < n; k++) poner("silla", .5, .5, v, false); }
    else if (q < .72) { if (rt() < .5 && w > 3.2 && d > 3) poner("pelopincho", 2.3, 1.6, 0, false, [0, 1]); const c = rt.int(0, 3), n = rt.int(1, 2); for (let k = 0; k < n; k++) poner("reposera", .7, 1.6, c, false, [0, 1, 3]); if (rt() < .6) poner("sombrilla", 1.2, 1.2, c, false, [0]); macetas(rt.int(0, 2)); }   // a tomar sol
    else if (q < .86) { const n = rt.int(1, 3); for (let k = 0; k < n; k++) poner(rt.pick(wealth < .5 ? ["cajon", "ladrillos", "cajon"] : ["cajon"]), .7, .6, rt.int(0, 2), true); poner("silla", .5, .5, v, false); if (rt() < .6) macetas(1); }                                  // guarda cosas
    else { macetas(rt.int(1, 3)); poner("silla", .5, .5, v, false); if (rt() < .5) poner("silla", .5, .5, v, false); }
  }
  function bush(sc, x0, x1, y, z, h, seed) {
    const r = rng(seed), t = new Tex(x1 - x0, h, seed, [0, 0, 0], 0), prof = R3.vnoise(t.w, 1, 4, r);
    for (let xx = 0; xx < t.w; xx++) { const top = ((1 - (.7 + .3 * prof[xx])) * t.h) | 0; for (let yy = top; yy < t.h; yy++) t.p(xx, yy, mul(r.pick([[64, 120, 52], [52, 104, 46], [80, 140, 60], [96, 156, 70]]), .75 + .5 * (1 - (yy - top) / Math.max(1, t.h - top)) + (r() - .5) * .3)); }
    sc.box(x0, y, z, x1, y + .5, z + h, { front: t, back: t, cast: true });
  }
  // los techos planos: membranas y pinturas de color. Los de las fotos aéreas de Parque Chas (GCBA 2021 y Esri): de 25 a 30 % rojos (pintura,
  // membrana o baldosa colorada), de 20 a 25 % blancos, gris claro lo demás y 8 % verdes. En lo pobre, más cemento pelado
  const TECHO = { membrana_roja: [176, 72, 56], roja_viva: [198, 84, 62], roja_oscura: [142, 66, 52], blanca: [230, 230, 226], verde: [98, 126, 104] };
  const TECHOS = ["membrana_roja", "roja_viva", "roja_oscura", "ceramico", "blanca", "blanca", "blanca", "membrana", "membrana", "membrana", "losa", "verde", "piedra"];
  const TECHOS_POBRE = ["losa", "losa", "losa", "losa", "membrana", "membrana", "membrana", "membrana_roja", "roja_viva", "roja_oscura", "blanca", "ceramico"];
  function roofTex(W, D, kind, seed) {
    if (KIT) { const m = baldosa("techo:" + kind, 6, 6, (tw, th) => roofTexBase(tw, th, kind, 5003 + kind.length * 101)); return deBaldosa(W, D, m, seed); }
    return roofTexBase(W, D, kind, seed, true);
  }
  function roofTexBase(W, D, kind, seed, mancha = false) {
    const t = new Tex(W, D, seed), r = t.r;
    if (kind === "piedra") { t.stucco([214, 194, 158], .6); for (let yy = 0; yy < t.h; yy += 4) { t.shade(0, yy, t.w, yy + 1, .88); for (let xx = r.int(0, 9); xx < t.w; xx += r.int(7, 12)) t.shade(xx, yy, xx + 1, yy + 4, .86); } }
    else if (kind === "ceramico") { t.stucco(r.pick([[196, 116, 86], [206, 168, 126], [180, 96, 70]]), .4); for (let yy = 0; yy < t.h; yy += 5) t.shade(0, yy, t.w, yy + 1, .8); for (let yy = 0; yy < t.h; yy += 5) for (let xx = ((yy / 5) % 2) * 5; xx < t.w; xx += 10) t.shade(xx, yy, xx + 1, yy + 5, .82); }
    else if (kind === "membrana") { t.stucco([204, 206, 208], .9); for (let xx = 6; xx < t.w; xx += 17) { t.shade(xx, 0, xx + 1, t.h, .86); t.shade(xx + 1, 0, xx + 2, t.h, 1.06); } }
    else if (TECHO[kind]) { t.stucco(TECHO[kind], kind === "blanca" ? .6 : .9); for (let xx = 6; xx < t.w; xx += 17) { t.shade(xx, 0, xx + 1, t.h, kind === "blanca" ? .9 : .8); t.shade(xx + 1, 0, xx + 2, t.h, 1.08); } }
    else if (kind === "cesped") { t.stucco([74, 128, 62], .5); for (let k = 0; k < t.w * t.h / 3; k++) t.p(r.int(0, t.w - 1), r.int(0, t.h - 1), r.pick([[60, 112, 52], [92, 148, 74], [66, 120, 56]])); }
    else t.concrete([172, 170, 164], 1.3);
    if (mancha && r() < .5) { const cx = r.int(5, Math.max(6, t.w - 6)), cy = r.int(3, Math.max(4, t.h - 4)); for (let yy = 0; yy < t.h; yy++) for (let xx = 0; xx < t.w; xx++) if (((xx - cx) / 9) ** 2 + ((yy - cy) / 5) ** 2 < 1) t.shade(xx, yy, xx + 1, yy + 1, .88); }
    return t;
  }
  function chapaTex(W, D, seed, rust) {
    if (KIT) { const b = seed % 3, m = baldosa("chapa:" + b + ":" + (rust ? 1 : 0), 6, 6, (tw, th) => chapaTexBase(tw, th, 6007 + b * 7, rust)); return deBaldosa(W, D, m, seed); }
    return chapaTexBase(W, D, seed, rust);
  }
  function chapaTexBase(W, D, seed, rust) {
    const t = new Tex(W, D, seed), base = t.r() < .35 ? t.r.pick([[70, 110, 170], [170, 60, 50], [70, 140, 90], [200, 170, 80]]) : [196, 198, 196];
    for (let xx = 0; xx < t.w; xx++) t.rect(xx, 0, xx + 1, t.h, mul(base, [1.12, 1.04, .95, .84, .97][xx % 5]));
    if (t.r() < .3) { const x0 = t.r.int(0, t.w - 10), w = t.r.int(10, 24); for (let xx = x0; xx < Math.min(t.w, x0 + w); xx++) t.rect(xx, 0, xx + 1, t.h, mul([186, 188, 186], [1.12, 1.04, .95, .84, .97][xx % 5])); }
    if (rust) { const a = R3.vnoise(t.w, t.h, 6, t.r), b = R3.vnoise(t.w, t.h, 2, t.r); for (let k = 0; k < t.w * t.h; k++) if (.5 * a[k] + .5 * b[k] > .64) for (let j = 0; j < 3; j++) t.d[k * 4 + j] = t.d[k * 4 + j] * .5 + [168, 96, 56][j] * .5; }
    for (let yy = 14; yy < t.h; yy += 16) t.shade(0, yy, t.w, yy + 1, .72); return t;
  }
  function wallTex(W, H, wall, finish, seed, wear = 1) {
    const t = new Tex(W, H, seed);
    if (finish === "brick") t.brick(); else if (finish === "hueco") t.hueco();
    else { t.stucco(wall, wear); t.runoff(.7, wear); if (t.r() < .55) t.peel(t.r.int(1, 3)); }
    return t;
  }

  // ---------- edificio
  // spec: {kind, W, seed, wealth}
  function build(spec, phi = 0) {
    GF = CFG.v.pb; UF = CFG.v.piso;
    if (spec.kind === "edificio") return edificio(spec, phi);
    if (spec.kind === "petit") return petit(spec, phi);
    const r = rng(spec.seed), kind = spec.kind, W = spec.W; CTX = { pobre: spec.wealth < .4, villa: kind === "villa" };
    const sc = new Scene(); sc.setXform(phi);
    // una casa de verdad (spec.d: recursos/cuadras_reales.js, de la foto de su fachada): lo que dice la descripción en vez del sorteo;
    // las aberturas, en m sobre el frente de verdad (d.ancho), se llevan al ancho del lote (sx)
    const d = spec.d || null, sx = d ? W / d.ancho : 1;
    let wall = r.pick(WALLS); if (d && d.pared) wall = d.pared;
    let finish = kind === "obra" ? "hueco" : kind === "villa" ? (r() < .62 ? "hueco" : "stucco") : (r() < .14 ? "brick" : "stucco"); if (d) finish = d.fin || "stucco";
    // revestimientos de frente: piedra Mar del Plata (entera o hasta 1,2 m), o salpicré; muy de los 60 y 70 en el conurbano
    const rv2 = rng(spec.seed ^ 0x9e3779b9), revest = d ? d.revest || null : finish === "stucco" && kind !== "villa" && kind !== "galpon" ? (rv2() < .16 ? "piedra" : rv2() < .2 ? "zocalo_piedra" : rv2() < .14 ? "salpicre" : null) : null;
    const storeys = d ? d.pisos || 1 : Math.min(PISOS(), { casa: 1, chalet: 1, negocio: 1, galpon: 1, casa2: 2, negocio_casa: 2, obra: r.pick([1, 2]), ph: 3, villa: spec.al ? r.pick([1, 2, 2, 2]) : r.pick([1, 1, 1, 2, 2, 3]) }[kind]);
    const D = spec.D || { casa: r.pick([4.2, 5]), chalet: 4.6, negocio: 4.2, galpon: 6, casa2: 4.6, negocio_casa: 4.6, obra: 4.2, ph: 5.2, villa: 3.6 }[kind];
    const y0 = kind === "chalet" ? 2.6 : 0, zr = GF + (storeys - 1) * UF;
    let roofKind = { chalet: "tejas", galpon: "chapa", villa: "chapa" }[kind] || r.pick(spec.wealth < .35 ? TECHOS_POBRE : TECHOS);
    if (kind === "casa" && r() < (spec.wealth < .35 ? .45 : .15)) roofKind = "chapa";
    if (kind === "obra") roofKind = "losa";
    if (spec.tj) roofKind = "tejas";   // un barrio real que las pide (Parque Chas: casas de los años 30 y 40 con techo de tejas)
    if (d) roofKind = kind === "chalet" ? "tejas" : d.techo || "losa";
    let setback = (kind === "casa2" || kind === "negocio_casa") && r() < .35 ? 1.8 : 0; if (d) setback = d.retiro || 0;
    const wear = (d ? .8 : spec.wealth < .35 ? 1.6 : spec.wealth < .6 ? 1.1 : .7) * CFG.v.desgaste;
    const flat = roofKind !== "chapa" && roofKind !== "tejas";
    const Htot = zr + (flat ? PAR : .35);
    const zt = (z) => px(Htot - z), X = (m) => px(m);
    // ---- texturas de las 4 paredes
    const ft = wallTex(W, Htot, wall, finish, spec.seed, wear); abrePuertas(ft);
    if (d && finish === "brick") ft.brick(wall);   // el ladrillo de su color
    if (revest === "piedra") ft.piedra(0, px(Htot - (flat ? PAR : .35)));
    else if (revest === "zocalo_piedra") ft.piedra(px(Htot - 1.2), ft.h);
    else if (revest === "salpicre") { ft.salpicre(mix(wall, [236, 230, 218], .4)); ft.runoff(.5, wear * .7); }
    // los de una casa de verdad, de abajo hasta revestH: granito (el salpicré gris tiene sus motas), mármol (revoque claro con vetas),
    // un zócalo de ladrillo, o cerámico (azulejos de 20 cm sobre la pared, con sus juntas)
    else if (d && (revest === "granito" || revest === "marmol" || revest === "ladrillo")) { const h = d.revestH || 1.2, c = d.revestC || (revest === "ladrillo" ? [176, 92, 62] : [120, 120, 122]);
      if (revest === "granito") ft.salpicre(c, zt(h), ft.h); else if (revest === "ladrillo") ft.brick(c, zt(h), ft.h);
      else { ft.stucco(c, .25, zt(h), ft.h); for (let k = 0; k < W * 1.2; k++) { const x0 = X(r.uniform(0, W)), y0 = zt(r.uniform(.3, h)), L = r.int(4, 14); for (let j = 0; j < L; j++) ft.p(Math.min(ft.w - 1, x0 + j), Math.min(ft.h - 1, y0 + (j >> 1)), mul(c, .82)); } }
      ft.rect(0, zt(h), ft.w, zt(h) + 1, mul(c, .7)); }
    else if (d && revest === "ceramico") { const g = mul(wall, .78), step = Math.max(3, Math.round(px(.2))), y1 = zt(GF + .1);
      for (let y = y1; y < ft.h; y += step) ft.rect(0, y, ft.w, y + 1, g); for (let x = 0; x < ft.w; x += step) ft.rect(x, y1, x + 1, ft.h, g); }
    // la planta baja o la alta de otro material o color, el petil de ladrillo, la cornisa de color
    if (d) { if (d.pbFin === "brick") ft.brick(d.pbC || [176, 92, 62], zt(GF), ft.h);
      if (d.paFin === "brick" && storeys > 1) ft.brick(d.paC || [176, 92, 62], 0, zt(GF)); else if (d.paPared && storeys > 1) ft.stucco(d.paPared, wear, 0, zt(GF));
      if (d.petil === "ladrillo" && flat) ft.brick([170, 88, 60], 0, zt(zr));
      if (d.banda) ft.rect(0, zt(zr + .15), ft.w, zt(zr - .05), d.banda); }
    const bt = wallTex(W, Htot, mix(wall, [200, 196, 188], .3), finish, spec.seed + 1, wear * 1.2);
    const stx = new Tex(D, Htot, spec.seed + 3);
    if (finish === "hueco" || r() < .25) stx.hueco(); else if (r() < .5) { stx.stucco(mix(wall, [190, 186, 178], .6), wear * 1.3); stx.runoff(.8, 1.2); stx.peel(2); } else stx.brick();
    if (r() < .15 && finish !== "hueco") pintada(stx, 4, stx.w - 4, px(Htot - 2.6), r);
    { const rg = rng(spec.seed ^ 0x2f6b1d3), dg = R3.DECALS.fd_graffiti, dm = R3.DECALS.fd_mural;
      // el grafiti de Gemini (siempre el mismo dibujo) ya no va: los grafitis van casa por casa (paredes.js). Los sorteos quedan, así el mural no cambia
      if (dg && rg() < (spec.wealth < .45 ? .35 : .1)) { rg.uniform(1.6, 2.6); rg.uniform(.1, Math.max(.2, D - 2.8)); rg.uniform(.3, .8); }
      else if (dm && Htot > 5 && rg() < .12) { const w = px(Math.min(D - .3, rg.uniform(3, 5))), h = Math.min(px(Htot - 1), Math.round(w * dm.h / dm.w)); stx.blit("fd_mural", px(.15), stx.h - h - px(.5), w, h); }
      // casas de dos pisos o más: a veces un mural de los grandes en la medianera (sorteo aparte)
      else { const rm = rng(spec.seed ^ 0x3c6ef372), MUR = ["fd_mural_filete", "fd_mural_geometrico", "fd_mural_lago", "fd_mural_rio", "fd_mural_tango", "fd_mural_yaguarete"];
        const n = MUR[Math.floor(rm() * MUR.length)], d2 = R3.DECALS[n];
        if (d2 && Htot > 5.5 && D > 4 && rm() < .14) { const hm = Math.min(Htot - 1.2, 4.5), wm = Math.min(D - .6, hm * d2.w / d2.h), h2 = wm * d2.h / d2.w;
          stx.blit(n, px((D - wm) * rm()), stx.h - px(h2 + .6), px(wm), px(h2)); } } }
    // zócalos / estructura de hormigón
    for (const t of [ft, bt]) {
      if (d && t === ft) { if (!revest && finish === "stucco" && !d.pbFin) { t.rect(0, zt(.45), t.w, t.h, [122, 118, 112]); t.rect(0, zt(.45), t.w, zt(.45) + 1, [156, 152, 146]); t.humidity(1.1); } continue; }
      if (finish !== "hueco" && !(t === ft && revest && revest !== "salpicre")) { t.rect(0, zt(.45), t.w, t.h, [122, 118, 112]); t.rect(0, zt(.45), t.w, zt(.45) + 1, [156, 152, 146]); t.humidity(1.1); }
      else { const cols = [0, t.w - px(.3)]; if (W > 7) cols.push((t.w >> 1) - px(.15));
        for (const xc of cols) { const cc = new Tex(.3, Htot, spec.seed + xc); cc.concrete([172, 170, 164]); for (let y = 0; y < t.h; y++) for (let x = 0; x < cc.w && xc + x < t.w; x++) { const i = (y * t.w + xc + x) * 4, j = (y * cc.w + x) * 4; for (let k = 0; k < 3; k++) t.d[i + k] = cc.d[j + k]; } }
        for (let s = 0; s < storeys; s++) { const zz = GF + s * UF; t.rect(0, zt(zz), t.w, zt(zz) + px(.28), [170, 168, 162]); t.shade(0, zt(zz) + px(.28), t.w, zt(zz) + px(.28) + 1, .7); } }
    }
    let shop = null, coShop = false; const wins = [];
    // las aberturas de un piso de una casa de verdad (zb: su altura): puertas, puertas de reja, ventanas, portones y cortinas de garaje
    const aberturas = (lista, zb, alto) => { for (const [tipo, x0, w0, o = {}] of lista) { const x = x0 * sx, w = w0 * sx;
      if (tipo === "puerta") doorDecal(ft, X(x), zt(zb + 2.15), X(w), px(2.13), o.m || "madera", wall, o.c);
      else if (tipo === "reja") { doorDecal(ft, X(x), zt(zb + 2.15), X(w), px(2.13), "chapa", wall, [34, 34, 38]); wins.push([x, zb + .02, w, 2.1, true, "puerta"]); }
      else if (tipo === "ventana") { const h = o.h || 1.15, z = zb + (alto ? 1.05 : 1); windowDecal(ft, X(x), zt(z + h), X(w), px(h), o.e || "none", wall, o.c); wins.push([x, z, w, h, !!o.r, o.e === "lama" ? "x" : o.e || "none"]); }
      else if (tipo === "porton") portonDecal(ft, X(x), zt(zb + 2.4), X(w), px(2.35), o.c);
      else if (tipo === "cortina") shutterDecal(ft, X(x), zt(zb + 2.4), X(w), px(2.35)); } };
    // ---- frente, planta baja
    if (d) { aberturas(d.pb || [], 0, false); }
    else if (kind === "negocio" || kind === "negocio_casa") {
      // un comercio con nombre de un barrio real (spec.ct: Pizzería Keops, Café Chas): su cartel, del color de su rubro
      shop = spec.ct ? [spec.ct, (ESQ.find(e => e[0] === spec.rb) || ESQ[1])[1]] : SHOPS[spec.seed % SHOPS.length]; const name = spec.ct ? spec.rb : shop[0];
      const dw = .95, dx = r.pick([.35, W - dw - .35]);
      const [g0, g1] = dx < W / 2 ? [dx + dw + .25, W - .35] : [.35, dx - .25];
      // frente de local de Gemini según el rubro (panadería, carnicería, verdulería...); si no hay, el dibujo de siempre

      const loc = spec.wealth < .3 && r() < .25 ? "cerrado" : LOC[name] || r.pick(["kiosco", "almacen"]);
      const co = spec.co != null ? "fd_local_co_" + CO[spec.co % CO.length] : null;
      if (spec.ct && (name === "CAFE" || name === "BAR" || name === "PIZZERIA")) {   // café o pizzería de barrio: vidriera con mesas, como el de la ochava
        ft.rect(X(.15), zt(2.6), X(W - .15), zt(.45), [64, 40, 26]); glass(ft, X(.3), zt(2.45), X(W - .3), zt(.6), false);
        for (let xm = .55; xm < W - .5; xm += 1.1) { ft.rect(X(xm), zt(.95), X(xm + .5), zt(.85), [90, 60, 36]); ft.rect(X(xm + .22), zt(.85), X(xm + .28), zt(.6), [70, 46, 28]); }
        doorDecal(ft, X(dx), zt(2.3), X(1.1), px(2.28), "vidrio", wall); }
      else if (co && R3.DECALS[co] && W >= 3.2) { const lw = Math.min(W - .3, 3.5), lx = (W - lw) / 2; ft.blit(co, X(lx), zt(3.05), X(lw), zt(0) - zt(3.05)); coShop = true; }
      else if (R3.DECALS["fd_local_" + loc] && W >= 3.2) { const lw = Math.min(W - .3, r.uniform(3, 4.2)), lx = (W - lw) / 2; ft.blit("fd_local_" + loc, X(lx), zt(2.55), X(lw), zt(0) - zt(2.55)); }
      else { goodsDecal(ft, X(g0), zt(2.35), X(g1), zt(.5), name); doorDecal(ft, X(dx), zt(2.25), X(dw), px(2.23), "chapa", wall); }
      if (r() < .5 && !coShop) ft.rect(X(.3), zt(2.57), X(W - .3), zt(2.35), [118, 120, 124]);
    } else if (kind === "galpon") {
      const gw = Math.min(W - 1.6, 4.2); shutterDecal(ft, X((W - gw) / 2), zt(3.0), X(gw), px(2.55), r.pick([0, 0, .55]));
      if (W - gw > 3) pintada(ft, 4, X((W - gw) / 2) - 3, zt(2.6), r);
    } else if (kind === "obra") {
      let i = 0; for (let xm = .6; xm < W - 1.2; xm += 2.2, i++) { if (i === 0) ft.rect(X(xm), zt(2.1), X(xm + .9), zt(0), [24, 20, 20]); else ft.rect(X(xm), zt(2.0), X(xm + 1.2), zt(.9), [24, 20, 20]); }
    } else if (kind === "villa") {
      const dx = r.uniform(.3, Math.max(.35, W - 1.3)); doorDecal(ft, X(dx), zt(2.05), X(.85), px(2.03), "chapa", wall);
      const wx = dx > W / 2 ? .4 : W - 1.5; if (wx > 0 && wx + 1 < W) { windowDecal(ft, X(wx), zt(2), X(1), px(.9), r.pick(["none", "cerrado"]), wall); wins.push([wx, 1.1, 1, .9, r() < .6, "x"]); }
    } else {
      const garage = (kind === "casa" || kind === "casa2" || kind === "ph") && W >= 7 && r() < .55;
      let free = [.35, W - .35];
      if (garage) { const gw = 2.7, gx = r() < .5 ? W - gw - .35 : .35;
        (r() < .55 ? shutterDecal : portonDecal)(ft, X(gx), zt(2.4), X(gw), px(1.95));
        free = gx < W / 2 ? [gx + gw + .3, W - .35] : [.35, gx - .3];
        if (kind === "ph") { const gx2 = gx > W / 2 ? .35 : W - gw - .35; shutterDecal(ft, X(gx2), zt(2.4), X(gw), px(1.95)); free = [Math.min(gx, gx2) + gw + .3, Math.max(gx, gx2) - .3]; } }
      const span = free[1] - free[0], dw = .95;
      const dx = span < 3.4 ? free[0] + (span - dw) / 2 : free[0] + r.pick([.3, span - dw - .3]);
      if (span > dw) { const dk = spec.wealth > .62 && r() < .45 ? r.pick(["chorizo", "vidrio"]) : r.pick(["madera", "madera", "chapa"]);
        if (dk === "chorizo") doorDecal(ft, X(dx - .1), zt(2.55), X(dw + .2), px(2.53), dk, wall); else doorDecal(ft, X(dx), zt(2.15), X(dw), px(2.13), dk, wall); }
      const style = r.pick(["postigo", "persiana", "persiana", "cerrado"]), reja = r() < (spec.wealth < .6 ? .85 : .6);
      for (const [a, b] of [[free[0], dx - .25], [dx + dw + .25, free[1]]]) { const ww = 1.25, need = ww + (style === "postigo" ? 1.4 : .2);
        if (b - a >= need) { const xm = a + (b - a - ww) / 2; windowDecal(ft, X(xm), zt(2.15), X(ww), px(1.15), style === "postigo" ? "none" : style, wall); wins.push([xm, 1, ww, 1.15, reja, style]); } }
      if (r() < (spec.wealth < .4 ? .35 : .15) && finish === "stucco") pintada(ft, 4, ft.w - 4, zt(2.95), r);
    }
    // ---- pisos altos (frente)
    for (let k = 1; k < storeys; k++) {
      const zb = GF + (k - 1) * UF;
      if (d) { if (!setback) aberturas(d.pa || [], zb, true); if (finish !== "hueco") { ft.rect(0, zt(zb) - 2, ft.w, zt(zb) + 1, add(wall, 18)); ft.rect(0, zt(zb) + 1, ft.w, zt(zb) + 2, mul(wall, .7)); } continue; }
      if (kind === "villa") { for (let xm = .4; xm < W - 1.2; xm += 2.4) windowDecal(ft, X(xm), zt(zb + 2.2), X(1), px(.95), r.pick(["reja", "cerrado", "persiana"]), wall); continue; }
      if (kind === "obra") { for (let xm = .6; xm < W - 1.3; xm += 2.4) ft.rect(X(xm), zt(zb + 2.1), X(xm + 1.2), zt(zb + .9), [24, 20, 20]); continue; }
      const n = Math.max(1, Math.floor(W / 2.8)); r();   // (este sorteo era el del balcón: las casas no tienen balcones)
      for (let i = 0; i < n; i++) { const cx = W * (i + .5) / n;
        windowDecal(ft, X(cx - .62), zt(zb + 2.2), X(1.25), px(1.15), r.pick(["persiana", "cerrado", "none"]), wall); wins.push([cx - .62, zb + 1.05, 1.25, 1.15, false, "x"]); }
      if (finish !== "hueco") { ft.rect(0, zt(zb) - 2, ft.w, zt(zb) + 1, add(wall, 18)); ft.rect(0, zt(zb) + 1, ft.w, zt(zb) + 2, mul(wall, .7)); }
    }
    // ---- contrafrente (pared del fondo)
    { const dx = r.uniform(.3, Math.max(.4, W - 1.2)); doorDecal(bt, X(dx), zt(2.1), X(.85), px(2.08), r.pick(["madera", "chapa"]), wall);
      const wx = r.uniform(.3, Math.max(.4, W - 1.2)); if (Math.abs(wx - dx) > 1.3) windowDecal(bt, X(wx), zt(2.2), X(.9), px(.7), "none", wall);
      const cx = r.uniform(.3, Math.max(.4, W - .8)); if (Math.abs(cx - dx) > 1) { bt.rect(X(cx), zt(2.2), X(cx + .45), zt(1.45), [232, 232, 228]); bt.rect(X(cx + .2), zt(2.9), X(cx + .25), zt(2.2), [130, 130, 134]); }
      for (let k = 1; k < storeys; k++) { const zb = GF + (k - 1) * UF; windowDecal(bt, X(r.uniform(.4, Math.max(.5, W - 1.4))), zt(zb + 2.2), X(1), px(1), r.pick(["persiana", "cerrado"]), wall); }
    }
    // ---- plantas en las paredes (Gemini): pasto y yuyos al pie, grietas con musgo, enredaderas, jardineras bajo las ventanas,
    // Santa Rita colgando del parapeto, helechos y potus colgados junto a la puerta. Más en las casas viejas y en las de barrio.
    if (R3.DECALS.fd_hiedra) { const rp = rng(spec.seed ^ 0x51ed270b), pobre = spec.wealth < .4, PLW = typeof CFG !== "undefined" ? (CFG.v.plantas ?? 1) : 1;
      const deco = (t, n, xm, ytop, wm, hmax) => { const d = R3.DECALS[n]; if (!d) return; let w = X(wm), h = Math.round(w * d.h / d.w); if (hmax && h > hmax) { w = Math.round(w * hmax / h); h = hmax; } t.blit(n, X(xm), ytop, w, h); };
      const piso = (t, n, xm, wm) => { const d = R3.DECALS[n]; if (!d) return; const w = X(wm), h = Math.round(w * d.h / d.w); t.blit(n, X(xm), t.h - h, w, h); };
      for (const [t, Wt, k] of [[ft, W, 1], [bt, W, .6], [stx, D, .8]]) {
        if (rp() < (pobre ? .6 : .3) * k) piso(t, "fd_pasto_pared", rp.uniform(0, Math.max(.1, Wt - 1)), rp.uniform(.7, 1.1));
        if (rp() < (pobre ? .4 : .12) * k && finish !== "hueco") deco(t, "fd_grieta", rp.uniform(.1, Math.max(.2, Wt - .8)), zt(rp.uniform(.8, 2)), rp.uniform(.4, .7));
        if (rp() < (kind === "chalet" || spec.wealth > .6 ? .22 : .1) * k * PLW) { const wm = rp.uniform(1.4, Math.min(2.6, Wt)), xm = rp() < .5 ? 0 : Wt - wm; deco(t, pickD(rp, ["fd_hiedra", "fd_hiedra", "fd_jazmin", "fd_mburucuya", "fd_santarita_reja", "fd_jazmin_espaldera"]), xm, zt(Math.min(zr, rp.uniform(1.8, 3.2))), wm, zt(0) - zt(Math.min(zr, 3.2))); }
      }
      if (flat && rp() < .14 * PLW) { const wm = rp.uniform(1.6, Math.min(2.8, W)); deco(ft, "fd_santarita", rp.uniform(0, W - wm), 0, wm, px(Htot * .45)); }
      for (const [xm, zm, ww, hh] of wins) if (zm > .5 && rp() < .22 * PLW) deco(ft, pickD(rp, ["fd_jardinera", "fd_jardinera", "fd_petunias", "fd_malvones_repisa"]), xm - .05, zt(zm) - 2, ww + .1, px(.55));
      if (rp() < .14 * PLW && kind !== "galpon") deco(ft, pickD(rp, ["fd_helecho_colgante", "fd_potus", "fd_estante", "fd_helecho_grande", "fd_potus_largo", "fd_reja_macetas"]), rp.uniform(.1, Math.max(.2, W - 1)), zt(2.6), .7, px(1.1));
      // glicina o parra colgando del borde de arriba del frente (sorteo aparte: lo demás de la casa no cambia)
      { const rq = rng(spec.seed ^ 0x2c1b3c6d); if (kind !== "galpon" && rq() < .1 * PLW) { const wm = rq.uniform(1.6, Math.min(2.8, W)); deco(ft, rq() < .5 ? "fd_glicina" : "fd_parra", rq.uniform(0, Math.max(0, W - wm)), zt(Math.min(zr, 3)) - 2, wm, px(1.4)); } }
    }
    const ftc = (z0, z1) => ft.crop(zt(z1), zt(z0)), btc = (z0, z1) => bt.crop(zt(z1), zt(z0)), stc = (z0, z1) => stx.crop(zt(z1), zt(z0));
    // ---- volumen
    const roofTop = roofTex(W, D, flat ? roofKind : "losa", spec.seed + 5);
    let py0 = y0;
    if (setback && storeys >= 2) {
      sc.box(0, y0, 0, W, y0 + D, GF, { front: ftc(0, GF), back: btc(0, GF), left: stc(0, GF), right: stc(0, GF), top: roofTex(W, D, "ceramico", spec.seed + 9) });
      // la terraza del retiro, con murete (no baranda): visto de arriba, una baranda calada sobre el piso de la terraza parecía una
      // reja parada en la vereda
      { const mt = wallTex(W, 1, wall, finish, spec.seed + 23, wear); mt.rect(0, 0, mt.w, 3, add(wall, 26)); mt.rect(0, 3, mt.w, 4, mul(wall, .7));
        sc.box(0, y0, GF, W, y0 + .18, GF + 1, { front: mt, back: mix(wall, [200, 196, 188], .5), left: [150, 146, 140], right: [150, 146, 140], top: [228, 224, 214] }); }
      const up = wallTex(W, zr - GF + PAR, d && d.paPared ? d.paPared : wall, d && d.paFin === "brick" ? "brick" : finish, spec.seed + 21, wear); const n = Math.max(1, Math.floor(W / 2.8));
      if (d && d.paFin === "brick") up.brick(d.paC || [176, 92, 62]);
      if (d) for (const [tipo, x0, w0, o = {}] of d.pa || []) { if (tipo === "ventana") windowDecal(up, X(x0 * sx), px(PAR + .55), X(w0 * sx), px(o.h || 1.15), o.e || "none", wall, o.c); }
      else for (let i = 0; i < n; i++) windowDecal(up, px(W * (i + .5) / n - .5), px(PAR + .55), px(1), px(2.1), "persiana", wall);
      sc.box(0, y0 + setback, GF, W, y0 + D, zr, { front: up.crop(px(PAR), up.h), back: btc(GF, zr), left: stc(GF, zr), right: stc(GF, zr), top: roofTop });
      py0 = y0 + setback; var parFront = up.crop(0, px(PAR));
    } else {
      sc.box(0, y0, 0, W, y0 + D, zr, { front: ftc(0, zr), back: btc(0, zr), left: stc(0, zr), right: stc(0, zr), top: roofTop });
      var parFront = ftc(zr, Htot);
    }
    // ---- techo
    const cap = [228, 224, 214], inner = mix(wall, [204, 200, 192], .5);
    if (flat) {
      sc.box(0, py0, zr, W, py0 + .2, zr + PAR, { front: parFront, back: inner, top: cap, left: [150, 146, 140], right: [150, 146, 140] });
      sc.box(0, y0 + D - .2, zr, W, y0 + D, zr + PAR, { front: inner, back: btc(zr, Htot), top: cap, left: [150, 146, 140], right: [150, 146, 140] });
      sc.box(0, py0 + .2, zr, .2, y0 + D - .2, zr + PAR, { left: stc(zr, Htot), right: inner, top: cap });
      sc.box(W - .2, py0 + .2, zr, W, y0 + D - .2, zr + PAR, { right: stc(zr, Htot), left: inner, top: cap });
      sc.box(-.06, py0 - .14, zr + PAR - .04, W + .06, py0 + .2, zr + PAR + .08, { front: [236, 232, 222], top: [244, 240, 232], left: [200, 196, 188], right: [180, 176, 168] });
      sc.box(-.06, y0 + D - .2, zr + PAR - .04, W + .06, y0 + D + .14, zr + PAR + .08, { back: [226, 222, 212], top: [244, 240, 232], left: [200, 196, 188], right: [180, 176, 168] });
      if (finish !== "hueco") sc.box(-.03, py0 - .1, zr - .25, W + .03, py0, zr - .05, { front: add(wall, 16), top: add(wall, 30), left: mul(wall, .85), right: mul(wall, .8) });
    } else if (roofKind === "chapa") {
      const run = D - py0 + y0 + .45, tex = chapaTex(W, D * 1.6, spec.seed + 4, r() < .7);
      sc.quad([0, y0 + D, zr + .9], [W, 0, 0], [0, -run, -.9], tex);
      const gt = new Tex(run, .9, spec.seed + 8); if (finish === "hueco") gt.hueco(); else gt.stucco(mix(wall, [190, 186, 178], .5));
      sc.quad([W, y0 + D, zr + .9], [0, 0, -.9], [0, -(D - py0 + y0), -.9], gt, { tri: true });
      sc.quad([0, y0 + D, zr + .9], [0, -(D - py0 + y0), -.9], [0, 0, -.9], gt, { tri: true });
      sc.box(-.05, py0 - .45, zr - .12, W + .05, py0 - .4, zr + .02, { front: [84, 84, 88], right: [60, 60, 64], left: [70, 70, 74], cast: false });
      for (let i = r.int(0, 3); i > 0; i--) { const cx = r.uniform(.5, W - .8), cy = r.uniform(y0 + 1, y0 + D - 1), zz = zr + .9 * (cy - py0 + .45) / run;
        if (r() < .7) sc.box(cx, cy, zz, cx + .65, cy + .65, zz + .22, { front: [32, 32, 34], back: [32, 32, 34], right: [24, 24, 26], left: [24, 24, 26], top: [48, 48, 52] });
        else sc.box(cx, cy, zz, cx + .4, cy + .25, zz + .2, { front: [176, 92, 62], right: [140, 72, 50], top: [190, 110, 76] }); }
    } else {   // tejas
      const c = d && d.tejaC ? d.tejaC : r.pick(TEJAS), ridge = zr + 1.9;
      const base = (w, h, s) => { const t = new Tex(w, h, s); for (let yy = 0; yy < t.h; yy++) for (let xx = 0; xx < t.w; xx++) { const lx = (xx + ((yy / 4) | 0) * 3) % 6, f = 1.12 - .07 * (yy % 4) - (lx === 0 ? .22 : 0) + (lx === 2 || lx === 3 ? .08 : 0); t.p(xx, yy, mul(c, f * (.92 + .12 * t.r()))); } return t; };
      // horneado en piezas: un paño de tejas de 6 × 6,4 m por color, compartido por todos los techos (3,2 m: las hileras
      // corridas se repiten cada 8 px a 30 px/m; más chico, las piezas pasaban el tope de decoraciones de WeedJS)
      const ic = TEJAS.indexOf(c), mk = (s) => KIT ? deBaldosa(W + .6, D / 2 + .5, baldosa("tejas:" + (ic >= 0 ? ic : c.join(",")), 6, 6.4, (tw, th) => base(tw, th, 7001 + (ic >= 0 ? ic * 13 : c[0] + c[1] * 3))), s) : base(W + .6, D / 2 + .5, s);
      sc.quad([-.3, y0 + D / 2, ridge], [W + .6, 0, 0], [0, -(D / 2 + .5), -(ridge - zr + .15)], mk(spec.seed + 6));
      sc.quad([W + .3, y0 + D / 2, ridge], [-(W + .6), 0, 0], [0, D / 2 + .5, -(ridge - zr + .15)], mk(spec.seed + 7));
      const gt = new Tex(D + 1, ridge - zr, spec.seed + 8); gt.stucco(wall);
      sc.quad([W, y0 + D / 2, ridge], [0, D / 2, -(ridge - zr)], [0, -(D / 2), -(ridge - zr)], gt, { tri: true });
      sc.quad([0, y0 + D / 2, ridge], [0, -D / 2, -(ridge - zr)], [0, D / 2, -(ridge - zr)], gt, { tri: true });
      sc.box(-.3, y0 - .5, zr - .2, W + .3, y0 - .45, zr - .05, { front: [232, 226, 214], right: [200, 196, 186], left: [210, 206, 196], cast: false });
    }
    // ---- relieves
    for (const [xm, zm, ww, hh, reja, st] of wins) {
      if (st !== "puerta") sc.box(xm - .1, y0 - .1, zm - .08, xm + ww + .1, y0, zm, { front: [232, 228, 218], top: [244, 240, 232], right: [196, 192, 184], left: [206, 202, 194] });
      if (st !== "x" && st !== "puerta" && finish !== "hueco") sc.box(xm - .06, y0 - .05, zm + hh + .02, xm + ww + .06, y0, zm + hh + .13, { front: add(wall, 14), top: add(wall, 26), right: mul(wall, .8), left: mul(wall, .86) });   // dintel
      if (reja) sc.box(xm - .05, y0 - .2, zm, xm + ww + .05, y0 - .18, zm + hh + .1, { front: rejaTex(ww + .1, hh + .1, spec.seed), cast: false });
      if (st === "postigo") { const pc = r.pick(SHUTTER);
        for (const sx of [xm - ww / 2 - .05, xm + ww + .05]) { const t = new Tex(ww / 2, hh, spec.seed + 31, pc); for (let yy = 1; yy < t.h; yy += 2) t.shade(0, yy, t.w, yy + 1, .72); t.shade(0, 0, 1, t.h, .6);
          sc.box(sx, y0 - .06, zm, sx + ww / 2, y0, zm + hh, { front: t, right: mul(pc, .7), left: mul(pc, .8) }); } }
    }
    if (shop && !coShop) {   // el frente coreano ya trae su cartel
      const [name, scol] = shop, sw = W - .3, st = new Tex(sw, .62, spec.seed + 40); st.stucco(scol, .2);
      st.rect(0, 0, st.w, 1, add(scol, 40)); st.rect(0, st.h - 1, st.w, st.h, mul(scol, .6));
      if (textW(name) > st.w - 6) text(st, name, (st.w - textW(name, false)) >> 1, 2, [252, 250, 244], false, mul(scol, .45)); else text(st, name, (st.w - textW(name)) >> 1, 2, [252, 250, 244], true, mul(scol, .45));
      // fileteado porteño en el cartel del café con nombre (el de Café Chas lo pintó un vecino): filete doble amarillo y rojo
      // con una voluta en cada punta
      if (spec.ct && spec.rb === "CAFE") { const Y = [236, 196, 60], R = [196, 52, 44], h = st.h;
        st.rect(1, 1, st.w - 1, 2, Y); st.rect(1, h - 2, st.w - 1, h - 1, Y); st.rect(3, 3, st.w - 3, 4, R); st.rect(3, h - 4, st.w - 3, h - 3, R);
        for (const x0 of [2, st.w - 9]) for (let k = 0; k < 7; k++) { const yy = (h >> 1) + Math.round(Math.sin(k * .9) * (h / 4)); st.rect(x0 + k, yy, x0 + k + 1, yy + 2, k % 2 ? R : Y); } }
      sc.box(.15, y0 - .16, 2.55, .15 + sw, y0, 3.17, { front: st, top: add(scol, 20), right: mul(scol, .6), left: mul(scol, .7) });
      // toldo sólo en algunos (desde arriba tapa la vidriera, que es lo que cuenta qué local es)
      // (el comercio con nombre, sin toldo: si no, el toldo tapa el cartel)
      if (!spec.ct && (!["FARMACIA", "LAVADERO", "PELUQUERIA", "REMIS"].includes(name) || r() < .3) && r() < (R3.DECALS.fd_local_kiosco ? .35 : 1)) {
        const c2 = r.pick([[240, 236, 226], [240, 236, 226], [40, 40, 44]]), c1 = r() < .6 ? scol : r.pick([[204, 46, 40], [38, 116, 58], [36, 78, 156], [220, 120, 30]]);
        const at = new Tex(W, 1.1, spec.seed + 41); for (let xx = 0; xx < at.w; xx++) { const c = ((xx / 7) | 0) % 2 === 0 ? c1 : c2; for (let yy = 0; yy < at.h; yy++) at.p(xx, yy, mul(c, 1.04 - .18 * yy / at.h)); }
        sc.quad([-.05, y0 - .16, 2.5], [W + .1, 0, 0], [0, -1.1, -.55], at, { both: true });
        const vt = new Tex(W, .22, spec.seed + 42, [0, 0, 0], 0); for (let xx = 0; xx < vt.w; xx++) { const c = ((xx / 7) | 0) % 2 === 0 ? c1 : c2; for (let yy = 0; yy < vt.h - (xx % 7 === 0 || xx % 7 === 6 ? 2 : 0); yy++) vt.p(xx, yy, mul(c, .8)); }
        sc.quad([-.05, y0 - 1.26, 1.95], [W + .1, 0, 0], [0, 0, -.22], vt, { both: true });
        sc.casters.push({ c: sc.P([W / 2, y0 - .7, 1.7]), ax: [sc.V([1, 0, 0]), sc.V([0, 1, 0]), [0, 0, 1]], h: [W / 2, .5, .2], fid: -2 });
      }
    }
    // la mansarda de una casa de verdad: una faja de pizarra entre los pisos, inclinada sobre la vereda
    if (d && d.mansarda && storeys > 1) { const c = d.mansarda, mt = new Tex(W + .2, 1.1, spec.seed + 44);
      for (let yy = 0; yy < mt.h; yy++) for (let xx = 0; xx < mt.w; xx++) { const lx = (xx + ((yy / 3) | 0) * 2) % 5; mt.p(xx, yy, mul(c, (1.1 - .08 * (yy % 3) - (lx === 0 ? .25 : 0)) * (.94 + .1 * mt.r()))); }
      sc.quad([-.1, y0, GF + .9], [W + .2, 0, 0], [0, -.6, -.85], mt, { both: true });
      sc.casters.push({ c: sc.P([W / 2, y0 - .3, GF + .5]), ax: [sc.V([1, 0, 0]), sc.V([0, 1, 0]), [0, 0, 1]], h: [W / 2, .3, .4], fid: -2 }); }
    if (!d && ["casa", "casa2", "ph", "negocio_casa"].includes(kind) && r() < .6) {
      const pxm = r.pick([.05, W - .5]), pt = new Tex(.45, 1.35, spec.seed + 50); pt.brick();
      pt.rect(px(.07), px(.3), px(.38), px(.75), [214, 214, 208]); pt.rect(px(.12), px(.38), px(.33), px(.6), [72, 94, 114]);
      sc.box(pxm, y0 - .45, 0, pxm + .45, y0 - .02, 1.35, { front: pt, top: [210, 206, 196], right: [150, 80, 56], left: [160, 86, 60] });
      sc.box(pxm + .38, y0 - .3, 1.35, pxm + .42, y0 - .26, 2.4, { front: [60, 60, 64], right: [50, 50, 54], cast: false });
    }
    if (kind === "chalet") {
      const gt = new Tex(W, y0, spec.seed + 60); gt.stucco([96, 146, 72], .3);
      for (let i = 0; i < gt.w * gt.h / 3; i++) gt.p(r.int(0, gt.w - 1), r.int(0, gt.h - 1), r.pick([[70, 120, 56], [126, 176, 90], [60, 108, 50]]));
      gt.rect((gt.w >> 1) - 9, 0, (gt.w >> 1) + 9, gt.h, [196, 190, 178]);
      sc.quad([0, y0, .02], [W, 0, 0], [0, -y0, 0], gt);
      bush(sc, .1, W / 2 - .7, y0 - .55, 0, .9, spec.seed + 61); bush(sc, W / 2 + .7, W - .1, y0 - .55, 0, .9, spec.seed + 62);
      const mw = solid(W / 2, .55, [228, 224, 212], spec.seed, "stucco");
      sc.box(0, 0, 0, W / 2 - .55, .25, .55, { front: mw, top: [240, 236, 226], right: [190, 186, 176], left: [200, 196, 186] });
      sc.box(W / 2 + .55, 0, 0, W, .25, .55, { front: mw, top: [240, 236, 226], right: [190, 186, 176], left: [200, 196, 186] });
      const rj = decalTex("fd_reja", W, .8, Math.max(1, Math.round(W / 2)));
      sc.box(0, .08, .55, W, .1, 1.35, { front: rj || rejaTex(W, .8, spec.seed), back: rj || rejaTex(W, .8, spec.seed), cast: false });
      for (const xp of [0, W / 2 - .55, W / 2 + .15, W - .4]) { const p_ = new Tex(.4, 1.5, spec.seed + 63); p_.brick(); sc.box(xp, 0, 0, xp + .4, .3, 1.5, { front: p_, top: [226, 222, 212], right: [150, 80, 56], left: [160, 86, 60] }); }
    }
    if (kind === "obra") { for (const xc of [.15, W - .3]) for (let k = 0; k < 3; k++) sc.box(xc + k * .06, y0 + .05, zr + .3, xc + k * .06 + .03, y0 + .08, zr + 1.3 + k * .15, { front: [150, 78, 46], right: [110, 56, 36], left: [120, 60, 40], cast: false });
      if (r() < .7) { const b = new Tex(1, .5, spec.seed + 70); b.hueco(); const bx = r.uniform(.2, Math.max(.3, W - 1.3)); sc.box(bx, y0 - 1, 0, bx + 1, y0 - .4, .5, { front: b, top: [208, 120, 80], right: [160, 90, 60], left: [170, 96, 64] }); } }
    // escalera de material al primer piso, contra el frente: sube de costado, peldaño a peldaño, con baranda de caño
    if (kind === "villa" && storeys >= 2 && W >= 4.2) { const n = 11, run = Math.min(3, W - 1.2) / n, dir = r() < .5 ? 1 : -1, xs = dir > 0 ? .3 : W - .3, zs = GF / n;
      const conc = new Tex(.3, GF, spec.seed + 71); conc.concrete([170, 168, 160], 1.4);
      for (let k = 0; k < n; k++) { const a = xs + dir * k * run, b = a + dir * run, x0 = Math.min(a, b), x1 = Math.max(a, b);
        sc.box(x0, y0 - .9, 0, x1, y0, (k + 1) * zs, { front: conc, top: [190, 188, 182], right: [138, 136, 130], left: [150, 148, 142] }); }
      const xe = xs + dir * n * run; sc.box(Math.min(xe, xe + dir * .9), y0 - .9, GF - .15, Math.max(xe, xe + dir * .9), y0, GF, { front: [176, 174, 168], top: [190, 188, 182], right: [138, 136, 130], left: [150, 148, 142] });
      // baranda: postes en el borde de afuera
      for (let k = 0; k <= n; k += 3) { const x = xs + dir * k * run; sc.box(x - .02, y0 - .9, k * zs, x + .02, y0 - .86, k * zs + .9, { front: [40, 40, 44], right: [30, 30, 34], left: [34, 34, 38], cast: false }); }
      const L = Math.hypot(n * run, GF), bt = new Tex(L, .06, spec.seed + 72, [40, 40, 44]);
      sc.quad([xs, y0 - .88, .9], [dir * n * run, 0, GF], [0, 0, -.06], bt, { both: true }); }
    if (r() < .3 && kind !== "obra") ac(sc, r.uniform(.2, Math.max(.3, W - 1.1)), y0, shop ? 3.3 : 2.45, spec.seed + 80);
    if (r() < .35 && !shop && kind !== "chalet" && !d) plant(sc, r.uniform(.2, Math.max(.3, W - .6)), y0 - .45, 0, spec.seed + 81, true);
    r();   // acá iba la ropa del patio de atrás (ya no hay): el sorteo queda
    if (r() < .3) ac(sc, r.uniform(.2, Math.max(.3, W - 1.1)), y0 + D, 2.3, spec.seed + 83, true, true);
    // ---- terraza: lavadero o cuartito en el fondo (muy de Buenos Aires), con su tanque arriba
    let lav = null;
    if (flat && W >= 5 && D >= 4.2 && kind !== "obra" && r() < (kind === "villa" ? .2 : .38)) {
      const lw = Math.min(W - 1, r.uniform(2.4, 3.6)), ld = Math.min(D - 1.4, r.uniform(2.2, 3)), lh = 2.3, lx = r() < .5 ? .2 : W - .2 - lw, ly = y0 + D - .2 - ld;
      const lt = wallTex(lw, lh, mix(wall, [214, 208, 196], .4), finish === "hueco" || r() < .4 ? "hueco" : "stucco", spec.seed + 120, wear * 1.3);
      doorDecal(lt, px(.3), px(.15), px(.75), px(1.95), "chapa", wall);
      if (lw > 2.6) windowDecal(lt, px(lw - 1.1), px(.5), px(.7), px(.6), "none", wall);
      const st = wallTex(ld, lh, mix(wall, [200, 196, 188], .5), "stucco", spec.seed + 121, wear * 1.4);
      sc.box(lx, ly, zr, lx + lw, ly + ld, zr + lh, { front: lt, back: st, left: st, right: st, top: roofTex(lw, ld, "losa", spec.seed + 122) });
      lav = { x: lx + lw / 2, y: ly + ld / 2, z: zr + lh, lw, ld };
    }
    // (los sorteos de la terraza de antes quedan, así el resto de la casa no cambia; la de ahora va al final, con lo que haya arriba)
    if (flat && kind !== "obra" && r() < .45) { const n = r.int(1, 3); for (let k = 0; k < n; k++) { r.uniform(.6, W - 1); r.uniform(.6, D * .55); if (r() < .5) r(); } }
    // ---- techo: tanque, antena, chimenea
    // (arriba: lo que ocupa lugar en la terraza, para lo que pone terraza())
    const arriba = lav ? [[lav.x - lav.lw / 2 - .15, lav.y - lav.ld / 2 - .8, lav.x + lav.lw / 2 + .15, lav.y + lav.ld / 2]] : [];
    const roofZ = flat ? zr : zr + .5;
    if (roofKind === "tejas") tank(sc, r.uniform(.8, W - .8), y0 + D * .6, zr + 1.2, spec.seed + 90);
    else if (lav) tank(sc, lav.x, lav.y, lav.z, spec.seed + 90, r() < .85 ? "negro" : "gris");
    else { const tx = r.uniform(.9, Math.max(1, W - .9)), ty = y0 + D * r.uniform(.45, .7); tank(sc, tx, ty, roofZ + (flat ? .2 : .6), spec.seed + 90, r() < .85 ? "negro" : "gris"); arriba.push([tx - .8, ty - .8, tx + .8, ty + .8]); }
    if (r() < .5 && roofKind !== "tejas") antenna(sc, r.uniform(.4, W - .4), y0 + D * .3, roofZ);
    if (r() < .5) { const cx = r.uniform(.3, W - .5); arriba.push([cx - .2, y0 + D * .75 - .2, cx + .45, y0 + D * .75 + .45]); sc.box(cx, y0 + D * .75, roofZ, cx + .25, y0 + D * .75 + .25, roofZ + 1, { front: [160, 160, 164], back: [160, 160, 164], left: [124, 124, 128], right: [124, 124, 128], top: [120, 120, 124] }); }
    if (r() < .3 && flat) { const ax = r.uniform(.3, Math.max(.4, W - 1.1)); ac(sc, ax, y0 + D * .35, zr, spec.seed + 91, false); arriba.push([ax - .2, y0 + D * .35 - .3, ax + 1, y0 + D * .35 + .5]); }
    if (flat) r();   // acá iba la ropa de la terraza (ya no hay): el sorteo queda
    // (con el tipo y el fondo en la semilla: la de la casa no los mira, y dos casas distintas del mismo ancho tenían la misma terraza)
    if (flat && kind !== "obra" && kind !== "galpon") terraza(sc, { x0: .3, y0: py0 + .3, x1: W - .3, y1: y0 + D - .3, z: zr }, spec.seed ^ Math.imul(kind.length * 131 + kind.charCodeAt(0) * 17 + Math.round(D * 10), 0x9e3779b1), shop && kind === "negocio" ? Math.min(.3, spec.wealth) : spec.wealth, arriba);
    return { sc, storeys, depth: y0 + D, shop: shop && shop[0], height: zr, puertas: cierraPuertas(), frenteY: y0 };
  }

  // ---------- edificio de departamentos (zonas ricas y avenidas): planta baja con hall (y a veces local o cochera),
  // pisos con ventanas, medianeras lisas, terraza con sala de máquinas y tanques.
  const CLAROS = [[236, 230, 216], [226, 220, 206], [214, 210, 202], [232, 222, 196], [206, 200, 190], [222, 214, 200], [196, 204, 210], [228, 212, 190]];

  function edificio(spec, phi) {
    const r = rng(spec.seed), W = spec.W, D = spec.D, n = Math.min(PISOS(), spec.p || 6), GF2 = 3.4, UF2 = 2.8;
    const sc = new Scene(); sc.setXform(phi);
    const estilo = spec.e || r.pick(["balcones", "balcones", "ladrillo", "moderno"]);
    const wall = estilo === "ladrillo" ? [196, 120, 86] : r.pick(CLAROS), frame = r.pick([[214, 214, 210], [60, 62, 68], [150, 120, 84], [196, 196, 192]]);
    const zr = GF2 + (n - 1) * UF2, Htot = zr + 1.1, zt = (z) => px(Htot - z), X = (m) => px(m), wear = (spec.wealth < .5 ? 1 : .6) * CFG.v.desgaste;
    // frente
    const ft = new Tex(W, Htot, spec.seed); if (estilo === "ladrillo") ft.brick([182, 96, 64]); else { ft.stucco(wall, wear * .7); ft.runoff(.9, wear); } abrePuertas(ft);
    // planta baja: revestimiento de piedra o granito
    const pb = r.pick([[112, 110, 108], [150, 140, 128], [70, 72, 78], [180, 170, 156]]);
    ft.rect(0, zt(GF2), ft.w, ft.h, pb); for (let yy = zt(GF2); yy < ft.h; yy += px(.45)) ft.shade(0, yy, ft.w, yy + 1, .8);
    for (let xx = 0; xx < ft.w; xx += px(.9)) ft.shade(xx, zt(GF2), xx + 1, ft.h, .86);
    const hall = Math.min(2.2, W * .3), hx = r.pick([.5, (W - hall) / 2, W - hall - .5]);
    // hall: puerta vidriada de dos hojas con marco de metal y portero
    const hallG = R3.DECALS.fd_ed_hall;
    if (hallG) ft.blit("fd_ed_hall", X(hx - .2), zt(2.75), X(hall + .9), zt(0) - zt(2.75));
    else { ft.rect(X(hx) - 2, zt(2.6) - 2, X(hx + hall) + 2, ft.h, [40, 40, 44]); glass(ft, X(hx), zt(2.6), X(hx + hall), zt(.05), false); }
    if (!hallG) {
    ft.rect(X(hx + hall / 2), zt(2.6), X(hx + hall / 2) + 2, zt(.05), [40, 40, 44]); ft.rect(X(hx) - 2, zt(2.75), X(hx + hall) + 2, zt(2.6), [196, 170, 90]);
    text(ft, String(100 + (spec.seed % 3900)), X(hx + hall / 2) - (textW(String(100 + (spec.seed % 3900))) >> 1), zt(2.92), [40, 36, 30], true);
    ft.rect(X(hx + hall) + 4, zt(1.6), X(hx + hall) + 4 + px(.18), zt(1.2), [180, 180, 176]); for (let k = 0; k < 4; k++) ft.p(X(hx + hall) + 6, zt(1.55) + k * 3, [40, 40, 44]); }
    else text(ft, String(100 + (spec.seed % 3900)), X(hx + hall / 2) - (textW(String(100 + (spec.seed % 3900))) >> 1), zt(3.05), [40, 36, 30], true);
    // el resto de la planta baja: local, cochera o ventanas con reja
    const lado = hx < W / 2 ? [hx + hall + .6, W - .3] : [.3, hx - .6], lw = lado[1] - lado[0];
    let shop = null;
    if (lw > 2.5) { const que = spec.wealth > .7 && r() < .4 ? "cochera" : r() < .6 ? "local" : "ventanas";
      if (que === "cochera") { if (!ft.blit("fd_ed_cochera", X(lado[0]), zt(2.6), X(Math.min(3.4, lw)), px(2.6))) shutterDecal(ft, X(lado[0]), zt(2.5), X(Math.min(3, lw)), px(2.3)); }
      else if (que === "local") { shop = SHOPS[spec.seed % SHOPS.length]; const lc = "fd_local_" + (LOC[shop[0]] || "almacen");
        if (!ft.blit(lc, X(lado[0]), zt(2.55), X(Math.min(lw, 4.2)), zt(0) - zt(2.55))) goodsDecal(ft, X(lado[0]), zt(2.5), X(lado[1]), zt(.4), shop[0]); }
      else for (let xm = lado[0] + .3; xm + 1.3 < lado[1]; xm += 1.9) windowDecal(ft, X(xm), zt(2.3), X(1.3), px(1.3), "persiana", pb); }
    // pisos
    if (estilo === "ladrillo") r();   // (este sorteo era el de los balcones: los edificios no tienen)
    for (let k = 1; k < n; k++) { const zb = GF2 + (k - 1) * UF2;
      if (estilo === "moderno") { ft.rect(0, zt(zb + UF2 - .25), ft.w, zt(zb + .1), [52, 66, 80]); glass(ft, 2, zt(zb + UF2 - .3), ft.w - 2, zt(zb + .15), r() < .3);
        for (let xx = X(.05); xx < ft.w; xx += X(1.35)) ft.rect(xx, zt(zb + UF2 - .25), xx + 2, zt(zb + .1), frame); }
      else { const m = Math.max(1, Math.floor(W / 2.4));
        for (let i = 0; i < m; i++) { const vx = W * (i + .5) / m - .75, g = r.pick(["fd_ed_ventana_persiana", "fd_ed_ventana_persiana", "fd_ed_ventana_cortina", "fd_ed_ventana_aire"]);
          if (!R3.DECALS[g]) windowDecal(ft, X(vx + .1), zt(zb + 2.1), X(1.3), px(1.3), r.pick(["persiana", "none", "persiana"]), wall);
          else if (g === "fd_ed_ventana_aire") ft.blit(g, X(vx - .05), zt(zb + 2.25), X(1.6), px(1.5));
          else ft.blit(g, X(vx), zt(zb + 2.2), X(1.5), px(1.3)); } }
      ft.rect(0, zt(zb) - 2, ft.w, zt(zb) + 2, estilo === "ladrillo" ? [198, 196, 190] : add(wall, 14)); ft.shade(0, zt(zb) + 2, ft.w, zt(zb) + 3, .75); }
    // medianeras y contrafrente
    const stx = new Tex(D, Htot, spec.seed + 3); if (r() < .3) stx.brick(); else { stx.stucco(mix(wall, [200, 196, 188], .5), wear * 1.3); stx.runoff(1.5, wear * 1.4); stx.humidity(1.2); }
    if (r() < .25) { const c = r.pick([[200, 40, 40], [40, 90, 170], [230, 190, 40]]), y = zt(zr - .5); stx.rect(px(1), y, stx.w - px(1), y + px(2.4), c); text(stx, r.pick(["ALQUILA", "VENDE", "FERNET", "COCA"]), px(1.4), y + px(.6), [250, 250, 245], true); }
    if (R3.DECALS.fd_ed_manchas && r() < .5) { const w = stx.w, h = Math.round(w * .6); stx.blit("fd_ed_manchas", 0, px(1.1), w, Math.min(h, stx.h - px(1.1)), mix(wall, [200, 196, 188], .5)); }
    // mural en la medianera (como en tantos edificios de Buenos Aires): grande, desde abajo del borde de la terraza. Sorteo aparte
    { const rm = rng(spec.seed ^ 0x3c6ef372), MUR = ["fd_mural_tango", "fd_mural_filete", "fd_mural_lago", "fd_mural_geometrico", "fd_mural_yaguarete", "fd_mural_tango_b",
        "fd_mural_filete_b", "fd_mural_rio", "fd_mural_geometrico_b", "fd_mural_yaguarete_b"], alto = Htot > 14 && rm() < .3;
      const n = alto ? "fd_mural_jacaranda" : MUR[Math.floor(rm() * MUR.length)], dm = R3.DECALS[n];
      if (dm && Htot > 8 && D > 5 && rm() < .4) { const hm = Math.min(Htot - 3.5, (D - 1.2) * dm.h / dm.w), wm = hm * dm.w / dm.h;
        stx.blit(n, px((D - wm) / 2), zt(Htot - 1.2), px(wm), px(hm)); } }
    const bt = new Tex(W, Htot, spec.seed + 1); bt.stucco(mix(wall, [196, 192, 186], .4), wear * 1.4); bt.runoff(1, 1.3);
    for (let k = 1; k < n; k++) { const zb = GF2 + (k - 1) * UF2; for (let xm = .6; xm + 1 < W; xm += 2.6) windowDecal(bt, X(xm), zt(zb + 2), X(1), px(1.1), r.pick(["persiana", "cerrado", "none"]), wall); }
    const ftc = (a, b) => ft.crop(zt(b), zt(a)), btc = (a, b) => bt.crop(zt(b), zt(a)), stc = (a, b) => stx.crop(zt(b), zt(a));
    sc.box(0, 0, 0, W, D, zr, { front: ftc(0, zr), back: btc(0, zr), left: stc(0, zr), right: stc(0, zr), top: roofTex(W, D, r.pick(TECHOS), spec.seed + 5) });
    // parapeto
    const cap = [230, 226, 216], inner = mix(wall, [204, 200, 192], .5), PH = 1.1;
    sc.box(0, 0, zr, W, .2, zr + PH, { front: ftc(zr, Htot), back: inner, top: cap, left: [150, 146, 140], right: [150, 146, 140] });
    sc.box(0, D - .2, zr, W, D, zr + PH, { front: inner, back: btc(zr, Htot), top: cap });
    sc.box(0, .2, zr, .2, D - .2, zr + PH, { left: stc(zr, Htot), right: inner, top: cap }); sc.box(W - .2, .2, zr, W, D - .2, zr + PH, { right: stc(zr, Htot), left: inner, top: cap });
    sc.box(-.08, -.16, zr + PH - .06, W + .08, .2, zr + PH + .1, { front: [238, 234, 224], top: [246, 242, 234], left: [204, 200, 192], right: [184, 180, 172] });
    // marquesina del hall
    sc.box(hx - .3, -1.1, 2.75, hx + hall + .3, 0, 2.95, { front: [58, 58, 62], top: [80, 80, 86], right: [44, 44, 48], left: [50, 50, 54] });
    // aires en la fachada
    for (let k = 1; k < n; k++) if (r() < .4) ac(sc, r.uniform(.3, W - 1.1), 0, GF2 + (k - 1) * UF2 + .3, r.int(0, 9999));
    // terraza: sala de máquinas con tanques, antenas, aire
    const mw = Math.min(3, W * .4), mx = r.uniform(.4, W - mw - .4), my = D * r.uniform(.35, .55), mt = new Tex(mw, 2.4, spec.seed + 60); mt.stucco(mix(wall, [210, 206, 198], .5), 1.2); mt.runoff(.8, 1.4);
    doorDecal(mt, px(.3), px(.4), px(.8), px(1.9), "chapa", wall);
    sc.box(mx, my, zr, mx + mw, my + 2.4, zr + 2.4, { front: mt, back: mt, left: mt, right: mt, top: roofTex(mw, 2.4, "losa", spec.seed + 61) });
    tank(sc, mx + mw * .3, my + 1.2, zr + 2.4, spec.seed + 62, "negro"); if (mw > 2) tank(sc, mx + mw * .75, my + 1.2, zr + 2.4, spec.seed + 63, "negro");
    if (r() < .7) antenna(sc, r.uniform(.4, W - .4), D * .8, zr); if (r() < .5) ac(sc, r.uniform(.3, W - 1.1), D * .2, zr, spec.seed + 64, false);
    terraza(sc, { x0: .3, y0: .3, x1: W - .3, y1: D - .3, z: zr }, spec.seed, spec.wealth, [[mx - .2, my - .9, mx + mw + .2, my + 2.6]]);
    if (shop) { const [name, scol] = shop, sw = Math.min(lw, 6), st = new Tex(sw, .55, spec.seed + 40); st.stucco(scol, .2);
      text(st, name, Math.max(1, (st.w - textW(name)) >> 1), 3, [252, 250, 244], true, mul(scol, .45));
      sc.box(lado[0], -.16, 2.6, lado[0] + sw, 0, 3.15, { front: st, top: add(scol, 20), right: mul(scol, .6), left: mul(scol, .7) }); }
    return { sc, storeys: n, depth: D, shop: shop && shop[0], height: zr, puertas: cierraPuertas(), frenteY: 0 };
  }

  // ---------- petit hotel / casa de estilo (zonas ricas): fachada clásica con pilastras, buñado en planta baja,
  // ventanas altas, cornisa con dentículos y puerta de madera de dos hojas.
  function petit(spec, phi) {
    const r = rng(spec.seed), W = spec.W, D = spec.D, n = Math.min(PISOS(), spec.p || 2), GF2 = 3.8, UF2 = 3.4;
    const sc = new Scene(); sc.setXform(phi);
    const wall = r.pick([[226, 214, 190], [214, 206, 192], [232, 224, 206], [204, 196, 184], [222, 206, 180]]), zr = GF2 + (n - 1) * UF2, Htot = zr + 1.2;
    const zt = (z) => px(Htot - z), X = (m) => px(m);
    const ft = new Tex(W, Htot, spec.seed); ft.stucco(wall, .5); abrePuertas(ft);
    for (let yy = zt(GF2); yy < zt(.5); yy += px(.32)) ft.shade(0, yy, ft.w, yy + 1, .78);            // buñado
    ft.rect(0, zt(.5), ft.w, ft.h, mul(wall, .72)); ft.humidity(.5);
    const dw = 1.5, dx = r.pick([.6, W - dw - .6, (W - dw) / 2]);
    if (R3.DECALS.fd_puerta_chorizo) doorDecal(ft, X(dx), zt(2.9), X(dw), px(2.88), "chorizo", wall);
    else { doorDecal(ft, X(dx), zt(2.9), X(dw / 2), px(2.88), "madera", wall); doorDecal(ft, X(dx + dw / 2), zt(2.9), X(dw / 2), px(2.88), "madera", wall); }
    ft.rect(X(dx) - 3, zt(3.25), X(dx + dw) + 3, zt(2.9) - 2, add(wall, 18));                          // frontis
    const wins = []; const cols = Math.max(2, Math.floor(W / 2.3));
    for (let k = 0; k < n; k++) { const zb = k === 0 ? 0 : GF2 + (k - 1) * UF2, hh = k === 0 ? 2.1 : 2.4, zw = zb + (k === 0 ? .9 : .5);
      for (let i = 0; i < cols; i++) { const cx = W * (i + .5) / cols; if (k === 0 && Math.abs(cx - (dx + dw / 2)) < 1.4) continue;
        windowDecal(ft, X(cx - .55), zt(zw + hh), X(1.1), px(hh), k === 0 ? "persiana" : r.pick(["arco", "persiana", "persiana"]), wall); wins.push([cx - .55, zw, 1.1, hh, k]); } }
    const stx = new Tex(D, Htot, spec.seed + 3); stx.stucco(mix(wall, [200, 196, 188], .5), 1); stx.runoff(.8, 1);
    const bt = new Tex(W, Htot, spec.seed + 1); bt.stucco(mix(wall, [196, 192, 186], .4), 1);
    const ftc = (a, b) => ft.crop(zt(b), zt(a)), btc = (a, b) => bt.crop(zt(b), zt(a)), stc = (a, b) => stx.crop(zt(b), zt(a));
    sc.box(0, 0, 0, W, D, zr, { front: ftc(0, zr), back: btc(0, zr), left: stc(0, zr), right: stc(0, zr), top: roofTex(W, D, "piedra", spec.seed + 5) });
    // pilastras y cornisa
    const lt = add(wall, 16), dk = mul(wall, .82);
    for (const xx of [0, W - .35]) sc.box(xx, -.14, .5, xx + .35, 0, zr, { front: lt, right: dk, left: mul(wall, .88), top: lt });
    for (let k = 1; k < n; k++) { const zb = GF2 + (k - 1) * UF2; sc.box(-.04, -.12, zb - .12, W + .04, 0, zb + .05, { front: lt, top: add(wall, 26), right: dk, left: dk }); }
    const dent = new Tex(W, .22, spec.seed + 9, lt); for (let xx = 0; xx < dent.w; xx += px(.25)) dent.shade(xx, dent.h >> 1, xx + px(.12), dent.h, .7);
    sc.box(-.1, -.25, zr - .25, W + .1, 0, zr, { front: dent, top: lt, right: dk, left: dk });
    sc.box(-.18, -.42, zr, W + .18, .1, zr + .18, { front: add(wall, 22), top: add(wall, 30), right: dk, left: dk });
    const par = new Tex(W, 1, spec.seed + 11, lt); for (let xx = px(.2); xx < par.w - px(.2); xx += px(.32)) par.rect(xx, px(.25), xx + px(.12), par.h - 2, mul(wall, .55));
    sc.box(0, -.05, zr + .18, W, .15, zr + 1.2, { front: par, back: par, top: lt, left: dk, right: dk });
    // ventanas: dintel con clave y alféizar
    for (const [xm, zw, ww, hh, k] of wins) {
      sc.box(xm - .12, -.08, zw + hh, xm + ww + .12, 0, zw + hh + .22, { front: add(wall, 20), top: add(wall, 30), right: dk, left: dk });
      sc.box(xm + ww / 2 - .1, -.11, zw + hh - .05, xm + ww / 2 + .1, 0, zw + hh + .28, { front: add(wall, 28), right: dk, left: dk });
      sc.box(xm - .1, -.1, zw - .08, xm + ww + .1, 0, zw, { front: [232, 228, 218], top: [244, 240, 232], right: [196, 192, 184], left: [206, 202, 194] }); }
    tank(sc, r.uniform(1, W - 1), D * .6, zr, spec.seed + 90, "gris");
    if (r() < .6) { const cx = r.uniform(.5, W - .8); sc.box(cx, D * .8, zr, cx + .45, D * .8 + .45, zr + 1.4, { front: [172, 96, 70], back: [172, 96, 70], right: [140, 76, 56], left: [150, 80, 60], top: [80, 70, 64] }); }
    return { sc, storeys: n, depth: D, shop: null, height: zr, puertas: cierraPuertas(), frenteY: 0 };
  }

  // tapial / alambrado de baldío
  function tapial(W, seed, kind, phi = 0) {
    const sc = new Scene(); sc.setXform(phi); const r = rng(seed); CTX = { pobre: kind !== "ladrillo" };
    if (kind === "alambre") {
      const t = new Tex(W, 1.6, seed, [0, 0, 0], 0); for (let x = 0; x < t.w; x++) for (let y = 0; y < t.h; y++) if ((x + y) % 5 === 0 || (x - y + 500) % 5 === 0) t.p(x, y, [166, 170, 174]);
      t.rect(0, 0, t.w, 1, [140, 144, 150]); sc.box(0, 0, 0, W, .02, 1.6, { front: t, back: t, cast: false });
      for (let xp = 0; xp < W; xp += 2.4) sc.box(xp, 0, 0, xp + .12, .12, 1.75, { front: [192, 188, 178], back: [192, 188, 178], right: [150, 146, 138], left: [160, 156, 148], top: [220, 216, 206] });
      if (r() < .8) { const s = new Tex(1.2, .45, 3, [244, 232, 120]); text(s, "VENDO", 3, 1, [200, 30, 30], false); sc.box(W / 2 - .6, -.05, .7, W / 2 + .6, -.02, 1.15, { front: s, back: s }); }
    } else {
      const t = new Tex(W, 2, seed); if (kind === "ladrillo") t.brick(); else { t.stucco(r.pick(WALLS), 1.5); t.runoff(.6, 1.4); t.peel(2); t.humidity(.6); }
      if (r() < .8) pintada(t, 4, t.w - 4, px(.6), r);
      sc.box(0, 0, 0, W, .2, 2, { front: t, back: t, top: [204, 200, 190], right: [150, 146, 140], left: [160, 156, 150] });
      for (let xp = 0; xp < W - .1; xp += 3) sc.box(xp, -.05, 0, xp + .3, .25, 2.1, { front: [196, 192, 182], back: [196, 192, 182], top: [214, 210, 200], right: [150, 146, 140], left: [160, 156, 150] });
    }
    return { sc };
  }
  // ---------- casa de esquina con ochava (Buenos Aires): el negocio en la ochava (puerta, cartel y a veces toldo), vidrieras sobre
  // las dos calles, uno o dos pisos con ventanas, terraza con parapeto. Local: la calle de adelante a lo largo de x (frente en
  // y = 0), la de al lado del lado de x = 0; la ochava corta la esquina (0, 0) a 45° (c m sobre cada calle).
  const ESQ = [["ALMACEN", [36, 120, 64]], ["BAR", [120, 32, 30]], ["KIOSCO", [200, 34, 34]], ["FARMACIA", [24, 96, 168]], ["PIZZERIA", [186, 44, 36]],
    ["PANADERIA", [214, 150, 70]], ["CAFE", [92, 58, 36]], ["VERDULERIA", [40, 128, 56]], ["FERRETERIA", [34, 78, 160]], ["LIBRERIA", [36, 86, 168]]];
  function esquina(spec, phi = 0) {
    CTX = { pobre: spec.wealth < .4 };
    const sc = new Scene(); sc.setXform(phi); const r = rng(spec.seed);
    const W = spec.W, D = spec.D, c = spec.c || 2.8, d = c * Math.SQRT2, storeys = Math.min(PISOS(), spec.p || 2), zr = GF + (storeys - 1) * UF, Htot = zr + PAR;
    const zt = (z) => px(Htot - z), X = (m) => px(m), wall = r.pick(WALLS), wear = (spec.wealth ?? .5) < .35 ? 1.4 : 1;
    const [name, scol] = ESQ[(spec.rub ?? spec.seed) % ESQ.length], bar = name === "BAR" || name === "CAFE";
    const ft = wallTex(W - c, Htot, wall, "stucco", spec.seed, wear), st = wallTex(D - c, Htot, wall, "stucco", spec.seed + 5, wear);
    const ot = wallTex(d, Htot, wall, "stucco", spec.seed + 7, wear), bt = wallTex(W, Htot, mix(wall, [200, 196, 188], .3), "stucco", spec.seed + 1, wear * 1.2);
    const stx = new Tex(D, Htot, spec.seed + 3); stx.stucco(mix(wall, [190, 186, 178], .6), wear * 1.3); stx.runoff(.8, 1.2);
    // zócalo y línea de cada piso en los tres frentes
    for (const t of [ft, st, ot]) { t.rect(0, zt(.45), t.w, t.h, [122, 118, 112]); t.rect(0, zt(.45), t.w, zt(.45) + 1, [156, 152, 146]); t.humidity(1.1);
      for (let k = 1; k < storeys; k++) { const zb = GF + (k - 1) * UF; t.rect(0, zt(zb) - 2, t.w, zt(zb) + 1, add(wall, 18)); t.rect(0, zt(zb) + 1, t.w, zt(zb) + 2, mul(wall, .7)); }
      t.rect(0, zt(zr) - 3, t.w, zt(zr), add(wall, 26)); t.rect(0, zt(zr), t.w, zt(zr) + 1, mul(wall, .66)); }
    // ---- la ochava: el negocio (frente de Gemini según el rubro, o vidriera con mesas si es bar), el cartel arriba
    const loc = LOC[name], cartelY0 = zt(3.15), cartelY1 = zt(2.62);
    if (!bar && R3.DECALS["fd_local_" + loc]) ot.blit("fd_local_" + loc, X(.12), zt(2.6), X(d - .24), zt(0) - zt(2.6));
    else { ot.rect(X(.15), zt(2.6), X(d - .15), zt(.45), [64, 40, 26]); glass(ot, X(.3), zt(2.45), X(d - .3), zt(.6), false);
      for (let xm = .55; xm < d - .5; xm += 1.1) { ot.rect(X(xm), zt(.95), X(xm + .5), zt(.85), [90, 60, 36]); ot.rect(X(xm + .22), zt(.85), X(xm + .28), zt(.6), [70, 46, 28]); }
      doorDecal(ot, X(d / 2 - .55), zt(2.3), X(1.1), px(2.28), "vidrio", wall); }
    ot.rect(X(.08), cartelY0, X(d - .08), cartelY1, scol); ot.rect(X(.08), cartelY0, X(d - .08), cartelY0 + 1, add(scol, 50)); ot.rect(X(.08), cartelY1 - 1, X(d - .08), cartelY1, mul(scol, .5));
    { const fits = textW(name) <= ot.w - X(.4); text(ot, name, (ot.w - textW(name, fits)) >> 1, cartelY0 + 2, [252, 248, 236], fits, mul(scol, .45)); }
    // ---- frente y costado, planta baja: vidriera junto a la ochava, después la puerta de la casa y una ventana
    const vidriera = (t, x0, x1) => { if (x1 - x0 < .8) return; if (bar) { t.rect(X(x0), zt(2.5), X(x1), zt(.45), [64, 40, 26]); glass(t, X(x0 + .12), zt(2.38), X(x1 - .12), zt(.55), false); }
      else goodsDecal(t, X(x0), zt(2.35), X(x1), zt(.5), name); t.rect(X(x0 - .05), zt(3.1), X(x1 + .05), zt(2.62), scol); };
    const restoPB = (t, x0, x1) => { if (x1 - x0 < 1.2) return; doorDecal(t, X(x0 + .2), zt(2.2), X(.95), px(2.18), r.pick(["madera", "madera", "chapa"]), wall);
      if (x1 - x0 > 3) windowDecal(t, X(x0 + 1.6), zt(2.15), X(1.2), px(1.15), r.pick(["persiana", "cerrado"]), wall); };
    const vf = Math.min(W - c - .3, 3.4); vidriera(ft, .25, vf); restoPB(ft, vf + .3, W - c - .3);
    const vs = Math.min(D - c - .3, 3.4); vidriera(st, D - c - vs, D - c - .25); restoPB(st, .3, D - c - vs - .3);
    // ---- pisos altos: ventanas de abrir con persiana (y balcón francés en la ochava)
    for (let k = 1; k < storeys; k++) { const zb = GF + (k - 1) * UF;
      for (const [t, wm] of [[ft, W - c], [st, D - c]]) { const n = Math.max(1, Math.floor(wm / 2.6)); for (let i = 0; i < n; i++) windowDecal(t, X(wm * (i + .5) / n - .55), zt(zb + 2.3), X(1.1), px(2), r.pick(["persiana", "persiana", "none"]), wall); }
      windowDecal(ot, X(d / 2 - .6), zt(zb + 2.35), X(1.2), px(2.1), "persiana", wall);
      for (let xx = X(d / 2 - .8); xx < X(d / 2 + .8); xx += 3) ot.rect(xx, zt(zb + 1), xx + 1, zt(zb + .1), [30, 30, 34]);
      ot.rect(X(d / 2 - .85), zt(zb + 1.02), X(d / 2 + .85), zt(zb + .96), [30, 30, 34]); }
    if (r() < .3) pintada(st, 4, Math.max(5, X(D - c - vs) - 8), zt(3.3), r);
    // contrafrente (da al patio de la manzana): puerta, ventanas y pileta de lavar
    doorDecal(bt, X(W - 2), zt(2.1), X(.85), px(2.08), "chapa", wall);
    for (let k = 0; k < storeys; k++) { const zb = k ? GF + (k - 1) * UF : 0; for (let xm = .8; xm < W - 2.6; xm += 3) windowDecal(bt, X(xm), zt(zb + 2.2), X(1), px(1), r.pick(["persiana", "cerrado", "none"]), wall); }
    const ftc = (z0, z1) => ft.crop(zt(z1), zt(z0)), stc = (z0, z1) => st.crop(zt(z1), zt(z0)), otc = (z0, z1) => ot.crop(zt(z1), zt(z0));
    const btc = (z0, z1) => bt.crop(zt(z1), zt(z0)), sxc = (z0, z1) => stx.crop(zt(z1), zt(z0));
    // ---- volumen: dos cajas (la del frente y la del costado), la cara de la ochava y el triángulo del techo entre las dos
    const roof = roofTex(W, D, r.pick(TECHOS), spec.seed + 5), inner = mix(wall, [204, 200, 192], .5), cap = [228, 224, 214];
    sc.box(c, 0, 0, W, D, zr, { front: ftc(0, zr), back: btc(0, zr), right: sxc(0, zr), top: roof });
    sc.box(0, c, 0, c, D, zr, { left: stc(0, zr), back: btc(0, zr), top: roof });
    sc.quad([0, c, zr], [c, -c, 0], [0, 0, -zr], otc(0, zr));
    sc.quad([c, c, zr], [0, -c, 0], [-c, 0, 0], roof, { tri: true });
    sc.box(c * .5, c * .5, 0, c, c, zr, {});   // sólo sombra (la cuña de la ochava)
    // ---- parapetos de la terraza (la ochava, con caras sueltas) y cornisa
    sc.box(c, 0, zr, W, .2, Htot, { front: ftc(zr, Htot), back: inner, top: cap });
    sc.box(0, c, zr, .2, D, Htot, { left: stc(zr, Htot), right: inner, top: cap });
    sc.box(0, D - .2, zr, W, D, Htot, { front: inner, back: btc(zr, Htot), top: cap });
    sc.box(W - .2, .2, zr, W, D - .2, Htot, { right: sxc(zr, Htot), left: inner, top: cap });
    const a = .2 / Math.SQRT2, ci = c + 2 * a;
    sc.quad([0, c, Htot], [c, -c, 0], [0, 0, -PAR], otc(zr, Htot));
    sc.quad([ci, 0, Htot], [-ci, ci, 0], [0, 0, -PAR], inner);
    sc.quad([a, c + a, Htot], [c, -c, 0], [-a, -a, 0], cap);
    sc.box(c, -.14, Htot - .04, W + .06, .2, Htot + .08, { front: [236, 232, 222], top: [244, 240, 232], right: [180, 176, 168] });
    sc.box(-.14, c, Htot - .04, .2, D + .06, Htot + .08, { left: [214, 210, 200], top: [244, 240, 232], back: [226, 222, 212] });
    sc.quad([-.1, c - .04, Htot + .08], [c + .04, -c - .04, 0], [0, 0, -.12], [236, 232, 222], { both: true });
    // ---- toldo a rayas sobre la puerta de la ochava (bares, cafés, pizzerías)
    if (bar || name === "PIZZERIA" || r() < .25) { const tt = new Tex(d, 1.1, spec.seed + 30, [0, 0, 0]), c2 = r.pick([[238, 236, 228], [236, 200, 60]]);
      for (let x = 0; x < tt.w; x++) tt.rect(x, 0, x + 1, tt.h, ((x / X(.3)) | 0) % 2 ? c2 : scol); tt.rect(0, tt.h - 3, tt.w, tt.h, mul(scol, .7));
      sc.quad([0, c, 3.0], [c, -c, 0], [-.72, -.72, -.55], tt, { both: true }); }
    // ---- en la terraza: tanque de agua
    { const tx = r.uniform(c + .5, W - 1.4), ty = r.uniform(D * .4, D - 1.4);
      sc.box(tx, ty, zr, tx + .9, ty + .9, zr + 1.0, { front: [40, 40, 44], back: [40, 40, 44], left: [30, 30, 34], right: [30, 30, 34], top: [62, 62, 66] });
      terraza(sc, { x0: .3, y0: .3, x1: W - .3, y1: D - .3, z: zr }, spec.seed, spec.wealth ?? .5, [[tx - .2, ty - .2, tx + 1.1, ty + 1.1], [0, 0, c + .4, c + .4]]); }
    return { sc, storeys, depth: D, shop: name, height: Htot };
  }
  // poste de madera (cruceta perpendicular a la calle) — local: calle a lo largo de x
  function poste(seed, phi, luz) {
    const sc = new Scene(); sc.setXform(phi);
    const w = new Tex(.26, 8.5, seed, [112, 82, 56]); w.stucco([112, 82, 56], 1.5); for (let y = 0; y < w.h; y += 7) w.shade(0, y, w.w, y + 1, .85);
    sc.box(-.13, -.13, 0, .13, .13, 8.5, { front: w, back: w, left: w, right: w, top: [96, 70, 48] });
    sc.box(-.06, -.9, 7.9, .06, .9, 8.05, { front: [98, 72, 50], back: [98, 72, 50], left: [90, 66, 46], right: [80, 58, 40], top: [110, 82, 58] });
    for (const yy of [-.8, .05, .75]) sc.box(-.05, yy, 8.05, .05, yy + .08, 8.25, { front: [236, 236, 228], right: [200, 200, 196], left: [210, 210, 206], top: [250, 250, 246], cast: false });
    if (luz) { sc.box(-.05, -1.0, 6.8, .05, -.04, 6.9, { front: [80, 80, 84], right: [70, 70, 74], top: [100, 100, 104] });
      sc.box(-.2, -1.3, 6.62, .2, -.85, 6.85, { front: [70, 72, 78], right: [56, 58, 62], left: [60, 62, 66], top: [96, 98, 104] }); }
    return { sc, cable: [[0, -.76, 8.18], [0, .09, 8.18], [0, .79, 8.18]] };
  }
  // ---------- las seis esquinas de la fuente de Parque Chas (Gándara, Ávalos y Av. Victorica), copiadas a mano de la foto 360°
  // desde la fuente (Hernán Apaza, nov. 2018) y de las fotos de Keops y del Café Chas en Google Maps. spec.poly: la planta (CCW, en
  // el marco de la primera calle: x a lo largo de la calle, y hacia adentro); spec.rol: qué es cada lado ("f1"/"f2" frente sobre la
  // primera o la segunda calle, "o" la ochava, "m" medianera); spec.cal: las dos calles. Las mismas sirven para cualquier esquina que no
  // sea en escuadra (world.js): spec.ml, medianeras lisas (de un color, sin textura: miden distinto en cada esquina).
  const CHAS = {
    keops: { wall: [148, 44, 40], fin: "stucco" },             // Pizzería Keops: roja, tres plantas, cartel amarillo con las pirámides
    ladrillo: { wall: [190, 112, 96], fin: "brick" },          // ladrillo rosado, balcón cerrado blanco en la ochava, terraza con baranda blanca
    moderno: { wall: [56, 58, 62], fin: "liso" },              // casa nueva negra, vidrios grandes
    gris: { wall: [168, 162, 148], fin: "stucco" },            // casa gris de los 50, garaje y ventanas con rejas
    artdeco: { wall: [236, 234, 226], fin: "liso" },           // edificio blanco art déco de esquina redonda; abajo, el Café Chas
    balaustres: { wall: [222, 206, 170], fin: "stucco" },      // casa crema con balaustrada en la terraza y balcón en la ochava
    // las dos esquinas de Varsovia y Bucarelli, tal cual (recursos/cuadras_reales.js): Varsovia 2901, una planta de revoque gastado con
    // paños de ladrillo y ventanitas tapiadas; Bucarelli 1634, art déco lila de una planta con la esquina redonda
    v2901: { wall: [206, 198, 182], fin: "stucco" },
    b1634: { wall: [214, 206, 226], fin: "liso" },
  };
  function chas(spec, phi = 0) {
    GF = CFG.v.pb; UF = CFG.v.piso; CTX = { pobre: false };
    const T = CHAS[spec.tipo] || CHAS.gris, n = spec.p || 2, zr = GF + (n - 1) * UF, Htot = zr + PAR, P = spec.poly, N = P.length, seed = 1925 + (spec.tipo || "").length * 977;
    const sc = new Scene(); sc.setXform(phi);
    const zt = (z) => px(Htot - z), X = (m) => px(m);
    const verde = [34, 72, 50], granito = [124, 88, 84], amarillo = [238, 200, 64], negro = [26, 26, 30];
    // un cartel de letras en una banda de color (z0 a z1), centrado
    const cartel = (t, x0, x1, z0, z1, fondo, txt, col) => { t.rect(X(x0), zt(z1), X(x1), zt(z0), fondo); t.rect(X(x0), zt(z1), X(x1), zt(z1) + 1, add(fondo, 40)); t.rect(X(x0), zt(z0) - 1, X(x1), zt(z0), mul(fondo, .6));
      const w = X(x1 - x0) - 6; let s = txt; while (s.length > 2 && textW(s) > w) s = s.split(" ").slice(-1)[0] === s ? s.slice(0, -1) : s.split(" ").slice(-1)[0];
      text(t, s, X(x0) + ((X(x1 - x0) - textW(s)) >> 1), zt(z1) + ((zt(z0) - zt(z1) - 14) >> 1), col, true, mul(fondo, .45)); };
    function fachada(rol, calle, L, i) {
      const t = new Tex(L, Htot, seed + i * 31), wall = T.wall, frente = rol !== "m";
      if (T.fin === "brick") { t.brick(wall); } else if (T.fin === "liso") t.stucco(wall, .15); else { t.stucco(wall, .7); t.runoff(.5, .7); }
      if (!frente && spec.ml) return mix(wall, [176, 170, 160], .4);   // medianera lisa
      if (!frente) { if (T.fin !== "brick") { t.stucco(mix(wall, [176, 170, 160], .4), .9); t.runoff(.8, 1); } return t; }   // medianera
      // líneas de cada piso y el remate de la terraza
      const banda = T.fin === "brick" ? [236, 232, 222] : T.fin === "liso" ? mul(wall, .82) : add(wall, 18);
      for (let k = 1; k < n; k++) { const zb = GF + (k - 1) * UF; t.rect(0, zt(zb) - 2, t.w, zt(zb) + 2, banda); }
      t.rect(0, zt(Htot), t.w, zt(Htot) + 3, T.fin === "brick" ? [236, 232, 222] : add(wall, 26)); t.rect(0, zt(zr) - 1, t.w, zt(zr) + 1, mul(banda, .9));
      const ventanas = (z, est) => { const k = Math.max(1, Math.floor((L - .6) / 2.6)); for (let j = 0; j < k; j++) windowDecal(t, X(L * (j + .5) / k - .6), zt(z + 2.1), X(1.2), px(1.8), est, wall); };
      const tipo = spec.tipo, och = rol === "o";
      if (tipo === "keops") {
        // planta baja: vidriera oscura con pilares azules, faja negra y el cartel amarillo (sobre la calle del cartel y en la ochava)
        t.rect(0, zt(3.05), t.w, zt(.4), negro); glass(t, X(.1), zt(2.5), t.w - X(.1), zt(.55), false);
        for (let x = 0; x <= L + .01; x += Math.max(1.5, L / Math.max(1, Math.round(L / 3)))) t.rect(X(Math.min(L - .3, x)), zt(2.6), X(Math.min(L, x + .3)), zt(0), [40, 72, 164]);
        if (och || calle === spec.cartelEn) { cartel(t, .2, L - .2, 2.55, 3.15, amarillo, och ? "KEOPS" : "PIZZERIA KEOPS", [176, 40, 30]);
          // las pirámides
          const y1 = zt(2.6), h = zt(2.6) - zt(3.1); for (let k = 0; k < 2; k++) { const x0 = X(.35 + k * .45); for (let yy = 0; yy < h; yy++) t.rect((x0 + yy / 2) | 0, y1 - yy, (x0 + h - yy / 2) | 0, y1 - yy + 1, [196, 150, 70]); } }
        for (let k = 1; k < n; k++) ventanas(GF + (k - 1) * UF + .2, k === 1 ? "persiana" : "cerrado");
        if (och) for (let xx = X(.2); xx < X(L - .2); xx += 3) t.rect(xx, zt(GF + 1.1), xx + 1, zt(GF + .1), [30, 30, 34]);   // balcón de la ochava
      } else if (tipo === "ladrillo") {
        if (och) doorDecal(t, X(L / 2 - .5), zt(2.25), X(1), px(2.23), "chapa", wall); else ventanas(.35, "reja");
        if (n > 1) { if (och) { const z0 = GF + .1, z1 = GF + 2.4;   // balcón cerrado blanco
            t.rect(X(.1), zt(z1), X(L - .1), zt(z0), [242, 242, 238]); glass(t, X(.2), zt(z1 - .1), X(L - .2), zt(z0 + 1), false);
            for (let x = .2; x < L - .1; x += .7) t.rect(X(x), zt(z1), X(x) + 2, zt(z0), [246, 246, 242]); t.rect(X(.1), zt(z0 + 1), X(L - .1), zt(z0 + 1) + 3, [246, 246, 242]); }
          else ventanas(GF + .3, "persiana"); }
        for (let xx = 0; xx < t.w; xx += 4) t.rect(xx, zt(Htot), xx + 1, zt(zr), [246, 246, 242]);   // baranda blanca de la terraza
      } else if (tipo === "moderno") {
        t.rect(0, zt(zr), t.w, t.h, wall);
        const k = Math.max(1, Math.round(L / 3.2)); for (let j = 0; j < k; j++) { const x0 = L * j / k + .25, x1 = L * (j + 1) / k - .25;
          if (j === 0 && !och && L > 6) shutterDecal(t, X(x0), zt(2.6), X(x1 - x0), px(2.55)); else { t.rect(X(x0) - 1, zt(2.7) - 1, X(x1) + 1, zt(0), [18, 18, 20]); glass(t, X(x0), zt(2.7), X(x1), zt(.05), false); }
          for (let kk = 1; kk < n; kk++) { const zb = GF + (kk - 1) * UF; t.rect(X(x0) - 1, zt(zb + 2.3) - 1, X(x1) + 1, zt(zb + .3) + 1, [18, 18, 20]); glass(t, X(x0), zt(zb + 2.3), X(x1), zt(zb + .3), false);
            for (let x = x0 + .3; x < x1; x += .3) t.rect(X(x), zt(zb + 2.3), X(x) + 2, zt(zb + .3), [92, 70, 52]); } }   // listones de madera
      } else if (tipo === "gris") {
        if (!och && L > 6) { shutterDecal(t, X(.4), zt(2.4), X(2.6), px(2.35)); doorDecal(t, X(3.4), zt(2.25), X(1), px(2.23), "madera", wall); for (let x = 5; x < L - 1.2; x += 2.6) windowDecal(t, X(x), zt(2.2), X(1.4), px(1.6), "reja", wall); }
        else ventanas(.35, "reja");
        for (let k = 1; k < n; k++) ventanas(GF + (k - 1) * UF + .2, "persiana");
      } else if (tipo === "artdeco") {
        // fajas horizontales y los balcones corridos (en la esquina redonda dan la vuelta)
        for (let k = 1; k < n; k++) { const zb = GF + (k - 1) * UF; t.rect(0, zt(zb + .15), t.w, zt(zb - .1), [244, 244, 238]); t.rect(0, zt(zb - .1), t.w, zt(zb - .1) + 3, [176, 176, 170]);
          ventanas(zb + .35, och ? "none" : "persiana"); if (och) for (let xx = 0; xx < t.w; xx += 3) t.rect(xx, zt(zb + 1.15), xx + 1, zt(zb + .15), [60, 66, 62]); }
        t.rect(0, zt(zr + .5), t.w, zt(zr + .3), [200, 200, 194]);
        if (och || calle === spec.cafe) {
          // el Café Chas: vidrieras con marco verde oscuro y reja de rombos arriba, pilares de granito, puerta de madera, letras blancas
          const k = Math.max(1, Math.round(L / 3)), pw = .38;
          for (let j = 0; j <= k; j++) { const x = Math.max(0, Math.min(L - pw, L * j / k - pw / 2)); t.rect(X(x), zt(3.0), X(x + pw), zt(0), granito);
            for (let q = 0; q < 40; q++) t.p(X(x) + t.r.int(0, X(pw) - 1), zt(3.0) + t.r.int(0, zt(0) - zt(3.0) - 1), t.r() < .5 ? [168, 132, 124] : [80, 56, 54]); }
          for (let j = 0; j < k; j++) { const x0 = L * j / k + pw / 2, x1 = L * (j + 1) / k - pw / 2; if (x1 - x0 < .6) continue;
            t.rect(X(x0), zt(3.0), X(x1), zt(.35), verde); glass(t, X(x0) + 3, zt(2.35), X(x1) - 3, zt(.45), false);
            for (let x = X(x0) + 3; x < X(x1) - 3; x++) for (let y = zt(2.95); y < zt(2.45); y++) if (((x - X(x0) + y) % 8 === 0) || ((x - X(x0) - y + 800) % 8 === 0)) t.p(x, y, verde);   // rombos
            if (och && j === (k >> 1)) doorDecal(t, X((x0 + x1) / 2 - .5), zt(2.3), X(1), px(2.28), "vidrio", wall);
            else { const yy = zt(1.9); text(t, "CAFE", X((x0 + x1) / 2) - (textW("CAFE") >> 1), yy, [244, 240, 228], true); text(t, "CHAS", X((x0 + x1) / 2) - (textW("CHAS") >> 1), yy + 18, [244, 240, 228], true); } }
        } else { doorDecal(t, X(Math.min(1.2, L / 3)), zt(2.25), X(1), px(2.23), "madera", wall); if (L > 4) windowDecal(t, X(L - 2.2), zt(2.2), X(1.4), px(1.6), "reja", wall); }
      } else if (tipo === "v2901") {
        // paños de ladrillo visto entre pilares de revoque (de .5 a 2,4 m), cada uno con su ventanita tapiada de madera ocre; la puerta
        // de madera clara sobre Varsovia, en la punta de lejos de la esquina
        const puerta = calle === "Varsovia" ? L - 1.7 : -9, paso = 2;
        for (let x = .5; x + 1.3 < L - .2; x += paso) { if (Math.abs(x + .65 - (puerta + .5)) < 1.2) continue;
          const x0 = X(x), x1 = X(x + 1.3), y0 = zt(2.4), y1 = zt(.5), cl = 3, bl = 8;
          for (let y = y0; y < y1; y++) for (let xx = x0; xx < x1; xx++) { const row = ((y - y0) / cl) | 0, junta = (y - y0) % cl === cl - 1 || ((xx - x0 + (row % 2) * (bl >> 1)) % bl) === 0;
            t.p(xx, y, junta ? [196, 186, 166] : mul([170, 92, 64], .86 + .2 * (((row * 7 + ((xx - x0 + (row % 2) * 4) / bl | 0) * 13) % 5) / 5))); }
          t.rect(X(x + .4), zt(2.1), X(x + .9), zt(1.6), mul(wall, .55)); t.rect(X(x + .43), zt(2.07), X(x + .87), zt(1.63), [196, 158, 78]);
          for (let yy = zt(2.07); yy < zt(1.63); yy += 3) t.rect(X(x + .43), yy, X(x + .87), yy + 1, [168, 132, 60]); }
        if (puerta > 0) doorDecal(t, X(puerta), zt(2.25), X(1), px(2.23), "madera", wall);
      } else if (tipo === "b1634") {
        // ventanas de marco de madera en los frentes; la puerta en el tramo del medio de la esquina redonda
        if (och) { if (i === 6 && L >= 1.1) doorDecal(t, X((L - 1) / 2), zt(2.3), X(1), px(2.28), "madera", wall); }
        else { const k = Math.max(1, Math.floor((L - .6) / 2.4)); for (let j = 0; j < k; j++) windowDecal(t, X(L * (j + .5) / k - .6), zt(2.2), X(1.2), px(1.3), "none", wall); }
      } else if (tipo === "balaustres") {
        // planta baja: local con toldo a rayas oscuras; arriba ventanas con persiana; la terraza y el balcón con balaustres
        if (och || L > 5) { t.rect(X(.2), zt(2.6), X(L - .2), zt(.3), [40, 34, 30]); glass(t, X(.35), zt(2.45), X(L - .35), zt(.45), false);
          for (let xx = X(.1); xx < X(L - .1); xx++) { const c = ((xx / 9) | 0) % 2 ? [30, 70, 52] : [22, 26, 24]; t.rect(xx, zt(3.05), xx + 1, zt(2.62), c); } }
        else ventanas(.35, "reja");
        for (let k = 1; k < n; k++) ventanas(GF + (k - 1) * UF + .2, "persiana");
        const bal = (z0, z1) => { t.rect(0, zt(z1), t.w, zt(z1) + 3, [240, 236, 222]); t.rect(0, zt(z0) - 3, t.w, zt(z0), [240, 236, 222]);
          for (let xx = 2; xx < t.w - 2; xx += 7) { t.rect(xx, zt(z1) + 3, xx + 4, zt(z0) - 3, [236, 230, 212]); t.rect(xx + 1, zt((z0 + z1) / 2) - 2, xx + 3, zt((z0 + z1) / 2) + 2, [200, 192, 172]); } };
        bal(zr + .05, Htot); if (och && n > 1) bal(GF + .05, GF + .95);
      }
      return t;
    }
    // paredes con su parapeto: la cara de afuera, la tapa de arriba (ESP de ancho: si no, la pared parecía de papel) y la cara de
    // adentro, corrida ESP hacia adentro; casters por lado; el techo, en abanico de triángulos
    const azarT = (Math.imul(Math.round((P[0][0] * 31 + P[1][0] * 17 + P[2 % N][1] * 13) * 10) | 1, 0x2c1b3c6d) >>> 8) % TECHOS.length;
    const techo = { ...TECHO, ceramico: [188, 106, 80], membrana: [204, 206, 208], losa: [176, 174, 168], piedra: [206, 188, 154] }[TECHOS[azarT]], tapa = T.fin === "brick" ? [236, 232, 222] : add(T.wall, 26), ESP = .2;
    let cx = 0, cy = 0; for (const q of P) { cx += q[0] / N; cy += q[1] / N; }
    for (let i = 0; i < N; i++) { const a = P[i], b = P[(i + 1) % N], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < .05) continue;
      const rol = spec.rol[i], calle = rol === "f1" ? spec.cal[0] : rol === "f2" ? spec.cal[1] : null;
      const ux = dx / L, uy = dy / L, en = [-uy * ESP, ux * ESP];   // hacia adentro de la planta
      sc.quad([a[0], a[1], Htot], [dx, dy, 0], [0, 0, -Htot], fachada(rol, calle, L, i));
      sc.quad([a[0], a[1], Htot], [en[0], en[1], 0], [dx, dy, 0], tapa);
      sc.quad([b[0] + en[0], b[1] + en[1], Htot], [-dx, -dy, 0], [0, 0, -PAR], mix(T.wall, [200, 196, 188], .5)); sc.casters.push({ c: sc.P([(a[0] + b[0]) / 2 - uy * .15, (a[1] + b[1]) / 2 + ux * .15, Htot / 2]), ax: [sc.V([ux, uy, 0]), sc.V([-uy, ux, 0]), [0, 0, 1]], h: [L / 2, .15, Htot / 2], fid: sc.nid() }); }
    // el techo: la planta en triángulos, por orejas (la planta de una esquina rara no es convexa: en abanico desde un vértice, algún
    // triángulo quedaba dado vuelta, mirando para abajo, el horneado lo descartaba y quedaba un agujero en el techo). Cada triángulo en
    // sentido antihorario, mirando para arriba; sin contorno (si no, se ven las líneas cruzando la terraza)
    { const tri = (A, B, C) => { sc.quad([A[0], A[1], zr], [C[0] - A[0], C[1] - A[1], 0], [B[0] - A[0], B[1] - A[1], 0], techo, { tri: true }); sc.faces[sc.faces.length - 1].sinContorno = true; };
      const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
      const adentro = (p, a, b, c) => cr(a, b, p) > 1e-9 && cr(b, c, p) > 1e-9 && cr(c, a, p) > 1e-9;
      let a2 = 0; for (let i = 0; i < N; i++) { const a = P[i], b = P[(i + 1) % N]; a2 += a[0] * b[1] - b[0] * a[1]; }
      const idx = []; for (let i = 0; i < N; i++) idx.push(i); if (a2 < 0) idx.reverse();
      for (let vueltas = 0; idx.length > 3 && vueltas < 4 * N; vueltas++) { let saque = false;
        for (let k = 0; k < idx.length; k++) { const ia = idx[(k + idx.length - 1) % idx.length], ib = idx[k], ic = idx[(k + 1) % idx.length], A = P[ia], B = P[ib], C = P[ic], c = cr(A, B, C);
          if (Math.abs(c) <= 1e-9) { idx.splice(k, 1); saque = true; break; }   // alineado: el vértice sobra
          if (c < 0 || idx.some(j => j !== ia && j !== ib && j !== ic && adentro(P[j], A, B, C))) continue;
          tri(A, B, C); idx.splice(k, 1); saque = true; break; }
        if (!saque) break; }
      if (idx.length === 3 && Math.abs(cr(P[idx[0]], P[idx[1]], P[idx[2]])) > 1e-9) tri(P[idx[0]], P[idx[1]], P[idx[2]]); }
    tank(sc, cx, cy, zr, seed);   // el tanque de agua (en una de cada seis)
    if (spec.tipo !== "moderno") ac(sc, cx + 1.5, cy - .8, zr, seed + 3, false);
    { const xs = P.map(q => q[0]), ys = P.map(q => q[1]); let a2 = 0; for (let i = 0; i < N; i++) { const a = P[i], b = P[(i + 1) % N]; a2 += a[0] * b[1] - b[0] * a[1]; }
      // adentro de la planta, a 35 cm de las paredes
      const dentro = (x, y) => { let ins = false; for (let i = 0, j = N - 1; i < N; j = i++) { const a = P[i], b = P[j], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-9, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2));
          if ((x - a[0] - dx * t) ** 2 + (y - a[1] - dy * t) ** 2 < .1225) return false; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) ins = !ins; } return ins; };
      terraza(sc, { x0: Math.min(...xs) + .3, y0: Math.min(...ys) + .3, x1: Math.max(...xs) - .3, y1: Math.max(...ys) - .3, z: zr }, 7000 + azarT * 131 + Math.round(Math.abs(a2) * 10), .6, [[cx - .8, cy - .8, cx + .8, cy + .8], [cx + 1.3, cy - 1.1, cx + 2.5, cy - .3]], dentro); }
    return { sc, storeys: n, depth: 10, shop: spec.tipo === "keops" ? "PIZZERIA" : null, height: zr };
  }

  // ---------- la medianera del fondo, entre los patios de dos lotes: una pared de 1,8 m sin pilares (tapia de revoque o de ladrillo:
  // salen del patrón compartido) o un alambrado de 1,5 m; cada cara, del lado que se ve
  // (enY: a lo largo del y local, de x = −.15 a 0: la de un costado del lote, en el marco del lote; si no, a lo largo de x)
  function medianera(W, seed, kind, phi = 0, calle = false, enY = false) {
    const sc = new Scene(); sc.setXform(phi); const r = rng(seed); CTX = { pobre: kind !== "ladrillo" };
    if (kind === "alambre") { const H = 1.5, t = new Tex(W, H, seed, [0, 0, 0], 0);
      for (let x = 0; x < t.w; x++) for (let y = 0; y < t.h; y++) if ((x + y) % 5 === 0 || (x - y + 500) % 5 === 0) t.p(x, y, [166, 170, 174]);
      t.rect(0, 0, t.w, 1, [140, 144, 150]); if (enY) sc.box(-.02, 0, 0, 0, W, H, { left: t, right: t, cast: false }); else sc.box(0, 0, 0, W, .02, H, { front: t, back: t, cast: false }); return { sc }; }
    const H = 1.8, t = new Tex(W, H, seed); if (kind === "ladrillo") t.brick(); else { t.stucco(r.pick(WALLS), 1.3); t.runoff(.5, 1.2); t.humidity(.5); }
    if (r() < (calle ? .3 : .06)) pintada(t, 4, t.w - 4, px(.5), r);   // pintadas: en la calle; en los fondos, pocas
    if (enY) sc.box(-.15, 0, 0, 0, W, H, { left: t, right: t, top: [204, 200, 190] }); else sc.box(0, 0, 0, W, .15, H, { front: t, back: t, top: [204, 200, 190] });
    return { sc };
  }
  return { build, tapial, esquina, poste, medianera, WALLS, ESQ, CO, setKit, accesorio, chas };
})();
