# El paquete de un barrio (packageFormat 1)

Lo que exporta el Editor de Barrios (📦 Exportar en el editor, o `node herramientas/reexportar.js <barrio> --sal <carpeta>`) y lee
el demo de WeedJS (`demos/buenosAiresScene`). Es el contrato de DX-BARRIOS (en el repo de WeedJS,
`docs/internal/DX_BARRIOS_DESIGN.md`): si cambia algo de acá, cambia `packageFormat` y el demo lo rechaza con un error que nombra
el archivo.

## Los archivos

```
<barrio>/                         en WeedJS: demos/buenosAiresScene/barrio/
  <barrio>.scene.json             el archivo de escena: formato 1 del editor visual de WeedJS más cuatro extensiones; texto plano
  meta.js                         export const META = { … }: el armado que lee la clase de la escena antes de su config
  img/                            las hojas del barrio: caras0…, ventanas (sin luz), grafitis, arboles; cada una png + json
  piso.bin.gz, transito.bin.gz    binarios, con gzip
  ff_*.bin                        flowfields (WEFF, ya con gzip adentro)
```

- **Armado y contenido** (como la D0 del editor visual): el tamaño del mundo, las hojas, los binarios y los tamaños de los pools son
  armado, de la clase de la escena, que importa `meta.js`. Lo que está puesto (casas, árboles, objetos, autos, cables) es contenido,
  en el archivo de escena.
- La gente no está en el paquete: el demo la pone en celdas de vereda al azar (donde el flowfield `veredas` tiene dirección).
- El paquete no trae los objetos sueltos (plantas, macetas, basura, faroles, el semáforo…): van por su nombre estándar, el del
  catálogo del editor (las claves de `OBJETOS.frames`, `editor/recursos/objetos.js`), y el demo los trae en `demos/img/objetos`, con
  lo que es cada uno (ancla, escala, si choca y su radio, si se mece, sus lámparas, el pico de una fuente).
- Ni gente ni autos dibujados: son los estándar de WeedJS (LPC y MinZiin). El paquete da los lugares de los autos y su color.

## META (`meta.js`)

| Clave | Qué es |
| --- | --- |
| `packageFormat` | 1 |
| `editor`, `fecha`, `seed`, `knobs`, `lugar` | quién lo armó, cuándo, con qué semilla y knobs, y el barrio real (si es uno) |
| `MW`, `MH`, `MG` | el mapa en m (con su margen `MG` de cada lado) |
| `WW`, `WH` | el mundo de WeedJS en px |
| `SF`, `K`, `SYN`, `CZ` | la proyección: x de pantalla = (x + K·y)·SF; y de pantalla = (MH − y)·SYN·SF − z·CZ·SF (x, y, z en m). Oblicua sin corrimiento (K = 0), inclinada lo que diga el knob «Inclinación de la cámara» (`knobs.inclinacion`, de 25 a 60°, 30 por defecto): SYN = sin(inclinación), CZ = cos(inclinación), con 12 decimales (a 30°, 0,5 y 0,866025403784) |
| `PXM` | px de mundo por metro para lo redondo que choca (SF · (1 + SYN) / 2) |
| `escena` | el nombre del archivo de escena |
| `hojas`, `hojasCaras`, `hojasVentanas` | las hojas de `img/` (sin extensión), y cuántas son de caras y de ventanas |
| `GC`, `CW`, `CH`, `WG`, `HG`, `PW`, `PH`, `NS`, `pisoPartes` | el piso (ver «Binarios») |
| `CELL`, `peatones` | el lado de una celda de los flowfields (px) y cuántos de peatones hay (`ff_peaton0` …) |
| `transito` | `{ W, H, n, semAlto, nSem, cruces }`: la grilla de tránsito (W × H celdas de 1 m), cuántos cruces, la altura del semáforo (px), cuántos semáforos con cruce, y los cruces: `[x, y (px), con semáforo, rumbo de pantalla de la primera calle (x, y), desfasaje del ciclo (s)]` |
| `rotondas` | `[{ x, y (px), mx, my (m), ri, re (radios de la isla y de la calzada, m), sal }]`; `sal`: cada salida, `[rumbo x, rumbo y (m), corrimiento del carril de salida (m)]` |
| `inicio` | dónde arranca la cámara (px) |
| `nCasas`, `nPrefabsCasas`, `nTiles`, `nVentanas`, `nGrafitis`, `nSombraPts` | casas (entidades), sus prefabs, las piezas de sus caras y accesorios que se ponen (por casa), sus ventanas prendidas, sus grafitis, los puntos de sus sombras |
| `nArboles`, `nPrefabsArboles`, `nPiezasArboles` | árboles, sus prefabs, sus ramas colgadas (por árbol) |
| `nProps`, `nPropsSolidos`, `nSemaforos`, `nFuentes`, `nPropsDeco` | objetos sueltos: todos, los que chocan (entidades `Prop`), los semáforos y las fuentes (entidades `Semaforo` y `Fuente`) y los demás (decoraciones) |
| `nAutos`, `nAutosM`, `nChatarras`, `nPoli` | lugares de autos: todos, los que circulan, las chatarras, los patrulleros |
| `nCables`, `nLineas` | tramos de cable y líneas pintadas |
| `nDecoraciones`, `nEntidades` | todas las decoraciones que pone la escena al cargar, y todas las entidades del archivo |
| `skew` | 1 (las casas van por caras) |

