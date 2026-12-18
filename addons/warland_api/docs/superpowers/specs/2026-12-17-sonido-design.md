# Proyecto 5c: sonido en los menús del simulador: diseño

Fecha: 2026-12-17 · Estado: diseño v2 (revisado tras egm-design y Neon; decisiones S1-S17 del coordinador), pendiente de plan · Familia del simulador de menús. Inventario: SIMC-14 (P2), parte «sonido»; cierra SIMC-N6. Rutas relativas a `warland_api/`. Se apoya en 5a (recorridos) y 5b (`docs/superpowers/specs/2026-12-17-regresiones-design.md`).

Marcas: **Decisión** = vinculante para el plan. **Medido** = leído en código o observado; **supuesto** = valor sin fuente en el juego.

Sin acceso en este worktree a `docs/SUGERENCIAS_PREVISUALIZADOR_CODEX.md` (vive en el repo principal) ni a `docs/PENDIENTES.md`; las citas de esos dos archivos vienen del contexto del coordinador.

## 1. Objetivo y fuera de alcance

La sugerencia P2 (líneas 27-31 del documento citado) pide reutilizar la línea temporal y el audio existentes, previsualizar un cosmético con sonido y confirmarlo, e informar de recursos faltantes sin presentar el simulador como validación de Bedrock.

**Objetivo v1:** (1) al pulsar un botón y cuando un script llama `playSound`/`/playsound`, la página reproduce el audio real si se resuelve; (2) un sonido que no se resuelve da un único aviso, con el mismo texto en menú, vista previa de animación y exportación (cierra SIMC-N6); (3) la traza headless registra cada sonido y su resolución, de forma determinista, para que 5b la compare.

**Fuera de v1:** audio espacial (`location` se registra, no se aplica); música; volúmenes por categoría; perfilado (5d); decodificar audio en headless; `repetitions` (no verificado en la API; YAGNI); `Dimension.playSound` (`mc/mundo.js:175-177` solo deja marca, no evento de log; anotado en DIFERENCIAS); `revisor/tiempos.mjs:34-76` (cuarto resolvedor de sonidos, queda fuera de 5c); sincronizar audio con animaciones de UI (los menús no tienen línea temporal).

## 2. Estado actual (medido)

- Botón: `render/motor.js:229` toma `sound_name` del primer `button_mappings` que lo tenga, o de `props.sound_name`, y lo guarda en `escena.sonidos[caja.id]`; `web/dibujo_modelo.js:202-203` lo pone en `boton.sonido`; `web/dibujo.js:11,106` y `web/app.js:110` solo registran `sim.registrar('sonido', …)`. No suena nada (`new Audio|AudioContext` solo aparece en `web/animaciones.js`).
- **Headless no registra el sonido del botón:** `activar` (`headless.mjs:107-115`) y `pulsar` (`:147-153`) solo llaman `ui.responder`. `filtrarLog` (`recorrido/reproducir.mjs:16-23`) solo deja `aviso`/`error`, y `construirTraza` (`:116-130`) no copia el log: los buenos de `sonidos` tienen `nuevos.log: []`. `buscarBoton` (`render/inspector.js`) no devuelve el `id` de la caja; `inspeccionar(...).objetivo.id` sí.
- Scripts: `mc/server.js:179-187` (`playSound`/`_reproducirSonido`: evento `sonido` en el log y marca con volumen, tono, ubicación) y `mc/comandos.js:148-167` (`playsound`; `volumenMin` se ignora con marca). Ambos pasan por `sim.registrar('sonido', …)`.
- Enganche en la página: `mc/nucleo.js:49,103-109` ya expone **un** `sim.alRegistrar`, ocupado por `web/app.js:388-392` (errores y refresco). Hay que añadir ahí una rama `tipo === 'sonido'`; no se necesita un segundo oyente.
- Audio de animación: `web/animaciones.js:270-282` crea el `AudioContext` perezoso, `resume()` tras el clic en Reproducir y avisa si queda bloqueado; descarga con `fetch` + `decodeAudioData` (`:288`).
- Resolución y servicio, atados a criatura: `animacion/paquete.mjs:165-190` `resolverSonidos` (sin exportar), `:40-44` `archivosDeSonido` (descarta `weight`), `:391-400` `bytesSonido` (independiente de criatura), `:408-431` `ajustesSonido` (variante 0, `:418`). Ruta `/api/animacion/sonido` (`animacion/servicio.mjs:342-351`, regex de `n` en `:345`). `servicio.mjs:310` solo atiende rutas `/api/animacion/`. **Las `Fuentes` del servicio no son las del menú:** se abren con mundo por defecto o registro (`servicio.mjs:33-61`), y `servidor.mjs:149` crea el servicio sin el escenario; el menú carga sus RPs con `cargarRecursosUi({escenario, router, cliente})` (`servidor.mjs:174`) y headless con overrides/hermético (`headless.mjs:62-65`). `abrirFuentes` llama a `localizarCliente` (`animacion/fuentes_criaturas.mjs:45`).
- Avisos de sonido faltante, cuatro redacciones (SIMC-N6): `animacion/linea_tiempo.js:14,221` («sonido 'x': sin archivo en el paquete, se omite del audio»); `:228` (duración del .ogg no disponible); `animacion/paquete.mjs:169` («no está en sound_definitions»), `:175` («el audio … no existe»), `:176` («no es .ogg»), `:183` («no es analizable»), con prefijo `pack: id:` en `:226` y `:339`; `animacion/mezcla_audio.mjs:38` (reutiliza `:14`) y `:45` («sin archivo, se omite (…)»). Con definición y archivo ausente, `paquete.sonidos[id]` guarda `archivos: [nombre]` y `duraciones_s: [null]`, así que `linea_tiempo.js` y `mezcla_audio.mjs` no pueden distinguir hoy «sin definición» de «sin archivo».
- Fixture 5b `tests/fixtures/sim/regresion/sonidos/`: cuatro botones con `sound_name` `regr.*` (`rp/ui/regr_sonidos.json`), sin `sound_definitions` ni `.ogg`, y su escenario no llama a `playSound`.

