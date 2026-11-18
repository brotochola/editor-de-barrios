// El paquete del barrio (FORMATO.md) en una carpeta: leer el zip que arma el editor y escribirlo, contando qué cambió y borrando lo
// del paquete de antes que el exportador ya no escribe. Lo usan reexportar.js (el paquete en el demo de WeedJS, o donde se diga) y
// servir.js (el paquete de la vista de WeedJS, vista/paquete, que el editor manda con «Ver en WeedJS»).
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');

// lo que es del paquete en una carpeta (lo único que se compara y se borra si sobra)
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
// los archivos del zip (con la carpeta del barrio adelante: parquechas/meta.js) en la carpeta dest, sin esa carpeta; lo del paquete
// de antes que ya no viene (menos hojas de caras, menos destinos de peatones) se borra. Devuelve qué quedó igual, qué cambió, qué
// es nuevo y qué se borró
function escribirPaquete(dest, archivos) {
  const iguales = [], cambiaron = [], nuevos = [];
  for (const [nombre, data] of archivos) {
    const rel = nombre.replace(/^[^/]+\//, ''), f = path.join(dest, rel);
    if (!fs.existsSync(f)) nuevos.push(`${rel} (${data.length})`);
    else { const v = fs.readFileSync(f); (huella(sinFecha(rel, v)) === huella(sinFecha(rel, data)) ? iguales : cambiaron).push(`${rel} (${v.length} → ${data.length})`); }
    fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data);
  }
  const hechos = new Set(archivos.map(([n]) => n.replace(/^[^/]+\//, '')));
  const sobran = archivosDe(dest).filter(n => DEL_PAQUETE.test(n) && !hechos.has(n));
  for (const n of sobran) fs.unlinkSync(path.join(dest, n));
  return { iguales, cambiaron, nuevos, sobran };
}

module.exports = { DEL_PAQUETE, leerZip, escribirPaquete };
