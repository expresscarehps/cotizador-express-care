// ── TEST — Origen "Interno" (autos de la empresa) y "Flotillas" (1 dic 2026) ──
// Interno: teléfono opcional, nombre obligatorio, sin aviso a GHL ("Ya la envié" apagado aunque haya teléfono).
// Flotillas: se comporta como un origen normal (teléfono obligatorio, aviso a GHL permitido).
// Uso:  node test_origen_interno.js [ruta_al_html]   (por defecto ./cotizador_dev.html)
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
  const fetchCalls = [];
  const w = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: new VirtualConsole(),
    url: 'https://expresscarehps.github.io/cotizador-express-care/cotizador_dev.html?test=1',
    beforeParse(w) { w.fetch = (u, o) => { fetchCalls.push(String(u)); return Promise.resolve({ json: () => ({}), text: () => '' }); }; w.alert = () => {}; w.confirm = () => true; w.document.execCommand = () => true; } }).window;
  await wait(300);
  const d = w.document, $ = id => d.getElementById(id);
  const origen = $('cli-origen'), tel = $('cli-tel');
  const set = (id, v) => { $(id).value = v; };
  function cambiarOrigen(v) { origen.value = v; origen.dispatchEvent(new w.Event('change', { bubbles: true })); }
  function base(o) { set('cli-nombre', 'Unidad 3'); set('asesor', 'Ana'); set('v-marca', 'Nissan'); set('v-modelo', 'NP300'); set('v-anio', '2020'); set('v-cil', '4'); cambiarOrigen(o); }
  const errTel = () => w.validarCampos().filter(e => /Teléfono/.test(e));
  const opciones = Array.from(origen.options).map(o => ({ v: o.value, t: o.textContent }));

  console.log('\n— A. Opciones del selector');
  ok('A1 existe la opción Flotillas', opciones.some(o => o.v === 'Flotillas'), opciones);
  ok('A2 existe la opción Interno (autos de la empresa)', opciones.some(o => o.v === 'Interno' && /autos de la empresa/i.test(o.t)), opciones);

  console.log('\n— B. Interno: teléfono opcional');
  base('Interno'); tel.value = '';
  ok('B1 Interno + teléfono vacío: no pide teléfono', errTel().length === 0, w.validarCampos());
  ok('B2 la validación completa pasa', w.validarCampos().length === 0, w.validarCampos());
  ok('B3 asterisco del teléfono oculto y campo no requerido', $('req-tel').style.display === 'none' && tel.required === false);
  ok('B4 el placeholder dice que es opcional (auto de la empresa)', /Opcional.*empresa/i.test(tel.placeholder), tel.placeholder);
  tel.value = '614123456';
  ok('B5 si escriben un teléfono de 9 dígitos, se rechaza', errTel().length === 1, errTel());
  tel.value = '6141234567';
  ok('B6 un teléfono válido se acepta', errTel().length === 0);

  console.log('\n— C. Interno: el nombre sigue siendo obligatorio');
  tel.value = '';
  ok('C1 la casilla "Sin nombre" queda desactivada', $('cli-sin-nombre').disabled === true);
  set('cli-nombre', 'Sin nombre');
  const eN = w.validarCampos().filter(e => /obligatorio/.test(e));
  ok('C2 "Sin nombre" escrito a mano se rechaza con mensaje de Interno (no de Facebook)', eN.length === 1 && /Interno/.test(eN[0]) && !/Facebook/.test(eN[0]), eN);
  set('cli-nombre', 'Unidad 3');

  console.log('\n— C2. Interno: el campo Nombre pasa a "No. económico o número de unidad"');
  base('Interno');
  ok('C2a la etiqueta dice No. económico o número de unidad', /No\. económico o número de unidad/.test($('lbl-nombre').textContent), $('lbl-nombre').textContent);
  ok('C2b el placeholder ya no dice "Nombre del cliente"', !/Nombre del cliente/.test($('cli-nombre').placeholder), $('cli-nombre').placeholder);
  set('cli-nombre', '12'); tel.value = '';
  ok('C2c un número solo ("12") se acepta como No. económico', w.validarCampos().length === 0, w.validarCampos());
  set('cli-nombre', '');
  const eVacio = w.validarCampos();
  ok('C2d campo vacío: el error habla de No. económico, no de "Nombre del cliente"', eVacio.some(e => /No\. económico/.test(e)) && !eVacio.some(e => /^Nombre del cliente/.test(e)), eVacio);
  set('cli-nombre', 'Sin nombre');
  const eSN = w.validarCampos().filter(e => /obligatorio/.test(e));
  ok('C2e "Sin nombre" se rechaza con el mensaje de No. económico', eSN.length === 1 && /No\. económico/.test(eSN[0]), eSN);
  cambiarOrigen('WhatsApp'); set('cli-nombre', '12'); tel.value = '6141234567';
  ok('C2f con otro origen la etiqueta vuelve a "Nombre"', $('lbl-nombre-txt').textContent === 'Nombre' && $('cli-nombre').placeholder === 'Nombre del cliente', $('lbl-nombre-txt').textContent);
  ok('C2g con otro origen un nombre solo con números se sigue rechazando', w.validarCampos().some(e => /no puede ser solo números/.test(e)), w.validarCampos());
  set('cli-nombre', 'Unidad 3');

  console.log('\n— D. Interno: "Ya la envié" apagado, aun con teléfono');
  base('Interno'); tel.value = '6141234567';
  w.habilitarYaLaEnvie();
  const bye = $('btn-ya-envie');
  ok('D1 con teléfono y Interno el botón queda deshabilitado', bye.disabled === true, bye.textContent);
  ok('D2 el botón dice que Interno no se avisa a GHL', /Interno/.test(bye.textContent), bye.textContent);
  // D3: sin ?test=1 (modo real), con la red simulada: Interno NO manda aviso a GHL; WhatsApp con teléfono SÍ lo manda (control)
  async function avisos(o) {
    const calls = [];
    const w2 = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: new VirtualConsole(),
      url: 'https://expresscarehps.github.io/cotizador-express-care/cotizador_dev.html',
      beforeParse(x) { x.fetch = (u) => { calls.push(String(u)); return Promise.resolve({ json: () => ({}), text: () => '' }); }; x.alert = () => {}; x.confirm = () => true; x.document.execCommand = () => true; } }).window;
    await wait(300);
    const $2 = id => w2.document.getElementById(id);
    $2('cli-nombre').value = 'Unidad 3'; $2('asesor').value = 'Ana'; $2('v-marca').value = 'Nissan'; $2('v-modelo').value = 'NP300'; $2('v-anio').value = '2020'; $2('v-cil').value = '4';
    $2('cli-origen').value = o; $2('cli-origen').dispatchEvent(new w2.Event('change', { bubbles: true })); $2('cli-tel').value = '6141234567';
    const b = $2('btn-ya-envie'); b.disabled = false; calls.length = 0;
    w2.yaLaEnvie(); await wait(50);
    return calls.filter(u => /cotizacion-enviada-ghl/.test(u)).length;
  }
  ok('D3 CONTROL: en WhatsApp con teléfono, yaLaEnvie() SÍ manda el aviso a GHL', (await avisos('WhatsApp')) === 1);
  ok('D4 en Interno, aunque se fuerce el botón, NO se manda nada a GHL', (await avisos('Interno')) === 0);

  console.log('\n— E. Flotillas: origen normal');
  base('Flotillas'); tel.value = '';
  ok('E1 Flotillas + vacío: SÍ pide teléfono', errTel().length === 1, errTel());
  ok('E2 asterisco visible y campo requerido', $('req-tel').style.display === '' && tel.required === true);
  tel.value = '6141234567';
  ok('E3 Flotillas + teléfono válido: pasa la validación', w.validarCampos().length === 0, w.validarCampos());
  w.habilitarYaLaEnvie();
  ok('E4 Flotillas con teléfono: "Ya la envié" SÍ se habilita', $('btn-ya-envie').disabled === false, $('btn-ya-envie').textContent);

  console.log('\n— F. Volver de Interno a un origen normal');
  base('Interno'); tel.value = '';
  cambiarOrigen('WhatsApp');
  ok('F1 WhatsApp vuelve a pedir teléfono', errTel().length === 1 && tel.required === true);
  ok('F2 la casilla "Sin nombre" se reactiva', $('cli-sin-nombre').disabled === false);
  tel.value = '6141234567'; w.habilitarYaLaEnvie();
  ok('F3 WhatsApp con teléfono: "Ya la envié" se habilita de nuevo', $('btn-ya-envie').disabled === false);

  console.log('\n— G. Valor que se guarda en Hoja1');
  base('Interno'); ok('G1 valorOrigen() = "Interno"', w.valorOrigen() === 'Interno', w.valorOrigen());
  base('Flotillas'); ok('G2 valorOrigen() = "Flotillas"', w.valorOrigen() === 'Flotillas', w.valorOrigen());

  console.log('\nResultado: ' + passed + ' pasaron, ' + failed + ' fallaron');
  process.exit(failed ? 1 : 0);
})();
