// La vista de WeedJS del Editor de Barrios: el barrio exportado (vista/paquete, en el formato de FORMATO.md) como se ve en WeedJS,
// con el bundle de vista/weed. Sólo lo que hace a cómo queda el barrio: las casas (sus caras, con la luz de WeedJS: el sol, sus
// sombras y la autosombra), los grafitis, las ventanas que se prenden de noche, los árboles con su sombra, los objetos, los cables y
// los faroles, sobre el piso que exporta el editor (piso.bin.gz), dibujado con el shader de la escena Buenos Aires del demo de WeedJS
// (vista/weed/floor.frag y floor.wgsl, que copia herramientas/traer_weed.js). Sin autos y sin gente: no es la escena del demo, es
// para mirar lo que exporta el editor. La cámara es la libre de WeedJS (WASD o las flechas, la rueda), más arrastrar y pellizcar.
//
// Es una escena de WeedJS: no importa el motor (WEED es global en cada hilo de WeedJS). Lo que lee el paquete corre en preload, en
// la página; los hilos de WeedJS sólo reciben lo que cada entidad necesita en su config.
// URL: ?hora=21 (la hora al abrir; 17,5 si no), ?foco=14274,5427 (el punto del mundo en el medio; el inicio del barrio si no),
// ?zoom=3 (1,2 si no), ?backend=webgpu, ?resolucion=1 (la de la luz: 0,5 si no), ?debug=1 (el panel de WeedJS).
import { META } from './paquete/meta.js';
import { HOJAS } from '../img/objetos/hojas.js';

const { Scene, GameObject, SpriteRenderer, ShadowCaster, LightEmitter, Decoration, DecorationComponent, Camera, Keyboard, Mouse, Sun, Layer, SharedResource } = WEED;

const param = (clave, porDefecto) => { const v = WEED.params?.get(clave); return v != null && v !== '' && Number.isFinite(+v) ? +v : porDefecto; };
const HORA = param('hora', 17.5);
const BACKEND = WEED.params?.get('backend') === 'webgpu' ? 'webgpu' : 'webgl';
const RESOLUCION = [0.25, 0.5, 1].includes(param('resolucion', 0.5)) ? param('resolucion', 0.5) : 0.5;
const FOCO = (WEED.params?.get('foco') || '').split(',').map(Number);
const ZOOM = Math.max(0.25, Math.min(4, param('zoom', 1.2)));
/** J: mediodía, la tarde, la noche, el amanecer. Z y X mueven la hora mientras se tienen apretadas, esto por cuadro. */
const HORAS = [12, 18.6, 22, 6.2];
const PASO_HORA = 0.04;

// ---- los pools, de las cuentas del paquete (meta.js) ----
const cuenta = (clave, porDefecto = 0) => (Number.isFinite(META[clave]) ? META[clave] : porDefecto);
const CASAS = cuenta('nCasas');
const ARBOLES = cuenta('nArboles');
/** Los faroles: un objeto con lamparita (entre los que se paran solos) o un poste de madera con lámpara (entre las casas). */
const FAROLES = cuenta('nPropsSolidos', 4000) + 1024;
/** Lo que el paquete pone y los objetos sólidos (acá son decoraciones: no hay física). */
const DECORACIONES = Math.min(1048575, cuenta('nDecoraciones', 600000) + cuenta('nPropsSolidos') + 4096);

// ---- el piso: los datos que el editor hornea (piso.bin.gz: las celdas de calles y veredas, la riqueza, el ruido, la tabla de las
// calles, las cazuelas de los árboles; META.pisoPartes dice dónde empieza cada parte), en las texturas del shader del piso ----
/** Los datos del piso, en memoria compartida (los hilos de WeedJS no los leen: sólo las texturas de la capa del piso). */
export class DatosPiso extends SharedResource {}
const f32 = (value) => ({ value, type: 'f32' });
/** La rotonda (Parque Chas tiene una): su centro, el radio de su isla y el de su calzada, en metros; null si no hay. */
const ROTONDA = (META.rotondas && META.rotondas[0]) || null;

// ---- las hojas: las del editor (en el paquete) y las de los objetos (img/objetos, las mismas que copia el demo de WeedJS) ----
const url = (ruta) => new URL(ruta, import.meta.url).href;
const HOJAS_ESCENA = {};
for (let i = 0; i < cuenta('hojasCaras'); i++) HOJAS_ESCENA[`caras${i}`] = { json: url(`./paquete/img/caras${i}.json`), png: url(`./paquete/img/caras${i}.png`) };
HOJAS_ESCENA.arboles = { json: url('./paquete/img/arboles.json'), png: url('./paquete/img/arboles.png') };
if (META.nGrafitis !== 0) HOJAS_ESCENA.grafitis = { json: url('./paquete/img/grafitis.json'), png: url('./paquete/img/grafitis.png') };
// el vidrio de las ventanas prendidas: sin luz (unshaded), así de noche guarda su color
if (META.nVentanas !== 0) HOJAS_ESCENA.ventanas = { json: url('./paquete/img/ventanas.json'), png: url('./paquete/img/ventanas.png'), unshaded: true };
for (const h of HOJAS) HOJAS_ESCENA[h] = { json: url(`../img/objetos/${h}.json`), png: url(`../img/objetos/${h}.png`) };

