// La escena de WeedJS del taller de árboles (editor/arboles.html): un piso blanco, el árbol parado en él (con su sombra) y una luz,
// que es una entidad con LightEmitter. La página (arboles-editor.js) cambia la luz en vivo con `ArbolPreviewScene.luz`: la escena
// la lee en cada cuadro y la escribe en las columnas de LightEmitter de esa entidad, así mover una perilla de la luz no reinicia
// WeedJS. Sólo el árbol (su dibujo y sus mapas) obliga a cargar la escena de nuevo.
//
// Es un módulo de escena de WeedJS: no importa el motor (WEED es global en la página y en cada hilo), sin `export const` (los hilos
// lo leen por regex: va todo en clases).
const { Scene, GameObject, SpriteRenderer, ShadowCaster, LightEmitter, Decoration, Camera } = WEED;

/** El mundo (lo configura la página, en weedSceneConfig) y el pie del árbol en él. Es grande para que la cámara, que no sale del mundo, pueda
 * poner el árbol donde quiera: en cualquier tamaño de ventana. */
const MUNDO = 4096;
const PIE_X = MUNDO / 2;
const PIE_Y = MUNDO / 2;
/** Lo que mide la textura `_white` (px): el piso es una decoración de ésa, estirada. */
const LADO_BLANCO = 8;
const LADO_PISO = 6000;

/** El árbol: su dibujo (el cuadro `arboles_taller`, con sus mapas de altura y normales) parado por el pie, que proyecta su sombra
 * en modo silueta, como los árboles del barrio (vista/vistaScene.js): la sombra es la silueta del cuadro. */
export class ArbolDePrueba extends GameObject {
  static isStatic = true;
  static components = [SpriteRenderer, ShadowCaster];

  onSpawned(config = {}) {
    const anclaX = config.anclaX ?? 0.5, anclaY = config.anclaY ?? 1;
    this.setSprite('arboles_taller');
    this.spriteRenderer.anchorX = anclaX;
    this.spriteRenderer.anchorY = anclaY;
    this.shadowCaster.setSprite({ frame: 'arboles_taller', anchorX: anclaX, anchorY: anclaY });
  }
}

/** El mapa de sombras de una luz es de tamaño fijo: cuanto más alcance de sombra, más gruesos sus píxeles. Este es el tope. */
const ALCANCE_SOMBRA_MAX = 2400;

/** La luz: una entidad que sólo tiene un LightEmitter, en el pie del árbol; la luz se corre de ahí con offsetX y offsetY. */
export class LuzDePrueba extends GameObject {
  static components = [LightEmitter];

  onSpawned(config = {}) {
    LuzDePrueba.escribir(this.index, config.luz || ArbolPreviewScene.luz, config.arbol || ArbolPreviewScene.arbol, config.vista || 1500);
  }

  /** Los parámetros de la luz, en las columnas de LightEmitter de la entidad `indice` (sólo escribe lo que cambió). `vista` es qué tan lejos
   * del árbol, sobre el piso, llega lo que se ve en pantalla (px). */
  static escribir(indice, luz, arbol, vista) {
    const angulo = (luz.angulo * Math.PI) / 180;
    // WeedJS mide las distancias de una luz sobre el piso, y el piso se ve aplastado (escalaPiso): un px de y del mundo vale 1 / escalaPiso
    // px de piso. La distancia de la perilla es la del piso, así la sombra mide lo mismo desde cualquier dirección
    const libre = luz.altura - arbol.alturaReal;
    // hasta dónde cae la sombra del árbol: la punta (a alturaReal) cae más allá del pie, a distancia × alturaReal / (altura de la luz - alturaReal)
    const largo = libre > 1 ? (luz.distancia * arbol.alturaReal) / libre : Infinity;
    const llega = luz.distancia + Math.min(largo, vista) + arbol.ancho / 2;
    const valores = {
      active: 1,
      color: luz.color,
      radius: luz.alcance,
      brightness: luz.brillo,
      elevation: luz.altura,
      castShadows: luz.sombras ? 1 : 0,
      // el alcance de la sombra, justo hasta ahí (con el quinto final en que se desvanece): pasado, la luz no proyecta sombras
      shadowRange: Math.min(ALCANCE_SOMBRA_MAX, Math.max(300, llega / 0.8)),
      offsetX: Math.cos(angulo) * luz.distancia,
      offsetY: Math.sin(angulo) * luz.distancia * arbol.escalaPiso,
    };
    for (const nombre in valores) {
      const columna = LightEmitter[nombre];
      if (columna && columna[indice] !== valores[nombre]) columna[indice] = valores[nombre];
    }
  }
}