## 3. Enfoques

- **A. Ruta y resolvedor propios del menú:** crea un segundo resolvedor que diverge del de animaciones (el problema de SIMC-N6). Descartado.
- **B. Un resolvedor compartido, servicio sin criatura (elegido):** `resolverSonidoUi(f, id)` en `paquete.mjs`; `resolverSonidos` pasa a llamarlo por id. Rutas nuevas en el mismo servicio.
- **C. Módulo `sonidos.mjs` y rehacer paquete y línea de tiempo:** más limpio pero toca el MP4 sin necesidad. Descartado.

**Decisión: B.**

## 4. Resolvedor y servicio compartidos

- `resolverSonidoUi(f, id, {conDuracion = false})` devuelve `{id, ok, motivo?, archivos: [{nombre, existe, peso}], volumen, tono}`. `archivos` va en el orden de la definición. `peso` = `weight` de la variante si es finito y > 0, si no 1: se añade `variantesDeSonido(def)` en `paquete.mjs` (~8 líneas) y `archivosDeSonido` queda como su `.map`, sin alterar `paquete.sonidos` ni `bytesSonido`. `ajustesSonido` gana un parámetro `indice = 0` (2 líneas) para leer volumen y tono de la variante elegida. Sin `conDuracion` no se leen bytes (menú y headless); la ruta de criatura la usa activada.
- **Reproducible** = `.ogg` o `.wav` existente. `ok` = hay al menos uno. Motivos: `sin definición` | `sin archivo` | `formato no reproducible` (`.fsb` u otros). La duración desconocida es un dato (`duracion_s: null`), no un fallo; no existe motivo «no analizable»; el «archivo ilegible» de `mezcla_audio.mjs:45` se mapea a `sin archivo`. Parcial (una variante existe y otra no) = `ok` y un aviso `sin archivo`, una vez.
- **Fuentes del menú:** `servidor.mjs` pasa al resolvedor de menú los RPs del escenario (los mismos que `cargarRecursosUi`, con prioridad sobre mundo/registro). Headless igual. En hermético: `cliente: null` explícito y sin raíz externa (5b §3). Las `Fuentes` se abren perezosamente, en el primer sonido.
- Rutas nuevas: `GET /api/animacion/sonido_ui?id=<sonido>` (JSON) y `GET /api/animacion/sonido_ui/archivo?id=<sonido>&n=<i>` (bytes), dentro del filtro `/api/animacion/` (`servicio.mjs:310`), sin tocar el despacho de `servidor.mjs`. `n` con `/^\d{1,4}$/`; solo se sirven índices con `existe` y extensión `.ogg`/`.wav` bajo `sounds/`, con `Content-Type` `audio/ogg` o `audio/wav`.
- **Seguridad (S16):** ya cubierto: loopback (`servidor.mjs:128`), `comprobarAcceso` (`:117-125`), solo GET (`:156`), `nosniff` (`:95`), `param()` acotado (`servicio.mjs:73-76`), `abrirPackCarpeta` con `realpathSync` (`packs/fuentes.mjs`). A cerrar: `normalizarRel` (`render/cliente_vanilla.mjs:140-144`) rechaza `\0`; `buscarSueltoBytes` (`:173-180`) verifica contención con `realpath` bajo la raíz. Queda documentado que la ruta expone cualquier id de `sound_definitions`, no solo los de una criatura (solo seguro en loopback).
- Vanilla: se lee en memoria; nunca se copia al repo ni a los tests.