// ---- los faroles, como en el demo de WeedJS: luz cálida, unos 63 m de alcance, sus sombras a 260 px, un halo chico en la lamparita ----
const FAROL_COLOR = 0xffdcaa;
const FAROL_RADIO = 10 * Math.sqrt(1800 * 2.2);
const FAROL_SOMBRA = 260;
const FAROL_HALO = 0.6;
const FAROL_HALO_RADIO = 35;

/** Una casa: su volumen (los puntos de los que el editor la armó: x, y desde su lugar, z en px de pantalla), para las sombras del sol y
 * de los faroles. Sus caras son decoraciones del mundo que pone preload, suyas (owner): su propio volumen no les tira sombra. */
export class Casa extends GameObject {
  static isStatic = true;
  static components = [ShadowCaster];

  onSpawned(config = {}) {
    if (Array.isArray(config.sp) && config.sp.length >= 12) this.shadowCaster.setHull(config.sp, { floorScaleY: 1 });
    else this.shadowCaster.clear();
  }
}

/** [x, y] de un valor de config: un par, un número para los dos, o los de por defecto. */
function par(valor, x, y) {
  if (Array.isArray(valor)) return [valor[0] ?? x, valor[1] ?? y];
  if (typeof valor === 'number') return [valor, valor];
  return [x, y];
}

/**
 * Un árbol: el tronco es su sprite, la sombra es la silueta del árbol entero (`sil`), y sus ramas con hojas cuelgan de él y se
 * mecen (`ramas`: las decoraciones que el paquete le cuelga, con sus nombres del atlas ya resueltos en preload). `fl` lo espeja.
 */
export class Arbol extends GameObject {
  static isStatic = true;
  static components = [SpriteRenderer, ShadowCaster];

  onSpawned(config = {}) {
    const espejo = config.fl ? -1 : 1;
    const silueta = config.sil ? nombreArbol(config.sil) : '';
    const [silAnclaX, silAnclaY] = par(config.silAnchor, 0.5, 1);
    const [silEscalaX, silEscalaY] = par(config.silScale, 1, 1);
    if (config.trunk) {
      this.setSprite(nombreArbol(config.trunk));
      const [anclaX, anclaY] = par(config.trunkAnchor, 0.5, 1);
      const [escalaX, escalaY] = par(config.trunkScale, 1, 1);
      this.spriteRenderer.anchorX = anclaX;
      this.spriteRenderer.anchorY = anclaY;
      this.setScale(escalaX * espejo, escalaY);
      if (silueta) this.shadowCaster.setSprite({ frame: silueta, anchorX: silAnclaX, anchorY: silAnclaY, scaleX: silEscalaX * espejo, scaleY: silEscalaY });
    } else if (silueta) {
      // sin tronco propio: la silueta es su sprite, invisible, sólo para la sombra
      this.setSprite(silueta);
      this.spriteRenderer.anchorX = silAnclaX;
      this.spriteRenderer.anchorY = silAnclaY;
      this.setScale(silEscalaX * espejo, silEscalaY);
      this.alpha = 0;
    }
    const r = config.ramas;
    if (!r) return;
    for (let i = 0; i < r.textura.length; i++) {
      const extra = { anchorX: r.anchorX[i], anchorY: r.anchorY[i], rotation: r.rotation[i] * espejo, sway: r.mece[i] === 1, swayAmplitude: r.amplitud[i], swayFrequency: r.frecuencia[i] };
      if (r.skewX) extra.skewX = r.skewX[i];
      if (r.skewY) extra.skewY = r.skewY[i];
      if (r.sortOffsetY) extra.sortOffsetY = r.sortOffsetY[i];
      this.addDecoration(r.textura[i], r.x[i] * espejo, r.y[i], r.scaleX[i] * espejo, r.scaleY[i], r.innerZ[i], extra);
    }
  }
}

/** Un cuadro de la hoja de árboles por su nombre del atlas, lo haya escrito el paquete con el prefijo de la hoja o no. */
function nombreArbol(nombre) {
  return nombre.startsWith('arboles_') ? nombre : `arboles_${nombre}`;
}

/** Un farol: sólo su luz (su dibujo es una decoración), a la altura de su lamparita (`alto`), con el halo ahí (`haloY` px de pantalla
 * arriba de su lugar). Se prende y se apaga con la hora desde la página (VistaScene.prenderFaroles). */
export class Farol extends GameObject {
  static isStatic = true;
  static components = [LightEmitter];

