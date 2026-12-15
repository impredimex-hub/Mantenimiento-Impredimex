# SPECS.md — MantoApp Impredimex

## Especificaciones funcionales del sistema

Este documento es la **fuente de verdad** del comportamiento de la aplicación. Cualquier cambio futuro debe partir de actualizar primero estas specs y luego implementar el código.

**Versión:** 5.0
**Fecha:** 5 de septiembre de 2026
**Metodología:** Spec-Driven Development (SDD)

> **Novedad de la v5.0 — integración con la suite Impredimex.** La identidad y la
> lista de personal dejan de vivir en esta aplicación y pasan al proyecto
> compartido `impredimex-suite`, igual que en EPP, Procesos y RRHH. Desaparecen
> las cuatro contraseñas compartidas que estaban escritas en el código. Lo que sí
> se queda aquí son los atributos operativos de Mantenimiento —turno y qué tipos
> de orden atiende cada técnico—, porque son decisiones del área y no de Recursos
> Humanos. Ver SPEC-042 a SPEC-045.

---

## Convenciones del documento

Cada spec sigue esta estructura:

- **Actor** — Quién ejecuta el flujo
- **Precondiciones** — Qué debe cumplirse antes de iniciar
- **Flujo principal** — Pasos exactos del comportamiento esperado
- **Postcondiciones** — Estado del sistema al terminar correctamente
- **Reglas de negocio** — Condiciones especiales y restricciones
- **Flujos alternativos** — Casos de error o rutas opcionales

---

# SPEC-001 — Autenticación de usuario

**Estado:** implementado — reescrita por completo en la v5.0

### Actor
Persona con cuenta en la suite y acceso concedido a esta aplicación.

### Precondiciones
- La persona existe en la colección `colaboradores` del proyecto
  **impredimex-suite**, con `estatus` en `ACTIVO`
- Su campo `apps` incluye el valor `manto`
- Tiene cuenta en Firebase Auth del proyecto suite, con identificador
  `<noNomina>@impredimex.local`

### Flujo principal
1. Sistema muestra la pantalla de acceso con dos campos: número de nómina y clave
2. Usuario escribe su nómina y su clave
3. Sistema arma el identificador `<nómina>@impredimex.local` y llama a
   `signInWithEmailAndPassword` contra Auth del proyecto suite
4. Sistema lee el documento `colaboradores/<nómina>`
5. Sistema valida que `estatus` sea `ACTIVO` y que `apps` incluya `manto`
6. Sistema toma el papel de `roles.manto`
7. Sistema lee los atributos operativos de esa nómina en su propio proyecto
   (turno y tipos de orden que atiende), según la SPEC-043
8. Sistema pide al servicio `mantoapp-push` una credencial de la base de
   Mantenimiento con su nómina y su papel, y entra con ella (SPEC-061)
9. Sistema etiqueta el dispositivo en OneSignal con `nomina`, `role` y `nombre`
10. Sistema navega a la pantalla principal del papel correspondiente

### Postcondiciones
- `currentUser` contiene nómina, nombre, puesto y departamento tomados de la
  suite, y el papel tomado de `roles.manto`
- La sesión sobrevive al recargar y al cerrar el navegador
- El dispositivo está etiquetado en OneSignal, con los tags previos limpiados

### Reglas de negocio
- **Nunca hay contraseñas ni PIN en el código.** Desaparecen las cuatro claves
  compartidas de la v4, una por papel, que estaban escritas en un repositorio
  público y permitían que cualquiera entrara con el papel que quisiera
  escribiendo la nómina de otro.
- **El dominio `@impredimex.local` no existe de verdad.** Solo forma un
  identificador único; Firebase no envía correos ni lo verifica.
- **Tener cuenta no da acceso.** Lo da estar en `apps`. Una persona con cuenta
  para EPP no entra aquí salvo que se le agregue `manto`.
- **Ausencia de papel equivale a `solicitante`**, el más bajo. Nunca se concede
  privilegio por omisión.
- **Los cambios de papel surten efecto al siguiente inicio de sesión**, porque
  el papel se lee una vez al entrar.
- **Una persona en `BAJA` no entra a ninguna aplicación de la suite.** Darla de
  baja en RRHH la deja fuera de Mantenimiento, EPP y Procesos a la vez.
- **No hay autoservicio de recuperación.** Un administrador restablece la clave
  desde la consola de Firebase.

### Flujos alternativos
- **Nómina o clave incorrecta:** mensaje genérico, sin distinguir cuál falló
- **`estatus` es `BAJA`:** se rechaza el acceso y se cierra la sesión
- **`apps` no incluye `manto`:** se rechaza el acceso y se cierra la sesión
- **Sin conexión:** no se puede iniciar sesión, porque la identidad se verifica
  contra la suite. Una sesión ya abierta sigue operando con los datos en caché y
  sincroniza al recuperar la conexión

---

# SPEC-002 — Crear Orden de Trabajo

### Actor
Usuario con rol **solicitante**.

### Precondiciones
- Usuario autenticado como solicitante
- Catálogos cargados: tipos de servicio, naves, máquinas, infraestructura
- Conexión a Firebase activa

### Flujo principal
1. Usuario presiona el botón flotante "+" en la pantalla "Mis solicitudes"
2. Sistema muestra formulario con los campos:
   - **Descripción** (texto libre, obligatorio)
   - **Prioridad** (Normal | Urgente | Máquina parada — obligatorio)
   - **Tipo de servicio** (select dinámico desde catálogo)
   - **Nave** (select dinámico — depende del tipo de servicio seleccionado)
   - **Equipo o área** (select dinámico — depende de la nave)
3. Si el tipo de servicio es **MTTO-SEGURIDAD**, el campo "Equipo" se reemplaza por 4 casillas de tipo de riesgo
4. Usuario llena el formulario y presiona "Crear"
5. Sistema valida que todos los campos obligatorios estén completos
6. Sistema verifica si `DB.ots` está vacío y, si lo está, reinicia `folioSig` a 1
7. Sistema genera un folio incremental con formato `#000001` (6 dígitos con ceros a la izquierda)
8. Sistema incrementa `folioSig` en 1
9. Sistema crea la OT con `status = "abierto"` y los datos del solicitante
10. Sistema escribe la OT en Firebase
11. Sistema dispara notificación push a todos los técnicos del depto MANTENIMIENTO
12. Sistema cierra el formulario y regresa a "Mis solicitudes"
13. La nueva OT aparece en la lista del solicitante y en la lista de técnicos disponibles

### Postcondiciones
- Nueva OT creada con folio único e incremental
- OT visible para el solicitante en "Mis solicitudes"
- OT visible para todos los técnicos en "Mis órdenes" como disponible
- Todos los técnicos activos del depto MANTENIMIENTO recibieron notificación push

### Reglas de negocio
- **No hay límite** de OTs abiertas por solicitante
- **Folio único e incremental:** nunca se reutilizan folios
- **Reinicio de folio:** si todas las OTs son eliminadas, el contador vuelve a 1
- **Folio se mantiene** si solo se eliminan algunas OTs
- Los selects son dependientes: el catálogo de equipos se filtra por nave seleccionada
- El tipo de servicio MTTO-SEGURIDAD tiene comportamiento especial (4 casillas de riesgo en lugar de equipo)

### Flujos alternativos
- **Campos incompletos:** Sistema muestra alerta indicando qué campos faltan
- **Sin conexión:** Sistema permite crear la OT localmente; se sincroniza con Firebase al recuperar conexión

---

# SPEC-003 — Tomar Orden de Trabajo

### Actor
Usuario con rol **técnico**.

### Precondiciones
- Técnico autenticado
- OT existe en `DB.ots` con `status = "abierto"` o `status = "proceso"` (multi-técnico)
- El técnico no ha tomado previamente esta OT

### Flujo principal
1. Técnico ve la OT en su lista de "Mis órdenes" (sección de OTs disponibles)
2. Técnico presiona el botón "Tomar OT"
3. Sistema agrega al técnico actual al array `tecnicos` de la OT
4. Sistema cambia el `status` de la OT a `"proceso"` (si era `"abierto"`)
5. Sistema escribe el cambio en Firebase
6. Sistema dispara notificación push al solicitante con mensaje "Técnico asignado"
7. Sistema muestra al técnico la pantalla de espera de confirmación del solicitante
8. El técnico NO puede iniciar actividades hasta que el solicitante confirme "Técnico en máquina"

### Postcondiciones
- Técnico agregado al array `tecnicos` de la OT
- Status de la OT actualizado a `"proceso"`
- Solicitante notificado vía push
- OT marcada como "En espera de confirmación" para el técnico que la tomó

### Reglas de negocio
- **Múltiples técnicos pueden tomar la misma OT** (multi-técnico)
- Cada técnico que toma la OT necesita su propia confirmación del solicitante por separado
- Un técnico que ya tomó la OT no puede volver a tomarla
- La OT sigue visible en el panel de técnicos disponibles aunque ya tenga uno o más asignados

### Flujos alternativos
- **OT ya cerrada:** Sistema oculta el botón "Tomar OT" y muestra el status actual
- **Técnico ya asignado:** Sistema muestra estado "En proceso" en lugar del botón

---

# SPEC-004 — Confirmar "Técnico en máquina"

### Actor
Usuario con rol **solicitante** (creador de la OT).

### Precondiciones
- OT existe con `status = "proceso"`
- Al menos un técnico ha tomado la OT (array `tecnicos` no vacío)
- El solicitante es el creador de la OT

### Flujo principal
1. Solicitante ve la OT en "Mis solicitudes" con el técnico ya asignado
2. Por cada técnico asignado aparece un botón "Confirmar [Nombre del técnico] en máquina"
3. Solicitante presiona el botón cuando físicamente verifica que el técnico está atendiendo
4. Sistema marca al técnico como confirmado (`confirmado = true` en su entrada del array)
5. Sistema escribe el cambio en Firebase
6. Sistema notifica al técnico que ya puede iniciar actividades
7. El técnico puede ahora acceder a la pantalla de tipo de problema y actividades

### Postcondiciones
- Técnico marcado como confirmado en la OT
- Técnico habilitado para registrar tipo de problema, actividades y refacciones

### Reglas de negocio
- **Cada técnico requiere confirmación independiente** del solicitante
- El solicitante puede confirmar a un técnico sin haber confirmado a otro
- Una vez confirmado, no se puede revertir

---

# SPEC-005 — Registrar actividades y refacciones

### Actor
Usuario con rol **técnico**, previamente confirmado en máquina por el solicitante.

### Precondiciones
- OT con `status = "proceso"`
- Técnico actual está en el array `tecnicos` con `confirmado = true`
- Técnico ha seleccionado un tipo de problema (paso previo)

### Flujo principal
1. Técnico accede a la pantalla de detalles de la OT
2. Sistema muestra dos secciones: **Actividades** y **Refacciones**
3. Técnico puede:
   - Agregar una actividad con descripción y fecha/hora
   - Agregar una refacción con descripción y cantidad
   - Eliminar actividades o refacciones que él mismo agregó
4. Cada cambio se guarda automáticamente en Firebase
5. El solicitante y otros técnicos ven los cambios en tiempo real

### Postcondiciones
- Actividades y refacciones registradas en la OT
- Cambios visibles para todos los usuarios con acceso a la OT

### Reglas de negocio
- **Tipo de problema es inmutable** una vez guardado (solo se puede seleccionar una vez por técnico)
- Las 7 opciones de tipo de problema son: Mecánico, Eléctrico, Neumático, Electrónico, Hidráulico, Parámetros, Infraestructura
- Cada técnico puede agregar sus propias actividades y refacciones
- Un técnico no puede eliminar las actividades/refacciones de otro técnico

---

# SPEC-006 — Concluir Orden de Trabajo

### Actor
Usuario con rol **técnico**, asignado a la OT.

### Precondiciones
- OT con `status = "proceso"`
- Técnico confirmado en máquina
- Tipo de problema seleccionado
- Al menos una actividad registrada

### Flujo principal
1. Técnico presiona el botón "Concluir OT"
2. Sistema muestra modal preguntando: **"¿La falla fue por error operativo?"** (Sí / No)
3. Técnico selecciona la respuesta
4. Sistema marca la OT con:
   - `status = "validar"`
   - `errorOperativo = true | false`
   - `fechaConclusion` (timestamp actual)
5. Sistema escribe el cambio en Firebase
6. Sistema dispara notificación push al solicitante con mensaje "OT concluida — lista para validar"

### Postcondiciones
- OT con status `"validar"` esperando confirmación del solicitante
- Solicitante notificado para validar

### Reglas de negocio
- Si hay múltiples técnicos asignados, cualquiera puede concluir
- El campo `errorOperativo` se usa para alertar al solicitante en la validación

---

# SPEC-007 — Validar cierre de Orden de Trabajo

### Actor
Usuario con rol **solicitante** (creador de la OT).

### Precondiciones
- OT con `status = "validar"`
- Solicitante es el creador

### Flujo principal
1. Solicitante ve la OT en su lista con estado "Por validar"
2. Sistema muestra detalle completo: técnicos, tipo de problema, actividades, refacciones
3. Si `errorOperativo = true`, sistema muestra **alerta visible** indicando que fue reportado como error operativo
4. Solicitante elige una opción:
   - **Validar y cerrar** → cambia `status = "cerrado"`, registra `fechaCierre`
   - **Rechazar** → cambia `status = "abierto"`, limpia el array `tecnicos`, regresa la OT al pool disponible
5. Sistema escribe el cambio en Firebase
6. Si fue rechazada, sistema dispara notificación push a todos los técnicos

### Postcondiciones
- **Si validó:** OT con status `"cerrado"` con timestamp de cierre
- **Si rechazó:** OT regresa al estado `"abierto"` y vuelve a estar disponible para que cualquier técnico la tome; también es visible en el panel de supervisor

### Reglas de negocio
- Cuando se rechaza, **se limpia el array de técnicos** para que la OT esté disponible nuevamente
- La OT rechazada sigue conservando su folio y descripción original
- La alerta de error operativo solo aparece si el técnico marcó `errorOperativo = true`
- Después de cerrar, la OT no puede volver a editarse

---

# SPEC-008 — Suspender OT en espera

### Actor
Usuario con rol **técnico**, asignado a la OT.

### Precondiciones
- OT con `status = "proceso"`
- Técnico confirmado en máquina

### Flujo principal
1. Técnico presiona el botón "Poner en espera"
2. Sistema muestra modal pidiendo motivo de la espera (texto libre)
3. Técnico ingresa motivo y confirma
4. Sistema marca la OT con:
   - `status = "espera"`
   - `motivoEspera` = texto ingresado
   - `fechaEspera` (timestamp)
5. Sistema escribe el cambio en Firebase
6. Sistema dispara notificación push al solicitante con el motivo

### Postcondiciones
- OT con status `"espera"` y motivo registrado
- Solicitante notificado vía push con el motivo

### Reglas de negocio
- La OT en espera puede ser reactivada por el técnico (regresa a `"proceso"`)
- El motivo es obligatorio y queda en el historial de la OT

---

# SPEC-009 — Sistema de notificaciones push

### Actor
Sistema (automático, no requiere acción del usuario).

### Precondiciones
- OneSignal SDK cargado en el navegador
- Service Worker `OneSignalSDKWorker.js` registrado
- Usuario autenticado con tags aplicados (nomina, role, nombre)
- Cloudflare Worker `mantoapp-push` activo

### Flujo principal
1. Sistema detecta un evento que requiere notificar (creación de OT, toma de OT, conclusión, etc.)
2. Sistema construye payload con destinatarios (nóminas) + título + mensaje
3. Sistema invoca la función `notifyPush(toNominas, title, body)`
4. Frontend envía POST al Cloudflare Worker
5. Worker reenvía la petición a OneSignal REST API con la API key oculta
6. OneSignal procesa la petición y entrega la push a los dispositivos suscritos con esos tags

### Postcondiciones
- Notificación entregada a los dispositivos cuyos tags coinciden con las nóminas destinatarias
- Push aparece en el dispositivo aunque la app esté cerrada

### Reglas de negocio
- **Tags de suscripción:** cada dispositivo se etiqueta con `nomina`, `role` y `nombre` al hacer login
- **Limpieza de tags:** al cambiar de usuario o hacer logout, los tags anteriores se eliminan
- **Filtrado por nómina:** las notificaciones se envían a nóminas específicas, no a todos
- **Identificación del solicitante:** las notificaciones dirigidas al solicitante usan el campo `ot.nomina` directamente (guardado al crear la OT), NO se busca por nombre con `getNominaByName()` porque las comparaciones por nombre son frágiles (espacios, mayúsculas, acentos)
- **Re-suscripción forzada:** en cada login, la app llama a `OneSignal.User.PushSubscription.optIn()` para reactivar automáticamente cualquier suscriptor que haya sido marcado como "unsubscribed" en OneSignal Dashboard
- **API key segura:** la REST API Key de OneSignal NUNCA se expone en el frontend; vive solo en Cloudflare Worker
- **Eventos que disparan push:**
  - Nueva OT → a todo el personal activo del depto MANTENIMIENTO (ver SPEC-011)
  - Técnico toma OT → al solicitante
  - OT concluida → al solicitante
  - OT en espera → al solicitante con motivo
  - OT rechazada (cierre rechazado por solicitante) → notificación interna al técnico y supervisor, y push a todo el depto MANTENIMIENTO (ver SPEC-011)

### Flujos alternativos
- **Permiso de notificaciones denegado:** El sistema sigue funcionando pero el usuario no recibe push (solo ve cambios al abrir la app)
- **Worker de Cloudflare caído:** El frontend ignora el error y la app sigue funcionando normalmente
- **OneSignal rechaza la petición:** Error se loguea en consola pero no se muestra al usuario final

---

# SPEC-010 — Gestión de catálogos (Administrador)

### Actor
Usuario con rol **admin**.

### Precondiciones
- Usuario autenticado como admin

### Flujo principal
1. Admin accede al hub principal con módulos: Personal de mantenimiento, Tipos de servicio, Naves, Máquinas, Infraestructura, Vistas de otros roles
2. Admin selecciona un catálogo
3. Sistema muestra listado con opción de agregar, editar o eliminar
4. Admin realiza la operación
5. Sistema valida y escribe el cambio en Firebase
6. Todos los usuarios conectados ven el cambio en tiempo real

### Postcondiciones
- Catálogo actualizado en Firebase
- Cambios reflejados inmediatamente en todas las sesiones activas

### Reglas de negocio
- **El personal ya no se administra aquí.** Altas, bajas, nombres, puestos y
  departamentos vienen de `colaboradores` en la suite y solo RRHH los escribe.
  El módulo "Personal de mantenimiento" pasa a editar únicamente los atributos
  operativos de la SPEC-043: turno y qué tipos de orden atiende cada quien.
  Los papeles se asignan en la suite, en `roles.manto`.
- **Tipos de servicio:** 3 tipos fijos por ahora (MAQ-PROD, INFRAESTRUCTURA, SEGURIDAD)
- **Naves:** 4 naves fijas (A1, A2, B16, B17)
- **Máquinas:** agrupadas por nave; cada nave tiene su catálogo independiente
- **Infraestructura:** agrupadas por nave; cada nave tiene sus áreas
- Las modificaciones de catálogo afectan solo a OTs nuevas (no a OTs ya creadas)

---

# SPEC-011 — Destinatarios de las notificaciones por tipo de servicio

### Actor
Sistema (automático).

### Precondiciones
- Se crea una OT (SPEC-002) o el solicitante rechaza un cierre (SPEC-007)
- El catálogo `DB.personal` está cargado

### Flujo principal
1. El sistema invoca `getNominasByTipoServicio(ot.tipo)`
2. La función retorna **todas las nóminas activas del departamento MANTENIMIENTO**, sin distinguir el tipo de servicio
3. Se invoca `notifyPush()` con esa lista (ver SPEC-009)

### Reglas de negocio
- **Todos los tipos de servicio notifican a todo el departamento:** MTTO-MAQ-PROD, MTTO-INFRAESTRUCTURA y MTTO-SEGURIDAD tienen los mismos destinatarios
- **Filtro por estatus y depto:** solo se notifica a quienes estén `activo` y en depto `MANTENIMIENTO`
- **Aplica a la creación y al rechazo de cierre.** Las notificaciones dirigidas al solicitante (técnico asignado, OT concluida, OT en espera) no se ven afectadas por esta spec

### Historial de esta spec
- **v1.1.0:** se introdujo enrutamiento diferenciado — Infraestructura y Seguridad notificaban solo a Jefe, Auxiliar y Analista de Mantenimiento (filtrado por puesto)
- **v1.3.0:** se desactivó el enrutamiento diferenciado por decisión operativa. Todos los tipos notifican a todo el departamento. La función `getNominasByTipoServicio()` se conserva como punto único de cambio por si se requiere reactivar

---

# SPEC-012 — (Sustituida por SPEC-035)

> Esta especificación quedó reemplazada por **SPEC-035 — Pausa de fin de semana**, que cubre el mismo escenario con un botón flotante más visible y reactivación automática. Se conserva este encabezado como referencia histórica; ver SPEC-035 para el comportamiento vigente.

---

# SPEC-012 (histórico) — Fin de turno del técnico (paro de fin de semana)

### Actor
Técnico de mantenimiento.

### Contexto
Entre semana aplica la **regla de relevo continuo**: el técnico no abandona la OT hasta que el técnico del siguiente turno la toma. Por eso el corte de su tiempo es la entrada del relevo y no se necesita registrar salida.

En el paro de fin de semana no hay relevo, así que el técnico necesita cerrar su participación explícitamente para que no se le siga contando el tiempo.

### Precondiciones
- El técnico tiene una participación abierta en la OT (una entrada en `ot.tecnicos` sin `fechaSalida`)
- La fecha/hora actual está dentro de la ventana de paro

### Ventana de disponibilidad
El botón **"Fin de mi turno"** solo se muestra:
- **Sábado** desde las **21:20**
- **Domingo** completo
- **Lunes** hasta las **06:00**

Fuera de esa ventana el botón no aparece, y la función lo revalida por si se invoca de otro modo.

