// Trae los bundles de WeedJS para la vista de WeedJS (vista/weed): los copia de la carpeta dist/ de un repo de WeedJS, sin tocar
// ese repo. Correrlo cuando WeedJS cambia y se quiere ver el barrio con esa versión:
//   node herramientas/traer_weed.js [carpeta del repo de WeedJS]
// Sin carpeta, la de la variable WEED_REPO, o la de siempre (D:/xampp/htdocs/multithreadad-game-engine), como playwright.js.
// Copia el de producción (el que usa la vista) y el de depuración (?debug=1: el panel de WeedJS), y anota de qué commit salieron.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const R = path.join(__dirname, '..'), DEST = path.join(R, 'vista', 'weed');
const WEED = path.resolve(process.argv[2] || process.env.WEED_REPO || 'D:/xampp/htdocs/multithreadad-game-engine');
const BUNDLES = ['weed.prod.bundle.esm.min.js', 'weed.bundle.esm.min.js'];

const dist = path.join(WEED, 'dist');
const faltan = BUNDLES.filter(b => !fs.existsSync(path.join(dist, b)));
if (faltan.length) {
  console.log(`no están en ${dist}: ${faltan.join(', ')}`);
  console.log('uso: node herramientas/traer_weed.js [carpeta del repo de WeedJS]   (con sus bundles armados: npm run make_bundle)');
  process.exit(1);
}
fs.mkdirSync(DEST, { recursive: true });
for (const b of BUNDLES) fs.copyFileSync(path.join(dist, b), path.join(DEST, b));
let commit = '?';
try { commit = execFileSync('git', ['-C', WEED, 'log', '-1', '--format=%h %ad %s', '--date=format:%Y-%m-%d %H:%M'], { encoding: 'utf8' }).trim(); } catch (e) { /* sin git */ }
const entradas = fs.existsSync(path.join(dist, '.build-inputs')) ? fs.readFileSync(path.join(dist, '.build-inputs'), 'utf8').trim() : '?';
fs.writeFileSync(path.join(DEST, 'ORIGEN.txt'), `de: ${WEED}\ncommit del repo: ${commit}\nhuella de las fuentes del bundle (dist/.build-inputs): ${entradas}\ncopiado: ${new Date().toISOString()}\n`);
console.log(`vista/weed: ${BUNDLES.join(', ')}\n  de ${dist} (${commit})`);
