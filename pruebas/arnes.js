// Arnés de pruebas en navegador para MantoApp (SPEC-073): sirve la app desde
// un origen falso, cambia Firebase por pruebas/firebase-falso.js, aplica
// database.rules.json con pruebas/simulador-reglas.js y responde por el worker.
//   NODE_PATH=$(npm root -g) node pruebas/sincronizacion.test.js
// Con HTML=<archivo> se prueba otra versión de index.html (por ejemplo la
// anterior, para comprobar que la prueba sí reproduce la falla).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..');
const ORIGEN = 'https://prueba.impredimex.local/Mantenimiento-Impredimex/';
const REGLAS = JSON.parse(fs.readFileSync(path.join(RAIZ, 'database.rules.json'), 'utf8'));
let XLSX_JS = null;
try{ XLSX_JS = fs.readFileSync(require.resolve('xlsx-js-style/dist/xlsx.bundle.js'), 'utf8'); }
catch(e){ try{ XLSX_JS = fs.readFileSync('/home/claude/herr/node_modules/xlsx-js-style/dist/xlsx.bundle.js', 'utf8'); }catch(_){} }

const colab = (nombre, rol, puesto) => ({nombreCompleto: nombre, estatus: 'ACTIVO', puesto: puesto || '', departamento: 'MANTENIMIENTO', apps: ['manto'], roles: {manto: rol}});
const PADRON = {
  '2058': colab('MORENO GARCIA VICTOR', 'admin', 'GERENTE DE OPERACIONES'),
  '3001': colab('TEJEDA CAMPOS EMMANUEL', 'supervisor', 'SUPERVISOR DE MANTENIMIENTO'),
  '3002': colab('RUIZ PEREZ JUAN', 'tecnico', 'TECNICO'),
  '3003': colab('LOPEZ DIAZ ANA', 'tecnico', 'TECNICO'),
  '4001': colab('SOLIS MARTA', 'solicitante', 'SUPERVISOR DE PRODUCCION')
};
const CLAVES = Object.fromEntries(Object.keys(PADRON).map(n => [n, 'clave' + n]));

