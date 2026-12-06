// Trae de WeedJS lo que usa la vista de WeedJS (vista/weed), sin tocar ese repo: los bundles de su carpeta dist/ y el shader del piso
// de la escena Buenos Aires del demo (floor.frag y floor.wgsl: el piso que el editor exporta en piso.bin.gz, dibujado igual que allá).
// Correrlo cuando WeedJS cambia y se quiere ver el barrio con esa versión:
//   node herramientas/traer_weed.js [carpeta del repo de WeedJS]
// Sin carpeta, la de la variable WEED_REPO, o la de siempre (D:/xampp/htdocs/multithreadad-game-engine), como playwright.js.
// Copia el bundle de producción (el que usa la vista) y el de depuración (?debug=1: el panel de WeedJS), y anota de qué commit
// salieron.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const R = path.join(__dirname, '..'), DEST = path.join(R, 'vista', 'weed');
const WEED = path.resolve(process.argv[2] || process.env.WEED_REPO || 'D:/xampp/htdocs/multithreadad-game-engine');
const BUNDLES = ['weed.prod.bundle.esm.min.js', 'weed.bundle.esm.min.js'];
const PISO = path.join(WEED, 'demos', 'buenosAiresScene'), SHADERS_PISO = ['floor.frag', 'floor.wgsl'];

const dist = path.join(WEED, 'dist');
const faltan = BUNDLES.filter(b => !fs.existsSync(path.join(dist, b)));
if (faltan.length) {
  console.log(`no están en ${dist}: ${faltan.join(', ')}`);
  console.log('uso: node herramientas/traer_weed.js [carpeta del repo de WeedJS]   (con sus bundles armados: npm run make_bundle)');
  process.exit(1);
}
fs.mkdirSync(DEST, { recursive: true });
for (const b of BUNDLES) fs.copyFileSync(path.join(dist, b), path.join(DEST, b));
// el shader del piso (sin él la vista dibuja el piso de un gris parejo)
const conPiso = SHADERS_PISO.filter(s => fs.existsSync(path.join(PISO, s)));
if (conPiso.length < SHADERS_PISO.length) console.log(`ojo: no está todo el shader del piso en ${PISO}: la vista va a dibujar el piso gris`);
for (const s of SHADERS_PISO) { const f = path.join(DEST, s); if (conPiso.includes(s)) fs.copyFileSync(path.join(PISO, s), f); else if (fs.existsSync(f)) fs.unlinkSync(f); }
let commit = '?';
try { commit = execFileSync('git', ['-C', WEED, 'log', '-1', '--format=%h %ad %s', '--date=format:%Y-%m-%d %H:%M'], { encoding: 'utf8' }).trim(); } catch (e) { /* sin git */ }
const entradas = fs.existsSync(path.join(dist, '.build-inputs')) ? fs.readFileSync(path.join(dist, '.build-inputs'), 'utf8').trim() : '?';
fs.writeFileSync(path.join(DEST, 'ORIGEN.txt'), `de: ${WEED}\ncommit del repo: ${commit}\nhuella de las fuentes del bundle (dist/.build-inputs): ${entradas}\ncopiado: ${new Date().toISOString()}\n`);
console.log(`vista/weed: ${BUNDLES.concat(conPiso).join(', ')}\n  de ${WEED} (${commit})`);