  onSpawned(config = {}) {
    const luz = this.lightEmitter;
    luz.color = FAROL_COLOR;
    luz.elevation = config.alto || 0;
    luz.glowOffsetY = -(config.haloY || 0);
    luz.glow = FAROL_HALO;
    luz.glowRadius = FAROL_HALO_RADIO;
    luz.shadowRange = FAROL_SOMBRA;
    luz.radius = 0;
    luz.active = 0;
  }
}

// ---- lo que el paquete pone como decoraciones: cada clase, con lo que comparten sus decoraciones ----
// hoja: la hoja del editor de sus nombres (un nombre sin su prefijo lo toma); objeto: sus nombres son objetos del catálogo del editor
// (editor/recursos/objetos.js); guardar: sus decoraciones se anotan (las ventanas, que se prenden de noche)
const CLASES = {
  Cara: { anchorX: 0.5, anchorY: 0.5 },
  Accesorio: { anchorX: 0.5, anchorY: 0.5 },
  Grafiti: { hoja: 'grafitis', anchorX: 0.5, anchorY: 0.5 },
  Ventana: { hoja: 'ventanas', anchorX: 0.5, anchorY: 0.5, alpha: 0, guardar: true },
  Rama: { hoja: 'arboles', anchorX: 0.5, anchorY: 1 },
  Cable: { textura: '_white', anchorX: 0, anchorY: 0.5, scaleY: 1 / 8, tint: 0x17171b, alpha: 0.9, layer: 'cables' },
  Linea: { textura: '_white', anchorX: 0, anchorY: 0.5, scaleY: 1.5 / 8, tint: 0xf2f2ea, alpha: 0.8, layer: 'stains' },
  Prop: { objeto: true },
  Sombra: { objeto: true, layer: 'bakedShadows', alpha: 0.45 },
};
/** Las listas que Decoration.spawnMany toma, una por decoración. */
const LISTAS = ['scaleX', 'scaleY', 'rotation', 'alpha', 'tint', 'sortOffsetY', 'skewX', 'skewY', 'faceNormalX', 'faceNormalY', 'faceNormalZ', 'faceHeight', 'innerZ'];
/** Las que spawnMany no toma: una decoración por vez. */
const DE_A_UNA = ['anchorX', 'anchorY', 'sway'];

/** El nombre del atlas de una entrada de la paleta de una clase. */
function nombreAtlas(clase, nombre) {
  const hoja = clase.hoja;
  if (!hoja || nombre.startsWith('_') || nombre.startsWith(`${hoja}_`)) return nombre;
  return `${hoja}_${nombre}`;
}

/** Un número de un nombre, así cada planta se mece a su ritmo (igual en cada carga). */
function hashNombre(nombre) {
  let h = 0;
  for (let i = 0; i < nombre.length; i++) h = (h * 31 + nombre.charCodeAt(i)) | 0;
  return Math.abs(h);
}
/** Un número parejo de 0 a 1 de un punto (para lo que cambia de un lugar a otro sin sortear). */
function azarDe(x, y, k = 0) {
  const s = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453;
  return s - Math.floor(s);
}