## El archivo de escena

El formato 1 del editor visual de WeedJS (`src/core/sceneFile.js`, rama `visual_editor`): `format`, `script` ("../buenosAiresScene.js"),
`export` ("BuenosAiresScene"), `entities` (`name`, `class`, `x`, `y`, `rotation`, `config`), `decorations` (un registro por clase de
decoración, arreglos planos). Las claves que no conoce se guardan. Cuatro extensiones, todas genéricas:

1. **Más claves en una decoración**: `scaleX`, `scaleY`, `skewX`, `skewY`, `sortOffsetY`, `innerZ`, `faceNormalX`, `faceNormalY`,
   `faceNormalZ`, `faceHeight` (y en las ramas `anchorX`, `anchorY`, `sway`, `swayAmplitude`, `swayFrequency`).
2. **`textures`**: la paleta de cuadros de un registro; su arreglo `frame` la indexa (sin `frame`, todas son la primera).
3. **`prefabs`**: nombre → `{ class, config, decorations }`, todo relativo a la posición de la entidad. Una entidad con
   `"prefab": "<nombre>"` toma su clase (si no dice una), su config (las claves de la entidad ganan) y sus decoraciones, y suma las
   suyas (los grafitis de una casa). Un registro con `"attached": true` cuelga de la entidad (las ramas que se mecen); los demás son
   decoraciones del mundo que se ponen una vez al cargar (las caras de las casas: no cuestan nada por cuadro).
4. **`parent`** en una entidad: el nombre de otra entidad del archivo (DX-PARENT; este paquete no lo usa todavía).

En un registro, una clave que falta vale lo de siempre: `skewX`, `skewY`, `sortOffsetY`, `innerZ`, `rotation` 0; `tint` blanco;
`alpha` 1; `scaleX`, `scaleY` 1. Lo que es igual en toda la clase (el ancla, la capa) lo declara la clase de la escena.

En el disco: JSON de dos espacios, un prefab y una entidad por línea, y cada registro de las decoraciones del mundo con sus claves en
líneas propias.

### Prefabs

| Prefab | Clase | config | Decoraciones |
| --- | --- | --- | --- |
| `casa_<n>`, `esquina_<n>`, `chas_<n>`, `tapial_<n>`, `medianera_<n>`, `poste_<n>`: cada variante del catálogo (un diseño en un rumbo) | `Casa` | `k`: qué es (`house`, `esquina`, `chas`, `tapial`, `poste`); `col`: el colisionador, un polígono `[[x, y], …]` de hasta 8 vértices (px respecto del pie); `r`: si no hay polígono, un círculo (px); `sp`: la sombra, puntos `[x, y, z, …]` para `VolumeShadowCaster.setHull` con `floorScaleY: 1` (x, y en px respecto del pie; z, la altura en px de pantalla); `l`: 1 si es un poste con lámpara | `Cara`, `Accesorio`, `Ventana` |
| `arbol_<tipo>`, `arbol_<tipo>_espejo`: cada tipo de árbol, y en espejo si algún árbol lo usa así | `Arbol` | `trunk`, `trunkAnchor`, `trunkScale`: el dibujo de la entidad (el tronco); `sil`, `silAnchor`, `silScale`: la silueta para la sombra; `height` (px); `r`: el radio del colisionador (px); `fl`: 1 en el prefab en espejo (sus escalas, anclas, lugares y giros ya van dados vuelta) | `Rama` (`attached`) |

### Entidades

