# Editor de Barrios

Arma barrios porteños y del conurbano, inventados o reales (Parque Chas; Carabobo al 1500 y la villa 1-11-14), y los exporta como
un paquete para WeedJS: el demo `demos/buenosAiresScene` del motor muestra Parque Chas desde ese
paquete, con la luz de WeedJS, la gente LPC y los autos MinZiin estándar. El juego que vivía acá (la escena, la gente, los autos)
pasó a ese demo; este repo es sólo el editor.

## Cómo correrlo

- `node herramientas/servir.js 8000` y abrí `http://localhost:8000/editor/`.
- El taller de árboles está en `http://localhost:8000/editor/arboles.html`. Live Server usa los encabezados para WeedJS definidos en `.vscode/settings.json`; si ya estaba iniciado, reinicialo para aplicarlos.
- `?semilla=N` abre ese barrio. Los knobs (el panel de la derecha) quedan guardados en el navegador.
- 🎲 otra semilla; 🚗 manejar un auto por el barrio; 🏠 la casa en 3D; los botones de capas y de depuración, en el panel.

## Exportar

1. Tocás los knobs (mapa, loteos, riqueza, calles, casas, árboles, gente y autos, luz) y elegís la semilla. Con `real` en 1 o 2 no se
   inventa: sale Carabobo o Parque Chas, con datos de verdad.
2. **📦 Exportar** baja un zip con la carpeta del barrio (`parquechas/`, `carabobo/`, o `barrio/` para uno inventado): el paquete.
3. O sin manos, con el editor servido en el 8010:
   `node herramientas/reexportar.js parquechas --sal <carpeta>` (por ejemplo `--sal <WeedJS>/demos/buenosAiresScene/barrio`). Abre el
   editor en un Chromium sin ventana con la semilla y los knobs de la receta del barrio (`barrios/parquechas.json`), exporta,
   desempaqueta en la carpeta, borra lo del paquete viejo que ya no va, y dice qué archivos cambiaron. `--knob clave=valor` cambia un
   knob (y queda en la receta); `--con-ventana` muestra el navegador. Un barrio entero tarda unos minutos y sale igual byte a byte si
   el código no cambió.

## Verlo en WeedJS

**👁 WeedJS** exporta el barrio y lo abre en otra pestaña tal como lo dibuja WeedJS (`vista/`): las casas con sus caras y la luz de
WeedJS (el sol, sus sombras, la autosombra, los faroles de noche), los grafitis, las ventanas prendidas, los árboles con su sombra, los
objetos y los cables, sobre el piso que exporta el editor, dibujado con el shader de la escena Buenos Aires del demo. Sin autos y sin
gente: es para mirar lo que exporta el editor, no la escena del demo.

- Necesita el editor servido con `herramientas/servir.js` (recibe el paquete y lo deja en `vista/paquete`) y lo de WeedJS en `vista/weed`:
  `node herramientas/traer_weed.js [carpeta de WeedJS]` copia los bundles de su `dist/` y el shader del piso de su demo
  (`demos/buenosAiresScene/floor.frag` y `.wgsl`), sin tocar ese repo; otra vez cuando WeedJS cambia. Las dos carpetas quedan fuera de git.
- En la vista: la cámara libre de WeedJS (WASD o las flechas, la rueda hacia el puntero; el mundo siempre llena la pantalla), y además
  arrastrar y pellizcar; Z y X la hora; J salta a mediodía, tarde, noche y amanecer; H esconde el cartel. En la URL: `?hora=21`,
  `?foco=x,y`, `?zoom=3`, `?backend=webgpu`, `?debug=1` (el panel de WeedJS).
- Sin el botón: `node herramientas/reexportar.js parquechas --sal vista/paquete` y abrir `/vista/`.
- Una foto sin abrir el navegador: `node herramientas/foto_vista.js --sal foto.png --foco x,y --zoom 3 --hora 15` (con el Chrome
  instalado y su placa).

## El paquete

`FORMATO.md` lo cuenta entero. En corto:

