// ===================== exportar.js — el barrio a un paquete para WeedJS (FORMATO.md) =====================
// Exporta el barrio que se ve (misma generación) en un zip con la carpeta del barrio (parquechas/, carabobo/ o barrio/). Es el
// paquete que lee el demo de WeedJS (demos/buenosAiresScene/barrio/):
//   <carpeta>.scene.json  el archivo de escena (formato 1 del editor visual de WeedJS más sus cuatro extensiones): lo que está
//                         puesto. Prefabs: cada diseño de casa (con sus caras) y cada tipo de árbol (con sus ramas); entidades:
//                         casas (con sus grafitis), árboles, objetos que chocan (Prop) y lugares de autos (LugarAuto);
//                         decoraciones del mundo: los objetos que no chocan, los cables y lo pintado en el piso
//   meta.js               export const META = { … }: tamaños, proyección, hojas, binarios, cuántos de cada cosa (el armado de la
//                         escena: lo lee la clase de la escena antes de su config)
//   img/*.png|json        las hojas del barrio, tipo TexturePacker: las caras de las casas (caras*), los árboles, los grafitis y las
//                         ventanas prendidas (ventanas: sin luz, meta.unshaded)
//   piso.bin.gz           datos del shader del piso (celdas, tabla de calles, riqueza, ruido…), con gzip
//   transito.bin.gz       la grilla del tránsito (velocidades, esquinas, cruces), con gzip
//   ff_*.bin              flowfields estáticos de WeedJS, en su formato binario (ya con gzip adentro): peatones, veredas, calles
// Unidades: posiciones en px del mundo de WeedJS (la proyección oblicua: 18 px por metro a lo ancho, SYN en el piso, CZ para
// arriba); lo de un prefab, relativo a la posición de la entidad. Los objetos sueltos van por su nombre estándar (el de las hojas de
// img/objetos: el demo los trae en demos/img/objetos, con lo que es cada uno); el paquete no lleva img/objetos.
const Exportar = (() => {
  const SF = R3.SF, K = R3.K, SYN = R3.SYN, CZ = R3.CZ;
  const FORMATO = 1;   // META.packageFormat: el demo no lee otro número
  const ESCENA = { script: "../buenosAiresScene.js", export: "BuenosAiresScene" };
  const espera = () => new Promise(r => setTimeout(r, 0));
  const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000, r4 = (v) => Math.round(v * 1e4) / 1e4;
  // los cables: [grosor (px), tinte, alfa] de cada estilo (barrio.js: 0 de luz, 1 de teléfono o tele, 2 bajada a una casa, 3 rienda)
  const CABLE = [[1, 0x17171b, .9], [1.5, 0x232327, .9], [.9, 0x1c1c20, .85], [.8, 0x6a6a70, .8]];
  // las ramas de adelante (y su follaje) se ordenan 2,8 m de piso más cerca de la cámara que el tronco: la copa se abre hacia adelante
  // y tapa la mesa o el banco que está debajo
  const COPA_ADELANTE = 2.8 * SYN * SF;
  // px de mundo por metro para lo redondo que choca (el radio de un árbol, de un objeto, de un poste): el promedio de lo ancho (SF) y lo
  // hondo (SYN · SF) del piso (13,5 con la proyección de 30°)
  const PXM = SF * (1 + SYN) / 2;
  // tres largos de sombra por metro de alto (px), de un sol alto a uno bajo, para simplificar la sombra de una casa: shadowLengthRatio de
  // 0,2 a 2 · CZ · SF (3, 10 y 31 con la proyección de 30°)
  const LSOL = [.2, .64, 2].map(k => Math.round(k * CZ * SF));
  // un registro de decoraciones (una clase, arreglos planos): su paleta de cuadros (textures) y un valor por decoración en cada clave
  class Registro {
    constructor(clase, extra) { this.r = { class: clase, ...extra }; this.pal = new Map(); this.n = 0; }
    agregar(cuadro, campos) {
      if (cuadro != null) { let i = this.pal.get(cuadro); if (i === undefined) { i = this.pal.size; this.pal.set(cuadro, i); } (this.r.frame || (this.r.frame = [])).push(i); }
      for (const k in campos) (this.r[k] || (this.r[k] = [])).push(campos[k]);
      this.n++; }
    // el registro listo para el archivo: la paleta antes que los arreglos; las claves que valen siempre lo mismo que su valor por
    // defecto (def) no van
    salida(def = {}) { if (!this.n) return null; const out = { class: this.r.class };
      for (const k in this.r) if (k !== "class" && k !== "frame" && !Array.isArray(this.r[k])) out[k] = this.r[k];
      if (this.pal.size) { out.textures = [...this.pal.keys()]; if (this.pal.size > 1) out.frame = this.r.frame; }   // (una sola textura: frame, todo 0, no va)
      for (const k in this.r) { const v = this.r[k]; if (k === "frame" || !Array.isArray(v)) continue; if (k in def && v.every(x => x === def[k])) continue; out[k] = v; }
      return out; }
  }
  async function exportar(B, atlas, F, progreso = () => {}, opts = {}) {
    const t0 = performance.now(), W = B.W, MW = W.MW, MH = W.MH, C = CFG.v;
    const carpeta = W.carpeta || (W.real ? "carabobo" : "barrio");
    const PW = (x, y, z = 0) => [(x + K * y) * SF, (MH - y) * SYN * SF - z * CZ * SF];
    // un vector del piso (m) a px de mundo: lo mismo que PW sin el origen (lo que se corre la pantalla con ese corrimiento)
    const JP = (dx, dy) => [(dx + K * dy) * SF, -dy * SYN * SF];
    // la sombra de una casa con el sol que haya en el juego: los vértices de sus cajas como x, y, z (el punto del piso que tienen
    // debajo, en px de mundo respecto del pie, y la altura en px de pantalla: m · CZ · SF, lo que pide VolumeShadowCaster.setHull con
    // floorScaleY 1). WeedJS corre cada uno según su altura y el sol y toma la envolvente. Acá se cuenta en m: alcanza la envolvente de
    // cada altura (correr todos los puntos de una altura lo mismo no cambia cuáles quedan en el borde)
    const sombraPts = (cts, foot) => { const lv = new Map();
      for (const cs of cts) for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
        const p = [0, 1, 2].map(k => cs.c[k] + sx * cs.h[0] * cs.ax[0][k] + sy * cs.h[1] * cs.ax[1][k] + sz * cs.h[2] * cs.ax[2][k]);
        const z = Math.round(Math.max(0, p[2]) * 20) / 20, q = JP(p[0] - foot[0], p[1] - foot[1]); if (!lv.has(z)) lv.set(z, []); lv.get(z).push(q); }
      // de esos, sólo los que alguna vez quedan en el borde: los que están en la envolvente con el sol en 48 rumbos y 3 largos
      // (LSOL), y sin el corrimiento (sol a pique)
      const P = []; for (const [z, ps] of lv) for (const [x, y] of R3.hull(ps)) P.push([r1(x), r1(y), z]);
      const usa = new Set();
      for (let a = 0; a < 48; a++) for (const L of [0, ...LSOL]) { if (!L && a) continue;
        const dx = Math.cos(a / 48 * 2 * Math.PI) * L, dy = Math.sin(a / 48 * 2 * Math.PI) * L;
        for (const q of R3.hull(P.map((p, i) => [p[0] + p[2] * dx, p[1] + p[2] * dy, i]))) usa.add(q[2]); }
      const Q = simplificar([...usa].sort((a, b) => a - b).map(i => P[i]));
      const out = []; for (const p of Q) out.push(p[0], p[1], r1(p[2] * CZ * SF)); return out; };
    // y de esos, se van sacando de a uno los que menos cambian la sombra, mientras ninguna de las 73 que se miran (sol a pique
    // y 24 rumbos con 3 largos) pierda más del 1 % de su área: los tanques, las cumbreras bajas, los parapetos y los aleros
    // casi no la mueven y el volumen (VolumeShadowCaster.setHull) sale con un tercio menos de vértices y triángulos.
    // Sacar puntos sólo achica la sombra: nunca sale más grande que la casa
    const SOL = [[0, 0]]; for (let a = 0; a < 24; a++) for (const L of LSOL) SOL.push([Math.cos(a / 24 * 2 * Math.PI) * L, Math.sin(a / 24 * 2 * Math.PI) * L]);
    const areaPol = (H) => { let s = 0; for (let i = 0; i < H.length; i++) { const p = H[i], q = H[(i + 1) % H.length]; s += p[0] * q[1] - q[0] * p[1]; } return Math.abs(s) / 2; };
    const areasSol = (P) => SOL.map(([dx, dy]) => areaPol(R3.hull(P.map(p => [p[0] + p[2] * dx, p[1] + p[2] * dy]))));
    const simplificar = (P, tol = .01) => { const A0 = areasSol(P);
      while (P.length > 4) { let mejor = -1, me = Infinity;
        for (let i = 0; i < P.length; i++) { const A = areasSol(P.slice(0, i).concat(P.slice(i + 1))); let e = 0;
          for (let k = 0; k < A.length; k++) if (A0[k] > 0) e = Math.max(e, (A0[k] - A[k]) / A0[k]);
          if (e < me) { me = e; mejor = i; } }
        if (me > tol) break; P = P.slice(0, mejor).concat(P.slice(mejor + 1)); }
      return P; };
    // el colisionador de una casa (o tapial), relativo a su pie: la envolvente de las cajas que apoyan en el piso, lo que de verdad
    // ocupa. Box2D acepta hasta 8 vértices: si sobran se saca el que menos área le quita. null si no da (entonces, el del lote)
    const pieCol = (cts, foot) => { const P = [];
      for (const cs of cts) { if (cs.noGround || cs.c[2] - cs.h[2] > .3) continue;
        for (const sx of [-1, 1]) for (const sy of [-1, 1])
          P.push(JP(cs.c[0] + sx * cs.h[0] * cs.ax[0][0] + sy * cs.h[1] * cs.ax[1][0] - foot[0], cs.c[1] + sx * cs.h[0] * cs.ax[0][1] + sy * cs.h[1] * cs.ax[1][1] - foot[1])); }
      if (P.length < 3) return null;
      const H = R3.hull(P);
      while (H.length > 8) { let mi = 0, ma = Infinity;
        for (let i = 0; i < H.length; i++) { const a = H[(i + H.length - 1) % H.length], b = H[i], c = H[(i + 1) % H.length];
          const ar = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])); if (ar < ma) { ma = ar; mi = i; } }
        H.splice(mi, 1); }
      return H.length >= 3 && areaPol(H) > 4 ? H.map(([x, y]) => [r1(x), r1(y)]) : null; };
    let nSombraPts = 0;
    const WW = Math.ceil((MW + K * MH) * SF), WH = Math.ceil(MH * SYN * SF);
    const archivos = [];   // [ruta, Uint8Array]
    const txt = (s) => new TextEncoder().encode(s), json = (o) => txt(JSON.stringify(o));
    const png = async (cv) => new Uint8Array(await (await new Promise(ok => cv.toBlob(ok, "image/png"))).arrayBuffer());
    const gzip = async (d) => { const cs = new CompressionStream("gzip"), w = cs.writable.getWriter(); w.write(d); w.close(); return new Uint8Array(await new Response(cs.readable).arrayBuffer()); };
    const hojas = [];      // las hojas del paquete, en el orden en que se escriben (META.hojas)
    const prefabs = {}, entidades = [], mundo = [];

    // ---------- 1. caras de las casas, tapiales y postes
    // las casas se dibujan con más detalle (DET px por px de mundo) y el juego las muestra a 1/DET, como a los personajes LPC
    const DET = opts.detalle || 5 / 3; R3.setDetalle(DET);
    const entries = [...B.cat.values()];
    // grafitis, firmas y carteles de arte/objetos en las paredes, casa por casa (paredes.js, con las ranuras de caras.js)
    const PAR = typeof Paredes !== "undefined" && typeof OBJETOS !== "undefined" ? Paredes.nuevo(F, C, Caras.L) : null;
    // las caras de cada diseño una sola vez (caras.js), y para cada clave del catálogo (diseño + rumbo) la lista de piezas con su
    // lugar, escala, skew, tinte y orden
    let H; try { H = Caras.hornear(entries, DET, (q) => progreso("caras " + Math.round(q * 100) + " %", q * .5)); } finally { R3.setDetalle(1); }
    progreso("hojas de caras", .52); await espera();
    // las piezas de caras.js en hojas de 2048 px de ancho y hasta 2040 de alto, en estantes de la más alta a la más baja; nombreDe[pieza]:
    // su cuadro en el atlas de WeedJS, "<hoja>_<pieza>". nombre(si): cómo se llama la hoja si; extra: lo de más en su meta (unshaded)
    const lienzo = new Map(), nombreDe = {};
    const empacar = async (lista, nombre, extra) => { const hs = []; let cur = null;
      for (const pz of lista.slice().sort((a, b) => b.h - a.h)) {
        if (!cur || cur.y + pz.h > 2040) { cur = { items: [], x: 0, y: 0, rowH: 0 }; hs.push(cur); }
        if (cur.x + pz.w + 2 > 2048) { cur.x = 0; cur.y += cur.rowH + 2; cur.rowH = 0; }
        if (cur.y + pz.h > 2040) { cur = { items: [], x: 0, y: 0, rowH: 0 }; hs.push(cur); }
        pz.sx = cur.x; pz.sy = cur.y; cur.items.push(pz); cur.x += pz.w + 2; cur.rowH = Math.max(cur.rowH, pz.h);
      }
      for (let si = 0; si < hs.length; si++) {
        const sh = hs[si], n = nombre(si), cv = document.createElement("canvas"); cv.width = 2048; cv.height = Math.max(4, sh.y + sh.rowH); const g = cv.getContext("2d"), frames = {};
        for (const pz of sh.items) { let src = lienzo.get(pz.T);
          if (!src) { src = document.createElement("canvas"); src.width = pz.T.w; src.height = pz.T.h; src.getContext("2d").putImageData(new ImageData(pz.T.d, pz.T.w, pz.T.h), 0, 0); lienzo.set(pz.T, src); }
          g.drawImage(src, pz.x0, pz.y0, pz.w, pz.h, pz.sx, pz.sy, pz.w, pz.h); frames[pz.nombre] = fr(pz.sx, pz.sy, pz.w, pz.h); nombreDe[pz.nombre] = n + "_" + pz.nombre; }
        archivos.push(["img/" + n + ".png", await png(cv)], ["img/" + n + ".json", json(hoja(frames, n + ".png", cv, extra))]); hojas.push(n);
      }
      return hs.length; };
    const hojasCaras = await empacar(H.piezas, (si) => "caras" + si);
    // las ventanas prendidas, en su hoja: «ventanas», sin luz (meta.unshaded: WeedJS no la ilumina ni la oscurece de noche; el demo prende
    // cada una a su hora con su alfa)
    const hojasVentanas = await empacar(H.piezasV, (si) => si ? "ventanas" + si : "ventanas", { unshaded: true });
    // las caras lisas van con "_white", la textura blanca de WeedJS, por su nombre
    const cuadroDe = (n) => { const c = n === "_white" ? "_white" : nombreDe[n]; if (!c) throw new Error("pieza de cara sin cuadro: " + n); return c; };
    console.log("caras:", H.nDisenos, "diseños,", H.nTexturas, "texturas,", H.piezas.length, "piezas en", hojasCaras, "hojas (y", H.piezasV.length, "ventanas en", hojasVentanas + "),", Object.keys(H.variantes).length, "variantes", JSON.stringify(H.st));
    // ---------- 2. casas: cada variante (diseño + rumbo) es un prefab con sus caras, relativas al pie; cada casa, una entidad en su pie
    // (el punto más al frente de las cajas apoyadas: de ahí cuelgan el colisionador y la sombra) con sus grafitis
    // una pieza de caras.js (o de paredes.js): [cuadro, x, y (px de mundo desde el origen de la casa), escala x, escala y, skew x, skew y,
    // tinte, y de orden (la de su plano: px de mundo desde el origen de la casa), innerZ(, normal x, y, z (m del mundo, ya girada), altura
    // del centro (m)(, alfa))]. El lugar, relativo al pie; sortOffsetY, relativo a la pieza: la y de orden del
    // plano llevada al pie y redondeada antes de restar, así todas las piezas de un mismo plano quedan con la misma (y + sortOffsetY) y
    // las ordena innerZ
    const lugar = (t, Jf) => { const x = r2(t[1] - Jf[0]), y = r2(t[2] - Jf[1]); return { x, y, so: r2(r2(t[8] - Jf[1]) - y) }; };
    const cara = (t, Jf) => { const L = lugar(t, Jf);
      return { x: L.x, y: L.y, scaleX: t[3], scaleY: t[4], skewX: t[5], skewY: t[6], tint: t[7], sortOffsetY: L.so, innerZ: t[9],
        faceNormalX: r4(t[10]), faceNormalY: r4(K * t[10] - t[11]), faceNormalZ: r4(t[12]), faceHeight: r3(t[13] * SF) }; };
    const piezaCara = (R, t, Jf) => R.agregar(cuadroDe(t[0]), cara(t, Jf));
    // un accesorio: un sprite parado en un plano vertical, de frente a la cámara (caras.js), sin tinte ni skew
    const piezaAcc = (R, t, Jf) => { const { skewX, skewY, tint, ...c } = cara(t, Jf); R.agregar(cuadroDe(t[0]), c); };
    // una ventana prendida: como una cara (en el plano de su pared, encima de la ventana), sin tinte (va siempre blanco: la clase de la escena
    // decide su alfa, apagada de día)
    const piezaVentana = (R, t, Jf) => { const c = cara(t, Jf); delete c.tint; R.agregar(cuadroDe(t[0]), c); };
    const DEF_CARA = { skewX: 0, skewY: 0, tint: 0xffffff, sortOffsetY: 0, innerZ: 0 };
    const porVariante = new Map(); let nTiles = 0, nGrafitis = 0, nVentanas = 0;
    B.objs.forEach((o, n) => {
      const id = o.e.id, sp = o.e.spec, V = H.pies[id], foot = V.foot, Jf = JP(foot[0], foot[1]), [fx, fy] = PW(o.x0 + foot[0], o.y0 + foot[1]);
      const cts = sp.t !== "poste" ? V.casters.filter(c => !c.noGround) : [];
      let pv = porVariante.get(id);
      if (!pv) {
        const nombre = sp.t + "_" + id, config = { k: o.kind };
        if (sp.t === "poste" && sp.l) config.l = 1;
        const col = o.collider ? cts.length && pieCol(cts, foot) : null;
        if (col) config.col = col; else if (!o.collider) config.r = r1(.15 * PXM);
        if (cts.length) { config.sp = sombraPts(cts, foot); }
        const caras = new Registro("Cara"), acc = new Registro("Accesorio"), vent = new Registro("Ventana");
        for (const t of H.variantes[id]) if (t[14] === 2) piezaAcc(acc, t, Jf); else if (t[14] === 1) piezaVentana(vent, t, Jf); else piezaCara(caras, t, Jf);
        const decorations = [caras.salida(DEF_CARA), acc.salida({ sortOffsetY: 0, innerZ: 0 }), vent.salida(DEF_CARA)].filter(Boolean);
        prefabs[nombre] = { class: "Casa", config, decorations };
        pv = { nombre, config, nPiezas: caras.n + acc.n, nVent: vent.n, nSp: config.sp ? config.sp.length / 3 : 0 }; porVariante.set(id, pv);
      }
      nTiles += pv.nPiezas; nVentanas += pv.nVent; nSombraPts += pv.nSp;
      const ent = { name: "Casa" + (n + 1), x: r2(fx), y: r2(fy), prefab: pv.nombre }, cfg = {};
      // lo que esta casa tiene distinto de su prefab: su clase de objeto, o el colisionador del lote (si sus cajas no dan uno)
      if (o.kind !== pv.config.k) cfg.k = o.kind;
      if (o.collider && !pv.config.col) cfg.col = o.collider.map(([x, y]) => { const q = PW(x, y); return [r1(q[0] - fx), r1(q[1] - fy)]; });
      if (Object.keys(cfg).length) ent.config = cfg;
      // grafitis, firmas, carteles y enredaderas de esta casa (no del diseño: así no se repiten en cada casa igual), encima de su pared
      if (PAR) { const g = PAR.poner(H.ranuras[id], o.x0, o.y0, sp.t, W.wealthAt(o.x0, o.y0));
        if (g) { const R = new Registro("Grafiti");
          for (const t of g) R.agregar(t[0], { ...cara(t, Jf), alpha: t[14] });
          ent.decorations = [R.salida({ skewX: 0, skewY: 0, alpha: 1 })]; nGrafitis += R.n; } }
      entidades.push(ent);
    });
    const nCasas = B.objs.length, nPrefabsCasas = porVariante.size;
    // los grafitis de las paredes (paredes.js): ya en su tono y saturados, en su hoja (img/grafitis)
    if (PAR) { console.log("grafitis:", PAR.n, "piezas en las paredes");
      const cs = PAR.cuadros().sort((a, b) => b[1].height - a[1].height || (a[0] < b[0] ? -1 : 1)); let x = 0, y = 0, rowH = 0; const pos = {};
      for (const [n, c] of cs) { if (x + c.width > 2048) { x = 0; y += rowH + 2; rowH = 0; } pos[n] = [x, y]; x += c.width + 2; rowH = Math.max(rowH, c.height); }
      const cv = document.createElement("canvas"); cv.width = 2048; cv.height = Math.max(4, y + rowH); const g = cv.getContext("2d"), frames = {};
      for (const [n, c] of cs) { const [px, py] = pos[n]; g.drawImage(c, px, py); frames[n] = fr(px, py, c.width, c.height); }
      archivos.push(["img/grafitis.png", await png(cv)], ["img/grafitis.json", json(hoja(frames, "grafitis.png", cv))]); hojas.push("grafitis"); }
    // ---------- 3. árboles: piezas (tronco + ramas) en una hoja, a la resolución de dibujo (el juego las muestra al 0,6)
    progreso("árboles", .62); await espera();
    // cada cuadro una vez, por su nombre: el tronco de cada tipo (con cal, "_c", otro tronco), las ramas y la cima de la librería de
    // cada especie (arboles.js: las comparten todos los árboles de la especie, girados, en espejo y estirados)
    const tiposUsados = [...new Set(B.arboles.map(a => a.t))], base = (t) => t.replace(/_c$/, "");
    const aHornear = [...new Set(tiposUsados.flatMap(t => [t, base(t)]))];
    // la silueta del árbol entero, chica (al 0,25 del dibujo: la sombra se dibuja a 1/4 de resolución; los árboles altos ya
    // llenan el atlas): el juego la usa para que el árbol proyecte sombra con el sol y los faroles (las decoraciones no proyectan)
    const SIL = .25, silueta = (t) => { const R = Arboles.render(t), w = Math.max(1, Math.round(R.w * SIL)), h = Math.max(1, Math.round(R.h * SIL)), c = document.createElement("canvas");
      c.width = w; c.height = h; const g = c.getContext("2d"); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(R.canvas, 0, 0, w, h);
      return { canvas: c, w, h, i: "sil", ax: R.ox * SIL / w, ay: R.oy * SIL / h }; };
    const sils = {};
    { const items = [], vistos = new Set(); for (const t of aHornear) for (const p of Arboles.render(t).piezas) if (!vistos.has(p.nombre)) { vistos.add(p.nombre); items.push({ nm: p.nombre, p }); }
      for (const t of aHornear) if (t === base(t)) items.push({ nm: t + "_sil", p: sils[t] = silueta(t) });
      items.sort((a, b) => b.p.h - a.p.h); let x = 0, y = 0, rowH = 0; const pos = [];
      for (const it of items) { if (x + it.p.w > 2048) { x = 0; y += rowH + 2; rowH = 0; } pos.push([x, y]); x += it.p.w + 2; rowH = Math.max(rowH, it.p.h); }
      const cv = document.createElement("canvas"); cv.width = 2048; cv.height = Math.max(4, y + rowH); const g = cv.getContext("2d"), frames = {};
      items.forEach((it, i) => { const [px, py] = pos[i]; g.drawImage(it.p.canvas, px, py); frames[it.nm] = fr(px, py, it.p.w, it.p.h); });
      archivos.push(["img/arboles.png", await png(cv)], ["img/arboles.json", json(hoja(frames, "arboles.png", cv))]); hojas.push("arboles"); }
    // un prefab por tipo de árbol, y otro en espejo (todo ya dado vuelta en sus números, sin config.fl: el juego y la vista lo darían
    // vuelta otra vez y quedaría derecho) si algún árbol de ese tipo va en espejo: el tronco
    // (config.trunk, con su ancla y su escala) es el dibujo de la entidad, la silueta (config.sil) su sombra, y cada
    // rama una decoración colgada (attached), anclada en su base, girada, en espejo y estirada, que se mece. El orden dentro del árbol
    // (innerZ): las ramas de atrás antes que el tronco (negativas), las de adelante después
    const arbolPrefab = (t, esp) => { const nombre = "arbol_" + t + (esp ? "_espejo" : ""); if (prefabs[nombre]) return nombre;
      const R = Arboles.render(t), E = R.escala, fl = esp ? -1 : 1, S = sils[base(t)], config = {};
      const ramas = new Registro("Rama", { attached: true }), az = R3.rng([...t].reduce((a, ch) => Math.imul(a ^ ch.charCodeAt(0), 16777619), 0x811c9dc5) >>> 0);
      for (const p of R.piezas) { const cuadro = "arboles_" + p.nombre;
        // el tronco común, estirado a este árbol (la entidad lo dibuja)
        if (p.z === 0) { Object.assign(config, { trunk: cuadro, trunkAnchor: [r2(fl > 0 ? p.ax : 1 - p.ax), r2(p.ay)], trunkScale: [r3(E * fl * p.sx), r3(E * p.sy)] }); continue; }
        ramas.agregar(cuadro, { x: r1(p.dx * E * fl), y: r1(p.dy * E), scaleX: r3(E * fl * p.sx), scaleY: r3(E * p.sy), rotation: r3(p.rot * fl), anchorX: r2(p.ax), anchorY: r2(p.ay),
          innerZ: p.z, sortOffsetY: p.z > 0 ? r1(COPA_ADELANTE) : 0, sway: p.sway ? 1 : 0, swayAmplitude: r3(.01 + az() * .01), swayFrequency: r3(.4 + az() * .3) }); }
      if (S) Object.assign(config, { sil: "arboles_" + base(t) + "_sil", silAnchor: [r4(S.ax), r4(S.ay)], silScale: [r3(E / SIL * fl), r3(E / SIL)] });
      config.height = r1(R.h * E); config.r = r1(.28 * PXM);
      prefabs[nombre] = { class: "Arbol", config, decorations: [ramas.salida({ sortOffsetY: 0 })].filter(Boolean) };
      return nombre; };
    let nPiezasArboles = 0;
    B.arboles.forEach((a, n) => { const [x, y] = PW(a.x, a.y), nombre = arbolPrefab(a.t, a.flip), P = prefabs[nombre], ent = { name: "Arbol" + (n + 1), x: r1(x), y: r1(y), prefab: nombre };
      if (r1(a.cr * PXM) !== P.config.r) ent.config = { r: r1(a.cr * PXM) };
      nPiezasArboles += P.decorations.length ? P.decorations[0].x.length : 0; entidades.push(ent); });
    const nArboles = B.arboles.length, nPrefabsArboles = Object.values(prefabs).filter(p => p.class === "Arbol").length;
    // ---------- 3b. tránsito (Ley 24.449 y Código de Tránsito de CABA), para que los autos del juego respeten la ley:
    // - cruces: los de calles por donde andan autos (no pasajes ni pasillos), con o sin semáforo, el rumbo de pantalla de la
    //   primera calle (para saber por cuál viene cada auto) y el desfasaje del ciclo del semáforo;
    // - transito.bin: grilla de 1 m (Uint16): velocidad máxima (bits 0-3: 1 = 20 km/h tierra y pasajes, 2 = 30 llegando a un cruce
    //   sin semáforo, 3 = 40 calles, 4 = 60 avenidas), zona (bits 4-5: 1 = antes de la senda, donde se para; 2 = el cruce y la
    //   senda, donde no) y el cruce (bits 6-15: id + 1).
    const ROT = W.rotondas || [], enRot = (x, y, m = 0) => ROT.some(q => Math.hypot(x - q[0], y - q[1]) < q[3] + m);   // rotondas: [x, y, isla, calzada]
    const cruces = [], scrDir = (d) => { const x = d[0] + K * d[1], y = -SYN * d[1], l = Math.hypot(x, y) || 1; return [r2(x / l), r2(y / l)]; };
    const anda = (q) => q.type === "ave" || q.type === "calle";
    for (const it of W.inters) { it._cid = -1; if (!anda(it.s) || !anda(it.o) || cruces.length >= 1022 || !W.dentro(it.p[0], it.p[1])) continue;
      if (Math.abs(it.s.dir[0] * it.o.dir[0] + it.s.dir[1] * it.o.dir[1]) > .85) continue;     // casi paralelas: no es un cruce
      const [x, y] = PW(it.p[0], it.p[1]), h = Math.abs(Math.imul(Math.round(it.p[0] * 10), 73856093) ^ Math.imul(Math.round(it.p[1] * 10), 19349663));
      it._cid = cruces.length; cruces.push([r1(x), r1(y), it.sem ? 1 : 0, ...scrDir(it.s.dir), h % 40]); }
    const TW = Math.ceil(MW), TH = Math.ceil(MH), transito = new Uint16Array(TW * TH), clT = { k: 0, s: null, d: 0, t: 0, ds: 0 };
    for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) { W.classifyInto(i + .5, j + .5, clT); if (clT.k !== 1) continue; const q = clT.s;
      transito[j * TW + i] = q.type === "pasillo" ? 0 : q.mat === "tierra" || q.type === "pasaje" ? 1 : q.type === "ave" ? 4 : 3; }
    for (const it of W.inters) { if (it._cid < 0) continue; const { s, o, p } = it, R = Math.max(s.hw, o.hw) + Math.max(s.sw, o.sw, 0) + 10;
      for (let j = Math.max(0, Math.floor(p[1] - R)); j < Math.min(TH, Math.ceil(p[1] + R)); j++) for (let i = Math.max(0, Math.floor(p[0] - R)); i < Math.min(TW, Math.ceil(p[0] + R)); i++) {
        const x = i + .5 - p[0], y = j + .5 - p[1], ds = Math.abs(x * s.n[0] + y * s.n[1]), dO = Math.abs(x * o.n[0] + y * o.n[1]), k = j * TW + i, v = transito[k];
        let zona = 0, lim = v & 15;
        if (ds < s.hw && dO < o.hw + Math.max(0, o.sw) + .6 || dO < o.hw && ds < s.hw + Math.max(0, s.sw) + .6) zona = 2;           // el cruce y las sendas
        else if (ds < s.hw && dO < o.hw + Math.max(0, o.sw) + 7.6 || dO < o.hw && ds < s.hw + Math.max(0, s.sw) + 7.6) zona = 1;   // los 7 m antes de la senda
        if (!zona || !lim) continue;
        const ya = (v >> 4) & 3; if (ya === 2 && zona === 1) continue;         // el cruce de al lado manda
        if (zona === 1 && !it.sem && lim > 2) lim = 2;                         // llegando a una esquina sin semáforo: 30 km/h
        transito[k] = lim | zona << 4 | (it._cid + 1) << 6; } }
    // rotonda: 20 km/h y sin esquina (adentro no se para nadie: el que entra frena por el que va adelante)
    for (const q of ROT) { const R = q[3] + 6;
      for (let j = Math.max(0, Math.floor(q[1] - R)); j < Math.min(TH, Math.ceil(q[1] + R)); j++) for (let i = Math.max(0, Math.floor(q[0] - R)); i < Math.min(TW, Math.ceil(q[0] + R)); i++) {
        const k = j * TW + i; if (transito[k] && Math.hypot(i + .5 - q[0], j + .5 - q[1]) < R) transito[k] = 1; } }
    archivos.push(["transito.bin.gz", await gzip(new Uint8Array(transito.buffer))]);
    // ---------- 4. objetos sueltos, por su nombre estándar (el de las hojas de img/objetos). Los que chocan son entidades Prop; los demás,
    // decoraciones del mundo. Lo que es cada uno (ancla, escala, si choca y su radio, si se mece, sus lámparas, el pico de una fuente) lo
    // dice el demo (demos/img/objetos), no el paquete
    // los que miran a algún lado (un farol a la calle): en espejo si miran a la izquierda, vistos desde la cámara del juego
    // (los semáforos llevan su cruce y cuál de las dos calles muestran)
    // nada delante de una puerta o un portón (una planta tapaba la puerta): las puertas de cada casa (caras.js) en el mundo; afuera,
    // hasta 1,3 m, no va ningún objeto salvo lo que está pegado al piso
    const puertas = [];
    for (const o of B.objs) { const V = H.pies[o.e.id]; if (!V || !V.puertas) continue;
      for (const d of V.puertas) puertas.push({ a: [o.x0 + d.a[0], o.y0 + d.a[1]], b: [o.x0 + d.b[0], o.y0 + d.b[1]], n: d.afuera }); }
    const tapaPuerta = (e) => { if (/^(gd_|sh_)/.test(e.f)) return false;
      for (const d of puertas) { const ux = d.b[0] - d.a[0], uy = d.b[1] - d.a[1], L = Math.hypot(ux, uy) || 1, px = e.x - d.a[0], py = e.y - d.a[1];
        const u = (px * ux + py * uy) / L, v = px * d.n[0] + py * d.n[1]; if (u > -.25 && u < L + .25 && v > -.2 && v < 1.3) return true; }
      return false; };
    const propsB = B.props.filter(e => !tapaPuerta(e));
    if (puertas.length) console.log("puertas:", puertas.length, "objetos sacados de delante:", B.props.length - propsB.length);
    const props = propsB.map(e => { let fl = e.flip, f = e.f;
      if (e.face) { const s0 = PW(e.x, e.y), s1 = PW(e.x + e.face[0], e.y + e.face[1]); [f, fl] = Barrio.vista(F, e.f, s1[0] - s0[0], s1[1] - s0[1]); }
      const [x, y] = PW(e.x, e.y);
      // la planta de una maceta armada va subida sobre la tierra: o, en px de mundo (e.o viene en texeles del dibujo)
      const hd = F[f] && F[f].hd; if (!hd || !hd.hoja) throw new Error("objeto sin hoja (img/objetos): " + f);
      return { f, x, y, fl: !!fl, solido: r1(e.cr * PXM) > 0, e: hd.e || 1, ...(e.cruce && e.cruce._cid >= 0 ? { cr: e.cruce._cid, ej: e.eje } : {}), ...(e.o ? { o: r1(e.o * F[e.f].hd.e) } : {}) }; });
    // clases que dicen qué son: un semáforo (u_semaforo) es Semaforo, con su cruce y cuál de sus dos calles muestra; una fuente (un objeto con
    // pico: chorro en el catálogo, como z_fuente01) es Fuente; lo demás que choca, Prop. Semáforos y fuentes van siempre como entidades
    const deco = new Registro("Prop"); let nPropsSolidos = 0, nSemaforos = 0, nFuentes = 0;
    for (const p of props) {
      const fl = p.fl ? { fl: 1 } : {};
      if (p.f === "u_semaforo") { nSemaforos++;
        entidades.push({ name: "Semaforo" + nSemaforos, class: "Semaforo", x: r1(p.x), y: r1(p.y), config: { ...(p.cr != null ? { cr: p.cr, ej: p.ej } : {}), ...fl } }); continue; }
      if (F[p.f].hd.chorro) { nFuentes++;
        entidades.push({ name: "Fuente" + nFuentes, class: "Fuente", x: r1(p.x), y: r1(p.y), config: { f: p.f, ...fl } }); continue; }
      if (p.solido) { nPropsSolidos++;
        entidades.push({ name: "Prop" + nPropsSolidos, class: "Prop", x: r1(p.x), y: r1(p.y), config: { f: p.f, ...fl, ...(p.o ? { o: p.o } : {}) } });
        continue; }
      // la planta de una maceta se dibuja subida, sobre la tierra, y se ordena justo delante de la maceta
      const o = p.o || 0;
      deco.agregar(p.f, { x: r1(p.x), y: r1(p.y - o), scaleX: p.fl ? -p.e : p.e, scaleY: p.e, sortOffsetY: o ? r2(o + .05) : 0 });
    }
    const nPropsDeco = deco.n; mundo.push(deco.salida({ sortOffsetY: 0 }));
    // la altura del semáforo (px de mundo sobre su pie, para el tránsito): su ancla en el centro de la base, subida si choca (un círculo
    // de radio cr·13,5 px: lo que choca tiene de fondo por lo menos su collider)
    let semAlto = 0;
    { const f = F.u_semaforo && F.u_semaforo.hd; if (f) { let cr = 0; for (const e of propsB) if (e.f === "u_semaforo" && e.cr > cr) cr = e.cr;
        semAlto = r1((cr ? Math.min(f.oy, f.h - 1 - cr * SYN * SF / f.e) : f.oy) * f.e); } }
    // ---------- 5. lugares de autos, cables y lo pintado en el piso
    // un lugar de auto: dónde, su rumbo en pantalla, su color, si circula, si es patrullero (poli) o chatarra (burnt). El modelo lo elige el
    // demo (autos estándar de WeedJS)
    const scrRot = (hd) => Math.atan2(-SYN * Math.sin(hd), Math.cos(hd) + K * Math.sin(hd));
    const autos = B.cars.filter(c => !enRot(c.x, c.y, 2));
    autos.forEach((c, n) => { const [x, y] = PW(c.x, c.y), config = {};
      if (c.color === "poli") config.poli = true; else if (c.color === "burnt") config.burnt = true; else config.color = c.color;
      config.moving = !!c.moving;
      entidades.push({ name: "LugarAuto" + (n + 1), class: "LugarAuto", x: r1(x), y: r1(y), rotation: r3(scrRot(c.hd)), config }); });
    // cada tramo de cable, de su punto a al b: la textura blanca de WeedJS (8 × 8 px) estirada y girada, con el grosor, el tono y el alfa
    // de su estilo
    const cables = new Registro("Cable");
    for (const c of B.cables) { const a = PW(c[0], c[1], c[2]), b = PW(c[3], c[4], c[5]), k = CABLE[c[6]] || CABLE[0], dx = b[0] - a[0], dy = b[1] - a[1];
      cables.agregar("_white", { x: r1(a[0]), y: r1(a[1]), rotation: r3(Math.atan2(dy, dx)), scaleX: r3(Math.hypot(dx, dy) / 8), scaleY: r3(k[0] / 8), tint: k[1], alpha: k[2] }); }
    mundo.push(cables.salida());
    // las líneas pintadas de las canchas: finas, pegadas al piso
    const lineas = new Registro("Linea");
    for (const c of B.lineas || []) { const a = PW(c[0], c[1], 0), b = PW(c[2], c[3], 0), dx = b[0] - a[0], dy = b[1] - a[1];
      lineas.agregar("_white", { x: r1(a[0]), y: r1(a[1]), rotation: r3(Math.atan2(dy, dx)), scaleX: r3((Math.hypot(dx, dy) + 1) / 8), scaleY: r3(1.5 / 8), tint: 0xf2f2ea, alpha: .8 }); }
    mundo.push(lineas.salida());
    // ---------- 6. flowfields
    progreso("flowfields", .7); await espera();
    const GW = Math.ceil(MW), GH = Math.ceil(MH), CELL = 12, FW = Math.ceil(WW / CELL), FH = Math.ceil(WH / CELL);
    const unPW = (X, Y) => { const y = MH - Y / (SYN * SF); return [X / SF - K * y, y]; };
    const toScr = (dx, dy) => { const sx = dx + K * dy, sy = -SYN * dy, l = Math.hypot(sx, sy) || 1; return [r2(sx / l), r2(sy / l)]; };
    // el formato binario de WeedJS (versión 1, little-endian): 24 bytes de encabezado sin comprimir y después las celdas
    //   0 "WEFF" · 4 u8 versión (1) · 5 u8 compresión (0 ninguna, 1 gzip) · 6 u16 0 · 8 u32 ancho en celdas · 12 u32 alto · 16 f64 lado de la celda (px)
    //   24 las celdas fila por fila desde arriba, x e y en Int8 (-127..127 = -1..1; 0, 0 = sin dirección), con gzip si la compresión es 1.
    // Es el Int8Array que WeedJS usa tal cual (el navegador lo descomprime con DecompressionStream)
    const q127 = (v) => Math.round(Math.max(-1, Math.min(1, v)) * 127);
    const ffBin = async (fn) => { const cel = new Int8Array(FW * FH * 2);
      for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) { const d = fn(...unPW((i + .5) * CELL, (j + .5) * CELL)); if (d) { const o = (j * FW + i) * 2; cel[o] = q127(d[0]); cel[o + 1] = q127(d[1]); } }
      const crudo = new Uint8Array(cel.buffer), z = typeof CompressionStream !== "undefined" ? await gzip(crudo) : crudo, h = new DataView(new ArrayBuffer(24));
      h.setUint32(0, 0x46464557, true); h.setUint8(4, 1); h.setUint8(5, z === crudo ? 0 : 1); h.setUint32(8, FW, true); h.setUint32(12, FH, true); h.setFloat64(16, CELL, true);
      const out = new Uint8Array(24 + z.length); out.set(new Uint8Array(h.buffer)); out.set(z, 24); return out; };
    const ff = async (name, fn) => ["ff_" + name + ".bin", await ffBin(fn)];
    // peatones: la vereda es lo más barato, pero la calle se puede cruzar por cualquier lado (sale un poco más caro)
    const COST = { vereda: 10, pasillo: 11, calle: 26, tierra: 18, cantero: 14 }, cost = new Uint8Array(GW * GH), vereda = new Uint8Array(GW * GH);
    for (const s of W.segs) { if (s.sw <= 0) continue; const R = s.hw + s.sw;
      const xa = Math.max(0, Math.floor(Math.min(s.a[0], s.b[0]) - R)), xb = Math.min(GW - 1, Math.ceil(Math.max(s.a[0], s.b[0]) + R)), ya = Math.max(0, Math.floor(Math.min(s.a[1], s.b[1]) - R)), yb = Math.min(GH - 1, Math.ceil(Math.max(s.a[1], s.b[1]) + R));
      for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) { const q = World.segDist(s, x + .5, y + .5); if (q.d >= s.hw && q.d < R) { cost[y * GW + x] = COST.vereda; vereda[y * GW + x] = 1; } } }
    const road = new Uint8Array(GW * GH);
    rasterRoads(W, GW, GH, (i, s, q) => { const c = s.mat === "pasillo" ? COST.pasillo : s.type === "ave" && Math.abs(q.ds) < s.med ? COST.cantero : s.mat === "tierra" ? COST.tierra : COST.calle;
      road[i] = road[i] ? Math.min(road[i], c) : c; if (s.mat === "pasillo") vereda[i] = 1; });
    for (let i = 0; i < road.length; i++) if (road[i] && !cost[i]) cost[i] = road[i];
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const l = W.lotAt(x + .5, y + .5);
      if (l && l.kind === "sendero") { cost[y * GW + x] = COST.vereda; vereda[y * GW + x] = 1; }       // los senderos de las plazas se caminan
      else if (cost[y * GW + x] && l) { cost[y * GW + x] = 0; vereda[y * GW + x] = 0; } }
    // la rotonda (Parque Chas): el anillo es calzada (se cruza como una calle; no es vereda, ni un lugar donde aparece gente: las
    // veredas de las calles que llegan se metían en él) y en la isla, la de la fuente, no camina nadie
    for (const q of W.rotondas || []) { const xa = Math.max(0, Math.floor(q[0] - q[3])), xb = Math.min(GW - 1, Math.ceil(q[0] + q[3])), ya = Math.max(0, Math.floor(q[1] - q[3])), yb = Math.min(GH - 1, Math.ceil(q[1] + q[3]));
      for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) { const dx = x + .5 - q[0], dy = y + .5 - q[1], d2 = dx * dx + dy * dy; if (d2 >= q[3] * q[3]) continue;
        const i = y * GW + x; cost[i] = d2 < q[2] * q[2] ? 0 : COST.calle; vereda[i] = 0; } }
    // afuera del área jugable no camina nadie (ni aparece: el juego pone a la gente donde "veredas" tiene dirección)
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (!W.dentro(x + .5, y + .5)) { cost[y * GW + x] = 0; vereda[y * GW + x] = 0; }
    const fg = FlowGrid(GW, GH, cost, COST.calle), nDest = Math.max(3, Math.min(10, Math.round(C.destinos || 6)));
    const targets = fg.pickTargets(nDest, R3.rng(B.SEED ^ 0x2545F491), (c) => c === COST.vereda);
    for (let f = 0; f < targets.length; f++) { progreso("flowfield de peatones " + (f + 1) + "/" + targets.length, .7 + f / targets.length * .12); await espera(); fg.compute(f);
      archivos.push(await ff("peaton" + f, (x, y) => { const xi = x | 0, yi = y | 0; if (xi < 0 || yi < 0 || xi >= GW || yi >= GH || !cost[yi * GW + xi]) return null;
        const q = fg.dir(f, x, y); return !q || q.arrived ? null : toScr(q.x, q.y); })); fg.fields[f] = null; }
    // vuelta manzana: en cada vereda, a lo largo de la cuadra con la manzana a la derecha (es también la máscara de veredas)
    const cl = { k: 0, s: null, d: 0, t: 0, ds: 0 };
    archivos.push(await ff("veredas", (x, y) => { const xi = x | 0, yi = y | 0; if (xi < 0 || yi < 0 || xi >= GW || yi >= GH || !vereda[yi * GW + xi]) return null;
      W.classifyInto(x, y, cl); if (!cl.s) return null; const sg = cl.ds >= 0 ? -1 : 1; return toScr(cl.s.dir[0] * sg, cl.s.dir[1] * sg); }));
    // autos: a lo largo de su carril (mano derecha), tirando hacia el centro del carril
    archivos.push(await ff("calles", (x, y) => { if (!W.dentro(x, y)) return null;
      // rotonda: se da la vuelta en sentido antihorario (mano derecha), tirando al carril de adentro; la salida la elige cada auto
      for (const q of ROT) { const dx = x - q[0], dy = y - q[1], d = Math.hypot(dx, dy); if (d >= q[3]) continue; if (d < q[2]) return null;
        const pull = Math.max(-.6, Math.min(.6, (q[2] + 2.6 - d) * .35)); return toScr(-dy / d + dx / d * pull, dx / d + dy / d * pull); }
      W.classifyInto(x, y, cl); if (cl.k !== 1) return null; const s = cl.s;
      if (s.mat === "pasillo" || s.type === "pasaje" || (s.type === "ave" && Math.abs(cl.ds) < s.med + .2)) return null;   // los pasajes (angostos, de tierra en la villa) no son para el tránsito
      const fwd = cl.ds < 0 ? 1 : -1, lane = laneOff(s), off = cl.ds - (-fwd * lane), pull = Math.max(-.6, Math.min(.6, -off * .35));
      // calle que sale del área jugable: los últimos 14 m antes del borde, el carril que va hacia afuera dobla al de vuelta (giro en U)
      { let corta = false; for (let d = 3; d <= 14; d += 2.75) if (!W.dentro(x + s.dir[0] * fwd * d, y + s.dir[1] * fwd * d)) { corta = true; break; }
        if (corta) { const g = cl.ds < 0 ? 1 : -1; return toScr(s.n[0] * g + s.dir[0] * fwd * .25, s.n[1] * g + s.dir[1] * fwd * .25); } }
      return toScr(s.dir[0] * fwd + s.n[0] * pull, s.dir[1] * fwd + s.n[1] * pull); }));
    // ---------- 7. piso (shader de WeedJS)
    progreso("piso", .86); await espera();
    const GC = .5, CW = Math.ceil(MW / GC), CHh = Math.ceil(MH / GC), cellA = new Uint8Array(CW * CHh * 4), cellB = new Uint8Array(CW * CHh * 4);
    const TYPE = { ave: 0, calle: 1, pasaje: 2, pasillo: 3 }, MAT = { asf: 0, roto: 1, tierra: 2, pasillo: 3, adoquin: 4 };
    const VER = { tierra: 1, vain: 2, gris: 3, roja: 3, cem: 4 }, PAT = { pasto: 1, tierra: 2, yuyo: 3, roja: 4, cem: 5, sint: 1, calcareo: 6, ceramico: 7, ladrillo: 8, gris: 9 };
    // el rumbo de cada lote, por celda (módulo 90°, en 256 pasos): el shader alinea las baldosas del patio con la casa
    const patios = new Uint8Array(CW * CHh), Q4 = Math.PI / 2, rumbo = (lot) => Math.round(((lot.phi % Q4) + Q4) % Q4 / Q4 * 256) & 255;
    const NS = W.segs.length, segs = new Uint8Array(NS * 48), ENC = { pos: [20, 50], unit: [1, 32767.5], len: [0, 50], w: [0, 1000], int: [0, 1] };   // pos y len: 2 cm, hasta 1290 m
    W.segs.forEach((s, k) => { s._gid = k; const cr = s.cross.slice(0, 8); while (cr.length < 8) cr.push(null);
      const vals = [[s.a[0], "pos"], [s.a[1], "pos"], [s.dir[0], "unit"], [s.dir[1], "unit"], [s.n[0], "unit"], [s.n[1], "unit"], [s.len, "len"], [s.hw, "w"], [Math.max(0, s.sw), "w"], [s.med || 0, "w"],
        [s.prio, "int"], [s.w, "w"], [TYPE[s.type], "int"], [MAT[s.mat], "int"], [0, "w"], [Math.min(254, Math.round((s.punta[0] + (s.punta[0] < 0 ? 1 : .1)) * 10)) | Math.min(254, Math.round((s.punta[1] + (s.punta[1] < 0 ? 1 : .1)) * 10)) << 8, "int"], ...cr.map(t => [t, "pos"])];
      vals.forEach(([v, e], m) => { const [off, sc] = ENC[e]; const q = v == null ? 65535 : Math.max(0, Math.min(65534, Math.round((v + off) * sc))); segs[k * 48 + m * 2] = q & 255; segs[k * 48 + m * 2 + 1] = q >> 8; }); });
    for (let j = 0; j < CHh; j++) { if (j % 64 === 0) { progreso("piso " + Math.round(j / CHh * 100) + "%", .86 + j / CHh * .1); await espera(); }
      for (let i = 0; i < CW; i++) {
        const x = (i + .5) * GC, y = (j + .5) * GC, o = (j * CW + i) * 4, cand = [];
        for (const s of W.near(x, y)) { const q = World.segDist(s, x, y); if (q.d < s.hw + Math.max(0, s.sw) + .8) cand.push([q.d < s.hw + .4 ? 0 : 1, -s.prio, q.d, s]); }
        cand.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
        const id = (k) => cand[k] ? cand[k][3]._gid + 1 : 0, a = id(0), b = id(1), c = id(2);
        cellA[o] = a & 255; cellA[o + 1] = a >> 8; cellA[o + 2] = b & 255; cellA[o + 3] = b >> 8; cellB[o] = c & 255; cellB[o + 1] = c >> 8;
        W.classifyInto(x, y, cl);
        // la vereda: la de ese lado de la cuadra, pareja (world.js: veredaLado), también donde no hay lote
        // y su rotura (W.roturaEn): donde faltan las baldosas, tierra; donde está rota, | 16
        if (cl.k === 2) { const sgn = cl.ds >= 0 ? 1 : -1, s = cl.s, kind = s.veredaLado[sgn], rota = kind === "tierra" ? 0 : W.roturaEn(s, sgn, cl.t, cl.d - s.hw, x, y);
          cellB[o + 2] = rota === 2 ? VER.tierra : (VER[kind] || 2) | (rota ? 16 : 0); }
        // patio: el piso del lote (World.pisoLote: el del patio en los primeros 13 m, más al fondo pasto o tierra si el barrio tiene)
        const lot = W.lotAt(x, y); if (lot) { cellB[o + 3] = (PAT[W.pisoLote(lot, x, y)] || 5) | (lot.w < .4 ? 16 : 0); patios[j * CW + i] = rumbo(lot); }
        // en la Capital lo que queda entre lotes también es patio de cemento, no pasto (y no a parches: se veía un damero)
        else if (W.pasto < .5 && cl.k === 0 && W.dentro(x, y) && W.wealthAt(x, y) >= .3) cellB[o + 3] = PAT.cem;
      } }
    const WGc = Math.ceil(MW / 10), HGc = Math.ceil(MH / 10), wealth = new Uint8Array(WGc * HGc);
    for (let j = 0; j < HGc; j++) for (let i = 0; i < WGc; i++) wealth[j * WGc + i] = Math.round(W.wealthAt(i * 10 + 5, j * 10 + 5) * 255);
    const N = Ground.N, noise = new Uint8Array(256 * 256 * 4);
    for (let i = 0; i < 65536; i++) { noise[i * 4] = Math.round(N.a[i] * 255); noise[i * 4 + 1] = Math.round(N.b[i] * 255); noise[i * 4 + 2] = Math.round(N.c[i] * 255); noise[i * 4 + 3] = Math.round(N.g[i] * 255); }
    // cazuelas: grilla de 2 m; por celda, una cazuela: r,g = centro dentro de la celda (0..2 m), b = ángulo (/256 vuelta), a = tipo | 4 con pasto
    const PWc = Math.ceil(MW / 2), PHc = Math.ceil(MH / 2), pits = new Uint8Array(PWc * PHc * 4);
    for (const q of (B.pits || [])) { const i = Math.floor(q.x / 2), j = Math.floor(q.y / 2); if (i < 0 || j < 0 || i >= PWc || j >= PHc) continue; const o = (j * PWc + i) * 4;
      if (pits[o + 3]) continue; pits[o] = Math.round((q.x - i * 2) / 2 * 255); pits[o + 1] = Math.round((q.y - j * 2) / 2 * 255);
      pits[o + 2] = Math.round(((q.ang / (2 * Math.PI)) % 1 + 1) % 1 * 256) & 255; pits[o + 3] = q.tipo | (q.pasto ? 4 : 0); }
    const partes = { cellA, cellB, wealth, noise, segs, pits, patios }, offs = {}; let off = 0;
    for (const k in partes) { offs[k] = [off, partes[k].length]; off += partes[k].length; off = (off + 3) & ~3; }
    const piso = new Uint8Array(off); for (const k in partes) piso.set(partes[k], offs[k][0]);
    progreso("piso: gzip", .965); await espera();
    archivos.push(["piso.bin.gz", await gzip(piso)]);
    // ---------- 8. meta y la escena
    const nDecoraciones = nTiles + nVentanas + nGrafitis + nPiezasArboles + nPropsDeco + cables.n + lineas.n;
    const meta = { packageFormat: FORMATO, editor: "Editor de Barrios", fecha: new Date().toISOString(), seed: B.SEED, knobs: { ...C },
      MW, MH, MG: W.MG || 0, WW, WH, SF, K, SYN, CZ, GC, CW, CH: CHh, WG: WGc, HG: HGc, PW: PWc, PH: PHc, NS, CELL, PXM: r3(PXM), pisoPartes: offs,
      // la escena: su archivo; las hojas del barrio (img/<nombre>.png|json); cuántos flowfields de peatones (ff_peaton0..)
      escena: carpeta + ".scene.json", hojas, hojasCaras, hojasVentanas, peatones: targets.length,
      // (skew: 1 siempre: las casas van por caras)
      skew: 1,
      // cuántos de cada cosa (para dimensionar los pools): entidades, prefabs y las decoraciones que pone la escena al cargar
      nCasas, nPrefabsCasas, nTiles, nVentanas, nGrafitis, nSombraPts, nArboles, nPrefabsArboles, nPiezasArboles, nProps: props.length, nPropsSolidos, nSemaforos, nFuentes, nPropsDeco,
      // (los que circulan y las chatarras: la escena da a cada clase de auto su pool justo; WeedJS no pasa de 65 535 entidades)
      // (y los patrulleros: cada uno lleva dos luces más, las de su baliza)
      nAutos: autos.length, nAutosM: autos.filter(a => a.moving && a.color !== "burnt").length, nChatarras: autos.filter(a => a.color === "burnt").length, nPoli: autos.filter(a => a.color === "poli").length,
      nCables: cables.n, nLineas: lineas.n, nDecoraciones, nEntidades: entidades.length,
      ...(W.inicio ? { inicio: PW(W.inicio[0], W.inicio[1]).map(v => Math.round(v)), lugar: W.real } : {}),
      // rotondas: centro en px de pantalla (x, y) y en m (mx, my), radios de la isla y de la calzada (m) y las salidas: rumbo de cada
      // calle hacia afuera (m) y el corrimiento de su carril de salida (m, a la derecha)
      ...(ROT.length ? { rotondas: ROT.map(q => { const [x, y] = PW(q[0], q[1]);
        const sal = W.segs.filter(s => s.type !== "pasillo" && s.type !== "pasaje").flatMap(s => [[s.a, 1], [s.b, -1]].filter(([p]) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1.5)
          .map(([, sg]) => [r2(s.dir[0] * sg), r2(s.dir[1] * sg), r2(laneOff(s))]));
        return { x: r1(x), y: r1(y), mx: r2(q[0]), my: r2(q[1]), ri: q[2], re: q[3], sal }; }) } : {}),
      // tránsito: la grilla (transito.bin.gz: W × H celdas de 1 m) y los cruces: [x, y (px de mundo), con semáforo, rumbo de pantalla de la
      // primera calle (x, y), desfasaje del ciclo (s)]
      transito: { W: TW, H: TH, n: cruces.length, semAlto, nSem: props.filter(p => p.f === "u_semaforo" && p.cr >= 0).length, cruces } };
    archivos.push(["meta.js", txt("// generado por el Editor de Barrios — no editar a mano (FORMATO.md)\nexport const META = " + JSON.stringify(meta) + ";\n")]);
    const escena = { format: 1, script: ESCENA.script, export: ESCENA.export, prefabs, entities: entidades, decorations: mundo.filter(Boolean) };
    progreso("escena", .97); await espera();
    archivos.push([carpeta + ".scene.json", txt(textoEscena(escena))]);
    console.log("escena:", Object.keys(prefabs).length, "prefabs,", entidades.length, "entidades,", nDecoraciones, "decoraciones");
    progreso("zip", .98); await espera();
    const zip = await Zip.armar(archivos.map(([p, d]) => [carpeta + "/" + p, d]));
    progreso("listo en " + Math.round((performance.now() - t0) / 1000) + " s", 1);
    return { zip, meta, archivos, carpeta };
  }
  // el archivo de escena como texto: JSON de dos espacios, un prefab y una entidad por línea, y cada registro de decoraciones del mundo con
  // sus claves en líneas propias (como lo guarda el editor visual de WeedJS); los arreglos, en una línea
  function textoEscena(doc) {
    const L = ["{", '  "format": ' + doc.format + ",", '  "script": ' + JSON.stringify(doc.script) + ",", '  "export": ' + JSON.stringify(doc.export) + ","];
    const pk = Object.keys(doc.prefabs);
    L.push('  "prefabs": {'); pk.forEach((k, i) => L.push("    " + JSON.stringify(k) + ": " + JSON.stringify(doc.prefabs[k]) + (i < pk.length - 1 ? "," : ""))); L.push("  },");
    L.push('  "entities": ['); doc.entities.forEach((e, i) => L.push("    " + JSON.stringify(e) + (i < doc.entities.length - 1 ? "," : ""))); L.push("  ],");
    L.push('  "decorations": [');
    doc.decorations.forEach((d, i) => { const ks = Object.keys(d); L.push("    {"); ks.forEach((k, j) => L.push("      " + JSON.stringify(k) + ": " + JSON.stringify(d[k]) + (j < ks.length - 1 ? "," : ""))); L.push("    }" + (i < doc.decorations.length - 1 ? "," : "")); });
    L.push("  ]", "}");
    return L.join("\n") + "\n";
  }
  const fr = (x, y, w, h) => ({ frame: { x, y, w, h }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w, h }, sourceSize: { w, h } });
  const hoja = (frames, image, cv, extra = {}) => ({ frames, animations: Object.fromEntries(Object.keys(frames).map(k => [k, [k]])), meta: { app: "Editor de Barrios", image, size: { w: cv.width, h: cv.height }, scale: 1, ...extra } });

  // ---------- la otra forma de llevar una casa a WeedJS, para comparar la luz: un solo sprite con su mapa de alturas y su mapa de normales
  // (WeedJS la ilumina por pixel con ellos) en vez de una decoración por cara. Las variantes nombradas (los prefabs del paquete: casa_125…)
  // salen del mismo diseño, con la misma semilla (rumbo 0) y el mismo giro que sus caras (caras.js), con la luz plana de las caras (R3
  // render con mapas), al mismo detalle (DET), en una hoja «casas_mapas» con sus mapas (_h, _n). El ancla de cada cuadro es el pie de la
  // casa (el punto más al frente de sus cajas apoyadas: donde el paquete pone la entidad), en anclas.json: { nombre: [x, y] } (0..1).
  // Lo que en el paquete va aparte (los accesorios, sin modo kit) acá va en el dibujo; las ventanas prendidas, no
  async function casasConMapas(B, nombres, opts = {}) {
    const DET = opts.detalle || 5 / 3, porId = new Map([...B.cat.values()].map(e => [e.id, e])), casas = [];
    R3.setDetalle(DET);
    try {
      for (const nombre of nombres) {
        const e = porId.get(+String(nombre).split("_").pop()); if (!e) throw new Error("no hay variante " + nombre);
        const sc = Barrio.build3D({ ...e.spec, a: 0, ph: undefined }).sc;
        const phi = e.spec.ph != null ? e.spec.ph * Math.PI / 180 : World.ANG[e.spec.a], c = Math.cos(phi), sn = Math.sin(phi);
        const rot = (v) => [c * v[0] - sn * v[1], sn * v[0] + c * v[1], v[2]];
        for (const F of sc.faces) { F.O = rot(F.O); F.E1 = rot(F.E1); F.E2 = rot(F.E2); F.n = rot(F.n); }
        for (const cs of sc.casters) { cs.c = rot(cs.c); cs.ax = cs.ax.map(rot); }
        let foot = [0, 0], fy = 1e9;
        for (const cs of sc.casters) { if (cs.c[2] - cs.h[2] > .3) continue;
          for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const q = [cs.c[0] + sx * cs.h[0] * cs.ax[0][0] + sy * cs.h[1] * cs.ax[1][0], cs.c[1] + sx * cs.h[0] * cs.ax[0][1] + sy * cs.h[1] * cs.ax[1][1]];
            if (q[1] < fy - 1e-6) { fy = q[1]; foot = q; } } }
        const R = sc.render({ mapas: true });
        // el pie en el sprite: el origen de la casa (R.ax, R.ay) corrido lo que el pie está de él (a TD px por metro: R3.proj)
        const p = R3.proj(foot[0], foot[1], 0, R3.TD);
        casas.push({ nombre, R, pie: [R.ax + p[0], R.ay + p[1]] });
      }
    } finally { R3.setDetalle(1); }
    // en una fila, con 2 px entre una y otra
    let W = 0, H = 0; for (const k of casas) { k.x = W; W += k.R.canvas.width + 2; H = Math.max(H, k.R.canvas.height); }
    const lienzos = ["canvas", "alto", "normal"].map(() => { const cv = document.createElement("canvas"); cv.width = Math.max(4, W); cv.height = Math.max(4, H); return cv; });
    const frames = {}, anclas = {};
    for (const k of casas) { const w = k.R.canvas.width, h = k.R.canvas.height;
      ["canvas", "alto", "normal"].forEach((q, i) => lienzos[i].getContext("2d").drawImage(k.R[q], k.x, 0));
      frames[k.nombre] = fr(k.x, 0, w, h); anclas[k.nombre] = [r4(k.pie[0] / w), r4(k.pie[1] / h)]; }
    const png = async (cv) => new Uint8Array(await (await new Promise(ok => cv.toBlob(ok, "image/png"))).arrayBuffer());
    const json = (o) => new TextEncoder().encode(JSON.stringify(o));
    return [["casas_mapas.png", await png(lienzos[0])], ["casas_mapas_h.png", await png(lienzos[1])], ["casas_mapas_n.png", await png(lienzos[2])],
      ["casas_mapas.json", json(hoja(frames, "casas_mapas.png", lienzos[0], { detalle: DET }))], ["anclas.json", json(anclas)]];
  }
  return { exportar, textoEscena, casasConMapas };
})();