| Clase | Nombre | Lo propio |
| --- | --- | --- |
| `Casa` (de su prefab) | `Casa<n>` | `x`, `y`: el pie de la casa (el punto más al frente de sus cajas apoyadas); `prefab`; `config` sólo con lo que difiere del prefab (`k`, o el `col` del lote si sus cajas no dan uno); `decorations`: sus grafitis (`Grafiti`) |
| `Arbol` (de su prefab) | `Arbol<n>` | `x`, `y`: el pie del tronco; `prefab` |
| `Prop` | `Prop<n>` | un objeto suelto que choca (farol, banco, tacho, barril…): `config` `{ f, fl, o }`: `f` su nombre estándar; `fl` 1 si va en espejo; `o` cuánto va subida una planta sobre su maceta (px) |
| `Semaforo` | `Semaforo<n>` | un semáforo (el objeto `u_semaforo`): `config` `{ cr, ej, fl }`: `cr` su cruce (índice en `META.transito.cruces`) y `ej` cuál de sus dos calles muestra (0 o 1), si tiene cruce; `fl` 1 si va en espejo |
| `Fuente` | `Fuente<n>` | una fuente (un objeto con pico: `chorro` en el catálogo, como `z_fuente01`): `config` `{ f, fl }` |
| `LugarAuto` | `LugarAuto<n>` | `rotation`: el rumbo en pantalla (rad); `config` `{ color, moving, poli, burnt }`: el color del editor (`red`, `white`, `black`, `blue`, `yellow`), si circula, y `poli: true` (patrullero) o `burnt: true` (chatarra) en vez del color. El modelo lo elige el demo |

### Clases de decoraciones

| Clase | Dónde | Claves | La clase declara |
| --- | --- | --- | --- |
| `Cara` | prefab de casa | `textures`, `frame`, `x`, `y`, `scaleX`, `scaleY`, `skewX`, `skewY`, `tint`, `sortOffsetY`, `innerZ`, `faceNormalX`, `faceNormalY`, `faceNormalZ`, `faceHeight` | ancla 0,5 · 0,5 |
| `Accesorio` | prefab de casa | `textures`, `frame`, `x`, `y`, `scaleX`, `scaleY`, `sortOffsetY`, `innerZ`, `faceNormalX`, `faceNormalY`, `faceNormalZ`, `faceHeight` (un sprite: tanque, aire, antena, maceta, mueble de la terraza; su plano es vertical, de frente a la cámara, por su parte de más adelante: así la profundidad por pixel lo pone sobre su techo) | ancla 0,5 · 0,5 |
| `Ventana` | prefab de casa | las de `Cara` sin `tint`; sus cuadros, de la hoja `ventanas` (sin luz) | ancla 0,5 · 0,5; su alfa (apagada de día) |
| `Grafiti` | entidad `Casa` | las de `Cara` y `alpha` (grafitis, firmas, carteles pegados, enredaderas) | ancla 0,5 · 0,5 |
| `Rama` | prefab de árbol, `attached` | `textures`, `frame`, `x`, `y` (respecto del pie), `scaleX`, `scaleY`, `rotation`, `anchorX`, `anchorY`, `innerZ` (orden dentro del árbol: negativo detrás del tronco), `sortOffsetY`, `sway` (0 o 1), `swayAmplitude`, `swayFrequency` | |
| `Prop` | mundo | `textures` (nombres estándar), `frame`, `x`, `y`, `scaleX` (negativa: en espejo), `scaleY`, `sortOffsetY` | lo de cada objeto, de `demos/img/objetos` |
| `Cable` | mundo | `textures` (`_white`), `x`, `y` (el punto donde empieza), `rotation`, `scaleX` (largo / 8), `scaleY` (grosor / 8), `tint`, `alpha` | ancla 0 · 0,5; su capa |
| `Linea` | mundo | las de `Cable` (líneas pintadas de las canchas) | ancla 0 · 0,5; la capa del piso |

### Unidades y convenciones

El exportador las pone; el demo no convierte nada.

- Posiciones en px del mundo de WeedJS (la proyección de META); lo de un prefab, relativo a la posición de la entidad.
- Los nombres de cuadro son los del atlas de WeedJS: `<hoja>_<cuadro>` (`caras0_m12_0_0`, `arboles_fresno_r2`), o `_white`, la
  textura blanca del motor (8 × 8 px), teñida. Los objetos sueltos, por su nombre estándar.
- **La normal de una cara**, en el espacio del piso de WeedJS: x a lo largo de la pantalla, y sobre el piso hacia la cámara, z para
  arriba (la del editor convertida: `faceNormalY = K·nx − ny`). **`faceHeight`**: la altura del centro de la pieza, en px de altura
  (m × SF).