- `<barrio>.scene.json`: el archivo de escena (formato 1 del editor visual de WeedJS y sus extensiones). Cada diseño de casa en un
  rumbo es un prefab con sus caras; cada tipo de árbol, un prefab con sus ramas; las entidades son las casas (con sus grafitis), los
  árboles, los objetos que chocan y los lugares de autos; las decoraciones del mundo, los objetos que no chocan, los cables y lo
  pintado en el piso.
- `meta.js`: el armado (tamaños, proyección, hojas, binarios, cuántos de cada cosa).
- `img/`: las hojas del barrio: las caras de las casas, las ventanas prendidas (sin luz), los grafitis y los árboles.
- `piso.bin.gz`, `transito.bin.gz`, `ff_*.bin`: el piso (para el shader del demo), la grilla del tránsito y los flowfields.
- Los objetos sueltos van por su nombre estándar (el del catálogo del editor): el demo los trae en `demos/img/objetos`, con lo que es
  cada uno. El paquete no lleva `img/objetos`.

## La proyección

Mundo de WeedJS = píxeles de la proyección del editor: 18 px por metro a lo ancho, el piso aplastado a `SYN` y las alturas a `CZ`,
sin corrimiento de costado (`K` = 0). La inclinación de la cámara es un knob, «Inclinación de la cámara» (grupo Cámara, de 25 a 60°,
30 por defecto): `SYN` = sin y `CZ` = cos de ese ángulo. `editor/js/r3d.js` la toma al cargar el editor (cambiar el knob lo recarga
con la misma semilla), todo el editor la lee de ahí y el exportador la escribe en `META`; `reexportar.js --knob inclinacion=45` exporta
otra. Las calles y las casas usan los 48 rumbos de pantalla de los autos (cada 7,5°), pasados a ángulos del mundo con esa
proyección.

## Las casas, por caras

Cada diseño del catálogo (casa, edificio, casilla, esquina, tapial, medianera, poste) se arma una sola vez en R3 (`r3d.js`,
`houses.js`), sin rumbo, y se hornean sus caras planas (`caras.js`). Una cara plana vista en la proyección es un paralelogramo: cada
pieza va con escala y skew.

- **Qué va al atlas:** las paredes de material (revoque, ladrillo, ladrillo hueco, salpicré, hormigón, piedra) no van enteras: su
  fondo es una baldosa compartida que se repite (la de revoque, gris, teñida del color de la pared), y lo dibujado encima (cada
  ventana, puerta, cartel, pintada, la raya de una cornisa) va en su recuadro, compartido entre las casas que lo repiten. Las piezas
  de fachada de Gemini van una sola vez, escaladas a cada uso. Los techos, una baldosa por material. Las caras de color liso no van:
  se dibujan con la textura blanca de WeedJS (`_white`), teñida; los triángulos lisos, con un medio cuadrado blanco compartido. Los
  tanques, aires, antenas y macetas, un sprite cada uno. Una pieza igual a otra va una sola vez.
- **Luz:** la pone WeedJS. Cada pieza dice hacia dónde mira su cara y a qué altura está su centro.
- **Contorno:** cada cara trae su borde oscuro por dentro (las de dibujo propio en su textura; las lisas, las de material y los techos en
  tiras de la textura blanca), del ancho del knob «Ancho del contorno» (1,2 px del mundo). Donde se tocan dos caras queda uno solo (se va
  la tira que da contra el borde de la otra), así la línea de una esquina es del mismo ancho que la de la silueta.
- **Orden de dibujo:** las caras escriben la profundidad de su plano (WeedJS, DX-FACEDEPTH), así que las paredes van enteras y quién
  tapa a quién se decide pixel por pixel. La y de orden de una pieza es la de su cara (el punto del piso bajo su borde más bajo), e
  `innerZ` desempata lo que va en un mismo plano: la pared, lo dibujado, las piezas de fachada, la ventana prendida, los carteles, los
  grafitis, las enredaderas y el borde, en ese orden.
