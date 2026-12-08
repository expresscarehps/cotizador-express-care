// ── TEST — Rectificado OBLIGATORIO con balatas delanteras y traseras (7 dic 2026, decisión de Carlos)
// (encabezado heredado de test_rectificado.js) ─────────────────────────────────────────
// Regla de Carlos: el rectificado (discos y tambor) se cobra POR PIEZA. Con balatas delanteras y traseras = GRATIS;
// con balatas en un solo eje = $68 por pieza. No es promoción: son precios fijos, editables solo por un administrador.
// Uso:  node test_rectificado.js [ruta_al_html]   (por defecto ./cotizador_dev.html)
const fs = require('fs');
const FILE_PATH = process.argv[2] || './cotizador_dev.html';
const html = fs.readFileSync(FILE_PATH, 'utf8');
let JSDOM, VirtualConsole;
try { JSDOM = require('jsdom').JSDOM; VirtualConsole = require('jsdom').VirtualConsole; }
catch (e) { console.log('⏭ jsdom no instalado'); process.exit(0); }
process.on('unhandledRejection', (e) => { console.log('ERROR NO CONTROLADO:', e && e.stack || e); process.exit(1); });
let passed = 0, failed = 0;
function ok(name, cond, extra) { if (cond) { console.log('  ✅ ' + name); passed++; } else { console.log('  ❌ ' + name + (extra !== undefined ? ' → ' + JSON.stringify(extra).slice(0, 400) : '')); failed++; } }
const wait = ms => new Promise(r => setTimeout(r, ms));
const BASE = 'https://expresscarehps.github.io/cotizador-express-care/';
function abrir(archivo, query) {
  return new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: new VirtualConsole(),
    url: BASE + (archivo || 'cotizador_dev.html') + (query === undefined ? '?test=1' : query),
    beforeParse(w) { w.fetch = () => Promise.resolve({ json: () => ({}), text: () => '' }); w.alert = () => {}; w.confirm = () => true; w.document.execCommand = () => true; } }).window;
}
// Firestore simulado de un solo documento por id (rectificado)
function nube(inicial) {
  const docs = new Map(Object.entries(inicial || {})); const oyentes = []; const n = { escrituras: [], docs, falla: false, falloGuardar: false };
  n.api = () => ({
    rectEscuchar(id, cb, errcb) {
      if (n.falla) { setTimeout(() => errcb({ code: 'permission-denied' }), 0); return () => {}; }
      const o = { id, cb, parado: false }; oyentes.push(o); setTimeout(() => cb(docs.has(id) ? JSON.parse(JSON.stringify(docs.get(id))) : null), 0);
      return () => { o.parado = true; };
    },
    rectGuardar(id, valores, por) {
      if (n.falloGuardar) return Promise.reject({ code: 'permission-denied' });
      const d = Object.assign({}, valores, { actualizado: '2026-11-23 13:00', por }); n.escrituras.push({ id, d }); docs.set(id, d);
      oyentes.filter(o => o.id === id && !o.parado).forEach(o => setTimeout(() => o.cb(JSON.parse(JSON.stringify(d))), 0)); return Promise.resolve();
    }
  });
  return n;
}
const ADMIN = { correo: 'carlos.mtz@expresscarecuu.com', nombre: 'Carlos', rol: 'superadministrador' };
const ASESORA = { correo: 'ana@expresscarecuu.com', nombre: 'Ana', rol: 'usuario' };
const por = (w, c) => w.tallerItems.find(i => i.concepto === c);
const D1 = 'Balatas delanteras', T1 = 'Balatas / zapatas traseras';
const RD = 'Rectificado de discos', RT = 'Rectificado de tambor';
const MOD = 'Mano de obra balatas delanteras', MOT = 'Mano de obra balatas / zapatas traseras';
const texto = w => w.document.getElementById('wt').textContent;
// Como la asesora: escribe la cantidad de un renglón (esto dispara la sincronización del precio)
function qty(w, concepto, n) { w.updTallerField(por(w, concepto).id, 'qty', String(n)); }
function precioDe(w, c) { const i = por(w, c); i.precio = i.precio; return i; }
function balata(w, concepto, precio) { const it = por(w, concepto); it.precio = precio; it.noParte = 'BP-' + precio; it.proveedor = 'AutoZone'; return it; }
function ponerDatos(w) {
  const set = (id, v) => { const e = w.document.getElementById(id); if (e) e.value = v; };
  set('cli-nombre', 'Cliente de Prueba'); set('cli-tel', '6145550123'); set('cli-origen', 'WhatsApp'); set('asesor', 'Ana');
  set('v-marca', 'Nissan'); set('v-modelo', 'Sentra'); set('v-anio', '2020'); set('v-cil', '4');
}
function simularPDF(w, textos) {
  const doc = new Proxy({ internal: { getNumberOfPages: () => 1, pageSize: { getWidth: () => 215.9, getHeight: () => 279.4 } }, lastAutoTable: { finalY: 100 } }, {
    get(t, k) { if (k in t) return t[k]; return (...a) => { try { textos.push(JSON.stringify(a)); } catch (e) {} if (k === 'splitTextToSize') return [String(a[0])]; if (k === 'getTextWidth') return 10; if (k === 'save' || k === 'output') return ''; return doc; }; }
  });
  w.jspdf = { jsPDF: function () { return doc; } };
  w.Image = function () { const o = {}; Object.defineProperty(o, 'src', { set() { setTimeout(() => o.onerror && o.onerror(), 0); } }); return o; };
}
async function frenos() { const w = abrir(); await wait(250); w.setTallerSvc('frenos', null); return w; }