// zip (los PNG, los .gz y los flowfields binarios ya vienen comprimidos: se guardan tal cual; lo demás, con deflate); CRC-32 estándar
const Zip = (() => {
  const T = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; }
  const crc = (d) => { let c = 0xFFFFFFFF; for (let i = 0; i < d.length; i++) c = T[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  // deflate con CompressionStream del navegador
  async function deflate(data) { const cs = new CompressionStream("deflate-raw"), w = cs.writable.getWriter(); w.write(data); w.close();
    return new Uint8Array(await new Response(cs.readable).arrayBuffer()); }
  async function armar(files) {
    const enc = new TextEncoder(), parts = [], central = []; let off = 0;
    for (const [name, data] of files) {
      const nm = enc.encode(name), c = crc(data), comprimir = !/(\.png|\.gz|\/ff_[^/]*\.bin)$/.test(name) && typeof CompressionStream !== "undefined";
      const body = comprimir ? await deflate(data) : data, method = comprimir ? 8 : 0, h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(8, method, true); h.setUint16(12, 0x21, true); h.setUint32(14, c, true); h.setUint32(18, body.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nm.length, true);
      parts.push(new Uint8Array(h.buffer), nm, body);
      const ce = new DataView(new ArrayBuffer(46)); ce.setUint32(0, 0x02014b50, true); ce.setUint16(4, 20, true); ce.setUint16(6, 20, true); ce.setUint16(10, method, true); ce.setUint16(14, 0x21, true); ce.setUint32(16, c, true);
      ce.setUint32(20, body.length, true); ce.setUint32(24, data.length, true); ce.setUint16(28, nm.length, true); ce.setUint32(42, off, true);
      central.push(new Uint8Array(ce.buffer), nm); off += 30 + nm.length + body.length;
    }
    const cs = central.reduce((a, b) => a + b.length, 0), end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cs, true); end.setUint32(16, off, true);
    return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: "application/zip" });
  }
  // leer un zip de este editor (guardado o deflate)
  async function leer(blob) {
    const b = new Uint8Array(await blob.arrayBuffer()), v = new DataView(b.buffer), out = {}, dec = new TextDecoder(); let p = 0;
    while (p + 30 <= b.length && v.getUint32(p, true) === 0x04034b50) { const m = v.getUint16(p + 8, true), n = v.getUint16(p + 26, true), x = v.getUint16(p + 28, true), size = v.getUint32(p + 18, true);
      const name = dec.decode(b.subarray(p + 30, p + 30 + n)), raw = b.subarray(p + 30 + n + x, p + 30 + n + x + size);
      out[name] = m === 8 ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer()) : raw; p += 30 + n + x + size; }
    return out;
  }
  return { armar, leer };
})();
