# Plan de optimización de Warland Sports

Etapa 1 · 27 de noviembre de 2026 · Base inspeccionada: **1.10.44** · Propuestas pendientes de aprobación del usuario.

**Continuación autorizada posteriormente por el usuario:** se coordinaron tres agentes en copias aisladas y se incorporaron P0/P1 sobre la nueva base **1.10.45**, conservando el juego. El 28/11 se añadieron diagnóstico, mediciones BDS, caracterización de lecturas/contactos y un candidato P3 separado, con 36/36 suites contra paquete. El juego compartido y el publicado permanecen intactos. [Entrega actual, evidencia y pendientes por fase](optimizacion/fase2/ENTREGA.md) · [Entrega previa de procesos](optimizacion/ENTREGA_PROCESOS.md). El resto conserva el análisis y las preguntas originales de etapa 1; la aprobación general no sustituye la ronda PC/móvil ni las condiciones expresas de P7.

Se recomienda empezar por trazabilidad, verificación de entregas y ejecución de pruebas. La batería local ya es rápida; no hay mediciones que demuestren lag del addon ni justifiquen reducir frecuencias de contacto, protección, persistencia o interfaz. Las optimizaciones de juego se proponen por separado, con caracterización previa y una ronda mínima por cambio.

## 1. Alcance y aislamiento

Lectura de [la referencia](REFERENCIA_PROYECTO.md), [la auditoría](auditoria_arquitectura.md), [el historial de versiones](HISTORIAL_VERSIONES.md), [el registro de pruebas](CHANGELOG_PRUEBAS.md), [el plan](PLAN_DESARROLLO.md), fuentes, pruebas, empaquetador y lanzador del servidor. La habilidad `warland-sports-addon` se usó como contexto; sus ejemplos no sustituyen las decisiones del proyecto.

No se cambian código, fixtures, recursos, versiones, identidades ni persistencia. No se ejecutan clientes Bedrock, no se publica ni se reinicia el servidor. Las compilaciones y empaquetados de comprobación se hicieron en una copia desechable, fuera de las carpetas vigiladas. La única modificación de documentación existente es el registro de dudas en «Ítems ambiguos», exigido por la referencia y el encargo. No se cambia ningún estado de aceptación.

La copia de trabajo está en `/tmp/warland-optimizador-mwr5n2pg/`; contiene fuente, documentación, paquete extraído, inventario de hashes y resultados. No es un archivo permanente. Se usaron las dependencias ya instaladas mediante un enlace de lectura; **no se comprobó una instalación limpia con `npm ci`**. No se asignaron tareas a otros agentes ni se editaron archivos de implementación.

Convenciones de evidencia:

- **Medido:** resultado de esta revisión local, con límites indicados.
- **Código:** comportamiento visible en las fuentes; no implica confirmación en juego.
- **Estimación:** cálculo condicionado o coste previsto, sin promesa de aceleración.
- **Hipótesis:** requiere instrumentación o prueba del usuario.

En las rutas siguientes, `src/`, `tests/`, `package.json` y `build_mcaddon.py` son relativos a `warland3-addon/sports/ultimate_frisbee/`. Las líneas corresponden a la copia 1.10.44.

## 2. Estado real y entrega

