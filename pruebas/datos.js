// Datos de prueba: la base de la nube el lunes 14 de diciembre de 2026 y la
// copia vieja que guardaba un aparato desde el 1 de diciembre (SPEC-073).
const H = (d, h, mes) => new Date(2026, mes == null ? 11 : mes, d, h == null ? 9 : h).toISOString();
const HOY = new Date(2026, 11, 14, 16, 0).getTime();          // lunes 14 dic 2026, 16:00
const seg = t => Math.floor(t / 1000);

function ot(id, status, x){
  return Object.assign({id, folio: '#' + id, tipo: 'MTTO-MAQ-PROD', equipo: 'Flexo 1', desc: 'Falla en ' + id, status,
    prioridad: 'Normal', fechaAlta: H(1, 8), nomina: '4001', solicitante: 'SOLIS MARTA', origen: 'SOLICITUD'}, x || {});
}
const com = (autor, fecha, texto) => ({autor, fecha, texto});

// Roles de turno de lunes a domingo
function rol(sem, ini, x){
  return Object.assign({id: 'rt' + sem, nombre: 'MANTENIMIENTO SEMANA ' + sem, periodo: 'semanal', fechaInicio: ini,
    asignaciones: {'3002': {[ini]: {t: 'T1'}}}, creadoPor: 'Tejeda Campos Emmanuel', creadoPorNomina: '3001',
    fechaCreacion: H(1, 10), fechaMod: H(1, 10), rrhh: {version: H(1, 10), en: H(1, 10)}}, x || {});
}
const R45 = rol(45, '2026-11-02'), R46 = rol(46, '2026-11-09'), R47 = rol(47, '2026-11-16'), R48 = rol(48, '2026-11-23'),
      R49 = rol(49, '2026-11-30'), R50 = rol(50, '2026-12-07', {fechaMod: H(5, 10), rrhh: {version: H(5, 10), en: H(5, 10)}}),
      R51 = rol(51, '2026-12-14', {fechaMod: H(12, 10), rrhh: {version: H(12, 10), en: H(12, 10)}});

const MAQ = [{id: 'm1', nombre: 'Flexo 1', clave: 'FL1', familia: 'Flexografía', descripcion: 'Flexo 1', usos: {cincoS: false, proceso: true}, nave: 'A1'}];
const CATALOGOS = {tiposServicio: [{id: 'ts1', nombre: 'Mecánico'}], naves: [{id: 'n1', nombre: 'A1'}], maquinas: MAQ,
  operativo: {'3002': {turno: 'T1', tipos: ['MTTO-MAQ-PROD']}}};

// ── La nube, bien ──
function nube(extra){
  const ots = {
    '000289': ot('000289', 'cerrado', {fechaCierre: H(7, 15), comentarios: [com('Ruiz Perez Juan', H(5, 10), 'Se cambió rodamiento'), com('Solis Marta', H(7, 15), 'Validada')],
      actividades: [{fecha: H(6, 11), texto: 'Cambio de rodamiento', tecnico: 'Ruiz Perez Juan'}]}),
    '000593': ot('000593', 'cerrado', {fechaCierre: H(10, 12), comentarios: [com('Ruiz Perez Juan', H(9, 10), 'Listo')]}),
    '001127': ot('001127', 'cerrado', {fechaCierre: H(2, 18), comentarios: [com('Ruiz Perez Juan', H(2, 10), 'Listo')]}),
    '000524': ot('000524', 'cerrado', {fechaCierre: H(4, 12), comentarios: [com('Ruiz Perez Juan', H(4, 10), 'Listo')]}),
    '000700': ot('000700', 'proceso', {comentarios: [com('Lopez Diaz Ana', H(13, 9), 'Sigue la revisión')]}),
    '000900': ot('000900', 'abierto', {fechaAlta: H(12, 8)})
  };
  const db = {manto_db: Object.assign({}, CATALOGOS, {ots, folioSig: 1200,
    turnos: [R45, R46, R47, R48, R49, R50, R51],              // así está hoy: una lista (claves 0, 1, 2…)
    abiertasPorMaquina: {FL1: {'000700': {folio: '#000700', desc: 'Falla en 000700', status: 'proceso', prioridad: 'Normal', fechaAlta: H(1, 8), origen: 'SOLICITUD'},
                               '000900': {folio: '#000900', desc: 'Falla en 000900', status: 'abierto', prioridad: 'Normal', fechaAlta: H(12, 8), origen: 'SOLICITUD'}}}})};
  if(extra) extra(db);
  return JSON.parse(JSON.stringify(db));
}

// ── La copia vieja del aparato (1 de diciembre) ──
function copiaVieja(){
  const espera = (motivo) => ({motivo, inicio: H(30, 9, 10)});   // sin fecha estimada
  const ots = [
    ot('000289', 'espera', {espera: espera('Refacción'), comentarios: [com('Ruiz Perez Juan', H(30, 10, 10), 'Falta refacción')]}),
    ot('000593', 'espera', {espera: espera('Refacción')}),
    ot('001127', 'espera', {espera: espera('Proveedor')}),
    // En espera por fin de semana: el lunes la app la reactiva sola (SPEC-035)
    ot('000524', 'espera', {espera: {tipo: 'finSemana', motivo: 'Fin de semana', hastaLunes: H(30, 6, 10)}}),
    ot('000700', 'abierto'),
    ot('000650', 'cerrado', {fechaCierre: H(28, 9, 10)})      // ya archivada en la nube
  ];
  return Object.assign({}, JSON.parse(JSON.stringify(CATALOGOS)), {ots, comidas: [], notifs: [], folioSig: 1100,
    turnos: [R45, R46, R47, R48, R49], personal: [], zonas: [], infraestructura: [], preventivos: []});
}
const SESION_ADMIN = {nomina: '2058', nombre: 'Moreno Garcia Victor', puesto: 'GERENTE DE OPERACIONES', depto: 'MANTENIMIENTO', role: 'admin', turno: ''};
const SESION_SUP = {nomina: '3001', nombre: 'Tejeda Campos Emmanuel', puesto: 'SUPERVISOR', depto: 'MANTENIMIENTO', role: 'supervisor', turno: ''};
// La credencial que quedó en el aparato: del 1 de diciembre, ya no abre la base.
const credVieja = (nom, rol) => ({uid: 'n' + nom, claims: {app: 'manto', nomina: nom, rol, emitida: seg(new Date(2026, 11, 1, 9).getTime())}});

module.exports = {H, HOY, nube, copiaVieja, SESION_ADMIN, SESION_SUP, credVieja, R45, R46, R49, R50, R51, ot, com};