## 5. Contrato del aviso (SIMC-N6)

**Decisión:** una sola función `avisoSonido(id, motivo)` en `animacion/linea_tiempo.js` (sustituye a `avisoSonidoSinArchivo`, `:14`) produce estos textos, y nadie más:

| Motivo | Texto exacto |
|---|---|
| `sin definición` | `sonido 'ID': sin definición en sound_definitions` |
| `sin archivo` | `sonido 'ID': sin archivo` |
| `formato no reproducible` | `sonido 'ID': formato no reproducible` |

Sin rutas absolutas ni nombre del `.ogg`; un aviso por id y sesión (como `informeSonidos`, `linea_tiempo.js:221`); sin prefijo `pack: id:`. «Duración desconocida» sale de `avisos` y pasa a nota informativa propia (`sonido 'ID': duración desconocida`). Hay que propagar el `motivo` desde `resolverSonidoUi` hasta `paquete.sonidos[id]` (campo `motivo`) para que `linea_tiempo.js:220-229` y `mezcla_audio.mjs:38-47` lo usen. Se reemplazan `paquete.mjs:169,175,176,183` y `mezcla_audio.mjs:38,45`.

**Tests y documentos que cambian (S15), a regenerar explícitamente:** `tests/sim_script_cli.test.js:134-141` (`HASH_PLAN2`, SHA-256 de una traza cuyo `avisos` lleva el texto antiguo; regenerar según su comentario), `tests/sim_anim_linea_tiempo.test.js:158-163` (importa `avisoSonidoSinArchivo`, aserta texto y que `'b'` con duración `null` salga en `avisos`), `tests/sim_video_ffmpeg.test.js:12,126` (importa `avisoSonidoSinArchivo`), `tests/sim_packs_criaturas.test.js:92` (aserta `Pack prueba.oso` y `/no existe/`), `tools/simulador/DIFERENCIAS.md:262,489`. Sobreviven sin cambios `tests/sim_anim_servidor.test.js:123` y `tests/sim_video_generar.test.js:136`.

## 6. Comportamiento en la página (menú)

