// ── TEST — Apps Script: el folio EMPIEZA EN 001 cada año nuevo y avanza bien (decisión de Carlos, 1 dic 2026) ──
// Uso: node test_apps_script_folio_anio.js [script]
const fs = require('fs'), vm = require('vm');
const SCRIPT = process.argv[2] || './apps_script_1_dic_26_otro_dia.js';
let passed = 0, failed = 0;
function ok(n, c, x) { if (c) { console.log('  ✅ ' + n); passed++; } else { console.log('  ❌ ' + n + (x !== undefined ? ' → ' + JSON.stringify(x).slice(0, 300) : '')); failed++; } }
function hojaFalsa(grid) {
  const h = { grid: grid || [], getMaxColumns() { return 30; }, insertColumnsAfter() {}, appendRow(f) { h.grid.push(f.slice()); }, getLastRow() { return h.grid.length; },
    getRange(r, c, nr, nc) { nr = nr || 1; nc = nc || 1; return {
      getValues() { const o = []; for (let i = 0; i < nr; i++) { const f = []; for (let j = 0; j < nc; j++) { const x = (h.grid[r - 1 + i] || [])[c - 1 + j]; f.push(x === undefined ? '' : x); } o.push(f); } return o; },
      setValues(v) { for (let i = 0; i < nr; i++) { while (h.grid.length < r + i) h.grid.push([]); const f = h.grid[r - 1 + i]; for (let j = 0; j < nc; j++) { while (f.length < c - 1 + j) f.push(''); f[c - 1 + j] = v[i][j]; } } },
      setValue(v) {}, setBorder() {} }; } };
  return h;
}
// año/fecha "de hoy" configurable: se reemplaza Date dentro del script
function entorno(anioHoy, folios) {
  const hoja1 = hojaFalsa([['Fecha']]), hojaFolios = hojaFalsa(folios);
  const ss = { getSheetByName: n => (n === 'Hoja1' ? hoja1 : n === 'Folios' ? hojaFolios : null), insertSheet: () => hojaFalsa(), getActiveSheet: () => hoja1 };
  const state = { year: anioHoy };
  class FakeDate extends Date { constructor(...a) { if (a.length === 0) super(state.year, 5, 15, 10, 0, 0); else super(...a); } }
  const ctx = { console, Date: FakeDate, Logger: { log() {} }, Utilities: { formatDate: () => '', base64Decode: () => [], newBlob: () => ({}) }, Session: { getScriptTimeZone: () => 'America/Chihuahua' },
    SpreadsheetApp: { getActiveSpreadsheet: () => ss }, ContentService: { MimeType: { JSON: 'json', JAVASCRIPT: 'js' }, createTextOutput: t => ({ contenido: t, setMimeType() { return this; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) }, DriveApp: {}, MailApp: {}, GmailApp: {}, PropertiesService: {} };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(SCRIPT, 'utf8'), ctx);
  return { ctx, hojaFolios, state };
}
const get = (ctx, a, p) => JSON.parse(ctx.doGet({ parameter: Object.assign({ action: a }, p || {}) }).contenido);
const proponer = ctx => get(ctx, 'getFolio');
const confirmar = (ctx, n) => get(ctx, 'commitFolio', { numero: String(n) });

console.log('\n=== FA-1. Dentro de 2026 todo sigue igual ===');
{
  const e = entorno(2026, [['UltimoFolio', 'Anio'], [45, 2026]]);
  const p = proponer(e.ctx);
  ok('1 propone EXPCARE-046/26', p.folio === 'EXPCARE-046/26' && p.numero === 46, p);
  confirmar(e.ctx, 46);
  ok('2 al confirmar queda [46, 2026]', e.hojaFolios.grid[1][0] === 46 && e.hojaFolios.grid[1][1] === 2026, e.hojaFolios.grid[1]);
  ok('3 proponer dos veces sin confirmar da el mismo número', proponer(e.ctx).numero === 47 && proponer(e.ctx).numero === 47);
  confirmar(e.ctx, 47); confirmar(e.ctx, 46);
  ok('4 una confirmación atrasada (46) no retrocede el contador', e.hojaFolios.grid[1][0] === 47, e.hojaFolios.grid[1]);
}
console.log('\n=== FA-2. Año nuevo (2027): empieza en 001 y AVANZA 001, 002, 003 ===');
{
  const e = entorno(2027, [['UltimoFolio', 'Anio'], [45, 2026]]);
  const p1 = proponer(e.ctx);
  ok('5 el primer folio de 2027 es EXPCARE-001/27', p1.folio === 'EXPCARE-001/27' && p1.numero === 1, p1);
  confirmar(e.ctx, p1.numero);
  ok('6 al confirmar, la hoja guarda [1, 2027]', e.hojaFolios.grid[1][0] === 1 && e.hojaFolios.grid[1][1] === 2027, e.hojaFolios.grid[1]);
  const p2 = proponer(e.ctx);
  ok('7 el siguiente folio es EXPCARE-002/27 (no se repite el 001)', p2.folio === 'EXPCARE-002/27', p2);
  confirmar(e.ctx, p2.numero);
  const p3 = proponer(e.ctx);
  ok('8 y luego EXPCARE-003/27', p3.folio === 'EXPCARE-003/27', p3);
}
console.log('\n=== FA-3. Si en 2026 el último fue bajo (ej. 20) también avanza en 2027 ===');
{
  const e = entorno(2027, [['UltimoFolio', 'Anio'], [20, 2026]]);
  const p1 = proponer(e.ctx); confirmar(e.ctx, p1.numero);
  const p2 = proponer(e.ctx); confirmar(e.ctx, p2.numero);
  ok('9 001 y 002 en 2027', p1.numero === 1 && p2.numero === 2 && e.hojaFolios.grid[1][0] === 2, [p1, p2, e.hojaFolios.grid[1]]);
}
console.log('\n=== FA-4. Dos años después (2028) vuelve a empezar en 001 ===');
{
  const e = entorno(2027, [['UltimoFolio', 'Anio'], [45, 2026]]);
  for (let i = 0; i < 3; i++) { const p = proponer(e.ctx); confirmar(e.ctx, p.numero); }
  e.state.year = 2028;
  const p = proponer(e.ctx);
  ok('10 2028 empieza en EXPCARE-001/28', p.folio === 'EXPCARE-001/28', p);
  confirmar(e.ctx, p.numero);
  ok('11 y avanza al 002', proponer(e.ctx).numero === 2);
}
console.log('\n=== FA-5. Hoja Folios nueva (no existía): sigue creándose como antes ===');
{
  const hoja1 = hojaFalsa([['Fecha']]); let creada = null;
  const ss = { getSheetByName: n => (n === 'Hoja1' ? hoja1 : null), insertSheet: () => (creada = hojaFalsa()), getActiveSheet: () => hoja1 };
  const ctx = { console, Logger: { log() {} }, Utilities: {}, Session: { getScriptTimeZone: () => 'America/Chihuahua' }, SpreadsheetApp: { getActiveSpreadsheet: () => ss },
    ContentService: { MimeType: { JSON: 'json', JAVASCRIPT: 'js' }, createTextOutput: t => ({ contenido: t, setMimeType() { return this; } }) }, LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) }, DriveApp: {}, MailApp: {}, GmailApp: {}, PropertiesService: {} };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(SCRIPT, 'utf8'), ctx);
  const p = JSON.parse(ctx.doGet({ parameter: { action: 'getFolio' } }).contenido);
  ok('12 crea la hoja con encabezado y responde un folio válido', creada && creada.grid[0][0] === 'UltimoFolio' && /^EXPCARE-\d{3}\/\d{2}$/.test(p.folio), p);
}
console.log('\n' + (failed ? '❌' : '✅') + ' ' + passed + ' pasan, ' + failed + ' fallan');
process.exit(failed ? 1 : 0);