### Flujo principal
1. El técnico abre la OT y pulsa **"Fin de mi turno"**
2. El sistema pide confirmación
3. Se registra `fechaSalida` en su entrada de `ot.tecnicos`
4. Se cierra cualquier periodo de espera abierto (ver SPEC-013)
5. Se agrega comentario en la OT y notificación interna al supervisor

### Postcondiciones
- El tiempo de intervención del técnico deja de correr en ese instante
- **La OT permanece abierta** y disponible para el siguiente turno
- El técnico puede volver a tomarla después (genera una nueva entrada)

### Reglas de negocio
- No cambia el estatus de la OT
- Si el técnico tiene varias participaciones, se cierra la más reciente abierta
- El corte por `fechaSalida` tiene **prioridad** sobre cualquier otro criterio al calcular su tiempo

---

# SPEC-013 — Registro y descuento del tiempo en espera

### Actor
Sistema (automático).

### Motivación
El tiempo que una OT pasa suspendida (falta de refacción, sin tiempo, etc.) no es tiempo de trabajo del técnico y no debe cargársele.

### Flujo principal
1. Al poner la OT en espera (SPEC-008) se agrega un registro a `ot.esperas`:
   `{inicio, fin: null, motivo, tecnico, nomina}`
2. Al reanudar la OT registrando una actividad, se cierra el periodo (`fin`)
3. Al calcular el tiempo de un técnico, se descuentan los segundos de espera que caen dentro de su ventana

### Postcondiciones
- El tiempo de intervención reportado es **neto de esperas**
- El tiempo en espera se reporta en su **propia columna**

### Reglas de negocio
- Se calcula por intersección de rangos: solo se descuenta la parte de la espera que cae dentro de la ventana del técnico
- Una espera abierta (sin `fin`) se considera vigente hasta el corte de esa ventana
- El resultado nunca es negativo
- El "Fin de mi turno" (SPEC-012) también cierra la espera abierta

---

# SPEC-014 — Separación del tiempo de validación del solicitante

### Actor
Sistema (automático).

### Motivación
Antes, el tiempo del último técnico corría hasta que el **solicitante** validaba el cierre, cargándole una espera que no dependía de él.

### Flujo principal
1. El técnico concluye la OT → se guarda `fechaCierreMantenimiento`
2. El solicitante valida → se guarda `fechaCierre`
3. El tiempo de intervención del último técnico corta en `fechaCierreMantenimiento`
4. La diferencia entre ambos se reporta como **tiempo de validación del solicitante**

### Postcondiciones
- El técnico ya no absorbe la espera de validación
- Se obtiene un indicador de qué tan rápido validan los solicitantes

### Reglas de negocio
- La columna de validación solo se llena en la fila del **último técnico**
- Si no existe `fechaCierreMantenimiento`, se usa la última actividad con avance 100% (retrocompatibilidad)
- El tiempo total de la orden **sigue midiendo** de `fechaAlta` a `fechaCierre`

---

# SPEC-015 — Tipos de problema según el tipo de servicio

### Actor
Técnico de mantenimiento (al seleccionar el tipo de problema, Paso 2).

### Precondiciones
- La OT fue tomada y el solicitante confirmó la presencia del técnico
- La OT aún no tiene `tipoProblema` definido

### Flujo principal
1. El sistema invoca `getTipoFallas(ot.tipo)`
2. Se pintan como chips únicamente las opciones correspondientes al tipo de servicio de la OT
3. El técnico selecciona una y confirma

### Catálogos por tipo de servicio

**MTTO-MAQ-PROD** (7 opciones)
Mecánico · Eléctrico · Neumático · Electrónico · Hidráulico · Parámetros · Infraestructura

**MTTO-INFRAESTRUCTURA** (8 opciones)
Eléctrico · Hidráulico · Mobiliario · Pintura · Edificios · Fontanería · Alarmas · Otros

**MTTO-SEGURIDAD** (9 opciones)
Mecánico · Eléctrico · Neumático · Electrónico · Hidráulico · Guardas · Infraestructura · Riesgo de incendio · Riesgo de caídas

### Postcondiciones
- `ot.tipoProblema` guarda el texto seleccionado
- El valor sigue siendo **inmutable** una vez guardado (SPEC-003)

### Reglas de negocio
- Si el tipo de servicio no coincide con ninguno de los tres, se usa el catálogo de MTTO-MAQ-PROD como respaldo
- No hay validación contra el catálogo al guardar: se almacena el texto del chip seleccionado
- **Retrocompatibilidad:** las OT antiguas conservan y muestran su `tipoProblema` original aunque ese valor ya no exista en el catálogo de su tipo, porque la vista de solo lectura muestra el texto guardado
- El catálogo se define en la función `getTipoFallas()`, punto único de cambio

---

# SPEC-016 — Módulo de Turnos (rol de turnos del personal)

### Actor
Supervisor / Jefe de Mantenimiento (papel `supervisor`).

### Ubicación
Pestaña **"Turnos"** en la barra inferior del supervisor, entre **Técnicos** y **Alertas**.

### Precondiciones
- Existe personal activo en el departamento MANTENIMIENTO

### Flujo principal
1. El supervisor entra a **Turnos** y ve la lista de roles existentes
2. Pulsa **"+ Nuevo rol de turnos"**
3. Captura nombre, periodo (semanal / quincenal / mensual) y fecha de inicio
4. El sistema genera la cuadrícula: una fila por persona activa de Mantenimiento, una columna por día del periodo
5. Asigna un turno por celda desde el catálogo
6. Guarda el rol

### Catálogo de turnos

| Clave | Horario |
|---|---|
| `T1`  | 06:00 – 14:00 |
| `T2`  | 14:00 – 21:30 |
| `T3`  | 21:30 – 06:00 |
| `D12` | 06:00 – 18:00 |
| `N12` | 18:00 – 06:00 |
| `G8`  | 08:00 – 18:00 |
| `LIB` | Horario libre (el supervisor captura entrada y salida manualmente) |

Una celda **vacía** significa descanso / sin turno asignado.

### Periodos

| Periodo | Días |
|---|---|
| Semanal | 7 |
| Quincenal | 14 |
| Mensual | Los días naturales del mes de la fecha de inicio (28–31) |

Los días se generan a partir de la fecha de inicio y pueden cruzar de mes.

### Postcondiciones
- El rol se guarda en `DB.turnos` y se sincroniza a Firebase
- El rol puede consultarse, editarse, exportarse a Excel o eliminarse

### Copiar y pegar turnos
Para agilizar la captura cuando una persona repite el mismo horario:

1. En una celda con turno asignado, pulsar **Copiar**
2. Aparece una barra indicando qué turno está copiado
3. El turno puede pegarse:
   - En una celda concreta, con **Pegar**
   - En **todos los días del periodo** de esa persona, con **Pegar fila** (pide confirmación)
4. **Cancelar** vacía el portapapeles

Cada fila tiene además **Limpiar fila**, que borra todos los turnos de esa persona en el periodo.

El portapapeles guarda una **copia independiente** de la asignación, incluidas las horas del turno libre, de modo que modificar la celda origen no afecta a las pegadas.

### Reglas de negocio
- Se listan **todas las personas activas** del depto MANTENIMIENTO, sin importar su rol en la app
- El portapapeles vive solo durante la sesión de edición; no se guarda en la base de datos
- El nombre del rol y la fecha de inicio son **obligatorios** al guardar
- Al elegir `LIB` se piden las horas de entrada y salida, validadas en formato **HH:MM** (24 h)
- Cambiar el periodo o la fecha de inicio **regenera la cuadrícula** conservando las asignaciones de las fechas que sigan dentro del rango
- Los domingos se resaltan en el encabezado
- La exportación a Excel genera una hoja con una fila por persona y una columna por día

### Notas de integración
- Este módulo es **informativo y de planeación**: no modifica el campo `turno` del catálogo de personal ni la función `turnoActual()`, que sigue derivando el turno de la hora del sistema al tomar una OT
- Si en el futuro se desea que el rol determine el turno registrado en las OT, el punto de integración sería `turnoActual()`

---

# SPEC-017 — Módulo Preventivo (programa mensual de mantenimiento)

### Actor
Supervisor / Jefe de Mantenimiento (papel `supervisor`).

### Ubicación
Pestaña **"Preventivo"** en la barra inferior del supervisor, entre **Turnos** y **Alertas**.

### Documento que reproduce
Formato controlado **F20-PR-MA-01, Rev. C** — "Programa mensual de mantenimiento preventivo".
Creado: 02/12/2016. Actualizado: 03/09/2026.

El documento se presenta **sin colores de fondo ni texto de color**, en blanco y negro, como el formato impreso. Los tres renglones del recuadro de control (Código, Creado y Actualizado) se construyen con una tabla anidada para que midan **exactamente la misma altura**.

Las columnas de los siete días tienen **el mismo ancho** entre sí, fijado con `table-layout:fixed` y un `colgroup` explícito. Las firmas del pie se alinean con el ancho del calendario, repartidas en cuatro columnas iguales.

### Flujo principal
1. El supervisor entra a **Preventivo** y ve la lista de programas capturados
2. Pulsa **"+ Nuevo programa mensual"**
3. Selecciona **mes** y **año** en las listas desplegables del encabezado
4. El sistema construye la cuadrícula del mes y **numera los días automáticamente**
5. Asigna una máquina por cada día y turno desde las listas desplegables
6. Guarda el programa

### Estructura de la cuadrícula
- Columnas: **TURNO** + los siete días (Lunes a Domingo), cada uno con dos subcolumnas: **máquina** y **número de día**
- Cada semana ocupa **tres filas**, una por turno (1, 2 y 3)
- El número de día se calcula del mes y año seleccionados, y ocupa las tres filas de turno de ese día
- Las semanas arrancan en **lunes**; las posiciones fuera del mes quedan vacías
- El número de semanas se ajusta al mes: **4, 5 o 6** según corresponda

### Celdas y su contenido

| Celda | Contenido |
|---|---|
| Mes | Lista desplegable con los doce meses |
| Año | Lista desplegable, del año actual −3 al +3 |
| Máquina | Lista desplegable con las máquinas **activas** del catálogo |
| Número de día | Calculado automáticamente; no editable |
| Código, Creado, Actualizado | Fijos del formato; no editables |

### Exportación a PDF
El botón **Exportar a PDF** abre una ventana de impresión con el documento ya formateado y sin controles de captura: las listas desplegables se sustituyen por el **nombre de la máquina en texto**.

La hoja se configura con `@page{size: letter landscape}`, es decir **carta horizontal**, con márgenes de 8 mm. El usuario elige *Guardar como PDF* en el diálogo del navegador.

Si el navegador bloquea la ventana emergente, se avisa al usuario para que la permita.

### Presentación en pantalla
- El calendario y los botones comparten un contenedor del **80 % del ancho**, centrado, de modo que ambos quedan alineados
- La tabla usa anchos en **porcentaje** (3.22 % la columna de turno y el número de día, 10.606 % la de máquina), por lo que se expande al contenedor conservando columnas idénticas
- Se conserva un ancho mínimo de 900 px con desplazamiento horizontal en pantallas chicas

### Postcondiciones
- El programa se guarda en `DB.preventivos` y se sincroniza a Firebase
- Puede consultarse, editarse, exportarse a PDF o eliminarse

### Reglas de negocio
- Las asignaciones se guardan por **fecha ISO y turno**, de modo que cambiar de mes o año no arrastra datos de otro periodo
- Solo se listan máquinas con `activo: true`
- Al guardar, si ya existe un programa del mismo mes y año, se pide confirmación
- El pie del documento reproduce las cuatro firmas del formato: Planeación, Jefe de producción, Gerente de operaciones y Jefe de Mantenimiento
- Código, revisión y fecha de creación son **fijos**; no se editan desde la app

---

# SPEC-018 — Sincronización granular con Firebase

### Actor
Sistema (automático).

### Problema que resuelve
La app escribía con `set(DB)` sobre `manto_db` y escuchaba con un único `on('value')` sobre la misma ruta. En consecuencia, **cada cambio escribía la base completa y se la reenviaba entera a todos los usuarios conectados**.

Marcar una actividad enviaba los 120 empleados, las 48 máquinas, las 53 áreas y todo el histórico de OT a cada dispositivo con la app abierta. El costo crecía en dos direcciones a la vez: la base engordaba con cada OT, y ese peso se multiplicaba por cada cambio y por cada usuario. En un escenario de 15 OT diarias con 15 usuarios, el tráfico superaba los 20 GB el primer mes, contra un límite gratuito de 10 GB.

### Escritura granular
`saveDB()` conserva su firma, de modo que ningún punto de llamada cambió. Internamente ahora:

1. Mantiene `_snap`, un mapa de ruta a JSON de lo último sincronizado
2. Al guardar, compara y arma un **update multi-ruta** con lo que realmente cambió
3. Escribe OTs y notificaciones **elemento por elemento** (`manto_db/ots/<id>`)
4. Escribe los catálogos completos, pero solo cuando cambian
5. Si nada cambió, no escribe

### Lectura granular
- Un listener `on('value')` **por cada catálogo**, en vez de uno sobre toda la base. Modificar una OT ya no vuelve a descargar personal, máquinas, infraestructura, turnos ni programas preventivos
- OTs y notificaciones usan **eventos por elemento**: `child_added`, `child_changed` y `child_removed`. Solo viaja el registro que cambió
- El re-render se agrupa con un retardo de 120 ms para no repintar por cada evento

### Formato de almacenamiento
OTs y notificaciones pasan de guardarse como arreglo (claves `0`, `1`, `2`…) a estar **indexadas por su `id`**, que es lo que permite escribir y recibir por elemento. En memoria se siguen manejando como arreglos, así que el resto del código no cambió.

La migración es **automática y única**: al detectar claves numéricas, la app reescribe la colección indexada por id.

Desde la SPEC-073 los roles de turno (`turnos`) también viajan elemento por elemento, y nada sube antes de recibir la versión de la nube.

### Unicidad de identificadores
Los ids de notificación se generaban con `Date.now()` y en varios puntos se crean dos seguidas, que podían colisionar en el mismo milisegundo. Antes esto era inocuo; al escribir por clave habría causado sobrescritura. `_asegurarIds()` garantiza unicidad antes de cada escritura.

### Archivado de OT antiguas
Desde **Perfil** del supervisor, la opción *Archivar OT cerradas antiguas* mueve las OT cerradas con más de N meses (3 por omisión) a `manto_db_archivo/ots/<id>`.

Las OT archivadas se conservan en Firebase pero dejan de cargarse en la app, lo que evita que la colección viva crezca sin límite.

### Resultados medidos

| Operación | Antes | Después |
|---|---|---|
| Cambiar una OT | 158 KB | 436 bytes |
| Nueva notificación | 158 KB | 85 bytes |
| Guardar sin cambios | 158 KB | no escribe |

Proyección con 15 OT diarias y 15 usuarios: de **126 GB al mes a 1.4 GB**, y con el archivado el consumo deja de crecer a partir del tercer mes.

---

# SPEC-019 — Reorganización del perfil de supervisor

### Actor
Supervisor / Jefe de Mantenimiento (papel `supervisor`).

### Módulos retirados
- **Alertas:** eliminado por no aportar información distinta a la que ya muestran las tarjetas de estado y el propio listado de OT
- **Panel:** eliminado como pestaña independiente; sus cuatro tarjetas se integraron al encabezado del módulo de OT

La barra inferior queda con cinco pestañas: **OT · Técnicos · Turnos · Preventivo · Perfil**. El módulo de OT es ahora la pantalla inicial del supervisor.

### Orden de la pantalla de OT
De arriba hacia abajo: **tarjetas de estado → filtros → listado**. Las cuatro tarjetas (Abiertas, En proceso, En espera, Por validar) encabezan la pantalla y se recalculan en cada render. El bloque de filtros vive dentro del área desplazable, debajo de las tarjetas.

### Filtros del listado de OT
Se agregaron dos filtros y un botón de aplicación:

| Filtro | Comportamiento |
|---|---|
| **Mes** | Se arma con los meses que tienen órdenes registradas, del más reciente al más antiguo |
| **Técnico** | Lista el personal activo de Mantenimiento; coincide si el técnico **participó** en la OT, no solo si fue el primero |

**Regla de visualización:** el listado **no muestra ninguna orden** hasta que se pulsa *Aplicar filtros*, ni siquiera al entrar al módulo. Si no se seleccionó ningún criterio, el botón muestra **todas** las órdenes.

`initSupervisor()` deja el estado en "sin aplicar", y el re-render disparado por datos nuevos respeta ese estado: si el supervisor ya aplicó filtros, la lista se refresca; si no, sigue mostrando la invitación.

El botón *Limpiar* vacía los filtros y devuelve la pantalla al estado inicial. Los chips de estado (Todas, Nuevas, Proceso…) cuentan como aplicación explícita.

### Ranking de técnicos
En el módulo de Técnicos se retiró la gráfica *OT activas por persona* y se sustituyó por un **ranking comparativo**:

| Columna | Definición |
|---|---|
| Tomadas | OT en las que el técnico participó |
| Cerradas | De las anteriores, las que llegaron a estado cerrado |
| T. respuesta | Promedio desde la creación de la OT hasta que la tomó (solo cuando fue el primero) |
| T. intervención | Promedio del tiempo neto trabajado, descontando esperas (SPEC-012, SPEC-013, SPEC-014) |

El criterio de ordenamiento es seleccionable. En cantidades, más es mejor; en tiempos, menos es mejor. Los tres primeros se marcan con medalla.

### Histórico de roles de turnos
`DB.turnos` conserva **solo el último mes**. Al abrir el módulo de Turnos se eliminan los roles cuyo periodo terminó hace más de 30 días. Esto acota el crecimiento de la colección y es coherente con SPEC-018. Desde la SPEC-073 la limpieza borra rol por rol y no corre hasta recibir los roles de la nube.

### Nota técnica
`diffSecs2()` estaba definida dentro de `exportarExcelOTs()` y se elevó a **ámbito global**, ya que el ranking la necesita para calcular los tiempos.

---

# SPEC-020 — Aviso de técnicos ocupados al levantar una OT

### Actor
Solicitante (al crear una orden de trabajo).

### Motivación
El solicitante creaba su OT sin saber si había alguien disponible para atenderla. Si los técnicos del turno ya estaban trabajando en otra orden, la suya quedaba en espera sin explicación.

### Flujo principal
1. El solicitante crea la OT (SPEC-002)
2. El sistema determina **qué técnicos están en turno** en ese momento, según el rol de turnos (SPEC-016)
3. Para cada uno revisa si tiene una **OT activa asignada**
4. Si **al menos uno está libre**, la OT se confirma con el mensaje normal
5. Si **todos están ocupados**, se muestra una ventana emergente con la situación de cada técnico

### Contenido de la ventana emergente
Por cada técnico ocupado:

| Dato | Origen |
|---|---|
| Nombre y puesto | Catálogo de personal |
| OT que atiende | Folio de la orden activa |
| Ubicación | Nave y equipo de esa orden |
| Etapa de intervención | Calculada según el avance de la orden |

### Etapas de intervención

| Condición | Etapa mostrada |
|---|---|
| OT suspendida | *Suspendida en espera — <motivo>* |
| Sin confirmación del solicitante | *Asignado, en camino a la máquina* |
| Confirmado, sin tipo de problema | *En máquina, diagnosticando la falla* |
| Con tipo de problema | *Trabajando — <tipo> (avance N%)* |

### Cómo se determina quién está en turno
Se consulta el rol de turnos (`DB.turnos`) buscando la asignación de cada persona para la fecha actual, y se compara la hora del sistema con el rango del turno asignado.

**Roles traslapados:** cuando varios roles cubren la misma fecha, gana el **más reciente**, determinado por su fecha de última modificación y, en empate, por su fecha de inicio. La pantalla de Turnos avisa cuando detecta roles traslapados, para que el supervisor elimine los que ya no use.

El catálogo de turnos incluye `ini` y `fin` en minutos desde medianoche. Cuando `fin <= ini`, el turno **cruza la medianoche** (T3 y N12); en ese caso también se revisa la asignación del **día anterior**, de modo que a las 02:00 se reconoce al técnico que entró a las 21:30 del día previo.

Para el turno libre (`LIB`) se usan las horas capturadas manualmente.

### Comparación de nombres
El catálogo de personal guarda los nombres en **mayúsculas**, pero al iniciar sesión la app los convierte a **formato título** (`toTitleCase`), y ese es el valor que queda registrado en `ot.tecnicos`. Por eso toda comparación de nombres se hace con `_mismoNombre()`, que normaliza mayúsculas, acentos y espacios. Una comparación exacta nunca coincidiría.

### Reglas de negocio
- Solo se considera personal **activo** del departamento MANTENIMIENTO
- Un técnico cuenta como **ocupado** si tiene una OT en estado `proceso` o `espera` en la que participa y de la que no ha registrado salida (SPEC-012)
- Si **no hay rol de turnos** que cubra la fecha, no se puede determinar quién está en turno y **no se muestra el aviso**. La función depende de mantener el rol actualizado
- Con un solo técnico en turno y ocupado, el aviso se muestra igualmente
- El aviso **no bloquea** la creación: la OT ya quedó registrada y el mensaje lo confirma

---

# SPEC-021 — Pausar una orden para atender otra

### Actor
Técnico de mantenimiento.

### Motivación
Por urgencia o prioridad, un técnico a veces debe dejar la orden que atiende e ir a otra máquina. Antes no había forma de registrarlo, así que se perdía la trazabilidad y su tiempo seguía corriendo en la orden abandonada.

### Regla principal
**La pausa solo es posible tomando otra orden.** No se puede pausar sin más: el sistema exige elegir la orden que se va a atender, de modo que siempre quede claro a dónde fue el técnico.

### Acceso
Un **botón flotante** con el signo `=`, del mismo estilo y color que el de crear orden, aparece en la lista del técnico **desde que toma una orden** y desaparece cuando ya no tiene ninguna en curso.

### Flujo principal
1. El técnico pulsa el botón flotante
2. Se abre una ventana que indica qué orden va a pausar y lista las **órdenes disponibles**, con las urgentes primero
3. El técnico elige una y confirma
4. El sistema pausa la actual y toma la nueva en una sola operación

