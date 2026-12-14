// Nunca subir a la nube datos viejos (SPEC-073) y recuperar desde un respaldo
// (SPEC-074), en navegador, con la base simulada y las reglas reales.
//   NODE_PATH=$(npm root -g) node pruebas/sincronizacion.test.js
// Con ANTERIOR=<index.html de la 2.20.1> y REGLAS_ANTERIORES=<sus reglas>
// también comprueba que la prueba reproduce la falla del 14 de diciembre en
// esa versión, y que las reglas nuevas la frenan aunque la app sea la vieja.
const fs = require('fs'), os = require('os'), path = require('path');
const {abrir, espera, arbol, conexion, enLinea, chromium, REGLAS} = require('./arnes.js');
const D = require('./datos.js');
let fallas = 0, total = 0;
const ok = (c, m) => { total++; if(!c) fallas++; console.log((c ? 'OK    ' : 'FALLA ') + m); };
const ot = (a, id) => ((a.manto_db || {}).ots || {})[id] || {};
const n = v => v ? Object.keys(v).length : 0;
const turnosDe = a => Object.values((a.manto_db || {}).turnos || {}).map(r => r.id).sort();
const rechazos = p => p.evaluate(() => window.__rechazos);
const escrituras = p => p.evaluate(() => window.__escrituras.flat());
const confirmar = async p => { await p.waitForSelector('#app-dialog-btns .btn-green', {timeout: 3000}); await p.click('#app-dialog-btns .btn-green'); await espera(p, 300); };
const abrirTurnos = p => p.evaluate(() => { if(currentUser.role === 'admin') switchAdmModule('supervisor'); showScreen('sup-turnos'); renderTurnos(); });
const DIA = 86400000;

// Un aparato con la app abierta desde el 1 de diciembre: copia vieja, sesión
// restaurada y una credencial que ya no abre la base. Abre Turnos.
async function incidente(b, op){
  const p = await abrir(b, '2058', Object.assign({fecha: D.HOY, db: D.nube(), mantoDB: D.copiaVieja(), sesion: D.SESION_ADMIN,
    mantoUsuario: D.credVieja('2058', 'admin')}, op || {}));
  await espera(p, 2500);
  await abrirTurnos(p);
  await espera(p, 1500);
  return p;
}