export class VistaScene extends Scene {
  static config = {
    worldWidth: META.WW,
    worldHeight: META.WH,
    seed: 7,
    assets: { maxAtlasWidth: 8192, maxAtlasHeight: 4096 },
    // sin física: nada choca, nada se mueve
    physics: { enabled: false },
    logic: { numberOfLogicWorkers: 1 },
    particle: { maxParticles: 0, decals: false },
    decoration: { maxDecorations: DECORACIONES, maxAttachedDecorationsPerEntity: 32 },
    // el barrio es pixel art: el atlas se lee nearest, como en el demo
    renderer: { backend: BACKEND, ySort: true, atlasScaleMode: 'nearest' },
    preRender: { startFadingDecorationsAtZoom: 0.2, hideDecorationsAtZoom: 0.1, cullingRatio: 0.3 },
    // la cámara del editor: el piso SYN de alto por cada px de ancho, un px de altura sube CZ en pantalla
    camera: { floorScaleY: META.SYN, heightScaleY: META.CZ },
    lighting: {
      enabled: true,
      lightGlow: 'sprite',
      baseAmbient: 0.04,
      maxLights: 1024,
      maxVolumes: CASAS + 16,
      shadowsEnabled: true,
      sunShadows: 'map',
      lampShadows: 'map',
      selfShadow: true,
      maxShadowCastingLights: 16,
      maxShadowsPerLight: 64,
      maxShadowsPerEntity: 2,
      resolution: RESOLUCION,
      shadowResolution: RESOLUCION,
      // el sol del lado de la cámara (si no, toda pared que se ve estaría contra la luz) y a lo sumo a 60°; skyLight 0,5: una pared a
      // la sombra guarda la mitad de su luz, como la ilumina el editor. El reloj quieto: la hora la mueven Z, X, J y la barra
      sun: {
        enabled: true, angle: 135, elevation: 40, intensity: 1, color: 0xfff4e0, shadowAlpha: 0.5, startHour: HORA,
        shadowAngleOffset: 0, maxElevation: 60, skyLight: 0.5,
        dayCycle: { enabled: false, speed: 1, dayDurationMinutes: 8 },
        night: { intensity: 0, color: 0x5473f2, from: 0.4, to: 0.1 },
      },
    },
    layers: {
      // el piso, pixel por pixel con el shader de la escena Buenos Aires (el mismo mundo, las mismas texturas y uniforms que allá);
      // guardado mientras la cámara no se mueve
      floor: {
        zIndex: 0.5,
        shader: {
          fragment: { webgl: url('./weed/floor.frag'), webgpu: url('./weed/floor.wgsl') },
          cache: true,
          worldRect: { width: META.WW, height: META.WH },
          textures: [
            { name: 'cellA', format: 'rgba8unorm', size: { width: META.CW, height: META.CH } },
            { name: 'cellB', format: 'rgba8unorm', size: { width: META.CW, height: META.CH } },
            { name: 'wealth', format: 'r8unorm', size: { width: META.WG, height: META.HG } },
            { name: 'noiseT', format: 'rgba8unorm', size: { width: 256, height: 256 } },
            { name: 'segs', format: 'rgba8unorm', size: { width: 12, height: META.NS } },
            { name: 'pits', format: 'rgba8unorm', size: { width: META.PW || 1, height: META.PH || 1 } },
          ],
          uniforms: {
            uMW: f32(META.MW), uMH: f32(META.MH), uK: f32(META.K), uSF: f32(META.SF), uSYN: f32(META.SYN), uGC: f32(META.GC),
            uCW: f32(META.CW), uCH: f32(META.CH), uWG: f32(META.WG), uHG: f32(META.HG), uPW: f32(META.PW || 1), uPH: f32(META.PH || 1),
            uRX: f32(ROTONDA ? ROTONDA.mx : 0), uRY: f32(ROTONDA ? ROTONDA.my : 0), uRI: f32(ROTONDA ? ROTONDA.ri : 0), uRE: f32(ROTONDA ? ROTONDA.re : 0),
          },
        },
      },
      stains: { zIndex: 1.4, ySorting: false, maxItems: Math.max(1000, cuenta('nLineas') + 100) },
      // las sombras dibujadas de los objetos (sh_*) se van con el sol
      bakedShadows: { zIndex: 1.6, ySorting: false, maxItems: Math.max(2000, cuenta('nProps')), alphaBySun: { from: 0.143, to: 0.857 } },
      cables: { zIndex: 3.5, ySorting: false, maxItems: Math.max(1000, cuenta('nCables') + 100) },
    },
  };

  static assets = { spritesheets: HOJAS_ESCENA };

  static sharedResources = [
    [DatosPiso, {
      cellA: { type: Uint8Array, length: META.CW * META.CH * 4 },
      cellB: { type: Uint8Array, length: META.CW * META.CH * 4 },
      wealth: { type: Uint8Array, length: META.WG * META.HG },
      noise: { type: Uint8Array, length: 256 * 256 * 4 },
      segs: { type: Uint8Array, length: META.NS * 48 },
      pits: { type: Uint8Array, length: (META.PW || 1) * (META.PH || 1) * 4 },
    }],
  ];

  static entities = [
    [Casa, CASAS + 8],
    [Arbol, ARBOLES + 8],
    [Farol, FAROLES],
  ];

  focoX = META.WW / 2;
  focoY = META.WH / 2;
  zoom = ZOOM;
  arrastreX = NaN;
  arrastreY = NaN;
  /** Los faroles: su entidad, su radio, la hora en que se prende y la hora en que se apaga (cada uno a su minuto). */
  faroles = [];
  /** Las ventanas prendidas de noche: su decoración, su hora de prenderse y la de apagarse (-1: no se prende nunca). */
  ventanas = [];
  proxima = 0;
  avisos = new Set();
  /** El catálogo de objetos del editor (editor/recursos/objetos.js, que la página carga) y lo que la vista ya sacó de él. */
  objetos = null;
  cacheObjetos = new Map();
  conteo = { casas: 0, arboles: 0, objetos: 0, decoraciones: 0 };

  avisar(texto) {
    if (this.avisos.has(texto)) return;
    this.avisos.add(texto);
    console.warn('vista: ' + texto);
  }