const errRect = w => w.validarCampos().filter(e => /^Rectificado \(Frenos\)/.test(e));
function capturaAlertas(w) { const a = []; w.alert = m => a.push(String(m)); return a; }

(async () => { try {
  // ═══ A. Cuándo se exige ═══
  console.log('\n— A. Se exige solo con balatas delanteras Y traseras');
  let w = await frenos(); ponerDatos(w);
  ok('A0 sin balatas no se exige rectificado', errRect(w).length === 0);
  balata(w, D1, 1150); qty(w, D1, 1);
  ok('A1 solo delanteras: no se exige', errRect(w).length === 0);
  w = await frenos(); ponerDatos(w); balata(w, T1, 900); qty(w, T1, 1);
  ok('A2 solo traseras: no se exige', errRect(w).length === 0);
  w = await frenos(); ponerDatos(w); balata(w, D1, 1150); balata(w, T1, 900); qty(w, D1, 1); qty(w, T1, 1);
  ok('A3 delanteras + traseras SIN rectificado → error de rectificado', errRect(w).length === 1, w.validarCampos());
  ok('A4 el mensaje explica qué hacer (agregar rectificado de discos o de tambor; sale GRATIS)', /rectificado de discos o de tambor/.test(errRect(w)[0] || '') && /GRATIS/.test(errRect(w)[0] || ''), errRect(w));

  // ═══ B. Se cumple al agregar el rectificado ═══
  console.log('\n— B. Con el rectificado en la cotización ya no hay error');
  qty(w, RD, 4);
  ok('B1 con rectificado de discos x4 (gratis) → sin error', errRect(w).length === 0 && por(w, RD).gratis === true, [errRect(w), por(w, RD)]);
  qty(w, RD, 0); qty(w, RT, 4);
  ok('B2 con rectificado de tambor en lugar de discos → sin error', errRect(w).length === 0, errRect(w));
  qty(w, RT, 0);
  ok('B3 con cantidad 0 en los dos rectificados → vuelve el error', errRect(w).length === 1);
  qty(w, RD, 4); w.updTallerField(por(w, RD).id, 'precio', '88');
  ok('B4 con precio puesto a mano ($88) el rectificado cuenta y no hay error', errRect(w).length === 0, [errRect(w), por(w, RD)]);
  w.updTallerField(por(w, RD).id, 'precio', '');
  ok('B5 con el precio escrito a mano y luego borrado, el renglón queda sin precio: no cuenta y se vuelve a pedir', errRect(w).length === 1, por(w, RD));
  w.updTallerField(por(w, RD).id, 'precio', '0'); por(w, RD).rectManual = false; w.rectSincronizarTodo();
  ok('B5b al volver al automático (gratis) cuenta otra vez', errRect(w).length === 0 && por(w, RD).gratis === true, por(w, RD));
  por(w, RD).opcional = true;
  ok('B6 un rectificado marcado "opcional" no cuenta → error', errRect(w).length === 1);
  por(w, RD).opcional = false;

  // ═══ B-bis. Cantidad mínima: 4 piezas con los dos ejes (2 por eje) — regla de control del 7 dic 2026 ═══
  console.log('\n— B-bis. Cantidad mínima del rectificado con dos ejes');
  qty(w, RD, 2); qty(w, RT, 0);
  ok('B7 con solo 2 piezas (un eje) y balatas en los dos ejes → error de cantidad que dice 4 y "tienes 2"', errRect(w).length === 1 && /4 piezas/.test(errRect(w)[0]) && /tienes 2/.test(errRect(w)[0]), errRect(w));
  qty(w, RD, 3);
  ok('B8 con 3 piezas → sigue el error de cantidad', errRect(w).length === 1 && /tienes 3/.test(errRect(w)[0]), errRect(w));
  qty(w, RD, 2); qty(w, RT, 2);
  ok('B9 discos x2 + tambor x2 (se suman los dos renglones) → sin error', errRect(w).length === 0, errRect(w));
  qty(w, RD, 4); qty(w, RT, 0);
  ok('B10 discos x4 → sin error', errRect(w).length === 0, errRect(w));
  qty(w, RD, 5);
  ok('B11 con más de 4 piezas tampoco hay error (el mínimo es 4, no se obliga a un número exacto)', errRect(w).length === 0, errRect(w));
  qty(w, RD, 2); qty(w, RT, 2); por(w, RT).opcional = true;
  ok('B12 un renglón marcado "opcional" no suma piezas → error de cantidad', errRect(w).length === 1 && /tienes 2/.test(errRect(w)[0]), errRect(w));
  por(w, RT).opcional = false; qty(w, RT, 0); qty(w, RD, 4);

  // ═══ C. Casos que NO lo exigen ═══
  console.log('\n— C. No se exige si las balatas no cuentan');
  w = await frenos(); ponerDatos(w); balata(w, D1, 1150); balata(w, T1, 900); qty(w, D1, 1); qty(w, T1, 1);
  por(w, T1).opcional = true;
  ok('C1 con balatas traseras opcionales no se exige', errRect(w).length === 0);
  por(w, T1).opcional = false; qty(w, T1, 0);
  ok('C2 al quitar las traseras (cantidad 0) no se exige', errRect(w).length === 0);

  // ═══ D. Bloquea guardar/copiar/PDF ═══
  console.log('\n— D. Las acciones se detienen y avisan');
  w = await frenos(); ponerDatos(w); balata(w, D1, 1150); balata(w, T1, 900); qty(w, D1, 1); qty(w, T1, 1);
  let alertas = capturaAlertas(w); const textos = []; simularPDF(w, textos); let exc = '';
  try { w.generarPDF(); } catch (e) { exc = e.stack; }
  await wait(300);
  ok('D1 "Generar PDF" no genera nada y avisa del rectificado', exc === '' && alertas.some(a => /Faltan datos obligatorios/.test(a) && /Rectificado \(Frenos\)/.test(a)) && !textos.some(x => /Cotización/.test(x)), [exc.slice(0, 200), alertas]);
  alertas.length = 0;
  try { w.copiar(); } catch (e) { exc = e.stack; }
  ok('D2 "Copiar" también avisa del rectificado', alertas.some(a => /Rectificado \(Frenos\)/.test(a)), [exc.slice(0, 200), alertas]);
  qty(w, RD, 4); alertas.length = 0; const t2 = []; simularPDF(w, t2);
  try { w.generarPDF(); } catch (e) { exc = e.stack; }
  await wait(500);
  ok('D3 con el rectificado agregado el PDF sí se genera', !alertas.some(a => /Rectificado \(Frenos\)/.test(a)) && t2.some(x => /Cotización/.test(x)), alertas);
  ok('D4 el PDF muestra el rectificado como GRATIS', /Rectificado de discos[\s\S]{0,120}GRATIS/.test(t2.join('\n')));

  // ═══ E. Lo que va al Sheet ═══
  console.log('\n— E. El rectificado queda en el Sheet con precio 0');
  const dat = w.armarDatosCotizacion([], [], [], w.tallerItems.filter(w.tallerLineaOk));
  const fila = dat.items.find(x => x.producto === RD);
  ok('E1 el Sheet trae el rectificado con precio 0.00 y cantidad 4', !!fila && fila.precio === '0.00' && fila.cant === 4, fila);

  console.log('\n══════ RESULTADO: ' + passed + ' pasaron, ' + failed + ' fallaron ══════');
  process.exit(failed ? 1 : 0);
} catch (e) { console.log('ERROR:', e.stack || e); process.exit(1); } })();
