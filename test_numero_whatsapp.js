// ── TEST — Botón para copiar el número con +52 1 y buscarlo en WhatsApp (27 dic 2026) ──
// Uso:  node test_numero_whatsapp.js [ruta_al_html]   (por defecto ./cotizador_dev.html)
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
let copiado = null;
const w = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: new VirtualConsole(),
  url: 'https://expresscarehps.github.io/cotizador-express-care/cotizador_dev.html?test=1',
  beforeParse(w) { w.fetch = () => Promise.resolve({ json: () => ({}), text: () => '' }); w.alert = () => {}; w.confirm = () => true; w.document.execCommand = () => true;
    Object.defineProperty(w.navigator, 'clipboard', { value: { writeText: t => { copiado = t; return Promise.resolve(); } } }); } }).window;
(async () => {
  await wait(300);
  const $ = id => w.document.getElementById(id);
  const tel = $('cli-tel'), btn = $('btn-tel-wa');
  const escribir = v => { tel.value = v; tel.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const visible = () => btn.style.display !== 'none';

  ok('1 al abrir, sin teléfono, el botón no se ve', !!btn && !visible());
  escribir('614133222');
  ok('2 con 9 dígitos no se ve', !visible());
  escribir('6141332220');
  ok('3 con 10 dígitos se ve y muestra +52 1', visible() && btn.textContent.indexOf('+52 1 614 133 2220') >= 0, btn.textContent);
  btn.click(); await wait(30);
  ok('4 al dar clic copia el número con el 1', copiado === '+52 1 614 133 2220', copiado);
  ok('5 el campo Teléfono sigue en 10 dígitos', tel.value === '6141332220', tel.value);
  ok('6 el aviso a GHL sigue mandando 10 dígitos', w.armarPayloadAviso().telefono === '6141332220', w.armarPayloadAviso().telefono);
  escribir('+52 1 614 133 2220');
  ok('7 si se pega con 521, el campo lo limpia igual que antes', tel.value === '6141332220' && btn.textContent.indexOf('+52 1 614 133 2220') >= 0, [tel.value, btn.textContent]);
  tel.value = '6142223344'; w.actualizarTelefonoObligatorio();
  ok('8 al cargar un borrador (sin teclear) el botón se actualiza', visible() && btn.textContent.indexOf('+52 1 614 222 3344') >= 0, btn.textContent);
  w.limpiarTodo(true);
  ok('9 al limpiar la cotización el botón se oculta', !visible() && tel.value === '', tel.value);

  console.log('\nResultado: ' + passed + ' ✅  ' + failed + ' ❌');
  process.exit(failed ? 1 : 0);
})();
