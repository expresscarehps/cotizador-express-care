// ── TEST — renglón suelto del taller (botón "+": empaque, mano de obra…) sin «undefined» (9 dic 2026) ──
// Defecto: un renglón agregado con "+" no trae tipo; el mensaje de WhatsApp decía «Taller - undefined» y «Subtotal undefined»
// (y el carrito de pantalla mostraba "undefined" en el encabezado). Debe quedar en «Servicio Libre» y el total no cambia.
// Uso:  node test_linea_suelta.js [ruta_al_html]   (por defecto ./cotizador_dev.html)
const fs = require('fs');
const FILE_PATH = process.argv[2] || './cotizador_dev.html';
const html = fs.readFileSync(FILE_PATH, 'utf8');
let JSDOM, VirtualConsole;
try { JSDOM = require('jsdom').JSDOM; VirtualConsole = require('jsdom').VirtualConsole; }
catch (e) { console.log('⏭ jsdom no instalado'); process.exit(0); }
let passed = 0, failed = 0;
function ok(n, c, x) { if (c) { console.log('  ✅ ' + n); passed++; } else { console.log('  ❌ ' + n + (x !== undefined ? ' → ' + JSON.stringify(x).slice(0, 500) : '')); failed++; } }
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const w = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: new VirtualConsole(),
    url: 'https://expresscarehps.github.io/cotizador-express-care/cotizador_dev.html?test=1',
    beforeParse(w) { w.fetch = () => Promise.resolve({ json: () => ({}), text: () => '' }); w.alert = () => {}; w.confirm = () => true; } }).window;
  await wait(300);
  const doc = w.document;
  let n = 0;
  const item = (tipo, concepto, precio, qty) => { const o = { id: 't' + (++n), concepto, costo: '', margen: 30, precio: String(precio), mo: true, precioFijo: false, pend: false, opcional: false, qty: qty || 1, conQty: true, descuento: 0, proveedor: '' }; if (tipo) o.tipo = tipo; return o; };
  const msg = (items) => { w.cart = []; w.tallerItems = items; doc.getElementById('cli-nombre').value = 'Juan Prueba'; w.generarWA(); return doc.getElementById('wt').textContent; };
  const carrito = (items) => { w.cart = []; w.tallerItems = items; w.renderCarrito(); return doc.getElementById('ci').textContent; };
  const total = t => { const m = t.match(/✅ \*Total: \$([\d,]+(?:\.\d+)?)\*/); return m ? parseFloat(m[1].replace(/,/g, '')) : null; };

  console.log('\n— Línea suelta junto a un servicio con tipo (Frenos)');
  let t = msg([item('frenos', 'Balatas delanteras', 800), item(null, 'Empaque', 150)]);
  ok('1 no aparece "undefined" en el mensaje', !/undefined/i.test(t), t.slice(0, 600));
  ok('2 la línea suelta va en «Taller - Servicio Libre»', t.includes('🔧 *Taller - Servicio Libre*') && t.includes('* Empaque - $150'));
  ok('3 su subtotal dice «Subtotal Servicio Libre: $150.00»', /\*Subtotal Servicio Libre: \$150(\.00)?\*/.test(t));
  ok('4 Frenos conserva su sección y subtotal', t.includes('🔧 *Taller - Frenos*') && /\*Subtotal Frenos: \$800(\.00)?\*/.test(t));
  ok('5 el total suma las dos cosas (950)', total(t) === 950, total(t));

  console.log('\n— Solo líneas sueltas (empaque y mano de obra)');
  t = msg([item(null, 'Empaque', 150), item(null, 'Mano de obra extra', 300)]);
  ok('6 no aparece "undefined"', !/undefined/i.test(t), t.slice(0, 600));
  ok('7 una sola sección «Servicio Libre» con las dos líneas y subtotal 450', (t.match(/Taller - Servicio Libre/g) || []).length === 1 && t.includes('* Empaque - $150') && t.includes('* Mano de obra extra - $300') && /\*Subtotal Servicio Libre: \$450(\.00)?\*/.test(t));
  ok('8 total 450', total(t) === 450, total(t));

  console.log('\n— Línea suelta junto a un servicio «Libre» ya existente');
  t = msg([item('libre', 'Revisión especial', 200), item(null, 'Empaque', 150)]);
  ok('9 una sola sección «Servicio Libre» con las dos (350)', (t.match(/Taller - Servicio Libre/g) || []).length === 1 && /\*Subtotal Servicio Libre: \$350(\.00)?\*/.test(t) && !/undefined/i.test(t));

  console.log('\n— Carrito en pantalla');
  let c = carrito([item('frenos', 'Balatas delanteras', 800), item(null, 'Empaque', 150)]);
  ok('10 el encabezado del carrito no dice "undefined"', !/undefined/i.test(c), c.slice(0, 300));
  ok('11 el carrito muestra la línea suelta', c.includes('Empaque'));

  console.log('\n— Lo que ya funcionaba no cambia');
  t = msg([item('afinacion', 'Bujías NGK', 960), item('afinacion', 'Mano de obra afinación', 650)]);
  ok('12 afinación igual: sección, subtotal y total 1,610', t.includes('🔧 *Taller - Afinación*') && /\*Subtotal Afinación: \$1,610(\.00)?\*/.test(t) && total(t) === 1610 && !t.includes('Servicio Libre'));

  console.log('\n' + (failed ? '❌' : '✅') + ' ' + passed + ' pasan, ' + failed + ' fallan');
  process.exit(failed ? 1 : 0);
})();