export class ArbolPreviewScene extends Scene {
  static entities = [[ArbolDePrueba, 1], [LuzDePrueba, 1]];
  static config = {};
  static assets = { spritesheets: {} };

  /** La luz como la pide la página: de dónde viene (grados, 0 a la derecha y en el sentido del reloj), a cuántos px del pie, su altura
   * sobre el piso, su alcance, su brillo, su color y si proyecta sombras. */
  static luz = { angulo: 180, distancia: 300, altura: 700, alcance: 9000, brillo: 2.5, color: 0xfff4e0, sombras: 1 };
  /** El árbol que se carga: dónde está su pie en su dibujo (0 a 1), cuánto mide en pantalla (px) y su altura real (px de altura: la de
   * pantalla sobre el coseno de la cámara), y cuánto se aplasta el piso. */
  static arbol = { anclaX: 0.5, anclaY: 1, ancho: 300, alto: 300, alturaReal: 300, escalaPiso: 0.5 };

  luzIndice = -1;
  /** El tamaño del lienzo con el que se encuadró por última vez: si la ventana cambia, se encuadra de nuevo. */
  vistaAncho = 0;
  vistaAlto = 0;

  /** La cámara: el árbol ocupa la mitad del alto de la vista (o más de la mitad del ancho, si no entra), con el pie hacia abajo y lugar
   * debajo para la sombra. Así se ve entero, sea cual sea el tamaño de la ventana. */
  encuadrar() {
    const { arbol } = ArbolPreviewScene;
    const ancho = Camera.canvasWidth, alto = Camera.canvasHeight;
    if (!(ancho > 0 && alto > 0)) return;
    this.vistaAncho = ancho;
    this.vistaAlto = alto;
    const zoom = Math.max(0.4, Math.min(2.5, (0.5 * alto) / arbol.alto, (0.55 * ancho) / arbol.ancho));
    Camera.zoom = zoom;
    Camera.setZoom(zoom);
    // la cámara libre sigue su objetivo (setFreeTarget): centerOn sola no se queda
    const mirar = (y) => { Camera.centerOn(PIE_X, y); Camera.setFreeTarget(PIE_X, y); };
    mirar(PIE_Y);
    // el piso está aplastado: lo que vale en pantalla un px del mundo hacia abajo (con el zoom), para subir la cámara lo justo
    const pie = Camera.worldToScreen(PIE_X, PIE_Y).y, abajo = Camera.worldToScreen(PIE_X, PIE_Y + 100).y;
    const pxPorMundo = (abajo - pie) / 100;
    if (pxPorMundo > 0) mirar(PIE_Y - (0.24 * alto) / pxPorMundo);
  }

  create() {
    const { arbol, luz } = ArbolPreviewScene;
    Camera.setFree(true, /*{ arrows: false, panSpeed: 0 }*/);
    this.encuadrar();
    if (Decoration.spawn({ texture: '_white', layer: 'piso', x: PIE_X, y: PIE_Y, anchorX: 0.5, anchorY: 0.5, scaleX: LADO_PISO / LADO_BLANCO, scaleY: LADO_PISO / LADO_BLANCO }) < 0) {
      throw new Error('WeedJS no pudo poner el piso.');
    }
    if (!ArbolDePrueba.spawn({ x: PIE_X, y: PIE_Y, anclaX: arbol.anclaX, anclaY: arbol.anclaY })) {
      throw new Error('WeedJS no pudo poner el árbol.');
    }
    const entidad = LuzDePrueba.spawn({ x: PIE_X, y: PIE_Y, luz: { ...luz }, arbol: { ...arbol }, vista: this.vistaSobrePiso() });
    if (!entidad) throw new Error('WeedJS no pudo poner la luz.');
    this.luzIndice = entidad.index;
  }

  /** Qué tan lejos del árbol llega lo que se ve, sobre el piso (px de piso): la esquina más lejana de la vista, con el zoom de ahora. */
  vistaSobrePiso() {
    const zoom = Camera.zoom || 1, piso = ArbolPreviewScene.arbol.escalaPiso;
    return Math.hypot(Camera.canvasWidth / (2 * zoom), Camera.canvasHeight / (2 * zoom * piso));
  }

  update() {
    if (Camera.canvasWidth !== this.vistaAncho || Camera.canvasHeight !== this.vistaAlto) this.encuadrar();
    if (this.luzIndice >= 0) LuzDePrueba.escribir(this.luzIndice, ArbolPreviewScene.luz, ArbolPreviewScene.arbol, this.vistaSobrePiso());
  }
}