- **Ventanas prendidas:** cada ventana sale además como su vidrio en un color cálido, una pieza en su pared en la hoja `ventanas`, que
  WeedJS dibuja sin luz: el demo las prende de a una al atardecer. Las cortinas se ven con luz detrás; las persianas y los postigos
  cerrados, no.
- **Grafitis, carteles y enredaderas, casa por casa** (`paredes.js`): como las casas salen de un catálogo compartido, lo que va pintado
  en una casa y no en sus iguales va aparte, en las paredes lisas que llegan al piso, con la misma escala, skew y luz que su pared.
- **El colisionador** de cada casa es la envolvente de las cajas que apoyan en el piso (hasta 8 vértices) y **su sombra**, el volumen
  de sus cajas (sin los puntos que casi no la mueven: tanques, cumbreras bajas, parapetos).

## Los árboles

Salen del editor (`arboles.js`: esqueleto tipo L-system, hojas en rosetas), de otoño: ramas finas y pocas hojas. Cada especie dibuja
una librería de 4 ramas y su cima; cada tipo de árbol usa para cada rama la de largo más parecido, girada a su ángulo, una sí y una no
en espejo, y estirada; el tronco es uno solo (y otro a la cal), estirado a cada árbol. Ninguna hoja flota: de cada racimo salen
ramitas y las rosetas van sobre ellas. En el paquete, el tronco es el dibujo de la entidad, cada rama una decoración colgada que se
mece, y la silueta entera, la sombra.

## Cómo se arma la ciudad (`editor/js/world.js`)

- **Grilla continua:** en un mapa chico, una sola grilla. En uno grande, zonas de loteos de distintas épocas separadas por rectas,
  que son avenidas o calles; las calles siguen derecho de una cuadra a la otra. Avenidas rectas cada 4 a 6 cuadras; pasajes de una
  cuadra.
- **La red se limpia como grafo:** esquinas de 3 o 4 calles, ángulos de 35° o más, dos T enfrentadas a menos de 14 m se juntan en un
  cruce, y las calles que terminan en la nada se estiran hasta la próxima o se sacan.
- **Villas:** grupos de 2 a 5 manzanas en la zona más pobre, con calles de tierra y pasillos que serpentean y salen a la calle.
- **Plazas:** una manzana entera cada 5 o 6 cuadras, con senderos de baldosa roja, la fuente en el medio, árboles, faroles y bancos.
- **Lotes** hasta la mitad de la manzana; en los hondos casi siempre hay algo construido en el fondo. Cada patio, cerrado: medianeras
  de 1,8 m (tapia o ladrillo) o alambrado a los costados y al fondo. Cada fondo, de su semilla: un jardín lindo, abandonado o el de
  siempre; baldosas pegadas a la casa, alineadas con ella, y detrás su jardín.
- **Calles y veredas parejas:** un solo material por calle y un solo tipo de vereda por manzana. El knob `ancho` multiplica calzadas y
  veredas. En un cruce gana la calle de mejor material (asfalto, adoquín, asfalto roto, tierra), en todo su ancho; si termina ahí, llena la
  bocacalle.
- **Veredas porteñas:** baldosa o cemento, sin franja de pasto: cada árbol en su cazuela, pegada al cordón, con lo que plantan los vecinos
  o con yuyos. Más pobreza, más rotas (baldosas partidas, flojas o que faltan, con tierra, cascotes y yuyos), y cada frentista tiene la
  suya; en la villa no hay vereda. Knob `veredasRotas`.
- **Techos y terrazas:** los colores de las fotos aéreas de Parque Chas (rojos, blancos, gris claro y algún verde) y lo que la gente tiene
  arriba: parrilla, mesa y sillas, reposeras, sombrilla, macetas, pelopincho, quincho, cajones.
- **Esquinas:** ochava en las esquinas casi en escuadra, con el negocio en la ochava (almacén, bar, kiosco, farmacia…); en las que no
  son en escuadra, una casa con la forma de la esquina, como las de la rotonda de Parque Chas.