- `web/sonido.js` (nuevo, ~80 líneas): `AudioContext` perezoso con el patrón de `animaciones.js:270-282`: se crea y `resume()` en el primer gesto sobre el menú, que es el propio pulso del botón (suena ya el primero); si queda bloqueado, mensaje como el de animaciones.
- Casilla visible «Sonido», **activada por defecto**, en memoria (no persiste). Desmarcada: se registra y avisa igual, no suena. No suena si `menusActivos` (`app.js:31`) es falso (pestañas Animaciones/Biblioteca).
- Enganche: rama `tipo === 'sonido'` en el `sim.alRegistrar` de `app.js:388`. Botón y script llaman a la misma `reproducir(nombre, {volumen, tono})`. `fuente` (`'boton'` en `app.js:110`; `'script'`/`'comando'` en `mc/server.js:180`, derivado de `extra.via`) va **solo en la entrada de log**, no en la marca (`sim_script_efectos.test.js:44,99` la comparan con `deepEqual`).
- Flujo: `sonido_ui?id=` (caché por id), elegir archivo, descargar, `decodeAudioData`. Cachés de **promesas** (en vuelo y fallos) por id y por URL. `gain` = volumen acotado a [0, 1]; `playbackRate` = tono acotado a [0,25, 4] (como `asetrate`, `mezcla_audio.mjs:70`). `volume`/`pitch` de `playSound`/`playsound` mandan sobre los de la definición. `volumenMin` y `location` siguen sin simular.
- **Aleatoriedad:** se sortea entre los archivos que `existen`, ponderado por `weight` (defecto 1), con `Math.random`. La vista previa de animación sigue con la variante 0 (`linea_tiempo.js:224`, `const i = 0`); se documenta en DIFERENCIAS.
- Avisos en la página: al panel por `avisosExtra` (`app.js:152`), **no** por `sim.log`, porque `web/panel.js:9-16` antepone `[tick] aviso:` y rompería la igualdad de texto. Fallo de red o 404 de la ruta: aviso `sin archivo`.

## 7. Traza headless (determinista)

- **S6:** headless registra el sonido del botón en `activar` (clic, clic por objetivo y el clic que sale de `arrastrar`, `headless.mjs:178,195,203`) con `sim.registrar('sonido', {sonido, jugador, fuente: 'boton'})` antes de `ui.responder`, en el mismo orden que la página. El `id` de la caja sale de `inspeccionar(...).objetivo.id` y el nombre de `escena.sonidos[id]`. **`pulsar(indice)` no suena** (sin geometría); se documenta en DIFERENCIAS.
- **S7, contrato de la traza:** `filtrarLog` deja pasar también `sonido`, y `construirTraza` emite `pasos[i].nuevos.sonidos` **solo si no está vacío**, nunca `sonidos: []`. Cada elemento: `{id, fuente: 'boton'|'script'|'comando', tick, volumen, tono, resuelto, motivo?, candidatos: [{archivo, peso}]}`. `tick` es el de `api.tick()`, no `sim.reloj` (`mc/nucleo.js:36,104`). No se toca `ETIQUETAS` ni `versionTraza` (cambiarlos haría «no comparable», `regresion/comparar.mjs:82`). `regresion/comparar.mjs:49` añade `sonidos` a las claves comparadas junto a `log`/`noSimulado`. `ejecutarHeadless` (CLI) tampoco añade la clave si no hay sonidos.
- **S12, un canal:** el texto de aviso (`motivo` de §5) vive solo en `nuevos.sonidos[].motivo`; nada en `noSimulado` (que es `{api, cuenta}`, `mc/no_simulado.js`) ni en el log de avisos (duplicaría `nuevos.log`).
- Determinismo: `candidatos` va en el orden de la definición; no hay elección aleatoria, reloj, rutas absolutas ni lectura de bytes (`conDuracion` falso).
- Resolución en headless: `Fuentes` del caso (hermético: su `registro.json` y `rp/`, cliente `null`), perezosas; sin `sound_definitions` toda entrada da `resuelto: false, motivo: 'sin definición'`.

### Medición de S7 (ejecutando el código, copia de trabajo fuera del repo, ya borrada)

Se instrumentó `activar` para anotar, por cada botón pulsado, el `sound_name` que la escena le asigna, con el cliente vanilla instalado (1.26.70.3) y con `WARLAND_BEDROCK_VERSION_DIR` apuntando a un directorio inexistente (sin vanilla). Resultado:

| Fixture | Botones pulsados (`activar`) | Con `sound_name` | Cambia |
|---|---|---|---|
| `traza_basico.json` (`basico.json`) | 1 clic (índice 0), igual con y sin vanilla; `escena.sonidos` vacío en ambos | 0 | no |
| `traza_con_error.json` | 0 (solo `cerrar`) | 0 | no |
| `headless_lista_larga.json` | 0 (la CLI no pulsa) | 0 | no |
| `HASH_PLAN2` (`sim_script_cli`) | traza de animación, sin botones | n/a | **sí, solo por el texto del aviso de §5** |
| 5b `tienda`, `misiones`, `bestiario`, `cosmeticos` | tienda 0, 3, 5; bestiario 4; cosméticos 1 y 3; misiones: ninguno por `activar` | 0 (`escena.sonidos` vacío, herméticos, sin vanilla) | no |
| 5b `sonidos` | índices 0 (`regr.pulsar`) y 2 (`regr.grave`), en `grabada` y `movil` | 2 de 2 | **sí** |

