// ── TEST — Precio mínimo del filtro de aceite (28 dic 2026) ───────────────────────────────────────────
// Regla de Carlos: el filtro de aceite no se vende en menos de $90 ($85 con aceite mineral). Aire y cabina no cambian.
// Uso:  node test_filtro_minimo.js [ruta_al_html]   (por defecto ./cotizador_dev.html)
const fs = require('fs');
const FILE_PATH = process.argv[2] || './cotizador_dev.html';
const html = fs.readFileSync(FILE_PATH, 'utf8');
let JSDOM, VirtualConsole;
try { JSDOM = require('jsdom').JSDOM; VirtualConsole = require('jsdom').VirtualConsole; }
catch (e) { console.log('⏭ jsdom no instalado'); process.exit(0); }
let passed = 0, failed = 0;
function ok(name, cond, extra) { if (cond) { console.log('  ✅ ' + name); passed++; } else { console.log('  ❌ ' + name + (extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); failed++; } }
const w = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: new VirtualConsole(),
  url: 'https://expresscarehps.github.io/cotizador-express-care/cotizador_dev.html?test=1',
  beforeParse(w) { w.fetch = () => Promise.resolve({ json: () => ({}), text: () => '' }); w.alert = () => {}; w.confirm = () => true; } }).window;
setTimeout(() => {
  w.setTallerSvc('aceite', w.document.querySelector('.ttab[data-s="aceite"]'));
  const por = re => w.tallerItems.find(i => i.tipo === 'aceite' && re.test(i.concepto));
  const F = () => por(/^Filtro de aceite/), A = () => por(/^Filtro de aire/), O = () => por(/^(Aceite|aceite)/);
  const set = (it, c, v) => w.updTallerField(it.id, c, String(v));
  const precio = it => Math.round(parseFloat(it.precio) * 100) / 100;
  set(F(), 'qty', 1);
  set(F(), 'costo', '47.20'); ok('costo 47.20 se vende en 90', precio(F()) === 90 && F().minAplicado === 90, precio(F()));
  set(F(), 'costo', '63'); ok('costo 63 (90.00) se queda en 90', precio(F()) === 90, precio(F()));
  set(F(), 'costo', '77'); ok('costo 77 se vende en 110, sin mínimo', precio(F()) === 110 && !F().minAplicado, precio(F()));
  set(O(), 'concepto', 'Aceite mineral 20W-50'); set(F(), 'costo', '47.20'); ok('con aceite mineral el mínimo es 85', precio(F()) === 85, precio(F()));
  set(O(), 'concepto', 'Aceite semi sintético 5W-30'); ok('al cambiar a semisintético sube a 90', precio(F()) === 90, precio(F()));
  set(F(), 'descuento', '10'); ok('un descuento no baja del mínimo', precio(F()) === 90, precio(F()));
  set(F(), 'descuento', '0');
  set(A(), 'qty', 1); set(A(), 'costo', '40'); ok('filtro de aire no cambia (40 → 57.14)', precio(A()) === 57.14, precio(A()));
  const items = w.armarDatosCotizacion([], [], [], w.tallerItems.filter(i => w.tallerLineaOk(i))).items;
  const h = items.find(i => /^Filtro de aceite/.test(i.producto));
  ok('historial: costo 47.20, precio 90 y margen real', /47\.20/.test(h.costo) && /90\.00/.test(h.precio) && h.margen === '47.56%', h);
  ok('el renglón avisa que se aplicó el mínimo', /Precio mínimo aplicado \(\$90\)/.test(w.document.getElementById('taller-items').innerHTML));
  set(F(), 'costo', ''); ok('sin costo no queda precio', !F().minAplicado && !parseFloat(F().precio), F().precio);
  console.log('\n' + passed + ' ok, ' + failed + ' fallas'); process.exit(failed ? 1 : 0);
}, 500);
