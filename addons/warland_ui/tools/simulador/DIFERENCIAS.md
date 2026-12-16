# Diferencias entre el simulador y Minecraft (F1 y F2)

Lo que el simulador hace distinto del juego, o no hace. Si algo en el simulador no se parece al juego, el juego manda. Versiones de contraste: `@minecraft/server` 2.12.0 y `@minecraft/server-ui` 2.0.0 (firmas comparadas con `node_modules/@minecraft/*/index.d.ts`).

## APIs simuladas (`mc/server.js`, `mc/server-ui.js`)

| API | Estado en F1 |
|---|---|
| `world.afterEvents` / `world.beforeEvents` | Buses de eventos simulados (suscribir, cancelar, entregar). |
| `world.getAllPlayers`, `world.getPlayers` | Simulados (jugadores del escenario). |
| `world.get/setDynamicProperty`, `getDynamicPropertyIds` | Simulados (`mundo.propiedades`). |
| `Player.sendMessage` (chat) | Simulado; sale en el panel. `world.sendMessage` **no** está simulado ("no simulado"). |
| `system.run`, `runTimeout`, `runInterval`, `clearRun`, `currentTick` | Reloj de ticks simulado (`sim.tick`, `avanzarAsync`). |
| `system.afterEvents.scriptEventReceive` / `system.sendScriptEvent` | Simulados; `emitirScriptEvent` desde el escenario o el panel. |
| `system.beforeEvents.startup` (`itemComponentRegistry.registerCustomComponent`, `customCommandRegistry.registerCommand/registerEnum`) | Se registran como entradas del log (`registro`), sin efecto real. |
| `Player`: `id`, `name`, `dimension`, `sendMessage`, `playSound`, `onScreenDisplay.setActionBar`, dynamic properties, `getComponent('inventory')` | Simulados. |
| `ItemStack` | Simulado de forma mínima. |
| `ScriptEventSource`, `GameMode`, `EquipmentSlot`, `CommandPermissionLevel`, `PlayerPermissionLevel` | Enumeraciones simuladas. |
| `EntityTypes` | Simulado de forma mínima. |
| `ActionFormData` (`title`, `body`, `button`, `divider`, `header`, `label`, `show`) | Simulado: cada `show()` se publica y se pinta en modo texto. |
| `FormCancelationReason`, `FormRejectReason`, `uiManager.closeAllForms` | Simulados. Cerrar con un `show()` pendiente lo resuelve como `UserClosed`. |
| Segundo `show()` con un menú abierto | `UserBusy`, como el juego; el coordinador real reintenta. |

## APIs añadidas y anotadas como "no simulado" durante F1

Estas existen para que el código real **cargue y falle de forma clara** al usarlas, no para que funcione:

- `world` y `system` están envueltos con `crearModuloSeguro`: cualquier **miembro ausente** (por ejemplo `world.getMoonPhase`) es un Proxy "no simulado" con nombre; llamarlo lanza un error que lo nombra, en vez de `TypeError: x is not a function`.
- `BlockVolume`, `MolangVariableMap` y `MoonPhase` se exportan como "no simulado" **perezosos**: importarlos no deja rastro; `new BlockVolume(...)` o leer sus miembros lanza `No simulado: server.X` (solo entonces queda anotado). Los usa el sondeo de orilla de Experiencias (WaterSite/WaterEffects/Survey), no las 3 páginas navegadas.
- `MessageFormData` y `ModalFormData` (`server-ui`): se construyen y encadenan, pero `show()` lanza `No simulado: server-ui.X.show` **y queda contado** en "No simulado" aunque el addon capture el error.
- `Player` y `player.dimension` también van envueltos con `crearModuloSeguro`: cualquier **miembro ausente** (`getGameMode`, `location`, `dimension.getBlock`…) es un Proxy "no simulado" nombrado (`server.Player.X`, `server.Dimension.X`) y queda anotado en cuanto se lee, aunque el addon capture el error al usar su valor. Incluye `Player.getComponent` distinto de `inventory`. `instanceof Player` se conserva.
- `console.warn` y `console.error` (del addon y del SDK, p. ej. el aviso de modo degradado) se capturan en el log (`tipo: consola`): panel (sección Consola) y `traza.consola` en headless; siguen saliendo también por la consola real. En el navegador, `window` `error` y `unhandledrejection` van al panel como errores; en headless, `unhandledRejection` y `uncaughtException` quedan como errores de la traza.
- `mundo.tick` desplaza **solo el reloj visible** (`system.currentTick` y los ticks del log) antes del arranque; los temporizadores siguen en tiempo relativo, así que el register del SDK no cae en modo degradado.
- El campo "Disparar" del panel emula a un jugador que escribe `/scriptevent` (`sourceType: Entity`, `sourceEntity` = el jugador del escenario): funciona el banco `warland_ui:test` y no se pueden forjar mensajes de protocolo (`ack`, `revoke`), que en el juego no son de confianza.