### Qué se registra al pausar

| Dato | Efecto |
|---|---|
| `fechaSalida` del técnico | Su tiempo en esa orden **deja de contar** (SPEC-012) |
| Estado `espera` + motivo | La orden queda en espera indicando a qué OT se fue el técnico |
| Registro en `esperas` | El tiempo de pausa se **descuenta** del tiempo de intervención (SPEC-013) |
| Registro en `pausas` | Trazabilidad: quién pausó, cuándo y hacia qué orden |
| Comentario en la OT | Queda visible en el historial de la orden |
| Notificación al supervisor | Aviso interno de la pausa |
| Push al solicitante | Se le informa que su orden quedó en espera |

### Reglas de negocio
- Solo se ofrecen órdenes en estado `abierto`; las urgentes y de máquina parada aparecen primero
- Si otro técnico toma la orden destino entre la apertura de la ventana y la confirmación, se avisa y se vuelve a mostrar la lista actualizada
- Si no hay órdenes disponibles, no se puede pausar y así se indica
- La orden pausada **conserva su técnico** en el historial y puede reanudarse registrando una actividad (SPEC-008)
- Un técnico puede encadenar pausas: cada una queda registrada por separado

---

# SPEC-022 — La orden pausada no se abandona

### Motivación
Pausar una orden no debe convertirse en abandonarla. Estas reglas garantizan que alguien la retome.

### Restricción al técnico que pausó
Mientras exista una orden que él pausó y que **nadie esté atendiendo**, el técnico **no puede tomar órdenes nuevas**. Solo puede:

- **Retomar la pausada**, o
- Esperar a que **otro técnico la tome**, lo que lo libera automáticamente

Al intentar tomar otra orden se le indica cuál tiene pendiente. En su listado aparece además un recordatorio permanente con el folio.

La toma que acompaña a la pausa sí está permitida: es el destino que justificó dejar la anterior.

### Reingreso a la propia orden
Cuando el técnico vuelve a la orden que dejó, se registra una **nueva entrada** en `ot.tecnicos` con la hora de reingreso, en lugar de reabrir la anterior, de modo que el historial refleja los dos tramos. Al retomarla se **cierra el periodo de espera**, y el tiempo de la pausa queda descontado.

La validación que impide registrarse dos veces en el mismo turno **no aplica al reingreso**, ya que se trata de una vuelta legítima.

### Prioridad para los demás técnicos
Las órdenes pausadas que quedaron sin atención se muestran a **cualquier otro técnico** en una sección propia, **antes** de las disponibles, encabezada como *Prioridad — órdenes pausadas sin atender*, con la explicación de que un compañero las dejó por una urgencia.

Al técnico que la pausó no se le ofrece en esa sección, porque para él aparece como orden propia.

### Reglas de negocio
- Una orden se considera **sin atender** cuando está en `espera`, tiene registro de pausa y ningún técnico activo (todos con salida registrada)
- En cuanto alguien la toma deja de ser prioritaria y libera al técnico original
- La restricción se evalúa por la **última pausa** registrada en la orden

---

# SPEC-023 — Estado real de una OT ya tomada, visible a los demás técnicos

### Problema que resuelve
En la lista de "Disponibles para tomar", toda OT en estado `abierto` o `proceso` que el técnico aún no hubiera registrado en su turno mostraba el mismo badge **"Sin tomar"**, aunque ya tuviera un técnico trabajando en ella. Un segundo técnico no podía distinguir, de un vistazo, si la orden estaba realmente libre o si solo se le invitaba a sumarse.

En el detalle, el mensaje de invitación decía siempre *"relevaste al turno anterior"*, asumiendo que cualquier segundo técnico llegaba por cambio de turno. Eso es falso cuando dos técnicos comparten el mismo turno y uno se suma para ayudar al otro.

### Cambios en la tarjeta de lista (`otCardTec`)

| Situación | Antes | Ahora |
|---|---|---|
| OT en `abierto`, sin técnico | Badge "Sin tomar" | Badge "Sin tomar" (sin cambio) |
| OT en `proceso`, con técnico | Badge "Sin tomar" | Badge **"En proceso"** (mismo estilo que en el resto de la app) + **nombre del técnico** a la izquierda del badge, en el encabezado |

Además, el cuerpo de la tarjeta agrega una fila **"Técnico:"** con el nombre de quien ya la tomó, cuando aplica.

### Corrección del mensaje al abrir el detalle
Se compara el turno guardado en la última entrada de `ot.tecnicos` contra `turnoActual()`:

- **Turnos distintos** → *"OT en proceso — relevo de turno"*, con el nombre del técnico anterior y su turno.
- **Mismo turno** → *"OT en proceso — mismo turno"*, indicando que el técnico ya está atendiendo la orden en el turno actual y que el nuevo puede sumarse a ayudar.
- **Sin técnico previo** → *"OT sin atender"*, sin cambios.

### Reglas de negocio
- La comparación de turno usa el texto guardado al tomar la orden (`turno: turnoActual()`), no una nueva consulta al rol de turnos
- Estos cambios son de presentación: no alteran el flujo de toma, unión ni los tiempos de intervención

---

# SPEC-024 — Persistencia de sesión y encabezado simplificado

### Actor
Todos los roles (solicitante, técnico, supervisor, admin).

### Motivación
`currentUser` vivía solo en memoria. Al presionar F5 o recargar la página, la variable volvía a `null` y la app regresaba a la pantalla de login, obligando a capturar nómina y contraseña de nuevo.

### Persistencia de sesión
- Al iniciar sesión (`doLogin()`), `currentUser` se guarda también en **`sessionStorage`** bajo la clave `mantoSession`
- Al cargar la página, `restoreSession()` se ejecuta antes de `initFirebase()`: si hay una sesión guardada, restaura `currentUser`, carga el cache local de la base (`mantoDB`, en `localStorage`) para tener datos con qué renderizar de inmediato, y navega directo a la pantalla del rol correspondiente — sin pasar por login
- Los listeners de Firebase actualizan la información en cuanto conectan, igual que en cualquier sesión iniciada de cero
- Al cerrar sesión (`logout()`), se borra la clave `mantoSession` de `sessionStorage`

### Por qué sessionStorage y no localStorage (SPEC-026)
La sesión usa deliberadamente `sessionStorage`, exclusivo de **cada pestaña o ventana**, y no `localStorage`, que se comparte entre **todas** las ventanas del mismo navegador.

En pruebas con dos personas usando dos ventanas del mismo Chrome (una como solicitante, otra como técnico), guardar la sesión en `localStorage` provocaba que la sesión de quien iniciaba sesión después sobrescribiera la del otro: al refrescar la primera ventana, aparecía el usuario equivocado.

El cache de datos (`mantoDB`) sí sigue en `localStorage` a propósito, porque no es específico de un usuario — es una copia de la información compartida de Firebase, útil de compartir entre ventanas para renderizar más rápido.

### Encabezado
- Se retiró el ícono de campana del encabezado de **solicitante** y **técnico**. El acceso a notificaciones se mantiene igual desde las pestañas inferiores **Avisos** / **Historial**, que ahora llaman directamente a `renderNotifsSol()` / `renderNotifsTec()` al pulsarse (antes ese renderizado dependía de pasar por la campana, que era el único punto que lo invocaba)
- Se agregó un botón circular pequeño y discreto con ícono de apagar, a la izquierda del indicador de conexión (**En línea / Conectando…**). Solo es visible mientras hay una sesión activa; cierra sesión al pulsarlo

### Reglas de negocio
- El botón de apagar es el mismo para los cuatro roles, porque el indicador de conexión es un elemento global fijo en pantalla, no parte del encabezado de cada rol
- La restauración de sesión **no vuelve a validar** el estatus del trabajador contra el catálogo (por ejemplo, si fue dado de baja después de haber iniciado sesión). Esa validación solo ocurre en `doLogin()`
- Si `localStorage` no está disponible o el contenido guardado es inválido, `restoreSession()` no falla: simplemente no restaura nada y la app muestra el login normalmente

---

# SPEC-025 — Máquina parada se distingue igual que Urgente

### Problema que resuelve
El formulario de nueva OT ofrece tres prioridades: Normal, Urgente y Máquina parada. Solo **Urgente** se resaltaba visualmente (línea/badge en rojo con el texto "Urgente") en las tarjetas y en el detalle. **Máquina parada** quedaba visualmente idéntica a Normal, sin ninguna marca, tanto en el listado del técnico como en el del solicitante y el del supervisor.

### Cambio
Se agregó el helper `esPrioridadUrgente(ot)`, que devuelve verdadero para `prioridad==='urgente'` **o** `prioridad==='maquina-parada'`. Todos los puntos que antes comparaban solo contra `'urgente'` ahora usan este helper:

| Función | Pantalla |
|---|---|
| `otCardSol` | Tarjetas de OT del solicitante |
| `otCardTec` | Tarjetas de OT del técnico (propias y disponibles) |
| `otCardSup` | Tarjetas de OT del supervisor |
| `buildDetalleTec` | Fila "Prioridad" en el detalle del técnico |
| `buildDetalleSup` | Etiqueta de prioridad en la línea de tiempo del supervisor |
| `notifyPush` (título del push) | Ya trataba ambas por igual desde SPEC-011; se unificó para usar el mismo helper |

### Reglas de negocio
- El texto mostrado es **"Urgente"** para ambas prioridades, igual que antes para `urgente` — no se introduce un texto distinto para "Máquina parada"
- El reporte de Excel (`prioLabel`) sí distingue internamente el texto exportado: `urgente` → "Urgente", `maquina-parada` → "Urgente — Máquina parada", para no perder la información exacta en el histórico exportable
- Un único punto de cambio (`esPrioridadUrgente`) evita que futuras prioridades "altas" se olviden de marcarse en alguna de las pantallas

---

# SPEC-027 — Un técnico, una orden en proceso a la vez

### Problema que resuelve
SPEC-022 bloqueaba tomar una orden nueva solo cuando el técnico tenía una **pausada** pendiente (es decir, después de haber usado el botón "="). Pero el caso más básico quedaba sin cubrir: un técnico con una orden **en proceso normal** —sin haberla pausado nunca— podía entrar a "Disponibles" y tomar una segunda, una tercera, cualquier cantidad, sin ninguna restricción.

### Corrección
`tomarOT()` ahora también valida, mediante `otEnProcesoDelTecnico()`, si el técnico ya tiene otra orden en estado `proceso` en la que participa sin haber registrado salida. Si la hay, se bloquea la toma y se le indica que use el botón **"="** para pausar la actual antes de tomar una nueva.

### Qué NO bloquea, a propósito
- **Reingresar a su propia orden** (mismo `id`): sigue permitido; ni siquiera entra a esta validación
- **Tomar una orden mientras la propia está en `espera` por falta de refacción u otro motivo** (SPEC-008, sin pasar por el botón de pausar): esta validación se acotó deliberadamente a `status==='proceso'`, sin incluir `espera`, para no bloquear al técnico mientras espera un insumo por un motivo distinto a haber pausado
- **La toma que acompaña al flujo de pausar** (`desdePausa=true`, SPEC-021): se omite esta validación porque esa toma es precisamente la forma correcta de cambiar de orden

### Reglas de negocio
- El mensaje de bloqueo indica el folio de la orden en proceso y remite al botón de pausar
- Esta validación corre **después** de la de SPEC-022 (orden pausada pendiente); si ambas aplicaran, se muestra primero la de la pausada, por ser más específica

---

# SPEC-028 — Ventanas propias en lugar de los diálogos nativos del navegador

### Problema que resuelve
Las funciones nativas `alert()`, `confirm()` y `prompt()` del navegador muestran un prefijo con el dominio del sitio (por ejemplo, *"impredimex-hub.github.io dice"*), que el navegador agrega como medida de seguridad para que el usuario sepa qué sitio le está hablando. **Ninguna app puede quitar ese prefijo** mientras siga usando esas funciones — no existe opción de CSS ni de JavaScript para ocultarlo. La única forma de eliminarlo es dejar de usar los diálogos nativos y mostrar ventanas propias.

### Solución
Se agregó un modal genérico y reutilizable (`#modal-app-dialog`), con el mismo estilo visual que el resto de los modales de la app, y tres funciones que lo controlan:

| Función | Reemplaza a | Devuelve |
|---|---|---|
| `appAlert(msg, title)` | `alert()` | `Promise` (se resuelve al pulsar Aceptar) |
| `appConfirm(msg, title)` | `confirm()` | `Promise<boolean>` |
| `appPrompt(msg, defaultValue)` | `prompt()` | `Promise<string \| null>` |

### Alcance del cambio
- **83 llamadas a `alert()`** se renombraron mecánicamente a `appAlert()`. Es un cambio seguro porque ninguna llamada usaba el valor de retorno de `alert()` (que siempre es `undefined`).
- **13 llamadas a `confirm()`**, todas con el patrón `if(!confirm('...')) return;`, se convirtieron a `if(!(await appConfirm('...'))) return;`. Las 13 funciones que las contienen pasaron a ser `async function`.
- **3 llamadas a `prompt()`** (en `setAsignacion` y `archivarOTsAntiguas`) se convirtieron a `await appPrompt('...')`, con las mismas dos funciones marcadas `async`.

### Por qué es seguro convertir esas funciones a `async`
Se verificó que las 14 funciones afectadas se invocan **exclusivamente** desde atributos `onclick`/`onchange` del HTML, nunca desde otro código JavaScript que dependa de su valor de retorno de forma síncrona. Un `onclick="miFuncion()"` funciona igual de bien si `miFuncion` es `async`; el navegador no necesita esperar su resolución para nada más.

### Comportamiento del modal
- `appAlert`: un solo botón "Aceptar"
- `appConfirm`: "Cancelar" y "Confirmar"; devuelve `false`/`true` según cuál se pulse
- `appPrompt`: muestra un campo de texto con el valor por defecto, y los botones "Cancelar" (devuelve `null`) y "Aceptar" (devuelve el texto escrito)
- Los flujos que antes encadenaban un `prompt()` seguido de un `confirm()` (como `archivarOTsAntiguas`) siguen funcionando igual, solo que ahora cada paso espera (`await`) a que el usuario responda la ventana antes de continuar

### Reglas de negocio
- No quedó ninguna llamada nativa a `alert()`, `confirm()` ni `prompt()` en el código
- El texto y el orden de los mensajes no cambiaron; solo el mecanismo de presentación

---

# SPEC-029 — La pausa solo afecta a quien se retira, no a toda la orden

### Problema que resuelve
En `confirmarPausarYTomar()` (SPEC-021), la orden pausada pasaba a estado `espera` **sin importar si otro técnico seguía activo en ella**. En una orden con dos técnicos del mismo turno, si el segundo se retiraba con el botón "=", la orden completa se marcaba "En espera" aunque el primero siguiera trabajando con total normalidad — y de hecho podía concluirla sin problema. El estatus mostrado no reflejaba la realidad.

### Corrección
Tras registrar la salida del técnico que se retira, se evalúa si **queda alguien más activo** en `ot.tecnicos` (sin `fechaSalida`):

- **Si nadie más sigue activo:** comportamiento igual que antes — la orden pasa a `espera`, se registra el motivo, se abre un periodo en `esperas[]` y se notifica al solicitante que su orden quedó sin atender.
- **Si alguien más sigue activo:** la orden **permanece en su estado actual** (normalmente `proceso`). No se abre periodo de espera. Se registra igualmente la trazabilidad de la pausa (`ot.pausas`) y un comentario distinto, más preciso: *"[Técnico] se retiró de la OT para atender la [folio]. Otro técnico continúa."* El supervisor recibe una notificación informativa; al solicitante no se le avisa que su orden quedó en espera, porque no es cierto.

### Reglas de negocio
- El único criterio es si queda algún técnico sin `fechaSalida` tras la salida del que pausa
- El registro de `pausas[]` (SPEC-021) ocurre siempre, independientemente del resultado

---

# SPEC-030 — Elegibilidad por puesto en el aviso de técnicos ocupados

### Problema que resuelve
`avisarSiNoHayTecnicoLibre()` (SPEC-020) consideraba "en turno" a cualquier persona con asignación en el rol de turnos, incluyendo puestos que en la práctica no toman órdenes de trabajo. Esto podía dar lugar a evaluaciones incorrectas: por ejemplo, si el Jefe de Mantenimiento aparecía en el rol y estaba libre, el sistema asumía que había alguien disponible aunque él no fuera quien realmente atendería la orden.

### Reglas de elegibilidad aplicadas

**Cambio en la v5.0: la elegibilidad deja de deducirse del texto del puesto.**
Hasta la v4 estas reglas comparaban cadenas como `AUXILIAR DE MANTENIMIENTO`.
A partir de la integración con la suite, el puesto lo escribe RRHH: si alguien
allá lo renombra a «Ayudante de Mantenimiento», la regla dejaba de aplicarse sin
mostrar ningún error, y la orden se enrutaba mal en silencio.

Ahora la elegibilidad es un atributo explícito de cada persona dentro de
Mantenimiento (`tiposOT`, SPEC-043), configurable desde el propio módulo. El
comportamiento visible es el mismo; lo que cambia es de dónde sale el dato.

Equivalencia con la configuración que se migra desde la v4:

| Persona | Configuración |
|---|---|
| Jefe de Mantenimiento | `tiposOT: []` — **nunca** cuenta como disponible, aunque aparezca en el rol de turnos |
| Analista de Mantenimiento | `tiposOT: []` — **nunca** cuenta como disponible |
| Auxiliar de Mantenimiento | `tiposOT: ['INFRAESTRUCTURA','SEGURIDAD']` — para MAQ-PROD no se considera, esté libre u ocupado |
| Cualquier otro técnico | `tiposOT` con los tres tipos; se evalúa con normalidad |

### Efecto práctico
- Si tras filtrar no queda **nadie elegible** en turno, no se muestra el aviso (no hay con quién comparar)
- Si el Auxiliar está libre pero la orden es de MAQ-PROD, su disponibilidad **no cuenta** para decidir si hay alguien libre: el aviso se basa únicamente en el resto del personal elegible
- Una persona sin `tiposOT` configurado se considera elegible para los tres
  tipos. Es el caso más común y evita que un técnico nuevo quede invisible por
  falta de configuración; restringir es un acto deliberado

### Alcance
Este filtro aplica únicamente a `avisarSiNoHayTecnicoLibre()`. No afecta la capacidad real de estas personas de tomar órdenes desde su propio panel, ni el módulo de Turnos, ni el ranking de técnicos.

---

# SPEC-031 — Rechazar cierre: botón roto y motivos predefinidos

### Problema que resuelve
El botón **"Rechazar"** en el detalle de la OT llamaba a `mostrarRechazo(id)`, una función que **nunca se había escrito**. Al pulsarlo no pasaba nada, salvo un error en la consola del navegador (`mostrarRechazo is not defined`).

### Corrección del bug
Se agregó `mostrarRechazo(id)`, que guarda el id en `otParaRechazar`, limpia la selección anterior del modal y lo abre. Es la pieza que faltaba para que el botón funcionara.

### Motivos predefinidos
El motivo ya no se captura como texto libre obligatorio. Se presentan cuatro opciones fijas, con el mismo patrón visual (chips) que usa "Poner en espera" (SPEC-008):

- Sin reparación al 100%
- Técnico aún no termina
- Suciedad en máquina
- Sin acuerdo en dictamen

Seleccionar uno es **obligatorio**; sin selección, `confirmarRechazo()` no continúa y pide elegir un motivo. Debajo del selector hay un campo de texto **opcional** para agregar detalle adicional, que se concatena al motivo (`"Suciedad en máquina — Quedaron rebabas en la banda"`).

### Qué se guarda
Además de lo que ya existía (comentario en la OT, notificación interna al técnico y al supervisor, push enrutado por tipo de servicio), se agrega `ot.rechazo = {motivo, detalle, fecha}` como registro estructurado del último rechazo.

### Postcondiciones
- La OT vuelve a estado `proceso` — sin cambios respecto al comportamiento previo, una vez corregido el bug del botón
- El técnico y el supervisor reciben el motivo completo (predefinido + detalle si lo hay)

---

# SPEC-032 — Regla única para "puede tomar esta orden"

### Problema que resuelve
Existían varias copias, ligeramente distintas, de la lógica que decide si un técnico puede tomar o unirse a una OT: la del detalle (`puedeUnirse`), la del listado de disponibles, y la de "pausar y tomar otra" (`abrirPausarOT`). Esta última era más estrecha que las demás — solo consideraba OT en `abierto`, dejando fuera:

1. Una OT `en proceso` cuyo técnico ya cambió de turno (aunque unirse a ella **sí** era posible desde el detalle)
2. Cualquier OT pausada (SPEC-021), que **nadie** podía tomar todavía — ni siquiera desde el detalle, porque `puedeUnirse` nunca contemplaba el estado `espera`

### Solución
Se creó `puedeTomarOrden(ot, nombreTecnico)`, la única función que responde esa pregunta, usada ahora en los tres lugares (`buildDetalleTec`, `abrirPausarOT`, `confirmarPausarYTomar`):

1. **OT abierta o en proceso:** puede tomarse/unirse si el técnico no se ha registrado ya en el turno actual — sin cambios respecto a la regla de siempre
2. **OT pausada (con registro en `ot.pausas`) y sin nadie activo:** solo puede tomarse si el técnico que la pausó **ya salió de su turno** — mientras siga en el mismo turno en el que la pausó, la responsabilidad de resolverla sigue siendo suya, para que nadie se la "quite" antes de que le dé tiempo de retomarla. La comparación es entre el turno guardado en su entrada de `ot.tecnicos` y el turno actual (`turnoActual()`)

### Efectos del cambio

**En "Pausar orden y tomar otra"** (`abrirPausarOT`): la lista de candidatas ahora incluye también OT en proceso uniéndose y OT pausadas tomables, no solo abiertas. La tarjeta de cada candidata indica su situación ("Reasignada de [técnico]" o "Pausada por [técnico], ya salió de turno") para que quede claro qué se está tomando. `confirmarPausarYTomar` revalida con la misma regla al confirmar, por si la candidata dejó de estar disponible entre que se abrió la lista y se confirmó.