| Elemento | Evidencia observada |
|---|---|
| Control de versiones | `git status --short --branch`: `No commits yet on master`; todas las carpetas del proyecto sin seguimiento. `git log` falla porque no hay commit inicial. Existe `.git`, pero no hay historial local que permita atribuir o revertir cambios por commit. No se inicializó ni se cambió la rama compartida. |
| Fuente | `package.json`, `package-lock.json` y encabezados/módulos de ambos manifiestos: **1.10.44**. **58 TS, 6.255 líneas físicas**, incluidos comentarios y blancos; no es una medida de complejidad. |
| Herramientas | Dependencias exactas: TypeScript **5.9.3**, `@minecraft/server` **1.18.0**, `@minecraft/server-ui` **1.3.0**. Ejecución local: Node **v26.13.1**, Python **3.15.2**. `tsconfig.json`: `strict`, `noEmitOnError`, ES2020; falta fijar Node/Python como entorno de entrega. |
| Paquete más reciente | `warlandMcaddon/warland_sports_1.10.44.mcaddon`, **457.298 bytes**. La descarga `warland_sports.mcaddon` es idéntica. |
| Identidad del paquete | SHA-256 de ambos: `e876f204dccc625c82637e5e69273682c64d273cd0898b71635d535a1ce8c246`. Se conservan las entregas 1.10.38–1.10.44; sus manifiestos interiores corresponden a sus nombres. No se retiró ninguna. |
| Sincronía | **103 archivos BP y 221 RP**, sin diferencias de nombres o contenido frente a las carpetas actuales. Los **58 JS** de una compilación temporal coinciden byte a byte con los del paquete. |
| Manifiestos | BP `b0e950d0-66e6-4c18-a980-d57da4d838a1`; RP `3c9361e3-ea62-482c-8bf4-8ce895658d0b`. Dependencia BP→RP 1.10.44, entrada `scripts/main.js`, APIs acordes con npm; motor mínimo declarado `[1,21,80]`. Esto verifica coherencia, no compatibilidad real con todos los motores. |
| Mundo de pruebas | Ambos `world_*_packs.json` de `servidor_pruebas_bedrock/worlds/Warland Sports Pruebas/` declaran esos UUID y 1.10.44. Las carpetas `*_packs/warland_sports` son enlaces a los packs del proyecto. **Configuración comprobada; proceso activo y versión cargada en memoria no comprobados.** |
| Servidor de 1.10.40 | Existe `servidor_pruebas_bedrock/bedrock_server`. El registro `/tmp/warland-bedrock-smoke1040-u7p_egp5/restart.log` identifica motor **1.26.62.1**, BP **1.10.40** y `WSPORT_PASS restart`. El guion `/tmp/warland_smoke_1040.py` prueba transferencias entre inventarios de entidades; no jugadores reales ni rendimiento deportivo. |
| Documentación | Referencia con encabezado 1.10.38 y decisiones D1–D17; **D18 no aparece**. Auditoría sobre 1.10.36; registro detallado termina en 1.10.39; historial sí describe 1.10.44. Se conserva cada documento y se registra la duda. El orden indicado como D18 en este encargo rige esta propuesta. |

La auditoría anterior no debe aplicarse literalmente: `SoccerTouch.ts:5` ya consulta `FieldRegistry`; el antiguo ciclo directo se extrajo en C. `FieldMembership`, `MatchContracts` y `ConfirmedWorldState` ya existen. No se propone repetir esas extracciones.

### Proceso de publicación observado