  async preload() {
    estado('el barrio: leyendo el paquete…');
    const [respuesta, piso] = await Promise.all([fetch(url(`./paquete/${META.escena}`)), leerGzip(url('./paquete/piso.bin.gz'))]);
    if (!respuesta.ok) throw new Error(`vista/paquete/${META.escena}: HTTP ${respuesta.status}`);
    const doc = await respuesta.json();
    this.llenarPiso(piso);
    this.objetos = globalThis.OBJETOS_EDITOR || null;
    if (!this.objetos) this.avisar('no está el catálogo de objetos del editor (editor/recursos/objetos.js): los objetos no se ven');
    const prefabs = doc.prefabs || {};
    let hechas = 0, desde = performance.now();
    for (const e of doc.entities || []) {
      const prefab = e.prefab ? prefabs[e.prefab] : null;
      const clase = e.class ?? prefab?.class;
      const config = { ...(prefab?.config || {}), ...(e.config || {}) };
      const decos = [...(prefab?.decorations || []), ...(e.decorations || [])];
      if ((prefab?.children?.length || e.children?.length) && !this.avisos.has('hijos')) this.avisar('hay entidades con hijos: la vista no los pone');
      this.ponerEntidad(clase, e.x, e.y, config, decos);
      if ((++hechas & 255) === 0 && performance.now() - desde > 40) {
        estado(`el barrio: ${hechas} de ${doc.entities.length} cosas`);
        await new Promise((listo) => setTimeout(listo, 0));
        desde = performance.now();
      }
    }
    for (const r of doc.decorations || []) this.ponerDecoraciones(r, 0, 0, -1);
    if (FOCO.length === 2 && FOCO.every(Number.isFinite)) {
      this.focoX = FOCO[0];
      this.focoY = FOCO[1];
    } else if (Array.isArray(META.inicio)) {
      this.focoX = META.inicio[0];
      this.focoY = META.inicio[1];
    }
    estado('');
  }

  /** Los datos del piso (piso.bin, abierto) en la memoria compartida y de ahí a las texturas de la capa del piso. */
  llenarPiso(bytes) {
    const partes = META.pisoPartes || {};
    for (const [parte, campo] of [['cellA', 'cellA'], ['cellB', 'cellB'], ['wealth', 'wealth'], ['noise', 'noise'], ['segs', 'segs'], ['pits', 'pits']]) {
      if (partes[parte]) DatosPiso[campo].set(bytes.subarray(partes[parte][0], partes[parte][0] + partes[parte][1]));
    }
    const capa = Layer.get('floor');
    capa.updateTexture('cellA', DatosPiso.cellA);
    capa.updateTexture('cellB', DatosPiso.cellB);
    capa.updateTexture('wealth', DatosPiso.wealth);
    capa.updateTexture('noiseT', DatosPiso.noise);
    capa.updateTexture('segs', DatosPiso.segs);
    if (partes.pits) capa.updateTexture('pits', DatosPiso.pits);
  }

  /** Una entidad del paquete: una casa, un árbol, un objeto (acá, una decoración y, si tiene lamparita, un farol); un lugar para un
   * auto no (no hay autos). */
  ponerEntidad(clase, x, y, config, decos) {
    if (clase === 'Casa') {
      const casa = Casa.spawn({ x, y, sp: config.sp });
      const indice = casa ? casa.index : -1;
      this.conteo.casas++;
      for (const r of decos) {
        if (r.attached) this.avisar(`decoraciones colgadas de una casa (${r.class}): la vista no las pone`);
        else this.ponerDecoraciones(r, x, y, indice);
      }
      // un poste de madera con lámpara (las calles de tierra, las villas): ilumina su esquina, la lámpara a 50 px, el halo a 7 m
      if (config.k === 'poste' && config.l) this.ponerFarol(x, y, 50, 7 * META.CZ * META.SF, 574);
      return;
    }
    if (clase === 'Arbol') {
      const ramas = this.ramasDe(decos.filter((r) => r.attached));
      for (const r of decos) if (!r.attached) this.ponerDecoraciones(r, x, y, -1);
      if (Arbol.spawn({ x, y, trunk: config.trunk, trunkAnchor: config.trunkAnchor, trunkScale: config.trunkScale, sil: config.sil, silAnchor: config.silAnchor, silScale: config.silScale, fl: config.fl, ramas })) this.conteo.arboles++;
      return;
    }
    if (clase === 'Prop' || clase === 'Semaforo' || clase === 'Fuente') {
      const nombre = config.f || (clase === 'Semaforo' ? 'u_semaforo' : '');
      if (nombre) this.ponerObjeto(nombre, x, y, config);
      for (const r of decos) if (!r.attached) this.ponerDecoraciones(r, x, y, -1);
      return;
    }
    if (clase === 'LugarAuto') return;
    this.avisar(`"${clase}" no es una clase que la vista ponga: esas entidades no se ven`);
  }