async function abrir(navegador, nomina, op){
  op = op || {};
  const ctx = await navegador.newContext({viewport: op.viewport || {width: 1280, height: 900}, serviceWorkers: 'block',
    locale: 'es-MX', timezoneId: 'America/Mexico_City', acceptDownloads: true});
  const p = await ctx.newPage();
  p.errores = []; p.avisos = [];
  p.on('pageerror', e => p.errores.push(e.message));
  p.on('console', m => {
    if(m.type() === 'warning') p.avisos.push(m.text());
    if(m.type() === 'error' && !/permission_denied|PERMISSION_DENIED|Failed to load resource/.test(m.text())) p.errores.push(m.text());
  });
  p.reloj = {desf: op.fecha ? op.fecha - Date.now() : 0};
  p.worker = {caido: false, rrhh: [], credenciales: 0};
  const falso = fs.readFileSync(path.join(__dirname, 'simulador-reglas.js'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, 'firebase-falso.js'), 'utf8');
  await ctx.route('https://www.gstatic.com/**', r => r.fulfill({contentType: 'application/javascript',
    body: r.request().url().includes('firebase-app-compat') ? falso : ''}));
  await ctx.route('https://fonts.googleapis.com/**', r => r.fulfill({contentType: 'text/css', body: ''}));
  await ctx.route('https://fonts.gstatic.com/**', r => r.fulfill({status: 404, body: ''}));
  await ctx.route('https://cdn.onesignal.com/**', r => r.fulfill({contentType: 'application/javascript', body: ''}));
  await ctx.route('https://cdn.jsdelivr.net/**', r => XLSX_JS ? r.fulfill({contentType: 'application/javascript', body: XLSX_JS}) : r.abort());
  await ctx.route('https://mantoapp-push.victormorenogarcia05.workers.dev/**', async r => {
    if(r.request().method() === 'OPTIONS') return r.fulfill({status: 204});
    const u = new URL(r.request().url());
    const json = (st, b) => r.fulfill({status: st, contentType: 'application/json', body: JSON.stringify(b)});
    if(u.pathname.endsWith('/credencial')){
      if(p.worker.caido) return json(503, {error: 'caído'});
      const {idToken, app} = JSON.parse(r.request().postData() || '{}');
      const nom = String(idToken || '').replace('suite.', ''), f = PADRON[nom];
      if(!f || f.estatus !== 'ACTIVO') return json(403, {error: 'La cuenta está dada de baja'});
      if(!f.apps.includes(app)) return json(403, {error: 'Sin acceso a esta aplicación'});
      const claims = {app, nomina: nom, rol: f.roles.manto, emitida: Math.floor((Date.now() + p.reloj.desf) / 1000)};
      p.worker.credenciales++;
      return json(200, {token: 'x.' + Buffer.from(JSON.stringify({uid: 'n' + nom, claims})).toString('base64') + '.x', nomina: nom, rol: f.roles.manto});
    }
    if(u.pathname.endsWith('/rol-rrhh')){ p.worker.rrhh.push(JSON.parse(r.request().postData() || '{}')); return json(200, {ok: true}); }
    return json(200, {ok: true});
  });
  const html = op.html || process.env.HTML || path.join(RAIZ, 'index.html');
  await ctx.route(ORIGEN + '**', r => {
    const u = new URL(r.request().url()); let f = u.pathname.replace('/Mantenimiento-Impredimex/', '') || 'index.html';
    if(f === 'index.html') return r.fulfill({contentType: 'text/html', body: fs.readFileSync(html)});
    const ruta = path.join(RAIZ, f);
    if(!fs.existsSync(ruta)) return r.fulfill({status: 404, body: ''});
    const tipo = f.endsWith('.js') ? 'application/javascript' : f.endsWith('.json') ? 'application/json' : 'image/png';
    r.fulfill({contentType: tipo, body: fs.readFileSync(ruta)});
  });
  const datos = {padron: PADRON, claves: CLAVES, reglas: op.reglas || REGLAS, db: op.db || {}, demoras: op.demoras || {},
    mantoUsuario: op.mantoUsuario || null};
  // El aparato: sesión de la suite, y opcionalmente una sesión de la app y una
  // copia local vieja de la base (lo que deja una pestaña abierta días antes).
  await ctx.addInitScript(([d, nom, local]) => {
    window.__FALSO = d;
    if(!sessionStorage.getItem('falso:iniciado')){
      sessionStorage.setItem('falso:iniciado', '1');
      if(nom){ localStorage.setItem('falso:suite', nom); localStorage.setItem('impredimex:sesion', '1'); }
      if(local.mantoDB) localStorage.setItem('mantoDB', JSON.stringify(local.mantoDB));
      if(local.mantoSync) localStorage.setItem('mantoSync', JSON.stringify(local.mantoSync));
      if(local.sesion) sessionStorage.setItem('mantoSession', JSON.stringify(local.sesion));
    }
  }, [datos, nomina, {mantoDB: op.mantoDB || null, mantoSync: op.mantoSync || null, sesion: op.sesion || null}]);
  await ctx.addInitScript(desf => {
    const D = Date; window.__desf = desf;
    class F extends D { constructor(...a){ super(...(a.length ? a : [D.now() + window.__desf])); } static now(){ return D.now() + window.__desf; } }
    window.Date = F;
  }, p.reloj.desf);
  p.adelantar = async ms => { p.reloj.desf += ms; await p.evaluate(m => { window.__desf += m; }, ms); };
  await p.goto(ORIGEN + 'index.html');
  return p;
}
const espera = (p, ms) => p.waitForTimeout(ms);
const txt = (p, sel) => p.$eval(sel, e => e.textContent.trim()).catch(() => null);
const arbol = p => p.evaluate(() => window.__arbol());
const conexion = p => p.evaluate(() => { const e = document.getElementById('panel-conexion'); return e ? e.textContent : ''; });
const enLinea = (p, ms) => p.waitForFunction(() => typeof _todoRecibido === 'function' && _todoRecibido() && typeof currentUser !== 'undefined' && currentUser, null, {timeout: ms || 8000});
module.exports = { abrir, espera, txt, arbol, conexion, enLinea, chromium, PADRON, ORIGEN, REGLAS };