- **`innerZ`**, en el plano de una cara: el desempate de la profundidad de un mismo plano (DX-FACEDEPTH). 0 la cara misma (pared,
  techo, piso); 1 lo dibujado encima de una pared de material (una ventana, una puerta, un cartel pintado, el zócalo); 2 las piezas de
  fachada de Gemini; 3 la ventana prendida; 4 los carteles pegados; 5 los grafitis y las firmas; 6 las enredaderas; 7 el borde (el
  contorno). Un accesorio parado sobre una cara (un tanque en el techo), 1.
- **`sortOffsetY`**: la y de orden de la pieza, relativa a ella. La de una cara es el punto del piso que tiene debajo el medio de su
  borde más bajo (en una pared, su pie; una cara horizontal, al ras el borde de atrás y en alto el de adelante), y todo lo que va en
  su plano lleva la misma: `y + sortOffsetY` es idéntica en un mismo plano, así `innerZ` las ordena. Las paredes van enteras (sin
  columnas): quién tapa a quién lo decide la profundidad de cada plano, pixel por pixel. Un accesorio toma la de la cara que tiene
  detrás en pantalla. Las ramas de adelante de un árbol, 2,8 m de piso (en px) más cerca de la cámara que el tronco.
- Un objeto en espejo lleva `scaleX` negativa.

### Ejemplo (recortado)

```json
{
  "format": 1,
  "script": "../buenosAiresScene.js",
  "export": "BuenosAiresScene",
  "prefabs": {
    "casa_123": {"class":"Casa","config":{"k":"house","col":[[-119.3,-47.5],[33.1,-135.5],[103.8,-132.1],[0,0]],"sp":[-119.3,-47.5,0,33.1,-135.5,41.4]},"decorations":[{"class":"Cara","textures":["caras0_m12_0_0","_white"],"frame":[0,1],"x":[-76.21,34.5],"y":[-51.1,-20.3],"scaleX":[0.4625,5.2032],"scaleY":[0.3228,0.0673],"skewX":[-1.3072,0],"tint":[11119017,6040601],"sortOffsetY":[124.15,94.79],"innerZ":[0,7],"faceNormalX":[0,0.71],"faceNormalY":[1,0.71],"faceNormalZ":[0,0],"faceHeight":[27,30.6]},{"class":"Ventana","textures":["ventanas_v3_0_0"],"x":[12.8],"y":[-44.9],"scaleX":[0.6],"scaleY":[0.6],"sortOffsetY":[17.81],"innerZ":[3],"faceNormalX":[0],"faceNormalY":[1],"faceNormalZ":[0],"faceHeight":[25.2]}]},
    "arbol_fresno_1": {"class":"Arbol","config":{"trunk":"arboles_tronco","trunkAnchor":[0.5,0.89],"trunkScale":[0.626,0.379],"sil":"arboles_fresno_1_sil","silAnchor":[0.53,0.96],"silScale":[2.4,2.4],"height":178.2,"r":3.8},"decorations":[{"class":"Rama","attached":true,"textures":["arboles_fresno_r2"],"x":[0],"y":[-43.4],"scaleX":[0.52],"scaleY":[0.52],"rotation":[0.51],"anchorX":[0.47],"anchorY":[0.98],"innerZ":[1],"sortOffsetY":[25.2],"sway":[1],"swayAmplitude":[0.012],"swayFrequency":[0.53]}]}
  },
  "entities": [
    {"name":"Casa1","x":14416.92,"y":5751.31,"prefab":"casa_123","decorations":[{"class":"Grafiti","textures":["grafitis_gr_big_3_t2"],"x":[12.5],"y":[-30],"scaleX":[0.35],"scaleY":[0.52],"tint":[13948116],"sortOffsetY":[4.93],"innerZ":[5],"faceNormalX":[0],"faceNormalY":[1],"faceNormalZ":[0],"faceHeight":[20],"alpha":[0.8]}]},
    {"name":"Arbol1","x":14131,"y":3774.3,"prefab":"arbol_fresno_1"},
    {"name":"Prop1","class":"Prop","x":14200.2,"y":3801.5,"config":{"f":"u_farol_hierro"}},
    {"name":"Semaforo1","class":"Semaforo","x":15020.4,"y":4410.8,"config":{"cr":12,"ej":0}},
    {"name":"Fuente1","class":"Fuente","x":13608.4,"y":5373.7,"config":{"f":"z_fuente01"}},
    {"name":"LugarAuto1","class":"LugarAuto","x":19637.6,"y":6151.2,"rotation":2.39,"config":{"color":"blue","moving":true}}
  ],
  "decorations": [
    {
      "class": "Prop",
      "textures": ["plm_t_fmaceta19","yy_z_avena_2"],
      "frame": [0,1],
      "x": [14250,14262],
      "y": [3810,3812],
      "scaleX": [0.6,-0.6],
      "scaleY": [0.6,0.6],
      "sortOffsetY": [0,0]
    },
    {
      "class": "Cable",
      "textures": ["_white"],
      "x": [19769.3],
      "y": [5698.8],
      "rotation": [2.29],
      "scaleX": [33.9],
      "scaleY": [0.125],
      "tint": [1513243],
      "alpha": [0.9]
    }
  ]
}
```