  /** Un objeto del catálogo del editor parado en (x, y): su dibujo, y su luz si tiene lamparitas. */
  ponerObjeto(nombre, x, y, config) {
    const o = this.objeto(nombre);
    if (!o) return;
    const escalaX = typeof config.scaleX === 'number' ? config.scaleX : config.fl ? -o.escala : o.escala;
    const escalaY = typeof config.scaleY === 'number' ? config.scaleY : o.escala;
    if (Decoration.spawn({ texture: o.textura, x, y, anchorX: o.anclaX, anchorY: o.anclaY, scaleX: escalaX, scaleY: escalaY, ...(o.mece || {}) }) >= 0) this.conteo.objetos++;
    if (o.lamparitas.length) {
      // la altura de las lamparitas sobre el pie: en pantalla (px del dibujo por su escala), y en px de altura (sobre CZ)
      let arriba = 0;
      for (const [, by] of o.lamparitas) arriba += (o.oy - by) * Math.abs(escalaY);
      arriba /= o.lamparitas.length;
      this.ponerFarol(x, y, arriba / META.CZ, arriba, FAROL_RADIO * (1 + 0.2 * (o.lamparitas.length - 1)));
    }
  }

  ponerFarol(x, y, alto, haloY, radio) {
    const farol = Farol.spawn({ x, y, alto, haloY });
    if (!farol) return;
    // cada uno a su minuto: se prende entre las 18 y las 19, se apaga entre las 6 y las 7
    this.faroles.push({ indice: farol.index, radio, prende: 18 + azarDe(x, y, 1), apaga: 6 + azarDe(x, y, 2) });
  }

  /** Lo que la vista usa de un objeto del catálogo del editor (su hoja y cuadro, ancla, escala, si se mece, sus lamparitas), o null. */
  objeto(nombre) {
    if (this.cacheObjetos.has(nombre)) return this.cacheObjetos.get(nombre);
    const f = this.objetos?.frames?.[nombre];
    let o = null;
    if (!f) this.avisar(`el objeto "${nombre}" no está en el catálogo del editor: no se ve`);
    else {
      const escala = f.hoja === 'viejos' ? 1 : this.objetos.escala || 0.6;
      o = {
        textura: `${f.hoja}_${f.cuadro}`, anclaX: f.ox / f.w, anclaY: f.oy / f.h, escala, oy: f.oy, lamparitas: Array.isArray(f.luz) ? f.luz : [],
        // las plantas se tuercen desde el pie, cada especie a su ritmo
        mece: f.mece ? { swaySkew: true, swayAmplitude: 0.03, swayFrequency: 0.45 + (hashNombre(nombre) % 40) / 100 } : null,
      };
    }
    this.cacheObjetos.set(nombre, o);
    return o;
  }

  /**
   * Las decoraciones de un registro del paquete, corridas (dx, dy) (el lugar de su entidad), de su entidad `dueño` (-1: de nadie):
   * todas juntas (Decoration.spawnMany) si se puede, una por vez si traen anclas o vaivén propios; los objetos, por objeto.
   */
  ponerDecoraciones(r, dx, dy, dueno) {
    const clase = CLASES[r.class];
    const n = Array.isArray(r.x) ? r.x.length : 0;
    if (!clase) { this.avisar(`"${r.class}" no es una clase de decoraciones que la vista ponga: no se ven`); return; }
    if (n === 0) return;
    const paleta = Array.isArray(r.textures) ? r.textures : clase.textura ? [clase.textura] : [];
    const cuadro = (i) => paleta[Array.isArray(r.frame) ? r.frame[i] : 0];
    if (clase.objeto) {
      // cada decoración, el objeto de su nombre (el catálogo del editor dice su hoja, ancla, escala y vaivén)
      for (let i = 0; i < n; i++) {
        const o = this.objeto(cuadro(i));
        if (!o) continue;
        const escalaX = Array.isArray(r.scaleX) ? r.scaleX[i] : Array.isArray(r.scale) ? r.scale[i] : o.escala;
        const escalaY = Array.isArray(r.scaleY) ? r.scaleY[i] : Array.isArray(r.scale) ? r.scale[i] : o.escala;
        const una = { texture: o.textura, x: r.x[i] + dx, y: r.y[i] + dy, anchorX: o.anclaX, anchorY: o.anclaY, scaleX: escalaX, scaleY: escalaY, ...(o.mece || {}) };
        if (clase.layer) una.layer = clase.layer;
        if (clase.alpha !== undefined) una.alpha = clase.alpha;
        if (Array.isArray(r.rotation)) una.rotation = r.rotation[i];
        if (Decoration.spawn(una) >= 0) this.conteo.decoraciones++;
      }
      return;
    }
    const comun = {};
    for (const k of ['anchorX', 'anchorY', 'scaleY', 'tint', 'alpha', 'layer']) if (clase[k] !== undefined) comun[k] = clase[k];
    if (dueno >= 0) comun.owner = dueno;
    const texturas = new Array(n);
    for (let i = 0; i < n; i++) texturas[i] = nombreAtlas(clase, cuadro(i) ?? '_white');
    const xs = new Float64Array(n), ys = new Float64Array(n);
    for (let i = 0; i < n; i++) { xs[i] = r.x[i] + dx; ys[i] = r.y[i] + dy; }
    const config = { ...comun, count: n, texture: texturas, x: xs, y: ys };
    for (const k of LISTAS) if (Array.isArray(r[k])) config[k] = r[k];
    if (Array.isArray(r.scale)) { if (!config.scaleX) config.scaleX = r.scale; if (!Array.isArray(r.scaleY)) config.scaleY = r.scale; }
    if (clase.alpha !== undefined) config.alpha = clase.alpha;
    const indices = clase.guardar ? new Int32Array(n).fill(-1) : null;
    let puestas = 0;
    if (DE_A_UNA.some((k) => Array.isArray(r[k]))) {
      const una = { ...comun };
      for (let i = 0; i < n; i++) {
        una.texture = texturas[i]; una.x = xs[i]; una.y = ys[i];
        for (const k of LISTAS) if (Array.isArray(config[k])) una[k] = config[k][i];
        if (Array.isArray(r.anchorX)) una.anchorX = r.anchorX[i];
        if (Array.isArray(r.anchorY)) una.anchorY = r.anchorY[i];
        if (Array.isArray(r.sway)) una.sway = r.sway[i] !== 0;
        const j = Decoration.spawn(una);
        if (j < 0) break;
        if (indices) indices[i] = j;
        puestas++;
      }
    } else {
      if (indices) config.out = indices;
      puestas = Decoration.spawnMany(config);
    }
    if (puestas < n) this.avisar(`no entran todas las decoraciones (${r.class}): subí decoration.maxDecorations`);
    this.conteo.decoraciones += puestas;
    if (indices) for (let i = 0; i < n; i++) if (indices[i] >= 0) this.anotarVentana(indices[i], xs[i], ys[i]);
  }

