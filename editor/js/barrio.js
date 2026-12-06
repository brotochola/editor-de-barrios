// ===================== barrio.js — el barrio como datos (en metros) =====================
// Una sola generación para todo: el visor la dibuja y la exportación la hornea para WeedJS, así lo que se ve es lo que
// se exporta. Las casas, tapiales y postes salen de un catálogo compartido (ángulos cuantizados, medidas redondeadas),
// recortado a "variedad de casas" para que entren en el atlas del juego.
const Barrio = (() => {
  // las casas se hornean en los mismos 48 rumbos que las calles (los de los autos): así quedan paralelas a su vereda
  const aIdx = (a) => World.angIdx(a), qa = (a) => World.ANG[World.angIdx(a)], Q = Math.PI / 24;
  // el ángulo exacto de una pared (en décimas de grado): se dibuja girada así, no con el rumbo de auto más cercano (build3D)
  const phD = (a) => Math.round((((a * 180 / Math.PI) % 360) + 360) % 360 * 10) / 10, dePh = (ph) => ph * Math.PI / 180;
  const Wb = (w, step) => Math.max(3, Math.floor(w / step + 1e-6) * step);
  const Db = (d, deep) => deep ? (d < 6 ? 5 : d < 8 ? 7 : d < 10 ? 9 : 11) : d;
  const EN_CALLE = /^(u_valla|u_cono|c_volquete|u_contenedor|c_palomas|yy_|gd_|obra_material)/;
  // ocupación (m): lo que reserva cada cosa, para que nada se pise
  const RAD = [["k_gauchito", .9], ["k_virgen", .7], ["k_mantero", .9], ["k_pelopincho", 1.2], ["k_cucha", .6], ["k_", .35], ["b_tendedero", 1.6], ["b_mesa_patio", 1.4], ["b_arco", 1.4], ["b_bolsones", .7], ["b_pallets", .6], ["b_viejo", .45], ["b_mujer", .4], ["b_", .3], ["c_volquete", 2.2], ["c_puesto", 1.3], ["c_chori", 1.1], ["c_mesa_bar", 1], ["c_moto", .7], ["c_bici", .6], ["c_perro", .35], ["c_gato", .2], ["c_palomas", .5], ["c_buzon", .3], ["c_hidrante", .2], ["pz_monumento", 2.2], ["pz_fuente", 2.5], ["pz_calesita", 2.6], ["pz_glorieta", 3], ["pz_jacaranda", .5], ["pz_palo_borracho", .5], ["pz_", 1.2], ["plm_santarita", .7], ["plm_", .35], ["pl_", .22], ["yy_", .2], ["arbol", .4], ["u_farol", .2], ["u_semaforo", .18], ["u_cono", .14], ["u_valla", .45], ["u_contenedor", .8], ["u_campana", .5], ["u_tablero", .35], ["u_caja", .3],
    ["u_refugio", 1.2], ["u_kiosco", 1.5], ["carro_cartonero", 1.0], ["chango", .5], ["gomas", .55], ["chapas", .5], ["u_tanque", .6], ["u_banco", .9], ["u_parada", .25], ["u_cesto", .3], ["u_poste_trafo", .45], ["canasto", .35], ["cartel", .2], ["pizarra", .3], ["obra_material", .7], ["escombro", .5], ["bolsas", .35], ["parrilla", .7], ["pileta", 1.4]];
  // colisión (m): sólo lo que frena un auto
  const COLR = [["k_gauchito", .6], ["k_virgen", .45], ["k_heladera", .35], ["k_cucha", .45], ["b_tendedero", .1], ["b_mesa_patio", .9], ["b_bolsones", .5], ["b_pallets", .45], ["b_tacho", .3], ["b_viejo", .25], ["b_mujer", .2], ["c_volquete", 1.6], ["c_puesto", .8], ["c_chori", .7], ["c_moto", .4], ["c_buzon", .2], ["c_hidrante", .12], ["pz_monumento", 1.6], ["pz_fuente", 2.2], ["pz_calesita", 2.2], ["pz_glorieta", 2.4], ["pz_jacaranda", .3], ["pz_palo_borracho", .35], ["pz_hamacas", .9], ["pz_pingpong", .9], ["arbol", .28], ["u_farol", .14], ["u_semaforo", .12], ["cartel", .07], ["canasto", .08], ["u_contenedor", .75], ["u_campana", .55],
    ["cajones", .3], ["garrafa", .15], ["gomas", .35], ["k_colchon", .5], ["chapas", .3], ["escombro", .4], ["u_refugio", .9], ["u_kiosco", 1.1], ["carro_cartonero", .7], ["u_tanque", .45], ["u_banco", .45], ["u_parada", .08], ["u_cesto", .1], ["u_poste_trafo", .22], ["u_valla", .35], ["obra_material", .5], ["parrilla", .55], ["pileta", 1.3], ["u_tablero", .3], ["u_caja", .25]];
  const lookup = (tbl, n, d) => { for (const [p, v] of tbl) if (n.startsWith(p)) return v; return d; };
  const SH = (n) => n.startsWith("plm_") ? "sh_small" : n.startsWith("u_farol") || n.startsWith("u_poste") || n.startsWith("u_parada") ? "sh_pole" : n.startsWith("u_cesto") || n.startsWith("u_banco") || n.startsWith("u_kiosco") ? "sh_small" : n.startsWith("u_contenedor") || n.startsWith("canasto") || n.startsWith("u_campana") ? "sh_small" : null;
  // lo que se tira en un baldío (roles de arte/objetos; las bolsas, más)
  const BASURA = ["bolsas_0", "bolsas_0", "bolsas_1", "bolsas_1", "gomas", "chapas", "b_pallets", "obra_material", "k_colchon", "cajones", "cajones", "b_tacho_azul", "b_tacho_azul", "garrafa", "escombro", "escombro"];
  // y lo que crece en un baldío: arbustos y matas altas
  const MATAS = ["plm_pindo", "plm_cortadera", "plm_yuyos", "plm_yuyos", "plm_tomates", "plm_romero"];
  // las casas de verdad de las cuadras reales (recursos/cuadras_reales.js), por su lote del catastro: su descripción y su frente real
  const CASAS_REALES = {};
  if (typeof CUADRAS_REALES !== "undefined") for (const b in CUADRAS_REALES) for (const Q of CUADRAS_REALES[b]) for (const l of Q.lotes) CASAS_REALES[l.smp] = { ...l.casa, ancho: l.s1 - l.s0 };
  // los lotes que tienen patio (y ponen sus paredes)
  const PATIOS = new Set(["casa", "casa2", "obra", "negocio", "negocio_casa", "ph", "chalet", "galpon"]);
  // y lo que se planta en un jardín lindo
  const LINDAS = ["plm_rosal", "plm_jazmin", "pl_hortensia", "plm_agapanto", "plm_lantana", "pl_limonero", "plm_strelitzia", "plm_plumbago", "pl_hibisco", "pl_gomero", "plm_santarita", "plm_romero"];
  // colores de autos: el juego elige el modelo y usa este color si el modelo lo tiene; "poli" = patrullero, "burnt" = chatarra
  const COLORES = [["red", 1.6], ["white", 1.6], ["black", 1.4], ["blue", 1.4], ["yellow", 1], ["poli", .4]];
  const pickW = (r, tbl) => { let t = tbl.reduce((a, b) => a + b[1], 0) * r(); for (const [n, w] of tbl) { t -= w; if (t <= 0) return n; } return tbl[0][0]; };

  function generate(SEED, C, F0) {
    // los objetos de arte/objetos se piden por su rol (el nombre de siempre: u_farola, pl_malvon…): un rol cuenta como cuadro aunque no
    // haya uno con ese nombre (los cuadros del zip se llaman de otra forma), así los «F.x &&» de abajo los siguen poniendo
    const OBJR = typeof OBJETOS !== "undefined" ? OBJETOS.roles : {}, ROL = { rol: true };
    const F = new Proxy(F0, { get: (t, k) => t[k] || (OBJR[k] ? ROL : undefined) });
    const W = World.generate(SEED), r = R3.rng(SEED ^ 0x5bd1e995), rx = R3.rng(SEED ^ 0x27d4eb2f);
    const rz = R3.rng(SEED ^ 0x1b873593);   // yuyos nuevos (yuyos_03): sorteo aparte, así lo demás no cambia   // rx: props nuevos (no corre el sorteo de lo demás)
    const occ = new Set(), OC = .4;
    function claim(x, y, rad) { const keys = []; for (let i = Math.floor((x - rad) / OC); i <= Math.floor((x + rad) / OC); i++) for (let j = Math.floor((y - rad) / OC); j <= Math.floor((y + rad) / OC); j++) {
        const cx = (i + .5) * OC, cy = (j + .5) * OC; if ((cx - x) ** 2 + (cy - y) ** 2 <= (rad + OC * .5) ** 2) { const k = i * 100000 + j; if (occ.has(k)) return false; keys.push(k); } }
      keys.forEach(k => occ.add(k)); return true; }
    const conGente = C.conGente !== 0, conAutos = C.conAutos !== 0;
    const PL = C.plantas ?? 1;   // cuántas plantas (1 = como antes)
    // ---- catálogo
    // (el número de cada clave, de un contador: el recorte borra las que quedan sin uso, y con cat.size una clave nueva repetía el
    // número de otra viva, y una pisaba las piezas de la otra: un poste salía con las de una medianera)
    const cat = new Map(), objs = []; let nClaves = 0;
    function want(spec) { const k = JSON.stringify(spec); let e = cat.get(k); if (!e) { e = { spec, n: 0, id: nClaves++ }; cat.set(k, e); } e.n++; return e; }
    function addObj(kind, spec, lot, x0, y0, phiQ, place, collider, extra = {}) { const e = want(spec); const o = { kind, e, x0, y0, phiQ, place, collider, lot, ...extra }; objs.push(o); return o; }
    // ---- registros
    const props = [], arboles = [], people = [], cables = [], cars = [], postes = [], pits = [], lineas = [], patiosLotes = [];

    // Los objetos de arte/objetos (recursos/objetos.js): el nombre que se pide es un rol (u_farola, pl_malvon, yy_avena…) y el cuadro
    // sale de sus listas, por el lugar (no del sorteo, así el resto del barrio no cambia). Una maceta armada son dos props: el
    // recipiente y la planta, subida hasta la tierra (o: texeles del dibujo sobre el pie del recipiente), que se mece. Lo de Gemini
    // que no tiene reemplazo (OBJETOS.quitar) no se pone más. Las medidas (ocupación, choque, sombra) siguen siendo las del rol
    const OBJ = typeof OBJETOS !== "undefined" ? OBJETOS : null, QUITAR = new Set(OBJ ? OBJ.quitar : []);
    const mezcla = (h, k) => { h = Math.imul(h ^ (h >>> 15) ^ Math.imul(k, 0x9e3779b1), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
    function elegir(rol, h) {
      const ps = OBJ.roles[rol]; let tot = 0; for (const [, w] of ps) tot += w;
      let q = mezcla(h, 1) / 4294967296 * tot, p = ps[0][0]; for (const [pp, w] of ps) { q -= w; if (q <= 0) { p = pp; break; } }
      if (typeof p === "string") { const L = OBJ.pools[p]; return { f: L[mezcla(h, 2) % L.length] }; }
      const m = p.m[mezcla(h, 3) % p.m.length], tl = OBJ.pools[p.p[mezcla(h, 4) % p.p.length]];
      return { f: m, top: tl[mezcla(h, 5) % tl.length], tierra: OBJ.frames[m].tierra };
    }
    // nada crece de la baldosa ni del cemento (el dueño, 13/11): en un piso duro una planta de tierra (plm_) va en maceta, como en los
    // patios porteños (lindas en lo rico, baldes y gomas en lo pobre), y un yuyo o un árbol no va (los de grieta y cordón sí)
    const DURO = new Set(["cem", "roja", "calcareo", "ceramico", "ladrillo", "gris"]), duro = (x, y) => DURO.has(W.pisoEn(x, y)), GRIETA = /^yy_(grieta|musgo|cordon|brotes)$/;
    const MACETA = [["pl_balde", "pl_cubierta", "pl_botellas", "pl_balde"], ["pl_malvon", "pl_potus", "pl_sansevieria", "pl_aloe", "pl_cactus"],
      ["pl_hortensia", "pl_limonero", "pl_lavanda", "pl_azalea", "pl_clivia", "pl_helecho", "pl_ficus", "pl_boj"]];
    function put(name, x, y, opt = {}) {
      const h = Math.abs(Math.imul(Math.round(x * 10), 73856093) ^ Math.imul(Math.round(y * 10), 19349663));
      if (QUITAR.has(name)) return null;
      if ((name.startsWith("plm_") || (name.startsWith("yy_") && !GRIETA.test(name))) && duro(x, y)) {
        if (name.startsWith("yy_")) return null;
        const w = W.wealthAt(x, y), L = MACETA[w < .3 ? 0 : w < .55 ? 1 : 2]; name = L[mezcla(h, 7) % L.length]; }
      const rol = name, ob = OBJ && OBJ.roles[name] ? elegir(name, h) : null;
      if (ob) name = ob.f;
      if (!F0[name]) return null;
      if (rol.startsWith("yy_") && !W.dentro(x, y)) return null;   // afuera del área jugable, sin yuyos (son la mayoría de los props)
      // en la calzada sólo lo que va en la calle (vallas, conos, volquetes, contenedores); lo demás que caiga ahí (una maceta de un
      // lote de esquina, un hidrante corrido) no se pone
      if (!EN_CALLE.test(rol)) { const ck = W.classify(x, y); if (ck && ck.k === "road") return null; }
      if (!opt.noClaim && !claim(x, y, opt.rad ?? lookup(RAD, rol, .3))) return null;
      // face: hacia dónde mira (m del mundo), si mira a algo (un farol a la calle): decide el espejo del dibujo
      const face = opt.face || null;
      const e = { f: name, x, y, flip: !!opt.flip, cr: opt.noCollide ? 0 : lookup(COLR, rol, 0), sh: opt.shadow ?? SH(rol), face, ...(ob ? { rol } : {}) };
      props.push(e);
      if (ob && ob.top) props.push({ f: ob.top, x, y, flip: !!(mezcla(h, 6) & 1), cr: 0, sh: null, face: null, o: ob.tierra - 2, rol });
      return e;
    }
    // árbol: un tipo procedural según la riqueza del lugar (lleva el mismo sorteo que antes, así el resto no cambia)
    // tronco pintado a la cal (blanco hasta 1,2 m): en buena parte de los árboles de vereda, más en los barrios. Sale de la
    // posición, no del sorteo, así el resto del barrio no cambia. Devuelve true siempre (va dentro de la condición de arriba)
    function calTronco(a, s) { const h = Math.abs(Math.imul(Math.round(a.x * 7), 0x27d4eb2d) ^ Math.imul(Math.round(a.y * 7), 0x165667b1)) % 1000 / 1000;
      if (h < (s.w < .5 ? .55 : .3)) a.t += "_c"; return true; }
    function arbol(x, y, flip, tipo) { const t = tipo || Arboles.pick(r, W.wealthAt(x, y), W.estilo && W.estilo.arboles); if (duro(x, y) || !claim(x, y, .4)) return null; const a = { t, x, y, flip: !!flip, cr: .28 }; arboles.push(a); return a; }
    const person = (x, y, stay) => { if (conGente && W.dentro(x, y)) people.push({ x, y, stay: !!stay }); };   // afuera del área jugable no hay gente
    const at = (s, t, off) => [s.a[0] + s.dir[0] * t + s.n[0] * off, s.a[1] + s.dir[1] * t + s.n[1] * off];

    // ---- plazas: árboles en el borde y sueltos, faroles y bancos sobre los senderos, monumento o fuente en el medio,
    // juegos en un cuarto y aparatos, ping-pong o ajedrez en otro, canteros con flores, cestos y gente quieta
    function plaza(lot) {
      const P = lot.plaza, at2 = (du, dv) => [P.c[0] + P.u[0] * du + P.v[0] * dv, P.c[1] + P.u[1] * du + P.v[1] * dv];
      const pasto = (q) => { const l = W.lotAt(q[0], q[1]); return l && l.kind === "plaza"; }, sendero = (q) => { const l = W.lotAt(q[0], q[1]); return l && l.kind === "sendero"; };
      const hA = P.bA / 2 - 8.5, hB = P.bB / 2 - 8.5, rx2 = rx;
      // centro
      put(F.pz_monumento && rx2() < .55 ? "pz_monumento" : F.pz_fuente ? "pz_fuente" : "u_farol_doble", P.c[0], P.c[1], { noClaim: true, face: [0, -1] });   // el prócer mira al sur
      // árboles en el borde, cada 9 a 12 m, fuera de los senderos
      for (const [ax, len, fixed] of [[0, hA, hB], [0, hA, -hB], [1, hB, hA], [1, hB, -hA]])
        for (let t = -len + rx2.uni(1, 4); t < len; t += rx2.uni(9, 12)) { const q = ax ? at2(fixed, t) : at2(t, fixed); if (pasto(q)) {
          if (F.pz_jacaranda && rx2() < .3) put(rx2() < .6 ? "pz_jacaranda" : "pz_palo_borracho", q[0], q[1], { rad: 2 }); else arbol(q[0], q[1], rx2() < .5); } }
      // árboles sueltos en el pasto
      for (let k = 0, n = Math.round(P.bA * P.bB / 450); k < n; k++) { const q = at2(rx2.uni(-hA + 3, hA - 3), rx2.uni(-hB + 3, hB - 3)); if (pasto(q)) arbol(q[0], q[1], rx2() < .5); }
      // faroles y bancos a lo largo de los senderos (cruz y diagonales)
      const dirs = [[1, 0], [0, 1], [P.bA, P.bB], [P.bA, -P.bB]].map(([a, b]) => { const l = Math.hypot(a, b); return [a / l, b / l]; });
      for (const [a, b] of dirs) for (const sg of [1, -1]) for (let t = 10; t < Math.hypot(hA * a, hB * b) + 2; t += rx2.uni(12, 16)) {
        const side = rx2() < .5 ? 1 : -1, q0 = [a * t * sg, b * t * sg], off = 1.9;
        const qf = at2(q0[0] - b * off * side, q0[1] + a * off * side); if (pasto(qf)) put(F.u_farola_orn ? "u_farola_orn" : "u_farola", qf[0], qf[1]);
        const qb = at2(q0[0] + a * 3 * sg + b * off * side, q0[1] + b * 3 * sg - a * off * side); if (pasto(qb) && rx2() < .7) put(F.pz_banco ? (rx2() < .5 ? "pz_banco" : "u_banco") : "u_banco", qb[0], qb[1], { face: [-(qb[0] - at2(q0[0], q0[1])[0]), -(qb[1] - at2(q0[0], q0[1])[1])] });
        if (rx2() < .25) { const qc = at2(q0[0] - b * 2.4 * side, q0[1] + a * 2.4 * side); if (pasto(qc)) put("u_cesto", qc[0], qc[1]); }
      }
      // cuartos: juegos, aparatos y mesas, canteros con flores
      const cuartos = [[1, 1], [-1, 1], [1, -1], [-1, -1]].sort(() => rx2() - .5);
      const enCuarto = (cu, k, rad) => { for (let tries = 0; tries < 12; tries++) { const q = at2(cu[0] * rx2.uni(hA * .3, hA * .8), cu[1] * rx2.uni(hB * .3, hB * .8)); if (pasto(q) && claim(q[0], q[1], rad)) return q; } return null; };
      for (const n of ["pz_hamacas", "pz_tobogan", "pz_subibaja", "pz_calesita"]) { if (!F[n]) continue; const q = enCuarto(cuartos[0], n, n === "pz_calesita" ? 2.5 : 1.6); if (q) put(n, q[0], q[1], { noClaim: true }); }
      for (const n of ["pz_aparato", "pz_aparato", "pz_pingpong", "pz_ajedrez", "pz_bebedero"]) { if (!F[n]) continue; const q = enCuarto(cuartos[1], n, 1.4); if (q) put(n, q[0], q[1], { noClaim: true }); }
      for (let k = 0; k < 6; k++) { const n = rx2.pick(["pz_cantero", "plm_agapanto", "plm_lantana", "pl_boj", "plm_rosal", "plm_yuyos"]); if (!F[n]) continue; const q = enCuarto(cuartos[2 + (k & 1)], n, .9); if (q) put(n, q[0], q[1], { noClaim: true }); }
      // el pasto de la plaza: matas, trébol con flores, margaritas, manzanilla, hongos
      if (F.yy_mata) for (let k = 0, n = Math.round(P.bA * P.bB / 60); k < n; k++) { const q = at2(rz.uni(-hA + 1, hA - 1), rz.uni(-hB + 1, hB - 1));
        if (pasto(q)) put(rz.pick(["yy_cesped_margaritas", "yy_trebol_blanco", "yy_mata", "yy_manzanilla", "yy_trebol_blanco", "yy_hongos", "yy_vinagrillo"]), q[0], q[1], { rad: .2 }); }
      for (const n of ["c_palomas", "c_palomas", "c_perro", "c_perro_duerme", "c_gato"]) { if (!F[n] || rx2() > .7) continue; const q = at2(rx2.uni(-hA, hA), rx2.uni(-hB, hB)); if (n !== "c_perro" && (sendero(q) || pasto(q))) put(n, q[0], q[1], { noCollide: true }); }   // sin el perro parado (el sorteo queda igual)
      if (F.c_chori && rx2() < .6) { const q = at2(rx2.pick([-1, 1]) * (hA + 4), rx2.uni(-hB * .5, hB * .5)); put("c_chori", q[0], q[1]); }
      if (F.pz_glorieta && rx2() < .4) { const q = enCuarto(cuartos[2], "pz_glorieta", 3); if (q) put("pz_glorieta", q[0], q[1], { noClaim: true }); }
      for (let k = 0; k < Math.round(P.bA * P.bB / 900) * C.gente; k++) { const q = at2(rx2.uni(-hA, hA), rx2.uni(-hB, hB)); if (sendero(q) || pasto(q)) person(q[0], q[1], rx2() < .5); }
    }

    // ---- plaza del barrio real (polígono de OpenStreetMap, con sus senderos): árboles en el borde y sueltos, faroles y bancos
    // al costado de los senderos, juegos si es un patio de juegos (o a veces en una grande), monumento si es grande
    function plazaReal(lot) {
      const P = lot.plaza, at2 = (du, dv) => [P.c[0] + P.u[0] * du + P.v[0] * dv, P.c[1] + P.u[1] * du + P.v[1] * dv];
      const pasto = (q) => { const l = W.lotAt(q[0], q[1]); return l && l.id === lot.id; }, sendero = (q) => { const l = W.lotAt(q[0], q[1]); return l && l.kind === "sendero" && l.plaza === P; };
      const hA = P.bA / 2, hB = P.bB / 2, A = P.bA * P.bB, Q = lot.q;
      // borde: cada 8 a 12 m, 2,5 m hacia adentro
      for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 4) continue;
        const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
        for (let t = rx.uni(2, 5); t < L - 2; t += rx.uni(8, 12)) for (const sg of [1, -1]) { const q = [a[0] + ux * t - uy * 2.6 * sg, a[1] + uy * t + ux * 2.6 * sg];
          if (!pasto(q)) continue; if (F.pz_jacaranda && rx() < .25) put(rx() < .6 ? "pz_jacaranda" : "pz_palo_borracho", q[0], q[1], { rad: 2 }); else arbol(q[0], q[1], rx() < .5); break; } }
      for (let k = 0, n = Math.round(A / 380); k < n; k++) { const q = at2(rx.uni(-hA, hA), rx.uni(-hB, hB)); if (pasto(q)) arbol(q[0], q[1], rx() < .5); }
      // senderos: faroles y bancos al costado
      for (let k = 0, n = Math.round(A / 90); k < n; k++) { const q = at2(rx.uni(-hA, hA), rx.uni(-hB, hB)); if (!sendero(q)) continue;
        const ang = rx() * 6.283, o = [Math.cos(ang), Math.sin(ang)];
        for (const d of [1.7, 2.1]) { const qq = [q[0] + o[0] * d, q[1] + o[1] * d]; if (!pasto(qq)) continue;
          const nm = rx() < .35 ? (F.u_farola_orn ? "u_farola_orn" : "u_farola") : rx() < .8 ? (F.pz_banco && rx() < .5 ? "pz_banco" : "u_banco") : "u_cesto";
          put(nm, qq[0], qq[1], nm.includes("banco") ? { face: [-o[0], -o[1]] } : {}); break; } }
      if (A > 3500 && pasto(P.c) && (F.pz_monumento || F.pz_fuente)) put(F.pz_monumento && rx() < .5 ? "pz_monumento" : F.pz_fuente ? "pz_fuente" : "pz_monumento", P.c[0], P.c[1], { face: [0, -1] });
      // juegos
      if (P.juegos || (A > 2500 && rx() < .5)) for (const n of ["pz_hamacas", "pz_tobogan", "pz_subibaja", "pz_calesita", "pz_aparato"]) { if (!F[n] || rx() < .3) continue;
        for (let tries = 0; tries < 14; tries++) { const q = at2(rx.uni(-hA * .7, hA * .7), rx.uni(-hB * .7, hB * .7)); if (pasto(q) && claim(q[0], q[1], n === "pz_calesita" ? 2.5 : 1.6)) { put(n, q[0], q[1], { noClaim: true }); break; } } }
      // pasto, bichos y gente
      if (F.yy_mata) for (let k = 0, n = Math.round(A / 55); k < n; k++) { const q = at2(rz.uni(-hA, hA), rz.uni(-hB, hB));
        if (pasto(q)) put(rz.pick(["yy_cesped_margaritas", "yy_trebol_blanco", "yy_mata", "yy_manzanilla", "yy_trebol_blanco", "yy_hongos", "yy_vinagrillo", "yy_gramilla", "yy_llanten"]), q[0], q[1], { rad: .2 }); }
      for (const n of ["c_palomas", "c_palomas", "c_perro_duerme", "c_gato"]) { if (!F[n] || rx() > .6 || A < 900) continue; const q = at2(rx.uni(-hA, hA), rx.uni(-hB, hB)); if (sendero(q) || pasto(q)) put(n, q[0], q[1], { noCollide: true }); }
      for (let k = 0; k < Math.round(A / 700) * C.gente; k++) { const q = at2(rx.uni(-hA, hA), rx.uni(-hB, hB)); if (sendero(q) || pasto(q)) person(q[0], q[1], rx() < .5); }
    }
    // ---- cancha (de OpenStreetMap): arcos en las cabeceras, pelota, pibes jugando, y las líneas pintadas (en el juego, calcos finos)
    function cancha(lot) {
      const K2 = lot.cancha, at2 = (du, dv) => [K2.c[0] + K2.u[0] * du + K2.v[0] * dv, K2.c[1] + K2.u[1] * du + K2.v[1] * dv];
      const hA = K2.bA / 2 - .6, hB = K2.bB / 2 - .6, A = K2.bA * K2.bB;
      const lin = (a, b) => lineas.push([a[0], a[1], b[0], b[1]]);
      const rect = (u0, u1, v0, v1) => { const q = [at2(u0, v0), at2(u1, v0), at2(u1, v1), at2(u0, v1)]; for (let i = 0; i < 4; i++) lin(q[i], q[(i + 1) % 4]); };
      rect(-hA, hA, -hB, hB);
      if (K2.deporte === "soccer") {
        lin(at2(0, -hB), at2(0, hB));
        const rc = Math.min(3, hB * .35); for (let k = 0; k < 16; k++) lin(at2(rc * Math.cos(k * Math.PI / 8), rc * Math.sin(k * Math.PI / 8)), at2(rc * Math.cos((k + 1) * Math.PI / 8), rc * Math.sin((k + 1) * Math.PI / 8)));
        const ar = Math.min(5, hA * .2), aw = hB * .5; for (const sg of [1, -1]) rect(sg > 0 ? hA - ar : -hA, sg > 0 ? hA : -hA + ar, -aw, aw);
        if (F.b_arco) for (const sg of [1, -1]) { const q = at2(sg * (hA - .3), 0); put("b_arco", q[0], q[1], { noClaim: true, face: [-sg * K2.u[0], -sg * K2.u[1]] }); }
        if (F.b_pelota && rx() < .8) { const q = at2(rx.uni(-hA * .5, hA * .5), rx.uni(-hB * .5, hB * .5)); put("b_pelota", q[0], q[1], { noCollide: true }); }
      }
      for (let k = 0, n = Math.min(12, Math.round(A / 45)) * C.gente; k < n; k++) { const q = at2(rx.uni(-hA * .85, hA * .85), rx.uni(-hB * .85, hB * .85)); person(q[0], q[1], false); }
    }

    // ---- el borde del área jugable: sin paredón (el dueño, 13/11: «quitá los paredones de alrededor, y simplemente no permitimos que
    // salgan, mágicamente»). Afuera el mundo sigue igual (casas, veredas, calles), sin gente ni autos andando ni yuyos: la gente no
    // camina afuera (su flowfield no tiene costo ahí) y los autos dan la vuelta antes del borde (el de las calles). Los lotes que cruzan
    // el borde se arman como los demás

    // ---- las esquinas de la fuente (Parque Chas): el edificio copiado a mano, con la planta del lote; el café saca sus mesas
    function esquinaChas(lot) {
      const E = lot.chas, O = lot.o, u = lot.ux, n = lot.nOut, r2 = (v) => Math.round(v * 100) / 100;
      const poly = lot.q.map(p => [r2((p[0] - O[0]) * u[0] + (p[1] - O[1]) * u[1]), r2((p[0] - O[0]) * n[0] + (p[1] - O[1]) * n[1])]);
      addObj("chas", { t: "chas", tipo: E.tipo, p: E.pisos || 2, poly, rol: E.rol, cal: E.calles, cartelEn: E.cartelEn || "", cafe: E.cafe || "", a: aIdx(lot.phi), ...(E.generica ? { ml: 1 } : {}) }, lot, O[0], O[1], qa(lot.phi), null, lot.q.map(p => [p[0], p[1]]));
      const xs = lot.q.map(p => p[0]), ys = lot.q.map(p => p[1]);
      for (let x = Math.min(...xs); x < Math.max(...xs); x += .4) for (let y = Math.min(...ys); y < Math.max(...ys); y += .4) { const l = W.lotAt(x, y); if (l === lot) occ.add(Math.floor(x / OC) * 100000 + Math.floor(y / OC)); }
      // las mesas del café en la vereda, frente a su lado sobre la calle del café (y en la ochava)
      if (E.cafe && F.c_mesa_bar) for (let i = 0; i < lot.q.length; i++) { const rol = E.rol[i], calle = rol === "f1" ? E.calles[0] : rol === "f2" ? E.calles[1] : null;
        if (calle !== E.cafe && rol !== "o") continue; const a = lot.q[i], b = lot.q[(i + 1) % lot.q.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 2) continue;
        const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;   // afuera: a la derecha del lado
        for (let t = 1.4; t < L - 1; t += 2.3) put("c_mesa_bar", a[0] + ux * t + uy * 1.6, a[1] + uy * t - ux * 1.6, { rad: .7 }); }
    }
    // ---- casa de esquina con ochava (world.js arma el lote): tres rubros por rumbo, para que el catálogo no crezca de más.
    // Los bares y cafés sacan dos mesitas a la vereda de la ochava
    function esquinaLote(lot) {
      const E = lot.esquina, a = aIdx(lot.phi), rub = (a * 3 + E.rub % 3) % Houses.ESQ.length, c = E.c, S = lot.fw;
      const LP = (u, v) => [lot.o[0] + lot.ux[0] * u + lot.nOut[0] * v, lot.o[1] + lot.ux[1] * u + lot.nOut[1] * v];
      addObj("esquina", { t: "esquina", W: S, D: lot.ld, c, p: E.p, rub, a }, lot, lot.o[0], lot.o[1], qa(lot.phi), null, [LP(c, 0), LP(S, 0), LP(S, lot.ld), LP(0, lot.ld), LP(0, c)]);
      for (let u = .2; u < S; u += .4) for (let v = .2; v < lot.ld; v += .4) { const [x, y] = LP(u, v); occ.add(Math.floor(x / OC) * 100000 + Math.floor(y / OC)); }
      const nom = Houses.ESQ[rub][0];
      if ((nom === "BAR" || nom === "CAFE") && F.c_mesa_bar) for (const k of [-1, 1]) { const q = LP(-.9 + k * .9, -.9 - k * .9); put("c_mesa_bar", q[0], q[1], { rad: .7 }); }
      else if (nom === "ALMACEN" || nom === "KIOSCO" || nom === "VERDULERIA") { const q = LP(1.4, -1.1); put(nom === "VERDULERIA" && F.c_puesto_frutas ? "c_puesto_frutas" : "pizarra_0", q[0], q[1]); }
    }

    // ---- la fuente de la rotonda (Parque Chas: trencadís de los vecinos, 2016), con su colisionador
    for (const q of W.rotondas || []) put("pz_fuente", q[0], q[1], { noClaim: true });

    // ---- casas y tapiales
    for (const lot of W.lots) {
      if (lot.kind === "sendero") continue;
      if (lot.kind === "esquina") { esquinaLote(lot); continue; }
      if (lot.kind === "esquinaChas") { esquinaChas(lot); continue; }
      if (lot.kind === "plaza") { if (lot.plaza.real) plazaReal(lot); else plaza(lot); continue; }
      if (lot.kind === "cancha") { cancha(lot); continue; }
      if (lot.kind === "nada") continue;
      const phiQ = qa(lot.phi);
      const LP = (u, v) => [lot.o[0] + lot.ux[0] * u + lot.nOut[0] * v, lot.o[1] + lot.ux[1] * u + lot.nOut[1] * v];
      const rect = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => LP(u, v));
      if (lot.kind === "baldio") {
        if (lot.seg.type !== "pasillo") { const tk = r.pick(["tapia", "ladrillo", "alambre", "alambre"]), wq = Wb(lot.fw, 2);
          const o = LP((lot.fw - wq) / 2, 0); addObj("tapial", { t: "tapial", tk, W: wq, a: aIdx(lot.phi), s: 0 }, lot, o[0], o[1], phiQ, null, rect(0, lot.fw, 0, .25)); }
        const c = LP(lot.fw / 2, lot.ld / 2);
        if (r() < .5 * C.arboles) arbol(c[0], c[1], r() < .5);
        if (r() < .5) put("bolsas_" + r.int(0, 1), c[0] + r.uni(-2, 2), c[1] + r.uni(-2, 2));
        if (F.b_cartel_vende && rx() < .3) { const q = LP(rx.uni(1, lot.fw - 1), .6); put("b_cartel_vende", q[0], q[1]); }
        if (F.b_arco && lot.fw > 8 && lot.ld > 12 && rx() < .3) { const q = LP(lot.fw / 2, lot.ld * .7); put("b_arco", q[0], q[1], { noCollide: true }); const b = LP(lot.fw / 2 + rx.uni(-2, 2), lot.ld * .45); put("b_pelota", b[0], b[1], { noCollide: true }); }
        // basura y escombro en montones (bolsas, gomas, chapas, pallets, madera, un colchón, cajones, tambores, una garrafa, piedras): de
        // dos a cuatro donde hay yuyos; en los baldíos que son sólo basura (lot.basura, un tercio, sobre la tierra), de cinco a nueve
        // montones grandes. Lo sólido (cajones, tambores, gomas…) choca y hace sombra: es un GameObject (COLR). Y lo que crece: en los de
        // yuyos, arbustos, matas y de uno a tres árboles; en los de basura, algún yuyo entre la basura. Sale de la semilla del lote, no del
        // sorteo de lo demás (el árbol también: su especie, de rb)
        const rb = R3.rng(lot.seed ^ 0x6a09e667), area = lot.fw * lot.ld;
        { const nM = lot.basura ? rb.int(5, 9) : rb.int(2, 4);
          for (let m = 0; m < nM; m++) { const cm = LP(rb.uni(1.2, Math.max(1.3, lot.fw - 1.2)), rb.uni(1.5, Math.max(1.6, lot.ld - 1))), n = lot.basura ? rb.int(5, 10) : rb.int(3, 6);
            for (let k = 0; k < n; k++) put(rb.pick(BASURA), cm[0] + rb.uni(-1.8, 1.8), cm[1] + rb.uni(-1.3, 1.3), { rad: .15 }); } }   // (apilada: casi sin lugar propio)
        if (lot.basura) { for (let k = 0, n = Math.round(area / 6 * rb.uni(.6, 1.2)); k < n; k++) { const q = LP(rb.uni(.4, lot.fw - .4), rb.uni(.6, lot.ld - .4));
            put(rb.pick(["yy_pasto_seco", "yy_gramilla", "yy_mostacilla", "yy_cardo", "yy_brotes", "yy_ortiga"]), q[0], q[1], { rad: .2 }); }
          continue; }
        for (let k = 0, n = Math.min(3, Math.max(1, Math.round(area / 110 * rb.uni(.6, 1.4)))); k < n; k++) { const q = LP(rb.uni(1.5, Math.max(1.6, lot.fw - 1.5)), rb.uni(2, Math.max(2.1, lot.ld - 1.5)));
          if (W.dentro(q[0], q[1])) arbol(q[0], q[1], rb() < .5, Arboles.pick(rb, W.wealthAt(q[0], q[1]), W.estilo && W.estilo.arboles)); }
        for (let k = 0, n = Math.round(area / 9 * rb.uni(.7, 1.3)); k < n; k++) { const q = LP(rb.uni(.5, lot.fw - .5), rb.uni(.8, lot.ld - .5)); put(rb.pick(MATAS), q[0], q[1], { rad: .3 }); }
        // yuyos del baldío: matas altas y secas, cardos, ortigas, mostacilla
        if (F.yy_seco_alto) { const n = Math.round(lot.fw * lot.ld / 4.5 * rx.uni(.6, 1.2));
          for (let k = 0; k < n; k++) { const q = LP(rx.uni(.4, lot.fw - .4), rx.uni(.6, lot.ld - .4));
            put(rx.pick(["yy_seco_alto", "yy_seco_alto_b", "yy_mostacilla", "yy_mostacilla_b", "yy_avena", "yy_cardo", "yy_ortiga", "yy_ortiga_c", "yy_cola_zorro", "yy_pasto_seco", "yy_gramilla"]), q[0], q[1], { rad: .25 }); } }
        // y los grandes: hinojo, juncos, sorgo de Alepo, bardana, campanilla trepando, matas con bayas
        if (F.yy_hinojo) for (let k = 0, n = Math.round(lot.fw * lot.ld / 13 * rz.uni(.6, 1.3)); k < n; k++) { const q = LP(rz.uni(.6, lot.fw - .6), rz.uni(1, lot.ld - .6));
          put(rz.pick(["yy_hinojo", "yy_junco", "yy_sorgo", "yy_bardana", "yy_arbusto_bayas", "yy_campanilla_b", "yy_rastrera", "yy_mata_seca", "yy_pasto_largo", "yy_mata", "yy_verbena"]), q[0], q[1], { rad: .35 }); }
        continue;
      }
      // edificios: sólo en lotes hondos; si no entra, casa de dos plantas
      if ((lot.kind === "edificio" || lot.kind === "petit") && lot.ld < (lot.kind === "edificio" ? 14 : 11)) lot.kind = "casa2";
      if (lot.kind === "edificio" || lot.kind === "petit") {
        const ed = lot.kind === "edificio", D = ed ? (lot.ld > 20 ? 14 : 11) : 9, wq = Math.min(lot.fw, Wb(lot.fw, 2)), o = LP((lot.fw - wq) / 2, 0);
        const p = Math.min(Math.max(1, C.pisosMax || 2), ed ? (lot.w > .75 || lot.seg.type === "ave" ? r.pick([6, 8, 10]) : r.pick([4, 6])) : r.pick([2, 3]));   // tope de pisos
        addObj("house", { t: "casa", k: lot.kind, W: wq, D, a: aIdx(lot.phi), wb: 1, v: 0, p }, lot, o[0], o[1], phiQ, { u0: 0, uw: lot.fw, v0: 0 }, rect(0, lot.fw, 0, D));
        for (let u = .2; u < lot.fw; u += .4) for (let v = -.6; v < D + 1.5; v += .4) { const [x, y] = LP(u, v); occ.add(Math.floor(x / OC) * 100000 + Math.floor(y / OC)); }
        continue;
      }
      const deep = ["casa", "casa2", "obra", "negocio", "negocio_casa", "ph"].includes(lot.kind);
      let D = lot.kind === "chalet" ? 4.6 : lot.kind === "villa" ? Math.min(lot.ld - .4, r.uni(3.6, 5.5)) : deep ? Math.max(4.2, Math.min(lot.ld - 2.5, r.uni(6, 12))) : lot.kind === "galpon" ? Math.min(lot.ld - 1, r.uni(8, 14)) : 5;
      D = lot.kind === "villa" ? (D < 4.5 ? 4 : 5) : lot.kind === "galpon" ? (D < 11 ? 9 : 12) : Db(D, deep);
      if (lot.real) D = Math.min(lot.real.casa.D || 9, lot.ld - (lot.kind === "chalet" ? 4.6 : 2));   // una casa de verdad: su fondo
      const depthTot = (lot.kind === "chalet" ? 2.6 : 0) + D, step = lot.kind === "villa" ? 1.5 : 2, wq = lot.real ? Math.round(lot.fw * 10) / 10 : Math.min(lot.fw, Wb(lot.fw, step));
      const wb = lot.w < .45 ? 0 : 1, o = LP((lot.fw - wq) / 2, 0);
      // Barrio Coreano: los locales sobre Av. Carabobo tienen frente coreano (cartel en hangul)
      const co = (lot.kind === "negocio" || lot.kind === "negocio_casa") && lot.seg && /Carabobo/.test(lot.seg.nombre || "") ? { co: lot.seed % 8 }
        : lot.kind === "villa" && W.real && W.villaAt(lot.o[0], lot.o[1]) ? { al: 1 } : {};   // la 1-11-14: casillas de ladrillo de 2 a 4 pisos
      // techo de tejas en las casas de un barrio que las pide (estilo.tejas: la parte de las casas que las tiene); sale del lote
      if (W.estilo && W.estilo.tejas && (lot.kind === "casa" || lot.kind === "casa2") && (lot.seed % 1000) / 1000 < W.estilo.tejas) co.tj = 1;
      // un comercio con nombre de un barrio real (Pizzería Keops, Café Chas): su cartel y su rubro
      if (lot.cartel) { co.ct = lot.cartel; co.rb = lot.rubro; }
      if (lot.real) { co.hr = lot.real.smp; delete co.tj; }   // una casa de verdad: la arma su descripción (build3D)
      const oCasa = addObj("house", { t: "casa", k: lot.kind, W: wq, D, a: aIdx(lot.phi), wb, v: 0, ...co }, lot, o[0], o[1], phiQ, { u0: 0, uw: lot.fw, v0: 0 }, rect(0, lot.fw, 0, depthTot));
      const occRect = (u0, u1, v0, v1) => { for (let u = u0; u < u1; u += .4) for (let v = v0; v < v1; v += .4) { const [x, y] = LP(u, v); occ.add(Math.floor(x / OC) * 100000 + Math.floor(y / OC)); } };
      occRect(.2, lot.fw, -.6, depthTot + 1.5);
      let backV = 0, oFondo = null;
      // en lotes hondos casi siempre hay algo en el fondo (PH, otra casa, un galpón), como en las manzanas de Flores
      // (un barrio de la Capital tiene las manzanas llenas: estilo.fondos multiplica lo que se construye al fondo)
      const pBack = lot.real ? 0 : Math.min(.9, (lot.w < .3 ? .65 : lot.w < .55 ? .4 : .12) * C.fondoConstr * ((W.estilo && W.estilo.fondos) || 1)), hondo = lot.ld - depthTot > 22;
      if (lot.kind !== "villa" && lot.ld - depthTot > 8 && (r() < pBack || (hondo && !lot.real && rx() < .75))) {
        const bw = Wb(Math.min(lot.fw, r.uni(4, lot.fw)), 2), bu = r() < .5 ? 0 : lot.fw - bw, bd = Math.min(lot.ld - depthTot - 4, r.uni(3.8, 5.5)) < 4.6 ? 4 : 5, bv = lot.ld - bd - .3;
        const k2 = r.pick(lot.w < .3 ? ["obra", "villa", "casa"] : ["casa", "casa", "obra"]), [bx, by] = LP(bu, bv);
        oFondo = addObj("house", { t: "casa", k: k2, W: bw, D: bd, a: aIdx(lot.phi), wb: Math.min(1, wb), v: 0 }, lot, bx, by, phiQ, { u0: bu, uw: bw, v0: bv }, rect(bu, bu + bw, bv, bv + bd), { back: true });
        occRect(bu, bu + bw, bv - .6, bv + bd + .5); backV = bv;
      }
      // el patio y el jardín del fondo (el dueño, 13/11: «muchas veces hay una parte de patio, de cerámicos o algo así, pero cada casa
      // diferente, y una parte de jardín, con plantas»): las baldosas pegadas a la casa, de un material de su semilla (el exportador las
      // alinea con la casa), y detrás el jardín: pasto, tierra en lo pobre, yuyos si el fondo está abandonado (el estilo de abajo, la
      // misma tirada). A veces todo patio, más en lo pobre. Las plantas de tierra van en el jardín; en el patio, en maceta (duro)
      if (lot.kind !== "villa") { const rp = R3.rng(lot.seed ^ 0x6a09e667), w = lot.w, q0 = R3.rng(lot.seed ^ 0x7c3aed11)();
        const pL = w > .6 ? .5 : w > .35 ? .28 : .1, pA = w < .3 ? .35 : w < .55 ? .15 : .04;
        lot.piso = pickW(rp, w < .3 ? [["cem", 4], ["roja", 2], ["gris", 1], ["tierra", 3]] : w < .6 ? [["roja", 4], ["calcareo", 2], ["ceramico", 2], ["cem", 2], ["gris", 2], ["ladrillo", 1]]
          : [["calcareo", 3], ["ceramico", 3], ["roja", 3], ["ladrillo", 2], ["gris", 1]]);
        lot.jardin = q0 >= pL && q0 < pL + pA ? "yuyo" : w < .3 && rp() < .6 ? "tierra" : "pasto";
        lot.patioV = rp() < (w < .3 ? .3 : .12) ? lot.ld : depthTot + Math.min(Math.max(0, (backV || lot.ld) - depthTot), rp.uni(2.5, 6.5)); }
      if ((backV || lot.ld) - depthTot > 3.5) { const fin = (backV || lot.ld) - .8, cerca = Math.min(fin, depthTot + 9);
        // lo del patio cerca de la casa (no perdido en el fondo de un lote de 50 m); la parrilla contra una medianera. Mismas tiradas que antes
        const pp = () => LP(r.uni(.8, lot.fw - .8), r.uni(depthTot + 2.2, cerca)), ppLado = () => { const iz = r() < .5; return LP(iz ? .7 : lot.fw - .7, r.uni(depthTot + 1.8, Math.min(fin, depthTot + 5))); };
        const ppLejos = () => LP(r.uni(.8, lot.fw - .8), r.uni(depthTot + 2.2, fin));
        if (r() < .3 * C.arboles) { const p = ppLejos(); arbol(p[0], p[1], r() < .5); }
        if (F.b_tendedero && rx() < (lot.w < .5 ? .45 : .2)) put("b_tendedero", ...pp());
        if (F.k_cucha && rx() < .18) put("k_cucha", ...ppLado());
        if (F.k_pelopincho && lot.w > .2 && lot.w < .7 && rx() < .1) put("k_pelopincho", ...pp());
        if (F.b_mesa_patio && rx() < (lot.w < .55 ? .18 : .06)) put("b_mesa_patio", ...pp());
        if (F.b_autito && lot.w < .5 && rx() < .2) put(rx.pick(["b_autito", "b_pelota", "b_perro_bebe", "b_tacho_azul", "b_sombrilla"]), ...pp());
        if (F.plm_rosal && rx() < Math.min(.95, .35 * PL)) put(rx.pick(lot.w < .3 ? ["plm_tomates", "plm_yuyos", "pl_cubierta", "plm_santarita", "plm_lantana", "plm_romero", "plm_banano", "pl_palmera", "pl_suculentas"] : ["plm_rosal", "plm_jazmin", "pl_hortensia", "plm_agapanto", "plm_santarita", "plm_lantana", "plm_romero", "pl_limonero", "plm_pindo", "pl_hibisco", "plm_strelitzia", "plm_banano", "plm_plumbago", "plm_cortadera", "pl_gomero"]), ...pp());
        if (F.plm_rosal && PL > 1 && rx() < .3 * (PL - 1)) put(rx.pick(["plm_agapanto", "pl_hortensia", "plm_lantana", "plm_jazmin", "pl_limonero", "plm_formio", "pl_malvon", "plm_santarita", "plm_banano", "pl_hibisco", "plm_strelitzia", "pl_monstera"]), ...pp());
        if ((lot.kind === "villa" || lot.w < .25) && rx() < .5) put(rx.pick(["u_tanque", "chapas", "gomas", "parrilla_tambor", "silla", "antena", "garrafa"]), ...ppLado());
        if (r() < .2) put("parrilla", ...ppLado()); if (lot.w > .3 && r() < .1) put("pileta", ...pp());
        // el fondo con pasto (el piso lo pinta desde los 13 m): matas, trébol, margaritas, algún hongo después de la lluvia
        if (F.yy_mata && fin > 14) for (let k = 0, n = rz.int(1, 4); k < n; k++) { const q = LP(rz.uni(.6, lot.fw - .6), rz.uni(13.5, fin));
          put(lot.w < .3 ? rz.pick(["yy_mata_seca", "yy_pasto_largo", "yy_rastrera", "yy_vinagrillo"]) : rz.pick(["yy_cesped_margaritas", "yy_trebol_blanco", "yy_mata", "yy_manzanilla", "yy_hongos", "yy_vinagrillo"]), q[0], q[1], { rad: .2 }); } if (r() < .08 * C.gente) { const p = pp(); person(p[0], p[1], true); }
        // el estilo del fondo (el dueño, 12/11), de su semilla (no del sorteo de lo demás): un jardín lindo (plantas lindas a lo largo de
        // las medianeras, un árbol, sillas, ropa colgada), abandonado (yuyos crecidos, basura, escombro) o el de siempre. Más lindos en lo
        // rico, más abandonados en lo pobre
        const rj = R3.rng(lot.seed ^ 0x7c3aed11), pLindo = lot.w > .6 ? .5 : lot.w > .35 ? .28 : .1, pAband = lot.w < .3 ? .35 : lot.w < .55 ? .15 : .04, qe = rj();
        const ppj = (v0) => LP(rj.uni(.8, lot.fw - .8), rj.uni(v0, fin));
        if (qe < pLindo && fin - depthTot > 4) {
          for (const u of [.6, lot.fw - .6]) for (let v = depthTot + 1.6; v < fin; v += rj.uni(1.1, 1.7)) { const q = LP(u, v); put(rj.pick(LINDAS), q[0], q[1], { rad: .3 }); }
          if (rj() < .7 * C.arboles) { const q = ppj(depthTot + 4); arbol(q[0], q[1], rj() < .5, Arboles.pick(rj, lot.w, W.estilo && W.estilo.arboles)); }
          if (F.silla) { const c = ppj(depthTot + 2); for (let k = 0, n = rj.int(2, 3); k < n; k++) put("silla", c[0] + rj.uni(-1, 1), c[1] + rj.uni(-.6, .6), { rad: .25, flip: rj() < .5 }); }
          if (F.b_tendedero && rj() < .6) put("b_tendedero", ...ppj(depthTot + 2));
          if (F.yy_cesped_margaritas) for (let k = 0, n = rj.int(2, 5); k < n; k++) put(rj.pick(["yy_cesped_margaritas", "yy_trebol_blanco", "yy_manzanilla"]), ...ppj(depthTot + 1.5), { rad: .2 });
        } else if (qe < pLindo + pAband && fin - depthTot > 3) {
          const area = lot.fw * (fin - depthTot);
          for (let k = 0, n = Math.round(area / 5 * rj.uni(.7, 1.2)); k < n; k++) put(rj.pick(["yy_seco_alto", "yy_seco_alto_b", "yy_mostacilla", "yy_avena", "yy_cardo", "yy_ortiga", "yy_cola_zorro", "yy_pasto_seco", "yy_hinojo", "yy_sorgo"]), ...ppj(depthTot + 1.2), { rad: .25 });
          for (let m = 0, nM = rj.int(1, 2); m < nM; m++) { const c = ppj(depthTot + 2); for (let k = 0, n = rj.int(3, 6); k < n; k++) put(rj.pick(BASURA), c[0] + rj.uni(-1.3, 1.3), c[1] + rj.uni(-.9, .9), { rad: .15 }); }
          for (let k = 0, n = rj.int(1, 3); k < n; k++) put(rj.pick(MATAS), ...ppj(depthTot + 2), { rad: .3 });
        } }
      // las paredes del patio van después del recorte del catálogo (más abajo), con la casa que quedó
      if (lot.kind !== "villa") patiosLotes.push({ lot, LP, phiQ, casa: oCasa, atras: oFondo, backV });
      const s = lot.seg, side = lot.side, mid = (lot.o[0] - s.a[0]) * s.dir[0] + (lot.o[1] - s.a[1]) * s.dir[1] + (side === 1 ? lot.fw / 2 : -lot.fw / 2);
      if (s.sw > 1) {
        const near = (dd) => at(s, mid + r.uni(-lot.fw / 3, lot.fw / 3), side * (s.hw + s.sw - dd));
        const nearX = (dd, du = 0) => at(s, mid + du, side * (s.hw + s.sw - dd));      // con rx: no corre el sorteo de las casas
        if ((lot.kind === "negocio" || lot.kind === "negocio_casa") && r() < .6) put("pizarra_" + r.int(0, 2), ...near(.9));
        if (lot.kind === "obra" && r() < .5) put("obra_material", ...near(1.1));
        // Barrio Coreano: carteles de pie, pizarras, tinajas de kimchi, cajones de repollo (todo con rx: no corre lo demás)
        if (co.co != null && F.k_co_letrero) {
          const tipo = Houses.CO[co.co % Houses.CO.length], du = () => rx.uni(-lot.fw / 3, lot.fw / 3);
          const cosas = tipo === "restaurante" ? ["k_co_letrero", "k_co_pizarra", "k_co_luz"] : tipo === "mercado" || tipo === "almacen" ? ["k_co_banner", "k_co_onggi", "k_co_repollos", "k_co_luz"]
            : tipo === "karaoke" ? ["k_co_luz", "k_co_letrero"] : ["k_co_luz", "k_co_banner", "k_co_pizarra"];
          const prueba = (n, a, b) => { for (let k = 0; k < 5; k++) if (put(n, ...nearX(rx.uni(a, b), du()))) return; };
          if (rx() < .9) prueba(rx.pick(cosas), .7, 1.1);
          if (rx() < .5) prueba(rx.pick(cosas), s.sw - .7, s.sw - .45);
          if (F.k_co_corona && rx() < .07) put("k_co_corona", ...nearX(.8, du()));
          if (F.k_co_carrito && tipo !== "iglesia" && rx() < .08) put("k_co_carrito", ...nearX(s.sw - .9, du()), { face: [-s.n[0] * side, -s.n[1] * side] });
        }
        if (r() < (lot.w < .3 ? .05 : .14)) put("canasto_" + r.int(0, 2), ...near(.45), { noClaim: true });   // pegado al frente: la casa ya reservó esa franja
        // plantas en macetas contra el frente (más en zonas ricas) y alguna Santa Rita
        if (F.pl_malvon && rx() < Math.min(.95, (.22 + .4 * lot.w) * PL)) { const n = 1 + (rx() < Math.min(.9, .4 * PL)) + (rx() < .2 * lot.w * PL) + (PL > 1.4 && rx() < .3 * (PL - 1));
          const POT = lot.kind === "villa" || lot.w < .25 ? ["pl_balde", "pl_botellas", "pl_aloe", "pl_malvon", "pl_cactus", "plm_yuyos", "pl_potus", "pl_cubierta", "plm_tomates", "pl_balde", "pl_begonias", "pl_suculentas", "pl_palmera", "pl_coleo"]
            : lot.w > .6 ? ["pl_hortensia", "pl_malvon", "pl_sansevieria", "plm_jazmin", "plm_rosal", "pl_boj", "pl_calas", "pl_limonero", "pl_ficus", "pl_helecho", "pl_lavanda", "plm_yuca", "pl_monstera", "pl_gomero", "pl_azalea", "pl_hibisco", "pl_jardinera"]
            : ["pl_malvon", "pl_potus", "pl_aloe", "pl_cactus", "pl_sansevieria", "pl_hortensia", "plm_rosal", "pl_clivia", "pl_helecho", "pl_calas", "pl_malvon", "pl_jardinera", "pl_coleo", "pl_azalea", "pl_begonias", "pl_monstera"];
          const u0 = rx.uni(-lot.fw / 3, lot.fw / 3 - .5 * n);           // en fila, pegadas al frente
          for (let k = 0; k < n; k++) put(rx.pick(POT), ...nearX(rx.uni(.22, .36), u0 + k * rx.uni(.42, .6)), { noClaim: true }); }
        // el café y la pizzería con nombre sacan sus mesitas a la vereda
        if (lot.cartel && F.c_mesa_bar && s.sw >= 1.8) for (const du of [-lot.fw / 3, 0, lot.fw / 3]) put("c_mesa_bar", ...nearX(Math.min(1.7, s.sw - .6), du), { rad: .7 });
        // vida en la vereda: mesas de bar frente a los negocios, motos y bicis estacionadas, perros y gatos
        if (F.c_mesa_bar && (lot.kind === "negocio" || lot.kind === "negocio_casa") && s.sw >= 2.6 && rx() < .3) put("c_mesa_bar", ...nearX(rx.uni(1.5, 1.8), rx.uni(-lot.fw / 4, lot.fw / 4)), { rad: .75 });
        if (F.c_moto && rx() < (lot.kind === "negocio" ? .12 : .04)) put(rx() < .6 ? "c_moto" : "c_bici", ...nearX(rx.uni(1.05, 1.3), rx.uni(-lot.fw / 3, lot.fw / 3)), { rad: .4 });
        if (F.c_perro && rx() < (lot.w < .35 ? .07 : .025)) put(rx.pick(["c_gato", "c_perro_duerme", "c_perro_duerme", "c_gato"]), ...nearX(rx.uni(.95, 1.5), rx.uni(-lot.fw / 3, lot.fw / 3)), { noCollide: true, rad: .25 });
        // kioscos y almacenes: heladera de bebidas, cajones de envases, sillas apiladas, pizarra de helados
        if (F.k_heladera && (lot.kind === "negocio" || lot.kind === "negocio_casa") && rx() < .35) put(rx.pick(["k_heladera", "k_cajones_botellas", "k_cajones_botellas", "k_sillas_pila", "k_pizarra_helado"]), ...nearX(rx.uni(1.05, 1.3), rx.uni(-lot.fw / 3, lot.fw / 3)), { rad: .3 });
        // devoción popular: el Gauchito Gil (rojo) y la Virgen, en las esquinas y frentes de los barrios pobres
        if (F.k_gauchito && lot.w < .45 && rx() < .025) put(rx() < .6 ? "k_gauchito" : "k_virgen", ...nearX(rx.uni(1.1, 1.4), rx.uni(-lot.fw / 3, lot.fw / 3)), { rad: .5 });
        if (F.k_tele && lot.w < .4 && rx() < .03) put(rx() < .5 ? "k_tele" : "k_colchon", ...nearX(rx.uni(1.05, 1.3), rx.uni(-lot.fw / 3, lot.fw / 3)), { rad: .35 });
        // vecinos en la vereda (la abuela barriendo, el abuelo con el mate) y cosas de los barrios pobres
        if (F.b_viejo_mate && lot.kind !== "galpon" && rx() < .035) put(rx() < .5 ? "b_viejo_mate" : "b_mujer_barre", ...nearX(rx.uni(1.05, 1.3), rx.uni(-lot.fw / 3, lot.fw / 3)), { rad: .35 });
        if (F.b_jaula && lot.w < .6 && rx() < .04) put("b_jaula", ...nearX(.22, rx.uni(-lot.fw / 3, lot.fw / 3)), { noClaim: true });
        if (F.b_pallets && (lot.kind === "villa" || lot.w < .25) && rx() < .15) put(rx.pick(["b_pallets", "b_tacho_azul", "b_bolsones", "b_chango_vacio", "b_bolsones"]), ...nearX(rx.uni(1.05, 1.4), rx.uni(-lot.fw / 3, lot.fw / 3)), { rad: .4 });
        if (F.c_volquete && lot.kind === "obra" && rx() < .5) { const q = at(s, mid, side * (s.hw - 1.4)), c = W.classify(q[0], q[1]); if (c && c.k === "road") put("c_volquete", q[0], q[1], { face: [s.dir[0], s.dir[1]] }); }
        if (F.plm_santarita && lot.w > .35 && rx() < .06 * PL) put("plm_santarita", ...nearX(.5, rx.uni(-lot.fw / 3, lot.fw / 3)), { noClaim: true });
        if ((lot.kind === "villa" || lot.w < .22) && rx() < .3) put(rx.pick(["garrafa", "silla", "cajones", "gomas", "chapas", "parrilla_tambor", "carro_cartonero", "chango", "silla"]), ...nearX(rx.uni(.9, 1.3), rx.uni(-lot.fw / 3, lot.fw / 3)));
        if (r() < .04) put(r.pick(["u_tablero", "u_caja_bsas"]), ...near(.4));
      }
    }
    // ---- lo que queda entre lotes (en la Capital se pinta de patio: exportar.js): donde toca la vereda, una pared a lo largo de ella,
    // así desde la calle la manzana está cerrada (casas o paredes) y lo de adentro no parece vereda (el dueño, 13/11). Una medianera
    // lisa (sin los pilares del tapial: eran 4 piezas por metro) marcada ve: va en las columnas finas de las paredes de las casas (al
    // lado camina gente) y lleva más pintadas. No en una franja angosta entre el frente de una casa y la vereda (taparía la fachada).
    // En tramos de hasta 8 m, cada uno centrado en la línea (el rumbo va de a 7,5°: más largo, se abría de la vereda)
    if (W.pasto < .5) { const cl = {}, PASO = .5, MAXL = 8; let k = 0;
      const sobra = (q) => { if (W.lotAt(q[0], q[1]) || !W.dentro(q[0], q[1]) || W.wealthAt(q[0], q[1]) < .3) return false; W.classifyInto(q[0], q[1], cl); return cl.k === 0; };
      const tramo = (s, side, t0, t1) => { const L = t1 - t0; if (L < 1.5) return; const n = Math.ceil(L / MAXL);
        for (let i = 0; i < n; i++) { const a0 = t0 + L * i / n, a1 = t0 + L * (i + 1) / n, Lq = Math.round((a1 - a0) * 2) / 2; if (Lq < 1) continue;
          const phi = Math.atan2(-side * s.n[0], side * s.n[1]), dq = [Math.cos(phi), Math.sin(phi)], nq = [-dq[1], dq[0]];   // (al ángulo exacto de la calle)   // x a lo largo, y hacia adentro
          const c = at(s, (a0 + a1) / 2, side * (s.hw + s.sw + .05)), sx = c[0] - dq[0] * Lq / 2, sy = c[1] - dq[1] * Lq / 2;
          const rq = R3.rng((Math.imul(Math.round(c[0] * 7), 73856093) ^ Math.imul(Math.round(c[1] * 7), 19349663)) >>> 0), w = W.wealthAt(c[0], c[1]);
          const tk = pickW(rq, w < .45 ? [["tapia", 3], ["ladrillo", 3]] : [["tapia", 5], ["ladrillo", 2]]);
          addObj("tapial", { t: "medianera", tk, W: Lq, a: aIdx(phi), ph: phD(phi), s: k++ % 3, ve: 1 }, null, sx, sy, phi, null,
            [[sx, sy], [sx + dq[0] * Lq, sy + dq[1] * Lq], [sx + dq[0] * Lq + nq[0] * .25, sy + dq[1] * Lq + nq[1] * .25], [sx + nq[0] * .25, sy + nq[1] * .25]]);
          for (let u = 0; u <= Lq; u += .4) claim(sx + dq[0] * u + nq[0] * .1, sy + dq[1] * u + nq[1] * .1, .25); } };
      for (const s of W.segs) { if (!(s.sw > 0)) continue;
        for (const side of [1, -1]) { let t0 = null;
          for (let t = 0; t <= s.len; t += PASO) { const ok = sobra(at(s, t, side * (s.hw + s.sw + .4))) && sobra(at(s, t, side * (s.hw + s.sw + 3.5)));
            if (ok && t0 == null) t0 = t;
            if (t0 != null && (!ok || t + PASO > s.len)) { tramo(s, side, t0, ok ? t : t - PASO); t0 = null; } } } } }
    // ---- veredas: árboles, gente, faroles, postes con cables
    // cables: curvas 3D partidas en tramos rectos [x0, y0, z0, x1, y1, z1, estilo] (estilo: 0 de luz, 1 de teléfono o tele, 2
    // bajada a una casa, 3 rienda al piso), un tramo cada 2,5 m o menos. Sorteo aparte (rc), así lo demás del barrio no cambia
    const rc = R3.rng(SEED ^ 0x632be5ab), lineas_ = [], rv = R3.rng(SEED ^ 0x1f83d9ab), CAZ = .9, pitGrid = new Map();   // rv: los yuyos de la vereda rota; CAZ: el centro de una cazuela, desde el cordón
    const curva = (a, b, sag, estilo) => { const n = Math.max(3, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.5)); let prev = a;
      for (let i = 1; i <= n; i++) { const t = i / n, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t - sag * 4 * t * (1 - t)];
        cables.push([prev[0], prev[1], prev[2], q[0], q[1], q[2], estilo]); prev = q; } };
    // la línea entre dos postes: los tres de luz de la cruceta y los dos de teléfono y tele, más gruesos y más combados
    const tendido = (A, B) => { for (let k = 0; k < 3; k++) curva(A.luz[k], B.luz[k], .9 + k * .17, 0); for (let k = 0; k < 2; k++) curva(A.tel[k], B.tel[k], 1.5 + k * .35 + rc() * .3, 1); };
    const SIN_CASA = new Set(["baldio", "plaza", "cancha", "nada", "sendero", "esquinaChas"]);
    // un barrio real con censo de arbolado (Parque Chas, GCBA 2017-2018): cada árbol de vereda donde está y de su especie, en
    // la vereda del tramo más cercano, sobre el cordón. Las calles se corrieron al encajarlas en los rumbos y los árboles con
    // ellas (osm_real.py); queda menos de un par de metros, que se absorbe acá
    const reales = new Map();
    if (W.arbolesReales) { const { especies, lista } = W.arbolesReales;
      for (const [x, y, e] of lista) { let best = null, bd = 4;
        for (const s of W.near(x, y)) { if (s.type === "pasillo") continue; const dx = x - s.a[0], dy = y - s.a[1], t = dx * s.dir[0] + dy * s.dir[1]; if (t < 1 || t > s.len - 1) continue;
          const off = dx * s.n[0] + dy * s.n[1], d = Math.abs(Math.abs(off) - (s.hw + .55)); if (d < bd) { bd = d; best = { s, t, side: off < 0 ? 1 : 0 }; } }
        if (!best) continue; let L = reales.get(best.s); if (!L) reales.set(best.s, L = [[], []]); L[best.side].push([best.t, especies[e]]); } }
    for (const s of W.segs) {
      if (s.type === "pasillo") { for (let t = r.uni(2, 8); t < s.len; t += r.uni(6, 14)) if (r() < .12 * C.gente) { const p = at(s, t, r.uni(-.4, .4)); person(p[0], p[1], false); } continue; }
      const crossNear = (t) => s.cross.some(c => Math.abs(t - c) < 3);
      // una cazuela (el cuadrado de tierra de un árbol, pegado al cordón: lo único sin baldosa en una vereda porteña) y lo que crece en
      // ella: lo que plantan los vecinos, yuyos si nadie la cuida, o la tierra pelada. Sale del lugar, no del sorteo. Alrededor del
      // árbol la vereda está más rota: la levantan las raíces
      const cazuela = (side, t, conArbol) => { const p = at(s, t, side * (s.hw + CAZ)), h = (Math.imul(Math.round(p[0] * 10), 73856093) ^ Math.imul(Math.round(p[1] * 10), 19349663) ^ SEED) >>> 0, rk = R3.rng(h);
        const tipo = s.w < .3 ? rk.pick([2, 3, 3]) : rk.pick([1, 1, 2, 2, 3]), q = rk(), linda = Math.min(.85, (.15 + .35 * s.w) * PL), plantada = !conArbol || q < linda, yuyos = !plantada && q < linda + .75 * (1.05 - s.w);
        pits.push({ x: p[0], y: p[1], ang: Math.atan2(s.dir[1], s.dir[0]), tipo, pasto: plantada || yuyos });
        const gi = Math.floor(p[0] / 2), gj = Math.floor(p[1] / 2), k = gi + "," + gj; if (!pitGrid.has(k)) pitGrid.set(k, []); pitGrid.get(k).push(pits[pits.length - 1]);
        // (su lugar queda tomado: ni un farol ni un banco van adentro)
        for (let u = -.6; u <= .61; u += .3) for (let v = -.6; v <= .61; v += .3) { const c = at(s, t + u, side * (s.hw + CAZ + v)); occ.add(Math.floor(c[0] / OC) * 100000 + Math.floor(c[1] / OC)); }
        const L = s.rota[side]; if (conArbol) for (let i = Math.max(0, Math.round(t) - 2); i < Math.min(L.length, Math.round(t) + 2); i++) L[i] = L[i] * 1.5;
        if (!F.yy_diente_leon) return;
        const lista = !plantada ? ["yy_diente_leon", "yy_trebol", "yy_llanten", "yy_gramilla", "yy_brotes", "yy_pasto_seco", "yy_mata", "yy_ortiga_b"]
          : s.w > .5 ? ["plm_lantana", "plm_lantana", "plm_agapanto", "yy_verbena", "yy_manzanilla", "yy_trebol_blanco"] : s.w > .28 ? ["plm_lantana", "plm_agapanto", "yy_verbena", "yy_mata", "yy_trebol", "yy_manzanilla"] : ["plm_yuyos", "yy_mata", "yy_gramilla", "yy_trebol", "plm_lantana"];
        // alrededor del tronco, en las cuatro puntas de la cazuela
        const puntas = [[-.38, -.3], [.38, -.3], [-.38, .34], [.38, .34]], n = plantada ? rk.int(2, 4) : yuyos ? rk.int(1, 3) : 0, desde = rk.int(0, 3);
        for (let i = 0; i < n; i++) { const [u, v] = puntas[(desde + i) % 4], c = at(s, t + u + rk.uni(-.1, .1), side * (s.hw + CAZ + v + rk.uni(-.08, .08))); put(rk.pick(lista), c[0], c[1], { noClaim: true }); } };
      // ¿hay otra cazuela a menos de 3 m?
      const hayCazuela = (p) => { const gi = Math.floor(p[0] / 2), gj = Math.floor(p[1] / 2); for (let i = gi - 2; i <= gi + 2; i++) for (let j = gj - 2; j <= gj + 2; j++) for (const q of pitGrid.get(i + "," + j) || []) if ((q.x - p[0]) ** 2 + (q.y - p[1]) ** 2 < 9) return true; return false; };
      // un árbol de vereda en t, en su cazuela (sin cazuela donde la vereda es de tierra); esp: la especie (del censo), si no, la del lugar
      const plantar = (side, t, esp) => {
        const p = at(s, t, side * (s.hw + CAZ));
        let av; const c = W.classify(p[0], p[1]); if (!c || c.k !== "walk" || c.s !== s) return;
        if (esp === "palo_borracho") { put("pz_palo_borracho", p[0], p[1], { rad: 1.2 }); return; }
        const tipo = esp ? esp + "_" + (Math.abs(Math.imul(Math.round(p[0] * 10), 0x2c1b3c6d) ^ Math.imul(Math.round(p[1] * 10), 0x297a2d39)) % 3) : null;
        if ((av = arbol(p[0], p[1], r() < .5, tipo)) && calTronco(av, s) && s.mat !== "tierra" && s.veredaLado[side] !== "tierra") cazuela(side, t, true); };
      for (const side of [1, -1]) {
        // (en una cuadra real, cada árbol se corre como los lotes: sigue delante de su casa)
        if (reales.size) { const L = reales.get(s), M = s.mapaReal && s.mapaReal[side], mv = (t) => M ? Math.max(1, Math.min(s.len - 1, M.t0 + (t - M.sF) * M.k)) : t;
          if (L) for (const [t, esp] of L[side > 0 ? 0 : 1]) if (!crossNear(mv(t))) plantar(side, mv(t), esp); }
        else if (s.sw >= 2.2) for (let t = r.uni(3, 9); t < s.len - 3; t += r.uni(7, 13)) {
          if (crossNear(t) || r() > (.3 + .55 * s.w) * C.arboles) continue; plantar(side, t, null); }
        // cazuelas sin árbol (se secó y quedaron las plantas de los vecinos); donde la vereda es de tierra, las plantas van en la tierra
        if (F.plm_agapanto && s.sw >= 1.6) for (let t = rx.uni(2, 8); t < s.len - 2; t += rx.uni(5, 13)) {
          if (crossNear(t) || rx() > Math.min(.95, (.35 + .3 * s.w) * PL)) continue; const p = at(s, t, side * (s.hw + CAZ)), c = W.classify(p[0], p[1]); if (!c || c.k !== "walk" || c.s !== s) continue;
          if (s.mat !== "tierra" && s.veredaLado[side] !== "tierra") { if (rx() < .16 && s.sw >= 2.2 && !hayCazuela(p) && claim(p[0], p[1], .5)) cazuela(side, t, false); continue; }
          put(rx() < .06 ? "pl_jaula" : rx.pick(s.w > .55 ? ["plm_agapanto", "pl_boj", "plm_agapanto", "plm_jazmin", "plm_formio", "pl_lavanda", "plm_lantana", "plm_strelitzia", "plm_plumbago", "plm_cortadera"] : s.w < .3 ? ["plm_yuyos", "plm_yuyos", "plm_agapanto", "yy_seco_alto", "yy_mostacilla"] : ["plm_agapanto", "plm_yuyos", "pl_boj", "plm_romero", "plm_lantana", "plm_plumbago", "plm_cortadera"]), p[0], p[1]); }
        // yuyos que salen solos: junto al cordón y contra las paredes, nunca en medio de la vereda (más en los barrios pobres y en las
        // calles de tierra). Un solo sorteo para el lugar (q), como antes: así lo demás del barrio no cambia
        if (F.yy_diente_leon && s.sw >= 1) { const dens = (s.mat === "tierra" ? 1.6 : s.mat === "roto" ? 1 : .45) * (1.3 - s.w);
          for (let t = rx.uni(.5, 4); t < s.len - .5; t += rx.uni(1.5, 5) / Math.max(.15, dens)) {
            if (crossNear(t)) continue; const where = rx(), q = rx();
            const off = where < .5 ? s.hw + .08 + .22 * q : where < .8 ? (q < .5 ? s.hw + .08 + .44 * q : s.hw + s.sw - .1 - .5 * (q - .5)) : s.hw + s.sw - .1 - .25 * q;
            const p = at(s, t, side * off), c = W.classify(p[0], p[1]); if (!c || c.k !== "walk") continue;
            put(where < .8 ? rx.pick(["yy_diente_leon", "yy_diente_leon_b", "yy_trebol", "yy_llanten", "yy_brotes", "yy_gramilla", "yy_grieta", "yy_pasto_seco", "yy_musgo"])
              : rx.pick(["yy_ortiga", "yy_ortiga_b", "yy_cola_zorro", "yy_avena", "yy_diente_leon", "yy_cardo", "yy_mostacilla"]), p[0], p[1], { rad: .12 }); } }
        // yuyos nuevos en la vereda: junto al cordón y contra las paredes, más en los barrios pobres y en las calles de tierra
        if (F.yy_mata && s.sw >= 1) { const dens = (s.mat === "tierra" ? 1.4 : s.mat === "roto" ? .9 : .35) * (1.3 - s.w);
          for (let t = rz.uni(.5, 6); t < s.len - .5; t += rz.uni(3, 8) / Math.max(.15, dens)) { if (crossNear(t)) continue;
            const pared = rz() < .4, p = at(s, t, side * (pared ? s.hw + s.sw - rz.uni(.1, .3) : s.hw + rz.uni(.08, .35)));
            const c = W.classify(p[0], p[1]); if (!c || c.k !== "walk") continue;
            put(pared ? rz.pick(["yy_rastrera", "yy_mata", "yy_vinagrillo", "yy_pasto_largo", "yy_trebol_blanco", "yy_mata_seca"]) : rz.pick(["yy_mata", "yy_vinagrillo", "yy_manzanilla", "yy_mata_seca", "yy_trebol_blanco", "yy_campanilla"]), p[0], p[1], { rad: .15 }); } }
        // y en la vereda rota, donde faltan las baldosas o entre las partidas (sorteo aparte; algún cascote en lo más pobre)
        if (F.yy_grieta && s.sw >= 1 && s.mat !== "tierra" && s.veredaLado[side] !== "tierra") for (let t = rv.uni(.2, 1.2); t < s.len; t += rv.uni(.8, 1.8)) {
          const d = rv.uni(.3, Math.max(.4, s.sw - .15)), q = rv(), k = rv(), p = at(s, t, side * (s.hw + d)), rota = W.roturaEn(s, side, t, d, p[0], p[1]);
          if (!rota || q > (rota === 2 ? .8 : .3)) continue;
          const c = W.classify(p[0], p[1]); if (!c || c.k !== "walk" || c.s !== s) continue;
          if (rota === 2 && k < .06 && s.w < .5) { put("escombro", p[0], p[1], { rad: .35, noCollide: true }); continue; }
          const L = rota === 1 ? ["yy_grieta", "yy_brotes", "yy_musgo", "yy_trebol", "yy_diente_leon"] : ["yy_gramilla", "yy_diente_leon", "yy_diente_leon_b", "yy_llanten", "yy_mata", "yy_pasto_seco", "yy_trebol", "yy_ortiga_b", "yy_cola_zorro"];
          put(L[(k * L.length) | 0], p[0], p[1], { rad: .12 }); }
        if (s.sw > 1 && r() < .7) for (let t = r.uni(2, 10); t < s.len; t += r.uni(4, 12)) if (r() < (.2 + .25 * (s.type === "ave")) * C.gente) {
          const p = at(s, t, side * (s.hw + r.uni(.4, s.sw - .3))); const c = W.classify(p[0], p[1]); if (c && c.k === "walk") person(p[0], p[1], false); }
      }
      // faroles: cada 16 a 22 m alternando vereda (en tierra alumbran las lámparas de los postes de madera)
      if (s.mat !== "tierra") for (let t = r.uni(4, 12), k = 0; t < s.len - 3; t += r.uni(16, 22) * (C.faroles ? 1 / C.faroles : 1), k++) {
        if (crossNear(t)) continue; const side = k % 2 ? 1 : -1, p = at(s, t, side * (s.hw + .35)), c = W.classify(p[0], p[1]); if (!c || c.k !== "walk") continue;
        const q = at(s, t, 0), orn = s.type !== "ave" && s.w > .55 && F.u_farola_orn;
        put(orn ? (k % 4 === 1 ? "u_farol_doble" : "u_farola_orn") : s.type === "ave" && s.w > .6 && k % 3 === 2 ? "u_farol_doble" : "u_farola", p[0], p[1], { face: [q[0] - p[0], q[1] - p[1]] }); }
      // avenidas: paradas de colectivo (con un banco al lado, a veces) cada 120 a 220 m
      if (s.type === "ave" && s.sw > 2 && F.u_parada) for (let t = rx.uni(20, 80); t < s.len - 6; t += rx.uni(120, 220)) {
        if (crossNear(t)) continue; const side = rx() < .5 ? 1 : -1, p = at(s, t, side * (s.hw + .45)), c = W.classify(p[0], p[1]); if (!c || c.k !== "walk") continue;
        put("u_parada", p[0], p[1]);
        if (F.u_banco && rx() < .6) { const b = at(s, t + 2.6, side * (s.hw + 1.3)), q = at(s, t + 2.6, 0); if (W.classify(b[0], b[1])?.k === "walk") put("u_banco", b[0], b[1], { face: [q[0] - b[0], q[1] - b[1]] }); } }
      if (s.type !== "ave" && s.sw > 1) {
        const side = rx() < .5 ? 1 : -1, phi = Math.atan2(s.dir[1], s.dir[0]), phiQ = qa(phi), luz = s.mat === "tierra" || s.mat === "roto" ? 1 : 0, pp = [], feet = [];
        for (let t = rx.uni(3, 10); t < s.len - 2; t += rx.uni(24, 32)) {
          const p = at(s, t, side * (s.hw + .3)), c = W.classify(p[0], p[1]); if (!c || c.k !== "walk" || !claim(p[0], p[1], .25)) continue;
          addObj("poste", { t: "poste", a: aIdx(phi), l: luz }, null, p[0], p[1], phiQ, null, null); feet.push(p);
          const L = (lx, ly, lz) => [p[0] + Math.cos(phiQ) * lx - Math.sin(phiQ) * ly, p[1] + Math.sin(phiQ) * lx + Math.cos(phiQ) * ly, lz];
          // los aisladores de la cruceta (la luz) y, atados al poste a media altura, el teléfono y la tele
          pp.push({ t, p, luz: [L(0, -.76, 8.18), L(0, .09, 8.18), L(0, .79, 8.18)], tel: [L(0, .15, 6.3), L(0, -.15, 5.85)] });
        }
        if (feet.length) postes.push({ a: aIdx(phi), phiQ, luz, feet });
        for (let i = 0; i + 1 < pp.length; i++) tendido(pp[i], pp[i + 1]);
        if (pp.length) lineas_.push({ s, pp });
        // bajadas: del poste a la fachada de las casas de su lado que tiene cerca (la luz y, a veces, el teléfono), a la altura del
        // techo de la planta baja; en un chalet, a la casa, atrás del jardín. (Los sorteos de antes, cuando la bajada terminaba en el
        // aire, quedan: así lo demás no cambia)
        for (const P of pp) {
          if (rx() < .7) { rx.uni(2, 4.5); rx.uni(-3, 3); rx.uni(2.6, 3.6); }
          const cerca = [];
          for (const e of s.lots[side] || []) { const lot = e.lot; if (!lot || SIN_CASA.has(lot.kind) || lot.fw < 2.5) continue;
            const m = [lot.o[0] + lot.ux[0] * lot.fw / 2, lot.o[1] + lot.ux[1] * lot.fw / 2], d = Math.hypot(m[0] - P.p[0], m[1] - P.p[1]);
            if (d < 11) cerca.push([d, lot]); }
          cerca.sort((a, b) => a[0] - b[0]);
          for (let k = 0; k < Math.min(2, cerca.length); k++) { const lot = cerca[k][1]; if (k && rc() < .5) continue;
            const u = Math.max(1, Math.min(lot.fw - 1, (P.p[0] - lot.o[0]) * lot.ux[0] + (P.p[1] - lot.o[1]) * lot.ux[1] + rc.uni(-1.5, 1.5)));
            const v = (lot.kind === "chalet" ? 2.6 : 0) + .03, z = lot.kind === "edificio" || lot.kind === "petit" ? rc.uni(3, 3.3) : rc.uni(2.55, 2.85);
            const q = [lot.o[0] + lot.ux[0] * u + lot.nOut[0] * v, lot.o[1] + lot.ux[1] * u + lot.nOut[1] * v, z];
            const a = P.luz.reduce((m, c) => Math.hypot(c[0] - q[0], c[1] - q[1]) < Math.hypot(m[0] - q[0], m[1] - q[1]) ? c : m);
            curva(a, q, .25 + rc() * .15, 2);
            if (rc() < .45) curva(P.tel[0], [q[0] + lot.ux[0] * .4, q[1] + lot.ux[1] * .4, z - .25], .35 + rc() * .2, 2); }
        }
      }
    }
    // la línea sigue en la cuadra de al lado si la calle sigue derecho (cruza la esquina, aunque el poste esté en la otra vereda);
    // si no, el poste de la punta lleva una rienda al piso, hacia afuera
    { const kn = (p) => Math.round(p[0] * 2) + ":" + Math.round(p[1] * 2), puntas = new Map();
      for (const L of lineas_) { const s = L.s;
        for (const [nodo, P, sale] of [[s.a, L.pp[0], [-s.dir[0], -s.dir[1]]], [s.b, L.pp[L.pp.length - 1], s.dir]]) {
          const k = kn(nodo); if (!puntas.has(k)) puntas.set(k, []); puntas.get(k).push({ P, sale, L, unida: false }); } }
      for (const l of puntas.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const A = l[i], B = l[j];
        if (A.unida || B.unida || A.L === B.L || A.sale[0] * B.sale[0] + A.sale[1] * B.sale[1] > -.94) continue;   // siguen derecho (menos de 20° de quiebre)
        if (Math.hypot(A.P.p[0] - B.P.p[0], A.P.p[1] - B.P.p[1]) > 45) continue;
        tendido(A.P, B.P); A.unida = B.unida = true; }
      for (const l of puntas.values()) for (const A of l) { if (A.unida) continue;
        const c = A.P.luz[1], g = [A.P.p[0] + A.sale[0] * 3, A.P.p[1] + A.sale[1] * 3, 0];
        curva([c[0], c[1], 7.9], g, 0, 3); } }
    // ---- manchas y roturas del piso (gd_*, Gemini, vistas desde arriba): aceite donde estacionan, parches, grietas y baches en la
    // calle (más en las rotas y en los barrios pobres), frenadas antes de las esquinas, charcos, basura junto al cordón; en la
    // vereda baldosas rotas o faltantes, chicles frente a los negocios, el goteo de los aires, hojas secas y alguna rayuela.
    // Sorteo aparte (rg), así lo demás no cambia
    if (F.gd_aceite) { const rg = R3.rng(SEED ^ 0x7feb352d), gd = (n, p) => put(n, p[0], p[1], { noClaim: true, noCollide: true, shadow: null });
      const veredaDe = (s, side, t) => { for (const e of s.lots[side]) if (t >= e.t0 && t < e.t1) return e.lot; return null; };
      for (const s of W.segs) { if (s.type === "pasillo") continue;
        const crossNear = (t) => s.cross.some(c => Math.abs(t - c) < 3), pobre = 1.3 - s.w;
        if (s.mat !== "tierra") { const dens = (s.mat === "roto" ? 2 : s.mat === "adoquin" ? .5 : 1) * pobre;
          for (let t = rg.uni(2, 12); t < s.len - 2; t += rg.uni(8, 20) / Math.max(.2, dens)) { const side = rg() < .5 ? 1 : -1, q = rg();
            if (q < .38) gd(rg() < .6 ? "gd_aceite" : "gd_gotas", at(s, t, side * (s.hw - 1.1)));
            else if (q < .55) gd("gd_parche", at(s, t, side * rg.uni(.6, Math.max(.7, s.hw - 1.6))));
            else if (q < .7) gd(s.mat === "roto" || s.w < .4 ? "gd_bache" : "gd_grietas", at(s, t, side * rg.uni(.5, Math.max(.6, s.hw - 1.4))));
            else if (q < .8) gd("gd_grietas", at(s, t, side * rg.uni(.3, Math.max(.4, s.hw - .8))));
            else if (q < .9) gd("gd_basura", at(s, t, side * (s.hw - .45)));
            else if (rg() < .4) gd("gd_charco", at(s, t, side * (s.hw - rg.uni(.6, 1.6)))); }
          // frenadas antes de las esquinas, en las calles que en pantalla van más o menos horizontales
          if (Math.abs(s.dir[0]) > .85) for (const c of s.cross) if (rg() < .2 * (s.type === "ave" ? 2 : 1)) { const sg = rg() < .5 ? 1 : -1; gd("gd_frenada", at(s, c - sg * rg.uni(5, 8), -sg * laneOff(s))); }
        } else for (let t = rg.uni(2, 15); t < s.len - 2; t += rg.uni(12, 30)) gd(rg() < .6 ? "gd_charco" : "gd_bache", at(s, t, rg.uni(-s.hw * .6, s.hw * .6)));
        // vereda
        if (s.sw >= 1.4) for (const side of [1, -1]) for (let t = rg.uni(1, 8); t < s.len - 1; t += rg.uni(4, 11) / Math.max(.25, pobre)) {
          if (crossNear(t)) continue; const lot = veredaDe(s, side, t), q = rg(), ver = lot && lot.vereda, gris = ver === "gris" || ver === "cem" || ver === "vain";
          const pared = at(s, t, side * (s.hw + s.sw - .35)), medio = at(s, t, side * (s.hw + rg.uni(.6, Math.max(.7, s.sw - .6))));
          const ck = W.classify(medio[0], medio[1]); if (!ck || ck.k !== "walk") continue;
          if (lot && (lot.kind === "negocio" || lot.kind === "negocio_casa" || lot.kind === "esquina") && q < .35) gd("gd_chicles", medio);
          else if (q < .45 && lot && lot.kind !== "baldio") gd("gd_aire", pared);
          else if (q < .65 && gris && s.w < .7) gd(rg() < .55 ? "gd_baldosas_rotas" : "gd_pozo_vereda", medio);
          else if (q < .72) gd("gd_hojas", medio);
          else if (q < .83 && lot && (lot.kind === "casa" || lot.kind === "casa2") && s.w > .3) gd("gd_rayuela", medio);
          else if (q < .9 && s.w < .5) gd("gd_basura", medio); }
      }
      // raíces que levantan la vereda junto a los árboles de vereda
      for (const a of arboles) { const c = W.classify(a.x, a.y); if (!c || c.k !== "walk" || rg() > .35) continue;
        const s = c.s, sd = (a.x - s.a[0]) * s.n[0] + (a.y - s.a[1]) * s.n[1] >= 0 ? 1 : -1, t = (a.x - s.a[0]) * s.dir[0] + (a.y - s.a[1]) * s.dir[1];
        gd(rg() < .7 ? "gd_raices" : "gd_hojas", at(s, t + (rg() < .5 ? -1 : 1) * rg.uni(.9, 1.4), sd * (s.hw + rg.uni(.5, Math.max(.6, s.sw - .6))))); }
    }
    // ---- esquinas
    for (const it of W.inters) {
      const { s, o, p } = it; if (s.type === "pasillo" || o.type === "pasillo") continue;
      const cands = []; for (const a of [1, -1]) for (const b of [1, -1]) cands.push([p[0] + s.dir[0] * a * (o.hw + o.sw * .5) + s.n[0] * b * (s.hw + s.sw * .5), p[1] + s.dir[1] * a * (o.hw + o.sw * .5) + s.n[1] * b * (s.hw + s.sw * .5)]);
      const ok = cands.filter(q => { const c = W.classify(q[0], q[1]); return c && c.k === "walk"; });
      if (ok.length) put("cartel", ...ok[0]);
      // semáforo: el cruce queda semaforizado (los autos lo respetan en el juego) y cada uno muestra la luz de una de las dos calles
      if ((s.type === "ave" || o.type === "ave" || (s.mat === "asf" && o.mat === "asf" && s.w > .45)) && ok.length > 1) { const e1 = put("u_semaforo", ...ok[1]); if (e1) { it.sem = true; e1.cruce = it; e1.eje = 0; }
        if (ok[2]) { const e2 = put("u_semaforo", ...ok[2]); if (e2) { it.sem = true; e2.cruce = it; e2.eje = 1; } } }
      if (s.mat !== "tierra" && r() < .25 && ok[3]) put("u_campana", ...ok[3]);
      const asf = s.mat === "asf" && o.mat === "asf", ave = s.type === "ave" || o.type === "ave";
      if (F.c_buzon && asf && rx() < .08 && ok.length > 2) { const q = ok[2]; put("c_buzon", q[0] + o.dir[0] * 1.6, q[1] + o.dir[1] * 1.6); }
      if (F.c_hidrante && s.mat !== "tierra" && rx() < .12 && ok.length > 1) { const q = ok[ok.length - 1]; put("c_hidrante", q[0] - o.dir[0] * 2.2, q[1] - o.dir[1] * 2.2); }
      if (F.c_puesto_flores && ave && rx() < .18 && ok.length > 1) { const q = ok[1]; put(rx() < .5 ? "c_puesto_flores" : "c_puesto_frutas", q[0] + s.dir[0] * 3.5, q[1] + s.dir[1] * 3.5); }
      if (F.k_mantero && ave && rx() < .15 && ok.length) { const q = ok[0]; put("k_mantero", q[0] + s.dir[0] * 5, q[1] + s.dir[1] * 5); }
      if (F.k_gauchito && s.w < .35 && rx() < .06 && ok.length > 1) { const q = ok[1]; put("k_gauchito", q[0] - s.dir[0] * 1.2, q[1] - s.dir[1] * 1.2); }
      if (F.c_chori && ave && rx() < .1 && ok.length > 2) { const q = ok[ok.length - 1]; put("c_chori", q[0] + o.dir[0] * 3, q[1] + o.dir[1] * 3); }
      if (F.c_palomas && rx() < .1 && ok.length) { const q = ok[0]; put("c_palomas", q[0] + s.dir[0] * 2.5, q[1] + s.dir[1] * 2.5, { noCollide: true }); }
      if (F.u_cesto && asf && rx() < .35 && ok.length) { const q = ok[ok.length - 1]; put("u_cesto", q[0] + s.dir[0] * 1.2, q[1] + s.dir[1] * 1.2); }
      if (F.u_poste_trafo && s.mat !== "tierra" && !ave && rx() < .1 && ok.length > 1) { const q = ok[1]; put("u_poste_trafo", q[0] - s.dir[0] * 1.5, q[1] - s.dir[1] * 1.5); }
      if (F.u_kiosco && ave && rx() < .3 && ok.length) { const q = ok[0], d = (o.hw + o.sw) + 3; for (const sg of [1, -1]) { const k = [q[0] + s.dir[0] * sg * d * .5, q[1] + s.dir[1] * sg * d * .5];
        if (W.classify(k[0], k[1])?.k === "walk" && put("u_kiosco", k[0], k[1], { flip: rx() < .5 })) break; } }
    }
    // ---- autos (estacionados y circulando) y contenedores
    // dónde no se estaciona: las esquinas de cada calle (posición del cruce y cuánto despejar), paradas de colectivo e hidrantes
    const _esq = new Map();
    for (const it of W.inters) { if (it.s.type === "pasillo" || it.o.type === "pasillo") continue;
      for (const [a, b] of [[it.s, it.o], [it.o, it.s]]) { if (!_esq.has(a)) _esq.set(a, []); _esq.get(a).push([(it.p[0] - a.a[0]) * a.dir[0] + (it.p[1] - a.a[1]) * a.dir[1], b.hw + Math.max(0, b.sw) + 5 + 2.3]); } }
    const esquinas = (s) => _esq.get(s) || [];
    const paradas = props.filter(e => e.f.startsWith("u_parada")), hidrantes = props.filter(e => e.f.startsWith("c_hidrante"));
    const cerca = (L, p, d) => L.some(e => (e.x - p[0]) ** 2 + (e.y - p[1]) ** 2 < d * d);
    for (const s of W.segs) {
      if (s.type === "pasillo") continue;
      // cuántos autos entran de ancho (2,45 m cada uno, con el lugar para pasar): por la calle tienen que poder pasar dos, y sólo se
      // estaciona si entran tres (dos que pasan y uno estacionado); con cuatro, de los dos lados. En una avenida con cantero se cuenta
      // cada mano; en la de tierra, sin las zanjas
      const lanes = [], park = parkOff(s), CAR = 2.45, conMed = s.type === "ave" && s.med > .5;
      const ancho = conMed ? s.hw - s.med - .15 : 2 * (s.mat === "tierra" ? s.hw - .9 : s.hw), nCar = Math.floor(ancho / CAR + 1e-6);
      // y la ley (CABA): en las avenidas de doble mano no se estaciona (de 7 a 21, casi todo el día del juego)
      const lados = s.type === "pasaje" || s.type === "ave" ? [] : nCar >= 4 ? [1, -1] : nCar >= 3 ? [s.id % 2 ? 1 : -1] : [];
      for (const side of lados) lanes.push({ off: side * park, hd: r() < .5 ? 0 : Math.PI, p: (s.mat === "tierra" ? .06 : s.type === "ave" ? .14 : .13) * C.estacionados });
      if (s.type !== "pasaje" && (conMed ? nCar >= 1 : nCar >= 2)) { const lane = laneOff(s); lanes.push({ off: -lane, hd: 0, p: .03 * C.transito, moving: true }); lanes.push({ off: lane, hd: Math.PI, p: .03 * C.transito, moving: true }); }
      const base = Math.atan2(s.dir[1], s.dir[0]);
      for (const ln of lanes) for (let t = r.uni(2, 8); t < s.len - 5;) {
        if (r() > ln.p) { t += 3; continue; }
        const hd = base + ln.hd, p = at(s, t, ln.off), c = W.classify(p[0], p[1]);
        if (!c || c.k !== "road" || c.s !== s || s.cross.some(x => Math.abs(t - x) < 4)) { t += 2; continue; }
        // estacionado: no en la esquina (hasta 5 m después de la vereda de la calle que cruza), no en la parada del colectivo ni
        // junto a un hidrante (Ley 24.449, art. 49; Código de Tránsito de CABA)
        if (!ln.moving && (esquinas(s).some(([tc, cl]) => Math.abs(t - tc) < cl) || cerca(paradas, p, 10) || cerca(hidrantes, p, 3))) { t += 2; continue; }
        if (!ln.moving && s.mat !== "tierra" && s.w > .3 && r() < .08) { put("u_contenedor", ...p, { flip: r() < .5 }); t += 4; continue; }
        const len = 4.6, ok = [-.45, -.2, 0, .2, .45].every(k => !occ.has(Math.floor((p[0] + Math.cos(hd) * len * k) / OC) * 100000 + Math.floor((p[1] + Math.sin(hd) * len * k) / OC)));
        if (ok) { [-.45, -.2, 0, .2, .45].forEach(k => claim(p[0] + Math.cos(hd) * len * k, p[1] + Math.sin(hd) * len * k, 1.0));
          const wreck = !ln.moving && s.w < .32 && r() < .07, color = wreck ? "burnt" : pickW(r, COLORES);
          if (conAutos && (!ln.moving || W.dentro(p[0], p[1]))) cars.push({ color, x: p[0], y: p[1], hd, moving: !!ln.moving }); }   // afuera, sólo estacionados
        t += len + r.uni(1, 6);
      }
      if (s.mat === "roto") for (let t = r.uni(5, 30); t < s.len - 5; t += r.uni(25, 60)) if (r() < .5) { const p = at(s, t, r.uni(-s.hw * .5, s.hw * .5)); if (put("u_valla", ...p)) { put("u_cono", p[0] + 1, p[1] - .6); put("u_cono", p[0] - 1, p[1] - .6); } }
    }
    // ---- recorte del catálogo de casas: las claves más usadas; el resto toma la más parecida del mismo ángulo
    // en el barrio real hay más edificios y galpones (casas más grandes): menos variedad, así el atlas del juego (8192×4096) alcanza
    { const tope = Math.round(Math.max(20, C.variedad | 0) * (W.estilo && W.estilo.variedad != null ? W.estilo.variedad : W.real ? .62 : 1)), hs = [...cat.values()].filter(e => e.spec.t === "casa").sort((a, b) => b.n - a.n), keep = new Set(hs.slice(0, tope).map(e => e.id));
      hs.filter(e => e.spec.co != null).slice(0, 20).forEach(e => keep.add(e.id));   // los locales coreanos de Carabobo no se pierden en el recorte
      hs.filter(e => e.spec.ct).forEach(e => keep.add(e.id));   // ni los comercios con nombre
      hs.filter(e => e.spec.hr).forEach(e => keep.add(e.id));   // ni las casas de verdad (cuadras reales)
      const kept = hs.filter(e => keep.has(e.id));
      for (const o of objs) { if (o.e.spec.t !== "casa" || keep.has(o.e.id)) continue; const sp = o.e.spec; let best = null, bs = 1e9;
        // las casillas de la villa pueden tomar una de hasta dos rumbos de distancia (15°): en la villa nada está en escuadra, y los
        // pasillos van para todos lados (en el barrio real serían cientos de casillas distintas sólo por el rumbo)
        // la que la reemplaza tiene que entrar en el lugar: ni más ancha que el lote ni más honda que la original (si no, en las
        // esquinas en ángulo de Parque Chas la casa se come la vereda de la otra calle)
        for (const e of kept) { const q = e.spec, da = Math.min(Math.abs(q.a - sp.a), 48 - Math.abs(q.a - sp.a)); if (q.hr || da > (q.k === "villa" && sp.k === "villa" ? 2 : 0)) continue;
          if (q.W > o.place.uw + .01 || q.D > sp.D + .01) continue;
          const ed = (k) => k === "edificio" || k === "petit", sc = da * 6 + (q.k === sp.k ? 0 : (q.k === "villa") !== (sp.k === "villa") || ed(q.k) || ed(sp.k) ? 50 : 4) + Math.abs((q.p || 0) - (sp.p || 0)) * 8 + Math.abs(q.W - sp.W) * .6 + (q.W > o.place.uw + .01 ? 30 : 0) + Math.abs(q.D - sp.D) * .4 + (q.wb !== sp.wb ? 1 : 0) + ((q.co != null) !== (sp.co != null) ? 12 : q.co !== sp.co ? 3 : 0) + (!q.tj !== !sp.tj ? 6 : 0) + (q.ct !== sp.ct ? 60 : 0);
          if (sc < bs) { bs = sc; best = e; } }
        if (!best || bs > 40) { keep.add(o.e.id); kept.push(o.e); continue; }
        o.e.n--; best.n++; o.e = best;
        const lot = o.lot, u = o.place.u0 + (o.place.uw - best.spec.W) / 2, v = o.place.v0; o.x0 = lot.o[0] + lot.ux[0] * u + lot.nOut[0] * v; o.y0 = lot.o[1] + lot.ux[1] * u + lot.nOut[1] * v; }
      // dos casas iguales pegadas se notan (cuatro "TALLER" seguidos; tres iguales en Parque Chas, el dueño 13/11): una casa que se ve
      // como otra de las ya puestas a menos de VECINA m toma la del catálogo más parecida que no se vea como ninguna de ellas (mismo
      // rumbo, o hasta dos de distancia en una casilla, como en el recorte; que entre en el lote); si no hay, una variante propia (otra semilla). «Se ve como»: la misma clave sin el rumbo ni el
      // fondo (caras.js comparte el diseño entre rumbos, y el fondo no entra en la semilla: de frente, son iguales). En orden a lo largo
      // de cada cuadra, pero mirando a las vecinas por distancia (en las calles curvas, la de al lado suele ser de otro tramo); en la
      // villa, sólo las pegadas (6 m: las casillas están apretadas, y cada una pedía muchas variantes)
      { const fr = objs.filter(o => o.kind === "house" && o.lot && o.lot.seg && o.place);
        const tOf = (o) => (o.lot.o[0] - o.lot.seg.a[0]) * o.lot.seg.dir[0] + (o.lot.o[1] - o.lot.seg.a[1]) * o.lot.seg.dir[1];
        fr.sort((a, b) => a.lot.seg.id - b.lot.seg.id || a.lot.side - b.lot.side || !!a.back - !!b.back || tOf(a) - tOf(b));   // (las del fondo, también)
        const score = (q, sp) => (q.k === sp.k ? 0 : 4) + Math.abs((q.p || 0) - (sp.p || 0)) * 8 + Math.abs(q.W - sp.W) * .6 + Math.abs(q.D - sp.D) * .4 + (q.wb !== sp.wb ? 1 : 0) + ((q.co != null) !== (sp.co != null) ? 12 : q.co !== sp.co ? 3 : 0) + (!q.tj !== !sp.tj ? 6 : 0) + (q.ct !== sp.ct ? 60 : 0);
        const aspecto = (sp) => { const { a, D, ...x } = sp; return JSON.stringify(x); }, VECINA = 14, grilla = new Map();
        const ed = (k) => k === "edificio" || k === "petit" || k === "villa";
        for (const o of fr) { const ci = Math.floor(o.x0 / VECINA), cj = Math.floor(o.y0 / VECINA), cerca = new Set(), rv = o.e.spec.k === "villa" ? 6 : VECINA;
          for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const c of grilla.get(i * 65536 + j) || [])
            if ((c.x - o.x0) ** 2 + (c.y - o.y0) ** 2 < rv * rv) cerca.add(c.k);
          const sp = o.e.spec;
          if (cerca.has(aspecto(sp))) {   // (un edificio o una casilla, por otro igual de su clase)
            let best = null, bs = 1e9; for (const e of kept) { const q = e.spec; if (e === o.e || q.hr || (sp.k === "villa" ? Math.min(Math.abs(q.a - sp.a), 48 - Math.abs(q.a - sp.a)) > 2 : q.a !== sp.a) || ed(q.k) !== ed(sp.k) || (ed(sp.k) && (q.k !== sp.k || q.p !== sp.p)) || q.W > o.place.uw + .01 || q.D > sp.D + .01 || cerca.has(aspecto(q))) continue; const sc = score(q, sp); if (sc < bs) { bs = sc; best = e; } }
            if (!best || bs > 20) { let v = sp.v + 1; while (cerca.has(aspecto({ ...sp, v }))) v++; best = want({ ...sp, v }); best.n--; }
            o.e.n--; best.n++; o.e = best; const lot = o.lot, u = o.place.u0 + (o.place.uw - best.spec.W) / 2, v = o.place.v0;
            o.x0 = lot.o[0] + lot.ux[0] * u + lot.nOut[0] * v; o.y0 = lot.o[1] + lot.ux[1] * u + lot.nOut[1] * v; }
          let l = grilla.get(ci * 65536 + cj); if (!l) grilla.set(ci * 65536 + cj, l = []); l.push({ k: aspecto(o.e.spec), x: o.x0, y: o.y0 }); } }
      for (const [k, e] of [...cat]) if (e.n <= 0) cat.delete(k); }
    // ---- las paredes de los patios (el dueño, 12/11 y 13/11: «los patios tienen que estar divididos por paredes o cercas o algo, sino
    // parece que es parte de la vereda»), con la casa que quedó después del recorte (puede ser más angosta o menos honda que su lugar).
    // La medianera de la derecha, una por límite; la de la izquierda si al lado no hay un patio que ponga la suya (el último de la fila,
    // un baldío, lo que queda entre lotes); la del fondo, salvo que la ponga el lote de atrás (también detrás de la casa del fondo); y
    // donde la casa deja un pasillo a un costado, la medianera arranca en el frente y un pedazo de pared lo cierra sobre la vereda. De a
    // metro (los pedazos del frente, de a medio). Tapia, ladrillo o alambrado, de la semilla del lote; en lo rico, casi siempre tapia
    { const patio = (l) => l && (PATIOS.has(l.kind) || (l.kind === "edificio" && l.ld < 14) || (l.kind === "petit" && l.ld < 11));
      const ancho = (o) => { const w = o.e.spec.W, u0 = o.place.u0 + (o.place.uw - w) / 2; return [u0, u0 + w]; };
      // hasta dónde se puede ir por P(t) sin pisar una calle o una vereda (un lote de esquina de las calles reales puede meterse en la
      // calle de al lado, y su medianera la cruzaba)
      const cl2 = {}, hasta = (P, L) => { for (let t = .3; t <= L; t += .5) { const q = P(t); W.classifyInto(q[0], q[1], cl2); if (cl2.k !== 0 || !W.dentro(q[0], q[1])) return Math.max(0, t - .5); } return L; };
      // las casas (su planta), en una grilla de 8 m: una medianera no pasa a menos de CERCA m de una (si no, pared y casa se mezclaban
      // en franjas al ordenarse: la del fondo de un lote de otra calle corría en diagonal a 30 cm de la casa del fondo del vecino)
      // (la planta de verdad: el colisionador de una casa cubre todo el ancho de su lote; las esquinas, su polígono. Las del mismo lote no
      // cuentan: la medianera arranca detrás de su casa o junto a un pasillo, y frena antes de la casa del fondo. A CERCA = .5 la pared y
      // la casa quedan a más de 20 px de pie en pantalla: ya no se mezclan)
      const CERCA = .5, GR = 8, casasG = new Map();
      const planta = (o) => { if (o.kind === "esquina" || o.kind === "chas") return o.collider; if (o.kind !== "house" || !o.place || !o.lot) return null;
        const l = o.lot, sp = o.e.spec, u0 = o.place.u0 + (o.place.uw - sp.W) / 2, v0 = o.place.v0 + (sp.k === "chalet" && !o.back ? 2.6 : 0), v1 = v0 + (sp.D || 5);
        const LPo = (u, v) => [l.o[0] + l.ux[0] * u + l.nOut[0] * v, l.o[1] + l.ux[1] * u + l.nOut[1] * v]; return [LPo(u0, v0), LPo(u0 + sp.W, v0), LPo(u0 + sp.W, v1), LPo(u0, v1)]; };
      for (const o of objs) { const P0 = planta(o); if (!P0) continue; const P = Object.assign(P0.map(q => q.slice()), { lot: o.lot }), xs = P.map(q => q[0]), ys = P.map(q => q[1]);
        for (let i = Math.floor((Math.min(...xs) - CERCA) / GR); i <= Math.floor((Math.max(...xs) + CERCA) / GR); i++) for (let j = Math.floor((Math.min(...ys) - CERCA) / GR); j <= Math.floor((Math.max(...ys) + CERCA) / GR); j++) {
          const k = i * 65536 + j; let l = casasG.get(k); if (!l) casasG.set(k, l = []); l.push(P); } }
      const dSeg = (q, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-9, t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L2)); return Math.hypot(q[0] - a[0] - dx * t, q[1] - a[1] - dy * t); };
      const pegada = (q, lot) => { for (const P of casasG.get(Math.floor(q[0] / GR) * 65536 + Math.floor(q[1] / GR)) || []) { if (P.lot === lot) continue; let dentro = false, d = 1e9;
          for (let i = 0, n = P.length; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; d = Math.min(d, dSeg(q, a, b)); if ((a[1] > q[1]) !== (b[1] > q[1]) && q[0] < a[0] + (q[1] - a[1]) * (b[0] - a[0]) / (b[1] - a[1])) dentro = !dentro; }
          if (dentro || d < CERCA) return true; } return false; };
      // los tramos libres de P(t), t de 0 a L (sin calle, adentro del área, lejos de las casas): [[t0, t1], …]
      const tramos = (P, L, lot) => { const out = []; let t0 = null; for (let t = 0; t <= L + 1e-6; t += .25) { const q = P(Math.min(t, L)); W.classifyInto(q[0], q[1], cl2);
          const ok = cl2.k === 0 && W.dentro(q[0], q[1]) && !pegada(q, lot); if (ok && t0 == null) t0 = t; if (t0 != null && (!ok || t + .25 > L + 1e-6)) { out.push([t0, ok ? Math.min(t, L) : t - .25]); t0 = null; } }
        return out; };
      for (const { lot, LP, phiQ, casa, atras: oA, backV } of patiosLotes) {
        const rm = R3.rng(lot.seed ^ 0x3243f6a8); rm();
        const tk = pickW(rm, lot.w < .35 ? [["tapia", 3], ["ladrillo", 3], ["alambre", 2]] : lot.w < .65 ? [["tapia", 4], ["ladrillo", 2], ["alambre", 1]] : [["tapia", 6], ["ladrillo", 2]]);
        const sm = (lot.seed >>> 5) % 3, phiN = Math.atan2(lot.nOut[1], lot.nOut[0]), vb = lot.ld - .2, chalet = lot.kind === "chalet";
        const [hu0, hu1] = ancho(casa), hd = (chalet ? 2.6 : 0) + casa.e.spec.D, [bu, bu1] = oA ? ancho(oA) : [0, 0];
        // ¿pasillo a ese costado de la casa? (de 90 cm o más: con uno más angosto la medianera quedaba pegada a la pared de la casa y se
        // mezclaban en franjas al ordenarse; ahí arranca detrás de la casa y un pedazo de pared cierra el hueco del frente)
        const pasoI = hu0 >= .9, pasoD = lot.fw - hu1 >= .9, huecoI = hu0 >= .3, huecoD = lot.fw - hu1 >= .3;
        // a lo largo del lote (en u, de va a v1), adentro del lote (de u − .15 a u a la derecha, de u a u + .15 a la izquierda)
        // (en el marco del lote, a lo largo de su y: girada al rumbo de auto más cercano a la perpendicular de la calle, se abría del
        // borde del lote y del piso, que lo sigue)
        // (en tramos: los pedazos lejos de las casas de otros lotes y de la del fondo; la casa del lote no cuenta: la medianera arranca
        // detrás de ella o al lado de un pasillo de 90 cm o más)
        const lado = (u, va, v1, der) => { for (const [a, b] of tramos((t) => LP(der ? u - .07 : u + .07, va + t), v1 - va, lot)) { const L = Math.floor(b - a); if (L < 2) continue;
          const v0 = va + a, ux0 = der ? u : u + .15, [mx, my] = LP(ux0, v0);
          addObj("tapial", { t: "medianera", tk, W: L, a: aIdx(lot.phi), ph: phD(lot.phi), s: sm, y: 1 }, lot, mx, my, lot.phi, null, [LP(ux0 - .15, v0), LP(ux0, v0), LP(ux0, v0 + L), LP(ux0 - .15, v0 + L)]); } };
        // a lo ancho (en v, de u0 a u1): el fondo, o el pedazo que cierra un pasillo sobre la vereda (ve: va en las columnas finas)
        const ancha = (u0, u1, v, paso, ve) => { for (const [a, b] of ve ? [[0, u1 - u0]] : tramos((t) => LP(u0 + t, v + .07), u1 - u0, lot)) { const L = Math.floor((b - a) / paso) * paso; if (L < paso) continue;
          const ua = u0 + a + (b - a - L) / 2, [mx, my] = LP(ua, v);
          addObj("tapial", { t: "medianera", tk: tk === "alambre" ? "tapia" : tk, W: L, a: aIdx(lot.phi), ph: phD(lot.phi), s: sm, ...(ve ? { ve: 1 } : {}) }, lot, mx, my, lot.phi, null, [LP(ua, v), LP(ua + L, v), LP(ua + L, v + .15), LP(ua, v + .15)]); } };
        const vf = (paso) => paso ? .15 : hd + .3;   // donde arranca la medianera de un costado
        // (hasta la casa del fondo si queda a menos de 90 cm de ese costado: si no, la pared corría pegada a ella, mezclándose)
        lado(lot.fw, vf(pasoD), oA && lot.fw - bu1 < .9 ? backV - .2 : vb, true);
        const izq = W.lotAt(...LP(-.4, (hd + lot.ld) / 2));
        if (!(patio(izq) && izq !== lot && Math.abs(izq.ux[0] * lot.ux[0] + izq.ux[1] * lot.ux[1]) > .98)) lado(0, vf(pasoI), oA && bu < .9 ? backV - .2 : vb, false);
        if (!chalet) { if (huecoI) ancha(0, hu0, 0, .5, true); if (huecoD) ancha(hu1, lot.fw, 0, .5, true); }
        const otro = W.lotAt(...LP(lot.fw / 2, lot.ld + .5)), pb = LP(lot.fw / 2, lot.ld);
        if (!(patio(otro) && otro !== lot && otro.id < lot.id && Math.abs((pb[0] - otro.o[0]) * otro.nOut[0] + (pb[1] - otro.o[1]) * otro.nOut[1] - otro.ld) < 1.2)) ancha(0, lot.fw, vb, 1, false); } }
    // cazuelas: también en el mundo (el piso del editor las dibuja), con una grilla de 2 m para buscarlas rápido
    W.pits = pits; W.pitGrid = pitGrid;
    return { W, SEED, cat, objs, props, arboles, people, cables, cars, postes, pits, lineas, claim, occ };
  }
  // la casa/tapial/poste 3D de una clave del catálogo (misma semilla en el visor y en la exportación)
  // (phi: otro rumbo que el suyo, para verla girada en el explorador 3D: no cambia la semilla, es la misma casa)
  const rumbo = (spec) => spec.ph != null ? dePh(spec.ph) : World.ANG[spec.a];
  function build3D(spec, phi = rumbo(spec)) {
    if (spec.t === "casa") return Houses.build({ kind: spec.k, W: spec.W, D: spec.D, p: spec.p, seed: 1000 + spec.v * 7919 + spec.wb * 104729 + spec.a * 31 + Math.round(spec.W * 10) * 17 + (spec.co ?? 0) * 613 + (spec.tj ?? 0) * 389 + (spec.ct ? spec.ct.length * 977 + spec.ct.charCodeAt(spec.ct.length - 1) * 131 : 0), wealth: [.25, .7][spec.wb], co: spec.co, al: spec.al, tj: spec.tj, ct: spec.ct, rb: spec.rb, ...(spec.hr ? { d: CASAS_REALES[spec.hr] } : {}) }, phi);
    if (spec.t === "chas") return Houses.chas(spec, phi);
    if (spec.t === "esquina") return Houses.esquina({ W: spec.W, D: spec.D, c: spec.c, p: spec.p, rub: spec.rub, seed: 9000 + spec.rub * 7919 + spec.p * 104729 + spec.a * 31, wealth: .5 }, phi);
    if (spec.t === "tapial") return Houses.tapial(spec.W, 500 + spec.s, spec.tk, phi);
    if (spec.t === "medianera") return Houses.medianera(spec.W, 600 + spec.s, spec.tk, phi, !!spec.ve, !!spec.y);
    return Houses.poste(7, phi, !!spec.l);
  }
  // Qué cuadro y qué espejo usa un prop que mira hacia (sx, sy) en pantalla: el dibujo mira a la derecha; si mira a la izquierda, en espejo
  function vista(F, name, sx, sy) { return [name, sx < 0]; }
  return { generate, build3D, rumbo, Q, aIdx, vista };
})();
