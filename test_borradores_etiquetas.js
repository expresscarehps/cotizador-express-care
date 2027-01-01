// ── TEST — Etiqueta de servicio en la lista de borradores (1 ene 2027) ──
// Uso: node test_borradores_etiquetas.js [html]   (por defecto ./cotizador_dev.html)
const fs = require('fs');
const HTML = process.argv[2] || './cotizador_dev.html';
let passed = 0, failed = 0;
function ok(n, c, x) { if (c) { console.log('  ✅ ' + n); passed++; } else { console.log('  ❌ ' + n + (x !== undefined ? ' → ' + JSON.stringify(x).slice(0, 300) : '')); failed++; } }
const esperar = ms => new Promise(r => setTimeout(r, ms));
process.on('unhandledRejection', e => { console.log('ERROR NO CONTROLADO:', e && e.stack || e); process.exit(1); });
let JSDOM, VirtualConsole;
try { ({ JSDOM, VirtualConsole } = require('jsdom')); } catch (e) { console.log('⏭ jsdom no instalado'); process.exit(0); }
const html = fs.readFileSync(HTML, 'utf8');
function abrir() {
  return new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: new VirtualConsole(),
    url: 'https://expresscarehps.github.io/cotizador-express-care/cotizador_dev.html?test=1',
    beforeParse(w) { w.fetch = () => Promise.resolve({ json: () => ({}), text: () => '' }); w.alert = () => {}; w.confirm = () => true; w.document.execCommand = () => true; } }).window;
}
(async () => {
  const w = abrir(); await esperar(100);
  // Borradores armados con las secciones reales del taller (como lo hace el asesor)
  function borrador(secciones, llenar, carro) {
    w.tallerItems = []; w.cart = [];
    secciones.forEach(s => w.setTallerSvc(s, null));
    if (llenar) llenar(w.tallerItems);
    return { tallerItems: JSON.parse(JSON.stringify(w.tallerItems)), cart: carro || [] };
  }
  const de = b => w.etiquetasBorrador(b).join(',');
  const linea = (it, sec, nombre) => it.find(i => i.tipo === sec && i.concepto.indexOf(nombre) === 0);
  for (const s of ['aceite', 'afinacion', 'frenos', 'suspension'])
    ok('solo se abrió ' + s + ' (sin llenar) → ' + s, de(borrador([s])) === s, de(borrador([s])));
  ok('afinación abierta de paso y aceite con costo → solo aceite',
    de(borrador(['afinacion', 'aceite'], it => { linea(it, 'aceite', 'Filtro de aceite').costo = '80'; })) === 'aceite');
  ok('frenos y suspensión llenos → los dos',
    de(borrador(['frenos', 'suspension'], it => { linea(it, 'frenos', 'Balatas delanteras').costo = '500'; linea(it, 'suspension', 'Amortiguador delantero').qty = 2; })) === 'frenos,suspension');
  ok('solo llantas → llantas', de({ cart: [{ t: 'l', desc: 'x' }], tallerItems: [] }) === 'llantas');
  ok('llantas + renglón suelto → solo llantas', de({ cart: [{ t: 'l' }], tallerItems: [{ concepto: 'Empaque', precio: '50', qty: 1 }] }) === 'llantas');
  ok('servicio libre', de({ cart: [], tallerItems: [{ tipo: 'libre', concepto: 'Lavado', precio: '100', qty: 1 }] }) === 'libre');
  ok('libre que dice anticongelante', de({ cart: [], tallerItems: [{ tipo: 'libre', concepto: 'Anticongelante 4 L', precio: '100', qty: 1 }] }) === 'anticongelante');
  ok('borrador sin nada (solo cliente) → sin etiqueta', de({ cart: [], tallerItems: [] }) === '' && de({}) === '');
  // En pantalla
  const b = borrador(['afinacion']);
  w.localStorage.setItem(w.BORR_KEY, JSON.stringify([Object.assign({ id: 'b1', cliente: 'Prueba', telefono: '', vehiculo: '', preview: '', fecha: 'hoy', campos: {} }, b)]));
  w.renderBorradores();
  const p = w.document.getElementById('panel-borradores');
  ok('la lista muestra la etiqueta Afinación', [...p.querySelectorAll('.borr-etq')].map(e => e.textContent).join() === 'Afinación', p.innerHTML.slice(0, 300));
  ok('siguen los botones Cargar y Eliminar', !!p.querySelector('#cargar_b1') && !!p.querySelector('#eliminar_b1'));
  console.log(`\n${passed} pasaron, ${failed} fallaron`);
  process.exit(failed ? 1 : 0);
})();
