// ── TEST — Apps Script: "otro día = grupo nuevo" (regla de Carlos, 1 dic 2026) ──
// Uso: node test_apps_script_otro_dia.js [script_nuevo]
const fs = require('fs'), vm = require('vm');
const NUEVO = process.argv[2] || './apps_script_1_dic_26_otro_dia.js';
let passed = 0, failed = 0;
function ok(n, c, x) { if (c) { console.log('  ✅ ' + n); passed++; } else { console.log('  ❌ ' + n + (x !== undefined ? ' → ' + JSON.stringify(x).slice(0, 400) : '')); failed++; } }
function hojaFalsa(grid, cols) {
  const h = { grid: grid || [], maxCols: cols || 26,
    getMaxColumns() { return h.maxCols; }, insertColumnsAfter(p, n) { h.maxCols += n; },
    appendRow(f) { h.grid.push(f.slice()); }, getLastRow() { return h.grid.length; },
    getRange(r, c, nr, nc) { nr = nr || 1; nc = nc || 1;
      return {
        getValues() { const o = []; for (let i = 0; i < nr; i++) { const f = []; for (let j = 0; j < nc; j++) { const x = (h.grid[r - 1 + i] || [])[c - 1 + j]; f.push(x === undefined ? '' : x); } o.push(f); } return o; },
        setValues(v) { for (let i = 0; i < nr; i++) { while (h.grid.length < r + i) h.grid.push([]); const f = h.grid[r - 1 + i]; for (let j = 0; j < nc; j++) { while (f.length < c - 1 + j) f.push(''); f[c - 1 + j] = v[i][j]; } } },
        setValue(v) { while (h.grid.length < r) h.grid.push([]); const f = h.grid[r - 1]; while (f.length < c - 1) f.push(''); f[c - 1] = v; },
        setBorder() {} }; } };
  return h;
}
function libro(ruta, grid) {
  const hoja = hojaFalsa(grid);
  const ss = { getSheetByName: n => (n === 'Hoja1' ? hoja : null), insertSheet: () => hojaFalsa(), getActiveSheet: () => hoja };
  const ctx = { console, Logger: { log() {} }, Utilities: { formatDate: () => '', base64Decode: () => [], newBlob: () => ({}) }, Session: { getScriptTimeZone: () => 'America/Chihuahua' },
    SpreadsheetApp: { getActiveSpreadsheet: () => ss }, ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ contenido: t, setMimeType() { return this; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) }, DriveApp: {}, MailApp: {}, GmailApp: {}, PropertiesService: {} };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(ruta, 'utf8'), ctx);
  return { ctx, hoja };
}
const enviar = (ctx, c) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(c) } }).contenido);
function cot(extra) {
  const items = [{ tipo: 'Llantas', proveedor: 'VEGA', noParte: '', producto: '305/40R22', cant: 4, costo: '2000', margen: '12.5%', precio: '2751.73', subtotal: '11006.92' }];
  return Object.assign({ action: 'saveCotizacion', fecha: '1/12/2026 09:42', asesor: 'Karina', cliente: 'Cliente Prueba', telefono: '6140000000', vehiculo: 'Ram', origen: 'WhatsApp', total: '11006.92', folio: '', items }, extra || {});
}
const bloques = g => { const b = []; g.forEach((f, i) => { if (i > 0 && f[0]) b.push({ ref: f[18], grupo: f[19], ver: f[20], vig: f[21] }); }); return b; };