### Consecuencia para la detección de funciones

Como los miembros ausentes de `world`/`system` ya no son `undefined`, **la detección de características se comporta distinto del juego**: `if (world.algo)` o `typeof world.algo === 'function'` es **verdadero** (es un Proxy "no simulado"), donde en el juego (o con el simulador anterior) daba `undefined`. Si el código del addon decide una rama por esa comprobación, el simulador tomará la rama "existe" y fallará al llamarla, con un mensaje que nombra la API. Del mismo modo, `x instanceof BlockVolume` no lanza y devuelve `false`, pero deja anotado `server.BlockVolume` en "no simulado". ("Sin rastro" vale solo al importar.)

## Limitaciones del ESM estático

- Un `import {X} from '@minecraft/server'` o `'@minecraft/server-ui'` de algo no exportado por el simulador es un `SyntaxError` de enlace al cargar el módulo.
- Un miembro ausente de `import * as server from '@minecraft/server'` o de `import * as serverUI ...` queda **`undefined`** (el espacio de nombres del módulo no se puede envolver en un Proxy) y solo falla cuando el código lo usa, con un `TypeError` genérico. Los miembros ausentes de `world` y `system` sí están cubiertos (arriba).
- Mitigación: una prueba estática (`tests/sim_e2e.test.js`) revisa los imports nombrados de `@minecraft/*` del cuaderno compilado y nombra archivo y símbolo faltante. Solo cubre el cuaderno de Experiencias y la forma `import {…} from`; no cubre `import * as` ni `export … from`.

## Desfase de entorno

- **Tiempo**: el simulador avanza ticks lógicos (`avanzarAsync`) sin duración real; no hay jitter ni TPS bajo carga.
- **Un jugador**, sin red, sin latencia entre `show()` y respuesta.
- **Eventos del mundo**: solo se entregan los que el escenario o el código emiten; no hay bloques, entidades ni clima.
- **Cliente**: no hay cliente; no hay `UserBusy` por pantallas del juego (chat, inventario) salvo el de otro formulario simulado.
- **Registros de `startup`**: los comandos y componentes personalizados se anotan en el log, no se ejecutan.
- **Código compilado**: se ejecuta el JS compilado del addon que existe en disco; si el addon cambió y no se recompiló, el simulador usa lo viejo.
- **Experiencias en migración**: el cuaderno de Experiencias lo mantiene otro desarrollador en vivo; sus títulos y rótulos pueden cambiar y las pruebas que los fijan hay que actualizarlas.

## Lo que F1 no hace

- Sin recarga en caliente ni preset móvil (F4). `MessageFormData` y `ModalFormData` siguen sin simular (F3).
- `mundo.faseLunar` del escenario se acepta pero se ignora con aviso. `pantalla` y `rutas` ya se aplican en F2.
- El JSON UI, las texturas y la fuente se dibujan desde F2 (secciones siguientes); ningún recurso de Mojang se guarda en el repositorio ni en la salida.
- No se recorrieron las páginas del cuaderno posteriores a Guía/Ficha (Cebo, Sondeo, Reserva).

## Fidelidad

El modo texto no demuestra que el menú se **vea** bien en el juego, y el dibujo JSON UI de F2 es aproximado. La prueba en el juego sigue siendo la validación definitiva.

## Catálogo JSON UI (render/catalogo.js)