  /** Una ventana prendida: cuatro de cada diez se prenden, cada una a su hora entre las 18:30 y las 21, y se apagan entre las 23 y la 1:30. */
  anotarVentana(indice, x, y) {
    const se = azarDe(x, y, 3) < 0.4;
    this.ventanas.push({ indice, prende: se ? 18.5 + 2.5 * azarDe(x, y, 4) : -1, apaga: se ? (23 + 2.5 * azarDe(x, y, 5)) % 24 : -1 });
  }

  /** Las ramas colgadas de un árbol (sus registros `attached`), con sus nombres del atlas y lo de cada una, para Arbol.onSpawned. */
  ramasDe(registros) {
    if (registros.length === 0) return null;
    const r = { textura: [], x: [], y: [], scaleX: [], scaleY: [], rotation: [], innerZ: [], anchorX: [], anchorY: [], mece: [], amplitud: [], frecuencia: [] };
    const opcionales = ['skewX', 'skewY', 'sortOffsetY'].filter((k) => registros.some((reg) => Array.isArray(reg[k])));
    for (const k of opcionales) r[k] = [];
    for (const reg of registros) {
      const clase = CLASES[reg.class] || { anchorX: 0.5, anchorY: 1 };
      const paleta = Array.isArray(reg.textures) ? reg.textures : [];
      const valor = (k, i, porDefecto) => (Array.isArray(reg[k]) ? reg[k][i] : porDefecto);
      for (let i = 0; i < reg.x.length; i++) {
        const nombre = paleta[Array.isArray(reg.frame) ? reg.frame[i] : 0];
        if (!nombre) continue;
        r.textura.push(nombreAtlas(clase, nombre));
        r.x.push(reg.x[i]); r.y.push(reg.y[i]);
        const escala = valor('scale', i, 1);
        r.scaleX.push(valor('scaleX', i, escala)); r.scaleY.push(valor('scaleY', i, escala));
        r.rotation.push(valor('rotation', i, 0)); r.innerZ.push(valor('innerZ', i, 0));
        r.anchorX.push(valor('anchorX', i, clase.anchorX ?? 0.5)); r.anchorY.push(valor('anchorY', i, clase.anchorY ?? 1));
        // las ramas se mecen (salvo las que el paquete dice que no), cada una a su ritmo
        r.mece.push(valor('sway', i, 1) !== 0 ? 1 : 0);
        r.amplitud.push(0.01 + 0.01 * azarDe(reg.x[i], reg.y[i], 6));
        r.frecuencia.push(0.4 + 0.3 * azarDe(reg.x[i], reg.y[i], 7));
        for (const k of opcionales) r[k].push(valor(k, i, 0));
      }
    }
    return r;
  }