**En el detalle de la OT** (`buildDetalleTec`): una OT pausada y tomable ahora sí muestra el botón para tomarla, con un mensaje propio: *"OT pausada — disponible para retomar"*, indicando quién la pausó.

### Reglas de negocio
- Tomar una OT pausada la regresa a `proceso` y cierra el periodo de espera abierto — mismo mecanismo que ya usaba el reingreso normal (SPEC-013)
- Siguen aplicando los candados existentes: un técnico con su propia OT pausada pendiente (SPEC-022) o con otra en proceso (SPEC-027) no puede tomar una OT pausada de otro sin resolver primero la suya
- Si no hay dato de turno registrado para quien pausó, se permite tomarla igualmente, para no dejarla indefinidamente sin resolver por falta de información

---

# SPEC-033 — Comparación de "mismo día" en hora local, no UTC

### Problema que resuelve
`tecnicoEnTurnoActual()` — la función que evita que un técnico se registre dos veces en la misma OT durante el mismo turno — comparaba fechas con `new Date().toISOString().split('T')[0]`, que da la fecha en **UTC**. `turnoActual()`, en cambio, usa `getHours()`/`getMinutes()`, que son **hora local**.

Esas dos bases de tiempo no coinciden. México opera en UTC-6: pasadas aproximadamente las 18:00 horas locales, el reloj UTC ya marca el **día siguiente**. Un técnico que se registró a las 14:05 (hora local, dentro del turno T2) quedaba comparado más tarde, a las 18:08, contra "hoy" en UTC — que para ese momento ya era otro día calendario. La comparación de fecha fallaba, `tecnicoEnTurnoActual()` devolvía `false` aunque el técnico sí estuviera registrado hoy y en este turno, y el sistema lo dejaba **unirse a su propia orden por segunda vez**, apareciendo dos veces en `ot.tecnicos`.

### Corrección
Tanto la fecha de "hoy" como la fecha de registro del técnico (`t.fecha`, guardada en UTC) se convierten a su representación de **fecha local** con `_isoDe()` antes de compararse — la misma función ya usada para el módulo de Turnos, que sí opera correctamente en hora local.

### Segundo caso encontrado con el mismo patrón
`buildDetalleTec()` precargaba la fecha del formulario "Registrar actividad" con el mismo patrón UTC (`now.toISOString().split('T')[0]`), mientras que la hora sí se tomaba en local. Pasadas las 18:00 en México, un técnico que abriera el formulario para registrar una actividad vería la **fecha de mañana** precargada, con la hora de hoy. Se corrigió con el mismo cambio a `_isoDe()`.

### Alcance
Este era un problema de fondo, no aislado a un único botón: `tecnicoEnTurnoActual()` se usa en cuatro puntos (el filtro de "Disponibles", el candado de re-registro en `tomarOT`, y la regla central `puedeTomarOrden` de SPEC-032), así que la corrección repara la causa una sola vez para todos ellos.

### Nota para revisiones futuras
Cualquier comparación de "mismo día" en esta app debe construirse con componentes de fecha **locales** (`getFullYear()`, `getMonth()`, `getDate()`, como hace `_isoDe()`), nunca con `toISOString()`, que siempre da UTC. La discrepancia solo se manifiesta en ciertas horas del día, según el huso horario, lo que la vuelve fácil de pasar por alto en pruebas hechas a otra hora.

---

# SPEC-034 — Tiempo de comedor

### Actor
Técnico de mantenimiento.

### Motivación
No existía forma de registrar que un técnico está en su horario de comedor. Si tenía una OT activa, ese tiempo se le cargaba como si estuviera trabajando; y si un solicitante creaba una OT nueva, el sistema no tenía forma de saber que el único técnico en turno estaba comiendo, no disponible por otra causa.

### Acceso
Un botón circular, arriba del botón de pausar ("="), visible en todo momento para el rol técnico (a diferencia del de pausar, que solo aparece con una orden en curso).

### Duración según el tipo de turno
Se consulta el turno **asignado en el rol de turnos** (no el cálculo de reloj de `turnoActual()`, que solo distingue T1/T2/T3):

| Tipo de turno | Duración del comedor |
|---|---|
| T1, T2, T3 (jornadas de ~7.5–8 h) | 30 minutos |
| D12, N12 (jornadas de 12 h) | 45 minutos |
| G8, Horario libre, o sin rol cargado | 30 minutos (valor por defecto; el usuario no especificó estos casos) |

Si no hay rol de turnos cargado para hoy, se usa el turno de reloj (T1/T2/T3) como respaldo, garantizando que el botón funcione siempre.

### Flujo principal
1. El técnico pulsa el botón y confirma
2. Se calcula la duración según su turno y se registra en `DB.comidas`: `{nomina, nombre, turno, inicio, fin}`, con `fin` ya calculado desde el inicio — no requiere una acción de "regresar"
3. Si tiene una OT en proceso, se agrega un periodo a `ot.esperas` con la **misma ventana ya cerrada** (`inicio` y `fin` fijos desde el momento de la confirmación), para que ese tiempo se descuente solo, sin intervención posterior
4. La OT **no cambia de estado** — sigue en `proceso` durante y después del comedor; es una interrupción rutinaria, no una incidencia
5. Pasado el tiempo límite, el descuento de tiempo se detiene automáticamente: como la ventana de espera tiene `fin` fijo, el cálculo existente de tiempos (`segsEsperaEnRango`, SPEC-013) deja de contarla en cuanto el reloj la rebasa, sin ninguna acción adicional

### Un uso por turno
Se calcula el **bloque de turno vigente** (inicio y fin reales, en fecha y hora, del turno actual — reutilizando los minutos ya definidos en `CAT_TURNOS`, con el mismo tratamiento para turnos que cruzan medianoche que usa SPEC-020). Si ya existe un registro de comida cuyo `inicio` cae dentro de ese bloque, el botón queda deshabilitado (visualmente atenuado) y no permite un segundo uso, con el mensaje *"Ya usaste tu tiempo de comedor en este turno."* En cuanto el bloque cambia (nuevo turno), el botón vuelve a estar disponible automáticamente — no se necesita ningún reinicio manual.

### Visibilidad para otros usuarios
`avisarSiNoHayTecnicoLibre()` (SPEC-020) ahora también considera "ocupado" a un técnico en su tiempo de comedor, **aunque no tenga ninguna OT asignada**. En la ventana de "técnicos ocupados" aparece con una tarjeta propia: *Etapa: En el comedor* y la hora estimada de regreso. Si además tiene una OT activa, `etapaDeOT()` prioriza mostrar "En el comedor" sobre el avance del trabajo, porque refleja mejor su situación en ese momento.

### Reglas de negocio
- El registro de comida no depende de tener una OT asignada
- La OT nunca cambia de estado por el comedor; solo se descuenta el tiempo
- `DB.comidas` se sincroniza como catálogo (SPEC-018) para que el aviso de disponibilidad lo vea en tiempo real desde cualquier sesión

---

# SPEC-035 — Pausa de fin de semana (reemplaza a SPEC-012)

### Actor
Técnico de mantenimiento.

### Motivación
Normalmente la semana de trabajo termina al concluir el segundo turno del sábado (21:30). Si no hay tercer turno ni actividad en domingo, el técnico no puede continuar su OT hasta el lunes. El botón de pausar (SPEC-021) no resuelve este caso porque **exige elegir una orden destino**, y habitualmente no hay otra orden a la cual cambiarse — simplemente hay que detenerse hasta el lunes.

La versión anterior (SPEC-012, "Fin de mi turno") solo registraba la salida del técnico sin cambiar el estatus de la OT ni reactivarla sola. Se sustituyó por este botón, que sí pausa la orden visiblemente y la reactiva sin intervención.

### Acceso
Un botón flotante, arriba del de comedor (SPEC-034), visible únicamente cuando se cumplen **dos condiciones a la vez**:

1. La hora actual cae en la ventana de fin de semana: **sábado 21:20 → lunes 06:00** (misma ventana que usaba SPEC-012, función `puedeFinTurno()`)
2. El técnico tiene una OT en curso (`otEnCursoDelTecnico()`)

### Flujo principal
1. El técnico pulsa el botón y confirma, viendo la fecha y hora exacta en que se reanudará
2. Se registra su `fechaSalida` en la OT (su tiempo deja de contar desde ese instante, igual que en SPEC-012)
3. La OT pasa a estado **`espera`**, con `ot.espera = {motivo, tipo:'finSemana', hastaLunes}`, donde `hastaLunes` es la fecha/hora exacta del próximo lunes 06:00, calculada en el momento de pausar
4. Se agrega un periodo a `ot.esperas` con esa misma ventana ya cerrada (`inicio`/`fin` fijos), para que el tiempo se descuente automáticamente igual que en SPEC-013 y SPEC-034
5. Se notifica al supervisor

### Reactivación automática
**No hay ninguna acción manual para reanudar.** `reloadDB()` — que se ejecuta en absolutamente todas las pantallas de la app — llama a `revisarFinDeSemana()` en cada carga. Esta función recorre las OT pausadas con `tipo:'finSemana'` y, en cuanto la hora actual alcanza `hastaLunes`, las regresa a `proceso` automáticamente y deja un comentario indicándolo. La primera sesión de cualquier usuario que se abra después del lunes 06:00 dispara la corrección.

### Reglas de negocio
- `proximoLunes6am()` calcula la fecha exacta del lunes según el día en que se pulsa el botón (sábado, domingo, o lunes antes de las 06:00), no un cálculo aproximado
- La reactivación ocurre exactamente al llegar la hora — se verificó que a las 05:59 la OT sigue pausada y a las 06:00 en punto ya se reactivó
- El botón no aparece fuera de la ventana de fin de semana, ni si el técnico no tiene ninguna OT en curso

---

# SPEC-036 — PIN individual de 4 dígitos por persona

**Estado:** pendiente — replanteada en la v5.0

### Actor
Cualquier persona que decida activar el PIN en su dispositivo.

### Motivación
Los técnicos compartían una sola contraseña para todos. La v4
les dio un PIN propio de 4 dígitos, pero lo hizo mal: los PIN quedaron escritos
en claro dentro del código de un repositorio público, y dos de ellos eran el
propio número de nómina de la persona, así que cualquiera podía entrar como
ellos. Además, cuatro dígitos son diez mil combinaciones sin nada del lado del
servidor que frene los intentos: no aguantan como única puerta.

La v5.0 conserva la comodidad de los cuatro dígitos sin sostener la seguridad en
ellos.

### Cómo funciona a partir de la v5.0
El PIN **no es una credencial de acceso, es un candado local**, igual que la
huella en EPP. Desbloquea una sesión que ya estaba autenticada; no identifica a
nadie ante el servidor.

1. La persona entra una vez con su nómina y su clave de la suite (SPEC-001)
2. Si lo desea, activa un PIN de 4 dígitos en ese dispositivo
3. A partir de entonces, al volver a la app le basta con sus cuatro dígitos
4. El PIN se guarda **solo en el dispositivo**; nunca viaja a la base ni existe
   en el código
5. Cerrar sesión con el botón Salir borra el PIN de ese dispositivo

### Reglas de negocio
- **Un dispositivo, una persona.** El PIN no está diseñado para equipos
  compartidos: si dos técnicos usan la misma tableta, el segundo debe cerrar
  sesión y entrar con su clave.
- **El PIN no sustituye a la clave.** Es un atajo sobre una sesión viva. Si la
  sesión se cierra o expira, se vuelve a entrar con nómina y clave.
- **Nadie más que el dueño del dispositivo conoce su PIN.** Ni el administrador
  puede consultarlo ni restablecerlo, porque no está almacenado en ningún lado
  al que él tenga acceso. Si lo olvida, cierra sesión y vuelve a entrar con su
  clave.
- **Los PIN de la v4 dejan de existir.** Los seis que estaban precargados en el
  código se eliminan; no se migran ni se convierten en claves.
- El estatus de baja sigue bloqueando el acceso, y lo hace antes: una persona en
  `BAJA` no puede siquiera iniciar sesión en la suite.

### Cómo se determina el rol al iniciar sesión
`doLogin()` ahora busca primero a la persona por su nómina:

- **Si tiene un PIN individual asignado** (`persona.pin`), la contraseña capturada debe coincidir **exactamente** con ese PIN. La contraseña compartida de su rol **deja de funcionar para ella** — el PIN la sustituye, no la complementa. El rol se toma del propio catálogo (`persona.rol`).
- **Si no tiene PIN asignado**, el inicio de sesión funciona exactamente igual que antes: contraseña compartida por rol (`PASSWORDS`).

Esto permite una transición gradual: se puede asignar el PIN a un técnico a la vez sin afectar a los demás, y a cualquier persona (no solo técnicos) si el administrador decide usarlo en otro rol.

### Lo que desaparece de la v4
- El campo "PIN individual" del formulario de personal, en el panel de
  administrador. Ya no hay PIN que asignar a nadie: cada quien pone el suyo en
  su propio dispositivo.
- Los seis PIN precargados en `DEFAULT_PERSONAL`, y el PIN de la nómina 2431 que
  se había capturado directo en la base en vivo.
- La regla de que un PIN sustituye a la contraseña compartida del papel, que ya
  no tiene sentido porque las contraseñas compartidas desaparecieron.

---

# SPEC-037 — Marcar mantenimiento preventivo como realizado

### Actor
Supervisor (dentro del módulo Preventivo).

### Motivación
El calendario de Preventivo solo registraba la **planeación** (qué máquina toca cada día y turno). No existía ningún rastro de si ese mantenimiento planeado se llevó a cabo, lo que hacía imposible calcular después el cumplimiento del programa.

### Flujo principal
1. En cada celda del calendario que ya tiene una máquina asignada, aparece un botón pequeño ("Marcar")
2. Al pulsarlo, se registra `pv.completados[fecha][turno] = {fecha, por, nomina}` con el momento y quién lo marcó
3. El botón cambia a "✓ Hecho" (verde); tocarlo de nuevo lo desmarca

### Reglas de negocio
- No se puede marcar un día **futuro** como realizado
- Si se quita la máquina asignada a una celda, su marca de "realizado" (si la tenía) se limpia junto con ella
- El registro de quién y cuándo se conserva mientras la celda siga marcada

---

# SPEC-038 — Indicadores de mantenimiento (panel de administrador)

### Actor
Administrador.

### Acceso
Nuevo módulo **"Indicadores de mantenimiento"** en el hub del administrador, junto a Catálogo de personal.

### Alcance de las OT consideradas
Por decisión explícita, **MTBF, MTTR, Disponibilidad y el conteo de correctivas cerradas solo consideran OT de tipo `MTTO-MAQ-PROD`** (fallas de máquina). Infraestructura y Seguridad quedan fuera de estos cuatro indicadores.

### Selector de periodo
Cuatro opciones: **Últimos 30 días**, **Este mes**, **Mes anterior**, **Todo el histórico**. El periodo activo recalcula los seis indicadores.

### Los seis indicadores

**MTBF (tiempo medio entre fallos)** — Para cada equipo, se mide el tiempo entre el cierre de una falla y el inicio de la siguiente en ese mismo equipo (solo se cuentan las fallas cuyo **inicio** cae dentro del periodo elegido). Se promedian todos los intervalos encontrados, sin importar el equipo.

**MTTR (tiempo medio de reparación)** — Promedio de la duración de las OT cerradas en el periodo, **descontando el tiempo en espera** (SPEC-013): solo cuenta el tiempo de trabajo real, igual criterio que el resto del sistema.

**Disponibilidad** — A diferencia de MTTR, aquí **no se descuenta la espera**: desde la perspectiva de la planta, la máquina sigue indisponible aunque el técnico esté esperando una refacción. Se calcula como `(1 − tiempo de indisponibilidad ⁄ tiempo total posible) × 100`, donde el tiempo total posible es la duración del periodo multiplicada por el número de máquinas activas.

**OT correctivas cerradas** — Conteo directo de OT de Maquinaria cerradas dentro del periodo.

**Reducción de fallas correctivas** — Compara las OT correctivas cerradas del periodo contra un periodo previo de la misma duración, justo antes. Se muestra como porcentaje: negativo (en verde) significa menos fallas que antes; positivo (en rojo), más fallas. No aplica en "Todo el histórico", que no tiene un periodo previo comparable.

**Cumplimiento del programa preventivo** — De las celdas del calendario de Preventivo con máquina asignada dentro del periodo, qué porcentaje tiene su marca de "realizado" (SPEC-037). Si no hay celdas programadas en el periodo, se muestra "Sin datos" en vez de un porcentaje engañoso.

### Reglas de negocio
- Si no hay suficientes datos para calcular un indicador (por ejemplo, ningún par de fallas consecutivas para MTBF, o ningún preventivo programado en el periodo), se muestra **"Sin datos"** en vez de un cero o un valor inventado
- Los colores (verde/ámbar/rojo) de Disponibilidad y Cumplimiento son solo una guía visual de umbral, no un cálculo adicional

---

# SPEC-039 — Detalle desplegable en cada indicador

### Actor
Administrador.

### Flujo principal
Al tocar cualquiera de las seis tarjetas de indicadores, debajo de la cuadrícula aparece una tabla con los registros exactos que produjeron ese resultado. Tocar la misma tarjeta de nuevo cierra la tabla; tocar otra tarjeta cambia el detalle mostrado, sin necesidad de cerrar la anterior primero. Cambiar el periodo cierra cualquier tabla abierta, ya que los datos detrás de ella dejan de corresponder a lo mostrado.

### Contenido de cada tabla

| Tarjeta | Columnas |
|---|---|
| MTBF | Equipo, folio y cierre de la falla anterior, folio e inicio de la siguiente, intervalo |
| MTTR | Folio, equipo, alta, cierre, tiempo en espera descontado, tiempo neto |
| Disponibilidad | Folio, equipo, alta, fin real, horas de indisponibilidad contabilizadas en el periodo |
| OT correctivas cerradas | Folio, equipo, solicitante, alta, cierre |
| Reducción de fallas correctivas | Las OT del periodo actual y del periodo anterior en una sola tabla, etiquetadas para distinguirlas |
| Cumplimiento preventivo | Fecha, turno, máquina, si se marcó como realizado, y quién lo marcó |

### Reglas de negocio
- Los datos de cada tabla se calculan en el mismo recorrido que ya arma el número de la tarjeta — no hay un segundo cálculo por separado, así que la tabla siempre coincide con el resultado mostrado
- Solo una tabla puede estar abierta a la vez

---

# SPEC-040 — Filtro por técnico en los indicadores

### Actor
Administrador.

### Alcance decidido
Solo **MTTR** y **OT correctivas cerradas** tienen sentido a nivel de una persona con los datos disponibles hoy — ambas se recalculan usando únicamente las OT donde el técnico seleccionado participó (por nómina, en `ot.tecnicos[]`).

Los otros cuatro son métricas de **máquina** o de **programa**, no de persona, y con un técnico filtrado se muestran como **"No aplica a nivel técnico"** en vez de forzar un número que no significaría lo que parece:

| Indicador | Por qué no aplica por persona |
|---|---|
| MTBF | Mide qué tan seguido falla una máquina, no depende de quién la atiende |
| Disponibilidad | Mide tiempo de planta parada, no es atribuible a una persona |
| Reducción de fallas correctivas | Es una tendencia de fallas reportadas; un técnico no controla cuántas le llegan |
| Cumplimiento preventivo | El calendario de Preventivo asigna **máquinas** a cada celda, no técnicos — no hay una meta atribuible a una persona con la que comparar |

### Acceso
Nuevo selector **"Técnico"**, junto al de periodo, con la opción **"Todos — vista general"** (comportamiento igual que antes) y cada persona activa del departamento de Mantenimiento.

### Comportamiento
- Al elegir un técnico, el encabezado indica el periodo y el nombre elegido
- Las tarjetas de MTBF, Disponibilidad, Reducción y Cumplimiento se muestran atenuadas, sin la posibilidad de tocarlas para ver detalle, con una explicación breve de por qué no aplican
- MTTR y OT correctivas siguen siendo tocables; su tabla de detalle (SPEC-039) muestra únicamente las órdenes del técnico elegido
- Cambiar de técnico o de periodo cierra cualquier tabla de detalle abierta

---

# SPEC-041 — "Poner en espera" ya no cuenta como ocupado en el aviso de disponibilidad

### Problema que resuelve
`otActivaDeTecnico()` —usada por el aviso de "técnicos ocupados" (SPEC-020)— consideraba ocupado a un técnico con una orden en estado `espera`, sin distinguir el motivo. Esto era correcto para las pausas reales (SPEC-021 "=", SPEC-035 fin de semana), que sí marcan `fechaSalida` y por lo tanto ya quedaban excluidas por ese otro criterio — pero **"Poner en espera"** (SPEC-008: sin refacción, sin tiempo, esperando proveedor, etc.) **no marca `fechaSalida`**, porque el técnico sigue siendo responsable de la orden, solo que está esperando algo externo. El resultado: un técnico con su única orden detenida por falta de refacción, con fecha estimada de reparación semanas a futuro, seguía apareciendo como "ocupado" para cualquier solicitante que creara una orden nueva — aunque en la práctica estuviera libre y de hecho pudiera tomarla sin problema (SPEC-027 ya lo permitía).

### Corrección
`otActivaDeTecnico()` ahora solo considera **`status==='proceso'`** como ocupado — el mismo criterio que ya usaba `otEnProcesoDelTecnico()` (SPEC-027) para decidir si un técnico puede tomar una orden nueva. Con esto, ambas reglas quedan alineadas: si SPEC-027 no bloquea tomar otra orden, SPEC-020 tampoco debe reportar al técnico como ocupado.

### Por qué no afecta a las pausas reales
Un técnico que pausó con "=" o por fin de semana ya tenía `fechaSalida` registrada en su entrada de `ot.tecnicos`, así que el filtro por nombre (`!t.fechaSalida`) ya lo excluía de todos modos. Quitar `'espera'` de la condición de estatus no cambia su comportamiento; solo corrige el caso de "Poner en espera", que es al que no le aplicaba ese otro filtro.