- **`controls` y herencia sin verificar**: el catálogo sustituye la lista `controls` de la base por la del derivado (así lo fija el plan). No está confirmado contra el cliente real que Bedrock no las fusione; ningún control del repositorio usa esa combinación. Hay que verificarlo en el juego antes de fiarse.
- **Variables de plataforma**: `$touch`, `$is_ps4`, `$nx_os`, etc. no están en los archivos del cliente; los define el motor. Sin valor se informan como `variable sin valor`.
- **Plantillas sueltas**: resolver una definición vanilla aislada deja sin valor las variables que le pasaría el padre; no es un fallo del menú.
- `x@ns.x` sin versión anterior de `x` se informa como ciclo de herencia.
- **`#form_button_texture_file_system`**: el motor lo rellena con `InUserPackage` cuando el botón trae icono (`''` si no). Es una suposición: el valor no aparece en el JSON UI vanilla local (solo se enlaza a `#texture_file_system`). Solo se guarda en `datos.texturaArchivo`; nada debe ramificar según él.
- **Factorías**: se instancian todos los `control_ids` por elemento de la colección; `max_children_size` y los ids especiales de `dynamic_button` (label, header, divider) no se tratan. `source_control_name`/`resolve_sibling_scope` no están soportados.
- **Contenedores de entrada**: `input_panel`, `scroll_track` y `scrollbar_box` se disponen como un `panel` (reparten el espacio a sus hijos, sin visuales propios). Su semántica de entrada (desplazamiento, arrastre, foco, gestos) **no se simula**: el scroll se dibuja como contenido recortado y la barra como sus imágenes. Un tipo desconocido se marca (`noSoportados`, borde discontinuo) pero sus hijos se dibujan igual.
- **`ignored` y `visible` como expresión**: un valor de texto (p. ej. `"(not $touch)"`, ya con las `$x` sustituidas) se evalúa con el mismo evaluador que el resto de expresiones; un nodo ignorado no se resuelve ni se cuenta (como en el motor). Con una variable sin valor o una expresión no soportada el nodo no se ignora y se marca `noSoportados`. Valores con `#` (bindings) no se evalúan aquí.
- **`stack_panel` con tamaño `default`**: en su eje de apilado mide la suma de sus hijos (como `100%c`), de modo que un visor `fill` hermano recibe el espacio restante (p. ej. visor de scroll + barra). Es una decisión de modelado inferida de la estructura del JSON UI vanilla; no está comprobada contra el cliente en ejecución.
- **Avisos de layout**: "dimensión no soportada" y anclas desconocidas van solo a `Escena.avisos` (con contador `×N`), nunca a `noSoportados`, y no se informan en subárboles ocultos (estados hover/pressed). Una dimensión ilegible deja además la caja marcada (borde discontinuo). Un `offset`/`size` escrito como `@ns.animación` NO es una dimensión ilegible: toma como base el `from` de la animación (siguiendo `next` hasta el primer segmento del tipo pedido); si la referencia no lleva a una animación válida solo avisa (`animación sin resolver…`), sin marcar la caja. Quien recorra `hijos` directamente debe saltarse los de `datos.estado !== 'default'`.

## Animaciones JSON UI (render/animaciones.js)

- Soportadas: ocho de los nueve `anim_type` de Warland UI (`alpha`, `offset`, `size`, `uv`, `color`, `flip_book`, `wait`, `clip`; `aseprite_flip_book` solo como un cuadro, ver limitaciones), `easing`, `next`, `play_event`/`end_event` (solo si otra animación termina con ese `end_event`; los eventos de pantalla como `screen.entrance_*` no se disparan) y `reset_on_end`. Una propiedad cuyo valor es `@ns.animación` (p. ej. `uv` del flipbook del generador) anima igual que `anims`.
- No soportados (salen como aviso, una vez): `reversible`, `reset_event`, `resettable`, `activated`, `start_event`, `destroy_at_end`, `scale_from_starting_alpha`, `wait_until_rendered_to_play`. No los usa ningún menú de Warland UI.
- `clipRatio` es la fracción oculta (0 = todo visible, 1 = todo oculto), desde el lado de `clip_direction`.
- Los avisos de animación no se calculan en ramas ocultas (`visible` falso, estados hover/pressed). Sin proveedor `aseprite` (el caso de la página y el headless) cada `aseprite_flip_book` avisa que se ve con un solo cuadro.

## Dibujo en el navegador (web/dibujo_modelo.js, web/dibujo.js)