- **Plantas:** macetas contra los frentes, plantas en los patios (en baldosa, en maceta), cazuelas de vereda, enredaderas,
  jardineras y helechos en las fachadas. Knob `plantas`.
- **Pintadas** (`graffiti.js`), según un relevamiento de las paredes porteñas: mensajes personales, barras y fútbol, bandas,
  consignas, poesía de pared, firmas y bombas, avisos y, en la villa, la fe de cada comunidad.
- **Autos estacionados** como manda el Código de Tránsito de CABA (no en avenidas de doble mano, ni en la esquina, ni en la parada
  del colectivo, ni junto a un hidrante), y los que circulan, por su carril.
- **Tránsito** (Ley 24.449 y Código de Tránsito de CABA): la grilla `transito.bin` dice la velocidad máxima de cada metro de calle
  (20 a 60 km/h), la zona antes de cada cruce y qué cruce es; los cruces dicen si tienen semáforo.
- **Borde del mapa:** el área jugable tiene un borde que no se ve. Afuera la ciudad sigue igual `margen` m de cada lado, sin gente,
  sin autos andando y sin yuyos; los flowfields de la gente y de los autos sólo tienen dirección adentro.

## Los barrios reales

`real` en 1: **Av. Carabobo al 1500 y la villa 1-11-14 (Bajo Flores)**; en 2: **Parque Chas**, el laberinto. La semilla y los knobs
de cada uno están en `barrios/`.

- **Carabobo:** una franja de 480 × 1080 m jugables, girada 15,5° para que la grilla de Bajo Flores quede casi derecha. Calles de
  OpenStreetMap, clasificadas y encajadas en los 48 rumbos de los autos; las manzanas de la villa con sus pasillos; el Barrio Coreano
  sobre Carabobo; plazas y canchas.
- **Parque Chas:** 950 × 870 m jugables: los anillos enteros y las cinco plazas, Av. Victorica de punta a punta. Calles del callejero
  de la Ciudad; árboles de vereda uno por uno, del censo de arbolado, con su especie; casas bajas de los años 30 a 60, PH, algún
  chalet. **Varsovia al 2900 y la esquina de Bucarelli, tal cual**, casa por casa, del catastro y de las fotos de fachada
  (`editor/recursos/cuadras_reales.js`, `herramientas/catastro.js`). **La esquina de seis**: la rotonda con la fuente, y las seis
  esquinas copiadas a mano (la Pizzería Keops, el Café Chas…).
- **Rehacerlos:** `editor/recursos/osm_carabobo.json` y `osm_parquechas.json` son los datos en el formato de OSM;
  `python3 herramientas/osm_real.py --barrio <barrio>` escribe `editor/recursos/real_<barrio>.js` (Parque Chas sale de los datos
  abiertos de la Ciudad: `herramientas/gcba_osm.py`, con la red vial y el arbolado, que no se guardan acá). Los `real_*.js` de hoy
  se armaron con el corrimiento de antes (K = 0,16): sus calles siguen los rumbos de esa cámara.

## Objetos (`arte/objetos`)

Los objetos sueltos (plantas, macetas, basura, sillas, obra, faroles, grafitis y carteles) salen de `arte/objetos/`: dibujos de varios
packs (0-mem0ry, Cainos, GandalfHardcore, LPC Revised, karsiori), elegidos y unificados con los personajes LPC (misma escala, misma
saturación, el contorno con la regla de los personajes). `arte/objetos/indice.csv` los lista y `CREDITOS_Y_LICENCIAS.txt` dice de
quién es cada uno.

1. `node herramientas/hojas.js` (con el editor servido en el 8010) arma `img/objetos/<pack>.png|json`, una hoja por pack, y `viejos`
   (lo que queda de la hoja vieja del editor: carteles, piletas, pizarras, el semáforo y las sombras), más la hoja de fachadas del
   editor. Después corre el paso 2.
