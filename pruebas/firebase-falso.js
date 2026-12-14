/* Firebase de mentira para las pruebas de MantoApp en navegador (SPEC-073).
   Reemplaza los scripts de gstatic con lo que usa la app:
     · app por omisión (impredimex-mantoapp): Auth con signInWithCustomToken y
       una Realtime Database en memoria que aplica database.rules.json, con
       escuchas value / child_added / child_changed / child_removed, avisos de
       corte, once, update, set, transaction y .info/connected.
     · app «suite»: Auth con correo y clave, y Firestore para leer
       colaboradores (por documento o con where array-contains).
   Lo que imita del SDK real y que importa aquí:
     · onAuthStateChanged solo avisa cuando cambia la persona (uid), no al
       renovar la credencial de la misma.
     · Una escucha que pierde el permiso se cancela: llama a su aviso de corte
       y no vuelve a recibir nada.
     · Los child_added de la carga inicial llegan antes que el `value` de la
       misma ruta.
   Los datos llegan en window.__FALSO = {padron, claves, db, reglas,
   mantoUsuario, demoras, conectado}. */
(function(){
  const F = window.__FALSO || {};
  const U = SimuladorReglas.utiles;
  const ahora = () => Date.now();          // la prueba ya movió el reloj de la página
  window.__escrituras = [];
  window.__rechazos = [];
  window.__lecturas = [];

  function aArreglos(v){
    if(v == null || typeof v !== 'object') return v;
    const ks = Object.keys(v);
    const o = {}; ks.forEach(k => o[k] = aArreglos(v[k]));
    if(ks.length && ks.every(k => /^\d+$/.test(k))){
      const max = Math.max(...ks.map(Number));
      if(max < ks.length * 2){ const a = []; ks.forEach(k => a[+k] = o[k]); return a; }
    }
    return o;
  }
  class Snapshot {
    constructor(key, v){ this.key = key; this._v = v == null ? null : v; }
    val(){ return this._v == null ? null : aArreglos(JSON.parse(JSON.stringify(this._v))); }
    exists(){ return this._v != null; }
    child(p){ return new Snapshot(U.partes(p).slice(-1)[0], U.obtener(this._v, U.partes(p))); }
    forEach(cb){ if(this._v && typeof this._v === 'object') for(const k of Object.keys(this._v).sort()){ if(cb(new Snapshot(k, this._v[k])) === true) return true; } return false; }
    numChildren(){ return this._v && typeof this._v === 'object' ? Object.keys(this._v).length : 0; }
  }

  // ── Base ──
  const base = {arbol: U.limpiar(F.db || {}) || {}, sim: new SimuladorReglas(F.reglas || {rules: {}}), conectado: F.conectado !== false};
  window.__arbol = () => base.arbol;
  const demoraDe = ruta => { const d = F.demoras || {}; return d[ruta] != null ? d[ruta] : (d['*'] != null ? d['*'] : 5); };
  let auth = null;   // se llena abajo
  const credencial = () => { const u = auth.currentUser; return u ? {uid: u.uid, token: u._claims || {}, provider: 'custom'} : null; };
  const puedeLeer = ruta => base.sim.puedeLeer(base.arbol, ruta, credencial(), ahora());
  const deny = ruta => { const e = new Error('permission_denied at /' + ruta + ': Client doesn\'t have permission to access the desired data.'); e.code = 'PERMISSION_DENIED'; return e; };

  const escuchas = [];   // {ruta, tipo, cb, corte, listo, ultimo}
  function hijos(v){ return v && typeof v === 'object' ? v : {}; }
  function despachar(e){
    if(e.ruta === '.info/connected'){
      if(e.ultimo !== base.conectado){ e.ultimo = base.conectado; e.cb(new Snapshot('connected', base.conectado)); }
      return;
    }
    if(!puedeLeer(e.ruta)){ cancelar(e, deny(e.ruta)); return; }
    const v = U.obtener(base.arbol, U.partes(e.ruta)), clave = U.partes(e.ruta).slice(-1)[0] || null;
    if(e.tipo === 'value'){
      const j = JSON.stringify(v ?? null);
      if(j === e.ultimo) return; e.ultimo = j;
      e.cb(new Snapshot(clave, v));
      if(e.unaVez) quitar(e);
      return;
    }
    const antes = e.ultimo || {}, ahoraH = {};
    Object.keys(hijos(v)).forEach(k => { ahoraH[k] = JSON.stringify(v[k]); });
    if(e.tipo === 'child_added') Object.keys(ahoraH).sort().forEach(k => { if(!(k in antes)) e.cb(new Snapshot(k, v[k])); });
    if(e.tipo === 'child_changed') Object.keys(ahoraH).sort().forEach(k => { if(k in antes && antes[k] !== ahoraH[k]) e.cb(new Snapshot(k, v[k])); });
    if(e.tipo === 'child_removed') Object.keys(antes).sort().forEach(k => { if(!(k in ahoraH)) e.cb(new Snapshot(k, JSON.parse(antes[k]))); });
    e.ultimo = ahoraH;
  }
  function quitar(e){ const i = escuchas.indexOf(e); if(i >= 0) escuchas.splice(i, 1); }
  function cancelar(e, err){
    quitar(e);
    window.__lecturas.push({cortada: e.ruta, tipo: e.tipo});
    if(e.corte) e.corte(err);
  }
  function notificar(){
    setTimeout(() => escuchas.slice().forEach(e => { if(e.listo && escuchas.indexOf(e) >= 0){ try{ despachar(e); }catch(err){ console.error(err); } } }), 0);
  }
  // Pruebas: cortar la conexión, revisar permisos (credencial vencida) o leer.
  window.__conectar = v => { base.conectado = !!v; notificar(); };
  // Otro aparato escribe en la nube (sin pasar por las reglas de este).
  window.__escribirComoNube = (ruta, valor) => { base.arbol = U.poner(base.arbol, U.partes(ruta), U.copiar(valor)) || {}; notificar(); };
  window.__reevaluar = () => notificar();

  class Ref {
    constructor(ps){ this._ps = ps; }
    get key(){ return this._ps.length ? this._ps[this._ps.length - 1] : null; }
    get _ruta(){ return this._ps.join('/'); }
    child(p){ return new Ref(this._ps.concat(U.partes(p))); }
    on(tipo, cb, corte){
      const e = {ruta: this._ruta, tipo, cb, corte: typeof corte === 'function' ? corte : null, listo: false, ultimo: undefined};
      escuchas.push(e);
      setTimeout(() => {
        if(escuchas.indexOf(e) < 0) return;
        e.listo = true;
        if(e.tipo !== '.info' && e.ruta !== '.info/connected') window.__lecturas.push({escucha: e.ruta, tipo});
        try{ despachar(e); }catch(err){ console.error(err); }
      }, e.ruta === '.info/connected' ? 3 : demoraDe(e.ruta));
      return cb;
    }
    once(tipo, cb, corte){
      const ruta = this._ruta;
      if(typeof cb === 'function'){
        // Como en el SDK: comparte la carga con las escuchas de la ruta.
        const e = {ruta, tipo: 'value', cb, corte: typeof corte === 'function' ? corte : null, listo: false, unaVez: true};
        escuchas.push(e);
        setTimeout(() => { if(escuchas.indexOf(e) < 0) return; e.listo = true; try{ despachar(e); }catch(err){ console.error(err); } }, demoraDe(ruta));
        return Promise.resolve();
      }
      return new Promise((res, rej) => setTimeout(() => {
        if(!puedeLeer(ruta)){ window.__rechazos.push({lectura: ruta}); rej(deny(ruta)); return; }
        res(new Snapshot(this.key, U.obtener(base.arbol, this._ps)));
      }, demoraDe(ruta)));
    }
    off(){ for(let i = escuchas.length - 1; i >= 0; i--) if(escuchas[i].ruta === this._ruta) escuchas.splice(i, 1); }
    _escribir(esc){
      return new Promise((res, rej) => setTimeout(() => {
        const r = base.sim.escribir(base.arbol, esc, credencial(), ahora());
        if(!r.ok){
          window.__rechazos.push({escritura: Object.keys(esc), ruta: r.ruta, motivo: r.motivo});
          const e = new Error('PERMISSION_DENIED: ' + r.ruta + ' (' + r.motivo + ')'); e.code = 'PERMISSION_DENIED'; rej(e); return;
        }
        base.arbol = r.arbol || {};
        window.__escrituras.push(Object.keys(esc));
        notificar(); res();
      }, 5));
    }
    set(v){ return this._escribir({[this._ruta]: v}); }
    update(o){ const esc = {}; Object.keys(o).forEach(k => esc[this._ps.concat(U.partes(k)).join('/')] = o[k]); return this._escribir(esc); }
    remove(){ return this.set(null); }
    transaction(fn){
      return new Promise((res, rej) => setTimeout(() => {
        const actual = U.copiar(U.obtener(base.arbol, this._ps));
        const nuevo = fn(actual == null ? null : aArreglos(actual));
        if(nuevo === undefined){ res({committed: false, snapshot: new Snapshot(this.key, actual)}); return; }
        this._escribir({[this._ruta]: nuevo}).then(() => res({committed: true, snapshot: new Snapshot(this.key, U.obtener(base.arbol, this._ps))}), rej);
      }, 5));
    }
  }
  const baseManto = { ref: p => new Ref(U.partes(p)) };

  // ── Auth ──
  function hacerAuth(nombre){
    return { currentUser: null, _escuchas: [], _uid: undefined,
      setPersistence(){ return Promise.resolve(); },
      onAuthStateChanged(cb){ this._escuchas.push(cb); const u = this.currentUser; setTimeout(() => cb(u), 10); return () => {}; },
      // Como el SDK: solo avisa si cambió la persona.
      _cambio(){ const uid = this.currentUser ? this.currentUser.uid : null; if(uid === this._uid) return; this._uid = uid;
        this._escuchas.forEach(cb => setTimeout(() => cb(this.currentUser), 0)); },
      async signOut(){ this.currentUser = null; if(nombre === 'suite') localStorage.removeItem('falso:suite'); if(nombre === 'manto') localStorage.removeItem('falso:manto'); this._cambio(); }
    };
  }
  const authSuite = hacerAuth('suite');
  auth = hacerAuth('manto');
  function usuarioManto(d){ return {uid: d.uid, _claims: d.claims, isAnonymous: false, getIdTokenResult: async () => ({claims: d.claims})}; }
  // La sesión de la base que quedó guardada en el aparato (puede tener una credencial vieja).
  const guardadaManto = localStorage.getItem('falso:manto') || (F.mantoUsuario ? JSON.stringify(F.mantoUsuario) : null);
  if(guardadaManto){ const d = JSON.parse(guardadaManto); auth.currentUser = usuarioManto(d); auth._uid = d.uid; }
  auth.signInWithCustomToken = async function(token){
    await new Promise(r => setTimeout(r, 10));
    const d = JSON.parse(atob(token.split('.')[1]));
    this.currentUser = usuarioManto(d);
    localStorage.setItem('falso:manto', JSON.stringify(d));
    window.__credenciales = (window.__credenciales || 0) + 1;
    this._cambio();
    notificar();   // la base vuelve a revisar con la credencial nueva
    return {user: this.currentUser};
  };
  function usuarioSuite(nomina){ return {uid: 'u' + nomina, email: nomina + '@impredimex.local', getIdToken: async () => 'suite.' + nomina}; }
  authSuite.signInWithEmailAndPassword = async function(correo, clave){
    await new Promise(r => setTimeout(r, 20));
    const nomina = correo.split('@')[0];
    if(!F.claves || F.claves[nomina] !== clave){ const e = new Error('mal'); e.code = 'auth/invalid-credential'; throw e; }
    this.currentUser = usuarioSuite(nomina); localStorage.setItem('falso:suite', nomina); this._cambio();
    return {user: this.currentUser};
  };
  const guardadaSuite = localStorage.getItem('falso:suite');
  if(guardadaSuite){ authSuite.currentUser = usuarioSuite(guardadaSuite); authSuite._uid = authSuite.currentUser.uid; }

  // ── Firestore de la suite: colaboradores ──
  function docsColab(){ return Object.keys(F.padron || {}).map(id => ({id, data: () => JSON.parse(JSON.stringify(F.padron[id]))})); }
  const firestore = {
    collection(c){
      const q = {
        doc(id){ return { async get(){
          await new Promise(r => setTimeout(r, 10));
          if(!authSuite.currentUser){ const e = new Error('permission'); e.code = 'permission-denied'; throw e; }
          const v = c === 'colaboradores' ? (F.padron || {})[id] : null;
          return {exists: !!v, id, data: () => v ? JSON.parse(JSON.stringify(v)) : undefined};
        } }; },
        where(campo, op, valor){ return { async get(){
          await new Promise(r => setTimeout(r, 10));
          const docs = (c === 'colaboradores' ? docsColab() : []).filter(d => {
            const x = d.data()[campo];
            return op === 'array-contains' ? Array.isArray(x) && x.includes(valor) : x === valor;
          });
          return {docs, size: docs.length, empty: !docs.length};
        } }; }
      };
      return q;
    }
  };

  const apps = [];
  function app(nombre){
    return { name: nombre, auth: () => nombre === 'suite' ? authSuite : auth, firestore: () => firestore, database: () => baseManto };
  }
  window.firebase = {
    apps,
    initializeApp(cfg, nombre){ const a = app(nombre || '[DEFAULT]'); apps.push(a); return a; },
    app(n){ return apps.find(a => a.name === (n || '[DEFAULT]')); },
    auth: Object.assign(() => auth, {Auth: {Persistence: {LOCAL: 'local'}}}),
    database: () => baseManto,
    firestore: () => firestore,
    appCheck: () => ({ activate(){} }),
    messaging: () => ({})
  };
})();