- **Aproximado, no exacto al píxel**: el panel lo dice siempre (`dibujo aproximado: no es exacto al píxel`). El juego manda.
- **Tinte de nineslice**: usa `mask-border` (Chromium y WebKit); Firefox no lo soporta y cae a un color plano sobre la caja.
- **`uv` con `nineslice_size`**: CSS no puede recortar la textura de un `border-image`; se usa la textura completa y sale un aviso en la caja.
- **Animaciones de tamaño de un padre**: no se propagan a los hijos (solo `size` de la propia caja). El `alpha` y el `offset` de un ancestro sí llegan a sus hijos, pero el alpha solo si el ancestro declara `propagate_alpha: true` (valor por defecto `false`: en el JSON UI vanilla local la propiedad aparece 15 veces, todas a `true`).
- **Fuente y saltos de línea**: el dibujo usa Monocraft (OFL), no la fuente de Minecraft. Los saltos de línea se calculan con los anchos de avance reales de la fuente por defecto del cliente local (`data/fonts/Mojangles.ttf`, leída en ejecución y en memoria; 1 em = 10 unidades de UI: n=6, i=2, espacio=5, los anchos clásicos), de modo que cada texto se parte como en el juego. El DOM pinta cada línea ya partida (`white-space: pre`) y la estira en horizontal (`scaleX`) hasta el ancho medido; las letras siguen siendo de Monocraft, solo el ancho coincide. Sin cliente se usa el avance fijo 6,667 de Monocraft (frente a 6 de Minecraft) y el panel avisa `anchos de letra aproximados`. Las etiquetas recortan lo que no cabe en su caja. Los controles con `font_type: "MinecraftTen"` se miden con `font/minecraft-ten.ttf` (otra tabla, también enviada en `/api/ui`); `smooth`, `rune` y otros tipos no se miden: el panel avisa `tipo de letra no medido: <tipo>` y se usan los anchos por defecto.
- **hover/pressed**: el cambio de textura se hace con eventos del puntero y se aplica a la imagen del estado por defecto del botón (otra caja del dibujo), no con `:hover`/`:active`, porque esa imagen no es hija DOM del botón. Los botones sin textura de estado no cambian.
- **aseprite**: la página y el headless no reciben los datos de `aseprite_flip_book`; esos flip books se ven con un solo cuadro y cada animación lo avisa una vez (`aseprite_flip_book: un solo cuadro en el simulador`). Los eventos de pantalla (`play_event` externos) no se disparan.
- **Iconos vanilla dinámicos** (`#form_button_texture` a una textura vanilla no indexada): el motor avisa de la textura desconocida y la página la pide a `/vanilla/<ruta>`, la mide y vuelve a dibujar; mientras tanto, o con 404, la caja queda como sustituto gris.
- **Primera carga**: `/api/ui` lee el JSON UI vanilla completo (~4 MB, ~0,5 s en el servidor; se comprime con gzip si el navegador lo acepta); el resto del coste es del navegador (parseo, catálogo y primer cuadro). Hasta entonces el modo JSON UI no dibuja.
- **Tamaño por defecto**: un control sin `size` mide 100% de su padre (no el tamaño nativo de la textura), como en Bedrock.

## Lo conocido al cerrar F2

- **Motor propio y aproximado**: no es exacto al píxel y el panel lo avisa siempre.
- **Raíz del dibujo**: `server_form.main_screen_content` del `server_form.json` combinado (calculado en memoria, nunca escrito); no incluye el marco de pantalla vanilla.
- **Texturas vanilla**: se leen en ejecución de los `brarchive` del cliente local, en memoria, con búsqueda insensible a mayúsculas. El sustituto visible (con el nombre de la textura) solo aparece sin cliente o si falta la entrada.
- **Versión del cliente**: se usa la mayor instalada (o la de `WARLAND_BEDROCK_VERSION_DIR`); hoy 1.26.70.3, la misma que el servidor de pruebas.
- **Fuente**: Monocraft 4.2.1 (OFL), no la de Mojang. Los saltos de línea usan los anchos del cliente (tabla de `MinecraftTen` para ese `font_type`; `smooth`, `rune` y otros avisan `tipo de letra no medido`). Sin cliente: `anchos de letra aproximados`. Las métricas de texto son una aproximación.
- **`scroll_view`**: se dibuja estático, sin desplazamiento.
- **`binding_condition`**: se evalúa una vez. `binding_name_override` solo para `#texture` y `#text`.
- **Animaciones**: el easing `spring` es aproximado; las animaciones de tamaño de un padre no se propagan a los hijos; `propagate_alpha` decide si el alpha se hereda.
- **Propiedades fuera de `PROPIEDADES_SOPORTADAS`**: se ignoran con aviso (`propiedadesIgnoradas`). Lo no soportado se dibuja como caja punteada con aviso.
- **Controles sin `size`**: miden el 100 % de su padre.
- **Generador**: los botones de índice fijo llevan guarda de existencia (los de pura piel, no) y los flip books `looping: false`.
- **`custom_form`, `MessageFormData` y `ModalFormData`**: F3.
- **Entorno**: `WARLAND_SIM_RP_OVERRIDES` (un solo ayudante) lo respetan el servidor, `--headless` y `--nuevo`. `/api/ui` se comprime con gzip.
- **`--nuevo`**: se prepara en un directorio de trabajo y se mueve entero (con retroceso si algo falla); nunca escribe en RP registrados ni sobrescribe, y rechaza enlaces simbólicos.

## Diferencias de dibujo

Se rellena con la comparación contra el juego (ver [`comparacion/README.md`](comparacion/README.md)).

| menú | página | elemento | juego | simulador | causa | decisión |
|---|---|---|---|---|---|---|