---

# SPEC-042 — Identidad y personal desde la suite

**Estado:** implementado
**Nuevo en la v5.0**

### Alcance
De dónde salen los datos de las personas a partir de esta versión.

### Reglas de negocio
- **La colección `colaboradores` de `impredimex-suite` es la única lista de
  personal válida.** Esta aplicación la **lee y nunca la escribe**. Solo RRHH la
  modifica.
- **Desaparece el catálogo propio.** Las 119 personas que estaban escritas en el
  código, y el nodo `personal/` de la base de Mantenimiento, dejan de existir.
- **De la suite vienen:** nómina, nombre, puesto, departamento y estatus.
- **De la suite viene también el papel**, en `roles.manto`: `solicitante`,
  `tecnico`, `supervisor` o `admin`.
- **Cuidado con el estatus.** La suite usa `ACTIVO` y `BAJA` en mayúsculas; esta
  aplicación usaba `activo` y `baja` en minúsculas. Hay diez comparaciones
  exactas en el código que deben ajustarse, o dejarán a todo el personal fuera
  sin mostrar ningún error.
- **Los registros históricos guardan copia, no referencia.** Una orden de
  trabajo conserva la nómina **y** el nombre tal como estaban al crearla, para
  que el historial no cambie si después se corrige el padrón. Esto ya se cumplía
  en `solicitante` y `tecnicos`, y se mantiene.

---

# SPEC-043 — Atributos operativos de Mantenimiento

**Estado:** implementado
**Nuevo en la v5.0**

### Motivación
Mantenimiento necesita saber cosas de su gente que Recursos Humanos no
administra: en qué turno está cada quien y qué tipos de orden puede atender.
Esos datos cambian cada mes y los decide el jefe del área, no RRHH.

Meterlos en `colaboradores` rompería la regla de que solo RRHH escribe ahí.
Deducirlos del puesto —como hacía la v4— los ata a un texto que RRHH puede
cambiar en cualquier momento, y cuando eso pasa el enrutamiento falla en
silencio.

### Modelo
En el proyecto propio de Mantenimiento, indexado por número de nómina:

```
operativo/<nomina>/
  tiposOT:  ["MTTO-MAQ-PROD", "MTTO-INFRAESTRUCTURA", "MTTO-SEGURIDAD"]
  obs:      "texto libre"
```

**El turno no está aquí.** La ficha de personal tenía un campo `turno` desde
versiones tempranas, cuando el turno era fijo por persona. Al llegar el rol de
turnos de la SPEC-016 ese campo dejó de leerse: quien decide si alguien está en
turno es `asignacionDe(nomina, fecha)`, que consulta el calendario día por día.
El campo siguió ahí sin que nadie lo usara, invitando a configurarlo. Se retiró
en la v5.0.

### Actor
Usuario con papel `admin` o `supervisor`, desde el módulo "Personal de
mantenimiento".

### Flujo principal
1. Sistema muestra la lista de personas que tienen `manto` en su campo `apps`,
   con su nombre y puesto tomados de la suite
2. Usuario edita turno, tipos de orden y observaciones
3. Sistema guarda en `operativo/<nomina>` de su propio proyecto

### Reglas de negocio
- **Aquí no se dan altas ni bajas de personal.** La lista de personas la
  determina la suite; este módulo solo les cuelga atributos.
- **Los tipos de orden solo se muestran al personal de MANTENIMIENTO.** El
  enrutamiento nunca evalúa a nadie de otro departamento, porque el rol de
  turnos solo contempla a esa área. Mostrarlos en la ficha de un solicitante
  afirmaba algo que no era cierto.
- **Una nómina sin registro en `operativo/` es válida** y se comporta con los
  valores por defecto: sin turno asignado y elegible para los tres tipos de
  orden. Restringir es un acto deliberado, no un descuido de configuración.
- **`tiposOT` sustituye la deducción por puesto** de la SPEC-030. El
  comportamiento visible no cambia; lo que cambia es que ahora está escrito
  donde se decide.
- **Si una persona pierde el acceso a `manto`, su registro operativo se
  conserva.** Volver a darle acceso no obliga a reconfigurar su turno.

---

# SPEC-044 — Reglas de acceso a los datos

**Estado:** reglas publicadas; **App Check aplazado a conciencia**.

> **Superada por la SPEC-061.** La sesión anónima se sustituye por una
> credencial por persona, y las reglas distinguen nómina, papel y aplicación.
> Lo que sigue se conserva como historia de la decisión. App Check sigue siendo
> una capa adicional posible.

El código de la aplicación ya trae el soporte listo —el SDK cargado y la
constante `APPCHECK_SITE_KEY` esperando—, así que activarlo después es pegar una
cadena, sin volver a tocar nada. Lo que se aplazó es la configuración en la
consola.

**Qué queda abierto.** Las reglas exigen una sesión, pero esa sesión es anónima
y cualquiera puede abrir una. Alguien que tome la configuración de Firebase del
código, que está en un repositorio público, podría abrir su propia sesión
anónima y leer o escribir la base desde la consola del navegador. App Check es
lo que cerraría esa puerta, porque comprueba que la petición viene de esta
aplicación y no de un script cualquiera.

**Por qué se aceptó.** Contra alguien de fuera el riesgo es bajo: haría falta
leer el código, entender Firebase y proponérselo. Contra alguien de dentro con
conocimientos técnicos, la puerta es real y la única barrera es que nadie
quiera cruzarla.

**Lo que reduce más el riesgo por el mismo esfuerzo** es hacer privados los
repositorios, porque de ahí sale la configuración que hace posible el ataque.
Está pendiente como parte de mover el hosting.

**Nota sobre reCAPTCHA.** Google marcó como obsoleto el reCAPTCHA clásico y
empuja hacia reCAPTCHA Enterprise. Enterprise **sí funciona en el plan Spark**,
con cuatro niveles de puntuación en vez de once y el umbral recomendado de 0.5
disponible; no hace falta vincular una cuenta de facturación. La clave se crea
en la consola de Google Cloud, en Fraud Defense, de tipo Web y sin marcar la
casilla de verificación. Al registrarla conviene poner el tiempo de vida del
testigo en **7 días**, el máximo: por omisión se renueva dos veces por hora y
cada renovación consume una evaluación de la cuota mensual sin costo.
**Nuevo en la v5.0**

### Alcance
La base de Mantenimiento está hoy abierta: cualquiera con la dirección del
proyecto puede leerla y escribirla.

### Reglas de negocio
- **Las reglas de un proyecto no pueden validar los tokens de otro.** La sesión
  del usuario vive en el proyecto suite, así que las reglas de Mantenimiento no
  pueden saber quién es. En vez de duplicar cuentas o pagar Cloud Functions, la
  aplicación abre además una **sesión anónima** en su propio proyecto, y las
  reglas exigen esa sesión junto con App Check.
- Eso cierra el acceso a extraños pero **no distingue entre usuarios**. Riesgo
  aceptado a conciencia, igual que en EPP: son empleados de confianza, y la
  trazabilidad no depende de las reglas sino de los datos que la app graba en
  cada orden.
- **Si falla la sesión anónima, la aplicación debe avisarlo con claridad**, no
  quedarse en blanco ni fallar en silencio.

### Orden de puesta en marcha
No se puede invertir:

1. Publicar esta versión con la sesión anónima y App Check en modo monitoreo
2. Verificar que las peticiones llegan con testigo válido
3. Hasta entonces, exigir App Check y publicar las reglas

Aplicar las reglas antes del paso 1 deja sin leer ni escribir a la versión que
está en producción, que hoy no inicia sesión de ninguna clase.

---

# SPEC-045 — Migración a la suite

**Estado:** en curso — permisos y cuentas ya aplicados; falta publicar la
aplicación, migrar los turnos y eliminar el nodo `personal/`
**Nuevo en la v5.0** — se ejecuta una sola vez

### Personas con acceso
Veinticuatro, de las cuales quince ya tienen cuenta en la suite. Hay que crear
nueve: 638, 1049, 1332, 1827, 2047, 2339, 2366, 2396 y 2431.

| Papel | Nóminas |
|---|---|
| `admin` | 2058 |
| `supervisor` | 1237, 2432 |
| `tecnico` | 638, 1049, 1332, 1827, 2047, 2366, 2431 |
| `solicitante` | 20, 885, 1802, 1853, 2068, 2129, 2159, 2292, 2308, 2339, 2377, 2396, 2398, 2435 |

### Personas que pierden el acceso
Siete tenían papel elevado en el catálogo de la v4 y no continúan:

- **86, 810 y 2034** siguen en la empresa pero no interactúan con la aplicación:
  simplemente no reciben `manto` en su campo `apps`.
- **2182, 2324, 2408 y 2411** ya no trabajan en Impredimex. Se les da de baja en
  RRHH, con lo que quedan fuera de las cinco aplicaciones a la vez. No hay que
  hacer nada específico en Mantenimiento.

### Flujo
1. Agregar `manto` a `apps` y el papel en `roles.manto` de las 24 personas
2. Crear las nueve cuentas faltantes
3. Migrar el turno vigente de cada técnico al nodo `operativo/`
4. Configurar `tiposOT` según la equivalencia de la SPEC-030
5. Publicar la aplicación
6. Verificar, y hasta entonces aplicar las reglas (SPEC-044)
7. Eliminar el nodo `personal/` de la base de Mantenimiento

### Reglas de negocio
- **El nodo `personal/` se elimina al final, no al principio.** Mientras la
  versión anterior siga publicada, lo necesita para funcionar.
- **Los PIN de la v4 no se migran.** Ver SPEC-036.
- **Antes de publicar hay que corregir el registro 2396 en RRHH**, que hoy tiene
  la nómina y la fecha de (nombre retirado) con el nombre de (nombre retirado)
  encima. Si no, esa persona entra a Mantenimiento con el nombre equivocado y
  cada orden que levante queda sellada así, porque los registros guardan copia.

---

# SPEC-058 — Mantenimiento es el dueño del catálogo de máquinas y zonas

**Actor** — Gerencia de Operaciones, desde Administración → Catálogos.

## El problema

El listado de máquinas de la planta existía en varias aplicaciones a la vez.
Mantenimiento tenía sus 48; Ingeniería de Procesos tenía sus 33, con otros
nombres y otros identificadores. Al compararlas el 2 de octubre de 2026 solo
coincidían 21:

| | |
|---|---|
| Auditadas en planta y ausentes de Procesos | PEG3, REV5, REV7 |
| En Procesos y sin existir en planta | REV8 |
| Con otro nombre en cada app | Omega, Depuradora, Depuradora acondicionado |
| En Procesos y no aquí | ZEI1 |
| Áreas de 5S que esta app no tenía | Las 7 |

Es el mismo problema que tenía la lista de personas antes de la SPEC-042, y se
resuelve igual: un dueño, y las demás aplicaciones leen. Esta app es el dueño
porque es donde las máquinas se dan de alta y de baja de verdad.

## Las dos llaves

Ninguna de las dos aplicaciones puede cambiar su identificador sin perder
historial:

- **Las OT guardan la máquina por nombre** (`equipo: "Omega"`), no por `id`.
  Renombrar la máquina a `OME1` dejaría huérfanas las órdenes ya levantadas.
- **Las auditorías de Procesos** guardan `maquinaId: "FL1"`, mientras aquí la
  misma máquina es `mq01`.

Así que la ficha carga las dos llaves y nadie migra nada. Lo que ya existía
conserva su significado exacto:

| Campo | Qué es | Quién lo usa |
|---|---|---|
| `id` | `mq01`. Llave del documento | Esta app |
| `nombre` | `Omega`. **Lo que guardan las OT. No se toca.** | Esta app |
| `desc` | La advertencia que se pinta con ⚠ al elegir equipo | Esta app |
| `clave` | `OME1`. La llave con la que pregunta Procesos | Procesos |
| `familia` | `Digital`. Agrupa en los filtros de Procesos y da el área en Producción | Procesos, Producción |
| `descripcion` | `Suajadora`. Texto legible, distinto de `desc` | Procesos |
| `usos.cincoS` | Si la audita 5S y condiciones | Procesos |
| `usos.proceso` | Si la audita validación de proceso | Procesos |
| `naves` | En qué naves aplica | Ambas |
| `activo` | Una baja desaparece de las dos a la vez | Ambas |

`desc` y `descripcion` son dos cosas distintas a propósito: la primera es una
advertencia operativa («Indicar qué aire requiere atención»), la segunda es el
nombre largo de la máquina. Juntarlas haría que Procesos mostrara advertencias
como descripción, o que esta app pintara ⚠ sobre un texto que no advierte nada.

## Zonas de planta

Las auditorías de 5S también revisan áreas, no solo máquinas. Esa lista vivía
duplicada en Procesos y aquí no existía.

Van en **`manto_db/zonas`, su propia colección**, no revueltas con `maquinas`.
Si estuvieran ahí aparecerían en el selector de equipo al levantar una OT y
contarían como máquina en el cálculo de disponibilidad, que es justo la clase de
consecuencia que no se quiere.

No se confunden con `infraestructura`, que es otra cosa: 53 lugares con detalle
de oficinas y vestidores, para asignar OT por ubicación. Las zonas son 7 y son
las que auditan 5S.

## Flujo principal — alta y baja

1. Administración → Catálogos → Máquinas, o → Zonas de planta.
2. En una máquina que se audita, la **clave de Procesos es obligatoria**: sin
   ella la máquina quedaría marcada como auditable y no aparecería en ninguna
   lista de Procesos.
3. Una clave repetida se rechaza, contra máquinas **y** zonas: dos registros con
   la misma clave harían que Procesos viera las auditorías de uno como del otro.
4. Al guardar, se mueve `manto_db/catalogoVer`.

## El sello de versión

`manto_db/catalogoVer` es un número de unos quince bytes que solo se mueve
cuando `maquinas` o `zonas` cambian de verdad.

Las otras aplicaciones leen ese número primero y descargan las listas completas
—unos 8 KB— solo cuando cambió. Sin el sello, cada apertura de Procesos en cada
aparato pagaría los 8 KB para descubrir que el catálogo es el mismo de ayer.
Realtime Database cobra por bytes bajados, así que eso se suma.

## Migración de las instalaciones que ya corren

La base en producción tiene `maquinas` con la forma vieja: sin `clave`, sin
`familia`, sin `usos`. Al arrancar, el listener sobreescribe los valores por
defecto con lo que hay en la nube, así que los campos nuevos nunca llegarían
solos.

`completarCamposCatalogo()` los rellena por `id` y **solo los que faltan**: lo
que alguien haya editado a mano —nombre, naves, advertencia, baja— no se pisa.
Es idempotente, así que la segunda pasada no encuentra nada y no vuelve a
escribir; por eso no hace ciclo con el listener que la dispara.

Una máquina dada de alta a mano antes de este cambio no está en los valores por
defecto: se le ponen valores neutros y queda como equipo que solo atiende
Mantenimiento, que es lo que era.

## Postcondiciones

- `manto_db/maquinas` tiene 48 registros con los campos nuevos; 27 marcados como
  auditables.
- `manto_db/zonas` tiene 7 registros.
- Nada del flujo de OT cambió: ni el selector de equipo, ni el cálculo de
  disponibilidad, ni las órdenes ya levantadas.

## Pendiente

**ZEI1** —la impresora digital— existe en Procesos y no aquí. Se da de alta
desde Administración → Catálogos → Máquinas, con clave `ZEI1`, familia `Digital`
y las dos auditorías marcadas. Hasta entonces el catálogo publica 34 registros
en lugar de 35.

---

# SPEC-059 — El folio lo asigna el servidor, y las otras apps pueden levantar OT

**Actor** — Cualquier solicitante de esta app, e Ingeniería de Procesos al
cerrar un check de condiciones.

## El folio: un bug que ya existía

Así se asignaba:

```
var id = String(DB.folioSig).padStart(6,'0');
DB.folioSig++;
```

`DB.folioSig` es una copia en memoria del contador que vive en Firebase. Cada
aparato lo lee, lo usa, le suma uno y lo reescribe. Entre leer y escribir no hay
nada que impida que otro haga lo mismo.

Simulado con tres solicitantes creando al mismo tiempo, el resultado es
`000042`, `000042`, `000042`: **tres órdenes con el mismo folio**, y el contador
avanzando uno en lugar de tres. Es raro que coincidan en el mismo segundo, por
eso no se había visto, pero el riesgo estaba desde el principio y crece con cada
aparato conectado.

`apartarFolio()` lo resuelve con una **transacción**, que el servidor atiende de
una en una. Probado con veinte altas simultáneas desde las dos apps: veinte
folios distintos y contiguos, del `000042` al `000061`.

Un contador ausente, en cero, negativo o con basura adentro devuelve `000001` en
lugar de romperse.

### Si no hay servidor

Esta app **sí** cae de vuelta al contador local, y la OT queda marcada con
`folioLocal: true`. Es mejor una OT con folio dudoso que una OT perdida: quien
la levanta está reportando una falla y no puede quedarse sin registrarla.

Ingeniería de Procesos **no** tiene ese respaldo: si el servidor no confirma, no
levanta nada y pide que se intente otra vez. Un folio inventado desde allá
chocaría con una orden real y nadie podría rastrearlo.

### El candado del doble toque

Apartar el folio es un viaje a la red, así que entre el toque y el cambio de
pantalla hay una pausa que antes no existía. Sin `_creandoOT`, un doble toque
sobre «Enviar solicitud» crearía dos órdenes. El botón se deshabilita y dice
«Enviando…» mientras tanto.

## `abiertasPorMaquina` — qué OT están abiertas en cada máquina

Procesos necesita, al terminar un check, las OT abiertas de esa máquina.
Pedirlas de `ots` sería carísimo: las reglas no tienen `.indexOn`, así que una
consulta filtrada descarga el nodo completo —de 123 a 613 KB por revisión— y
Realtime Database cobra por bytes bajados.

Así que esta app publica un resumen por máquina con lo justo para decidir:

```
manto_db/abiertasPorMaquina/<clave>/<idOT>
   folio, desc (140 car.), status, prioridad, fechaAlta, origen
```

Unos 525 bytes por máquina en lugar de cientos de kilobytes, y Procesos lee solo
la máquina que acaba de auditar.

Se mantiene **por elemento**, dentro del mismo `update` que ya iba a salir: una
OT que cambia mueve una sola ruta. No se reconstruye el índice completo, que
sería escribir las 48 máquinas en cada movimiento.

La clave es la de la SPEC-058 (`OME1`), no el nombre, porque es con la que
pregunta Procesos. El `equipo` de la OT guarda el nombre (`Omega`), así que el
catálogo hace de traductor.

### Por qué se lee el índice al arrancar

`_snapIdx` arranca vacío en cada carga. Sin leer una vez lo ya publicado
pasarían dos cosas: cada recarga reescribiría el índice completo aunque nada
haya cambiado, y una OT cerrada mientras el aparato estaba apagado se quedaría
en el índice para siempre, porque no habría con qué notarla.

Es una lectura (`once`), no un listener: el índice lo escribe esta app y no
necesita enterarse de lo que escriben los demás.

### Lo que no entra al índice

Las OT de `MTTO-SEGURIDAD` guardan el tipo de riesgo en `equipo`, y las de
infraestructura un área. Ninguna corresponde a una máquina del catálogo: no
entran y no hay nada que corregir.

## `notificarA` y `urlApp`

El aviso de OT nueva lo manda el aparato que la crea. Si Procesos va a levantar
OT, necesita la lista de nóminas de Mantenimiento activo, y pedirla a la suite
le costaría leer el padrón completo para filtrar un departamento.

Se publica ya filtrada, junto con la dirección de esta app para que el aviso
abra aquí al tocarlo. La dirección se publica en lugar de dejarla escrita allá
porque va a cambiar cuando el hosting se mude a Firebase Hosting.

Si la lista sale vacía no se publica: es mejor conservar la última buena que
dejar a Procesos sin a quién avisar.

## La OT nacida de una auditoría

Lleva `origen: 'AUDITORIA'` más `auditoriaTipo`, `auditoriaFecha`, `auditor` y
`hallazgoTexto`. Se distingue con un distintivo en las tres listas —solicitante,
técnico y supervisor— y el detalle muestra de qué auditoría salió y quién la
levantó.

Importa separarlas: son las que miden si el programa de 5S y condiciones sirve
de algo. Con este campo se puede saber cuántas OT nacen de auditorías y cuántas
de ésas se cierran, en lugar de suponer que el hallazgo se atendió porque se
levantó un papel.

## Lo que Procesos puede y no puede hacer

Solo levantar. Tomar la orden, asignar técnico, registrar actividades,
refacciones, pausas y cierre siguen siendo de esta app. Procesos escribe en dos
rutas —`ots/<folio>` y `abiertasPorMaquina/<clave>/<folio>`— en una sola
operación atómica, así que no puede quedar una OT que Procesos no vea en el
índice ni una entrada de índice sin orden detrás.

Levanta siempre con tipo `MTTO-MAQ-PROD`, incluso cuando el hallazgo es de
seguridad: `MTTO-SEGURIDAD` cambia el significado de `equipo` —en lugar de la
máquina guarda el tipo de riesgo— y la orden dejaría de poder ligarse a una
máquina. La urgencia viaja por `prioridad`.

## Acotado en la SPEC-061

Procesos ya no entra de forma anónima. Con su credencial (`app: 'procesos'`)
solo lee las rutas que necesita y solo puede **crear** OT de auditoría a nombre
de quien la levanta, más su entrada en el índice. No puede modificar ni borrar
órdenes existentes.

Desde la v2.20.1, la app de Producción lee `manto_db/maquinas` con una
credencial de este proyecto que dice `app: 'produccion'` (la firma el mismo
worker, con `base: 'manto'`). Es lo único que puede leer: ni OT, ni personal,
ni escribir nada. El catálogo de máquinas de Mantenimiento es el de Producción
(SPEC-003 de Producción).

---

# Anexo A — Modelo de datos en Firebase

