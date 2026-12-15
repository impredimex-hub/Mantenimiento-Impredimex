# CHANGELOG

Todos los cambios notables del proyecto MantoApp se documentan en este archivo.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el versionado sigue [Semantic Versioning](https://semver.org/lang/es/).

---

## [2.22.0] — 2026-12-15

### Corregido

- **La base rechaza lo que se guarde sobre una copia vieja, sin importar la
  versión del aparato** (SPEC-075). La 2.21.0 evitaba que la app subiera datos
  viejos, pero solo en los aparatos que ya se habían recargado. Ahora la
  revisión la hacen las reglas de la base:
  - Cada OT, rol de turno y registro de comedor lleva una revisión (`rev`). Al
    guardarlo, el aparato dice sobre qué revisión trabajó (`revBase`).
  - Si alguien más lo cambió en medio, la base lo rechaza. El aparato carga la
    versión de la nube y avisa: «No se guardó tu cambio en la OT #…».
  - Un aparato con la 2.21.0 o anterior sigue guardando si su copia está al
    día. Si su copia es vieja, la base lo rechaza.
  - Lo demás de ese guardado sí entra. Cada registro se guarda por separado.
  - El contador de folios ya no puede bajar.

### Agregado

- **La app se actualiza sola** (SPEC-076). Cada 15 minutos y al volver a la
  app revisa `version.json`. Si hay una versión nueva, muestra «Hay una versión
  nueva» con el botón «Actualizar» y se recarga sola al regresar a la app o
  tras 3 minutos sin uso. No se recarga si hay algo pendiente de subir o
  alguien capturando, ni más de una vez cada 30 minutos.
- La herramienta de recuperación desde respaldo guarda con revisión.
- `pruebas/revision.test.js` (32 casos). Las pruebas de la 2.21.0 se corrieron
  con las reglas nuevas: 22 de 22.

### Para publicar

1. Publicar las reglas de `database.rules.json` en Firebase
   (`impredimex-mantoapp` → Realtime Database → Reglas).
2. Los aparatos que tienen la 2.21.0 se recargan una vez a mano. De esta
   versión en adelante se actualizan solos.

---

## [2.21.0] — 2026-12-14

### Corregido

- **Un aparato con datos viejos ya no los sube encima de la nube** (SPEC-073).
  Es la falla del 14 de diciembre: órdenes cerradas que regresaron a
  abiertas o en espera, y los roles de turno de las semanas 50 y 51 que
  desaparecieron. La causa:
  - Una escucha que la base cortaba al vencer la credencial (7 días) no se
    notaba. El aparato se quedaba congelado, pero seguía guardando.
  - Al recargar, se podía guardar antes de recibir la nube. Se subía la copia
    del aparato.
  - Los roles se escribían como una sola lista. Una lista vieja borraba los
    nuevos.

  En la prueba con la versión anterior aparecieron otros dos efectos de la
  misma falla: el contador de folios regresaba a un número menor (de ahí
  pueden venir los folios repetidos de noviembre, SPEC-068) y volvía una OT
  ya archivada.
- **Nada sube antes de recibir la nube.** Mientras tanto el punto dice
  «Cargando…». Las tareas automáticas tampoco corren antes: reactivación del
  lunes, limpieza de roles, avisos de espera, contador de folio, envío a RRHH
  e índice de OT abiertas.
- **Si la base corta una escucha**, la app deja de escribir, renueva la
  credencial y vuelve a escuchar. Mientras tanto dice «Reconectando…». La
  credencial se revisa cada 30 minutos con la app abierta, y al arrancar con
  una credencial vencida no se escucha hasta renovarla.
- **Lo que se borró o archivó en la nube no regresa** desde la copia de un
  aparato. Lo creado en el aparato sin red sí se sube.

### Agregado

- **Recuperar desde un respaldo** (SPEC-074): Administrador → Respaldo de
  datos. Se elige el JSON de un respaldo de Drive y la app propone lo que se
  puede regresar:
  - Las OT cuya versión de ahora es más vieja que la del respaldo.
  - Los roles de turno que faltan.

  Restaura lo marcado sin tocar lo que tenga movimientos más nuevos.
- **Pruebas en navegador** en `pruebas/`: arnés con Firebase simulado y las
  reglas reales. `sincronizacion.test.js` (52 casos) incluye la reproducción
  de la falla con la versión anterior. `flujo.test.js` (22) recorre los
  cuatro papeles.

### Cambiado

- **Roles de turno, uno por uno** (`manto_db/turnos/<id>`). La lista vieja se
  migra sola la primera vez que entra un administrador o supervisor.
- **Reglas — hay que publicarlas:**
  - `turnos` solo se escribe rol por rol.
  - Una OT cerrada ya no puede cambiar de estatus (se puede borrar o
    archivar).

  Así, un aparato con la versión anterior que intente cualquiera de las dos
  cosas no guarda nada hasta recargar.

---

## [2.20.1] — 2026-12-08

### Cambiado

- **La app de Producción lee el catálogo de máquinas** (SPEC-061): las reglas
  dejan leer `manto_db/maquinas` a una credencial `app: 'produccion'`, que el
  worker firma con `base: 'manto'`. Solo eso: ni OT, ni personal, ni escribir.
  Hay que publicar `database.rules.json` y el worker.
- La Omega (OME1) pasa a la familia **Digital** en el catálogo inicial. En la
  base se cambia desde Catálogo → Máquinas.

---

## [2.20.0] — 2026-11-17

### Agregado

- **Exportar el ranking de técnicos a Excel** (SPEC-072), con formato y listo
  para imprimir en una hoja carta.

---

## [2.19.0] — 2026-11-17

### Agregado

- **Ranking de técnicos** (SPEC-071): ordenar por «Tiempo total de orden» y
  por «Órdenes dejadas en espera», con sus columnas, y filtro por mes.

---

## [2.18.0] — 2026-11-17

### Agregado

- **Pestañas por estatus en el Excel de OT** (SPEC-070): En espera, Abierta,
  En proceso y Pendiente de validación. «En espera» suma «Fecha est» y
  «Motivo»; la fecha se marca en rojo si ya llegó y en amarillo si faltan de 1
  a 6 días.

### Cambiado

- La librería de Excel ahora escribe colores y bordes: el encabezado morado y
  el color alternado por OT ya aparecen en el archivo.

---

## [2.17.0] — 2026-11-17

### Agregado

- **Renumerar las OT con folio repetido** (SPEC-069): botón para el
  administrador y el supervisor que pasa las OT levantadas tras el reinicio a
  folios nuevos, conservando su folio anterior para buscarlas.

---

## [2.16.1] — 2026-11-17

### Corregido

- **Los folios volvieron a empezar en #000001 después del #000851**
  (SPEC-068). Un teléfono que aún no cargaba las OT creía que no había ninguna
  y reiniciaba el contador. Ahora el contador nunca baja, se repara solo al
  abrir la app y ninguna OT nueva pisa a una existente.

---

## [2.16.0] — 2026-11-03

### Agregado

- **Órdenes por área** (SPEC-067): filtro junto a «Tipo de servicio» en la
  lista de OT del solicitante y del administrador, con botón de Excel que
  exporta todas las OT del área, las haya levantado quien sea. La lista de la
  pantalla no cambia: el área es solo para el Excel.

---

## [2.15.3] — 2026-10-20

### Cambiado

- **La OT que nace de una auditoría queda a nombre del supervisor auditado**
  (SPEC-066), que le da seguimiento. Quien la levantó queda registrado. Hay
  que publicar las reglas nuevas en Firebase.

---

## [2.15.2] — 2026-10-16

### Corregido

- **Un técnico quedaba bloqueado por una OT en espera con fecha** (SPEC-065).
  Si una OT se pausó y después se puso en espera por proveedor o refacción,
  la app seguía diciendo «Tienes pausada la OT» y no lo dejaba tomar otras.
  Ahora solo bloquea la pausa por atender otra orden.

---

## [2.15.1] — 2026-10-16

### Agregado

- **Categoría en Procesos** en el formulario de zona (SPEC-064). Vacía, la zona
  es su propia categoría con su lista de 5S; igual en varias, se revisan juntas.

---

## [2.15.0] — 2026-10-14

### Agregado

- **El rol de turnos se copia solo a Recursos Humanos** (SPEC-063). Al
  guardarlo, el servicio lo escribe en la base de RRHH, donde queda de solo
  lectura; al borrarlo, se quita también de allá. Cada tarjeta dice si ya está
  en RRHH o si quedó pendiente; los pendientes se reintentan solos. Requiere el
  secreto `SA_RRHH` en el worker.
- **Vacaciones y permiso en el rol de turnos.** Quien los tiene no cuenta como
  técnico en turno.

### Cambiado

- El rol mensual cubre el mes natural (del 1 al último día), igual que en RRHH.

---

## [2.14.0] — 2026-10-09

### Agregado

- **Aviso de OT en espera por reanudarse** (SPEC-062). Dos días antes de la
  fecha estimada de reanudación, y otra vez ese día si sigue en espera, llega
  un push a administradores, supervisores, quien la puso en espera y el
  solicitante. Lo manda el primer aparato de Mantenimiento que abre la app; una
  transacción evita que salga repetido.

### Corregido

- El aparato de un solicitante ya no intenta reanudar OT ajenas pausadas por
  fin de semana ni subir cambios a OT ajenas. Con las reglas por papel eso se
  rechazaría y tiraría también el guardado de sus propias OT.

---

## [2.13.0] — 2026-10-09

### Seguridad

- **Cada persona entra a la base con su propia credencial** (SPEC-061). Hasta
  ahora la base exigía una sesión anónima que cualquiera podía abrir con la
  configuración pública del proyecto, y con ella leer, cambiar o borrar todo.
  Ahora el worker `mantoapp-push` verifica la sesión de la suite, revisa que la
  persona esté activa y con acceso, y emite una credencial con su nómina y su
  papel. Caduca a los 7 días y la app la renueva sola.
- **Reglas por papel** en `database.rules.json`: el solicitante solo crea y
  actualiza sus propias OT; el técnico atiende cualquiera y registra comedor;
  supervisión borra y archiva OT y maneja turnos y preventivos; solo el
  administrador cambia catálogos. Sin credencial, o con una anónima o
  caducada, no se lee nada.
- **Ingeniería de Procesos** solo lee las rutas que usa y solo puede crear OT
  de auditoría a su nombre; ya no puede modificar ni borrar.
- **El script de respaldo** entra con su propia credencial, que solo lee la
  base y anota `respaldos/drive`. Necesita la propiedad `RESPALDO_SECRETO`.
- **El push exige la sesión de quien avisa**, y el worker limita texto,
  destinatarios y enlace.
- **Cerrar sesión** borra también la credencial de la base y la copia local de
  los datos en ese equipo.

### Corregido

- **Cada aparato reescribía todas las OT a los 2.5 s de abrir la app.** La
  migración de datos legados se activaba con cualquier clave numérica, y los
  folios lo son. Era un `set` de la colección completa que podía borrar lo que
  otro aparato acababa de guardar. Ahora solo migra registros cuya clave no
  coincide con su id, uno por uno, y solo un administrador.
- Un cambio local a un catálogo en el teléfono de alguien sin permiso ya no
  impide que se guarden sus OT: se filtra antes de subir.

### Agregado

- `worker/worker.js`: el código del worker, versionado con la app.

### Retirado

- La sesión anónima en `impredimex-mantoapp`.
- La constante `USERS`, sin uso desde la SPEC-042.

---

## [2.12.0] — 2026-10-09

### Agregado

- **Copia del respaldo en Excel** (SPEC-060). El JSON restaura la base pero no
  se puede leer sin herramientas. El Excel reparte la misma información en
  hojas para consultarla: OT vivas y archivadas, técnicos por OT, actividades,
  refacciones con importe, esperas con sus horas, pausas, comentarios y
  catálogos.
  - En la app: **Descargar en Excel**, junto a «Guardar respaldo JSON», en
    Administración → Respaldo de datos.
  - En Drive: el script guarda cada noche el `.xlsx` junto al `.json`, con el
    mismo nombre. Si el Excel falla, el JSON igual se guarda.
- Una descripción que empieza con `=`, `+`, `-` o `@` queda como texto en el
  Excel, en lugar de convertirse en fórmula.

### Cambiado

- El script de Drive ahora usa Google Sheets para armar el Excel, así que pide
  un permiso nuevo. **Hay que volver a ejecutar `instalar` a mano una vez**
  después de pegar la versión nueva; si no, la corrida de la noche falla por
  falta de autorización.
- El respaldo diario quedó instalado el 9 de octubre de 2026 en la cuenta de la
  suite: primer archivo de 773 KB con 332 OT vivas.

---

## [2.11.0] — 2026-10-09

### Agregado

- **Respaldo de la base** (SPEC-060). El plan gratuito de Firebase no respalda
  la Realtime Database y la única copia dependía de exportarla a mano.

  - **Respaldo diario a Google Drive** con el script `respaldo-drive.gs`, que
    corre cada noche desde Google Apps Script. Guarda la base completa,
    conserva 90 días y manda lo anterior a la papelera de Drive. Usa una sesión
    anónima por la API REST, como la app, y la borra al terminar para que no se
    acumule una cuenta por noche.
  - **Módulo «Respaldo de datos»** en el panel del administrador: muestra el
    último respaldo de Drive y el último descargado desde la app, y descarga
    una copia en el momento.
  - **Aviso de respaldo vencido** en el panel cuando el más reciente tiene más
    de 7 días. Con el script corriendo no debería aparecer; si aparece, el
    script dejó de correr.

  El archivo es la base tal cual, desde la raíz, sin envoltura: se restaura con
  «Importar JSON» en la consola. La descarga va en dos toques —preparar y
  guardar— porque los navegadores del teléfono bloquean una descarga que no sale
  directamente de un toque.

  El registro del último respaldo vive en `respaldos/`, fuera de `manto_db`, para
  que la sincronización no lo toque y las otras apps no lo descarguen.

### Pendiente

- Instalar `respaldo-drive.gs` en la cuenta de la suite, siguiendo la sección
  «Respaldo» de `HANDOVER.md`.

---

## [2.10.4] — 2026-10-08

Solo documentación. El código de la aplicación (`index.html`) no cambia.

### Cambiado

- **`README.md` y `HANDOVER.md` reescritos** con el estado real de la aplicación:
  inicio de sesión con la suite, sesión anónima en el proyecto propio, permisos
  desde RRHH y servicios externos con su propietario actual. Seguían
  describiendo la versión 4, con contraseñas por papel y autenticación anónima
  como único acceso, y recomendaban implementar algo que ya existe.
- **`NOTIFICACIONES.md` al día.** Agrega el aviso de «OT en pausa», quita los
  avisos internos que retiró la SPEC-057 y documenta las OT que levanta
  Ingeniería de Procesos.
- **`HANDOVER.md` explica cómo dar acceso a un área nueva** y cómo restablecer
  una clave, que no se puede hacer con el botón de la consola porque el correo
  `@impredimex.local` no existe.

### Eliminado

- **Las contraseñas de la versión 4** que seguían escritas en `README.md`,
  `SPECS.md` y este archivo. Ya no daban acceso a nada, pero confundían.
- **`CHECKLIST.md`**, la lista de pruebas de la migración a la suite. Esa
  migración terminó; el procedimiento vigente está en `HANDOVER.md`.

---

## [2.10.3] — 2026-10-06

### Corregido

- **Cada borrado de OT se repetía en todos los guardados siguientes.** Al
  corregir los testigos de sincronización el 4 de octubre, la ruta de una OT
  borrada se quedaba registrada apuntando a nada en lugar de quitarse. El
  recorrido que busca rutas muertas la volvía a encontrar en cada guardado y
  mandaba otra vez la orden de borrar algo que ya no estaba.

  Firebase lo ignoraba, pero son bytes que se pagan y que se acumulan con cada
  OT borrada en la sesión. Ahora la clave se quita, y si la escritura falla
  vuelve a ponerse para que el siguiente guardado reintente.

### Cambiado

- **REV5 y REV7 quedan inactivas en el catálogo base.** No existen en planta:
  comprobado en piso el 6 de octubre de 2026. Las revisadoras son **REV1, REV2,
  REV3, REV4 y REV6** —la numeración salta—, y REV8 tampoco existe.

  No se borran del catálogo porque hay OT levantadas contra REV7 (#000318,
  «Instalar estrobo») que dejarían de poder leerse. Inactivas desaparecen de las
  listas de las dos apps y el historial se conserva.

### Confirmado

- **Las notificaciones push llegan a los teléfonos.** Probado con un técnico el
  6 de octubre, con la app cerrada. Cierra lo que quedaba abierto del arreglo
  del Worker.

---

## [2.10.2] — 2026-10-04

### Corregido

- **Ninguna OT creada en esta app llegaba a Firebase** desde la versión 2.10.0.

  El campo nuevo se escribía como `folioLocal: apartado.local || undefined`, y en
  JavaScript `false || undefined` da `undefined`. Como el folio sí se aparta bien
  del servidor, ese campo quedaba indefinido **siempre**, y Firebase rechaza ese
  valor tirando la escritura completa:

  ```
  update failed: values argument contains undefined
  in property 'manto_db.ots.000315.folioLocal'
  ```

  La orden aparecía en la pantalla de quien la creó, porque se guarda primero en
  el aparato, pero no salía de ahí: ningún otro dispositivo la veía.

  Ahora el campo solo existe cuando de verdad hubo que usar el contador local.

- **Una escritura fallida se daba por sincronizada.** `_snap` —el testigo de lo
  que ya está en la nube— se marcaba **antes** de saber si la escritura
  funcionaba. Al fallar, ninguna pasada posterior volvía a intentarlo y el dato
  se quedaba solo en ese aparato, sin aviso.

  Es lo que convirtió el error anterior en pérdida de datos en lugar de un
  reintento. Ahora, si la escritura falla, los testigos se deshacen y la
  siguiente pasada vuelve a mandar lo que no llegó. Solo se deshace lo que nadie
  haya vuelto a cambiar mientras tanto, porque la escritura es asíncrona y puede
  correr otra pasada en medio.

### Pendiente

- **Las notificaciones push llevan rotas desde que los repos se movieron a
  `impredimex-hub`.** No es un problema de esta app: el Worker de Cloudflare
  `mantoapp-push` responde con `Access-Control-Allow-Origin:
  https://victormorenogarcia05-ux.github.io`, el dominio anterior, así que el
  navegador bloquea la llamada de las dos apps.

  Pasó desapercibido porque `notifyPush` muestra un aviso local en la pantalla
  **antes** de llamar al Worker, y ese aviso sí se ve. El push real moría en un
  `console.warn` que nadie leía.

  Se arregla en el Worker, cambiando ese origen por `https://impredimex-hub.github.io`.

---

## [2.10.1] — 2026-10-04

### Corregido

- **`notificarA` no se llegaba a publicar**, así que Ingeniería de Procesos
  levantaba la OT pero no tenía a quién avisar y el equipo no se enteraba.

  `publicarNotificarA()` se llama desde `armarPersonal()`, y empieza saliéndose
  si la conexión a Firebase todavía no está confirmada. En el arranque el padrón
  de la suite suele llegar **antes** que esa confirmación, así que se salía sin
  escribir; y como `armarPersonal()` solo vuelve a correr cuando cambia
  `operativo` —que es casi nunca—, la lista no se publicaba jamás.

  Ahora también se publica en cuanto la conexión queda lista. Es idempotente, así
  que una reconexión no reescribe nada si la lista sigue igual.

---

## [2.10.0] — 2026-10-02

### Corregido

- **Dos solicitantes creando una OT al mismo tiempo se llevaban el mismo folio**
  (SPEC-059). El contador se leía de memoria, se usaba y se reescribía; entre
  leer y escribir no había nada que impidiera que otro hiciera lo mismo.

  Simulado con tres solicitantes simultáneos: `000042`, `000042`, `000042`, y el
  contador avanzando uno en lugar de tres. Era raro que coincidieran en el mismo
  segundo, por eso no se había visto, pero el riesgo estaba desde el principio.

  Ahora el folio lo aparta el **servidor** con una transacción, que se atiende de
  una en una. Probado con veinte altas simultáneas desde las dos apps: veinte
  folios distintos y contiguos. Un contador ausente, en cero, negativo o con
  basura adentro devuelve `000001` en lugar de romperse.

  Sin conexión se sigue usando el contador local —es mejor una OT con folio
  dudoso que una OT perdida— y la orden queda marcada con `folioLocal` para
  poder encontrarla si hubo repetido.

- El botón **«Enviar solicitud» se deshabilita mientras se crea la orden**.
  Apartar el folio es un viaje a la red, así que ahora hay una pausa entre el
  toque y el cambio de pantalla donde un doble toque habría creado dos OT.

### Agregado

- **Ingeniería de Procesos puede levantar una OT** al cerrar un check de
  condiciones, estando frente a la máquina. Solo levantar: tomar la orden,
  asignar técnico, actividades, refacciones y cierre siguen siendo de esta app.

- **Las OT nacidas de una auditoría se distinguen.** Llevan un distintivo
  «Auditoría» en las listas de solicitante, técnico y supervisor, y el detalle
  muestra de qué auditoría salieron, quién las levantó y el hallazgo.

  Es lo que permite medir si el programa de 5S sirve de algo: cuántas OT nacen
  de auditorías y cuántas de ésas se cierran, en lugar de suponer que el
  hallazgo se atendió porque se levantó un papel.

- **`manto_db/abiertasPorMaquina`**, un índice de las OT abiertas de cada
  máquina con lo justo para decidir: folio, descripción, estatus y prioridad.

  Procesos no consulta `ots`: las reglas no tienen `.indexOn`, así que una
  consulta filtrada descargaría el nodo completo —de 123 a 613 KB por revisión—
  y Realtime Database cobra por bytes bajados. Con el índice son unos 525 bytes
  de la máquina que se auditó.

  Se mantiene por elemento, dentro del `update` que ya iba a salir: una OT que
  cambia mueve una sola ruta.

- **`manto_db/notificarA`** y **`manto_db/urlApp`**, para que el aviso que manda
  Procesos llegue a las mismas personas y abra esta app al tocarlo. La dirección
  se publica en lugar de dejarla escrita en la otra app porque va a cambiar
  cuando el hosting se mude a Firebase Hosting.

### Pendiente

- Las reglas son `".write": "auth != null"`, así que Procesos —que se autentica
  de forma anónima— puede escribir cualquier ruta de esta base. Era así desde
  antes de este cambio, pero ahora que escribe de verdad conviene acotarlas a
  las rutas que le corresponden.

---

## [2.9.0] — 2026-10-02

### Agregado

- **Esta app es ahora el dueño del catálogo de máquinas y zonas de la planta**
  (SPEC-058). Era el mismo problema que tenía la lista de personas antes de
  centralizarla en RRHH: el listado de equipo existía en varias aplicaciones a
  la vez, cada una actualizándose a su ritmo. Al comparar el de aquí con el de
  Ingeniería de Procesos, solo **21 de 33** registros coincidían.

  Cada máquina lleva ahora tres campos para los que leen el catálogo:
  **`clave`** (`OME1`, la llave con la que pregunta Procesos), **`familia`**
  (`Suajado`) y **`usos`** (si la audita 5S, validación de proceso, o ninguna).
  Se editan desde Administración → Catálogos → Máquinas.

- **Zonas de planta**, nueva sección en Catálogos. Son las 7 áreas que auditan
  5S y condiciones: tintas, baños, los dos almacenes, taller, pre-prensa y
  laboratorio.

  Van en su propia colección, **no revueltas con las máquinas**: si estuvieran
  ahí aparecerían en el selector de equipo al levantar una OT y contarían como
  máquina en el cálculo de disponibilidad. No se confunden con
  `infraestructura`, que son 53 lugares con detalle de oficinas y vestidores
  para ubicar OT.

- **`manto_db/catalogoVer`**, un sello de versión de unos quince bytes que se
  mueve solo cuando el catálogo cambia de verdad. Las otras apps lo leen antes
  de bajar las listas completas, así que una apertura cuesta esos quince bytes
  en lugar de los 8 KB del catálogo entero. Realtime Database cobra por bytes
  bajados y eso se suma por aparato y por apertura.

### Cambiado

- El selector de equipo y la lista de Catálogos **muestran la clave** junto al
  nombre (`OME1 · Omega`), para que el nombre que usa Mantenimiento y el que usa
  Procesos se vean como la misma máquina.

  **El nombre no cambió**, y es a propósito: las OT guardan la máquina por
  nombre, no por `id`. Renombrar «Omega» a «OME1» dejaría huérfanas las órdenes
  ya levantadas. Lo que se guarda en la OT sigue siendo el nombre de siempre.

### Corregido

- **Se restauraron `SPECS.md` y `CHANGELOG.md`.** El upload anterior
  (`2123abb`) los sobreescribió con los de la app de RRHH, así que este repo
  traía las specs de `rrhh-pwa` en lugar de las suyas. Se recuperaron del
  commit `907c4e8`. El código no se vio afectado.

### Pendiente

- **Dar de alta ZEI1** (impresora digital) desde Administración → Catálogos →
  Máquinas: clave `ZEI1`, familia `Digital`, las dos auditorías marcadas. Existe
  en Procesos y no aquí.

---

## [2.8.0] — 2026-09-23

### Quitado

- **Los avisos dentro de la app** (SPEC-057): la pestaña «Avisos» del
  solicitante, su pantalla, los siete puntos que los generaban y —lo que de
  verdad importa— **la suscripción a esa colección**, que era el 74 % del
  consumo de datos. El aviso lo sigue dando el push de OneSignal y el estado se
  ve en la lista de OT.

### Corregido

- **La pestaña «Historial» del técnico mostraba notificaciones** en lugar de sus
  órdenes cerradas. Había dos funciones escribiendo en la misma pantalla y la
  pestaña llamaba a la equivocada.

### Notas

Lo ya guardado en `manto_db/notifs` se queda donde está: no lo descarga nadie,
así que no cuesta tráfico. Se puede borrar desde la consola de Firebase.

---

## [2.7.1] — 2026-09-23

### Cambiado

- **Los tres filtros de indicadores van en un solo renglón** (SPEC-056). En
  pantalla angosta bajan en lugar de encogerse.

### Agregado

- **Dos columnas en OT correctivas cerradas:** tiempo total de la orden —de
  alta a cierre, sin descontar esperas— y los técnicos que intervinieron.
- **Botones de Excel y PDF en cada tabla de detalle**, redondos y con el mismo
  trazo que en Recursos Humanos. Exportan lo que se ve, en el orden que se ve,
  y anotan los filtros usados. El PDF sale por la ventana de impresión, sin
  agregar ninguna librería.

---

## [2.7.0] — 2026-09-23

### Agregado

- **Filtro por máquina en los indicadores** (SPEC-055), junto a periodo y
  técnico. Aplica a los seis indicadores; con una máquina elegida, la
  disponibilidad se calcula sobre esa sola máquina.
- **Las tablas de detalle se ordenan al pulsar su encabezado**, de menor a
  mayor y al revés, con flecha. Se ordena por el dato real: las duraciones por
  tiempo y las fechas por fecha, no por el texto de la celda.
- Cada tabla abre con el orden más útil: los intervalos más largos, las
  reparaciones más tardadas, los paros más largos.

---

## [2.6.3] — 2026-09-22

### Corregido

- **El administrador veía un instante la pantalla de contraseña al llegar desde
  la suite** (SPEC-054). La restauración de sesión corría antes de que
  existieran unas variables de su pantalla y fallaba. Ahora es la última
  instrucción del código.

### Notas

- Se probó con el código real completo: con el orden anterior se reprodujo el
  error; con el nuevo, los cuatro papeles entran directo.

---

## [2.6.2] — 2026-09-22

### Quitado

- **La pantalla azul de bienvenida** con la frase «Sumamos más cuando sumamos
  todos» (SPEC-053). Aparecía en cada apertura y esperaba a que terminara de
  descargarse todo más un segundo y medio; con la marca blanca nueva, se veían
  dos pantallas de marca seguidas. Ahora Mantenimiento abre igual que las otras
  cinco apps.

---

## [2.6.1] — 2026-09-22

### Corregido

- **El administrador quedaba ante una pantalla en blanco al volver a la app**
  en la misma ventana (SPEC-052). Su pantalla estaba al final del archivo,
  después del código, y la restauración de sesión corre antes de que el
  navegador llegue ahí. Se movió junto a las de los demás papeles.
- **La restauración de sesión ya no falla en silencio.** Registra el error y
  regresa a la pantalla de entrada, en lugar de dejar la app a medias.

### Notas

- Era un defecto antiguo, no del cambio de la versión 2.6.0: solo aparece al
  regresar a la app en la misma ventana con sesión de administrador.
- Se reprodujo en un navegador simulado con el archivo anterior —pantalla en
  blanco y consola sin errores, igual que en el equipo— y se comprobó que el
  arreglo lo resuelve.

---

## [2.6.0] — 2026-09-21

### Corregido

- **Al llegar desde el portal ya no se ve la pantalla de contraseña de paso**
  (SPEC-051). Si hay sesión aparece la marca IMPREDIMEX; si no, la contraseña
  al instante.

---

## [2.5.0] — 2026-09-20

### Agregado

- **Encabezado estándar de la suite** (SPEC-050), el mismo de Recursos Humanos,
  EPP, Calidad y Procesos. Uno solo arriba de todas las pantallas, para los
  cuatro papeles; se oculta en la pantalla de entrada. Las pestañas de abajo
  siguen siendo la navegación.
- **Panel al tocar la nómina**, con nombre, puesto, conexión, papel y el turno
  del técnico, más «Ir al portal» y «Cerrar sesión».
- **Botón de portal.**

### Quitado

- **Las barras de título de las doce pantallas principales.** Repetían el nombre
  de la pestaña marcada abajo.
- **El indicador flotante de conexión** de la esquina superior, fuera de la
  pantalla de entrada. Su punto pasó al círculo de la nómina.

### Corregido

- **El Excel de «Todas las OT» y el cerrar sesión del administrador eran
  invisibles**: icono blanco sobre barra blanca. El Excel vuelve como botón
  redondo verde; cerrar sesión, al panel.

### Notas

- Las barras de las subpantallas se conservan: llevan la flecha de regreso y el
  número y estado de la OT.
- El código que escribía los saludos de las barras retiradas se ajustó. Quitar
  solo el elemento habría hecho fallar la app justo al entrar.
- Se probó en un navegador simulado: entrada, técnico con su turno, supervisor
  sin puesto, cambios de conexión de Firebase, panel y salida.

---

## [2.4.0] — 2026-09-17

### Agregado

- **Se entra con la sesión de la suite** (SPEC-049). Al llegar desde el portal o
  desde otra aplicación, ya no se vuelve a pedir la clave, como en Recursos
  Humanos y EPP.

### Notas

Esto solo es posible desde que la aplicación vive en el mismo dominio que el
resto de la suite: la sesión de Firebase se comparte entre páginas del mismo
origen, y mientras el repositorio estuvo en la cuenta personal no había sesión
que adoptar.

Las comprobaciones de acceso no cambian. Quien no tenga registro activo o no
tenga concedida esta aplicación ve el motivo y se queda en la pantalla de
acceso, sin que se cierre su sesión en las demás aplicaciones.

---

## [2.3.0] — 2026-09-17

### Cambiado

- **La dirección de la aplicación ya no está escrita a mano** (SPEC-048). Se
  deduce de dónde está corriendo, así que el traslado del repositorio a la
  organización no deja los avisos push abriendo una página inexistente, y un
  cambio futuro de cuenta o de dominio no vuelve a exigir tocar código.

### Notas

El nombre del repositorio no cambia, así que la ruta `/Mantenimiento-Impredimex/`
sigue siendo válida. `manifest.json` y el trabajador de servicio de OneSignal no
se tocaron.

---

## [2.2.0] — 2026-09-17

### Quitado

- **Los diez avisos internos dirigidos al supervisor** (SPEC-047). Nunca hubo
  pantalla donde verlos: se escribían en la base, se descargaban a cada teléfono
  en cada reconexión y nadie los leía. El supervisor sigue enterándose por el
  push de OneSignal, que no toca esta base.
- La llamada al indicador `sup-notif-dot`, que apuntaba a un elemento que no
  existe en la pantalla.

### Agregado

- **Archivado automático de notificaciones.** Las del supervisor se archivan
  todas; las del solicitante y el técnico, pasados 15 días. Se mueven a
  `manto_db_archivo/notifs` por tandas de 200.

### Notas

Este era el consumo más grande de la aplicación: el perfilador de Firebase lo
midió en 74% de toda la descarga, 291 KB por cada conexión.

El gasto no lo provocaba crear avisos —esos viajan de uno en uno— sino
conectarse: un dispositivo que se engancha recibe todos los que existan.

---

## [2.1.0] — 2026-09-17

### Corregido

- **Los tiempos de comedor consumían ancho de banda al cuadrado** (SPEC-046).
  Estaban clasificados como catálogo, así que cada comida marcada reescribía el
  arreglo completo y todos los dispositivos conectados lo volvían a descargar
  entero. Ahora viajan elemento por elemento, como las órdenes de trabajo: al
  marcar una comida solo se transmite ese registro.

### Agregado

- **Archivado automático de comidas de más de 30 días.** No se borran: se mueven
  a `manto_db_archivo/comidas`, donde siguen consultables pero dejan de
  sincronizarse con los dispositivos. Lo ejecuta un administrador al entrar.

### Notas

Los datos guardados con el formato anterior se migran solos la primera vez que
un administrador abra la aplicación. No hay que hacer nada a mano.

Ante una fecha ilegible el registro se conserva: perder un dato pesa más que
sincronizar uno de más.

---

## [2.0.0] — 2026-09-08

Integración con la suite Impredimex. Es un cambio mayor: la forma de entrar a la
aplicación cambia por completo y las contraseñas anteriores dejan de servir.

### Agregado
- **SPEC-001 reescrita:** acceso con nómina y clave contra Firebase Auth del
  proyecto `impredimex-suite`. La sesión sobrevive al recargar y al cerrar el
  navegador, y se cierra con el botón de apagado del encabezado.
- **SPEC-042:** la identidad, el nombre, el puesto, el departamento y el papel
  vienen de la colección `colaboradores` de la suite. Esta aplicación los lee y
  nunca los escribe: solo RRHH los modifica.
- **SPEC-043:** nodo `operativo`, indexado por nómina, con lo que sí decide
  Mantenimiento de cada quien. Hoy guarda los tipos de orden que atiende cada
  técnico y sus observaciones.
- **SPEC-045:** 24 personas con acceso, repartidas en 1 administrador,
  2 supervisores, 7 técnicos y 14 solicitantes. Se crearon 9 cuentas nuevas.

### Cambiado
- **La elegibilidad para tomar órdenes deja de deducirse del texto del puesto.**
  Hasta ahora se comparaba contra cadenas como `AUXILIAR DE MANTENIMIENTO`. Con
  el puesto administrado por RRHH, un cambio de nombre allá habría dejado de
  aplicar la regla sin mostrar ningún error, enrutando órdenes mal en silencio.
  Ahora es un atributo explícito y configurable (SPEC-030 y SPEC-043).
- El módulo "Catálogo de personal" pasa a llamarse "Consulta del personal y
  configuración operativa". Las altas, bajas y correcciones se hacen en RRHH;
  dar de baja a alguien ahí lo deja fuera de las cinco aplicaciones a la vez.
- El campo `estatus` llega de la suite en mayúsculas. La conversión a las
  minúsculas que usa el resto del código se hace en un solo punto, al armar
  `DB.personal`, para no tener que tocar las once comparaciones repartidas.

### Eliminado
- **Las cuatro contraseñas compartidas**, una por papel, que estaban escritas en
  el código de un repositorio público. Cualquiera podía entrar con el papel que
  quisiera escribiendo la nómina de otra persona.
- **La lista de 119 personas escrita en el código**, con sus nombres, puestos y
  departamentos.
- **Los seis PIN de 4 dígitos que estaban en claro**, dos de los cuales eran el
  propio número de nómina de la persona (1332 y 2047).
- **El campo `turno` de la ficha de personal.** No se leía desde que existe el
  rol de turnos de la SPEC-016: quien determina si alguien está en turno es el
  calendario, día por día. Seguía ahí invitando a configurarlo.
- El nodo `personal` de la Realtime Database.

### Corregido
- `renderAdmPerfil()` escribía en un elemento `adm-perfil-content` que no existe
  en el HTML, así que lanzaba un error en cada entrada de administrador desde la
  v4. Pasaba desapercibido porque nadie lo atrapaba. Ahora no truena, aunque la
  pantalla de Perfil del administrador **sigue sin dibujarse**: queda pendiente.

### Pendiente
- **SPEC-036:** el PIN de 4 dígitos como candado local del dispositivo, sobre una
  sesión ya autenticada. Está especificado pero no implementado; por ahora todos
  entran con nómina y clave.
- **SPEC-044:** configurar App Check y publicar las reglas de la base, en ese
  orden. Hoy la base sigue abierta a quien conozca el proyecto.
- Reemplazar los iconos por los de la suite, con el engrane.
- Revisar `HANDOVER.md` y `README.md`, que mencionan las contraseñas eliminadas.

---

## [1.22.1] — 2026-09-06

### Corregido
- **SPEC-041:** Un técnico con su única OT en estado "En espera" por **"Poner en espera"** (sin refacción, sin tiempo, esperando proveedor, etc.) seguía apareciendo como ocupado en el aviso de "técnicos ocupados" al crear una OT nueva, aunque en la práctica estuviera libre. Causa: `otActivaDeTecnico()` contaba `espera` como ocupado sin distinguir el motivo. Las pausas reales ("=" y fin de semana) sí marcan la salida del técnico y ya quedaban excluidas correctamente; el ajuste solo afecta al caso de "Poner en espera", tal como se reportó.
- Ahora usa el mismo criterio que SPEC-027 (`status==='proceso'`), alineando ambas reglas: si el técnico puede tomar una orden nueva, tampoco debe reportarse como ocupado.

---

## [1.22.0] — 2026-08-29

### Agregado
- **SPEC-040: Filtro por técnico** en Indicadores de mantenimiento. **MTTR** y **OT correctivas cerradas** se recalculan por persona (tabla de detalle incluida); **MTBF, Disponibilidad, Reducción de fallas correctivas y Cumplimiento preventivo** son métricas de máquina o de programa, no de persona, y se muestran como "No aplica a nivel técnico" cuando hay un filtro activo, en vez de un número engañoso.

### Corregido
- Un descuido al construir el filtro dejó una línea vieja que sobrescribía el resultado de Cumplimiento preventivo justo después de calcularlo, deshaciendo el estado "no aplica" recién asignado. Detectado en pruebas antes de publicar; corregido.

---

## [1.21.0] — 2026-08-28

### Agregado
- **SPEC-039:** Cada tarjeta de Indicadores de mantenimiento ahora se puede tocar para desplegar, debajo de la cuadrícula, la tabla con los registros exactos detrás de ese número (las OT, los intervalos entre fallas, o las celdas del programa preventivo, según corresponda). Un segundo toque la cierra; tocar otra tarjeta cambia el detalle. Cambiar el periodo cierra cualquier tabla abierta.

---

## [1.20.0] — 2026-08-27

### Agregado
- **SPEC-037:** Botón **"Marcar como realizado"** en cada celda del calendario de Preventivo con máquina asignada. Registra fecha y quién lo marcó; no permite marcar días futuros. Es el dato que hacía falta para poder medir el cumplimiento del programa preventivo.
- **SPEC-038: Módulo "Indicadores de mantenimiento"** en el panel de administrador, con selector de periodo (últimos 30 días, este mes, mes anterior, todo el histórico) y seis indicadores:
  - **MTBF** (tiempo medio entre fallos) y **MTTR** (tiempo medio de reparación, neto de esperas).
  - **Disponibilidad**, calculada sin descontar esperas (la máquina sigue indisponible para la planta aunque el técnico esté esperando refacción).
  - **OT correctivas cerradas** y **Reducción de fallas correctivas** contra el periodo anterior.
  - **Cumplimiento del programa preventivo**, usando los registros de SPEC-037.
  - MTBF, MTTR, Disponibilidad y el conteo de correctivas consideran únicamente OT de tipo Maquinaria (MTTO-MAQ-PROD).
  - Cuando no hay datos suficientes para un cálculo, se muestra "Sin datos" en vez de un número engañoso.

---

## [1.19.0] — 2026-08-26

### Agregado
- **SPEC-036: PIN individual de 4 dígitos.** Los técnicos ya no comparten una sola contraseña; cada uno puede tener su propio PIN.
  - Nuevo campo **PIN individual (opcional)** en el alta/edición de personal, validado como exactamente 4 dígitos.
  - Si una persona tiene PIN asignado, debe usarlo — la contraseña compartida del rol deja de funcionarle. Si no tiene PIN, sigue entrando como siempre.
  - El PIN asignado se muestra en el detalle de la persona.
  - Precargados en `DEFAULT_PERSONAL`: nóminas 638, 1049, 1332, 1827, 2047 y 2366.

### Notas
- La nómina 2431 no existe en el catálogo por defecto de este archivo (se dio de alta en la base en vivo); su PIN debe asignarse manualmente desde el panel de administrador, igual que cualquier alta futura.
- El estatus de baja sigue bloqueando el acceso incluso con el PIN correcto.

---

## [1.18.0] — 2026-08-25

### Agregado
- **SPEC-035: Pausa de fin de semana.** Nuevo botón flotante, arriba del de comedor, visible solo de sábado 21:20 a lunes 06:00 y solo con una OT en curso.
  - Pausa la OT de verdad (estatus **"En espera"**), a diferencia del botón anterior que no cambiaba el estatus.
  - **Se reactiva sola** al llegar el lunes 06:00 — no hay ningún botón ni acción manual para reanudarla. Se verificó que a las 05:59 sigue pausada y exactamente a las 06:00 se reactiva.
  - El tiempo de pausa se descuenta automáticamente del técnico, igual que en el resto de los mecanismos de espera.

### Eliminado
- **SPEC-012 ("Fin de mi turno"):** botón dentro del detalle de la OT, reemplazado por SPEC-035. Solo registraba la salida del técnico sin pausar visiblemente la orden ni reactivarla sola — el nuevo botón hace ambas cosas.

---

## [1.17.0] — 2026-08-24

### Agregado
- **SPEC-034: Tiempo de comedor.** Nuevo botón circular en la pantalla del técnico, arriba del botón de pausar ("="), visible en todo momento.
  - **Duración automática según el turno asignado:** 30 minutos para T1/T2/T3, 45 minutos para D12/N12 (jornadas de 12 horas).
  - Si el técnico tiene una OT en proceso, ese tiempo se descuenta solo de su intervención — la OT **no cambia de estado**, sigue en proceso.
  - **Auto-reanudación:** pasado el tiempo límite, el descuento se detiene solo, sin necesidad de que el técnico marque su regreso.
  - **Un uso por turno:** el botón queda deshabilitado tras usarse, hasta el siguiente turno del técnico (calculado por bloque real de horario, no solo por fecha).
  - Un técnico en el comedor, incluso **sin** OT asignada, ahora cuenta como "ocupado" en el aviso de técnicos ocupados (SPEC-020) al crear una nueva OT, con su hora estimada de regreso.
- Nueva colección `DB.comidas`, sincronizada como catálogo.

---

## [1.16.1] — 2026-08-23

### Corregido
- **SPEC-033:** Un técnico podía unirse dos veces a su propia OT en el mismo turno. Causa: `tecnicoEnTurnoActual()` comparaba la fecha de "hoy" en **UTC**, mientras que `turnoActual()` calcula el turno en **hora local**. En México (UTC-6), pasadas ~18:00 horas el reloj UTC ya marca el día siguiente, así que la comparación de fecha fallaba y el sistema dejaba de reconocer que el técnico ya estaba registrado, ofreciéndole su propia orden como "disponible".
- Mismo patrón corregido en la fecha que se precarga al abrir "Registrar actividad" (`buildDetalleTec`), que también usaba UTC mientras la hora sí usaba local — pasadas las 18:00 en México, el formulario precargaba la fecha del día siguiente.
- Ambos casos ahora usan `_isoDe()` (fecha en componentes locales), consistente con el resto del código de turnos.

### Notas
- El problema no era aislado a un botón: `tecnicoEnTurnoActual()` alimenta el filtro de "Disponibles", el candado de re-registro en `tomarOT`, y la regla central `puedeTomarOrden` (SPEC-032) — la corrección repara la causa una sola vez para los tres.

---

## [1.16.0] — 2026-08-22

### Corregido
- **SPEC-032:** "Pausar orden y tomar otra" solo ofrecía OT en estado `abierto` como destino, dejando fuera candidatas legítimas: una OT en proceso cuyo técnico ya cambió de turno (sí se podía unir desde el detalle, pero no aparecía aquí), y cualquier OT pausada, que **nadie** podía tomar todavía por ningún camino.
- Se creó `puedeTomarOrden()`, regla única reutilizada en el detalle, en "pausar y tomar otra", y en su confirmación — antes existían copias ligeramente distintas de esta lógica en cada lugar.

### Agregado
- Una **OT pausada** ahora puede tomarla otro técnico, **solo si quien la pausó ya salió de su propio turno**. Mientras siga en el mismo turno en que la pausó, sigue siendo su responsabilidad resolverla — nadie más puede tomarla todavía, para que le dé tiempo de retomarla él mismo.
- El detalle de una OT pausada tomable ahora muestra el botón correspondiente, con el mensaje "OT pausada — disponible para retomar".
- Las tarjetas del modal de "pausar y tomar otra" indican cuando la candidata no es una OT simplemente abierta (reasignada o pausada).

---

## [1.15.0] — 2026-08-21

### Corregido
- **SPEC-031:** El botón "Rechazar" del detalle de OT no hacía nada al pulsarlo. Causa: llamaba a `mostrarRechazo(id)`, una función que nunca se había definido (`ReferenceError` en consola). Se agregó la función faltante.

### Cambiado
- El motivo del rechazo ya no es texto libre obligatorio: se presentan **cuatro motivos predefinidos** en chips (Sin reparación al 100%, Técnico aún no termina, Suciedad en máquina, Sin acuerdo en dictamen), con un campo de detalle adicional **opcional**. Seleccionar un motivo es obligatorio para poder rechazar.
- Se agregó `ot.rechazo = {motivo, detalle, fecha}` como registro estructurado, además de lo ya existente (comentario, notificaciones y push).

### Notas
- La OT sigue regresando a estado "En proceso" al rechazar, como ya ocurría.

---

## [1.14.0] — 2026-08-20

### Corregido
- **SPEC-029:** Al pausar una orden con el botón "=", la orden completa pasaba a estado "En espera" aunque **otro técnico siguiera trabajando activamente en ella**. Ahora solo pasa a espera si, tras la salida, no queda nadie más activo; si alguien continúa, la orden permanece en su estado actual y se notifica con un mensaje distinto ("se retiró para atender otra orden — otro técnico continúa").

### Agregado
- **SPEC-030:** Reglas de elegibilidad por puesto para el aviso de "técnicos ocupados" (SPEC-020):
  - **Jefe de Mantenimiento** y **Analista de Mantenimiento** nunca cuentan como disponibles para tomar OT, aunque aparezcan en el rol de turnos.
  - **Auxiliar de Mantenimiento** solo cuenta para OT de **Infraestructura** y **Seguridad**; para Maquinaria/Producción no se considera.

---

## [1.13.0] — 2026-08-19

### Agregado
- **SPEC-028:** Ventanas propias (`appAlert`, `appConfirm`, `appPrompt`) en reemplazo de los diálogos nativos del navegador, para eliminar el prefijo con el dominio del sitio ("victormorenogarcia05-ux.github.io dice") que el navegador agrega y que no se puede ocultar de ninguna otra forma.
  - **83** llamadas a `alert()` renombradas a `appAlert()`.
  - **13** llamadas a `confirm()` convertidas a `await appConfirm()`; las 13 funciones que las contienen pasaron a `async`.
  - **3** llamadas a `prompt()` convertidas a `await appPrompt()`.
  - El modal reutiliza el mismo estilo visual que el resto de las ventanas de la app.

### Notas
- Se verificó que las 14 funciones convertidas a `async` se invocan solo desde `onclick`/`onchange` del HTML, nunca desde código que dependa de su retorno síncrono — la conversión no tiene efectos secundarios.
- El texto y el orden de todos los mensajes se conservó igual; solo cambió el mecanismo de presentación.

---

## [1.12.3] — 2026-08-18

### Corregido
- **SPEC-027:** Un técnico con una orden **en proceso** (sin pausar) podía tomar otra directamente desde "Disponibles", sin restricción. El candado de SPEC-022 solo cubría el caso de una orden **pausada** pendiente; el caso básico —simplemente tener una en proceso— no estaba contemplado.
- `tomarOT()` ahora bloquea también este caso, e indica usar el botón **"="** (pausar) para cambiar de orden.

### Notas
- No afecta el reingreso a la propia orden, ni la toma que acompaña al flujo de pausar.
- Deliberadamente no bloquea si la orden propia está en `espera` por falta de refacción u otro motivo (SPEC-008): esa suspensión es distinta a estar "en proceso" y no impide tomar otra orden mientras se resuelve.

---

## [1.12.2] — 2026-08-17

### Corregido
- **SPEC-026:** La persistencia de sesión (SPEC-024) usaba `localStorage`, compartido entre **todas** las ventanas del mismo navegador. Si dos personas usaban dos ventanas del mismo Chrome (por ejemplo, un solicitante y un técnico probando desde la misma PC), la sesión de quien iniciaba sesión después sobrescribía la del otro: al refrescar, la primera ventana mostraba al usuario equivocado.
- La sesión ahora se guarda en **`sessionStorage`**, exclusivo de cada pestaña o ventana, y sigue sobreviviendo al F5 dentro de esa misma ventana. El cache de datos (`mantoDB`) permanece en `localStorage`, ya que no es específico de un usuario.

---

## [1.12.1] — 2026-08-16

### Corregido
- **SPEC-025:** La prioridad **"Máquina parada"** no se distinguía visualmente en ninguna pantalla; solo "Urgente" mostraba la línea y el badge en rojo. Ahora ambas se marcan igual (texto "Urgente", fondo rojo), en las tarjetas de OT del solicitante, técnico y supervisor, y en el detalle del técnico y del supervisor.
- Se centralizó la comparación en un único helper (`esPrioridadUrgente`), para no volver a olvidar marcar alguna prioridad "alta" en una de las pantallas.
- El reporte de Excel sigue distinguiendo el texto exacto exportado ("Urgente" vs. "Urgente — Máquina parada").

---

## [1.12.0] — 2026-08-15

### Agregado
- **SPEC-024: la sesión sobrevive a F5 / recargar la página.** Antes, `currentUser` solo vivía en memoria y cualquier recarga regresaba a la pantalla de login. Ahora la sesión se guarda en `localStorage` al iniciar sesión y se restaura automáticamente al cargar la app, con el cache local de la base para renderizar de inmediato mientras Firebase reconecta.
- Botón circular pequeño y discreto (ícono de apagar) a la izquierda del indicador de conexión, visible solo con sesión activa, para cerrar sesión manualmente ahora que la recarga ya no lo hace por accidente.

### Cambiado
- Se retiró el ícono de campana del encabezado de **solicitante** y **técnico**. El acceso a notificaciones sigue disponible desde las pestañas **Avisos** / **Historial**.

### Corregido
- Las pestañas **Avisos** e **Historial** cambiaban de pantalla pero nunca llamaban a la función que llena la lista; ese renderizado dependía de pasar antes por la campana (ahora eliminada). Se corrigió para que las pestañas rendericen la lista directamente al pulsarse.

---

## [1.11.1] — 2026-08-14

### Corregido
- **SPEC-023:** En el listado de "Disponibles para tomar", una OT ya tomada por otro técnico mostraba el mismo badge **"Sin tomar"** que una realmente libre. Ahora muestra **"En proceso"** con el nombre del técnico junto al badge, y una fila "Técnico:" en el cuerpo de la tarjeta.
- El mensaje al abrir el detalle de una OT en proceso decía siempre *"relevaste al turno anterior"*, aunque el técnico que la tomó estuviera en el **mismo turno**. Ahora distingue: *"relevo de turno"* cuando el turno guardado difiere del actual, y *"mismo turno"* cuando coincide.

---

## [1.11.0] — 2026-08-13

### Agregado
- **SPEC-022: la orden pausada no se abandona.**
  - El técnico que pausó una orden **no puede tomar otras** mientras nadie la atienda. Debe retomarla, o esperar a que otro técnico la tome, lo que lo libera automáticamente.
  - En su listado aparece un **recordatorio** con el folio de la orden pausada.
  - Las órdenes pausadas sin atender se muestran a **los demás técnicos** en una sección de **prioridad**, antes de las disponibles, para que no queden olvidadas.
  - Al retomar su propia orden se registra una **nueva entrada** con la hora de reingreso y se cierra el periodo de espera, de modo que el historial conserva los dos tramos.

### Cambiado
- El botón flotante de pausar pasa de ámbar a **azul**, igual que el de crear orden.
- La validación que impide registrarse dos veces en el mismo turno ya **no aplica al reingreso** a una orden que el propio técnico había dejado.

---

## [1.10.0] — 2026-08-12

### Agregado
- **SPEC-021: pausar una orden para atender otra.** Cuando por urgencia el técnico debe dejar la orden en curso, ahora puede hacerlo sin perder la trazabilidad.
  - **Botón flotante** con el signo `=` en la lista del técnico, visible desde que toma una orden y oculto cuando no tiene ninguna en curso.
  - Al pulsarlo se pide confirmar la pausa y se listan las **órdenes disponibles**, con las urgentes y de máquina parada primero.
  - **La pausa exige tomar otra orden**: no se puede pausar sin destino.
  - Al pausar se registra la salida del técnico (su tiempo deja de contar), la orden pasa a espera con el motivo, se abre un periodo de espera para descontar ese tiempo, y se guarda el registro de la pausa con destino, autor y fecha.
  - Se agrega comentario en la orden, aviso interno al supervisor y notificación push al solicitante.
- Nuevo arreglo `ot.pausas` en el modelo de datos.

### Notas
- Si otro técnico toma la orden destino mientras la ventana está abierta, se avisa y se actualiza la lista.
- Si no hay órdenes disponibles no se permite pausar, y así se indica.
- La orden pausada conserva a su técnico y puede reanudarse registrando una actividad.

---

## [1.9.2] — 2026-08-11

### Corregido
- **SPEC-020:** La ventana de técnicos ocupados nunca aparecía. Causa: el catálogo guarda los nombres en **mayúsculas**, pero al iniciar sesión la app los convierte a **formato título**, y así quedan registrados en la orden. La comparación era exacta (`===`), por lo que jamás coincidía y ningún técnico se detectaba como ocupado.
- **SPEC-019:** El mismo error afectaba al **ranking de técnicos**, que habría mostrado cero órdenes para todos.
- Se agregó `_mismoNombre()`, que normaliza mayúsculas, acentos y espacios, y se aplicó en ambos lugares.

### Cambiado
- `avisarSiNoHayTecnicoLibre()` acepta una fecha opcional, para poder verificar el comportamiento a una hora concreta. En uso normal se omite y toma la hora del sistema.

---

## [1.9.1] — 2026-08-10

### Corregido
- **SPEC-020:** Cuando existían varios roles de turnos cubriendo las mismas fechas, el sistema tomaba el **primero de la lista** en lugar del más reciente, por lo que identificaba mal a los técnicos en turno. Detectado en pruebas: con cinco roles guardados, a las 19:22 devolvía a un técnico del turno 06–14 y omitía a uno del turno 14–21:30.
- Ahora, ante roles traslapados, gana el **guardado más recientemente** (por fecha de modificación y, en empate, por fecha de inicio).

### Agregado
- Aviso en la pantalla de Turnos cuando hay **roles que cubren las mismas fechas**, indicando cuántos son y que el sistema usa el más reciente.

---

## [1.9.0] — 2026-08-09

### Agregado
- **SPEC-020: aviso de técnicos ocupados al levantar una OT.** Cuando el solicitante crea una orden y **todos los técnicos en turno están atendiendo otra**, se muestra una ventana emergente con el nombre y puesto de cada técnico, la OT que atiende, la nave y equipo donde se encuentra, y la etapa de la intervención.
  - Si **al menos un técnico del turno está libre**, no se muestra el aviso.
  - Los técnicos en turno se determinan a partir del **rol de turnos** (SPEC-016), cruzando la asignación del día con la hora del sistema.
  - Se contemplan los **turnos que cruzan la medianoche** (T3 y N12): a las 02:00 se reconoce al técnico que entró a las 21:30 del día anterior.
  - El turno libre usa las horas capturadas manualmente.
- El catálogo `CAT_TURNOS` ahora incluye `ini` y `fin` en minutos desde medianoche.

### Notas
- Un técnico cuenta como ocupado si tiene una OT en `proceso` o `espera` de la que no ha registrado salida.
- Si no hay rol de turnos que cubra la fecha, no se puede saber quién está en turno y el aviso no se muestra. La función depende de mantener el rol actualizado.
- El aviso es informativo: la OT ya quedó registrada y el propio mensaje lo confirma.

---

## [1.8.1] — 2026-08-08

### Cambiado
- **SPEC-019:** En el módulo de OT del supervisor, las **cuatro tarjetas de estado ahora van primero**, seguidas de los filtros y después el listado. El bloque de filtros pasó al área desplazable.

### Corregido
- El listado del supervisor mostraba todas las órdenes al entrar al módulo. La causa: `initSupervisor()` llamaba a `renderSupOTs('todas')`, y pasar un filtro marcaba los filtros como aplicados. Ahora al entrar no se muestra ninguna orden hasta pulsar **Aplicar filtros**.
- El re-render disparado por datos nuevos respeta el estado de los filtros: refresca la lista solo si ya se habían aplicado.

---

## [1.8.0] — 2026-08-07

### Eliminado
- **Módulo de Alertas** del perfil de supervisor. No aportaba información distinta a la que ya muestran las tarjetas de estado y el listado de OT.
- **Módulo de Panel** como pestaña independiente. Sus cuatro tarjetas se integraron al encabezado del módulo de OT.
- Sección **"OT activas por persona"** del módulo de Técnicos.

### Agregado
- **Ranking de técnicos** en el módulo de Técnicos: compara OT tomadas, OT cerradas, tiempo promedio de respuesta y tiempo promedio de intervención. El criterio de ordenamiento es seleccionable y los tres primeros llevan medalla.
- **Filtro por mes** y **filtro por técnico** en el listado de OT del supervisor.
- Botones **Aplicar filtros** y **Limpiar**.

### Cambiado
- El listado de OT del supervisor **no muestra ninguna orden hasta aplicar los filtros**. Con los filtros vacíos, el botón muestra todas las órdenes.
- El módulo de OT es ahora la pantalla inicial del supervisor; la barra queda con cinco pestañas: OT, Técnicos, Turnos, Preventivo y Perfil.
- El histórico de **roles de turnos se limita al último mes**: los roles terminados hace más de 30 días se eliminan al abrir el módulo.
- El filtro por técnico considera a **todos los que participaron** en la OT, no solo al primero.

### Corregido
- `diffSecs2()` estaba definida dentro de `exportarExcelOTs()` y no era accesible fuera de ella. Se elevó a ámbito global, ya que el ranking la necesita para calcular tiempos.

---

## [1.7.0] — 2026-08-06

### Cambiado
- **SPEC-018: sincronización granular con Firebase.** Cambio de arquitectura para evitar agotar el ancho de banda del plan gratuito.
  - **Escritura:** `saveDB()` ahora compara contra la última versión sincronizada y escribe **solo las rutas que cambiaron**, con OTs y notificaciones guardadas elemento por elemento. Si nada cambió, no escribe.
  - **Lectura:** se sustituyó el listener único sobre `manto_db` por **un listener por colección**, y por **eventos por elemento** (`child_added`, `child_changed`, `child_removed`) en OTs y notificaciones. Modificar una OT ya no vuelve a descargar personal, máquinas, infraestructura, turnos ni preventivos.
  - **Formato:** OTs y notificaciones pasan de guardarse como arreglo a estar indexadas por `id`. La migración es automática y ocurre una sola vez.
  - El re-render se agrupa con 120 ms de retardo para no repintar en cada evento.

### Agregado
- **Archivar OT cerradas antiguas**, desde Perfil del supervisor. Mueve las OT cerradas con más de N meses (3 por omisión) a `manto_db_archivo`, donde se conservan pero dejan de cargarse en la app.

### Corregido
- Los ids de notificación se generaban con `Date.now()` y podían colisionar cuando se creaban dos en el mismo milisegundo. Ahora se garantiza su unicidad antes de escribir.

### Resultados medidos
- Cambiar una OT: de **158 KB a 436 bytes**.
- Nueva notificación: de **158 KB a 85 bytes**.
- Proyección con 15 OT diarias y 15 usuarios: de **126 GB a 1.4 GB al mes**, y con el archivado el consumo deja de crecer a partir del tercer mes.

---

## [1.6.2] — 2026-08-05

### Agregado
- **SPEC-017:** Botón **Exportar a PDF** en el programa preventivo, en sustitución del de Excel.
  - Genera el documento ya formateado, con las máquinas en **texto** en lugar de listas desplegables.
  - Hoja configurada en **carta horizontal** (`letter landscape`) con márgenes de 8 mm, para que el calendario completo entre en una sola página.
  - Incluye el recuadro de control y las cuatro firmas.
  - Si el navegador bloquea la ventana emergente, se avisa al usuario.

### Cambiado
- Los botones de acción se redujeron un **20 %** y quedaron **centrados**.
- El calendario se **expande y alinea** al mismo ancho que los botones: ambos comparten un contenedor centrado del 80 % del ancho.
- Los anchos de columna pasaron de píxeles fijos a **porcentajes**, conservando la proporción original y manteniendo idénticas las columnas de los siete días.

### Eliminado
- Exportación a Excel del programa preventivo, reemplazada por la de PDF. La exportación a Excel del módulo de Turnos no cambia.

---

## [1.6.1] — 2026-08-04

### Cambiado
- **SPEC-017:** Ajustes de formato del programa preventivo para acercarlo al documento impreso.
  - Se eliminaron los **colores de fondo** (verde del mes, amarillo del año, naranja de los días y gris de las celdas fuera del mes) y el **texto en rojo** del recuadro de control. El documento queda en blanco y negro.
  - Los renglones **Código**, **Creado** y **Actualizado** ahora tienen la **misma altura**, mediante una tabla anidada en el recuadro de control.
  - Las columnas de los **siete días miden exactamente lo mismo**, con `table-layout:fixed` y anchos declarados en un `colgroup`. Antes el domingo se veía más ancho.
  - Las **firmas del pie se alinean con el calendario**, repartidas en cuatro columnas iguales dentro del mismo contenedor de la tabla.
  - El campo *Actualizado* del encabezado ahora muestra la fecha fija del formato, **03/09/2026**, en lugar de la fecha del último guardado.

### Notas
- En la lista de programas, la fecha del último guardado se etiqueta ahora como **"Guardado"**, para no confundirla con el *Actualizado* del formato.

---

## [1.6.0] — 2026-08-03

### Agregado
- **SPEC-017: Módulo Preventivo.** Nueva pestaña **"Preventivo"** en la barra del supervisor, entre Turnos y Alertas.
  - Reproduce el formato controlado **F20-PR-MA-01 Rev. C**, "Programa mensual de mantenimiento preventivo".
  - **Lista desplegable de mes** y **lista desplegable de año** en el encabezado.
  - Cuadrícula de siete días (lunes a domingo) con tres turnos por semana y una **lista desplegable de máquinas** por cada día y turno.
  - **Numeración automática de los días** según el mes y año seleccionados; las semanas arrancan en lunes y el número de semanas se ajusta al mes (4, 5 o 6).
  - Pie con las cuatro firmas del formato: Planeación, Jefe de producción, Gerente de operaciones y Jefe de Mantenimiento.
  - Exportación a Excel, edición y eliminación del programa.
- Nueva colección `DB.preventivos` en el modelo de datos, sincronizada con Firebase.

### Notas
- Las asignaciones se guardan por fecha y turno, así que cambiar de mes o año no arrastra datos de otro periodo.
- Solo se ofrecen máquinas activas del catálogo.
- El campo *Actualizado* del encabezado muestra la fecha del último guardado; código, revisión y fecha de creación son fijos.

---

## [1.5.1] — 2026-08-02

### Agregado
- **SPEC-016:** Copiar y pegar turnos en el rol de turnos, para agilizar la captura cuando una persona repite el mismo horario.
  - Botón **Copiar** en cada celda con turno asignado.
  - Botón **Pegar** en cualquier celda mientras haya algo copiado.
  - Botón **Pegar fila**, que aplica el turno copiado a **todos los días del periodo** de esa persona (con confirmación).
  - Botón **Limpiar fila**, que borra los turnos de esa persona en el periodo.
  - Barra indicadora que muestra el turno copiado, con opción de cancelar.

### Notas
- El portapapeles copia también las horas del **turno libre**.
- Se guarda una copia independiente, así que editar la celda origen no altera las celdas pegadas.
- El portapapeles no se persiste: vive solo durante la edición.

---

## [1.5.0] — 2026-08-01

### Agregado
- **SPEC-016: Módulo de Turnos.** Nueva pestaña **"Turnos"** en la barra del supervisor, entre Técnicos y Alertas.
  - Permite crear **roles de turnos** por periodo: semanal (7 días), quincenal (14 días) o mensual (mes completo).
  - Cuadrícula con una fila por persona activa de Mantenimiento y una columna por día, con desplazamiento horizontal y columna de personal fija.
  - **Catálogo de 7 turnos:** 06:00–14:00, 14:00–21:30, 21:30–06:00, 06:00–18:00, 18:00–06:00, 08:00–18:00 y horario libre con captura manual de entrada y salida.
  - Celda vacía = descanso.
  - Exportación del rol a Excel, edición y eliminación.
- Nueva colección `DB.turnos` en el modelo de datos, sincronizada con Firebase.

### Notas
- El módulo es de **planeación**: no altera el campo `turno` del catálogo de personal ni la función `turnoActual()`, que sigue calculando el turno por la hora del sistema al tomar una OT.
- Las horas del turno libre se validan en formato HH:MM de 24 horas.

---

## [1.4.0] — 2026-07-31

### Agregado
- **SPEC-015:** Los tipos de problema ahora dependen del **tipo de servicio** de la OT. Nueva función `getTipoFallas(tipoServicio)`.
  - **MTTO-MAQ-PROD** (sin cambios, 7 opciones): Mecánico, Eléctrico, Neumático, Electrónico, Hidráulico, Parámetros, Infraestructura.
  - **MTTO-INFRAESTRUCTURA** (8 opciones): Eléctrico, Hidráulico, Mobiliario, Pintura, Edificios, Fontanería, Alarmas, Otros.
  - **MTTO-SEGURIDAD** (9 opciones): Mecánico, Eléctrico, Neumático, Electrónico, Hidráulico, Guardas, Infraestructura, Riesgo de incendio, Riesgo de caídas.

### Corregido
- Las OT de Infraestructura y Seguridad mostraban las mismas opciones de tipo de problema que las de maquinaria de producción, que no correspondían a su naturaleza.

### Notas
- Las OT ya registradas conservan y muestran su tipo de problema original, aunque ese valor no exista en el nuevo catálogo de su tipo.
- El tipo de problema sigue siendo inmutable una vez guardado.

---

## [1.3.0] — 2026-07-30

### Cambiado
- **SPEC-011:** Las OT de **MTTO-INFRAESTRUCTURA** y **MTTO-SEGURIDAD** vuelven a notificar a **todo el personal activo del departamento de Mantenimiento**, igual que MTTO-MAQ-PROD.
- Se desactivó el enrutamiento diferenciado por puesto (Jefe, Auxiliar y Analista) introducido en 1.1.0. Decisión operativa.
- La función `getNominasByTipoServicio()` se conserva como punto único de cambio: ahora retorna todo el departamento para cualquier tipo. Si se requiere reactivar el filtrado, solo se modifica esa función.
- SPEC-009 actualizada: "Nueva OT" y "OT rechazada" ahora indican todo el departamento como destinatario.

### Notas
- Aplica a los dos eventos enrutados: creación de OT y rechazo de cierre.
- Las notificaciones dirigidas al solicitante (técnico asignado, OT concluida, OT en espera) no cambian.

---

## [1.2.0] — 2026-07-29

### Agregado
- **SPEC-012:** Botón **"Fin de mi turno"** para que el técnico cierre su participación en una OT durante el paro de fin de semana. Disponible únicamente de **sábado 21:20 a lunes 06:00**; fuera de esa ventana no se muestra. Registra `fechaSalida` en la entrada del técnico y deja la OT abierta para el siguiente turno.
- **SPEC-013:** Registro del tiempo en espera. Al suspender una OT se guarda el periodo en `ot.esperas` con hora de inicio y fin, y ese tiempo se **descuenta** del tiempo de intervención del técnico. Nueva columna "Tiempo en espera" en el reporte.
- **SPEC-014:** Nueva columna "Tiempo validación solicitante", que mide desde que Mantenimiento concluyó hasta que el solicitante validó el cierre.

### Cambiado
- El tiempo de intervención del **último técnico** ahora corta en `fechaCierreMantenimiento` en lugar de `fechaCierre`. Antes absorbía la espera de validación del solicitante, que no dependía de él.
- El corte del tiempo de intervención sigue esta prioridad: salida propia registrada (SPEC-012) → entrada del siguiente técnico (relevo continuo) → cierre de mantenimiento si es el último.
- El reporte de Excel pasa de 30 a 32 columnas.

### Notas
- La regla operativa de **relevo continuo** (el técnico no se va hasta que el del siguiente turno toma la OT) hace que el tiempo de intervención entre semana refleje la realidad sin necesidad de registrar salida.
- El tiempo total de la orden sigue midiéndose de la creación a la validación del solicitante.

---

## [1.1.0] — 2026-07-27

### Agregado
- **SPEC-011:** Enrutamiento de notificaciones push de nueva OT según el tipo de servicio.
  - Nueva función `getNominasByTipoServicio(tipo)` que determina los destinatarios del push según `ot.tipo`.
  - **MTTO-MAQ-PROD:** notifica a todo el departamento de Mantenimiento activo (comportamiento previo, sin cambios).
  - **MTTO-INFRAESTRUCTURA** y **MTTO-SEGURIDAD:** notifican únicamente a quienes tengan puesto de Jefe, Auxiliar o Analista de Mantenimiento.
  - El filtro identifica a los destinatarios **por puesto, no por número de nómina**, para que sobreviva a la rotación de personal: el reemplazo recibe las notificaciones automáticamente con solo tener el puesto correcto en el catálogo.
  - La comparación de puesto ignora mayúsculas, acentos y espacios extra.

### Cambiado
- La creación de OT ahora llama a `getNominasByTipoServicio(ot.tipo)` en lugar de `getNominasTecnicos()` directamente para decidir a quién notificar.
- SPEC-009 actualizada: la regla "Nueva OT" ahora remite a SPEC-011, y se documentó que "OT rechazada" envía notificación interna al técnico y supervisor más push enrutado por tipo de servicio (SPEC-011).

### Notas
- El filtro afecta solo la **entrega del push**, no la visibilidad de la OT: cualquier técnico sigue viendo y pudiendo tomar todas las OTs abiertas en la app.
- Solo se notifica a personal con estatus `activo` en el depto MANTENIMIENTO.

---

## [1.0.3] — 2026-06-29

### Agregado
- **Soporte completo de PWA (Progressive Web App):**
  - Archivo `manifest.json` con metadatos de la aplicación
  - Íconos personalizados de IMPREDIMEX (192x192 y 512x512)
  - Meta tags en `<head>` para soporte Android e iOS
- En Android Chrome ahora aparece la opción "Instalar app" (en lugar de solo "Agregar acceso directo")
- Una vez instalada como PWA, la app se ve sin barra de URL de Chrome (pantalla completa)
- Las notificaciones push ahora llegan correctamente en Android aunque Chrome esté cerrado

### Corregido
- Notificaciones push en Android no llegaban cuando Chrome estaba cerrado porque la app estaba instalada como acceso directo de Chrome (no como PWA real). Solución: agregar `manifest.json` y meta tags para convertir la aplicación en PWA instalable.

---

## [1.0.2] — 2026-06-28

### Corregido
- **SPEC-009:** Suscriptores marcados como "unsubscribed" en OneSignal Dashboard no se re-activaban automáticamente al volver a entrar a la app. Solución: agregar llamada explícita a `OneSignal.User.PushSubscription.optIn()` en cada login, tanto en la primera inicialización como en logins subsecuentes.

---

## [1.0.1] — 2026-06-28

### Corregido
- **SPEC-001:** Race condition en autenticación de Firebase. La app intentaba leer la base de datos antes de que `signInAnonymously()` terminara, causando `permission_denied` en dispositivos nuevos o con conexión lenta. Ahora se usa `onAuthStateChanged` para garantizar que la auth esté lista antes de iniciar los listeners.
- **SPEC-009:** Notificaciones push al solicitante no llegaban (solo funcionaba la primera notificación a técnicos). Causa: `getNominaByName(ot.solicitante)` retornaba `null` por comparaciones frágiles de nombres (espacios, acentos, mayúsculas). Solución: usar el campo `ot.nomina` directamente que ya está guardado en cada OT al crearse.

### Cambiado
- Función `notifyPush()` en eventos "tomar OT", "concluir OT" y "OT en espera" ahora usa `ot.nomina` directamente en lugar de buscar por nombre

---

## [1.0.0] — 2026-06-27

### 🎉 Primera versión estable en producción

#### Agregado
- **Sistema completo de notificaciones push** con OneSignal + Cloudflare Workers
- **Autenticación anónima de Firebase** para reforzar seguridad
- **Reglas de seguridad reforzadas** en Firebase Realtime Database
- **Documento de especificaciones formales** (`SPECS.md`) bajo metodología SDD
- **Documento de transición** (`HANDOVER.md`) para futuros desarrolladores
- **README.md** profesional del proyecto
- **Cloudflare Worker proxy** (`mantoapp-push`) para mantener la REST API Key segura
- **Reinicio automático del contador de folio** (SPEC-002): si todas las OTs son eliminadas, el siguiente folio será `#000001`

#### Cambiado
- `notifyPush()` ahora llama al Worker de Cloudflare en lugar de OneSignal directamente
- `saveFCMToken()` ahora se invoca después del login (antes se llamaba antes y `currentUser` era null)
- `saveFCMToken()` ahora limpia los tags previos de OneSignal antes de aplicar los nuevos
- `logout()` ahora limpia los tags de OneSignal al cerrar sesión
- Service Worker path en OneSignal: ahora usa ruta absoluta `/Mantenimiento-Impredimex/OneSignalSDKWorker.js`

#### Eliminado
- Archivo `firebase-messaging-sw.js` (ya no se usaba, interfería con el Service Worker de OneSignal)
- REST API key de OneSignal eliminada del frontend (ahora vive solo en Cloudflare Worker)

#### Seguridad
- 🔒 La REST API key de OneSignal ya no está expuesta en el HTML público
- 🔒 Reglas de Firebase ahora requieren autenticación (`auth != null`)
- 🔒 Agregado índice en Firebase para campos `status` y `folio` (mejora rendimiento)

---

## [0.9.0] — 2026-06-26

### Versión pre-release con notificaciones funcionando

#### Agregado
- Integración inicial de OneSignal Web SDK v16
- Web Configuration de OneSignal completada
- Tags por nómina y rol al hacer login

#### Conocidos en esta versión
- ⚠️ Notificaciones bloqueadas por CORS (resuelto en 1.0.0 con Cloudflare Worker)
- ⚠️ API key expuesta en frontend (resuelto en 1.0.0)

---

## [0.8.0] — 2026-06-25

### Refinamiento de UI y panel supervisor

#### Agregado
- Panel de supervisor con 4 KPIs (abiertas, proceso, espera, por validar)
- Detalle por técnico con historial de OTs
- Tiempos promedio de respuesta calculados
- Exportación a Excel desde panel supervisor

#### Cambiado
- Diseño visual unificado con azul marino `#1B3A6B`
- Topbar blanco con sombra
- Tabbar estilo WhatsApp con píldora activa
- Iconos de logout en todas las pestañas

---

## [0.7.0] — 2026-06-24

### Catálogos administrativos

#### Agregado
- Hub de administrador con módulos: Personal, Tipo de servicio, Naves, Máquinas, Infraestructura
- Catálogo de tipos de servicio (3 tipos)
- Catálogo de naves (4 naves: A1, A2, B16, B17)
- Catálogo de máquinas (48 equipos)
- Catálogo de infraestructura (53 áreas)
- CRUD completo para todos los catálogos

---

## [0.6.0] — 2026-06-23

### Flujo multi-técnico

#### Agregado
- Soporte para múltiples técnicos asignados a la misma OT
- Cada técnico requiere confirmación independiente del solicitante
- Botón "Técnico en máquina" por cada técnico asignado

#### Cambiado
- Tipo de problema ahora es inmutable una vez guardado
- 7 opciones fijas de tipo de problema

---

## [0.5.0] — 2026-06-22

### Flujo de conclusión y validación

#### Agregado
- Modal de "error operativo" al concluir OT
- Validación de cierre por solicitante
- Alerta visual cuando hay error operativo reportado
- Botón de rechazar cierre (regresa la OT al pool disponible)
- Notificaciones internas al solicitante al concluir

---

## [0.4.0] — 2026-06-20

### Tipos de servicio especiales

#### Agregado
- MTTO-SEGURIDAD con 4 casillas de tipo de riesgo (en lugar de equipo)
- Validación específica para tipo de servicio de seguridad

---

## [0.3.0] — 2026-06-18

### Sincronización en tiempo real

#### Agregado
- Listeners de Firebase para sincronización en tiempo real
- Indicador visual de estado de conexión
- Cambios instantáneos visibles para todos los usuarios

---

## [0.2.0] — 2026-06-15

### Estructura básica de 4 roles

#### Agregado
- Sistema de login con nómina y contraseña
- 4 roles diferenciados (solicitante, técnico, supervisor, admin)
- Pantallas iniciales por rol
- Catálogo inicial de personal

---

## [0.1.0] — 2026-06-10

### Versión inicial del proyecto

#### Agregado
- Estructura inicial del HTML
- Configuración de Firebase Realtime Database (modo prueba)
- Repositorio en GitHub
- GitHub Pages habilitado
- Pantalla de login básica

---

## Convenciones para futuros cambios

A partir de la versión 1.0.0, este proyecto sigue **metodología SDD (Spec-Driven Development)**. Cada cambio nuevo debe:

1. ✅ Tener una entrada en `SPECS.md` antes de implementar
2. ✅ Tener una entrada en este CHANGELOG.md
3. ✅ Tener comentario en código referenciando la spec: `// SPEC-XXX: descripción`

### Tipos de cambios

- `Agregado` para funcionalidades nuevas
- `Cambiado` para cambios en funcionalidades existentes
- `Obsoleto` para funcionalidades que serán removidas pronto
- `Eliminado` para funcionalidades removidas
- `Corregido` para corrección de bugs
- `Seguridad` para cambios relacionados con seguridad

### Versionado

- **MAJOR** (X.0.0) — Cambios incompatibles con versiones previas
- **MINOR** (0.X.0) — Nuevas funcionalidades compatibles
- **PATCH** (0.0.X) — Correcciones de bugs compatibles

---

*Última actualización: 13 de agosto de 2026*