El [LEEME del servidor](../servidor_pruebas_bedrock/LEEME_WARLAND.md#publicación-de-warland-sports-y-retirada-de-versiones) exige desarrollar aparte, comprobar la entrega, promover fuente y recursos, comprobar el servidor y sustituir atómicamente el alias de descarga. Es una receta documental; no se encontró un único comando del proyecto que aplique todos esos controles.

`servidor_pruebas_bedrock/iniciar_warland.py:19-43,135-176` vigila contenido de fuente/BP/RP, espera 15 segundos sin cambios, compila y sincroniza versiones del mundo al reiniciar. Compila dentro de la carpeta activa y **no ejecuta las 32 suites ni verifica el mcaddon**. Un cambio allí puede acabar cargado sin haber pasado el proceso completo. Es motivo para conservar el aislamiento, no para modificar el servicio durante esta revisión.

El empaquetador deportivo compila (`build_mcaddon.py:16-20`), reescribe geometrías (`:37-103`), comprueba sintaxis e imports (`:105-122`) y empaqueta (`:124-134`). No ejecuta las suites ni contrasta todas las versiones/UUID con npm. Su salida predeterminada es el alias habitual y la abre directamente para escritura; el reemplazo atómico descrito en el LEEME debe hacerse aparte. El empaquetador de `warland3-addon/` pertenece a otro alcance: no debe confundirse con el deportivo.

Los parches 1.10.39 y 1.10.40 existen en `warlandMcaddon/revision_*/`. El de 1.10.40 incluye TS, JS, entidades, manifiestos, npm y tests. Un mcaddon contiene packs, no toda la fuente y las pruebas necesarias para reaplicar ese parche. El historial registra una comprobación sobre fuente 1.10.39, pero esta auditoría no ha reconstruido esa base ni repetido su aplicación. Falta una base duradera identificada por commit o inventario criptográfico.

## 3. Comprobaciones y tiempos locales

Una ejecución secuencial por suite, con `time.perf_counter()` alrededor de cada proceso; resultados satisfactorios significan código de salida 0. Se ejecutaron los `.mjs` con `node` y los `.py` con `python3`, sin argumentos de captura. Las suites leyeron los packs extraídos del mcaddon, copiados a la estructura habitual de la copia aislada. Son **archivos de prueba, no 32 casos individuales**.

| Comprobación | Resultado medido |
|---|---|
| Tipos, `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json` | Código 0; **1,3312 s**. |
| Compilación con `--outDir` temporal | Código 0; **1,3095 s**; 58 JS iguales a la entrega. |
| 29 suites JS + 3 Python | **32/32**, **3,8221 s** en total. No demuestra ausencia de fallos intermitentes ni comportamiento del motor. |
| Suites más lentas | `create_stadium.mjs`: **1,1536 s**; `stadium_installation.mjs`: **0,5288 s**; `ultimate_lot_c.mjs`: **0,2199 s**. Las dos primeras representan aproximadamente **44 %** del tiempo de la batería. |
| Dos ejecuciones de `python3 build_mcaddon.py --output <archivo-temporal>` | **3,5615 s** y **3,4907 s**; contenido interior igual entre ambas y a 1.10.44. Integridad de los ZIP interiores comprobada. |
| Reproducibilidad binaria | Los dos archivos miden 457.319 bytes pero tienen hashes distintos: `95e493c28d4a9aaea84cf82b2a8da8d8614a642b3310e214edb8e6fd37c0ca21` y `f442a6cb960954b3ff091c87ded34554b38345ee6db6de0758d674c04063d93c`. `ZipFile.write/writestr` conserva/asigna fechas variables; el contenido sí se reprodujo. |
| Enlaces locales en `sports_data/**/*.md` | **306 ocurrencias** de enlaces locales Markdown fuera de bloques de código; ningún destino de archivo inexistente. Es un barrido por expresión regular: **no comprueba anclas, enlaces externos ni todas las variantes de Markdown**. |

Suites ejecutadas: `create_stadium`, `disc_player_contact`, `dummy_phase4`, `field_assets`, `field_markings`, `field_match`, `field_reference`, `frisbee_regression`, `keeper_status`, `locker_room`, `pitch_protection`, `soccer_clock`, `soccer_clock_runtime`, `soccer_legacy_equivalence`, `soccer_lot_a_integration`, `soccer_lot_a_menu`, `soccer_membership`, `soccer_regression`, `soccer_score_bar`, `soccer_touch`, `sport_projectile_shield`, `sports_menu`, `stadium_installation`, `stadium_layout`, `stadium_manual_protection`, `test_dummy_tools`, `ui_assets`, `ultimate_lot_c`, `ultimate_movement`, `ultimate_stall`, `visual_assets`, `world_state`.

Evidencia temporal: `results.json`, `build-results.json`, `source_hashes.json` y `paquete/` bajo la copia aislada. Hash del inventario de 441 archivos: `45336ee0dca927fe999886d0af275475920c3938334753b78c5329f2616a1259`. Fixture histórico `soccer_legacy_expected.json`: `d9ac482d2d148350af3a2566083eda8a92ffd4f5c55dd60125c810e64ee27ea0`; no se regeneró.

Son observaciones de esta máquina y esta ejecución, no un benchmark estadístico. No se midieron FPS, tiempo de tick, CPU de Bedrock ni costes reales de las consultas. No se ha implementado ninguna mejora de rendimiento.

## 4. Hallazgos de código y oportunidades

### H1. Consultas por balón y por disco

**Código:** `soccer/index.ts:115-192` procesa cada balón cada tick, conservando el orden física → autoría → portero → pies → gol → límites → cabezazo/posesión. Hace una consulta de jugadores a 4,5 bloques y, en la ruta estricta, otra de jugadores y otra de entidades sobre el tramo (`:127-143`). `SportProjectileShield.ts:20-27` añade la consulta de anzuelos. `TestDummyTools.ts:110-117` añade tres consultas por tipo cuando el dummy está activo. Ya reutiliza la lista cercana de jugadores entre varias fases y busca jugadores para limpiar avisos de forma perezosa (`soccer/index.ts:189-192`).

**Estimación estática:** por balón que alcance todas esas consultas, **4 llamadas de consulta/tick sin dummy y 7 con dummy**, excluidos avisos y eventos. Por disco que alcance el contacto de vuelo: **2 o 5**, contando anzuelos, jugadores y los tres tipos de dummy (`UltimateModule.ts:291-312`). No son cantidades observadas en Bedrock ni incluyen todos los subsistemas.

Propuesta: medir primero; estudiar una consulta equivalente por tramo solo si se prueba igualdad de candidatos, orden y errores. No presuponer que `getEntities` sustituye exactamente `getPlayers`. No compartir una lista entre radios, dimensiones o momentos distintos sin demostrar equivalencia. Beneficio potencial: una consulta menos sería `B` llamadas menos por tick para `B` balones elegibles; **ahorro de tiempo desconocido**. Riesgo alto: cambiar candidatos puede cambiar autoría, caños, atajadas y goles.

### H2. Trabajo repetido por jugador

**Código:** `SportProjectileShield.ts:41-52` consulta discos caídos a 48 bloques por jugador cada tick; el `Set` evita procesar dos veces un disco, pero no evita las consultas. `PitchProtection.ts:15-29,49-86` revisa inventario y cinco piezas de equipo dentro de la cancha cada tick. La resistencia se comprueba aparte en `soccer/index.ts:62-73`. Pivotes por cancha también recorren jugadores cada tick (`UltimateMovement.ts:102`, `UltimateFieldPivot.ts:119`).

Propuesta: contadores por subsistema y evaluación de un alcance de lectura compartido muy limitado. La búsqueda de discos cuesta `P` consultas/tick para `P` jugadores; el control de acceso puede leer hasta `S+5` objetos por jugador elegible, para inventario de `S` ranuras. Son cotas de llamadas, no tiempos. No bajar frecuencias: retrasaría expulsiones o protección. Un caché entre ticks puede quedar obsoleto tras entrega de disco, teletransporte o cambio de dimensión; no se aprueba por defecto.

### H3. Parseo y persistencia tienen contratos diferentes

**Código:** `FieldMembership.ts:10-22,29-39` parsea y recorre el registro de miembros en cada lectura; `FieldMatch.ts:38-44` vuelve a parsear el partido; `SoccerClock.ts:23-40` parsea el conjunto de relojes al consultar uno. Los marcadores pueden pedir varias veces esos datos por jugador (`SoccerClockRuntime.ts:77-100`, `UltimateFieldDisplay.ts:13-26`).

Candidato conservador: memorizar **solo parseo/validación del mismo texto**, sin saltarse la lectura original, la consulta del partido activo ni la copia defensiva del resultado. Si hay `R` lecturas del mismo texto, podría evitar hasta `R-1` parseos/validaciones; coste de copias y beneficio neto por medir. Debe preservar modificaciones externas, errores, orden de propiedades, valores ausentes y mutación de objetos devueltos.

**No agrupar escrituras del mundo como optimización inicial.** `SoccerClockRuntime.ts:18-20` exige escritura y lectura confirmada; su checkpoint es cada 20 ticks. `WorldState.ts:12-16,34-55` conserva pendientes y reintenta incluso al leer; `ConfirmedWorldState.ts:5-22` comprueba el resultado aunque el setter lance. Saltarse una escritura por «valor igual», retrasarla o suprimir una lectura podría cambiar reintentos y recuperación. `SoccerTouch.ts:60` ya evita escribir la misma huella de entidad; no confundir esa propiedad con las del mundo.

### H4. La barra ya tiene optimizaciones y prioridad temporal

**Código:** las cargas solo dibujan al cambiar el segmento (`SoccerKickEngine.ts:271-298`, `UltimateModule.ts:283-287`). Los marcadores se actualizan cada 20 ticks. `ActionBar.ts:8-22` mantiene prioridad durante 2.000 ms; `:24-41` limpia control perdido con un espacio y reintenta si falla. `SoccerPossession.ts:95-104` emite avisos de recuperación/control.

Propuesta: caracterizar llamadas, textos y tiempos; si se repite construcción del mismo texto, evaluar reutilizar ese texto manteniendo los envíos y sus efectos. **No eliminar mensajes repetidos ni cambiar intervalos** sin comprobar permanencia real en pantalla y renovación de prioridad. Beneficio probable limitado porque las cargas ya filtran; ningún porcentaje medido. Riesgo alto si se suprimen envíos, menor si solo se evita formatear texto idéntico.

### H5. Contactos parecidos no equivalen a una regla común

`DiscPlayerContact.ts:16-62` usa cilindro y primer contacto con desempate; `SoccerFootContact.ts:11-30` proyecta sobre el tramo, filtra altura y elige por orden; `SoccerTouch.ts:14-29` intersecta caja. Tolerancias diferentes (`1e-9`, `1e-7`, `0.0001`, `0.000001`) y reglas de dummy distintas. No se midió un porcentaje de duplicación.

Propuesta de contacto compartido: extraer únicamente primitivas matemáticas que demuestren equivalencia, conservando las tres políticas. Después, constantes y textos por dominio; nunca unificar números por coincidir hoy. Beneficio de claridad estimado, **sin aceleración prometida**. La retirada de rutas antiguas es una fase posterior aparte, bloqueada por prueba en juego y aprobación expresa; no forma parte de una aprobación general de este plan.

### H6. Funciones grandes y pruebas dependientes del formato

**Medido con AST de TypeScript**, longitud inclusiva del nodo: callback de `UltimateModule.ts:255`, **189 líneas**; `SoccerField.ts:376` (`decideGoalLine`), **127**; `SportsMenu.ts:265` (`showFieldDetails`), **97**; `SoccerPossession.ts:38`, **88**; callback de `soccer/index.ts:115`, **78**. El tamaño no prueba lentitud.

Propuesta: una extracción por paso, preservando secuencia, capturas y límites de `try/catch`. Empezar por una función pura o presentación después de caracterizarla; dejar el ciclo de vuelo/gol para cuando haya ronda disponible. No retirar ramas ocultas durante estas extracciones.

`tests/soccer_lot_a_integration.mjs:7` y `soccer_legacy_equivalence.mjs:9-11` eliminan imports/exports mediante expresiones regulares. Una reorganización puede romper el arnés aunque conserve el juego, u ocultar problemas del grafo real. `ultimate_lot_c.mjs:150-160` sí carga módulos mediante `SourceTextModule`. Conviene añadir caracterización del arnés antes de cambiar un cargador; no reemplazar fixtures históricos ni adaptar expectativas para acomodar una regresión.

## 5. Propuestas, pruebas previas y coste

Costes estimados de trabajo técnico, sin espera de pruebas PC/móvil. Cada subpaso tendrá su diff y comprobación propios; no se aprueban en bloque cambios funcionales ni correcciones de defectos.

| ID y orden | Propuesta y beneficio esperado | Riesgo | Caracterización exigida antes de cambiar | Coste estimado |
|---|---|---|---|---|
| **P0** | Guardar una base aislada con hashes y un registro de pasos; acordar repositorio/copia del optimizador. Recuperación y atribución reproducibles. | Bajo; no incorporar secretos, mundos ni trabajo ajeno a un commit inicial masivo. | Inventario de fuente, lockfile, packs, fixture y salida de 32 suites; comprobar divergencias antes de promover. | 2–4 h. |
| **P1a** | Un comando que enumere y ejecute las suites con resultado por archivo, temporizador y salida no cero si falla alguna. Evita omisiones; no promete acelerar los 3,82 s actuales. | Bajo; no mezclar contextos globales de las suites. | Antes de sustituir ejecución: mismas 32 entradas; un proceso fallido, uno bloqueado y una suite nueva deben detectarse. Incluir timeout y registro de errores sin ocultarlos. | 3–5 h. |
| **P1b** | Verificador de fuente/JS/paquete, manifiestos, dependencias y versión; trabajar en staging y extraer el paquete para las suites. Detecta entregas mezcladas. | Bajo; mantener bytes interiores y UUID. | Copias deliberadamente discordantes: JS viejo, módulo ausente, versión/UUID/dependencia distinta, ZIP dañado. La entrega actual debe conservar su contenido. | 4–8 h. |
| **P1c** | Separar generación de recursos de empaquetado y normalizar metadatos ZIP; salida temporal y reemplazo atómico como paso separado. Reproducibilidad binaria y menor riesgo de truncar el alias. | Medio en proceso; las geometrías generadas son contenido jugable/visual y deben coincidir byte a byte. | Congelar los 324 archivos actuales; dos builds con fechas y directorios distintos; fallo de compilación/empaquetado no modifica salida previa. Primero fijar expectativas de contenido, luego cambiar empaquetador. | 5–8 h. |
| **P1d** | Archivado de base, parche y recibo de entrega; comprobador de enlaces locales y anclas. Reducir pasos manuales y dudas de procedencia. | Bajo; no retirar paquetes ni reescribir documentos históricos automáticamente. | Aplicar parche en copia de base identificada, compilar y comparar resultado; rechazar base incorrecta. Enlaces con espacios, Unicode, anclas explícitas, títulos repetidos y bloques de código. | 4–8 h. |
| **P2** | Instrumentación activable y apagada por defecto en copia de pruebas; medir H1–H4 con BDS existente. Permite elegir un cuello de botella demostrado. | Medio: el observador añade coste. | Misma traza de efectos con diagnóstico apagado/encendido; fallo del contador no debe cortar el tick; memoria acotada y ningún dato de juego persistido. | 6–10 h más mediciones. |
| **P3** | Si P2 lo justifica, optimizar un único lector mediante caché de parseo por texto (H3). Hasta `R-1` parseos menos para texto repetido; tiempo neto desconocido. | Medio: aliasing, campos extra y recuperación ante errores. | Texto igual/distinto/ausente/corrupto; lectura que falla; escritura que aplica y lanza; mutación de resultados; cambio de serial/cierre/recarga; traza exacta de lecturas/escrituras, claves y mensajes. | 5–9 h + ronda. |
| **P4** | Si P2 demuestra coste dominante, estudiar una sola consulta o cálculo repetido de H1/H2/H4. Beneficio condicionado a equivalencia y reducción medida. | Alto para consultas y UI; descartar el cambio si exige cambiar comportamiento. | Orden y límites de candidatos; dos balones, empate, dummy on/off, C on/off, dimensión, entidad inválida, fallo intermedio; tiempos y prioridad de barra. Comparar salidas antes/después con la misma entrada. | 8–16 h por candidato + ronda. |
| **P5** | Contacto compartido mínimo (H5), con una extracción por paso. Claridad estimada. | Alto por tolerancias y orden. | Matriz de tangencia, tramo cero, alturas límite, trayectoria rápida/diagonal, varios candidatos, caño, portero, cruces, dummy, saque Ultimate. Aleatoriedad controlada y fixtures inmutables. | 8–16 h + ronda. |
| **P6** | Después de P5: constantes/textos por dominio; extracción limitada de H6 cuando aporte claridad. | Medio; evitar ciclos de imports o cambios de captura/errores. | Números y mensajes exactos, colores, destinatarios, orden, defaults, navegación cancelada y revalidación tras `await`; mismo grafo cargable y efectos. | 4–8 h por paso + ronda afectada. |
| **P7** | Retirada eventual de rutas antiguas. **Excluida de la implementación propuesta ahora.** | Alto; pérdida de ruta anterior y riesgo para datos históricos. | Todas las ramas pertinentes probadas, preservación de claves/datos y guion específico; aprobación expresa posterior del usuario. | Se estima solo cuando se cumplan esas condiciones. |

No recomiendo paralelizar suites todavía: la batería completa tarda menos de cuatro segundos en esta observación. Antes de hacerlo habría que verificar aislamiento, comparar ejecuciones repetidas y demostrar que el ahorro compensa la complejidad. Tampoco recomiendo caché de inventario entre ticks, reducir checkpoints o sustituir geometrías de contacto.

Orden recomendado: **P0 → P1a → P1b → P1c → P1d**. Después **P2** y seleccionar **solo uno** de P3/P4 según los datos. H6 puede dividirse en pasos aprobados de claridad, sin prometer rendimiento. Mantener el orden **contacto → constantes/textos → retirada**, con P7 sujeto a su aprobación independiente. Mientras no haya personas para la ronda, dejar pendientes los cambios de juego.

## 6. Medición propuesta y regresión mínima

Usar el BDS 1.26.62.1 encontrado, en **mundo temporal y puertos separados**, con la base 1.10.44 identificada. No reutilizar el mundo vivo ni ejecutar el antiguo guion 1.10.40 como si midiera esta versión. El banco de transferencia existente sirve como antecedente de persistencia, no como benchmark.

P2 medirá llamadas `getPlayers/getEntities/getAllPlayers`, objetos devueltos, lecturas/escrituras de propiedades separadas por mundo/jugador/entidad, parseos, envíos ActionBar y duración de subsistemas. Contadores en memoria, salida agregada al terminar una ventana, sin log por tick. Registrar resolución del reloj: no presentar precisión inferior a la disponible. Comparar diagnóstico apagado/encendido para estimar su sobrecoste.

Escenarios propuestos: mundo vacío; 1/4/8 balones; 1/4/8 discos en vuelo y caídos; dummy apagado/encendido; C apagado/encendido; una y dos canchas. Conservar el caso sin jugadores como tal. Usar jugadores simulados solo si el banco lo permite y etiquetarlos; no extrapolar sus datos a clientes reales. Calentamiento de 20 s y cinco ventanas de 30 s por escenario prioritario, registrando carga, mediana, p95 y máximo. Comparar base/candidato bajo condiciones equivalentes; no se han ejecutado estas ventanas en etapa 1.

Para cada cambio de juego aprobado, preparar un guion específico de **5–10 minutos estimados**, sin acumular otro cambio antes del resultado. Elegir los casos afectados de esta lista y conservar los demás como ampliación si falla algo:

1. Un PC y un móvil: cargas 20/60/100 %, pase y recepción, sin pérdida ni duplicación; controles en sus dispositivos.
2. Fútbol si se toca consulta/contacto: conducción sobre raya, caño, roce diagonal, saque directo rechazado y gol después de un toque verificable; repetir con no miembro/dummy. Anotar aviso exacto.
3. Ultimate si se toca lectura/consulta: recepción en tierra y salto con bota seleccionada, lanzamiento posterior, conteo y saque pendiente; cubrir C apagado y encendido por separado.
4. Barra si se toca presentación: marcador → carga/aviso → retorno tras prioridad; pérdida de control y cambio de disco/bota.
5. Persistencia si se toca lectura/almacenamiento: dos canchas, cierre de una, desconexión y recarga; comprobar seriales, membresías y marcadores sin borrar propiedades.

Cada resultado debe registrar addon y hash, Minecraft, PC/móvil, jugadores reales o simulados, interruptores, resultado y evidencia. Cualquier defecto nuevo se registra en «Ítems ambiguos» y se separa de la optimización. Las limitaciones conocidas de avisos/cierre ya registradas permanecen abiertas; no se corrigen aquí. La aceptación en juego corresponde al usuario según D8.

## 7. Decisiones que necesita el usuario

1. **¿Apruebas comenzar solo P0 y P1a, y revisar su entrega antes de P1b–P1d?** Recomiendo ese primer alcance pequeño: fijar base y ejecutar todas las pruebas con un comando, sin tocar el juego ni incrementar versión.
2. **¿La base del optimizador debe vivir en una copia/repositorio independiente o en un repositorio de equipo ya establecido?** Recomiendo copia independiente inicialmente; no hacer un commit masivo del directorio compartido. Si existe asignación de archivos al implementador, conservar esa reserva antes de cada fase.
3. **¿Apruebas P2 como fase posterior, antes de escoger una optimización del juego?** Recomiendo medir en BDS aislado y mantener P3–P6 pendientes hasta disponer de ronda PC/móvil. Esto respeta la pausa de mecánicas registrada en el plan; este encargo autoriza el análisis, no la reanudación general.
4. **¿Quieres formalizar D18 y actualizar la cabecera de la referencia mediante el responsable autorizado?** Propongo: «Contacto compartido, después constantes y textos; retirada de rutas antiguas únicamente tras validación y aprobación expresa, conservando claves y datos». Recomiendo distinguir en la cabecera la base histórica 1.10.38 de la fuente/entrega actual 1.10.44. No he editado la referencia.

**Cierre histórico de etapa 1:** se detuvo hasta aprobación. La continuación autorizada y sus resultados figuran al inicio. Aprobar procesos o mediciones no autoriza retirar rutas antiguas, corregir defectos del juego, cambiar versiones ni publicar.