```
manto_db/
├── ots/                  (array de Órdenes de Trabajo)
│   └── [n]/
│       ├── folio: "#000001"
│       ├── desc: "descripción"
│       ├── tipoServicio: "MAQUINARIA"
│       ├── nave: "A1"
│       ├── equipo: "FL1"
│       ├── prioridad: "Normal"
│       ├── solicitante: {nomina, nombre}
│       ├── tecnicos: [{nomina, nombre, confirmado, fechaToma}]
│       ├── tipoProblema: "Mecánico"
│       ├── actividades: [...]
│       ├── refacciones: [...]
│       ├── status: "abierto" | "proceso" | "espera" | "validar" | "cerrado"
│       ├── errorOperativo: bool
│       ├── motivoEspera: "string"
│       ├── fechaCreacion, fechaConclusion, fechaCierre: timestamps
│
├── folioSig: 1           (contador de folio, reinicia a 1 si ots está vacío)
│
├── operativo/            (atributos propios de Mantenimiento, por nómina)
│   └── <nomina>/ {turno, tiposOT: [...], obs}
│                          identidad, nombre, puesto, depto y papel NO viven
│                          aquí: vienen de la suite (SPEC-042)
│
├── tiposServicio/        (3 tipos)
├── naves/                (4 naves)
├── maquinas/             (48 máquinas — SPEC-058)
│   └── [n]/
│       ├── id: "mq01"              llave del documento
│       ├── nombre: "Omega"         lo que guardan las OT. NO se toca
│       ├── desc: "..."             advertencia con ⚠ al elegir equipo
│       ├── clave: "OME1"           la llave con la que pregunta Procesos
│       ├── familia: "Digital"      agrupa en los filtros de Procesos y Producción
│       ├── descripcion: "Suajadora"  nombre largo, distinto de `desc`
│       ├── usos: {cincoS, proceso} qué auditorías le aplican
│       ├── naves: ["A1","A2"]
│       └── activo: bool
│
├── zonas/                (7 áreas que audita 5S — SPEC-058)
│   └── [n]/ {id, clave, nombre, familia, descripcion, naves, activo}
│                          aparte de `maquinas` a propósito: no son equipo de
│                          OT y no deben contar como máquina activa
│
├── catalogoVer: 1759...  (sello de versión del catálogo — SPEC-058)
│                          se mueve solo cuando maquinas o zonas cambian; las
│                          otras apps lo leen antes de bajar las listas
│
├── abiertasPorMaquina/   (índice de OT abiertas — SPEC-059)
│   └── <clave>/<idOT>/   clave de la SPEC-058: OME1, no 'Omega'
│       ├── folio, desc (140 car.), status, prioridad, fechaAlta, origen
│                          ~525 bytes por máquina. Procesos lee solo la máquina
│                          que auditó, en lugar de descargar `ots` completo
│
├── notificarA: [...]     (nóminas de Mantenimiento activo — SPEC-059)
│                          para que Procesos sepa a quién avisar sin leer el
│                          padrón completo de la suite
│
├── urlApp: "https://..." (dirección de esta app — SPEC-059)
│                          para que el aviso que manda Procesos abra aquí
│
└── infraestructura/      (53 áreas, para ubicar OT. No son las zonas de 5S)
```

---

# Anexo B — Estados de una OT

```
        ┌─────────┐
        │ abierto │ ◄─────────────────┐
        └────┬────┘                   │
             │ técnico toma           │ solicitante rechaza
             ▼                        │
        ┌─────────┐                   │
        │ proceso │ ◄──────┐          │
        └────┬────┘        │          │
             │             │ reactivar│
   ┌─────────┴─────────┐   │          │
   │                   │   │          │
   ▼                   ▼   │          │
┌──────┐         ┌────────┴┐          │
│espera│         │ validar │──────────┘
└──────┘         └────┬────┘
   │                  │ solicitante valida
   └─► proceso        ▼
                 ┌─────────┐
                 │ cerrado │ (estado final)
                 └─────────┘
```

---

# Cambios a implementar (pendientes detectados)

Estos son ajustes al código actual para alinearlo con las specs:

| # | Pendiente | Spec relacionada |
|---|---|---|
| 1 | Implementar reinicio de `folioSig` cuando `ots` está vacío | SPEC-002 |
| 2 | Verificar que rechazar cierre limpia array de técnicos | SPEC-007 |
| 3 | Documentar oficialmente el flujo multi-técnico en el código | SPEC-003 |

---

*Las especificaciones de la SPEC-046 en adelante se agregaron después de los anexos, en el orden en que se incorporaron.*
*Cualquier cambio a la app debe iniciar actualizando este documento.*

---

## SPEC-046 — Los tiempos de comedor dejan de ser catálogo

**Problema.** `comidas` estaba en `CATALOGOS_FB`, el grupo que se escribe y se
lee completo. Pero no es un catálogo: es una bitácora que crece con cada comida
marcada y nunca se limpia. Cada registro nuevo reescribía el arreglo entero y
todos los dispositivos conectados lo volvían a descargar completo, de modo que
el costo de marcar una comida era el peso acumulado de todas las anteriores
multiplicado por cada aparato encendido. Crecía al cuadrado.

**Decisión.** `comidas` pasa a `COLECCIONES_FB` y viaja elemento por elemento,
igual que las órdenes de trabajo y las notificaciones. Al marcar una comida solo
se transmite ese registro.

- **Los datos guardados con el formato viejo se migran solos.** Llegan con llave
  numérica (0, 1, 2…), lo que activa la misma bandera que ya usaban las OT, y se
  reescriben indexados por su `id`. No hace falta tocar nada a mano.
- **Los registros de más de 30 días se archivan**, no se borran: se mueven a
  `manto_db_archivo/comidas`, donde siguen consultables desde la consola de
  Firebase pero dejan de viajar a los dispositivos en cada reconexión. La app
  solo consulta si alguien está en su comida ahora y si ya la tomó en el bloque
  de turno vigente; nada mira más atrás.
- **El corte se mide por el fin de la comida**, no por su inicio: mientras la
  ventana siga abierta el registro está en uso, aunque haya empezado antes.
- **Una fecha ilegible o ausente conserva el registro.** Ante la duda no se
  archiva: perder un dato pesa más que sincronizar uno de más.
- **El movimiento es una sola escritura atómica**, así que no puede quedar un
  registro borrado del nodo vivo y ausente del archivo.
- **Solo lo ejecuta un administrador.** Es idempotente y no haría daño si
  coincidieran varios, pero con ocho aparatos conectados sería repetir ocho
  veces el mismo trabajo.
- **Se intenta al arrancar y también al iniciar sesión.** Sin sesión guardada,
  los listeners se levantan antes del login y en ese momento no se sabe todavía
  quién entró ni con qué papel.

**Pendiente conocido.** Las notificaciones tampoco se limpian nunca. Viajan por
elemento, así que no tienen el defecto cuadrático, pero siguen acumulándose y
se descargan enteras en cada arranque.

---

## SPEC-047 — Las notificaciones del supervisor se eliminan

**Hallazgo.** El perfilador de Firebase mostró que `manto_db/notifs` era el 74%
de toda la descarga del proyecto: 12.26 MB en media hora, contra 3.78 MB de las
órdenes de trabajo y 118 KB de las comidas. Cada conexión bajaba 291 KB solo de
avisos, sobre una base que entera pesaba 460 KB.

Al revisar por qué, apareció la causa de fondo: **diez de los diecisiete avisos
que generaba el sistema iban dirigidos al supervisor, y el supervisor nunca tuvo
pantalla donde verlos.** Existía una llamada a `updateNotifDot('sup-notif-dot',
…)`, pero ese elemento no está en el documento: nadie lo dibujó nunca. Sin
pantalla que los mostrara, tampoco había nada que los marcara como leídos, así
que se acumulaban desde el primer día.

**Decisión.** El supervisor se entera por el push de OneSignal, que es un
servicio aparte y no consume esta base. Los diez avisos dirigidos a él se
eliminan del código, junto con la llamada al indicador inexistente. Los ya
guardados se archivan.

- **El costo no lo provocaba crear avisos.** La app escucha por elemento, así
  que un aviso nuevo viaja solo. El gasto ocurre **al conectarse**: un
  dispositivo que se engancha recibe todas las notificaciones existentes, una
  por una, porque acaba de llegar y no tiene ninguna. En planta, cada teléfono
  se reconecta decenas de veces al día.
- **Retención de las que sí se ven.** Las del solicitante y el técnico se
  archivan pasados `DIAS_NOTIFS_VIVAS` días (15). Esas sí tienen pantalla y sí
  se marcan como leídas, pero cumplido el plazo el dato vive igual en la orden.
- **Sin fecha legible se conserva.** Perder un dato pesa más que sincronizar
  uno de más.
- **Se archiva por tandas de 200.** Lo acumulado puede ser de miles de
  registros y una sola escritura con todos sería enorme. Cada tanda es atómica:
  un corte a media limpieza deja tandas completas, nunca un registro a medias.

**Por qué no se usó `limitToLast` en el listener.** Parecía la solución obvia
—limitar a los últimos N y olvidarse—, pero es peligrosa con este código.
`flushDB` borra de Firebase todo hijo que esté en `_snap` y ya no esté en
`DB[col]`. Con `limitToLast`, al entrar un aviso nuevo Firebase dispara
`child_removed` del más viejo, `_quitarHijo` lo saca del arreglo local y en el
siguiente guardado `flushDB` lo **borraría de la base**, no solo de la pantalla.
Sería una pérdida de datos silenciosa. El archivado explícito evita esa trampa;
usar `limitToLast` exigiría antes rehacer la lógica de borrado de `flushDB`.

---

## SPEC-048 — La dirección del sitio se deduce, no se escribe

**Problema.** La dirección de la aplicación estaba escrita a mano apuntando a
la cuenta personal desde la que se publicaba. Al trasladar el repositorio a la
organización, los avisos push habrían seguido abriendo una página que ya no
existe, y nadie se habría enterado hasta que alguien tocara una notificación.

**Decisión.** `urlDeLaApp()` la deduce de `location` en tiempo de ejecución.
Funciona en cualquier cuenta o dominio sin tocar código, y un traslado futuro ya
no exige recordarlo.

- **Se conserva solo la primera carpeta de la ruta**, que en GitHub Pages es el
  nombre del repositorio.
- **Un segmento con punto se trata como archivo, no como carpeta**, por si algún
  día la app vive en la raíz de un dominio propio y se abre como `/index.html`.

**Lo que no cambió y por qué.** El nombre del repositorio sigue siendo
`Mantenimiento-Impredimex`, así que la ruta `/Mantenimiento-Impredimex/`
continúa siendo válida después del traslado. Eso deja intactos `manifest.json`
—su `start_url` y su `scope`— y el registro del trabajador de servicio de
OneSignal. Solo cambia el dominio, no la ruta.

**Dependencia personal que sigue abierta.** El envío de push pasa por un
trabajador de Cloudflare en la cuenta personal
(`mantoapp-push.victormorenogarcia05.workers.dev`). No estorba para el traslado
del repositorio, pero es el último punto de la aplicación que no vive en la
organización.

---

## SPEC-049 — Se entra con la sesión de la suite

**Problema.** Al llegar desde el portal, o desde otra aplicación de la suite,
Mantenimiento volvía a pedir la clave aunque la persona ya estuviera dentro.
Recursos Humanos y EPP no lo hacen.

La causa era que solo miraba su propia sesión guardada (`restoreSession`, en
`sessionStorage`, que es de esta app y de esta pestaña). El manejador de
`onAuthStateChanged` sí detectaba la sesión de la suite, pero únicamente
recargaba el personal **si esta app ya tenía sesión propia**; con `currentUser`
vacío no hacía nada y la pantalla de acceso se quedaba puesta.

**Por qué no se podía antes.** La sesión de Firebase se comparte entre páginas
del mismo origen. Mientras el repositorio vivió en la cuenta personal, la app
corría en otro dominio y no había sesión que adoptar. Esto es posible **desde**
el traslado a la organización, no antes.

**Decisión.** Si hay sesión de la suite y esta app no la ha adoptado, se entra
con ella llamando a `abrirSesion(user)`, la misma función del acceso manual. No
se duplica la comprobación de permisos: sigue siendo la de siempre —registro
activo, acceso a esta app, papel asignado.

- **Una bandera impide entrar dos veces.** `abrirSesion` es asíncrona y un
  segundo disparo de `onAuthStateChanged` llegaría antes de que el primero
  haya puesto `currentUser`.
- **Un rechazo legítimo deja la pantalla de acceso a la vista con su motivo**
  —sin registro, dado de baja, sin acceso a esta app— en lugar de entrar a
  medias.
- **No se cierra la sesión de la suite al rechazar.** Que alguien no tenga
  acceso a Mantenimiento no lo saca de las demás aplicaciones; hacerlo lo
  expulsaría del portal por abrir la app equivocada.

---

## SPEC-050 — Encabezado estándar de la suite

### Alcance

El encabezado es el mismo en las cinco aplicaciones de la suite. Está definido
en la SPEC-035 del repositorio `rrhh-pwa`, que es la referencia. Esta app era la
única distinta: no tenía barra de marca, sino una barra de título por pantalla,
y por eso la aplicación del estándar aquí cambió más cosas que en las demás.

### Qué hace

- **Un solo encabezado arriba de todas las pantallas**, para los cuatro papeles.
  Marca en Jost a la izquierda con «MANTENIMIENTO» debajo; botón de portal y
  círculo de la nómina a la derecha; nombre y puesto centrados en pantalla ancha.
- **Las pestañas de abajo siguen siendo la navegación.** No se tocaron.
- **Se oculta en la pantalla de entrada** y aparece al identificarse. Lo decide
  `showPage()`, así cubre también la sesión que sobrevive a F5 y el cambio de
  papel del administrador.
- **Queda fijo sin `position: sticky`.** El documento no se desplaza: cada
  pantalla tiene su propio desplazamiento debajo del encabezado. Por eso mide
  **56 px fijos**, y cada página se acorta exactamente eso
  (`body.con-hdr .page`).
- **El punto de conexión refleja la conexión real a Firebase**
  (`.info/connected`), no solo si el teléfono tiene red: verde conectado, rojo
  sin conexión, ámbar parpadeando mientras sincroniza. Es más preciso que en las
  otras apps, que usan lo que reporta el teléfono.
- **Panel al tocar la nómina**: nombre, puesto, conexión, nómina y papel, más
  «Ir al portal» y «Cerrar sesión».

### Qué se retiró

- **Las barras de título de las doce pantallas principales**: Mis solicitudes,
  Notificaciones y Mi perfil del solicitante; Mis órdenes, Historial y Mi perfil
  del técnico; Todas las OT, Técnicos, Turnos, Preventivo y Mi perfil del
  supervisor; y el Panel de administración. Solo repetían el nombre de la
  pestaña que ya está marcada abajo.
- **Los tres saludos** que vivían en esas barras («Hola, …», el nombre del
  técnico, el del administrador). El código que los escribía se ajustó: si se
  hubiera quitado solo el elemento, la app habría fallado justo al entrar.
- **El indicador flotante de conexión** con su mini botón de salida, de la
  esquina superior derecha. Sigue en la pantalla de entrada; después se esconde,
  porque quedaría encimado sobre los botones del encabezado.

### Qué se conservó

- **Las barras de las subpantallas**: nueva solicitud, detalle de OT, registrar
  actividad, poner en espera, rol de turnos, programa preventivo y las de
  administración. Llevan la flecha de regreso y datos propios como el número y
  el estado de la OT; sin ellas no habría forma de volver.
- **El turno del técnico.** Se mostraba en la barra de «Mis órdenes»; ahora va
  en el panel de la sesión.

### Defectos corregidos de paso

- **El botón de Excel de «Todas las OT» y el de cerrar sesión del administrador
  eran invisibles.** Tenían el icono en blanco sobre la barra, que había pasado a
  blanca. El Excel vuelve como botón redondo verde, igual que en las demás apps;
  cerrar sesión, al panel.

---

## SPEC-051 — Abrir sin mostrar la contraseña de paso

### Por qué

Al pasar del portal a una app, o de una app al portal, se veía un instante la
pantalla de contraseña aunque ya hubiera sesión. Cada página arrancaba con la
contraseña a la vista y solo la escondía cuando Firebase confirmaba la sesión y
terminaba de leer la ficha del padrón: entre medio segundo y un segundo y medio.

### Cómo funciona

- **Las seis páginas de la suite comparten una nota** en el almacenamiento del
  navegador (`impredimex:sesion`), porque viven en el mismo dominio. Se escribe
  al abrir sesión y se borra al cerrarla, o cuando Firebase dice que no la hay.
- **Un bloque en la cabecera de `index.html` la lee antes de dibujar nada.** Si
  hay sesión, cubre la pantalla con la marca IMPREDIMEX mientras la app termina
  de abrir. Si no la hay, la contraseña aparece al instante.
- **Si la nota miente** —la sesión expiró—, la marca dura un momento y aparece
  la contraseña, que es lo correcto.
- **Red de seguridad:** si en 8 segundos la app no terminó de abrir, la marca se
  quita sola. Nadie se queda viendo la marca sin salida.
- **Al mostrar un error de acceso la marca se quita siempre**, o taparía el
  mensaje con el motivo.
- La marca se dibuja con `html::after`, sin tocar el contenido de la página.

### Particular de esta app

- **El aviso sale de `showPage()`**: pasar a una página de papel es sesión
  confirmada; volver a la de entrada es que ya no hay. Así cubre también la
  sesión guardada que sobrevive a F5 y el cambio de papel del administrador.
- **Sin sesión y sin nada guardado, la app no hacía nada**, porque la
  contraseña ya estaba a la vista. Ahora quita la marca en ese caso; si no, la
  tendría tapada 8 segundos.

---

## SPEC-052 — La pantalla de administrador existe desde el arranque

### Por qué

Al volver a la app en la misma ventana —por ejemplo, del portal a
Mantenimiento—, el administrador quedaba ante una pantalla en blanco, sin
encabezado y sin ningún error en la consola. Los demás papeles no.

### Causa

`restoreSession()` recupera la sesión guardada en `sessionStorage` y corre
**mientras el navegador todavía está leyendo el archivo**. Las pantallas del
solicitante, el técnico y el supervisor están escritas antes del código, pero
la del administrador —con sus seis ventanas emergentes— estaba al final,
después de él. En ese instante todavía no existía.

`showPage()` escondía la pantalla de entrada, no encontraba la de
administrador y fallaba. El fallo lo atrapaba un `catch` que no avisaba nada.
Como `currentUser` ya estaba puesto, el vigilante de Firebase creía que la
sesión estaba abierta y no dibujaba ninguna pantalla.

Era un defecto antiguo: solo se manifiesta al regresar a la app en la misma
ventana, con una sesión de administrador guardada.

### Reglas

- **Toda pantalla y ventana emergente va antes del código.** Nada de marcado
  después del último `</script>`: cualquier código que corra al cargar
  podría no encontrarlo.
- **`restoreSession()` ya no falla en silencio.** Si algo sale mal, lo registra
  en la consola, deja `currentUser` en vacío y vuelve a la pantalla de entrada,
  para que el vigilante de Firebase abra la sesión por su lado.

---

## SPEC-053 — Se retira la pantalla azul de bienvenida

### Por qué

Mantenimiento tenía una pantalla azul con «IMPREDIMEX» y la frase «Sumamos más
cuando sumamos todos». Aparecía en cada apertura y no se quitaba hasta que el
navegador terminaba de descargar todo —Firebase, las notificaciones, las
fuentes— y luego esperaba un segundo y medio más a propósito: en el teléfono,
tres o cuatro segundos.

Con el arranque sin parpadeo (SPEC-051) convivían dos pantallas de marca:
primero la blanca, mientras se confirma la sesión, y al quitarse aparecía la
azul debajo, que seguía esperando su turno. Se percibía como una pantalla
inicial de más.

### Qué cambia

- **Se retiró la pantalla azul y su código.** La marca al abrir es ahora la
  misma blanca de las demás apps de la suite.
- **La frase no se conserva en ningún lado**, por decisión expresa: se prefirió
  que Mantenimiento abra igual que las otras cinco.
- Sin sesión, la contraseña aparece al instante, sin la espera de antes.

---

## SPEC-054 — La sesión guardada se restaura al final del código

### Por qué

Al llegar desde la suite, el administrador veía un instante la pantalla de
contraseña antes de entrar. Los otros papeles no.

### Causa

`restoreSession()` corría a media página, y la pantalla del administrador
necesita variables declaradas con `let` más abajo (`admStatusFilter`,
`personalEditar`, `personalBajaId`). JavaScript no permite leer una variable
`let` antes de su línea: `initAdmin()` → `renderPersonal()` fallaba con
*Cannot access 'admStatusFilter' before initialization*.

Desde la SPEC-052 ese fallo ya no dejaba la pantalla en blanco: regresaba a la
de contraseña y Firebase abría la sesión por su lado un momento después. Ese
regreso era el parpadeo.

### Regla

- **`restoreSession()` es la última instrucción del bloque de código.** Así
  todas las variables y funciones ya existen cuando se dibuja cualquier
  pantalla.
- Lo que corre entre su lugar anterior y el final —`initFirebase()`,
  `initSuite()` y el vigilante de la suite— solo registra avisos que llegan
  después, así que no depende de que la sesión ya se haya restaurado.

### Verificación

Se corrió el código real completo en un navegador simulado, con Firebase y las
notificaciones sustituidos por imitaciones. Con el orden anterior se reprodujo
el error y la caída a la contraseña; con el nuevo, los cuatro papeles entran
directo a su pantalla.

---

## SPEC-055 — Filtro por máquina y tablas ordenables en los indicadores

### Filtro por máquina

Se agrega un tercer filtro, junto a periodo y técnico.

- **Aplica a los seis indicadores**, a diferencia del de técnico. Todos son
  métricas de máquina o de su programa, así que todos tienen sentido acotados a
  una: MTBF y MTTR de esa máquina, su disponibilidad, sus correctivas, su
  comparación contra el periodo anterior y su programa preventivo.
