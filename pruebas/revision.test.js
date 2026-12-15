// La base rechaza lo escrito sobre una copia vieja (SPEC-075) y la app se
// actualiza sola (SPEC-076), en navegador, con la base simulada y las reglas reales.
//   NODE_PATH=$(npm root -g) node pruebas/revision.test.js
const {abrir, espera, arbol, conexion, enLinea, chromium} = require('./arnes.js');
const D = require('./datos.js');
let fallas = 0, total = 0;
const ok = (c, m) => { total++; if(!c) fallas++; console.log((c ? 'OK    ' : 'FALLA ') + m); };
const rechazosEsc = p => p.evaluate(() => window.__rechazos.filter(x => x.escritura));
const ot = (a, id) => ((a.manto_db || {}).ots || {})[id] || {};
const escribir = (p, ruta, v) => p.evaluate(([ruta, v]) => db.ref(ruta).set(v).then(() => 'ok', e => e.code), [ruta, v]);
const dialogo = p => p.evaluate(() => { const m = document.getElementById('modal-app-dialog'); return m && m.classList.contains('open') ? document.getElementById('app-dialog-msg').textContent : ''; });

(async () => {
  const b = await chromium.launch();

  // ── Reglas: revisión de cada registro y contador ──
  {
    const p = await abrir(b, '2058', {fecha: D.HOY, db: D.nube()});
    await enLinea(p); await espera(p, 400);
    const O = 'manto_db/ots/000700';
    const base = await p.evaluate(() => JSON.parse(JSON.stringify(DB.ots.find(o => o.id === '000700'))));
    ok(await escribir(p, O, Object.assign({}, base, {desc: 'sin revisión todavía'})) === 'ok', 'un registro sin revisión se guarda como siempre (versión anterior)');
    ok(await escribir(p, O, Object.assign({}, base, {desc: 'primera con revisión', rev: 'r1'})) === 'ok', 'el primer guardado nuevo le pone revisión');
    ok(await escribir(p, O, Object.assign({}, base, {desc: 'copia vieja sin revisión'})) === 'PERMISSION_DENIED', 'una copia sin revisión ya no la pisa');
    ok(await escribir(p, O, Object.assign({}, base, {desc: 'copia vieja', rev: 'r0'})) === 'PERMISSION_DENIED', 'una copia con otra revisión tampoco');
    ok(await escribir(p, O, Object.assign({}, base, {desc: 'versión anterior al día', rev: 'r1'})) === 'ok', 'la versión anterior con la copia al día sí guarda');
    ok(await escribir(p, O, Object.assign({}, base, {desc: 'nueva sobre r1', rev: 'r2', revBase: 'r1'})) === 'ok', 'la versión nueva guarda sobre la revisión que tenía');
    ok(await escribir(p, O, Object.assign({}, base, {desc: 'nueva sobre r1 otra vez', rev: 'r3', revBase: 'r1'})) === 'PERMISSION_DENIED', 'y no sobre una que ya cambió');
    ok(await escribir(p, O + '/espera/avisos/vence', '2026-12-14T10:00:00.000Z') === 'ok', 'el aviso de espera se sigue anotando');
    ok(await escribir(p, 'manto_db/ots/000289', Object.assign({}, D.ot('000289', 'cerrado'), {rev: 'x', revBase: null})) === 'ok', 'a una cerrada sin revisión se le puede poner, sin reabrirla');
    ok(await escribir(p, 'manto_db/ots/000289/status', 'espera') === 'PERMISSION_DENIED', 'y una cerrada sigue sin reabrirse');
    ok(await escribir(p, 'manto_db/folioSig', 1100) === 'PERMISSION_DENIED', 'el contador de folios no baja');
    ok(await escribir(p, 'manto_db/folioSig', 1200) === 'ok' && await escribir(p, 'manto_db/folioSig', 1201) === 'ok', 'se queda igual o sube');
    const rol = await p.evaluate(() => JSON.parse(JSON.stringify(DB.turnos.find(r => r.id === 'rt51'))));
    ok(await escribir(p, 'manto_db/turnos/rt51', Object.assign({}, rol, {rev: 'a'})) === 'ok'
      && await escribir(p, 'manto_db/turnos/rt51', Object.assign({}, rol, {nombre: 'vieja'})) === 'PERMISSION_DENIED', 'los roles de turno igual');
    ok(await escribir(p, 'manto_db/comidas/c1', {id: 'c1', rev: 'a'}) === 'ok' && await escribir(p, 'manto_db/comidas/c1', {id: 'c1', rev: 'b'}) === 'PERMISSION_DENIED', 'y el comedor');
    await p.close();
  }

  // ── La app pone la revisión y resuelve un choque ──
  {
    const p = await abrir(b, '3001', {fecha: D.HOY, db: D.nube()});
    await enLinea(p); await espera(p, 400);
    await p.evaluate(() => { DB.ots.find(o => o.id === '000700').desc = 'Cambio del supervisor'; saveDB(); });
    await espera(p, 700);
    let a = await arbol(p);
    const r1 = ot(a, '000700').rev;
    ok(r1 && ot(a, '000700').desc === 'Cambio del supervisor' && !ot(a, '000700').revBase, 'al guardar, la OT toma su primera revisión');
    ok(await p.evaluate(r => DB.ots.find(o => o.id === '000700').rev === r, r1), 'y el aparato se queda con ella');
    await p.evaluate(() => { DB.ots.find(o => o.id === '000700').prioridad = 'Alta'; saveDB(); });
    await espera(p, 700);
    a = await arbol(p);
    ok(ot(a, '000700').prioridad === 'Alta' && ot(a, '000700').revBase === r1 && ot(a, '000700').rev !== r1, 'el siguiente guardado va sobre la revisión que tenía');
    // Otro aparato guarda la misma OT y, en el mismo instante, éste guarda su copia.
    await p.evaluate(() => {
      const nube = JSON.parse(JSON.stringify(window.__arbol().manto_db.ots['000700']));
      window.__escribirComoNube('manto_db/ots/000700', Object.assign(nube, {desc: 'Lo del técnico', revBase: nube.rev, rev: 'otro-aparato'}));
      DB.ots.find(o => o.id === '000700').desc = 'Lo del supervisor';
      DB.ots.find(o => o.id === '000900').prioridad = 'Urgente';
      flushDB();
    });
    await espera(p, 900);
    a = await arbol(p);
    ok(ot(a, '000700').desc === 'Lo del técnico' && ot(a, '000700').rev === 'otro-aparato', 'el guardado sobre la copia vieja se rechaza: no pisa lo del otro');
    ok(ot(a, '000900').prioridad === 'Urgente', 'lo demás del mismo guardado sí entra');
    ok(await p.evaluate(() => DB.ots.find(o => o.id === '000700').desc === 'Lo del técnico'), 'el aparato ya muestra la versión de la nube');
    const msg = await dialogo(p);
    ok(/No se guardó tu cambio en la OT #000700/.test(msg) && /alguien más/.test(msg), 'y avisa qué no se guardó: ' + msg);
    ok(p.errores.length === 0, 'sin errores ' + p.errores);
    await p.close();
  }

  // ── Se actualiza sola ──
  {
    const p = await abrir(b, '3002', {fecha: D.HOY, db: D.nube()});
    await enLinea(p); await espera(p, 600);
    ok(!(await p.isVisible('#aviso-version')), 'con la misma versión no hay aviso');
    await p.context().route('**/version.json*', r => r.fulfill({contentType: 'application/json', body: '{"version":"9.9.9"}'}));
    await p.evaluate(() => { window.__recargas = 0; window._recargarApp = () => { window.__recargas++; }; return revisarVersion(); });
    await espera(p, 200);
    ok(await p.isVisible('#aviso-version'), 'con una versión publicada distinta aparece «Hay una versión nueva»');
    await p.focus('input, textarea').catch(() => {});
    const conCursor = await p.evaluate(() => { const i = document.createElement('input'); document.body.appendChild(i); i.focus(); const r = actualizarApp(false); i.remove(); return r; });
    ok(conCursor === false, 'no se recarga mientras alguien escribe');
    await p.evaluate(() => { _fbConnected = false; DB.ots.find(o => o.id === '000700').desc = 'sin subir'; _guardarLocal(); });
    ok(await p.evaluate(() => actualizarApp(false)) === false, 'ni con algo pendiente de subir');
    await p.evaluate(() => actualizarApp(true)); await espera(p, 200);
    ok(/todavía no llegan a la nube/.test(await dialogo(p)) && await p.evaluate(() => window.__recargas) === 0, '«Actualizar» explica por qué espera');
    await p.click('#app-dialog-btns .btn-green').catch(() => {});
    await p.evaluate(() => { _fbConnected = true; saveDB(); }); await espera(p, 700);
    await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
    await espera(p, 200);
    ok(await p.evaluate(() => window.__recargas) === 1, 'con todo arriba, al volver a la app se recarga');
    ok(await p.evaluate(() => actualizarApp(false)) === false, 'si sigue la versión anterior, no se recarga en ciclo');
    ok(await p.evaluate(() => actualizarApp(true)) === true, 'tocando «Actualizar» sí');
    await p.evaluate(() => { localStorage.removeItem('mantoRecarga'); _ultimaActividad = Date.now() - 4 * 60000; });
    ok(await p.evaluate(() => actualizarApp(false)) === true, 'y sola tras 3 minutos sin que nadie la toque');
    ok(p.errores.length === 0, 'sin errores ' + p.errores);
    await p.close();
  }

  await b.close();
  console.log(`\nrevisión: ${total - fallas} de ${total} bien`);
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
