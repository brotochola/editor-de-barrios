// Hornea casas del barrio como un solo sprite cada una, con su mapa de alturas y su mapa de normales (Exportar.casasConMapas), para
// comparar en WeedJS cómo se ilumina una casa por caras (el paquete) y por mapas (esto). Abre el editor con la receta del barrio, como
// reexportar.js, así las variantes (casa_125…) son las mismas que las del paquete.
// Con el editor servido (node herramientas/servir.js 8010):
//   node herramientas/casas_mapas.js <barrio> --casas casa_125,casa_168 --sal <carpeta> [--url http://127.0.0.1:8010] [--con-ventana]
// Escribe en la carpeta casas_mapas.png, casas_mapas_h.png, casas_mapas_n.png, casas_mapas.json (la hoja, un cuadro por casa) y
// anclas.json (el pie de cada casa en su cuadro, 0..1: donde va la entidad).
const fs = require('fs'), path = require('path');
const { playwright } = require('./playwright.js');
const args = process.argv.slice(2), arg = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 && i + 1 < args.length ? args[i + 1] : d; }, hay = (k) => args.includes('--' + k);
const DIR = args[0], R = path.join(__dirname, '..'), URL0 = arg('url', 'http://127.0.0.1:8010').replace(/\/$/, ''), SAL = arg('sal', null);
const CASAS = String(arg('casas', '')).split(',').map(s => s.trim()).filter(Boolean);
const RECETA = DIR ? path.join(R, 'barrios', DIR + '.json') : null;

(async () => {
  if (!DIR || DIR.startsWith('--') || !SAL || !CASAS.length || !fs.existsSync(RECETA)) {
    console.log('uso: node herramientas/casas_mapas.js <barrio> --casas casa_125,casa_168 --sal <carpeta> [--url …] [--con-ventana]');
    process.exit(1);
  }
  try { await fetch(URL0 + '/editor/index.html'); } catch (e) { throw new Error('no hay nada servido en ' + URL0 + ': levantá el editor (node herramientas/servir.js 8010) o pasá --url'); }
  const receta = JSON.parse(fs.readFileSync(RECETA, 'utf8')), t0 = Date.now();
  // el Chromium de Playwright, como reexportar.js (con él salen iguales los paquetes)
  const b = await playwright().chromium.launch({ headless: !hay('con-ventana'), args: ['--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 760 } }), p = await ctx.newPage();
  const errores = []; p.on('pageerror', e => errores.push(String(e))); p.on('console', m => { if (m.type() === 'error') errores.push(m.text()); });
  await ctx.addInitScript((k) => localStorage.setItem('editor_barrios_cfg', k), JSON.stringify(receta.knobs));
  await p.goto(`${URL0}/editor/index.html?semilla=${receta.seed}`);
  await p.waitForFunction(() => window.__ready || document.getElementById('err')?.textContent, null, { timeout: 300000 });
  const err = await p.evaluate(() => document.getElementById('err')?.textContent);
  if (err) throw new Error('el editor no arrancó: ' + err);
  const archivos = await p.evaluate(async (nombres) => {
    const out = await Exportar.casasConMapas(window.__editor.barrio, nombres);
    return out.map(([n, d]) => { let s = ''; for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode.apply(null, d.subarray(i, i + 0x8000)); return [n, btoa(s)]; });
  }, CASAS);
  await b.close();
  if (errores.length) console.log('errores en el editor:\n' + errores.slice(0, 6).join('\n'));
  const dest = path.resolve(SAL); fs.mkdirSync(dest, { recursive: true });
  for (const [n, b64] of archivos) { const data = Buffer.from(b64, 'base64'); fs.writeFileSync(path.join(dest, n), data); console.log(`${n} (${data.length})`); }
  console.log(`en ${dest}, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
})().catch(e => { console.error(e); process.exit(1); });
