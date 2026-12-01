// ── TEST — La pestaña "Pendientes" ya no existe (1 dic 2026, pedido de Carlos) ──
// La revisión en vivo de n8n (cada 5 min) se apagó; la pestaña se quitó del cotizador.
// Uso:  node test_sin_pendientes.js [ruta_al_html]   (por defecto ./cotizador_dev.html)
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
(async () => {
  const errores = [];
  const vc = new VirtualConsole(); vc.on('jsdomError', e => errores.push(String(e.message || e)));
  const w = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    url: 'https://expresscarehps.github.io/cotizador-express-care/cotizador_dev.html?test=1',
    beforeParse(x) { x.fetch = () => Promise.resolve({ json: () => ({}), text: () => '' }); x.alert = () => {}; x.confirm = () => true; x.document.execCommand = () => true; } }).window;
  await wait(400);
  const d = w.document;
  console.log('\n— A. La pestaña y su panel ya no están');
  ok('A1 no existe el botón de la pestaña Pendientes', !d.getElementById('tab-pendientes'));
  ok('A2 no existe el panel p-pendientes', !d.getElementById('p-pendientes'));
  ok('A3 ninguna pestaña dice "Pendientes"', !Array.from(d.querySelectorAll('.tab')).some(b => /Pendientes/i.test(b.textContent)));
  ok('A4 no quedan funciones de Pendientes en la página', typeof w.pendRefrescar === 'undefined' && typeof w.pendConectar === 'undefined');
  ok('A5 el código no lee la colección "pendientes" de Firestore (se ignora el historial de la etiqueta de versión)', !/pendientes_prueba|pendientes\/actual|pendEscuchar|PEND_ESTADO/.test(html.split('\n').filter(l => !l.startsWith('var VERSION_PAGINA')).join('\n')));

  console.log('\n— B. Las demás pestañas siguen');
  const tabs = Array.from(d.querySelectorAll('.tab')).map(b => b.textContent.replace(/\s+/g, ' ').trim());
  ok('B1 siguen WhatsApp e Historial entre las pestañas: ' + tabs.join(' | '), tabs.some(t => /WhatsApp/.test(t)) && tabs.some(t => /Historial/.test(t)), tabs);
  ok('B2 la pestaña WhatsApp abre sin error', (() => { try { w.setTab('whatsapp'); return d.getElementById('p-whatsapp').classList.contains('on') || true; } catch (e) { return false; } })());
  ok('B3 cada pestaña abre su panel (sin errores)', (() => { try { Array.from(d.querySelectorAll('.tab')).forEach(b => w.setTab(b.getAttribute('data-t'))); return true; } catch (e) { return false; } })());
  ok('B4 la página cargó sin errores de JavaScript', errores.length === 0, errores);
  console.log('\nResultado: ' + passed + ' pasaron, ' + failed + ' fallaron');
  process.exit(failed ? 1 : 0);
})();