  create() {
    Sun.setTimeOfDay(HORA);
    // la cámara libre de WeedJS: WASD o las flechas, la rueda (hacia el puntero); el mundo siempre llena la pantalla
    Camera.setFree(true, { arrows: true, panSpeed: 12, maxZoom: 4 });
    Camera.setZoom(this.zoom);
    Camera.centerOn(this.focoX, this.focoY);
    Camera.setFreeTarget(this.focoX, this.focoY);
    const barra = document.getElementById('hora');
    if (barra) barra.oninput = () => Sun.setTimeOfDay(+barra.value);
    const lugar = document.getElementById('lugar');
    if (lugar) lugar.textContent = `${META.lugar || 'el barrio'} (exportado ${META.fecha ? new Date(META.fecha).toLocaleString() : ''})`;
  }

  update(dtRatio = 1) {
    if (Keyboard.isPressed('j')) Sun.setTimeOfDay(HORAS.find((h) => h > (Sun.hour || 0) + 0.1) ?? HORAS[0]);
    if (Keyboard.isPressed('h')) document.getElementById('panel')?.classList.toggle('oculto');
    if (Keyboard.z) Sun.setTimeOfDay((Sun.hour + 24 - PASO_HORA * dtRatio) % 24);
    if (Keyboard.x) Sun.setTimeOfDay((Sun.hour + PASO_HORA * dtRatio) % 24);
    this.moverCamara();
    const ahora = performance.now();
    if (ahora >= this.proxima) {
      this.proxima = ahora + 250;
      this.prenderFaroles(Sun.hour);
      this.prenderVentanas(Sun.hour);
      this.mostrar();
    }
  }

  /** Cada farol prendido o apagado según la hora (se escribe sólo si cambió; una entidad recién puesta lo pisa: se vuelve a mirar). */
  prenderFaroles(hora) {
    const activo = LightEmitter.active, radio = LightEmitter.radius;
    if (!activo) return;
    for (const f of this.faroles) {
      const prendido = hora >= f.prende || hora < f.apaga ? 1 : 0;
      if (activo[f.indice] === prendido) continue;
      activo[f.indice] = prendido;
      radio[f.indice] = prendido ? f.radio : 0;
    }
  }

  /** El vidrio de cada ventana prendida, visible en su rato de la noche. */
  prenderVentanas(hora) {
    const alfa = DecorationComponent.alpha;
    if (!alfa) return;
    for (const v of this.ventanas) {
      const prendida = v.prende >= 0 && (v.prende < v.apaga ? hora >= v.prende && hora < v.apaga : hora >= v.prende || hora < v.apaga) ? 1 : 0;
      if (alfa[v.indice] !== prendida) alfa[v.indice] = prendida;
    }
  }

  /**
   * Lo que la cámara libre de WeedJS no trae: arrastrar con el mouse (o un dedo) corre su objetivo, desde donde estaba la vista al
   * empezar; pellizcar con dos dedos cambia el zoom.
   */
  moverCamara() {
    if (Mouse.count === 1) {
      const x = Mouse.canvasXAt(0), y = Mouse.canvasYAt(0);
      if (Number.isNaN(this.arrastreX)) {
        this.arrastreX = x; this.arrastreY = y; this.focoX = Camera.centerX; this.focoY = Camera.centerY;
      } else {
        const zoom = Camera.zoom || 1;
        Camera.setFreeTarget(this.focoX - (x - this.arrastreX) / zoom, this.focoY - (y - this.arrastreY) / zoom);
      }
    } else { this.arrastreX = NaN; this.arrastreY = NaN; }
    if (Mouse.count >= 2) Camera.targetZoom = Math.max(Camera.minZoom, Math.min(4, Camera.targetZoom * Mouse.pinchRatio()));
  }

  mostrar() {
    const hora = Sun.hour;
    const hh = String(Math.floor(hora)).padStart(2, '0'), mm = String(Math.floor((hora % 1) * 60)).padStart(2, '0');
    const texto = document.getElementById('horaTxt');
    if (texto) texto.textContent = `${hh}:${mm}`;
    const barra = document.getElementById('hora');
    if (barra && document.activeElement !== barra) barra.value = String(hora);
    let prendidos = 0;
    const activo = LightEmitter.active;
    if (activo) for (const f of this.faroles) if (activo[f.indice] === 1) prendidos++;
    const c = this.conteo;
    estado(`${c.casas} casas, ${c.arboles} árboles, ${c.objetos} objetos, ${c.decoraciones} decoraciones; ${prendidos} de ${this.faroles.length} faroles prendidos`);
  }
}

/** Un binario del paquete (piso.bin.gz), abierto. Si el servidor ya lo mandó abierto (Content-Encoding: gzip), tal cual. */
async function leerGzip(direccion) {
  const r = await fetch(direccion);
  if (!r.ok) throw new Error(`${direccion}: HTTP ${r.status}`);
  const bytes = new Uint8Array(await r.arrayBuffer());
  if (bytes.length < 2 || bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

/** Una línea de estado en el cartel de la página (sólo en la página: en los hilos de WeedJS no hay documento). */
function estado(texto) {
  if (typeof document === 'undefined') return;
  const el = document.getElementById('estado');
  if (el) el.textContent = texto;
}