(async () => {
  const b = await chromium.launch();

  // ── La versión anterior: la prueba reproduce la falla ──
  if(process.env.ANTERIOR){
    const reglasViejas = JSON.parse(fs.readFileSync(process.env.REGLAS_ANTERIORES, 'utf8'));
    let p = await incidente(b, {html: process.env.ANTERIOR, reglas: reglasViejas});
    let a = await arbol(p);
    ok(ot(a, '000289').status === 'espera' && ot(a, '000593').status === 'espera' && ot(a, '001127').status === 'espera'
      && ot(a, '000524').status === 'proceso', 'v2.20.1: las OT cerradas regresan a espera o en proceso, como el 14 de diciembre');
    ok(!turnosDe(a).includes('rt50') && !turnosDe(a).includes('rt51') && turnosDe(a).includes('rt46'), 'v2.20.1: desaparecen los roles de las semanas 50 y 51: ' + turnosDe(a));
    ok(a.manto_db.folioSig === 1100 && ot(a, '000650').id, 'v2.20.1: además baja el contador de folios y regresa una OT archivada');
    await p.close();
    p = await incidente(b, {html: process.env.ANTERIOR});
    a = await arbol(p);
    ok(ot(a, '000289').status === 'cerrado' && turnosDe(a).includes('rt51') && (await rechazos(p)).length > 0,
      'v2.20.1 con las reglas nuevas: la base rechaza lo viejo y no se pierde nada');
    await p.close();
  }

  // ── El mismo aparato con la versión nueva ──
  {
    const p = await incidente(b);
    const a = await arbol(p);
    ok(['000289', '000593', '001127', '000524'].every(id => ot(a, id).status === 'cerrado'), 'las OT cerradas siguen cerradas en la nube');
    ok(n(ot(a, '000289').comentarios) === 2 && ot(a, '000289').fechaCierre, 'y conservan su cierre y su bitácora');
    ok(JSON.stringify(turnosDe(a)) === JSON.stringify(['rt46', 'rt47', 'rt48', 'rt49', 'rt50', 'rt51']), 'los roles 50 y 51 siguen; la limpieza solo quitó la semana 45: ' + turnosDe(a));
    ok(!(await escrituras(p)).some(r => /manto_db\/turnos$/.test(r)), 'la lista de roles nunca se escribió completa');
    ok(a.manto_db.folioSig === 1200, 'el contador de folios no baja');
    ok(await p.evaluate(() => DB.ots.find(o => o.id === '000289').status === 'cerrado'), 'el aparato ya muestra la versión de la nube');
    ok(!ot(a, '000650').id && !(await p.evaluate(() => DB.ots.some(o => o.id === '000650'))), 'la OT que solo tenía la copia vieja no se vuelve a subir');
    ok(!(await p.evaluate(() => window.__lecturas.some(l => l.cortada))), 'no levantó escuchas con la credencial vieja: primero la renovó');
    ok(p.worker.credenciales >= 1 && (await conexion(p)) === 'En línea', 'renovó la credencial y quedó «En línea»');
    ok(!(await rechazos(p)).some(x => x.escritura) && p.errores.length === 0, 'ninguna escritura rechazada, sin errores ' + p.errores);
    await p.close();
  }

  // ── Credencial vencida con la app abierta: se reconecta, no se congela ──
  {
    const p = await abrir(b, '2058', {fecha: D.HOY, db: D.nube()});
    await enLinea(p);
    const antes = p.worker.credenciales;
    await p.adelantar(8 * DIA);                         // pasan 8 días sin renovar
    await p.evaluate(() => window.__reevaluar());        // la base revisa la credencial
    await p.waitForFunction(() => window.__lecturas.some(l => l.cortada), null, {timeout: 3000});
    await enLinea(p, 8000); await espera(p, 300);
    ok(p.worker.credenciales > antes && (await conexion(p)) === 'En línea', 'al cortarse la escucha, renueva la credencial y vuelve a escuchar');
    await p.evaluate(() => window.__escribirComoNube('manto_db/ots/000700/status', 'validar'));
    await espera(p, 400);
    ok(await p.evaluate(() => DB.ots.find(o => o.id === '000700').status === 'validar'), 'y recibe lo que cambia otro aparato: no se quedó congelado');
    // (una lectura de `respaldos/` puede caer en el instante en que la credencial venció: solo es el aviso del respaldo)
    ok(!(await rechazos(p)).some(x => x.escritura) && p.errores.length === 0, 'ninguna escritura rechazada, sin errores ' + p.errores);
    await p.close();
  }

  // ── Si no puede renovar, deja de escribir y lo reintenta ──
  {
    const p = await abrir(b, '2058', {fecha: D.HOY, db: D.nube()});
    await enLinea(p);
    p.worker.caido = true;
    await p.adelantar(8 * DIA);
    await p.evaluate(() => window.__reevaluar());
    await espera(p, 600);
    const n = (await escrituras(p)).length;
    await p.evaluate(() => { DB.ots.find(o => o.id === '000700').desc = 'cambio mientras no hay escucha'; saveDB(); });
    await espera(p, 600);
    ok((await escrituras(p)).length === n, 'sin escuchas no sube nada');
    ok(/Reconectando|Cargando/.test(await conexion(p)), 'y no dice «En línea»: ' + await conexion(p));
    p.worker.caido = false;
    await enLinea(p, 12000); await espera(p, 400);
    ok((await conexion(p)) === 'En línea' && (await arbol(p)).manto_db.ots['000700'].desc === 'Falla en 000700',
      'al volver el servicio se reconecta; lo cambiado sin escucha no pisó la nube');
    await p.close();
  }

  // ── Nada sube antes de recibir la nube ──
  {
    const vista = ['ots/000289', 'ots/000593', 'ots/001127', 'ots/000524', 'ots/000700', 'ots/000650'];
    const local = D.copiaVieja();
    local.ots.push(D.ot('000999', 'abierto', {fechaAlta: D.H(14, 15), desc: 'Creada aquí sin red'}));
    const p = await abrir(b, '2058', {fecha: D.HOY, db: D.nube(), mantoDB: local, mantoSync: vista, sesion: D.SESION_ADMIN,
      demoras: {'manto_db/ots': 2500}});
    await p.waitForFunction(() => typeof _recibido !== 'undefined' && _recibido.maquinas && !_recibido.ots, null, {timeout: 4000});
    const estado = await conexion(p);
    await p.evaluate(() => { revisarFinDeSemana(); saveDB(); });
    await espera(p, 500);
    ok(!(await escrituras(p)).some(r => r.startsWith('manto_db/ots/')), 'antes de recibir las OT, ni un guardado las sube');
    ok(estado === 'Cargando…', 'y el punto dice «Cargando…»: ' + estado);
    await enLinea(p, 6000); await espera(p, 800);
    const a = await arbol(p);
    ok(['000289', '000524'].every(id => ot(a, id).status === 'cerrado'), 'al recibir, la reactivación del lunes no reabre las cerradas');
    ok(!ot(a, '000650').id, 'la OT archivada (vista antes en la nube) no regresa');
    ok(ot(a, '000999').desc === 'Creada aquí sin red', 'la OT creada en el aparato sin red sí sube');
    ok((await rechazos(p)).length === 0 && p.errores.length === 0, 'sin rechazos ni errores ' + p.errores);
    await p.close();
  }

  // ── Roles de turno, uno por uno ──
  {
    const p = await abrir(b, '3001', {fecha: D.HOY, db: D.nube()});
    await enLinea(p); await espera(p, 500);
    let a = await arbol(p);
    ok(Object.keys(a.manto_db.turnos).every(k => /^rt/.test(k)), 'el supervisor migra la lista a un rol por clave');
    await p.evaluate(() => { window.__escrituras.length = 0; nuevoRolTurnos(); getRolActual().nombre = 'MANTENIMIENTO SEMANA 52'; getRolActual().fechaInicio = '2026-12-21'; guardarRolTurnos(); });
    await espera(p, 800);
    const id = await p.evaluate(() => DB.turnos.find(r => r.nombre === 'MANTENIMIENTO SEMANA 52').id);
    const esc = (await escrituras(p)).filter(r => r.startsWith('manto_db/turnos') && r !== 'manto_db/turnos/rt45');   // rt45: la limpieza de 30 días
    ok(esc.length >= 1 && esc.every(r => r === 'manto_db/turnos/' + id), 'guardar un rol escribe solo ese rol: ' + esc);
    ok(p.worker.rrhh.some(x => x.accion === 'guardar' && x.rol.id === id), 'y se manda a RRHH');
    await p.evaluate(() => { window.__escrituras.length = 0; DB.turnos = DB.turnos.filter(r => r.id !== 'rt47'); saveDB(); });
    await espera(p, 600);
    a = await arbol(p);
    ok(JSON.stringify(await escrituras(p)) === JSON.stringify(['manto_db/turnos/rt47']) && turnosDe(a).includes('rt51'), 'borrar un rol borra solo ese');
    const r1 = await p.evaluate(() => db.ref('manto_db/turnos').set([{id: 'x', nombre: 'lista'}]).then(() => 'ok', e => e.code));
    ok(r1 === 'PERMISSION_DENIED', 'la base ya no deja escribir la lista completa');
    await p.close();
    const t = await abrir(b, '3002', {fecha: D.HOY, db: D.nube()});
    await enLinea(t); await espera(t, 500);
    ok(Object.keys((await arbol(t)).manto_db.turnos).every(k => /^\d+$/.test(k)) && !(await escrituras(t)).some(r => r.startsWith('manto_db/turnos')),
      'un técnico no migra ni escribe roles');
    ok(await t.evaluate(() => DB.turnos.length === 7), 'pero los lee igual');
    await t.close();
  }

  // ── Reglas: una OT cerrada se queda cerrada ──
  {
    const p = await abrir(b, '2058', {fecha: D.HOY, db: D.nube()});
    await enLinea(p);
    const r = (ruta, v) => p.evaluate(([ruta, v]) => db.ref(ruta).set(v).then(() => 'ok', e => e.code), [ruta, v]);
    ok(await r('manto_db/ots/000289/status', 'espera') === 'PERMISSION_DENIED', 'ni el administrador reabre una OT cerrada');
    ok(await r('manto_db/ots/000289', D.copiaVieja().ots[0]) === 'PERMISSION_DENIED', 'ni pisándola con una copia vieja');
    ok(await r('manto_db/ots/000289/espera/avisos/vence', '2026-12-14T10:00:00.000Z') === 'ok', 'el aviso de espera sí se anota');
    ok(await r('manto_db/ots/001127', null) === 'ok', 'y se puede borrar o archivar');
    ok(await r('manto_db/ots/000700/status', 'validar') === 'ok', 'las abiertas cambian como siempre');
    await p.close();
  }

  // ── Recuperar desde un respaldo (SPEC-074) ──
  {
    // La nube como quedó después de la falla.
    const dañada = D.nube(db => {
      const o = db.manto_db.ots, v = D.copiaVieja();
      o['000289'] = v.ots[0]; o['000593'] = v.ots[1];
      o['000524'] = Object.assign({}, v.ots[3], {status: 'proceso', comentarios: [D.com('Sistema', D.H(14, 8), 'La OT se reanuda automáticamente tras el fin de semana.')]});
      o['000700'].comentarios.push(D.com('Lopez Diaz Ana', D.H(14, 12), 'Avance de hoy'));
      db.manto_db.turnos = [D.R45, D.R46, D.R49];
      db.manto_db.abiertasPorMaquina.FL1['000289'] = {folio: '#000289', desc: 'x', status: 'espera', prioridad: 'Normal', fechaAlta: D.H(1, 8), origen: 'SOLICITUD'};
    });
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'resp-'));
    const archivo = path.join(dir, 'Respaldo_Mantenimiento_2026-12-14_0200.json');
    fs.writeFileSync(archivo, JSON.stringify(D.nube()));
    const malo = path.join(dir, 'otra-cosa.json'); fs.writeFileSync(malo, JSON.stringify({hola: 1}));
    const p = await abrir(b, '2058', {fecha: D.HOY, db: dañada});
    await enLinea(p); await espera(p, 400);
    await p.evaluate(() => abrirRespaldo()); await espera(p, 200);
    await p.setInputFiles('#adm-rec-archivo', malo); await espera(p, 300);
    ok(/no parece un respaldo/.test(await p.textContent('#adm-rec-res')), 'un archivo que no es respaldo se rechaza sin tocar nada');
    const antesDeComparar = (await escrituras(p)).length;
    await p.setInputFiles('#adm-rec-archivo', archivo); await espera(p, 400);
    const lista = await p.$$eval('#adm-rec-res input[data-rec-ot]', x => x.map(i => i.getAttribute('data-rec-ot')).sort());
    ok(JSON.stringify(lista) === JSON.stringify(['000289', '000524', '000593']), 'propone las OT que quedaron más viejas que el respaldo: ' + lista);
    ok(!lista.includes('000700'), 'no la que tiene movimientos más nuevos');
    const roles = await p.$$eval('#adm-rec-res input[data-rec-rol]', x => x.map(i => i.getAttribute('data-rec-rol')).sort());
    ok(JSON.stringify(roles) === JSON.stringify(['rt47', 'rt48', 'rt50', 'rt51']), 'y los roles que faltan, sin los que ya tocaba limpiar: ' + roles);
    ok(/En espera → en el respaldo: Cerrada/.test(await p.textContent('#adm-rec-res')), 'dice el estatus de ahora y el del respaldo');
    ok((await escrituras(p)).length === antesDeComparar, 'comparar no escribe nada');
    await p.uncheck('#adm-rec-res input[data-rec-ot="000593"]');
    await p.click('#adm-rec-ok'); await confirmar(p); await espera(p, 800);
    const a = await arbol(p);
    ok(ot(a, '000289').status === 'cerrado' && n(ot(a, '000289').comentarios) === 2 && ot(a, '000524').status === 'cerrado', 'las marcadas regresan cerradas, con su bitácora');
    ok(ot(a, '000593').status === 'espera', 'la desmarcada no se toca');
    ok(n(ot(a, '000700').comentarios) === 2, 'la que tenía movimientos nuevos se queda como estaba');
    ok(['rt50', 'rt51', 'rt47', 'rt48'].every(r => turnosDe(a).includes(r)), 'los roles regresan: ' + turnosDe(a));
    ok(!(a.manto_db.abiertasPorMaquina.FL1 || {})['000289'], 'y el índice de OT abiertas se pone al día');
    ok(/Se restauraron 2 órdenes y 4 roles/.test(await p.textContent('#adm-rec-res')), 'avisa lo que restauró: ' + await p.textContent('#adm-rec-res'));
    await p.setInputFiles('#adm-rec-archivo', archivo); await espera(p, 400);
    const otraVez = await p.$$eval('#adm-rec-res input[data-rec-ot]', x => x.map(i => i.getAttribute('data-rec-ot')));
    ok(JSON.stringify(otraVez) === '["000593"]', 'al compararlo otra vez solo queda la que se desmarcó');
    ok((await rechazos(p)).length === 0 && p.errores.length === 0, 'sin rechazos ni errores ' + p.errores);
    await p.close();
  }

  await b.close();
  console.log(`\nsincronización: ${total - fallas} de ${total} bien`);
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