2. `node herramientas/objetos.js` arma `editor/recursos/objetos.js`, el catálogo: cada cuadro (nombre, hoja, dónde está, tamaño) y
   qué objeto es. El editor pide los objetos por un **rol** (`u_farola`, `pl_malvon`, `yy_avena`…) y el cuadro sale del lugar. Las
   macetas armadas: un recipiente y una planta encima, elegidos cada uno por su lado. Los nombres de esos cuadros son los nombres
   estándar con que el paquete pide cada objeto.
3. Los grafitis de `arte/objetos` (9 grandes, en 6 colores; letras sueltas para firmas; carteles) y las enredaderas en su espaldera
   van casa por casa (`paredes.js`), sin repetir el mismo dibujo cerca.

## Piezas de fachada (Gemini)

Ventanas, puertas, rejas, cortinas, carteles, aires acondicionados, murales y los frentes de los locales coreanos: piezas dibujadas
por Gemini, de frente, que R3 pega en las caras de las casas. `arte/fachadas/fd_*.png` son las piezas limpias; `arte/fachadas/gemini/`,
las hojas originales con su JSON. `node herramientas/hojas.js` las junta en `editor/recursos/fachada.png|js`.

## Herramientas

| Herramienta | Qué hace |
| --- | --- |
| `node herramientas/servir.js [puerto]` | sirve el repo (8000 si no se dice) |
| `node herramientas/reexportar.js <barrio> --sal <carpeta>` | el paquete de un barrio, sin manos (ver «Exportar») |
| `node herramientas/traer_weed.js [carpeta de WeedJS]` | los bundles de WeedJS para la vista (ver «Verlo en WeedJS») |
| `node herramientas/foto_vista.js --sal foto.png [--foco x,y --zoom 3 --hora 15]` | una foto de la vista de WeedJS |
| `node herramientas/hojas.js` | las hojas de objetos y la de fachadas (con el editor servido en el 8010) |
| `node herramientas/objetos.js` | el catálogo de objetos del editor |
| `node herramientas/catastro.js` | lotes y fotos de fachada del catastro de la Ciudad, para copiar una cuadra real |
| `python3 herramientas/osm_real.py`, `gcba_osm.py` | los datos de los barrios reales |
| `herramientas/playwright.js` | el Playwright de las herramientas (el del repo de WeedJS si no hay uno a mano; otra carpeta con `WEED_REPO`) |

`editor/pruebas/` tiene páginas sueltas para mirar árboles, casas y pintadas.

## Límites conocidos

- Nada se pone delante de una puerta o un portón. No hay animales.
- Una cara que queda tapada del todo por otra de la misma casa (la losa debajo de un techo a dos aguas) se exporta igual: la tapa la
  profundidad de su plano, pero cuenta como decoración.
- Las plazas no tienen juegos, monumentos ni glorietas: los packs no traen el dibujo.
- El catálogo de casas se reparte entre lotes: algunas casas son un poco más angostas que su lote y quedan pasillos laterales.

## Créditos

- Mapa de Carabobo: © colaboradores de OpenStreetMap (https://www.openstreetmap.org/copyright), licencia ODbL.
- Parque Chas: callejero (red vial), arbolado público lineal y arbolado en espacios verdes del Gobierno de la Ciudad de Buenos Aires
  (https://data.buenosaires.gob.ar), licencia CC BY 2.5 AR.
- Objetos (plantas, macetas, basura, muebles, obra, faroles, grafitis y carteles): 0-mem0ry (https://0-mem0ry.itch.io/), Cainos
  (https://cainos.itch.io/), GandalfHardcore, karsiori (https://karsiori.itch.io/) y LPC Revised (https://github.com/ElizaWy/LPC,
  CC-BY 3.0 / OGA-BY 3.0; sus autores, en `arte/objetos/CREDITS_LPC_*.txt`). Usados con permiso de sus autores; de quién es cada uno
  y qué deja hacer cada licencia, en `arte/objetos/CREDITOS_Y_LICENCIAS.txt`.