- **Con una máquina elegida, la disponibilidad se calcula sobre esa sola
  máquina**, no sobre las 51. Si no, el número no significaría nada.
- **Las opciones salen de los equipos que aparecen en las OT de maquinaria**, no
  del catálogo. Así ninguna opción puede quedar sin coincidir con los datos por
  una diferencia de nombre.
- **Si la máquina elegida deja de aparecer en los datos, el filtro vuelve a
  «todas»**, en vez de quedarse como un filtro invisible que no cuadra con nada.

### Tablas ordenables

Cada encabezado de las tablas de detalle ordena al pulsarlo: un clic de menor a
mayor, el siguiente al revés, con una flecha que lo indica.

- **Se ordena por el dato, no por el texto de la celda.** Cada columna declara
  si es texto, número o fecha. Ordenar por texto pondría «45 min» antes que
  «3 h», y «10/01» antes que «2/12».
- **El texto ordena de forma natural**: «Prensa 2» antes que «Prensa 10».
- **Cada tabla abre con el orden más útil**: MTBF por el intervalo más largo,
  MTTR por la reparación más tardada, disponibilidad por el paro más largo,
  correctivas por el cierre más reciente, y el preventivo por fecha.
- **El orden se recuerda por indicador** mientras la pantalla esté abierta.
- Reordenar **no recalcula nada**: se reordena lo que ya está en pantalla.

---

## SPEC-056 — Filtros en un renglón, y exportar el detalle

### Filtros

Periodo, técnico y máquina van en un solo renglón. Se reparten el ancho por
igual y, cuando no caben —en un teléfono—, **bajan en lugar de encogerse** hasta
no poder leerse.

### Dos columnas más en OT correctivas cerradas

- **Tiempo total:** de la alta al cierre, **sin descontar esperas**. Es a
  propósito distinto del de MTTR, que sí las descuenta: uno dice cuánto estuvo
  abierta la orden y el otro cuánto se trabajó en ella. Ver las dos juntas
  muestra cuánto se fue en esperar.
- **Técnicos:** quiénes intervinieron, separados por coma. Una raya si la orden
  se cerró sin técnico asignado.

Las dos ordenan como el resto (SPEC-055): el tiempo por duración real.

### Exportar

Cada tabla de detalle trae dos botones redondos junto a su título, **con el
mismo trazo que en Recursos Humanos**: círculo de 32 px con zona de toque de 44,
verde para Excel y rojo para PDF.

- **Se exporta lo que se ve**: las mismas columnas y **el mismo orden** que haya
  en pantalla en ese momento.
- **Las celdas van como texto**, sin marcado: los saltos de línea pasan a un
  espacio para que una celda no traiga etiquetas dentro.
- **El archivo deja constancia de los filtros** —periodo, técnico, máquina y
  cuándo se generó—, para que se explique solo fuera de la app.
- **El PDF sale por la ventana de impresión del navegador**, que es de donde se
  guarda como PDF. Así no hace falta traer otra librería solo para esto: la app
  ya usa este camino para el programa preventivo. Si el navegador bloquea la
  ventana emergente, se avisa.
- **Sin filas no se exporta nada** y se dice.

---

## SPEC-057 — Se retiran los avisos dentro de la app

### Por qué

La colección de avisos era **la partida más grande del consumo de datos**: en la
medición de septiembre, 12.26 MB de 16.6 MB en media hora, el 74 %. La causa no
es crear avisos, es **conectarse**: la app se suscribía a esa colección al
arrancar, sin importar el papel ni la pantalla, y cada dispositivo que se
enganchaba descargaba todos los avisos vivos, uno por uno. En planta cada
teléfono se reconecta decenas de veces al día.

La SPEC-047 quitó los del supervisor, que nadie leía. Esto quita el resto.

### Por qué se puede quitar sin perder nada

- **El aviso lo da el push de OneSignal**, que no toca esta base.
- **El estado se ve en la lista de OT.** El solicitante lo ve en «Mis OT» y el
  técnico en la suya: el aviso no decía nada que la lista no diga.

### Qué se retiró

- **La pestaña «Avisos» del solicitante**, en sus tres pantallas, y la pantalla
  correspondiente.
- **Los siete puntos que generaban avisos** —cinco para el técnico, dos para el
  solicitante—.
- **La suscripción a `notifs`.** Es lo único que de verdad baja el consumo:
  quitar solo la pestaña no habría cambiado nada, porque la suscripción corría
  igual.
- El archivado y la migración de esa colección, que ya no tienen qué hacer.

### Defecto corregido de paso

La pestaña **«Historial» del técnico mostraba notificaciones**, no su historial.
Existían dos funciones que escribían en la misma pantalla y la pestaña llamaba a
la equivocada. Ahora muestra sus órdenes cerradas, que es lo que anuncia.

### Lo que queda en la base

Lo ya guardado en `manto_db/notifs` se queda donde está. **No lo descarga
nadie**, porque la app dejó de escuchar esa colección, así que no cuesta
tráfico; solo ocupa almacenamiento y se puede borrar desde la consola de
Firebase cuando se quiera.

### Consecuencia aceptada

El push es ahora el único aviso en el momento, y no deja registro: quien no lo
vea no tiene dónde recuperarlo. No se pierde información —el estado sigue en la
lista de OT—, pero sí el «te avisamos».

---

## SPEC-060 — Respaldo de la base de datos

**Estado:** implementado

### Por qué

El plan gratuito de Firebase no respalda la Realtime Database. El respaldo
automático existe, pero solo en el plan Blaze. Hasta ahora la única copia era
la exportación manual desde la consola, que depende de que alguien se acuerde.

Se resuelve con dos piezas que se complementan:

- **Respaldo diario a Google Drive.** Un script de Google Apps Script corre
  solo cada noche y guarda una copia de la base en una carpeta de Drive. No
  depende de que nadie tenga la app abierta.
- **Botón en la app**, para el administrador, que descarga una copia en el
  momento al dispositivo donde está.

### Qué se respalda

**La base completa, desde la raíz**: `manto_db`, `manto_db_archivo` y
`respaldos`. El archivo es exactamente lo que devuelve la base, sin envoltura
ni campos agregados, para que se pueda restaurar tal cual con *Importar JSON*
en la consola de Firebase.

El padrón de personal **no** está aquí: vive en Firestore de
`impredimex-suite`. Se respalda exportándolo desde el Directorio de RRHH.

### Nombre del archivo

`Respaldo_Mantenimiento_AAAA-MM-DD_HHMM.json`, con la hora de la Ciudad de
México. El mismo formato en Drive y en la app, y el Excel con el mismo nombre
y extensión `.xlsx`.

### Copia en Excel

Además del JSON se genera un Excel **para consultar**, nunca para restaurar.
Lo que va anidado en cada OT se reparte en hojas ligadas por el folio:

| Hoja | Una fila por |
|---|---|
| Resumen | Totales y fecha de generación |
| OT | Orden de trabajo, vivas y archivadas, con estado, fechas, tiempos y costo |
| Técnicos por OT | Técnico que intervino en cada OT |
| Actividades | Actividad registrada |
| Refacciones | Refacción, con su importe |
| Esperas | Periodo de espera, con sus horas |
| Pausas | Técnico que dejó una OT para atender otra |
| Comentarios | Comentario de la bitácora de la OT |
| Máquinas, Zonas de planta, Naves, Infraestructura, Tipos de servicio, Técnicos — tipos de OT | Registro del catálogo |

Las columnas de los catálogos salen de los propios registros, así que un campo
nuevo aparece solo. Las fechas van como `AAAA-MM-DD HH:MM` en la hora de la
planta.

Rol de turnos, programa preventivo y comedor **no** van en el Excel: siguen
completos en el JSON.

**Una sola conversión.** La función `armarHojasRespaldo` existe idéntica en
`index.html` y en `respaldo-drive.gs`, para que los dos Excel tengan las mismas
hojas y columnas. Si se cambia una, se cambia la otra.

### Registro del último respaldo

```
respaldos/
├── app/    {fecha, nomina, nombre, bytes, archivo}   último botón usado
└── drive/  {fecha, bytes, archivo, excel}            última corrida del script
```

`fecha` es milisegundos desde 1970. Vive **fuera de `manto_db`** a propósito:
la sincronización de la app no lo toca y las otras aplicaciones de la suite no
lo descargan.

### Flujo principal — botón

1. Administración → **Respaldo de datos**.
2. La pantalla muestra el último respaldo de Drive y el último descargado desde
   la app, cada uno con su fecha y su tamaño.
3. **Preparar respaldo** lee la base completa una vez.
4. Al terminar aparecen **Guardar respaldo JSON**, con el tamaño, y
   **Descargar en Excel**. El JSON descarga el respaldo y lo registra en
   `respaldos/app`. El Excel solo descarga: no cuenta como respaldo porque no
   restaura.

Son dos toques y no uno a propósito: los navegadores, sobre todo en el
teléfono, bloquean una descarga que no viene directamente de un toque, y leer
la base toma un momento. Con un solo botón la descarga a veces no ocurriría y
nadie se enteraría.

### Flujo principal — Drive

1. El script pide al servicio `mantoapp-push` la credencial del respaldo,
   presentando el secreto guardado en las Propiedades del script, y la canjea
   por una sesión de Firebase (SPEC-061). Esa credencial solo permite leer la
   base y escribir `respaldos/drive`.
2. Descarga la base completa y verifica que sea JSON válido y que traiga
   `manto_db/ots`. Si no, se detiene sin guardar ni borrar nada.
3. Guarda el JSON en la carpeta *Respaldos MantoApp* de Drive. Después arma el
   Excel en una hoja de cálculo de Google temporal, lo exporta como `.xlsx` a la
   misma carpeta y manda la temporal a la papelera. Si el Excel falla, el JSON
   ya quedó guardado y el respaldo sigue siendo válido.
4. Manda a la papelera de Drive los respaldos de esa carpeta con más de 90
   días. Desde la papelera se recuperan durante 30 días más.
5. Escribe `respaldos/drive`.

La cuenta que usa el script es siempre la misma (`respaldo-drive`), así que no
se acumulan cuentas en Authentication.

### Aviso por respaldo vencido

En el panel del administrador aparece un aviso cuando **el respaldo más
reciente, de cualquiera de las dos fuentes, tiene más de 7 días** o no hay
ninguno registrado.

Con el script corriendo, el aviso no debería verse nunca. Si aparece, lo más
probable es que el script haya dejado de correr: así el aviso sirve también
para vigilar el respaldo de Drive.

### Reglas de negocio

- **Solo el administrador** ve el módulo. El archivo contiene toda la
  operación, incluidos los nombres de quienes levantaron y atendieron cada OT.
- **Se lee la base una vez por respaldo.** En la medición de septiembre de
  2026 la base pesaba unos 460 KB; un respaldo diario es menos del 1 % de los
  10 GB de descarga al mes del plan gratuito.
- **El script no lleva secretos en el código.** El secreto que abre su
  credencial vive en las Propiedades del script y en el worker, no en el
  repositorio (SPEC-061).
- **Si se activa App Check con aplicación obligatoria (SPEC-044), el script
  deja de poder leer la base.** Antes de exigirlo hay que darle al script un
  testigo de depuración de App Check o cambiar su forma de autenticarse. El
  aviso de respaldo vencido lo haría notar a los 7 días.
- **Un respaldo fallido no borra nada.** La limpieza de archivos viejos solo
  corre después de guardar el nuevo.

### Flujos alternativos

- **Sin conexión:** el botón avisa que no se pudo leer la base y no descarga
  nada.
- **El script falla:** Google envía un correo a la cuenta dueña del script con
  el error, y el aviso de 7 días aparece en la app.
- **Restaurar:** consola de Firebase → Realtime Database → raíz → menú de tres
  puntos → *Importar JSON*. Reemplaza la base completa por el archivo: conviene
  descargar antes un respaldo del estado actual.

---

## SPEC-061 — Credencial por persona y reglas por papel

**Estado:** implementado en código; la puesta en marcha sigue el orden de abajo.

### Por qué

Hasta la 2.12 la base de Mantenimiento exigía sesión, pero la sesión era
**anónima** (SPEC-044): cualquiera con la configuración pública del proyecto
podía abrir una y leer o escribir toda la base desde la consola del navegador,
incluido borrarla. Las reglas no podían distinguir a un técnico de un extraño,
ni a un solicitante de un administrador. Procesos y el script de respaldo
entraban por la misma puerta.

La causa de fondo: la sesión de cada persona vive en el proyecto
`impredimex-suite`, y las reglas de un proyecto de Firebase no pueden validar
sesiones de otro.

### Cómo se resuelve

El worker de Cloudflare `mantoapp-push`, que ya existía para los avisos, hace
de **ventanilla de credenciales** (código en `worker/worker.js`):

1. La app le manda la sesión de la suite (`idToken`) y qué app la pide.
2. El worker verifica la firma con las llaves públicas de Google, que no haya
   caducado y que sea del proyecto `impredimex-suite`.
3. Lee la ficha `colaboradores/<nómina>` **con la propia sesión de la persona**:
   el worker no tiene permisos propios sobre la suite.
4. Si la persona está `ACTIVO` y tiene la app en `apps`, firma con la cuenta de
   servicio de `impredimex-mantoapp` una credencial (*custom token*) con:
   - `app`: `manto`, `procesos` o `respaldo`
   - `nomina`
   - `rol` (solo `manto`): el de `roles.manto`; uno desconocido o ausente
     entra como `solicitante`
   - `emitida`: segundos desde 1970 en que se emitió
5. La app entra a su base con esa credencial. Las reglas de
   `database.rules.json` deciden con esos datos.

La credencial dura 7 días como máximo: las reglas rechazan una con `emitida`
de más de 7 días, aunque Firebase siga renovando la sesión en el teléfono. La
app pide una nueva al abrirse o al volver a primer plano si la vigente tiene
más de 12 horas, o si cambió el papel. Así, **una baja o un cambio de papel en
RRHH se refleja en la siguiente apertura**, y a más tardar en 7 días aunque el
teléfono nunca cierre la app.

### Qué permite cada credencial

| | Leer | Escribir |
|---|---|---|
| **Solicitante** | Toda `manto_db` y `manto_db_archivo` | Crear OT a su nombre; actualizar las suyas (y las viejas sin nómina) sin cambiarles el dueño; apartar folio; índice de abiertas; `notificarA`, `urlApp` |
| **Técnico** | Igual | Lo del solicitante, más actualizar cualquier OT y el comedor |
| **Supervisor** | Igual | Lo del técnico, más borrar y archivar OT, turnos y preventivos |
| **Administrador** | Igual | Todo lo anterior, más catálogos (`maquinas`, `zonas`, `naves`, `infraestructura`, `tiposServicio`, `operativo`, `catalogoVer`) y `respaldos/app` |
| **Procesos** | Solo `catalogoVer`, `maquinas`, `zonas`, `abiertasPorMaquina`, `notificarA`, `urlApp`, `folioSig` | Apartar folio; **crear** una OT de origen `AUDITORIA`, estatus `abierto`, a su propia nómina y con `id` igual a la clave; su entrada en el índice. Nada más |
| **Respaldo de Drive** | Toda la base | Solo `respaldos/drive` |
| **Sin credencial, anónima o caducada** | Nada | Nada |

### Reglas de negocio

- **La app filtra antes de guardar lo que su papel no puede escribir**
  (`_puedeEscribir`). `flushDB` sube todos los cambios en una sola operación, y
  una sola ruta rechazada tiraría la operación entera: sin el filtro, un ajuste
  local a un catálogo en el teléfono de un técnico impediría guardar sus OT. Lo
  filtrado se queda solo en ese aparato hasta que llegue la versión de la nube.
  **Las reglas son las que protegen**; el filtro solo evita mandar lo que van a
  rechazar.
- **Sin credencial no hay base.** Si el servicio no responde al iniciar sesión,
  la app lo dice y no entra. Si ya había una credencial de la misma persona y
  solo falla la renovación, se sigue con la vigente.
- **Una persona sin acceso (baja o sin `manto` en `apps`)** recibe el motivo y
  no entra; si ya estaba dentro, la renovación la saca.
- **Cerrar sesión** cierra también la credencial de la base y borra la copia
  local de los datos, para que el siguiente en usar el equipo no vea nada.
- **Una sesión anónima de versiones anteriores** se cierra sola al abrir la app.
- **El push exige sesión.** La app y Procesos mandan su `idToken` de la suite
  en `Authorization`; el worker solo reenvía a OneSignal avisos de alguien
  `ACTIVO` con acceso a Mantenimiento o Procesos. Valida además el tamaño del
  texto, el número de destinatarios y que el enlace sea de
  `impredimex-hub.github.io`.
- **Los secretos no están en el repositorio.** La cuenta de servicio, la llave
  de OneSignal y el secreto del respaldo se pegan directamente en Cloudflare
  (y el del respaldo, también en las Propiedades del script de Drive).

### Corrección incluida

`_aplicarHijo` marcaba para migrar cualquier colección cuya clave fuera
numérica. Los folios de OT son numéricos (`000315`), así que **cada aparato
reescribía la colección completa de OT** a los 2.5 segundos de abrir, con un
`set` que podía borrar lo que otro aparato acababa de guardar. Ahora solo se
migra un registro cuya clave no coincide con su `id` (legado guardado como
arreglo), registro por registro, y solo lo hace un administrador.

### Orden de puesta en marcha

No se puede invertir. Cada paso deja todo funcionando:

1. **Worker nuevo** con los tres secretos y `EXIGIR_SESION = no`. Las versiones
   publicadas siguen funcionando: los avisos sin sesión se aceptan todavía.
2. **Publicar** esta versión de Mantenimiento y la de Procesos. Ya entran con
   credencial; las reglas viejas (`auth != null`) las aceptan.
3. **Actualizar el script de respaldo**, guardar su secreto en Propiedades del
   script y ejecutar `instalar`.
4. **Probar las reglas** en el simulador de la consola de Firebase y
   **publicarlas**. Guardar antes una copia de las vigentes para regresar en un
   minuto si algo falla.
5. **`EXIGIR_SESION = si`** en el worker.
6. **Deshabilitar el proveedor Anónimo** en Authentication de
   `impredimex-mantoapp`.

Entre el paso 2 y el 4, un teléfono con la versión vieja en caché sigue
entrando con sesión anónima; después del 4 ya no lee nada hasta recargar. Por
eso se deja pasar al menos un día entre ambos.

---

## SPEC-062 — Aviso de OT en espera por reanudarse

**Estado:** implementado

### Por qué

Al poner una OT en espera, el técnico anota una fecha estimada de
reanudación (SPEC-008). Al llegar esa fecha no pasa nada: la OT sigue en
espera hasta que alguien la mueve, y nadie recibe recordatorio. Las OT en
espera se quedan olvidadas.

### Qué hace

Se mandan dos avisos push por cada espera con fecha:

| Aviso | Cuándo | Título |
|---|---|---|
| Previo | Dos días antes de la fecha estimada | `OT #folio por reanudarse` |
| Vencimiento | El día de la fecha, o después si sigue en espera | `OT #folio: hoy se reanuda` o `OT #folio: espera vencida` |

**Llegan a:** administradores y supervisores de Mantenimiento activos (papel
`admin` o `supervisor` en `roles.manto`), quien puso la OT en espera (el
periodo abierto en `esperas`) y el solicitante (`nomina` de la OT). Sin
repetidos.

**Solo avisa.** La OT no se reanuda sola; la reactiva un técnico, como hasta
ahora.

### Reglas de negocio

- **Sale al abrir la app.** No hay servidor que lo dispare a una hora: lo
  manda el primer aparato del personal de Mantenimiento (técnico, supervisor o
  administrador) que abre la app ese día. El solicitante no lo dispara.
- **Una sola vez por aviso**, aunque varios aparatos abran a la vez. Cada aviso
  se aparta con una transacción en `ots/<id>/espera/avisos/<previo|vence>`; solo
  el aparato que la gana lo envía.
- **Si la fecha ya está a 2 días o menos al ponerla en espera**, se omite el
  aviso previo (`avisos.previo = 'omitido'`): quien la puso en espera lo acaba
  de decidir. Queda el de vencimiento.
- **Una espera nueva reinicia los avisos**, porque `espera` se reemplaza
  completa.
- **No aplica** a la pausa de fin de semana (SPEC-035), que se reanuda sola, ni
  a la pausa por atender otra orden, que no lleva fecha.

### Corrección incluida

`revisarFinDeSemana` corría también en el aparato de un solicitante y le hacía
modificar OT ajenas. Con las reglas de la SPEC-061 eso se rechaza, y el rechazo
tiraba el guardado completo, incluidas las OT del propio solicitante. Ahora la
reanudación del lunes solo la hace el personal de Mantenimiento, y el filtro
de `flushDB` no sube OT ajenas desde el aparato de un solicitante.

---

## SPEC-063 — El rol de turnos se copia a RRHH

**Estado:** implementado

### Por qué

El supervisor de Mantenimiento capturaba su rol dos veces: aquí, porque la app
lo usa para saber qué técnicos están en turno (SPEC-020) y cuánto dura su
comedor (SPEC-034); y en la app de Recursos Humanos, porque allá se cruzan las
faltas y se revisa quién subió su rol (SPEC-060 de RRHH). Doble trabajo, y
tarde o temprano los dos roles dejan de coincidir.

### Qué hace

- **Mantenimiento es la fuente.** Al guardar un rol, el servicio
  `mantoapp-push` lo copia a la colección `rolesTurnos` de RRHH con el
  documento `manto_<id>`, departamento `MANTENIMIENTO` y `origen:
  'MANTENIMIENTO'`. También escribe su ficha en `rolesHistorial`, como hace
  RRHH al guardar.
- **En RRHH es de solo lectura.** Se ve, se exporta y cuenta para faltas y
  cumplimiento, pero no se edita. Allí tampoco se ofrece MANTENIMIENTO para
  crear roles a mano (SPEC-064 de RRHH).
- **Borrar aquí lo quita allá**, rol y ficha, igual que un borrado a mano en
  RRHH. La purga automática de roles con más de 30 días (SPEC-019) **no**
  borra nada en RRHH: allá cada rol se retira solo al vencer y conserva su
  ficha.
