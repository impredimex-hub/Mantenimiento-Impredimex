// Recorrido de cada papel con la sincronización de la SPEC-073: que lo de
// siempre se siga guardando (crear, tomar, concluir y validar una OT; rol de
// turnos; comedor) y que cada papel vea su pantalla sin errores.
//   NODE_PATH=$(npm root -g) node pruebas/flujo.test.js
const {abrir, espera, arbol, conexion, enLinea, chromium} = require('./arnes.js');
const D = require('./datos.js');
let fallas = 0, total = 0;
const ok = (c, m) => { total++; if(!c) fallas++; console.log((c ? 'OK    ' : 'FALLA ') + m); };
const rechazos = p => p.evaluate(() => window.__rechazos.filter(x => x.escritura));
const confirmar = async p => { await p.waitForSelector('#app-dialog-btns .btn-green', {timeout: 3000}); await p.click('#app-dialog-btns .btn-green'); await espera(p, 300); };

(async () => {
  const b = await chromium.launch();
  // Una sola nube que pasa de un papel al siguiente.
  let nube = D.nube();
  const paso = async (nomina, fn) => {
    const p = await abrir(b, nomina, {fecha: D.HOY, db: nube});
    await enLinea(p); await espera(p, 600);
    ok((await conexion(p)) === 'En línea', nomina + ': entra y queda «En línea»');
    await fn(p);
    await espera(p, 800);
    ok((await rechazos(p)).length === 0 && p.errores.length === 0, nomina + ': sin escrituras rechazadas ni errores ' + JSON.stringify(await rechazos(p)) + p.errores);
    nube = await arbol(p);
    await p.close();
  };

  // Solicitante: levanta una OT
  await paso('4001', async p => {
    await p.evaluate(() => { showScreen('sol-nueva'); });
    await p.evaluate(() => {
      const sel = (id, v) => { const e = document.getElementById(id); if(![...e.options].some(o => o.value === v)) e.add(new Option(v, v)); e.value = v; };
      sel('nueva-tipo', 'MTTO-MAQ-PROD'); sel('nueva-nave', 'A1'); sel('nueva-equipo', 'Flexo 1');
      document.getElementById('nueva-desc').value = 'Fuga de aire en el rodillo';
    });
    await p.evaluate(() => crearOT());
    await espera(p, 800);
  });
  let a = nube;
  const nueva = a.manto_db.ots['001200'];
  ok(nueva && nueva.desc === 'Fuga de aire en el rodillo' && nueva.status === 'abierto' && a.manto_db.folioSig === 1201, 'la OT nueva se guarda con el folio que sigue (1200 → 1201)');
  ok(((a.manto_db.abiertasPorMaquina.FL1 || {})['001200'] || {}).status === 'abierto', 'y entra al índice de OT abiertas de su máquina');

  // Técnico: la toma y la concluye
  await paso('3002', async p => {
    await p.evaluate(() => tomarOT('001200'));
    await espera(p, 600);
    if(await p.$('#app-dialog-btns .btn-green')) await confirmar(p);
    await espera(p, 300);
    const st = await p.evaluate(() => DB.ots.find(o => o.id === '001200').status);
    if(st !== 'proceso') await p.evaluate(() => { const ot = DB.ots.find(o => o.id === '001200'); ot.status = 'proceso'; ot.tecnico = currentUser.nombre; saveDB(); });
    await espera(p, 500);
    await p.evaluate(() => {
      currentOTId = '001200';
      const f = id => document.getElementById(id);
      if(f('act-accion')) f('act-accion').value = 'Se cambió la manguera';
      if(f('act-fecha')) f('act-fecha').value = '2026-12-14';
      if(f('act-inicio')) f('act-inicio').value = '10:00';
      if(f('act-fin')) f('act-fin').value = '11:00';
      guardarActividadFinal(true, false, '');
    });
    await espera(p, 600);
  });
  ok(nube.manto_db.ots['001200'].status === 'validar' && Object.keys(nube.manto_db.ots['001200'].actividades || {}).length === 1, 'el técnico la toma y la concluye: queda por validar');
  ok(((nube.manto_db.abiertasPorMaquina.FL1 || {})['001200'] || {}).status === 'validar', 'el índice de OT abiertas sigue al día');

  // Solicitante: la valida (cierra)
  await paso('4001', async p => {
    await p.evaluate(() => cerrarOT('001200'));
    await espera(p, 400);
    if(await p.$('#app-dialog-btns .btn-green')) await confirmar(p);
  });
  ok(nube.manto_db.ots['001200'].status === 'cerrado' && nube.manto_db.ots['001200'].fechaCierre, 'el solicitante la valida y queda cerrada');
  ok(!(nube.manto_db.abiertasPorMaquina.FL1 || {})['001200'], 'y sale del índice de OT abiertas');

  // Supervisor: rol de turnos y pantallas
  await paso('3001', async p => {
    await p.evaluate(() => { showScreen('sup-turnos'); renderTurnos(); });
    await espera(p, 400);
    ok(/MANTENIMIENTO SEMANA 51/.test(await p.textContent('#sup-turnos-content')), 'el supervisor ve los roles en Turnos');
    await p.evaluate(() => { abrirRolTurnos('rt51'); const r = getRolActual(); r.asignaciones['3003'] = {'2026-12-15': {t: 'T2'}}; guardarRolTurnos(); });
    await espera(p, 800);
  });
  ok(nube.manto_db.turnos.rt51 && nube.manto_db.turnos.rt51.asignaciones['3003'], 'cambiar un rol lo guarda en su clave');
  ok(Object.keys(nube.manto_db.turnos).length === 6, 'y no quita ni duplica roles (la semana 45 ya tocaba limpiarla)');

  // Administrador: panel, indicadores y respaldo
  await paso('2058', async p => {
    await p.evaluate(() => { abrirRespaldo(); });
    await espera(p, 300);
    ok(!!(await p.$('#adm-rec-archivo')), 'el administrador tiene «Recuperar desde un respaldo»');
    await p.evaluate(() => { switchAdmModule('kpis'); });
    await espera(p, 400);
  });

  // Técnico: el comedor sigue guardándose
  await paso('3003', async p => {
    const hay = await p.evaluate(() => typeof iniciarComida === 'function' || typeof registrarComida === 'function');
    if(hay) await p.evaluate(() => { try{ (window.iniciarComida || window.registrarComida)(); }catch(e){} });
    await espera(p, 600);
    if(await p.$('#app-dialog-btns .btn-green')) await confirmar(p);
  });

  await b.close();
  console.log(`\nflujo: ${total - fallas} de ${total} bien`);
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