Conclusión: ninguna herencia de plantillas vanilla de botón llega a los fixtures 5a (con vanilla `escena.sonidos` sigue vacío en `basico`); los 5b son herméticos y no cargan vanilla. Solo cambian el caso `sonidos` de 5b (`nuevos.sonidos` en los dos pasos con clic, más el `playSound` nuevo, §8) y `HASH_PLAN2` (texto). El plan regraba únicamente esos y comprueba que la única diferencia es la clave nueva o el texto. **Límite de la medición:** `misiones` no pasó por `activar` (su recorrido usa `pulsar`/`cerrar` o ninguna pulsación); no se midieron escenarios de `rps/cajero` o `experiencias` con botones de plantillas vanilla fuera de estos fixtures.

## 8. Fixtures y tests

Fixture: ampliar `tests/fixtures/sim/regresion/sonidos/` con `rp/sounds/sound_definitions.json` y un `.ogg` mínimo **escrito desde cero y versionado** en `rp/sounds/` (~1-2 KiB; el test UTF-8 de `tests/sim_regresion_casos.test.js:232` debe excluir `.ogg`, y el límite de 256 KiB de 5b se mantiene): una definición con un archivo válido (`regr.pulsar`), una con dos variantes con `weight`, una con archivo ausente (`regr.suave`), `regr.grave` sin definición y `regr.agudo` con `.fsb`. El escenario `sonidos` gana un `playSound` de script. Se re-aprueba solo ese caso (`npm run regresion -- tests/fixtures/sim/regresion --caso sonidos --aprobar`).

1. `tests/sim_sonido_resolver.test.js`: `resolverSonidoUi` en todos los motivos, parcial, pesos, orden, `.wav`/`.fsb`; igual que `resolverSonidos` para un id de criatura; ids inválidos.
2. `tests/sim_sonido_avisos.test.js`: el mismo id faltante da el mismo texto desde línea de tiempo, mezcla de exportación y ruta `sonido_ui`; sin rutas absolutas; un aviso por id.
3. `tests/sim_sonido_servicio.test.js`: ambas rutas (200, `n` inválido, id inexistente, índice sin archivo, `.fsb` rechazado, bytes idénticos a `bytesSonido`); RPs del escenario vs mundo por defecto; ruta de criatura sin cambios; `normalizarRel` con `\0`.
4. `tests/sim_sonido_headless.test.js`: `nuevos.sonidos` del caso `sonidos` (botón, script y clic de `arrastrar`); `pulsar` no suena; candidatos con peso y en orden; dos ejecuciones idénticas; 5a y los otros cuatro buenos byte-idénticos; 5b reporta diferencia si cambia `resuelto`.
5. `tests/sim_sonido_pagina.test.js` (patrón de `sim_inspector_pagina.test.js`): `AudioContext` simulado; clic suena, casilla desmarcada no, bloqueado muestra mensaje, id faltante muestra el aviso exacto en el panel, `gain`/`playbackRate` acotados, sorteo ponderado con `Math.random` fijado, sin sonar si `menusActivos` es falso.
6. Sin regresión: `sim_recorrido_*`, `sim_regresion_*`, `sim_scroll_guardia`, `sim_anim_*`, `sim_video_*`, `npm test`.

## 9. Riesgos y límites

- El simulador no valida Bedrock: categorías, distancia y mezcla del juego no se reproducen.
- `pulsar(indice)` no deja sonido en headless; un recorrido que lo use no compara sonidos de botón.
- Autoplay: un script que suena antes del primer gesto queda mudo con aviso de bloqueo.
- Cambio de redacción de avisos: lista cerrada de tests y dorados en §5; buscar con `grep` los textos antiguos antes de tocar.
- `Dimension.playSound` y `revisor/tiempos.mjs` quedan fuera: una futura revisión debe usar `resolverSonidoUi`, no un tercer resolvedor.
- La ruta expone cualquier id de `sound_definitions`; aceptable solo en loopback.
