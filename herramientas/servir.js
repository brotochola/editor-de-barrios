// Servidor local con los encabezados que WeedJS necesita (SharedArrayBuffer), como servir.py pero con Node (en la compu
// puede no haber Python): node herramientas/servir.js [puerto]   (8000 si no se dice)
// También recibe el paquete del barrio para la vista de WeedJS: el botón «Ver en WeedJS» del editor manda el zip del exportador a
// POST /vista/paquete y queda desempaquetado en vista/paquete (lo que la vista carga).
const http = require('http'), fs = require('fs'), path = require('path');
const { leerZip, escribirPaquete } = require('./paquete.js');
const RAIZ = path.join(__dirname, '..'), PUERTO = +(process.argv[2] || 8000), PAQUETE_VISTA = path.join(RAIZ, 'vista', 'paquete');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.css': 'text/css', '.wasm': 'application/wasm', '.frag': 'text/plain; charset=utf-8',
  '.vert': 'text/plain; charset=utf-8', '.wgsl': 'text/plain; charset=utf-8', '.bin': 'application/octet-stream', '.md': 'text/plain; charset=utf-8',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.csv': 'text/csv; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };
const ENCABEZADOS = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Resource-Policy': 'same-origin', 'Cache-Control': 'no-cache' };

// el zip del paquete, a vista/paquete
function recibirPaquete(req, res) {
  const trozos = [];
  req.on('data', (c) => trozos.push(c));
  req.on('end', () => {
    try {
      const archivos = leerZip(Buffer.concat(trozos));
      if (!archivos.some(([n]) => /\/meta\.js$/.test(n))) throw new Error('eso no es un paquete del editor (no trae meta.js)');
      const r = escribirPaquete(PAQUETE_VISTA, archivos);
      console.log(`vista/paquete: ${archivos.length} archivos (${r.cambiaron.length} cambiaron, ${r.nuevos.length} nuevos, ${r.sobran.length} borrados)`);
      res.writeHead(200, { 'Content-Type': 'application/json', ...ENCABEZADOS });
      res.end(JSON.stringify({ archivos: archivos.length, cambiaron: r.cambiaron.length, nuevos: r.nuevos.length, borrados: r.sobran.length }));
    } catch (e) {
      console.error('vista/paquete:', e.message);
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8', ...ENCABEZADOS }); res.end(e.message);
    }
  });
}

http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (req.method === 'POST' && p === '/vista/paquete') { recibirPaquete(req, res); return; }
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(RAIZ, path.normalize(p));
  if (!f.startsWith(RAIZ)) { res.writeHead(403); res.end(); return; }
  fs.stat(f, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); res.end('no está: ' + p); return; }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size, ...ENCABEZADOS });
    fs.createReadStream(f).pipe(res);
  });
}).listen(PUERTO, () => console.log(`http://localhost:${PUERTO}/`));