console.log('\n=== OD-1. Mismo día: todo sigue igual (versiones del mismo grupo) ===');
{
  const h = libro(NUEVO, [['Fecha']]);
  const r1 = enviar(h.ctx, cot({ ref: '1201-AAAAA', grupo: '1201-AAAAA', version: 1 }));
  const r2 = enviar(h.ctx, cot({ ref: '1201-BBBBB', grupo: '1201-AAAAA', version: 2 }));
  const b = bloques(h.hoja.grid);
  ok('1 la respuesta normal sigue siendo {"status":"ok"} sin campos extra', JSON.stringify(r1) === '{"status":"ok"}' && JSON.stringify(r2) === '{"status":"ok"}', [r1, r2]);
  ok('2 versión 2 queda en el mismo Grupo y la 1 pasa a "No"', b[1].grupo === '1201-AAAAA' && b[1].ver === 2 && b[0].vig === 'No' && b[1].vig === '', b);
}
console.log('\n=== OD-2. Otro día con el Grupo del día anterior → grupo nuevo, versión 1 ===');
{
  const h = libro(NUEVO, [['Fecha']]);
  enviar(h.ctx, cot({ ref: '1201-AAAAA', grupo: '1201-AAAAA', version: 1 }));
  const r = enviar(h.ctx, cot({ fecha: '4/12/2026 10:00', ref: '1204-CCCCC', grupo: '1201-AAAAA', version: 2 }));
  const b = bloques(h.hoja.grid);
  ok('3 se guarda en grupo nuevo "1201-AAAAA~1204"', b[1].grupo === '1201-AAAAA~1204', b);
  ok('4 con Versión 1 (no 2)', b[1].ver === 1, b);
  ok('5 la cotización del día anterior NO se toca (sigue vigente, versión 1)', b[0].grupo === '1201-AAAAA' && b[0].ver === 1 && b[0].vig === '', b);
  ok('6 la respuesta avisa reasignado y el grupo nuevo', r.status === 'ok' && r.reasignado === true && r.grupo === '1201-AAAAA~1204', r);
  ok('7 todos los renglones del bloque llevan el grupo nuevo', h.hoja.grid[2][19] === '1201-AAAAA~1204', h.hoja.grid[2][19]);
}
console.log('\n=== OD-3. Mismo día 2 con el grupo viejo: versiones del grupo nuevo, sin partirse ===');
{
  const h = libro(NUEVO, [['Fecha']]);
  enviar(h.ctx, cot({ ref: '1201-AAAAA', grupo: '1201-AAAAA', version: 1 }));
  enviar(h.ctx, cot({ ref: '1204-CCCCC', grupo: '1201-AAAAA', version: 2 }));
  enviar(h.ctx, cot({ ref: '1204-DDDDD', grupo: '1201-AAAAA', version: 3 }));
  enviar(h.ctx, cot({ ref: '1204-EEEEE', grupo: '1201-AAAAA', version: 4 }));
  const b = bloques(h.hoja.grid);
  ok('8 los tres guardados del día 4 caen en el mismo grupo nuevo', b[1].grupo === b[2].grupo && b[2].grupo === b[3].grupo && b[1].grupo === '1201-AAAAA~1204', b);
  ok('9 versiones 1, 2, 3 dentro del grupo nuevo (sin saltos)', b[1].ver === 1 && b[2].ver === 2 && b[3].ver === 3, b.map(x => x.ver));
  ok('10 solo la última del grupo nuevo queda vigente; la del día 1 sigue vigente', b[0].vig === '' && b[1].vig === 'No' && b[2].vig === 'No' && b[3].vig === '', b.map(x => x.vig));
}
console.log('\n=== OD-4. El bot lo hace bien (Ref nuevo como Grupo) → no se toca nada ===');
{
  const h = libro(NUEVO, [['Fecha']]);
  enviar(h.ctx, cot({ ref: '1201-AAAAA', grupo: '1201-AAAAA', version: 1 }));
  const r = enviar(h.ctx, cot({ ref: '1204-CCCCC', grupo: '1204-CCCCC', version: 1 }));
  const b = bloques(h.hoja.grid);
  ok('11 grupo propio, sin sufijo y sin campos extra', b[1].grupo === '1204-CCCCC' && JSON.stringify(r) === '{"status":"ok"}', [b, r]);
  ok('12 ninguna se marca "No"', b[0].vig === '' && b[1].vig === '', b);
}
console.log('\n=== OD-5. Casos raros: no cambia nada ===');
{
  const h = libro(NUEVO, [['Fecha']]);
  enviar(h.ctx, cot({ ref: '1204-AAAAA' }));
  ok('13 sin grupo ni versión: Grupo = Ref, Versión 1', h.hoja.grid[1][19] === '1204-AAAAA' && h.hoja.grid[1][20] === 1, h.hoja.grid[1].slice(18, 22));
  enviar(h.ctx, cot({ ref: '1204-BBBBB', grupo: 'LEGADO-1', version: 1 }));
  ok('14 Grupo viejo sin fecha en el formato (no MMDD-) no se toca', h.hoja.grid[2][19] === 'LEGADO-1', h.hoja.grid[2][19]);
  enviar(h.ctx, cot({ ref: 'XYZ', grupo: '1201-ZZZZZ', version: 2 }));
  ok('15 Ref sin fecha legible no se toca', h.hoja.grid[3][19] === '1201-ZZZZZ', h.hoja.grid[3][19]);
  const h2 = libro(NUEVO, [['Fecha']]);
  enviar(h2.ctx, cot({}));
  ok('16 sin Ref (página vieja): 18 columnas, sin cambios', h2.hoja.grid[1].length === 18, h2.hoja.grid[1].length);
}
console.log('\n=== OD-6. Mismo contenido repetido sigue dando "duplicado" ===');
{
  const h = libro(NUEVO, [['Fecha']]);
  enviar(h.ctx, cot({ ref: '1201-AAAAA', grupo: '1201-AAAAA', version: 1 }));
  const r = enviar(h.ctx, cot({ ref: '1201-AAAAA', grupo: '1201-AAAAA', version: 1 }));
  ok('17 responde duplicado y no escribe', r.duplicado === true && bloques(h.hoja.grid).length === 1, [r, bloques(h.hoja.grid).length]);
  enviar(h.ctx, cot({ ref: '1204-CCCCC', grupo: '1201-AAAAA', version: 2 }));
  const r2 = enviar(h.ctx, cot({ ref: '1204-CCCCC', grupo: '1201-AAAAA', version: 2 }));
  ok('18 también duplicado cuando fue reasignado a grupo nuevo (no se guarda dos veces)', r2.duplicado === true && bloques(h.hoja.grid).length === 2, [r2, bloques(h.hoja.grid).length]);
}
console.log('\n=== OD-7. Idempotencia del sufijo ===');
{
  const h = libro(NUEVO, [['Fecha']]);
  enviar(h.ctx, cot({ ref: '1201-AAAAA', grupo: '1201-AAAAA', version: 1 }));
  enviar(h.ctx, cot({ ref: '1204-CCCCC', grupo: '1201-AAAAA~1204', version: 2 }));
  enviar(h.ctx, cot({ ref: '1204-DDDDD', grupo: '1201-AAAAA', version: 2 }));
  const b = bloques(h.hoja.grid);
  ok('19 mandar el grupo ya con sufijo o sin él lleva al mismo grupo nuevo (sin "~1204~1204")', b[1].grupo === '1201-AAAAA~1204' && b[2].grupo === '1201-AAAAA~1204' && b[2].ver === 2, b);
  enviar(h.ctx, cot({ ref: '1205-EEEEE', grupo: '1201-AAAAA~1204', version: 3 }));
  ok('20 al día siguiente (5) el grupo con sufijo pasa a "1201-AAAAA~1205", versión 1', bloques(h.hoja.grid)[3].grupo === '1201-AAAAA~1205' && bloques(h.hoja.grid)[3].ver === 1, bloques(h.hoja.grid)[3]);
}
console.log('\n=== OD-8. Todo lo demás es idéntico al script anterior (solo cambian la regla de otro día y el folio de año nuevo) ===');
{
  const a = fs.readFileSync('./apps_script_17_oct_26_sin_asesor.js', 'utf8').split('\n'), n = fs.readFileSync(NUEVO, 'utf8').split('\n');
  const quitadas = a.filter(l => !n.includes(l));
  const permitidas = [/createTextOutput\(JSON\.stringify\(\{ status: 'ok' \}\)\)/, /var FOLIO_INICIO\s+= 20;/, /if \(anioGuard < anioActual\) ultimoNum = FOLIO_INICIO - 1;/];
  const raras = quitadas.filter(l => !permitidas.some(r => r.test(l)));
  ok('21 las únicas líneas del anterior que cambian son: respuesta de guardado y folio de año nuevo', raras.length === 0, raras);
}
console.log('\n' + (failed ? '❌' : '✅') + ' ' + passed + ' pasan, ' + failed + ' fallan');
process.exit(failed ? 1 : 0);