- **Vacaciones y permiso.** La celda ofrece `VAC` y `PER`, igual que en RRHH.
  No tienen horario, así que quien las tiene no cuenta como técnico en turno.
- **Mensual = mes natural.** Al elegir mensual, la fecha de inicio se lleva al
  día 1 y el rol cubre el mes completo, con el mismo criterio que RRHH. Antes
  contaba un mes de días a partir de la fecha elegida.

### Traducción

| Mantenimiento | RRHH |
|---|---|
| `asignaciones[nómina][fecha] = {t, ini, fin}` | `asignaciones['nómina\|fecha'] = {turno, horaInicio, horaFin}` |
| `semanal` / `quincenal` / `mensual` | `SEMANAL` / `QUINCENAL` / `MENSUAL` |
| `G8` | `ADM` (nombre vigente en RRHH) |
| `fechaCreacion` | `subidoEn` (nunca en el futuro) |
| `creadoPor`, `creadoPorNomina` | `creadoPorNombre`, `creadoPorNomina` (si falta, la nómina de quien lo envía) |

Las celdas fuera del periodo (quedan al cambiar la fecha de inicio) no se
copian.

### Seguridad

- `POST /rol-rrhh` exige la sesión de la suite (`Authorization: Bearer`), ficha
  `ACTIVO`, acceso a `manto` y papel `supervisor` o `admin`.
- El worker escribe con la cuenta de servicio `SA_RRHH`, no con las reglas de
  RRHH: sigue funcionando cuando esas reglas se cierren.
- Valida nóminas, fechas, claves de turno, horas y tamaño (máx. 3,100 celdas).

### Estado del envío

Cada rol anota la versión que llegó: `rrhh = {version: <fechaMod>, en}`. Si
`version` no coincide con `fechaMod`, la tarjeta dice «Pendiente de enviar a
RRHH» y se reintenta al abrir la app o el módulo Turnos, como mucho una vez por
minuto. Solo lo envían aparatos con papel de supervisor o administrador.

---

## SPEC-064 — Categoría de la zona en Procesos

**Estado:** implementado

En Procesos cada zona de trabajo es su propia categoría, con su propia lista de
verificación de 5S (SPEC-029 de Procesos). El formulario de zona suma un campo
opcional **«Categoría en Procesos»** (`zonas[].categoria`):

- **Vacío:** la zona es su propia categoría, con su nombre.
- **Igual en varias zonas:** Procesos las revisa juntas, con una sola lista
  (por ejemplo «Almacenes» para Materia Prima y Producto Terminado).

El campo sugiere las categorías ya usadas. Guardar una zona mueve
`catalogoVer`, así que Procesos baja el cambio en su siguiente apertura.

---

## SPEC-065 — Una OT en espera con fecha ya no cuenta como pausada

**Estado:** implementado

### Por qué

Un técnico no podía tomar órdenes nuevas: la app decía «Tienes pausada la OT
#000287». Esa OT se había pausado antes para atender otra (SPEC-021), pero
después se puso **en espera por proveedor** con fecha de reanudación
(SPEC-008). La regla de la SPEC-022 miraba solo si la OT estaba en espera y si
alguna vez tuvo una pausa de ese técnico, sin importar el motivo de la espera
actual.

### Qué hace

- Solo bloquea la espera que **es la pausa**: `espera.tipo === 'pausa'`. Las
  pausas guardadas antes de esta versión se reconocen por su motivo («Técnico
  reasignado a la OT…»).
- Una espera por proveedor, refacción u otro motivo con fecha, o la de fin de
  semana, no bloquea al técnico ni aparece entre las pausadas sin atender.
- Al pausar se guarda `tipo: 'pausa'` en la espera.

---

## SPEC-066 — OT de auditoría a nombre del supervisor auditado

**Estado:** implementado

Una OT que nace de una auditoría de Procesos queda a nombre del **supervisor
auditado** (`solicitante`, `nomina`), que es quien le da seguimiento y valida
el cierre. Quien la levantó queda en `levantadaPor` (su nómina) y `auditor`
(su nombre, que ya se mostraba como «Levantó»).

Regla de `ots/$id` para la credencial de Procesos: además de lo de la
SPEC-061, `levantadaPor` debe ser la nómina de la credencial y `nomina` una
nómina válida. Una OT sin `levantadaPor` (versiones anteriores de Procesos)
solo se acepta a nombre de quien la levanta.

---

## SPEC-067 — Órdenes por área, con su Excel

**Estado:** implementado

En la lista de OT del solicitante («Mis OT») y en la del administrador, junto a
«Tipo de servicio», un filtro **«Órdenes por área»** con Rotograbado,
Flexografía, Digital, Laminado, Infraestructura, Refilado, Pegado, Revisión,
Corte y Depuración (`AREAS_OT`), y a su lado el botón redondo de Excel.

- **Área de una OT** (`areaDeOT`): la `familia` de su equipo en el catálogo de
  máquinas, comparando por nombre o clave sin acentos ni mayúsculas. Una OT de
  tipo infraestructura cuyo equipo no es una máquina cuenta como
  Infraestructura. Una OT de otra familia (por ejemplo Infraestructura de acondicionado) solo aparece
  con «Todas».
- **El área es solo para el Excel.** La lista de la pantalla no cambia:
  «Mis OT» sigue mostrando solo las órdenes propias y la del administrador,
  todas.
- **El Excel trae todas las OT del área elegida, las haya levantado quien
  sea**, con los demás filtros de la pantalla (fecha, prioridad, tipo y, en
  «Mis OT», el estatus). Sin área elegida, todas las áreas. Usa el mismo
  reporte de `exportarExcelOTs` —una fila por técnico, refacciones, tiempos—
  con una columna **Área** al final y el área en el nombre del archivo y en la
  hoja de resumen. Sin argumentos, `exportarExcelOTs` sigue exportando todas,
  como en la pantalla del supervisor.
- El detalle de una OT ajena (si se llegara a abrir) no ofrece confirmar
  contacto, validar ni rechazar: eso es de quien la solicitó o de un
  administrador.

---

## SPEC-068 — El folio nunca vuelve a empezar

**Estado:** implementado

### Qué pasó

Después de la OT #000851 los folios volvieron a empezar en #000001 (12/11/2026).
La regla de la SPEC-002 decía: «si no hay OT, el contador vuelve a 1». La
decisión la tomaba el teléfono con lo que tenía cargado, y un teléfono recién
iniciado —sin las OT descargadas todavía— creía que no había ninguna y mandaba
reiniciar el contador del servidor.

### Qué hace ahora

- **Se retira el reinicio a 1.** El contador del servidor (`folioSig`) solo
  sube.
- Al apartar un folio, el servidor toma el mayor entre su contador y el folio
  más alto que el aparato conoce (`_maxFolioConocido`, por el folio visible).
- Antes de usar un folio se revisa que no exista ya `manto_db/ots/<folio>`; si
  existe, se toma el siguiente. Una OT nueva nunca pisa a otra.
- Al cargar los datos (`repararContadorFolio`), si el contador está por debajo
  del folio más alto, se sube. Así se corrigió solo el contador después del
  incidente, y Procesos, que usa el mismo contador, deja de repetir.
- Sin conexión, el contador local tampoco baja del folio más alto conocido.

### Lo que quedó

Las OT creadas del 12/11 al 17/11/2026 tienen folios #000001 en adelante que
ya habían usado OT anteriores con otro `id` interno, así que no se pisaron:
conviven dos OT con el mismo folio visible.

---

## SPEC-069 — Renumerar las OT del folio repetido

**Estado:** implementado

Las OT del incidente de la SPEC-068 se pasan a folios nuevos.

- **Cuáles:** las que tienen folio menor que #000851 y se levantaron después
  que la #000851 (`otsConFolioRepetido`, ancla
  `FOLIO_ULTIMO_ANTES_DEL_REINICIO`). Las OT viejas con esos mismos números no
  se tocan.
- **Dónde:** un aviso ámbar con el botón «Renumerar a folios nuevos» en la
  lista de OT del administrador y en el perfil del supervisor, solo mientras
  haya alguna pendiente.
- **Cómo:** en el orden en que se levantaron, cada una aparta un folio nuevo
  con `apartarFolio` (que nunca repite ni pisa) y cambia `id` y `folio`.
  Guarda `folioAnterior` y `renumeradaEn`. Una sola escritura de `flushDB`
  crea la clave nueva, borra la anterior y actualiza el índice de abiertas.
- La búsqueda por número de orden también encuentra el folio anterior, y la
  lista del administrador lo muestra como «antes #000050».
- Si se pierde la conexión a la mitad, se guardan las que ya se hicieron y el
  aviso sigue para las demás.

---

## SPEC-070 — Pestañas por estatus en el Excel de OT

**Estado:** implementado

El Excel de órdenes (`exportarExcelOTs`) conserva «Órdenes de Trabajo» y
«Resumen» y suma una pestaña por cada estatus abierto, con las mismas columnas
y formato: **En espera**, **Abierta**, **En proceso** y **Pendiente de
validación**. Las cerradas solo están en la general.

### En espera

Lleva dos columnas más, entre «Descripción de la falla» y «Tipo de
mantenimiento»:

- **Fecha est**: `espera.fechaEst`, la fecha en que se estima retomar la OT.
- **Motivo**: `espera.motivo` y, si lo hay, `espera.comentario`.

«Fecha est» se pinta contra el día en que se descarga el archivo:

| Situación | Celda |
|---|---|
| La fecha ya llegó o pasó (hoy ≥ fecha est) | Fondo rojo, letra blanca |
| Faltan de 1 a 6 días | Fondo amarillo, letra negra |
| Faltan 7 días o más, o no tiene fecha | Sin marca |

### Librería

Se cambió `xlsx` 0.18.5 (comunitaria) por **`xlsx-js-style` 1.2.0**, la misma
SheetJS que sí escribe estilos. La comunitaria ignoraba colores y bordes: el
encabezado morado y el color alternado por OT que ya tenía el código tampoco
salían en el archivo. Ahora sí.

---

## SPEC-071 — Ranking de técnicos: tiempo total, esperas y mes

**Estado:** implementado

En «Ranking de técnicos» (perfil del supervisor → Técnicos):

- **«Ordenar por»** suma dos opciones, y la tabla dos columnas:
  - **Tiempo total de orden** (columna «T. total»): promedio, entre las OT
    cerradas que tomó el técnico, del tiempo de que se levantó la orden a que se
    cerró; la misma medida que la columna del Excel. Menor arriba.
  - **Órdenes dejadas en espera** (columna «En espera»): cuántas OT puso el
    técnico en espera. Cuenta una por OT y no cuenta las esperas que registra
    la app sola: comedor, fin de semana y la pausa por atender otra OT. Más
    arriba.
- **«Mes»**, junto a «Ordenar por»: con un mes elegido cuentan las OT que el
  técnico tomó ese mes (por la fecha en que la tomó) y las esperas que puso
  ese mes. Las opciones son los meses con órdenes tomadas.
- Los tiempos de 48 horas o más se muestran en días y horas («3d 4h»).

---

## SPEC-072 — Ranking de técnicos a Excel, listo para imprimir en carta

**Estado:** implementado

Junto a «Mes» en el ranking, el botón redondo de Excel descarga la tabla tal
como se ve: mismo mes, mismo orden.

- **Contenido:** título, periodo, criterio de orden y fecha de generación; la
  tabla (#, técnico, puesto, tomadas, cerradas, T. respuesta, T. intervención,
  T. total, en espera); y al pie las definiciones de cada tiempo.
- **Formato:** encabezado azul marino con letra blanca, bordes, renglones
  alternados, texto justificado en nombre, puesto y notas, números centrados.
- **Impresión:** carta (`paperSize` 1), vertical, ajustada a una página de
  ancho, centrada, márgenes de 1.5 cm, encabezado de la tabla repetido en cada
  hoja y pie «Página N de M».

SheetJS no escribe la configuración de página, así que `_xlsxConPaginaCarta`
la agrega al XML de la hoja ya armado (con `XLSX.CFB`) antes de descargar. Si
eso falla, se descarga el archivo igual, sin la configuración de impresión.


---

## SPEC-073 — Nunca subir a la nube datos viejos

**Estado:** implementado (v2.21.0)

### Por qué

El 14 de diciembre de 2026 pasó esto:

- Órdenes cerradas volvieron a aparecer abiertas o en espera: 289, 524, 526,
  528, 688, 844, 1081, 1127, 593 y 287.
- Los roles de turno de las semanas 50 y 51 desaparecieron de Mantenimiento,
  aunque RRHH seguía teniendo la 51.

En los dos casos, un aparato con una copia vieja de la base la subió encima
de la información buena. Eso lo permitían cuatro huecos:

1. **Una escucha cortada no se notaba.** La credencial dura 7 días
   (SPEC-061). Al vencer, la base deja de mandar cambios a ese aparato y
   cancela sus escuchas sin avisar. Después la credencial se renueva y el
   aparato vuelve a poder escribir, pero nunca vuelve a escuchar. Queda
   congelado en el día en que venció y el punto sigue diciendo «En línea».
2. **Se guardaba antes de recibir.** Al recargar, la app arranca con la copia
   del aparato (`mantoDB` en `localStorage`) y con `_snap` vacío. Si algo
   guardaba antes de que llegara la nube, `flushDB` subía todo lo de la copia,
   porque nada coincidía con `_snap`.
3. **Los roles de turno se escribían como una sola lista.** Al abrir Turnos,
   la limpieza de roles viejos (SPEC-019) guardaba la lista completa del
   aparato. Una lista vieja borraba los roles que otros habían creado.
4. **Lo que se borró en la nube regresaba.** Una OT que estaba en la copia
   del aparato pero ya no en la nube (borrada o archivada) se volvía a subir.

### Reglas

- **Nada sube antes de recibir la nube.**
  - Cada catálogo y cada colección se marca como recibido cuando llega su
    primera lectura completa en la conexión actual.
  - `flushDB` no escribe lo que no se ha recibido. Lo deja pendiente.
  - Tampoco corren antes las tareas que modifican datos solas: reactivar las
    OT del lunes (SPEC-035), limpiar roles viejos (SPEC-019), completar
    campos del catálogo, avisos de espera (SPEC-062), archivar comidas,
    migraciones, el contador de folio (SPEC-068), el envío de roles a RRHH
    (SPEC-063) y el índice de OT abiertas (SPEC-059).
  - Mientras falte algo por recibir, el punto dice «Cargando…» y no «En
    línea».
- **Si la base corta una escucha, la app deja de escribir y se reconecta.**
  - Todas las escuchas tienen aviso de corte. Al cortarse una, todo vuelve a
    «no recibido», se renueva la credencial y se levantan de nuevo las
    escuchas.
  - Si no se puede, se reintenta cada vez más espaciado, hasta 5 minutos.
    Mientras tanto el punto dice «Reconectando…».
  - Si el servicio niega el acceso (baja o sin permiso), se cierra la sesión.
- **La credencial no llega a vencer con la app abierta.** Además de al abrir
  y al volver a la app (SPEC-061), se revisa cada 30 minutos; se renueva si
  tiene más de 12 horas. Al arrancar con una credencial que ya no abre la
  base, no se levantan escuchas hasta renovarla.
- **Lo que está en el aparato y no en la nube.** Al recibir una colección, se
  revisa cada registro que solo está en el aparato:
  - Si el aparato ya lo había visto en la nube, alguien lo borró o lo
    archivó: se quita del aparato y no se sube.
  - Si nunca estuvo en la nube, se creó en este aparato y se sube.
  - Para distinguirlos se guarda en `mantoSync` la lista de lo visto en la
    nube. Sin esa lista (la primera vez con esta versión), manda la nube.
- **Roles de turno, uno por uno.** `turnos` pasa de catálogo a colección por
  elemento (`manto_db/turnos/<id>`), como las OT (SPEC-018).
  - Guardar, borrar o limpiar un rol escribe solo ese rol.
  - La lista vieja (claves 0, 1, 2…) se migra sola, registro por registro, la
    primera vez que la abre un administrador o supervisor.
- **Reglas de la base**, para que tampoco puedan dañar los aparatos que
  todavía no tengan esta versión:
  - `manto_db/turnos` ya no se puede escribir completo, solo rol por rol
    (`turnos/$id`).
  - Una OT cerrada se queda cerrada. Se puede borrar o archivar, pero ninguna
    escritura le cambia el estatus.
  - Como `flushDB` manda todo en una sola operación, un aparato con la
    versión anterior que intente cualquiera de las dos cosas no guarda nada
    hasta recargar la app.

### Lo que no cambia

- Las OT se siguen escribiendo completas (SPEC-018), pero ya solo después de
  recibir su versión actual.
- Si dos personas cambian la misma OT en el mismo instante, sigue ganando la
  última.

---

## SPEC-074 — Recuperar desde un respaldo

**Estado:** implementado (v2.21.0)

### Por qué

Para deshacer lo que dejó la falla de la SPEC-073 sin restaurar la base
entera. Restaurarla con «Importar JSON» en la consola borraría todo lo que se
capturó bien después del respaldo.

### Flujo

1. **Abrir la herramienta.** Administrador → Respaldo de datos → «Recuperar
   desde un respaldo». Se elige el JSON de un respaldo: el de Drive (SPEC-060)
   o uno descargado desde la app.
2. **La app compara el respaldo con lo que hay ahora**, sin escribir nada:
   - **OT que regresaron a una versión anterior.** Se comparan las dos
     versiones de cada OT por su último movimiento: la fecha más reciente que
     trae, sin contar los comentarios de «Sistema» ni los avisos de espera.
     Si la versión de ahora es más vieja que la del respaldo, la OT regresó.
     Se muestran su folio, el estatus de ahora y el del respaldo.
   - **Roles de turno que faltan.** Están en el respaldo pero no ahora, y no
     les toca la limpieza de 30 días.
3. **Restaurar.** Todo viene marcado y se puede desmarcar. «Restaurar» pide
   confirmación y escribe en un solo paso la versión del respaldo de lo
   marcado.

### Reglas

- Solo administrador, y solo con la base ya recibida (SPEC-073).
- **Nunca se pisa trabajo más nuevo.** Una OT con movimientos posteriores a
  su versión del respaldo no aparece en la lista. Por eso sirve cualquier
  respaldo, aunque sea de varios días antes: solo regresan las que quedaron
  más viejas que él.
- Lo que se hizo después del respaldo sobre una OT que regresó se pierde.
  Para la falla del 14 de diciembre se usa el respaldo de esa madrugada, o el
  más reciente que todavía tenga bien las órdenes.
- Un rol que no está en ningún respaldo (creado después del último) no se
  puede recuperar aquí. Se vuelve a capturar; RRHH tiene su copia
  (SPEC-063).
- Lee respaldos con OT y roles guardados como lista o como objeto
  indexado.

---

## SPEC-075 — La base rechaza lo escrito sobre una copia vieja

**Estado:** implementado (v2.22.0)

### Por qué

La SPEC-073 evita que un aparato **con la versión nueva** suba datos viejos.
Pero un aparato que nadie recargó sigue con la versión que tenía. Ir equipo
por equipo a revisar no es práctico, así que la protección tiene que vivir en
la base, que es la misma para todos.

### Reglas

- **Cada OT, rol de turno y registro de comedor trae su revisión** (`rev`), un
  código que cambia en cada guardado.
  - Al guardar, la app manda la revisión nueva y la que tenía cuando la recibió
    (`revBase`).
  - La base acepta el guardado si `revBase` es la revisión que tiene ahora.
    Si alguien guardó en medio, la copia era vieja y la base la rechaza.
- **Las versiones anteriores no mandan revisión.** La base les acepta un
  guardado solo si su copia trae la misma revisión que la base: es decir, si
  la tienen al día y solo cambian lo demás. Una copia de días antes trae otra
  revisión, o ninguna, y la base la rechaza, venga de la versión que venga.
- **Registros que todavía no tienen revisión** (todos, al publicar esta
  versión): se aceptan como hasta ahora, y el primer guardado con esta
  versión les pone la suya.
- **El contador de folios nunca baja** (`folioSig` solo sube o se queda). Era
  otro efecto de la falla de la SPEC-073.
- **Siguen igual** las reglas de la SPEC-073 (una OT cerrada se queda cerrada;
  los roles, uno por uno) y lo que escribe Ingeniería de Procesos (OT nuevas y
  el contador).

### Cuando la base rechaza un guardado

- Cada OT, rol o registro de comedor se manda por separado. Así un rechazo no
  arrastra lo demás.
- Si se rechaza un registro que ya existe, la app trae de la base la versión
  actual, la pone en pantalla y avisa: «No se guardó tu cambio en la OT #…:
  alguien más la cambió al mismo tiempo. Ya tienes la versión más reciente;
  revísala y vuelve a capturar lo tuyo si hace falta.»
- Si se rechaza uno nuevo, se queda en el aparato y se vuelve a intentar. El
  aviso sale una vez.

---

## SPEC-076 — La app se actualiza sola

**Estado:** implementado (v2.22.0)

### Por qué

Para que una versión nueva llegue a todos los aparatos sin pedirle a nadie
que recargue.

### Reglas

- `version.json`, junto a `index.html`, dice la versión publicada
  (`{"version": "2.22.0"}`). La app trae su propia versión en `APP_VERSION`.
  **Al publicar, las dos se cambian juntas.**
- La app revisa `version.json` al abrir, cada 15 minutos y al volver a ella.
  Se pide sin caché.
- Si la versión publicada es otra, aparece arriba un aviso: «Hay una versión
  nueva de la app. [Actualizar]».
- **La app se recarga sola** en cualquiera de estos casos, siempre que no haya
  nada pendiente de subir:
  - al volver a ella después de tenerla en segundo plano;
  - tras 3 minutos sin que nadie la toque.

  Antes de recargar se guarda la copia del aparato.
- **No se recarga en ciclo.** Si al recargar sigue la versión anterior (caché
  del navegador o de GitHub), no vuelve a intentarlo con esa misma versión
  sino hasta 30 minutos después.
- Sin red o sin `version.json`, no pasa nada.
