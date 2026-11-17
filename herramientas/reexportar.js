// Reexporta un barrio con el editor: lo mismo que abrir el editor, tocar 📦 Exportar y descomprimir el zip en una carpeta, pero sin
// manos. Escribe el paquete del barrio (FORMATO.md) donde se diga, por ejemplo directo en el demo de WeedJS
// (demos/buenosAiresScene/barrio). Para rehacer un barrio después de cambiar el editor o su exportador.
// Con el editor servido (node herramientas/servir.js 8010):
//   node herramientas/reexportar.js <barrio> --sal <carpeta> [--opción …]
//   <barrio>                      parquechas o carabobo: su receta (la semilla y los knobs) está en barrios/<barrio>.json
//   --sal <carpeta>               dónde escribir el paquete (si no existe, se crea). Lo que el paquete de antes tenía y el exportador ya
//                                 no escribe (una hoja de caras de más, un flowfield de peatones de más) se borra; nada más se toca
//   --url http://127.0.0.1:8010   dónde está servido el editor (por defecto, ese)
//   --con-ventana                 muestra el navegador
//   --knob <clave>=<valor>        cambia un knob antes de exportar (se puede repetir); queda guardado en la receta del barrio y en el
//                                 META del paquete. Por ejemplo --knob ancho=1.6 para calles y veredas más anchas
// Se abre el editor con la semilla y los knobs de la receta, así que sale el mismo barrio salvo lo que haya cambiado en el código del
// editor. Al final dice qué archivos cambiaron contra el paquete que ya estaba en la carpeta y cuánto tardó.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const { playwright } = require('./playwright.js');
const args = process.argv.slice(2), arg = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 && i + 1 < args.length ? args[i + 1] : d; }, hay = (k) => args.includes('--' + k);
const KNOBS = args.flatMap((a, i) => a === '--knob' && i + 1 < args.length ? [args[i + 1]] : []);
const DIR = args[0], R = path.join(__dirname, '..'), URL0 = arg('url', 'http://127.0.0.1:8010').replace(/\/$/, ''), SAL = arg('sal', null);
const RECETA = DIR ? path.join(R, 'barrios', DIR + '.json') : null;
const seg = (t0) => ((Date.now() - t0) / 1000).toFixed(0) + ' s';
// lo que es del paquete en la carpeta de salida (lo único que se compara y se borra si sobra)
const DEL_PAQUETE = /^(img\/[^/]+\.(png|json)|ff_[^/]+\.bin|[^/]+\.scene\.json|meta\.js|[^/]+\.bin\.gz)$/;

// el zip del exportador (zip sin compresión o deflate, sin extras): [[nombre, Buffer]]
function leerZip(b) {
  const out = []; let p = 0;
  while (p + 30 <= b.length && b.readUInt32LE(p) === 0x04034b50) {
    const m = b.readUInt16LE(p + 8), size = b.readUInt32LE(p + 18), n = b.readUInt16LE(p + 26), x = b.readUInt16LE(p + 28);
    const nombre = b.toString('utf8', p + 30, p + 30 + n), crudo = b.subarray(p + 30 + n + x, p + 30 + n + x + size);
    out.push([nombre, m === 8 ? zlib.inflateRawSync(crudo) : Buffer.from(crudo)]); p += 30 + n + x + size;
  }
  return out;
}
const huella = (b) => crypto.createHash('sha1').update(b).digest('hex');
// lo que cambia siempre al exportar y no es un cambio: la fecha del META
function sinFecha(nombre, b) {
  if (nombre !== 'meta.js') return b;
  return Buffer.from(b.toString('utf8').replace(/"fecha":"[^"]*",?/, '').replace(/,\}/, '}'));
}
// los archivos de una carpeta, con su ruta relativa (con /)
function archivosDe(d, rel = '') {
  if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? archivosDe(path.join(d, e.name), rel + e.name + '/') : [rel + e.name]);
}