## Las hojas (`img/`)

PNG con su JSON tipo TexturePacker (`frames`, `animations` con un cuadro por animación, `meta`), de 2048 px de ancho. WeedJS arma el
atlas al cargar.

- `caras0`, `caras1`…: las piezas de las caras de las casas (los fondos de material, lo dibujado, las piezas de fachada, los
  techos, los accesorios, el medio cuadrado blanco de los triángulos lisos). Una pieza igual a otra va una sola vez.
- `ventanas`: las ventanas prendidas (el vidrio en un color cálido), con `"unshaded": true` en su `meta`: WeedJS no las ilumina ni las
  oscurece de noche.
- `grafitis`: los grafitis grandes en sus tonos, las letras de las firmas, los carteles y las enredaderas.
- `arboles`: los troncos, las ramas y la cima de cada especie, y la silueta de cada tipo (`<tipo>_sil`, al 0,25).

## Los binarios

- `piso.bin.gz`: los datos del shader del piso (en el demo, `floor.frag`/`floor.wgsl`), partes seguidas alineadas a 4 bytes;
  `META.pisoPartes` dice `nombre: [desde, largo]` de cada una:
  - `cellA`, `cellB` (CW × CH celdas de `GC` = 0,5 m, RGBA8): en `cellA` dos calles candidatas (id + 1 en 16 bits, 0 ninguna) y en
    `cellB` la tercera, el tipo de vereda (| 16 si está rota; tierra donde faltan las baldosas) y el piso del patio (| 16 si está gastado);
  - `wealth` (WG × HG celdas de 10 m, u8): la riqueza;
  - `noise` (256 × 256, RGBA8): cuatro ruidos;
  - `segs` (NS calles × 48 bytes): 24 números u16 en punto fijo por calle: a.x, a.y, dir.x, dir.y, n.x, n.y, largo, medio ancho,
    vereda, cantero, prioridad, riqueza, tipo, material, 0 (era la franja de pasto de la vereda), puntas y hasta 8 cruces (posiciones:
    (v + 20) · 50; vectores: (v + 1) · 32 767,5; largos: v · 50; anchos: v · 1000; enteros tal cual; 65 535 = ninguno). La prioridad es la
    clase (4 avenida, 3 calle, 2 pasaje, 1 pasillo) más 5000 por escalón de material (4 asfalto, 3 adoquín, 2 asfalto roto, 1 tierra): en
    la calzada de varias calles gana la de menos (distancia − medio ancho) − prioridad · 0,01. Las puntas, un byte por extremo (a, y b · 256):
    0, termina en redondo; v, llena la bocacalle: sigue (v − 1) · 0,1 m, en todo su ancho, sobre la calzada de calles peores;
  - `pits` (PW × PH celdas de 2 m, RGBA8): una cazuela por celda: su centro en la celda, su ángulo, su tipo (| 4 con pasto);
  - `patios` (CW × CH, u8): el rumbo de cada lote, módulo 90° en 256 pasos (las baldosas del patio van alineadas con la casa).
- `transito.bin.gz`: la grilla del tránsito, `META.transito.W` × `H` celdas de 1 m, Uint16: bits 0-3 la velocidad máxima (1 = 20 km/h,
  2 = 30, 3 = 40, 4 = 60), bits 4-5 la zona (1 = antes de la senda, donde se para; 2 = el cruce y la senda), bits 6-15 el cruce + 1.
- `ff_*.bin`: los flowfields en el formato binario de WeedJS, versión 1: 24 bytes de encabezado ("WEFF", versión, compresión 1 =
  gzip, ancho y alto en celdas, lado de la celda en px) y las celdas fila por fila desde arriba, x e y en Int8 (−127 a 127; 0, 0 =
  sin dirección). `peaton0`… (destinos de la gente), `veredas` (vuelta manzana; también la máscara de veredas) y `calles` (los
  autos, por su carril).
