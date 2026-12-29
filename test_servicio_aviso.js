// ── TEST — El aviso de «Ya la envié» manda qué servicio se cotizó (27 dic 2026) ──
// Uso:  node test_servicio_aviso.js [ruta_al_html]   (por defecto ./cotizador_dev.html)
const fs = require('fs');
const FILE_PATH = process.argv[2] || './cotizador_dev.html';
const html = fs.readFileSync(FILE_PATH, 'utf8');
let JSDOM, VirtualConsole;
try { JSDOM = require('jsdom').JSDOM; VirtualConsole = require('jsdom').VirtualConsole; }
catch (e) { console.log('⏭ jsdom no instalado'); process.exit(0); }
process.on('unhandledRejection', () => {});
let passed = 0, failed = 0;
function ok(n, c, x) { if (c) { console.log('  ✅ ' + n); passed++; } else { console.log('  ❌ ' + n + (x !== undefined ? ' → ' + JSON.stringify(x).slice(0, 300) : '')); failed++; } }
const wait = ms => new Promise(r => setTimeout(r, ms));
const enviados = [];
const w = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: new VirtualConsole(),
  url: 'https://expresscarehps.github.io/cotizador-express-care/cotizador_express_care_valvoline.html',
  beforeParse(w) { w.fetch = (u, o) => { if (String(u).includes('cotizacion-enviada-ghl')) enviados.push(JSON.parse(o.body)); return Promise.resolve({ ok: true, json: () => Promise.resolve({}), text: () => Promise.resolve('') }); };
    w.alert = () => {}; w.confirm = () => true; w.document.execCommand = () => true; } }).window;
(async () => {
  await wait(300);
  const fila = (tipo, concepto, extra) => Object.assign({ id: 'x' + Math.random(), tipo, concepto, costo: 100, margen: 30, precio: '500', qty: 1, opcional: false, mo: false }, extra || {});
  const llanta = { id: 'l1', t: 'l', desc: '185/65 R15', marca: 'VINMAX', precio: 1000, qty: 4 };
  const alineacion = { id: 'svALI01', t: 's', desc: 'Alineacion auto 4 ruedas', precio: 405, qty: 1, pid: null };
  function caso(nombre, filas, carrito, servicio, lista) {
    w.eval('tallerItems=' + JSON.stringify(filas) + ';cart=' + JSON.stringify(carrito) + ';');
    const p = w.armarPayloadAviso();
    ok(nombre + ' → ' + servicio, p.servicio === servicio && (!lista || p.servicios.join() === lista), [p.servicio, p.servicios]);
  }
  caso('1 solo llantas', [], [llanta], 'llantas', 'llantas');
  caso('2 llantas + alineación', [], [llanta, alineacion], 'llantas', 'llantas');
  caso('3 solo alineación', [], [alineacion], 'llantas');
  caso('4 afinación', [fila('afinacion', 'Bujías'), fila('afinacion', 'Mano de obra', { mo: true })], [], 'afinacion');
  caso('5 cambio de aceite', [fila('aceite', 'Aceite sintético')], [], 'aceite');
  caso('6 frenos', [fila('frenos', 'Balatas delanteras')], [], 'frenos');
  caso('7 suspensión', [fila('suspension', 'Amortiguadores')], [], 'suspension');
  caso('8 libre con anticongelante + mano de obra libre', [fila('libre', 'Cambio de ANTICONGELANTE'), fila('libre', 'Mano de obra')], [], 'anticongelante', 'anticongelante');
  caso('9 otro servicio libre', [fila('libre', 'Banda de accesorios')], [], 'general', 'otro');
  caso('10 frenos + aceite', [fila('frenos', 'Balatas'), fila('aceite', 'Aceite')], [], 'general', 'frenos,aceite');
  caso('11 llantas + frenos', [fila('frenos', 'Balatas')], [llanta], 'general', 'llantas,frenos');
  caso('12 aceite opcional no cuenta junto a frenos', [fila('frenos', 'Balatas'), fila('aceite', 'Aceite', { opcional: true })], [], 'frenos', 'frenos');
  caso('13 cotización solo con opcionales', [fila('aceite', 'Filtro', { opcional: true })], [], 'aceite');
  caso('14 renglón sin precio no cuenta', [fila('frenos', 'Balatas'), fila('suspension', 'Buje', { precio: '' })], [], 'frenos');
  caso('15a renglón suelto del «+» no cambia frenos', [fila('frenos', 'Balatas'), fila(undefined, 'Empaque')], [], 'frenos', 'frenos');
  caso('15b renglón suelto no cambia llantas', [fila(undefined, 'Válvula')], [llanta], 'llantas', 'llantas');
  caso('15c suelto que dice anticongelante tampoco cambia frenos', [fila('frenos', 'Balatas'), fila(undefined, 'Anticongelante')], [], 'frenos', 'frenos');
  caso('15d solo renglones sueltos', [fila(undefined, 'Empaque')], [], 'general', 'otro');
  caso('15e solo un suelto de anticongelante', [fila(undefined, 'Anticongelante')], [], 'anticongelante');
  caso('15f Servicio Libre (con sección) + frenos sigue siendo general', [fila('frenos', 'Balatas'), fila('libre', 'Banda')], [], 'general', 'frenos,otro');
  // Con el botón real «+ Agregar línea»
  w.eval('tallerItems=' + JSON.stringify([fila('frenos', 'Balatas delanteras')]) + ';cart=[];');
  w.document.getElementById('btn-add-taller').click();
  w.eval("var u=tallerItems[tallerItems.length-1];u.concepto='Empaque';u.costo=100;u.precio='150';");
  const conBoton = w.armarPayloadAviso();
  ok('15g renglón creado con el botón «+ Agregar línea» no cambia frenos', w.eval('tallerItems.length') === 2 && !w.eval('tallerItems[1].tipo') && conBoton.servicio === 'frenos', [conBoton.servicio, conBoton.servicios]);
  caso('16 sin renglones', [], [], 'general', '');
  // De punta a punta: el botón real manda el campo al webhook (simulado, no sale nada).
  w.eval('tallerItems=' + JSON.stringify([fila('frenos', 'Balatas delanteras')]) + ';cart=[];');
  const $ = id => w.document.getElementById(id);
  $('cli-tel').value = '6141234567'; $('cli-nombre').value = 'Prueba';
  w.generarWA(); w.habilitarYaLaEnvie(); w.yaLaEnvie();
  await wait(50);
  const e = enviados[enviados.length - 1] || {};
  ok('17 el botón «Ya la envié» manda servicio y lo de siempre', enviados.length === 1 && e.servicio === 'frenos' && e.telefono === '6141234567' && !!e.ref, e);
  console.log('\nRESULTADO: ' + passed + ' pasan, ' + failed + ' fallan');
  w.close(); process.exit(failed ? 1 : 0);
})();