(async () => {
  if (!DIR || DIR.startsWith('--') || !SAL || !fs.existsSync(RECETA)) {
    const recetas = fs.readdirSync(path.join(R, 'barrios')).filter(n => n.endsWith('.json')).map(n => n.replace(/\.json$/, ''));
    console.log(`uso: node herramientas/reexportar.js <${recetas.join('|')}> --sal <carpeta> [--url …] [--con-ventana] [--knob clave=valor]`);
    if (DIR && !DIR.startsWith('--') && !fs.existsSync(RECETA)) console.log(`no hay receta para "${DIR}" (barrios/${DIR}.json)`);
    process.exit(1);
  }
  try { await fetch(URL0 + '/editor/index.html'); } catch (e) { throw new Error('no hay nada servido en ' + URL0 + ': levantá el editor (node herramientas/servir.js 8010) o pasá --url'); }
  const receta = JSON.parse(fs.readFileSync(RECETA, 'utf8')), t0 = Date.now();
  if (!receta.seed || !receta.knobs) throw new Error('barrios/' + DIR + '.json no trae la semilla o los knobs');
  for (const kv of KNOBS) { const [k, v] = kv.split('='); if (!k || v === undefined || v === '' || !isFinite(+v)) throw new Error('--knob ' + kv + ': va clave=número');
    console.log(`knob ${k}: ${receta.knobs[k]} → ${+v}`); receta.knobs[k] = +v; }
  // el Chromium de Playwright, sin placa, y no el Chrome instalado: con ese se exportaron los barrios y sale igual byte a byte. Con Chrome
  // cambian arboles.png y las caras (miles de píxeles de borde, casi todos por poco)
  const b = await playwright().chromium.launch({ headless: !hay('con-ventana'), args: ['--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 760 } }), p = await ctx.newPage();
  const errores = []; p.on('pageerror', e => errores.push(String(e))); p.on('console', m => { if (m.type() === 'error') errores.push(m.text()); else if (/^(caras|escena):/.test(m.text())) console.log(m.text()); });
  await ctx.addInitScript((k) => localStorage.setItem('editor_barrios_cfg', k), JSON.stringify(receta.knobs));
  await p.goto(`${URL0}/editor/index.html?semilla=${receta.seed}`);
  await p.waitForFunction(() => window.__ready || document.getElementById('err')?.textContent, null, { timeout: 300000 });
  const dif = await p.evaluate(([k, s]) => ({ err: document.getElementById('err')?.textContent, seed: window.__editor?.seed === s, knobs: Object.keys({ ...k, ...CFG.v }).filter(n => k[n] !== CFG.v[n]), carpeta: window.__editor?.barrio?.W.carpeta }), [receta.knobs, receta.seed]);
  if (dif.err) throw new Error('el editor no arrancó: ' + dif.err);
  if (!dif.seed) throw new Error('el editor no tomó la semilla ' + receta.seed);
  if (dif.carpeta !== DIR) throw new Error(`el editor armó ${dif.carpeta}, no ${DIR}`);
  if (dif.knobs.length) console.log('ojo, knobs que no están en la receta o cambiaron de valor:', dif.knobs.join(', '));
  console.log(`editor listo en ${seg(t0)} (${DIR}, semilla ${receta.seed})`);
  const t1 = Date.now(), bajada = p.waitForEvent('download', { timeout: 1800000 });
  await p.evaluate(() => document.getElementById('bExp').click());
  // el avance del editor, y si dice que no pudo, no hay descarga que esperar
  let ultimo = '', reloj; const fallo = new Promise((_, no) => { reloj = setInterval(async () => { try { const t = await p.evaluate(() => document.getElementById('load').textContent);
    if (t !== ultimo) console.log('  ' + (ultimo = t)); if (/^no se pudo/.test(t)) no(new Error(t)); } catch (e) { /* la página está ocupada */ } }, 2000); });
  const d = await Promise.race([bajada, fallo]); clearInterval(reloj);
  const trozos = []; for await (const c of await d.createReadStream()) trozos.push(c);
  const archivos = leerZip(Buffer.concat(trozos)); await b.close();
  console.log(`exportado en ${seg(t1)}: ${archivos.length} archivos, ${(trozos.reduce((a, c) => a + c.length, 0) / 1048576).toFixed(1)} MB de zip`);
  if (errores.length) console.log('errores en el editor:\n' + errores.slice(0, 6).join('\n'));

  // desempaquetar en la carpeta y contar qué cambió contra el paquete que había
  const dest = path.resolve(SAL), iguales = [], cambiaron = [], nuevos = [];
  for (const [nombre, data] of archivos) {
    const rel = nombre.replace(/^[^/]+\//, ''), f = path.join(dest, rel);
    if (!fs.existsSync(f)) nuevos.push(`${rel} (${data.length})`);
    else { const v = fs.readFileSync(f); (huella(sinFecha(rel, v)) === huella(sinFecha(rel, data)) ? iguales : cambiaron).push(`${rel} (${v.length} → ${data.length})`); }
    fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data);
  }
  // lo del paquete de antes que el exportador ya no escribe (menos hojas de caras, menos destinos de peatones) no puede quedar colgado
  const hechos = new Set(archivos.map(([n]) => n.replace(/^[^/]+\//, '')));
  const sobran = archivosDe(dest).filter(n => DEL_PAQUETE.test(n) && !hechos.has(n));
  for (const n of sobran) fs.unlinkSync(path.join(dest, n));
  console.log(`en ${dest}`);
  console.log(`iguales (${iguales.length}): ${iguales.map(s => s.split(' ')[0]).join(', ')}`);
  console.log(`cambiaron (${cambiaron.length}):\n  ${cambiaron.join('\n  ')}`);
  if (nuevos.length) console.log(`nuevos (${nuevos.length}):\n  ${nuevos.join('\n  ')}`);
  if (sobran.length) console.log(`borrados: ${sobran.join(', ')}`);
  // los knobs que se cambiaron quedan en la receta
  if (KNOBS.length) { fs.writeFileSync(RECETA, JSON.stringify(receta, null, 2) + '\n'); console.log('receta guardada: barrios/' + DIR + '.json'); }
  console.log(`listo en ${seg(t0)}`);
})().catch(e => { console.error(e); process.exit(1); });
