// Una foto de la vista de WeedJS (vista/): el barrio de vista/paquete en WeedJS, en un punto, a un zoom y a una hora, para ver sin
// abrir el navegador cómo queda lo que exporta el editor (por ejemplo, después de tocar caras.js). Con el editor servido
// (node herramientas/servir.js 8010):
//   node herramientas/foto_vista.js --sal foto.png [--foco x,y] [--zoom 3] [--hora 15] [--backend webgpu] [--ancho 1280 --alto 720]
//     [--espera 4000] [--url http://127.0.0.1:8010] [--con-ventana] [--chromium]
// Espera a que WeedJS dibuje su primer cuadro, deja pasar --espera ms (las sombras y el halo se asientan) y saca la foto del lienzo.
// Dice los errores de la página, si hubo. Usa el Chrome instalado, con la placa (ANGLE sobre D3D11); --chromium, el Chromium de
// Playwright, que sin ventana dibuja por software (SwiftShader): cientos de ms por cuadro, y la foto puede salir negra.
const path = require('path');
const { playwright } = require('./playwright.js');
const args = process.argv.slice(2), arg = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 && i + 1 < args.length ? args[i + 1] : d; }, hay = (k) => args.includes('--' + k);
const SAL = arg('sal', null), URL0 = arg('url', 'http://127.0.0.1:8010').replace(/\/$/, '');
if (!SAL) { console.log('uso: node herramientas/foto_vista.js --sal foto.png [--foco x,y] [--zoom 3] [--hora 15] [--backend webgpu] [--espera 4000]'); process.exit(1); }
const q = new URLSearchParams();
for (const k of ['foco', 'zoom', 'hora', 'backend', 'resolucion']) if (arg(k, null) !== null) q.set(k, arg(k));

(async () => {
  const conPlaca = hay('chromium') ? {} : { channel: 'chrome' };
  const b = await playwright().chromium.launch({ headless: !hay('con-ventana'), ...conPlaca,
    args: [...(hay('chromium') ? [] : ['--use-angle=d3d11', '--ignore-gpu-blocklist']), '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--enable-unsafe-webgpu'] });
  const p = await b.newPage({ viewport: { width: +arg('ancho', 1280), height: +arg('alto', 720) } });
  const errores = []; p.on('pageerror', e => errores.push(String(e))); p.on('console', m => { if (m.type() === 'error' || /^vista:/.test(m.text())) errores.push(m.text()); });
  const t0 = Date.now();
  await p.goto(`${URL0}/vista/?${q}`);
  // el primer cuadro: el renderer de WeedJS ya midió su paso (o la página dijo que no pudo)
  await p.waitForFunction(() => document.getElementById('err')?.textContent || (window.juego?.currentScene?.readWorkerStepMs?.().renderer > 0), null, { timeout: 300000 });
  const err = await p.evaluate(() => document.getElementById('err')?.textContent);
  if (err) { console.log('la vista no abrió: ' + err); await b.close(); process.exit(1); }
  await p.waitForTimeout(+arg('espera', 4000));
  await p.evaluate(() => document.getElementById('panel')?.classList.add('oculto'));
  await p.locator('canvas').first().screenshot({ path: path.resolve(SAL) });
  const estado = await p.evaluate(() => document.getElementById('estado')?.textContent);
  console.log(`${path.resolve(SAL)} (${((Date.now() - t0) / 1000).toFixed(0)} s): ${estado}`);
  if (errores.length) console.log('errores y avisos de la página:\n  ' + [...new Set(errores)].slice(0, 12).join('\n  '));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
