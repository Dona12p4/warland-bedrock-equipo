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

## Lanzador y cambio de escenario

- En modo navegador el CLI es un proxy local (`lanzador.mjs`) hacia un proceso hijo por escenario; el simulador no gana ni pierde fidelidad por ello, pero el **estado del escenario anterior se pierde al cambiar** (como "Reiniciar"): el hijo nuevo arranca de cero y la página recarga.
- Mientras el hijo nuevo arranca, el anterior sigue sirviendo; solo hay un hijo vivo en régimen estable. `--headless` no usa el lanzador.

## Revisor

El revisor (`npm run revisar`, ver el README) es estático: no ejecuta Molang ni scripts (eso es el Plan 2 del reproductor) y todo lo que no puede comprobar sale como aviso, no como acierto.

- **Orden de packs supuesto**: con `--mundo`, el primero de `world_resource_packs.json` tiene la prioridad más alta (`SUPUESTO_ORDEN_MUNDO`). Sin contexto, el orden de los revisados.
- **Sin cliente vanilla**: las referencias a recursos que no son de ningún pack revisado no se pueden verificar y salen como aviso.
- **Colisiones**: la clave de ruta no distingue mayúsculas (las diferencias solo de mayúsculas se informan). Los `ui/*.json` del mismo nombre se tratan como sospecha, no como error, porque Bedrock fusiona los archivos de UI.
- **Materiales**: clasificación por nombre y definición (tabla en `SUPUESTO_MATERIALES`); mezcla y `emissive_alpha` no se comprueban; un material desconocido es aviso.
- **Tiempos** (todo sospecha): `CERCANIA` (diferencia > 0,001 s y como mucho max(0,1 s, 10 %)) y suelo de 0,2 s: las duraciones menores no se comparan. Los sonidos se asocian a los clips por el último segmento del nombre, sin distinguir mayúsculas. El golpe se supone de 6 ticks = 0,3 s (el juego no lo declara). Los `runInterval` no se analizan. `reenvio_mismo_valor` solo sale con evidencia fuerte (`SUPUESTO_REENVIO`): un `setProperty`/`setPropertyOverrideForEntity` con el id exacto de la propiedad (literal o constante) y un valor constante, en un contexto repetido (callback de `runInterval`, bucle, función que se reprograma o que se llama desde uno, o cuyo nombre indica ejecución por tick) y sin `getProperty` de esa misma propiedad en la misma función. Es una heurística por texto con falsos negativos conocidos: un envío con valor no constante (calculado, aleatorio) nunca sale, y los contextos que no se reconocen estáticamente tampoco; la comprobación dinámica es de la fase D. En `emissive_alpha` el canal alfa es la máscara de emisión: no se comprueba contra el material aunque su definición traiga ALPHA_TEST. Los avisos repetitivos (`runInterval`, `runTimeout` no resuelto, material no literal, audio `.fsb`/`.wav`, textura que no es PNG ni TGA) se agrupan en un aviso por pack y tipo; el detalle (recuento y archivos) sale en `avisosAgrupados` del JSON.
- **TGA**: se leen los de color real de 24 y 32 bits (sin compresión y RLE); paleta, grises y 15/16 bits son aviso. El alfa de las regiones UV se resume con una máscara (una pasada por la imagen), no región por píxel.
- **Audio**: el CRC de las páginas Ogg no se verifica; `.fsb` y `.wav` son aviso (sin duración inventada).
- **Scripts**: se leen los `.js` por archivo del BP (JS compilado, no minificado); los números de línea que salen del informe son del JS compilado, no de los fuentes TypeScript.

## Fidelidad

El modo texto no demuestra que el menú se **vea** bien en el juego, y el dibujo JSON UI de F2 es aproximado. La prueba en el juego sigue siendo la validación definitiva.

## Inspector (render/inspector.js)

- Explica el **modelo del simulador**, no al juego: no afirma que el cliente se comporte igual.
- Predice el clic **de la página** (la misma regla de `buscarBoton`: botón más alto cuya caja, recortada por sus ancestros, contiene el punto).
- «Tapado» solo ocurre por otro botón válido; una caja que no es botón nunca tapa.
- Inspecciona el layout estático: con animaciones activas avisa «posición animada: aproximado».
- Las condiciones (`visible`, `ignored`, variables) ya están resueltas en la escena; el inspector no las reevalúa ni las muestra por caja.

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

- Soportadas: ocho de los nueve `anim_type` de Warland API (`alpha`, `offset`, `size`, `uv`, `color`, `flip_book`, `wait`, `clip`; `aseprite_flip_book` solo como un cuadro, ver limitaciones), `easing`, `next`, `play_event`/`end_event` (solo si otra animación termina con ese `end_event`; los eventos de pantalla como `screen.entrance_*` no se disparan) y `reset_on_end`. Una propiedad cuyo valor es `@ns.animación` (p. ej. `uv` del flipbook del generador) anima igual que `anims`.
- No soportados (salen como aviso, una vez): `reversible`, `reset_event`, `resettable`, `activated`, `start_event`, `destroy_at_end`, `scale_from_starting_alpha`, `wait_until_rendered_to_play`. No los usa ningún menú de Warland API.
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
- **`scroll_view` y `common.scrolling_panel`** (dos patrones: `$scrolling_content` vanilla y `scroll_view > *_port (clips_children) > *_content`): se desplazan de verdad con rueda, arrastre (ratón o táctil) y teclas `Inicio`, `Fin`, `AvPág`, `RePág` y flechas; un clic solo activa lo que está en la zona visible. Sin cliente vanilla, `common.scrolling_panel` no se resuelve: dibujo estático con el aviso `scrolling_panel sin cliente vanilla: sin desplazamiento`. Supuestos del simulador, sin medir contra el juego: una muesca de rueda son 16 px UI (`deltaY` de 100 px en modo píxel; en modo líneas, una línea es una muesca; en modo páginas, el alto de la vista), el umbral de arrastre 6 px UI (por debajo es un clic), la página de `AvPág`/`RePág` es la vista menos 8 px, la altura del contenido se deduce del layout (SIMC-17) y la posición se conserva mientras el título del formulario (sin marca) no cambie (también tras `cerrar()`; `responder()` no la vacía). Un cambio del `id` de caja del scroll reinicia su posición. Sin scroll horizontal, inercia, encadenado entre scrolls anidados (la rueda va al más interno y en su tope no hace nada), foco ni Tab; la barra queda estática. En la página las teclas solo actúan con el puntero sobre el lienzo y sin foco en un campo.
- **`binding_condition`**: se evalúa una vez. `binding_name_override` solo para `#texture` y `#text`.
- **Animaciones**: el easing `spring` es aproximado; las animaciones de tamaño de un padre no se propagan a los hijos; `propagate_alpha` decide si el alpha se hereda.
- **Propiedades fuera de `PROPIEDADES_SOPORTADAS`**: se ignoran con aviso (`propiedadesIgnoradas`). Lo no soportado se dibuja como caja punteada con aviso.
- **Controles sin `size`**: miden el 100 % de su padre.
- **Generador**: los botones de índice fijo llevan guarda de existencia (los de pura piel, no) y los flip books `looping: false`.
- **`custom_form`, `MessageFormData` y `ModalFormData`**: F3.
- **Entorno**: `WARLAND_SIM_RP_OVERRIDES` (un solo ayudante) lo respetan el servidor, `--headless` y `--nuevo`. `/api/ui` se comprime con gzip.
- **`--nuevo`**: se prepara en un directorio de trabajo y se mueve entero (con retroceso si algo falla); nunca escribe en RP registrados ni sobrescribe, y rechaza enlaces simbólicos.

## Dibujo

Geometrías Bedrock (`dibujo/geometria.js`), formato nuevo (`minecraft:geometry`) y antiguo (`geometry.<id>` en la raíz, con herencia `"geometry.hijo:geometry.padre"`).

- **Soportado** (`CARACTERISTICAS_SOPORTADAS`, spec §8C): cubos con `origin`/`size`, pivotes y `rotation` de hueso y de cubo, `inflate`, `mirror`, UV por caja y por cara, `never_render`, herencia por `:`. Un cubo sin `inflate`/`mirror` propios hereda los del hueso.
- **Aviso, una vez por geometría** (el resto se dibuja): `poly_mesh` (0 apariciones en los packs reales medidos), `texture_meshes` (4 en un addon real, 0 en el mundo de pruebas), `binding` de hueso (se conserva el texto; lo resuelve el motor de animación), y cualquier clave de hueso, cubo o cara desconocida. Los `locators` ya no avisan: se leen (coordenadas absolutas del modelo con la X negada, como los pivotes) y anclan los emisores de partículas. La clave de cara `material_instance` (elige una instancia de material por cara) se ignora sin aviso: el dibujo usa el material del render controller, así que las diferencias de material entre caras no se reflejan.
- **Tolerado con aviso**: `parent` inexistente (el hueso cuelga de la raíz), ciclo de `parent` (se corta), cubo de tamaño 0 en un eje (se conserva, caras degeneradas), cubo sin `uv`/`origin`/`size`, sin `texture_width` (se asume 64x64 y sale en `supuestos`), nombres de hueso repetidos (gana el primero, sin distinguir mayúsculas).

### Malla y rasterizador (`dibujo/malla.js`, `dibujo/rasterizador.js`)

Renderizador por software, igual en Node (PNG) y en el navegador (canvas). Sin luz real ni sombras: las diferencias de alfa respecto al juego las cubre el revisor de material y alfa.

- **Convenciones verificadas contra Blockbench** (referencia: render con `bbmodel_render` y exportación Bedrock de modelos `.bbmodel` del equipo, comparados con nuestro dibujo desde la misma vista): el espacio de malla es el de Blockbench, con la X del archivo **negada** (`origin.x = -to.x`; un hueso en x<0 del archivo, el brazo derecho del jugador, sale a la izquierda de la pantalla vista de frente). Ángulos de hueso, de cubo y de la pose `(rx,ry,rz)` del archivo pasan a `(-rx,-ry,rz)`; `pos` de la pose a `(-x,y,z)`; orden `Z·Y·X`. Las caras conservan su nombre (la cara `east` del archivo queda en +X del espacio de malla). Comprobado: orejas con `rotation z` (V hacia fuera), cola con `rotation x` y la cara superior por UV; la `rotation y` se ancla al par archivo/Blockbench `[0,90,0]`/`[0,-90,0]` exportado por el equipo (no se pudo renderizar). La cara inferior se deduce de la superior (no hay vista inferior en el render de referencia). En UV por caja, arriba/abajo arrancan en la esquina opuesta a la de UV por cara. Capturas comparadas: ver el informe de la Task 12.
- **Cámara** (supuesto de dibujo): el frente de la criatura es la cara norte (-Z) y la cámara a `yaw` 0 mira desde ahí. Tercera persona: perspectiva con campo de visión 40°, `yaw` 30°, `pitch` -15° (cámara por encima), encuadre automático (esfera envolvente de la malla, `zoom` y `objetivo` ajustables). Primera persona: ojo en el pivote del hueso `head` mirando a su -Z (en el origen si no hay `head`), campo de visión 70°, sin caras traseras (no se ve el interior de la cabeza).
- **Orden de transformaciones**: hueso = `T(pivote)·T(pos)·R(rot hueso + rot pose)·S(esc)·T(-pivote)`; el cubo gira antes sobre su propio pivote. La disposición UV por caja es la estándar de Bedrock (verificada con la cabeza del conejo); con UV por cara el `mirror` no se aplica.
- **Sombreado fijo por cara** (supuesto de dibujo): arriba 1,0; norte/sur 0,8; este/oeste 0,6; abajo 0,5 (mezcla por el cuadrado de la normal si el cubo está rotado). Los materiales cuyo nombre contiene `emissive` usan brillo 1,0.
- **Supuestos de dibujo en la traza**: el sombreado fijo, el muestreo por vecino más próximo, el umbral de alfa y la normalización de `uv_anim` se registran en `supuestosAplicados` siempre que se dibuja un PNG o un lienzo.
- **Muestreo vecino más próximo**; UV fuera de la textura se limitan al borde (con `uv_anim` la textura se repite). `uv_anim`: `desp` y `esc` se aplican a UV normalizadas (supuesto).
- **Materiales**: `alphatest` y `*_emissive_alpha` descartan alfa < `umbralAlfa` (0,5, supuesto ajustable); `entity_emissive` sin `_alpha` no recorta (el alfa es máscara de brillo, se dibuja opaco); `alphablend` se dibuja tras los opacos, ordenado de lejos a cerca por cara (centroide) y sin escribir profundidad (artefactos posibles con caras que se cortan); el resto es opaco. Material desconocido: opaco con aviso una vez.
- **Tinte** (`overlay_color`): se mezcla con el color del texel según el alfa del tinte, antes del sombreado.
- **Capas de textura** (`Aspecto.texturas = [{textura, material}]`): el render controller lista todas sus texturas en orden y el rasterizador las dibuja en ese orden, cada una con la regla de alfa de su propio material. El material puede ser una expresión ternaria (`q.is_enchanted ? Material.encantado : Material.base`, sin anidar) y se resuelve por fotograma. La capa de brillo (`enchanted_actor_glint`) solo existe cuando el material elegido es el encantado; las capas base pierden la palabra `enchanted` de su material y se dibujan con las reglas normales. El brillo se mezcla con una transparencia constante del 35 % sobre lo ya dibujado (supuesto registrado, sin la animación de desplazamiento del juego). `q.is_enchanted` vale 0 por defecto: se fija desde el escenario (`consultas: {is_enchanted: 1}`) o con `--consulta is_enchanted=1`, y sale en los supuestos de la traza. Los materiales por hueso se colapsan a un material con aviso y supuesto. Las capas posteriores coinciden en profundidad con las anteriores.
- **Enlaces desde el motor**: el motor emite `pose.enlaces[hueso] = 'rig:<hueso>'` y los huesos del rig con prefijo `rig:`; `dibujo/escena.js` separa las poses y construye el objeto `{geometria, pose, hueso}` (aviso si no hay un rig que tenga ese hueso). `pose.escala` (`scripts.scale`) escala el modelo del attachable respecto del origen del modelo (en un hueso enlazado, respecto del origen del hueso del rig); el rig (esqueleto del jugador) no se escala a propósito: es el que lleva el attachable y `scripts.scale` es del attachable. Una escala no uniforme se deforma al girar el hueso enlazado (limitación conocida). Las mallas del rig y del attachable se dibujan malla a malla: una cara mezclada del rig puede quedar tapada por un opaco del attachable que esté detrás (solo con un rig translúcido).
- **Enlaces de attachable** (`pose.enlaces[hueso] = {geometria, pose, hueso}`): el hueso toma la matriz de mundo del hueso del rig, con sus coordenadas en el espacio del rig (supuesto).
- **Textura de otra resolución** que la de la geometría: se escala (`supuestos`) y, si las proporciones X e Y difieren, aviso. Cubo de tamaño 0 en los tres ejes: se omite con aviso.

## Diferencias de dibujo

Se rellena con la comparación contra el juego (ver [`comparacion/README.md`](comparacion/README.md)).

| menú | página | elemento | juego | simulador | causa | decisión |
|---|---|---|---|---|---|---|

## Molang (motor de animación)

`tools/simulador/animacion/molang.js` evalúa un subconjunto de Molang sobre el léxico del Plan 1.
- Operadores: `+ - * /`, comparaciones, `== !=` (también entre cadenas), `&& || !`, `??`, ternario (anidado y sin `:`), asignación a `v.`/`t.`, `;` y `return`.
- Funciones `math.`: `abs acos asin atan atan2 ceil clamp copy_sign cos exp floor hermite_blend lerp lerprotate ln max min min_angle mod pi pow random round sign sin sqrt trunc`. Los ángulos van en **grados**. `random` usa la semilla del supuesto `semilla_random`.
- Los `t.` se limpian en cada evaluación de nivel superior; los `v.` persisten en `ctx.v` (clave sin prefijo).
- `true` y `false` valen 1 y 0 (también los booleanos de JSON de `part_visibility`); un número puede llevar el sufijo de flotante (`0.0f`, `1f`). `c.owning_entity->q.x(...)` evalúa la query del cliente (el dueño comparte su estado) y `c.owning_entity->v.x` lee solo las variables del motor (`v.attack_time`, `v.is_first_person`…); cualquier otra `v.` del dueño avisa y vale 0 (ver «Rig y attachables»).
- No soportado, con aviso y valor 0: cualquier otro `->`, `loop`, `for_each`, arreglos (`v.a[0]`), structs, `math.die_roll`/`die_roll_integer`. También con aviso y 0: query, contexto o función desconocidos, cadena en aritmética, argumentos de menos, división por cero, resultados no finitos y sintaxis rota (`Molang no analizable`).

## Queries y contexto del juego (motor de animación)

`tools/simulador/animacion/consultas.js` registra las queries `q.*` (`CONSULTAS`) y el contexto `c.*`. "Supuesto" = el escenario no lo simula: valor fijo y un aviso (una vez) que nombra la query, más una entrada en `supuestos`.

| Query | De dónde sale su valor | Supuesto |
|---|---|---|
| `property(clave)` | propiedades del cliente (booleano → 1/0); ausente → 0 con aviso `propiedad no definida` | no |
| `delta_time`, `life_time`, `time_stamp` | reloj del cliente (`dt_s`, `vida_s` desde que existe la criatura, `t_s` × 20) | no |
| `anim_time` | tiempo de la animación o estado en evaluación (lo da quien evalúa) | no |
| `all_animations_finished`, `any_animation_finished` | los resuelve el controlador; sin controlador: 0 con aviso | solo sin controlador |
| `variant` | variante de la criatura (0 por defecto) | no |
| `ground_speed` | supuesto `ground_speed` | sí |
| `camera_rotation(i)`, `rotation_to_camera(i)`, `distance_from_camera` | supuestos `camara_rotacion` y `camara_distancia` (la criatura mira a yaw 0; `rotation_to_camera` va en [-180, 180)) | sí |
| `cooldown_time_remaining(nombre)` | resto del golpe (`golpe_ticks`) o de un cooldown con ese nombre; sirve igual cualquier nombre | sí (duración) |
| `is_item_equipped(slot)`, `is_item_name_any(slot, [i,] nombres...)` | evento `equipar` del escenario; el slot es un número o un nombre (`main_hand`/`off_hand`, `slot.weapon.mainhand`/`offhand`) y el índice numérico es opcional (el addon real llama `is_item_name_any('slot.weapon.mainhand', 'id')` sin él) | no |
| `item_slot_to_bone_name(i)` | `rightitem` (0) / `leftitem` (1) | sí |
| `is_alive`, `is_on_ground`, `frame_alpha`, `health` | 1, 1, 1, 20 | sí |
| `modified_move_speed`, `modified_distance_moved` | 0 (la criatura no se mueve) | sí |
| `swell_amount`, `is_powered`, `is_enchanted`, `target_x_rotation`, `target_y_rotation`, `body_y_rotation`, `head_x_rotation`, `position`, `has_target`, `main_hand_item_use_duration`, `main_hand_item_max_duration`, `ticks_since_last_kinetic_weapon_hit` | 0 | sí, con aviso |

Contexto: `c.owning_entity` 0 (solo sirve de origen de `->`), `c.is_first_person` (1 en vista primera), `c.item_slot` 0. Variables del motor (`variablesDelMotor`): `v.attack_time` (rampa lineal 0 a 1 durante `golpe_ticks`, luego 0), `v.is_first_person`, `v.is_in_water`/`is_sneaking`/`is_sprinting` en 0; ninguna otra se inventa.

Todo valor fijo o supuesto de una query (`modified_move_speed`, `modified_distance_moved`, `is_alive`, `is_on_ground`, `frame_alpha`, `health`, `item_slot_to_bone_name`, `cooldown_time_remaining`, `q.property` ausente, `anim_time` sin tiempo) entra una vez en `supuestos` de la traza. `rotation_to_camera` es un supuesto con nombre: `camera_rotation` envuelta a [-180, 180), con la criatura mirando a yaw 0; no es la rotación exacta que Bedrock calcula (pitch negado y yaw + 180 si la cámara mira a la criatura). `anim_time` sin quien lo evalúe avisa y vale 0.

## Clips de animación (motor de animación)

`tools/simulador/animacion/clip.js` muestrea los clips Bedrock.
- `loop: true` repite módulo la longitud (más `loop_delay`, que mantiene el último fotograma); `loop: false` termina (`terminado: true`, último fotograma); `'hold_on_last_frame'` se queda en el último sin marcar fin. `start_delay` mantiene la pose de t=0 hasta cumplirse. Longitud ausente = última clave de cualquier hueso; longitud 0 con bucle da la pose de t=0.
- Interpolación por segmento: `step` si la clave de partida lo pide; `catmullrom` si cualquiera de las dos claves lo pide, con cuatro puntos y los extremos duplicados (el vecino que falta es la propia clave). Si no, lineal. Claves `pre`/`post`: entre claves se interpola de `post` de la anterior a `pre` de la siguiente; antes de la primera clave vale su `pre`, desde la última su `post`. Claves en cadena se ordenan numéricamente. `relative_to` solo se conserva (`relativoA`); distinto de `entity` avisa.
- Eventos: el intervalo es abierto por la izquierda `(desde, hasta]`; un clip en bucle repite los suyos en cada vuelta.
- `anim_time_update` inválido (NaN, infinito o negativo) → 0 con aviso.

## Controladores de animación (motor de animación)

`tools/simulador/animacion/controlador.js` es la máquina de estados de un controlador.
- Transiciones: gana la primera cuya expresión es distinta de 0; una transición al mismo estado se ignora; a un estado inexistente, aviso y se ignora. Tope de 8 transiciones por avance (`ciclo de transiciones inmediatas`, con aviso).
- Un mapa `{tiempo: peso}` cuyo último peso no es 0 deja el estado anterior con peso al acabar el fundido y lo corta de golpe: el simulador lo respeta y avisa (el juego podría comportarse distinto).
- Mezcla (supuesto `blend: 'lineal'`): `blend_transition` se lee en el estado que se **abandona**. Número = duración, la salida pesa 1 a 0 linealmente y la entrada su complemento; mapa `{tiempo: peso}` = peso de la salida interpolado linealmente (plano fuera de los extremos). Solo se mezcla con el estado inmediatamente anterior.
- `q.anim_time` se reinicia al entrar en un estado (supuesto `reinicio_anim_time_en_estado`; con `false` es el tiempo total del controlador). `q.all_animations_finished` / `q.any_animation_finished` salen de `ctx.todasAnimacionesTerminadas` / `ctx.algunaAnimacionTerminada` (booleano o función) que da el llamador; `crearContexto` las expone con esos mismos nombres. Una transición cuya expresión da NaN cuenta como falsa. Una animación presente en el estado que se abandona y en el nuevo sale una vez, con los pesos sumados.
- `sound_effects` y `particle_effects` de un estado se emiten como eventos `sonido`/`particula` (con `id`, `localizador`, `estado` y `t_s`) al entrar en él. `blend_via_shortest_path` avisa (no soportado: el fundido es lineal).
- `on_entry`/`on_exit` son expresiones Molang con efecto en `ctx.v`; `variables` por estado con `input` y `remap_curve` lineal por tramos.

## Render controllers (motor de animación)

`tools/simulador/animacion/render_controller.js` resuelve qué se dibuja. molang.js evalúa `Geometry.x`, `Texture.x`, `Material.x` y `Array.x[i]` como 0 con aviso, así que aquí se resuelven contra la descripción de la criatura y la sección `arrays` del render controller antes de usar Molang.
- Soportado: `geometry`, `textures`, `materials` (`Geometry.x`, `Texture.x`, `Material.x`, `Array.x[expr]`, sin distinguir mayúsculas), `part_visibility` (comodín `*`, sin distinguir mayúsculas; cada hueso toma la última regla que lo cubre; el comodín se aplica a los huesos de la geometría elegida), `uv_anim` (`offset`/`scale` por fotograma), `overlay_color` (`r g b a` por expresión, recortados a 0..1; sin él, sin tinte; un componente ausente vale 0) y la condición del render controller que da el paquete.
- Índice de un `Array`: se **trunca** (floor) y se toma **módulo** la longitud del array (envuelve, también los negativos); `Array.x[7]` en un array de 2 da el segundo, `[2]` da el primero. No se acota al último.
- Un `Aspecto` por render controller activo; `visibilidad` es la unión de todos (el posterior pisa al anterior).
- No soportado, con un aviso `render_controller <id>: <campo> no soportado` una sola vez: `is_hurt_color`, `on_fire_color`, `ignore_lighting`, `color`. Varias texturas: cada una es una capa del `Aspecto` (ver «Capas de textura» en Dibujo). Materiales por hueso distintos entre sí: se usa el del patrón `*` (o el primero) con aviso y supuesto.
- Una referencia que no se resuelve (geometría o textura inexistente en la descripción, array vacío, expresión de otra forma) avisa y da `geometria: ''` (no se dibuja). Un material sin referencia avisa, y se supone `entity_alphatest` (entra en `supuestos`).

## Entidad en ejecución (motor de animación)

- **Orden por fotograma** (como el juego): variables del motor → `pre_animation` → `animate` (solo las entradas con condición cierta) → animaciones extra → composición → render controllers. `initialize` corre una sola vez, en el primer fotograma y con su estado ya puesto (`q.life_time`, `q.property`). `scripts.variables` se evalúa cada fotograma en `v.`; `scripts.scale`/`scaleX/Y/Z` salen en `pose.escala` (`[sx, sy, sz]`, el renderizador la aplica a toda la criatura); cualquier otra clave de `scripts` (p. ej. `should_update_bones_and_effects_offscreen`) avisa una vez y se ignora.
- **Peso de `animate`**: la expresión de cada entrada de `animate` es el peso de mezcla (número ≥ 0; 0 no actúa; negativo o NaN avisa y vale 0; una cadena vale 1). Se multiplica con `blend_weight` y el peso del controlador. Un clip listado dos veces en un fotograma avanza una sola vez. La primera muestra de un clip es en el tiempo 0.
- **Composición de pesos**: por hueso, `rot` y `pos` se suman ponderados y `esc` se multiplica (`1 + peso·(esc − 1)`). El peso de un clip es `blend_weight` (por expresión, 1 si falta o no es un número ≥ 0) × el peso del controlador. `override_previous_animation` descarta lo acumulado solo en los huesos que ese clip anima. Un canal ausente no aporta; la escala por defecto es 1.
- **Relojes**: un clip suelto de `animate` o de un controlador tiene reloj propio con `anim_time_update`; al dejar de estar activo (condición falsa, estado abandonado) su reloj y el del controlador se reinician. Los eventos del clip salen una vez, incluido el del instante 0. Los eventos llevan el tiempo del fotograma en que se cruzan.
- **`q.all_animations_finished` / `q.any_animation_finished`** de un controlador usan el muestreo del fotograma anterior (un fotograma de retraso en la primera evaluación: falso).
- **`relative_to: entity`** se trata como absoluto (aviso una vez).
- **Rig y attachables**: las `v.` del rig no se comparten con el attachable (el modismo `c.owning_entity->v.x` solo lee las variables del motor, p. ej. `v.attack_time`; otra `v.` del rig avisa y vale 0); `c.owning_entity->q.x()` y las variables del motor son lo único compartido con el estado del cliente. Los huesos del rig entran en la pose con el prefijo `rig:` y los aspectos del rig llevan `rig: true`. Un hueso del attachable se enlaza (`pose.enlaces`) si su `binding` resuelve a un hueso del rig o si su nombre coincide con uno; un `binding` que no resuelve avisa y se dibuja sin enlace.
- **`playAnimation`**: ver la sección siguiente. Entradas idénticas (mismo `id` o mismos campos y `tick`) se consideran la misma reproducción.

## `playAnimation` en el cliente (motor de animación)

Cada evento `animacion` de la línea de tiempo se reproduce con las reglas de `playAnimation` de Bedrock; cada punto dudoso entra en `supuestosAplicados` y las pistas llevan `origen: 'playAnimation'`.
- **Sin `controlador`** (supuesto, texto fijo: «playAnimation sin 'controlador': corre en un controlador de ejecución implícito (`__runtime_controller`)…»): la animación corre en un controlador implícito; un segundo `playAnimation` sobre él **reemplaza** al primero, que sale con su propio `blendOutTime` desde ese instante.
- **`stopExpression`**: se evalúa en el cliente cada fotograma con el contexto de la entidad, así que una propiedad que llega con latencia retrasa la parada. Por defecto (supuesto, de la documentación pública de la API, **a verificar con una medición en el juego**): `query.any_animation_finished || query.all_animations_finished`, es decir, la parada llega al terminar un clip sin bucle (un clip con bucle no para solo). Con `stopExpression` explícito, un clip sin bucle terminado se queda en su última pose hasta que la expresión sea cierta.
- **`blendOutTime`** (s, por defecto 0): al parar (o ser reemplazada), el peso baja linealmente a 0 en ese tiempo (supuesto `blend: 'lineal'`) y la pista termina al final del fundido. Un clip que acaba solo cierra su pista sin «corte»; uno parado por expresión o reemplazado sí cuenta en `resumen.cortes`.
- **`controlador` presente en el paquete**: el controlador pasa a un estado temporal `__playAnimation` con esa animación (con el fundido y los eventos normales de la transición, que salen como `transicion`) y, al terminar el clip (un fotograma después, porque `q.all_animations_finished` usa el muestreo anterior), al estado `nextState`. Sin `nextState` pasa a `default` (supuesto); con uno inexistente, aviso y `default` (o el estado inicial si tampoco existe). Con `controlador`, `blendOutTime` y `stopExpression` del evento **no se aplican** (supuesto, con aviso en la traza): el estado temporal termina al acabar el clip y el fundido es el `blend_transition` del controlador; no se conoce la semántica de Bedrock para esa combinación. El controlador sigue corriendo aunque `animate` no lo liste. Un controlador desconocido avisa y se usa el implícito.
- **Animación inexistente** (o un controlador en lugar de un clip): aviso `playAnimation: animación desconocida <nombre>` y ninguna pista; nunca un error.
- **Corrección de un fallo previo**: `q.all_animations_finished` / `q.any_animation_finished` de un controlador nunca llegaban a ser ciertas (el estado `ultimo` se guardaba en una copia). Ahora se guardan en el controlador y las transiciones que dependen de ellas se disparan (con un fotograma de retraso, como se documenta arriba).

## Línea de tiempo y traza (motor de animación)

- **Latencias**: las propiedades llegan al cliente con `latencia_propiedades_ms` (100 por defecto) y todos los demás eventos con `latencia_eventos_ms` (0). El golpe se trata como evento del servidor sin latencia propia: es un supuesto, no una medición.
- **Fotogramas**: la entidad ve un evento en el primer fotograma con `t ≥ llegada`; a 30 fps una latencia de 100 ms cae exacta (33 fotogramas) y una de 120 ms en el siguiente. El primer fotograma de un cliente tiene `dt = 0`.
- **Cliente tardío**: recibe como estado vigente las propiedades, el objeto equipado y las variables anteriores a su entrada; los sonidos, golpes y planos anteriores se pierden. Su `q.life_time` parte de 0.
- **Límite de fotogramas**: `fps × hastaTick / 20 × nº de clientes ≤ 150 000` (con un cliente a 240 fps el máximo de 12 000 ticks, 144 000 fotogramas, entra).
- **Sonidos**: la duración sale del paquete (`duraciones_s`, leída del `.ogg`); con varios archivos por sonido se usa siempre el primero (el juego elige uno al azar). El aviso es el mismo en el menú, la vista previa y la exportación: `sonido '<id>': sin definición en sound_definitions`, `sonido '<id>': sin archivo` o `sonido '<id>': formato no reproducible` (una vez por id). Una duración desconocida ya no es aviso: queda como supuesto (`sonido '<id>': duración desconocida`).
- **Desfases**: cada `sonido` del servidor se empareja con la pista de animación de nombre afín (el último segmento del id tras el punto coincide, sin distinguir mayúsculas) más cercana en el tiempo y, si no hay ninguna afín, con el inicio de pista más cercano (hasta 5 s); es una heurística de lectura, no un modelo del juego.
- **Márgenes de corte** (`resumen.margenes_corte`): compara las duraciones fijas halladas en el Molang del paquete (`duracionesFijas`, mismo léxico que el revisor) con el final real de cada clip sin bucle (inicio de su pista + `animation_length`), de cada sonido (duración del `.ogg`) y de cada golpe (`golpe_ticks`). Se informa si el corte difiere en más de 0,001 s y como mucho en max(0,1 s; 10 % de la duración) (mismos umbrales que `duracion_cercana`; duraciones menores de 0,2 s no se comparan); `margen_s = corte − duración` (positivo: el corte llega después del final). Es una sospecha por cercanía, sin nombres de addon en el código, deduplicada por (cliente, clip/sonido/golpe, corte) y limitada a 200 entradas. Un clip con `hold_on_last_frame` mantiene su pista hasta que el estado sale, así que su `hasta_s` coincide con el corte y no con el fin del clip: el fin está en `fin_s`.

## Conversión de marcas de script (motor de animación)

- **Sonido de dimensión**: sin atenuación por distancia; llega a todos los observados presentes en esa dimensión (entrados y no salidos). Es un supuesto de la traza; la `ubicacion` solo queda en la lista de marcas. Un jugador sin `dimension` conocida se supone presente.
- **Override quitado**: `removePropertyOverrideForEntity` se traduce a un `propiedad` con el último valor global conocido de esa clave (el del escenario o el último `propiedad` global del script); sin valor conocido, aviso y el jugador conserva el valor forzado.
- **Sin simular**: temporizadores, `scriptevent`, eventos de entidad, grupos de componentes y etiquetas no producen eventos de cliente (motivo en la lista de marcas); `volumen`, `tono` y `repeticiones` del sonido no se reproducen.
- **Cámara**: `duracion_ticks` toma el valor de `ease_ticks` (si es ≥ 1); el cliente solo la deja en la traza, no mueve la cámara de dibujo.
- **Vectores**: las marcas de la API llevan `ubicacion` y `mira_a` como `{x, y, z}` (`aJson`); la línea de eventos los quiere como `[x, y, z]`, así que `marcasAEventos` los convierte (un vector no finito se omite). Salió de la aceptación con el coloso real, cuya cámara pasa `location` y `facingLocation`: hasta ahí las pruebas de conversión usaban arreglos a mano y no se veía.
- **Motivos de una marca sin convertir** (`marca.motivo`, y un aviso agrupado por motivo en `traza.avisos`): `entidad no observada`, `jugador no observado`, `ningún destinatario es un jugador observado presente`, `ningún observado presente` / `en la dimensión del sonido`, `previa a la entrada del jugador`, `el jugador ya había salido del mundo`, `players vacío`, `cámara sin preset ni acción`, `marca mal formada`, `tipo de marca desconocido`, `sin valor global conocido` (override quitado, sin aviso propio) y los motivos fijos de las marcas que nunca se dibujan (temporizador, evento, grupo de componentes, etiqueta, scriptevent, comando no simulado, aviso). Nada se descarta en silencio.
- **Un override es por jugador**: `propiedad_override` / `_quitar` y `playAnimation {players}` llevan `para`, así que un espectador que el script no invitó no recibe nada. La línea de eventos del Plan 2 (propiedad global sin `para`) y las marcas del script se mezclan en el mismo cliente sin interferirse.

## Aceptación con addons reales (condicionada)

`tests/sim_anim_real.test.js` reproduce las dagas y el coloso de un addon externo (solo lectura; escenarios construidos dentro de la prueba, nunca en `tools/simulador/`). Se omite con un `AVISO` visible sin `WARLAND_EXTERNAL_ROOT` y sin cliente vanilla solo se omite la comparación de los PNG. Lo que esa aceptación sacó a la luz y quedó corregido en el motor: `c.owning_entity->` (las dagas leen `v.attack_time` del dueño), los literales `true`/`false` (un `part_visibility: {"*": true}` ocultaba toda la criatura), el sufijo `0.0f` en el Molang del jugador vanilla (el ataque de la tercera persona no se evaluaba) y `is_item_equipped('off_hand')`/`is_item_name_any` con nombre de slot.

- **Dagas en primera persona**: con `vista: 'primera'` la cámara está en la cabeza del rig y las dagas de primera persona viven en el espacio de la vista del juego (por debajo y delante del ojo, fuera del encuadre de 70°): el PNG sale vacío. La traza sí es válida (variables y pistas). Para los PNG existe `vista: 'mano'`: cámara fija relativa al hueso `rightarm` del rig vanilla (supuesto `camara_mano`: por defecto `rightarm`, desplazamiento `[8, 8, -24]` del pivote, 70º), que sigue la posición animada del pivote pero no su giro, mira al extremo del brazo en reposo y solo dibuja los attachables. Límite: no reproduce el espacio de vista del juego (FOV de la vista, bamboleo de la mano, ni el reposicionado del objeto por el cliente); sirve para ver que el objeto y sus animaciones propias se dibujan, no para medir su posición exacta en pantalla. Sin cliente vanilla no hay rig y se cae a tercera persona con aviso.
- **Memoria**: `npm run animar -- --criatura <id> --mundo <mundo de pruebas>` (21 packs, 200 criaturas en 5 addons con criaturas en 18 packs; antes de seguir los enlaces simbólicos eran 19 packs y 139 criaturas) llega a unos 190 MB de pico (`/usr/bin/time -v`: 191 548 kB), lejos del tope de 1 GB; listar las criaturas del mundo: unos 100 MB.
- **Revisor**: `npm run revisar -- --json` (sin argumentos, packs del registro) sale con 2: 6 errores y 26 sospechas, medido en una ejecución real tras el Plan 3 (la cifra anterior de 7 y 25 era de antes). Con `--mundo <mundo de pruebas>` el revisor ve ahora 21 packs (antes 19) y sale con 11 errores y 48 sospechas (antes 5 y 30): Venue y Sports son enlaces simbólicos en el servidor y no se leían (ver «Packs del servidor que son enlaces»).


## Aceptación con scripts reales (condicionada, `tests/sim_script_real.test.js`)

Escenarios construidos dentro de la prueba, en memoria, y de solo lectura (hash del árbol de Venue, del BP y del RP del Rastreador antes y después); se omiten con `AVISO` visible sin `WARLAND_EXTERNAL_ROOT` y sin cliente vanilla solo se omite la comprobación de los PNG. `WARLAND_ACEPTACION_SALIDA=<dir>` deja trazas (`<dir>/trazas/*.json`) y PNG (`coloso_real/`, `rastreador/`).

- **Venue, camino usado: llamada directa (`llamada`), no el flujo real.** Se probó el flujo real (`scriptevent warland:spawn_geode_exceptional` de un jugador operador): el módulo de colosos lo recibe y para en la comprobación de operador (`Player.playerPermissionLevel`, `commandPermissionLevel`, no simulados; el test lo comprueba). Concedido eso a mano (ensayo temporal, no se conserva), `startColossus` busca un sitio con `Dimension.getTopmostBlock` (550 llamadas en 30 ticks) y `Dimension.heightRange`, pone y quita bloques, usa `world.tickingAreaManager` y `getViewDirection`, y el combate hasta `beginEnd` necesita además salud y daño sostenidos por tick; cargar `main.js` entero exige `Player.getComponent('minecraft:equippable')` (≈ 250 lecturas por tick de arranque), `Player.selectedSlotIndex` y el contenedor de inventario con `getSlot` (errores del script). Ninguna es API de animación y simularlas con fidelidad suficiente para un combate sería una tarea aparte. La alternativa llama a lo mismo que el módulo de colosos (`beginColossusExit` una vez y `tickColossusExit` cada tick, que es lo que hace su `runInterval` de 2 ticks más el combate), con `entrada` acotada a `bedrock/ColossusExit.js` (`registerColossusExits`, `stopColossusExit` al tick 100) para no cargar el resto del addon. El objeto de seguimiento `t` va como JSON y el coloso por referencia (`{"$entidad"}`). Un tablero de hierba y una entidad inmóvil bastan: `getBlockFromRay` con sus opciones y `Player.spawnParticle` salen como "no simulado" y no impiden la escena.
- **Resultado medido** (100 / 200 / 300 ms): el override llega en el tick 0, la cámara en el mismo tick y el sonido **un tick después** (el script lo programa con `system.run`), así que el sonido suena `latencia − 0,05 s` **antes** que el inicio de la animación (`resumen.desfases`: 0,05 / 0,15 / 0,25 s) y la cámara, que no pasa por la latencia de propiedades, lleva `latencia` de adelanto sobre la animación. La línea escrita a mano del Plan 2 daba `latencia` (el sonido en t = 0). Es lo que hace el script real y no se fuerza a coincidir. El estado `exit` sale a 4,15 s del inicio de la animación y `margenes_corte` sigue informando 0,15 s de margen sobre el clip y el `.ogg` (4,0 s).
- **Espectador tardío (hallazgo)**: un jugador que entra dentro de los 16 ticks de reintento (`j2`, tick 8) recibe su propia escena completa (override en el tick 8, sonido en el 9, animación a `8 ticks + latencia`, sin corte a mitad). Uno que entra después (tick 40) **no recibe ninguna marca** del script: el override es por jugador y ya no se le invita. La situación del spec §11.2 (animación cortada a medias mientras la cámara arranca de cero) no sale del script solo; se reproduce **combinando** con la línea a mano del Plan 2 (propiedad global en el tick 0, cámara reenviada en el tick 40 y propiedad a 0 en el tick 100): el tardío arranca animación y cámara juntas a 2,0 s y ve el clip cortado a los 3,0 s + latencia (3,1 s con 100 ms).
- **Rastreador (equipo)**: `aparecer` en el tick 0 y `herir` en el 20 dan `propiedad warland:hurt true` en el tick 20 y `false` en el 31 (`runTimeout` de 11 ticks), más los eventos de entidad `minecraft:entity_spawned` y `warland:enable_retaliation` del JSON del BP (grupos `warland:search` y `warland:retaliation`). El controlador `rastreador.motion` sí liga un estado `hurt` a la propiedad: el cliente entra en `hurt` a 20 ticks + latencia y vuelve a `idle` a 31 ticks + latencia (la pista de `hurt` termina con el `false`). Con solo el RP como fuente salen avisos `propiedad no definida: warland:hurt` y `sin BP asociado al pack`: las propiedades por defecto viven en el JSON de entidad del BP y el paquete se construye del RP; no cambia el resultado porque el script fija los valores.
- **Línea de eventos de los scripts reales** (resumen, lo que el motor ve de ellos): `propiedad_override`/`_quitar`, `sonido`, `camara`, `animacion` y `propiedad` (por `setProperty`, por `triggerEvent` del BP o por comando). Todo lo demás de la API queda como marca no convertida con su motivo (ver "Conversión de marcas").
- **Memoria**: `npm run animar -- --escenario <coloso real> --pack <RP de Venue>` (padre y proceso hijo): el padre llega a 187 MB (`maxRSS` que imprime la CLI) y `/usr/bin/time -v` marca 192 MB para el proceso mayor; el hijo, 55-76 MB en el inventario de humo. Muy por debajo de 1 GB; 1,5 s de reloj con PNG. `npm run revisar -- --json` sigue como antes: sale con 2 (6 errores y 26 sospechas; el reproductor no toca el revisor).
- **Queda para quien prueba en el juego**: calibrar `golpe_ticks` de las dagas (hoy un supuesto), el `stopExpression` por defecto de `playAnimation` y el `nextState` por defecto (ver su sección), y medir en el juego el desfase real sonido/animación del coloso (un tick de `system.run` más la latencia de propiedades son supuestos del simulador).


## Packs del servidor que son enlaces

`packsDelMundo`, `bpDelPack` y el resto de lectura de packs del servidor (`resource_packs`, `behavior_packs`, `development_*`) siguen los enlaces simbólicos a directorios (en el servidor de pruebas, Venue y Sports lo son). Un enlace roto no lanza: sale un aviso `enlace roto en los packs de recursos: <carpeta>/<nombre>` (sin rutas absolutas) además del «no encontrado» de la entrada del mundo si la hay. La lectura sigue siendo de solo lectura y confinada a la ruta real del pack. Un enlace como el de Venue se reapunta cuando arranca el servidor de pruebas (`iniciar_warland.py`): un simulador en marcha sigue al destino que tenía cuando leyó. Dentro de un pack no se siguen enlaces (hoy no hay ninguno).

## Pestaña Animaciones (web/animaciones.js)

- **Avisos y supuestos del script en la página**: los `avisos` (API no simulada, recorte de marcas `recortado`, entidades ilegibles...) y los `supuestos` que devuelve `POST /api/animacion/script` se muestran en los paneles «Avisos» y «Supuestos aplicados», junto con el supuesto de mezcla (mano antes que script a igual tick) y los que añade el motor en el navegador. Los avisos del script salen tal cual los da el servidor; los `errores` llevan el prefijo `script:`.
- **Imagen vacía**: si todas las imágenes dibujadas con las texturas ya cargadas salen sin ningún píxel visible, la página (y la CLI, sobre los PNG que escribe) avisa «imagen vacía» con causas posibles (textura invisible, objeto fuera de cuadro, attachable visto en primera persona). Solo añade «textura <ruta>: 100 % transparente» cuando la textura decodificada tiene todos los alfa a 0; no se juzga mientras faltan texturas por llegar. Las trazas con imagen no vacía no cambian.
- **Disposición**: las tres columnas envuelven en ventanas estrechas (el lienzo, la barra y la línea de tiempo ocupan el ancho disponible hasta 512 px); la tabla de marcas no desborda la columna derecha.
- **Audio**: se reproduce el primer archivo de cada sonido (`n=0`), igual que la traza; los instantes salen de `clientes[].eventos` y se programan con `AudioContext.start(when)` desde el tiempo elegido. La precisión es la del reloj de audio del navegador, no la del motor de sonido del juego; el navegador bloquea el audio hasta un clic y la página lo avisa. Un `.ogg` que no se decodifica se salta con aviso en el mensaje de la página.
- **Texturas**: el navegador las decodifica con `createImageBitmap` sin premultiplicar alfa; un `.tga` llega ya convertido a PNG por el servidor. Se piden de una en una y solo las que se dibujan; mientras falta alguna, el fotograma se dibuja con aviso y se repinta al llegar.
- **Reejecución**: cada cambio de supuesto, propiedad, evento o escenario vuelve a ejecutar el motor completo (hasta 8 000 fotogramas se guardan para la barra de tiempo; por encima se recalcula el fotograma pedido desde el principio).
- **Vista y cámara**: la vista (tercera persona, primera persona o mano) y la rotación de la cámara son las del supuesto `camara_rotacion`; no hay arrastre con el ratón. Los planos de cámara de un script (`set`/`clear`/`fade`) se muestran en la pista «Cámara» y en la lista de marcas, pero **no mueven la cámara del dibujo** (dibujar desde el punto de vista del plano queda fuera de alcance).
- **Scripts en la pestaña**: el script de un escenario con bloque `script` se ejecuta **una vez** (`POST /api/animacion/script`) al elegir el escenario; mover supuestos, propiedades o la vista no lo reejecuta, solo reconvierte las marcas con `marcasAEventos` en el navegador. El servidor cachea el resultado por escenario y origen mientras no cambie el archivo del escenario: un cambio en los scripts del BP **no** invalida la caché (usa «Volver a ejecutar el script»). Una ejecución a la vez (409). El origen de los scripts es siempre un id de la lista del servidor (`--pack`, mundo, registro), nunca una ruta del cliente ni la del archivo si no está en la lista.
- **Exportar vídeo desde la página**: el botón llama a `POST /api/animacion/video`, que usa `ejecutarAnimacion` + `generarVideo` del servidor con las mismas aproximaciones que `npm run animar --video` (calidad juego sin calibrar, MP4 sin alfa, presupuesto de 60 s y 1080 px). Exporta el escenario guardado: no incluye los cambios hechos en la pestaña. La comparación con una grabación solo existe en la CLI.

## API de Script para animaciones

- **Marcas** (`mc/marcas.js`): cada efecto observable de un script queda como una marca `{tick, orden, tipo, ...}` en `sim.marcas`, con el `sim.reloj` del servidor; `orden` es correlativo y desempata a igual tick. El tope es `MAX_MARCAS` (20 000): superado, no se añaden más, `recortado` pasa a `true` y se avisa una sola vez (`marcas recortadas en MAX_MARCAS`).
- **Reloj de pared determinista**: durante el script `Date.now()` vale `1 700 000 000 000 ms + tick × 50 ms` (base fija, no el reloj real) y `Math.random()` es un xorshift32 sembrado con `semilla_random`. Mismo escenario y mismos supuestos, misma traza. Ambos se declaran como supuestos en la traza. Lo mismo vale para `new Date()` sin argumentos, `Date()` y `performance.now()` (`tick × 50 ms`); `new Date(valor)` con argumentos no cambia.
- **Lo no simulado** sigue contando en `sim.avisos` y sale como `no simulado: <api> (×<cuenta>, en <archivo:línea>)`, nunca con rutas absolutas.
- **Mundo simulado** (`mc/mundo.js`, reexportado por `mc/server.js`): `Entity`, `Dimension`, `Block`, `world.getEntity` (entidades y jugadores), `world.getDimension` (acepta `overworld` o `minecraft:overworld`), `world.afterEvents.playerSpawn` y `dataDrivenEntityTrigger` como eventos emitidos (`emitirEventoMundo`). `Player` pasa a extender `Entity`: añade `location`, `getHeadLocation()` (y + 1,62), `getVelocity()`, `getGameMode()` (`Survival` por defecto), `isOnGround` (true), `isSneaking/isSprinting/isSwimming/isGliding/isFlying` (siempre false), `getComponent('minecraft:health')` (`currentValue`, 20 por defecto), `getComponent('minecraft:riding')` (`undefined`), `inputPermissions`, `inputInfo.getButtonState` (siempre `Released`), `getViewDirection()` y `runCommand()`/`runCommandAsync()` (ver "`runCommand` acotado").
- **Entidad**: `getProperty/setProperty` guardan el valor (`setProperty` deja además la marca `propiedad`); `triggerEvent` deja la marca `evento` e interpreta el JSON de entidad del BP (sección siguiente); `remove()` la saca del mundo. Las propiedades dinámicas de los jugadores del escenario no se configuran; `propiedades` de un jugador del bloque `script.mundo` son propiedades de entidad (`getProperty`).
- **Dimensión**: el aire es el valor por defecto; los bloques sólidos salen solo de las cajas `bloques` del escenario (coordenadas enteras inclusivas) y todos los chunks están cargados salvo que se indique lo contrario (con un chunk descargado `getBlock` devuelve `undefined`, no lanza). `getBlockFromRay` recorre las celdas que cruza el rayo, considera cubos completos y solo respeta `maxDistance` (16 por defecto). En cruces simultáneos avanza por todos los ejes y elige la cara en orden X, Y, Z. Si el origen ya está dentro del cubo, usa la cara superior. Tanto el rayo como la acción de interactuar indican `faceLocation` en coordenadas locales del bloque. No simula formas parciales ni distingue líquidos. `getPlayers`/`getEntities` soportan `location`, `maxDistance`, `minDistance`, `name`, `type` y `tags`; cualquier otro filtro deja un aviso "no simulado" y se ignora. `spawnParticle` deja la marca `particula` (las variables Molang avisan); con `particulas` activado la marca se convierte en un evento `particula` del cliente (ver «Calidad juego: partículas»). Sin esa bandera se descarta con el motivo de siempre.
- **Enumeraciones** `EasingType`, `InputButton`, `ButtonState`, `InputPermissionCategory`, `EntitySwingSource`: con los valores de `@minecraft/server` 2.12.0 de `node_modules` (`InputButton` y `ButtonState` solo tienen los miembros que esa versión define).
- **Siguen sin simular** (aviso "no simulado" al usarlos): `world.getMoonPhase` y el resto de `world`/`Entity`/`Dimension` no listados arriba (`teleport`, otros componentes), `Block.permutation`, `Direction`.

### API -> marca (efectos con marca de tick)

| API | Marca | Qué se registra y qué se aproxima |
|---|---|---|
| `Player.setPropertyOverrideForEntity(e, clave, valor)` / `removePropertyOverrideForEntity(e, clave)` | `propiedad_override` / `propiedad_override_quitar` | Jugador, entidad, clave y valor. Con entidad ausente o inválida lanza `Error('entity is not valid')`, como el juego. |
| `Entity.setProperty(clave, valor)` | `propiedad` | Se guarda (`getProperty` lo devuelve) y se marca; no se valida contra la definición de propiedades del BP. |
| `Player.playSound(id, opciones)` | `sonido {jugador}` | `volumen`/`tono` valen 1 por defecto; `repeticiones` solo si se pasa. Devuelve `undefined`, como el juego. `stopMusic`/`queueMusic` siguen sin simular. |
| `Dimension.playSound(id, ubicacion, opciones)` | `sonido {dimension, ubicacion}` | **Sin atenuación por distancia ni filtrado por jugadores cercanos**: el reparto a observadores lo decide la conversión de marcas. |
| `Player.camera.setCamera / clear / fade` | `camara {accion}` | `ease_ticks` = `easeTime` × 20 (redondeado); `location` y `facingLocation` van a `ubicacion` y `mira_a`; el resto de opciones (y `easeType`) a `detalle` (JSON). **La cámara no se mueve de verdad**: solo queda la marca. `setFov`, `attachToEntity` y demás: "no simulado". |
| `Entity.playAnimation(nombre, opciones)` | `animacion` | `controller`, `nextState`, `blendOutTime`, `stopExpression`; `players` pasa a ids en `jugadores` (lista vacía se conserva vacía; sin `players` el campo falta = todos). |
| `system.run/runTimeout/runInterval/clearRun` | `temporizador {programar\|repetir\|cancelar\|ejecutar, handle, ticks?}` | `ejecutar` se marca cada vez que dispara, justo antes del callback. `run` equivale a 1 tick. |
| `system.sendScriptEvent`, `emitirScriptEvent` | `scriptevent {id, mensaje}` | Se marca al entregarse (un tick después de `sendScriptEvent`); el mensaje ausente queda `''`. |
| `Dimension.spawnParticle` | `particula` | Sin variables Molang (avisan). Con `particulas: true` pasa a evento y se dibuja con `--calidad juego`; no hay comando `/particle`. |
| `quitarJugador` | `jugador {accion: 'sale'}` | Además del evento `playerLeave`. |

Los argumentos de opciones se copian como JSON: se quitan funciones y objetos simulados (los jugadores y entidades pasan a su id).

### Eventos del JSON de entidad del BP (`Entity.triggerEvent`)

`mc/eventos_bp.js`: `indexarEntidadesBp(documentos, avisos)` (documentos `{nombre, json}` de `entities/*.json`, lo lee la capa Node), `configurarEntidadesBp(defs, {semilla})` y `ejecutarEventoBp(entidad, nombre, ctx)`. `triggerEvent` deja la marca `evento {origen: 'api'}`, interpreta el evento y **después** emite `dataDrivenEntityTrigger`. Un evento que la definición no tiene lanza `Error('event not found: …')`, deja un aviso y **no** deja marca `evento` ni emite `dataDrivenEntityTrigger` (no se disparó nada); una entidad sin definición solo avisa (`entidad sin definición de BP: <tipo>`). Las propiedades se inicializan con `description.properties` (`default`; si falta, el primer valor del `enum`, el mínimo de `range` o 0/false) y las del escenario las sobrescriben; un `default` Molang avisa y usa el mínimo. `minecraft:entity_spawned` se interpreta con el mismo intérprete que `triggerEvent` (marca `evento {origen: 'bp'}`, propiedades, grupos, `randomize`, `trigger`, comandos; lo no soportado avisa): `registrarMundo` lo hace para las entidades que ya existen y `colocarEntidad(entidad)` / `iniciarEntidadBp(entidad)` (la acción `aparecer`) para las que nacen, emitiendo además `dataDrivenEntityTrigger`. `weight` fuera de un `randomize` avisa; un `set_property` que da un número no finito avisa y usa 0.

| Campo del evento | Tratamiento |
|---|---|
| `set_property` | Soportado: número, booleano, texto de `enum` (literal) o Molang (`q.property('x:p')`, `v.`/`t.`, `math.`; otra query vale 0 con aviso). Se convierte al tipo declarado (`int` trunca, `bool` ≠ 0). Marca `propiedad` con `via: 'evento_bp'` y `evento`. Propiedad sin definición: aviso. |
| `add` / `remove` `.component_groups` | Soportado: se aplica primero `remove` y luego `add`; marca `grupo_componentes` por cada lista no vacía. Otros campos de `add`/`remove`: aviso. |
| `sequence` | Soportado, en orden, cada entrada con sus propios campos. |
| `randomize` | Soportado con `weight`; azar xorshift sembrado con `semilla_random` (una tirada por `randomize`). Vacío: aviso y no hace nada; entrada sin `weight` válido: aviso y pesa 1. |
| `trigger` (texto u objeto) | Soportado hasta profundidad 8 (después aviso y corte); destino inexistente: aviso. Marca `evento {origen: 'bp'}`. `target` distinto de `self`: aviso. |
| `queue_command` / `run_command` (`command` texto o lista) | Se pasan a `Entity.runCommand` (hasta 32 por evento). |
| `filters` | **No soportado: se evalúa como cierto**, con aviso una sola vez. |
| Cualquier otro campo | Aviso `evento <nombre>: campo no soportado <campo>` una sola vez; el evento sigue. |

Supuestos: `filters` cierto; azar sembrado (no el del juego, así que `randomize` reparte con las mismas proporciones pero no con las mismas tiradas); `remove` antes que `add`.

## `runCommand` y `runCommandAsync` acotados (`mc/comandos.js`)

`Entity`, `Player` y `Dimension` tienen `runCommand(texto)` y `runCommandAsync(texto)`; ambos ejecutan al instante y devuelven `{successCount}` (el segundo, en una `Promise` ya resuelta: el juego lo ejecuta más tarde; el supuesto queda en la traza como marca `aviso` una vez). `successCount` es el número de destinatarios resueltos. Cada comando deja la **misma marca** que la llamada de API equivalente, con `via: 'comando'`.

| Comando | Marca | Notas |
|---|---|---|
| `playanimation <entidad> <animación> [next_state] [blend_out_time] [stop_expression] [controller]` | `animacion` (sin `jugadores`) | `blend_out_time` debe ser número. |
| `playsound <sonido> [jugador] [posición] [volumen] [tono] [volumenMin]` | `sonido {jugador}` por jugador | Sin jugador: el origen si es jugador. `~`/`~n` relativos al origen; `^` no. `volumenMin` se ignora con marca `comando_no_simulado`. |
| `camera <jugadores> set <preset> [ease <t> <tipo>]` / `clear` / `fade [time <in> <hold> <out>] [color <r> <g> <b>]` | `camara` | `ease` convierte a ticks (`t` × 20); el tipo (`in_out_quad`) pasa a `EasingType`. El color (0-255 en el comando) se divide entre 255 para dejar el `fadeColor` 0-1 de la API (la misma marca); fuera de 0-255 es `comando_no_simulado`. `pos`, `rot`, `facing`… no soportados. |
| `event entity <entidad> <evento>` | `evento {origen: 'comando'}` y el efecto del evento | Como `triggerEvent`; profundidad de comandos anidados 8. Evento inexistente: `comando_no_simulado`. |
| `scriptevent <id> [mensaje…]` | `scriptevent` | Entrega en el tick siguiente, como `system.sendScriptEvent`; con `sourceEntity` si el origen es una entidad. |
| `tag <entidad> add\|remove <nombre>` | `etiqueta` | |

Sintaxis: `/` inicial opcional; comillas dobles agrupan; selectores `@s`, `@a`, `@p`, `@e[type=<id>,tag=<t>,r=<n>]` (solo esos argumentos; `!` negado no) o un nombre de jugador. Los selectores buscan en la dimensión del origen. Límites: 512 caracteres y 32 argumentos. Todo lo demás (otro comando, argumento o selector, comillas o corchetes sin cerrar, sin destinatarios, demasiado largo) deja una marca `comando_no_simulado {comando (≤120), motivo}`, un aviso agrupado por nombre de comando y `{successCount: 0}`; nunca lanza ni se ignora en silencio.

**Aproximaciones sin aviso** (se anotan aquí porque el simulador no las señala en la traza): `@p` ejecutado desde una dimensión toma al primer jugador de la dimensión, no al más cercano; en `@e[type=a,type=b]` (`type=` repetido) solo cuenta el último `type`; una propiedad `int` cuyo valor Molang da NaN se guarda como NaN (el juego la rechazaría); y los datos que pasan por `aJson` (argumentos de `llamada`, valores de marcas) convierten NaN/Infinity en `null`, descartan los valores no serializables y las claves a más de 6 niveles de profundidad.

## Acciones del escenario y eventos de mundo (`mc/acciones.js`)

Los scripts de los addons se disparan por suscripciones a eventos; las acciones del escenario los emiten con las cargas del juego (`ejecutarAccion(accion, mundo, avisos, indice)`, `emitirArranque()`).

| Acción | Eventos emitidos (en orden) |
|---|---|
| `aparecer` (entidad `aparece: true`) | `entity_spawned` del BP (marcas y `dataDrivenEntityTrigger`), `afterEvents.entitySpawn {entity, cause: 'Spawned'}` y, con `carga: true`, `afterEvents.entityLoad {entity}` |
| `herir` / `Entity.applyDamage` | `beforeEvents.entityHurt {hurtEntity, damageSource, damage, cancel}` (con `cancel = true` no pasa nada más); baja `minecraft:health` (mínimo 0); `afterEvents.entityHurt {hurtEntity, damage, damageSource}`; al llegar a 0, `matar` |
| `matar` | `afterEvents.entityDie {deadEntity, damageSource}`, entidad `isValid = false` (sale de `world.getEntity`), `afterEvents.entityRemove {removedEntityId, typeId}` |
| `golpear` | `afterEvents.playerSwingStart {player, swingSource: 'Attack'}` |
| `interactuar` | `afterEvents.playerInteractWithEntity {player, target}` o `playerInteractWithBlock {player, block, blockFace: 'Up', faceLocation, isFirstEvent}` |
| `usar_objeto` | `beforeEvents.itemUse {source, itemStack, cancel}` y, si no se cancela, `afterEvents.itemUse {source, itemStack}` |
| `evento_entidad` | `entity.triggerEvent` con la interpretación del JSON del BP |
| `scriptevent` | `system.afterEvents.scriptEventReceive` en el mismo tick (sin la espera de un tick de `system.sendScriptEvent`), con `sourceType: 'Entity'` y `sourceEntity` si hay `jugador` o `entidad` |
| arranque | `system.beforeEvents.startup` y después `world.afterEvents.worldLoad`: el corredor de scripts los entrega al terminar de cargar el BP, en el tick 0 y antes de `preparar` y de las acciones (`emitirArranque` suelto, sin `alCargar`, los deja en el tick 1) |

- **Daño**: un número sin armadura, resistencias ni invulnerabilidad; un suscriptor `before` puede cambiar `damage` (se usa el valor cambiado) pero no el tipo de causa. `herir` con daño NaN, negativo o no numérico lanza.
- **Jugadores**: `matar`/muerte de un jugador emite solo `entityDie` (con aviso): no se elimina ni reaparece. `setCurrentValue(0)` no mata.
- **No se emite** el resto de eventos de `world`/`system` (`playerBreakBlock`, `entityHitEntity`, `chatSend`, `entitySpawn` por `dimension.spawnEntity`, etc.): suscribirse a ellos deja el aviso "suscripción sin emisor".
- **Errores de acción** (entidad inexistente, eliminada o aún sin aparecer; `aparecer` repetido; `scriptevent` con `jugador` y `entidad`; tipo desconocido; `llamada`, que resuelve el corredor): `Error` con el índice, sin tocar el estado.

## Corredor de scripts en proceso hijo (`animacion/corredor_scripts.mjs`)

- **Tiempo límite**: cada escenario corre en un proceso hijo propio; si pasa `limite_ms` (20 000 ms por defecto) se mata y el resultado trae `errores: ['el script no terminó en <n> ms (¿bucle infinito?)']` y ninguna marca (no se recuperan las marcas parciales de un hijo muerto). Un bucle síncrono infinito en un callback, o un `runInterval` que nunca acaba de procesar, acaba así; un `runInterval` cada tick durante 12 000 ticks termina y se recorta en `MAX_MARCAS` con aviso.
- **Supuestos que acompañan al resultado** (`supuestos`): `Date.now()`, `new Date()` sin argumentos, `Date()` y `performance.now()` deterministas (1 700 000 000 000 ms + 50 ms por tick; `performance.now()`: 50 ms por tick); `Math.random` sembrado con `semilla`; `startup` y `worldLoad` al cargar el BP (tick 0, antes de `preparar`); la acción `scriptevent` se entrega en el mismo tick.
- **Propiedades al inicio**: para una entidad presente desde el principio, primero se interpreta `minecraft:entity_spawned` (con el mapa de entidades ya completo) y después se reaplican las `propiedades` del escenario, que ganan (con marca `propiedad`, `via: 'escenario'`, si cambian el valor).
- Errores de acciones (entidad ya eliminada, etc.) y de callbacks quedan en `errores`, agrupados (`(×n)`, máx. 50 distintos); el corredor nunca los traga en silencio.

### Daño, muerte y eliminación (ajustes)

- `Entity.remove()` emite `entityRemove` una sola vez (también si la llama un script); `matarEntidad` no emite dos veces ni lanza si un suscriptor de `entityDie` o `entityHurt` ya mató o eliminó la entidad (re-entrada: no-op).
- **Salud**: `effectiveMax` es la vida inicial de la entidad (`vida` de la entidad en el escenario, o 20), no el `max_health` del BP; va como supuesto en `supuestos` del resultado.
- Matar a un jugador (acción `matar` o `herir` letal) solo emite `entityDie` y deja un aviso. Un daño no válido puesto por un suscriptor `before` se sustituye por el original con aviso; uno válido se aplica con aviso. Los supuestos de tiempos (`startup` y `worldLoad` en el tick 0, `scriptevent` en el mismo tick) viajan en `supuestos` del resultado del corredor.

## Escenarios con `script` (integración, `animacion/ejecutar.mjs`)

- **Mezcla**: los `eventos` a mano (y las `variables`) llevan `origen: 'escenario'` (si el autor no fijó otro `origen`, que se respeta); los del script, `origen: 'script'`. A igual tick, primero la mano; dentro de cada origen se conserva el orden. Sin bloque `script` los eventos no se tocan (la traza es idéntica a la del Plan 2).
- **Clientes**: uno por jugador observado (nombre = id); `animacion.clientes` se combina por nombre y manda en los campos que trae. `hastaTick` por defecto es `script.ticks`.
- **Se aproxima**: la traza guarda las marcas del script (no se vuelve a ejecutar al cambiar latencias); los supuestos del script (reloj de pared y azar sembrados, orden de arranque, mezcla) van en `supuestosAplicados`.
- **Orden de arranque**: `startup` y `worldLoad` se entregan en el tick 0, al terminar de cargar el BP y antes de `preparar` y de las acciones (el juego los entrega antes de cualquier preparación del escenario); antes llegaban en el tick 1.
- **Origen del BP**: la CLI confía en el `script.origen` de un archivo local; `ejecutarAnimacion` exige `entornoScript.confiarOrigen` o un `entornoScript.origen` ya resuelto.
- **Rutas**: el corredor solo reescribe los textos que parecen una ruta absoluta; el resto de marcas con `/` se conserva.

## Inventario de APIs que faltan (BP del servidor de pruebas)

Medido con `tests/sim_script_humo.test.js` (13 BP con JavaScript compilado, mundo con un jugador, solo `startup` y `worldLoad`; nada se corrige aquí, es la lista para decidir qué simular después). Tras las rondas 1 y 2 cargan los 13.

**Exports ausentes (resuelto en la ronda 1).** El hook de módulos (`node_hooks.mjs`, solo Node) sirve `@minecraft/server` y `@minecraft/server-ui` como un módulo virtual que reexporta lo simulado y, para cada otro `enum`, `class`, `function` o `const` de los typings instalados (`node_modules/@minecraft/*/index.d.ts`, leídos en memoria en cada arranque; no se copian ni se versionan), un "no simulado" perezoso: no deja aviso al importar, solo al usarlo. Una enumeración no simulada devuelve el nombre del miembro como cadena estable (`E.Foo === 'Foo'`; el valor numérico real no se conoce) y deja un aviso por lectura. Si faltan los typings, se conserva el comportamiento anterior y queda un aviso. El navegador (import map) no cambia.

Tras la ronda 2 cargan los 13. `world.gameRules` es un objeto simulado (lecturas con los valores por defecto de Bedrock o "no simulado" si se desconoce la regla; las escrituras se anotan como aviso y no lanzan). El evento `startup` trae `blockComponentRegistry`, `itemComponentRegistry` y `customCommandRegistry`: cada `register*` se anota (registro del simulador y aviso en el resultado) y nunca se ejecuta ni lanza. El aviso de "typings ausentes" sobrevive a `sim.reiniciar`; `WARLAND_TYPINGS_RAIZ` (directorio tipo `node_modules`) permite probar esa ruta.

Lo más usado entre los paquetes (API o comando → paquetes):

| API o comando | Paquetes |
|---|---|
| suscripción sin emisor `afterEvents.playerPlaceBlock` | 5 |
| `Dimension.getEntities({families})` | 4 |
| suscripciones sin emisor `afterEvents.playerBreakBlock`, `playerDimensionChange`, `beforeEvents.playerInteractWithBlock` | 4 cada una |
| comando `tickingarea`; suscripción `beforeEvents.playerInteractWithEntity` | 3 cada uno |
| `CustomCommandParamType`, `world.scoreboard` (`getObjective`), `Player.selectedSlotIndex`, `afterEvents.entityHitEntity`, `beforeEvents.playerBreakBlock` | 2 cada uno |
| `Block.getComponent` (480 llamadas), `BlockTypes.get`, `Direction`, `DisplaySlotId`, `world.gameRules`, `world.tickingAreaManager`, `Dimension.fillBlocks`, `Player.isInWater` y otras suscripciones sin emisor | 1 cada uno |

La lista completa y por paquete sale del test con `WARLAND_INVENTARIO_SALIDA`. Es una cota inferior: sin acciones, los callbacks no corren.

## Calidad juego: rendimiento medido

Medido el 2026-12-16 con `node tools/simulador/animacion/medir_rendimiento.mjs --tam 1024 --fps 30 --segundos 10` (malla sintética de 204 caras, perfil `basica`, sin cielo, suelo ni niebla; máquina de 8 GB):

- 300 fotogramas en 17 138 ms: 57,13 ms por fotograma; proyección de un clip de 10 s a 30 fps: 17,1 s (umbral 180 s).
- Memoria máxima (RSS): 157,2 MB (umbral 600 MB).
- Decisión (regla del §12.8): `TAM_JUEGO` queda en **1024**.

Medido de nuevo al cerrar el plan, con el perfil `juego` completo (`--perfil juego`: cielo en degradado, suelo con `grass_top` del cliente vanilla, niebla, mancha y luz; la escena se construye en cada fotograma; misma malla de 204 caras, 1024 px, 30 fps, 10 s; dos ejecuciones seguidas):

- 300 fotogramas en 19 025 ms y 18 640 ms: 63,42 y 62,13 ms por fotograma; proyección de un clip de 10 s a 30 fps: 19,0 s y 18,6 s (umbral 180 s; no incluye la codificación de `ffmpeg`).
- Memoria máxima (RSS) del dibujo: 169,1 y 175,6 MB (umbral 600 MB; los fotogramas no se acumulan).
- **`TAM_JUEGO` se confirma en 1024**: ni la proyección (≈ 19 s) ni la memoria (≈ 175 MB) se acercan a los umbrales, así que no se baja a 768. El tope medido queda en esas cifras para la malla sintética; una entidad real con muchas más caras tardará más por fotograma. La prueba `tests/sim_juego_rendimiento.test.js` vigila la memoria y la proyección con 30 fotogramas.

## Calidad juego: luz de entidad y nivel de luz

Perfil `calidad:'juego'` (opciones de `rasterizar`: `opciones.escena`; sin ellas el dibujo es el de `basica`, sin cambios). Todas las constantes viven en `dibujo/perfil_juego.js` y la traza las vuelca como supuestos; están **calibradas en parte** con capturas del juego (`CALIBRADOS`: cielo y luz de nivel noche; `CALIBRADO = false` mientras quede algo en `SIN_CALIBRAR`: luz de entidad, niebla, tinte del suelo, mancha y brillo de encantamiento). La traza dice `calibrado con capturas (3 mobs): ...` y `sin calibrar: ...`; ver «Calibración con capturas» más abajo.

- Modelo de luz de entidad: dos luces direccionales simétricas respecto al eje vertical (`[0,2; 1; -0,7]` y `[-0,2; 1; 0,7]`, normalizadas), `brillo = min(1, 0,4 + 0,6 × Σ max(0, n·lᵢ))`. Es una aproximación de los valores clásicos, no una copia del código del juego. La cara superior queda a 1, las laterales entre 0,5 y 0,75 y la inferior en 0,4.
- Nivel de luz: el brillo final es `luzDeEntidad × b/(4−3b)` con `b = nivel/15` (nivel 15 da 1, nivel 0 da 0; la curva crece cada vez más deprisa). En los materiales emisivos (`entity_emissive`, `entity_emissive_alpha`) el **alfa de la textura es una máscara de brillo por píxel**, como en Bedrock: alfa 255 = iluminado con normalidad (luz de entidad, nivel y tinte de noche), alfa menor = brilla sin luz del mundo; el color es `iluminado × a + pleno × (1 − a)`. `entity_emissive` se dibuja opaco con esa máscara; `entity_emissive_alpha` conserva su recorte por umbral y aplica la misma máscara a lo que queda. En la calidad `basica` no cambia nada (brillo pleno).
- Niveles con nombre: `dia` 15, `noche` 4, `cueva` 2. **Supuesto propio**: el juego real los toma de la hora y de la luz del bloque. Un nivel no válido (nombre desconocido, no entero, fuera de 0..15, `NaN`) vuelve a `dia` con el aviso `luz: <valor> no válida, se usa dia`.
- `colorCielo` valida igual que la luz: una entrada no válida (`undefined`, `NaN`, nombre desconocido, fuera de 0..15) da el cielo de día con el aviso de `luz`. La traza solo describe lo que se dibuja (con fondo transparente o de color no se mencionan cielo, suelo ni niebla).
- Los colores del suelo, la mancha y el brillo de encantamiento del módulo siguen siendo supuestos propios (el cielo ya está calibrado) (el dibujo del brillo animado llega en una tarea posterior del plan).

## Calidad juego: cielo, suelo, niebla y mancha de sombra

Con `opciones.escena` (`fondo:'cielo'`, el valor por defecto) el rasterizador añade a la entidad un entorno mínimo, todo medido en **radios de la entidad** (mitad de la diagonal de la caja que envuelve todas sus caras) y construido por `dibujo/escena_juego.js`:

- **Cielo**: degradado por filas del color de horizonte (0º sobre el horizonte) al de cénit (90º), según el ángulo del rayo central de cada fila; bajo el horizonte, el color de horizonte. Los colores de día y de noche están calibrados con capturas (cueva: supuesto propio, plana) y cambian con el nivel de luz: el nivel `noche` da exactamente el color de noche y el 15 el de día.
- **Suelo**: disco de 12 radios (antes 8; llega hasta el fin de la niebla para que no se vea su borde) a la altura de los pies, con la textura `grass_top` multiplicada por un **verde de llanura fijo**; no es el color del bioma real (el simulador no conoce el bioma). Está hecho de bloques alineados con el mundo (un bloque = una repetición, así que el suelo no se desliza si la entidad se mueve) y cada bloque gira la textura un **múltiplo de 90° elegido por un hash determinista de sus coordenadas enteras x, z**, para romper la cuadrícula visible de la textura repetida (la misma imagen en cada ejecución). Con entidades enormes el bloque efectivo crece (como mucho 64 bloques por lado) para acotar las caras. Si la cámara queda por debajo de los pies (inclinación hacia arriba) no se dibuja el suelo ni la mancha, que son de una sola cara.
- **Niebla**: lineal de 6 a 12 radios según la profundidad de cámara (**ajustada a ojo**: el spec pedía 4 a 8, pero con 4 salía una pared lechosa pegada al mob de día y un corte oscuro cercano de noche tras una prueba ciega de dirección de arte; no está calibrada con capturas), hacia el color de horizonte; afecta también a los materiales emisivos (que ignoran la luz pero no la niebla). El borde del disco queda en el color de la niebla. En tercera persona, con el encuadre por defecto, la entidad queda por debajo de 6 radios y solo se tiñe el suelo lejano; con zoom menor, la entidad también.
- **Mancha de sombra**: disco redondo negro y **suave** justo sobre el suelo (alfa 0,3 en el centro a luz de día, multiplicado por el brillo del nivel de luz —casi invisible de noche—; llena hasta el 30 % del radio y cae con smoothstep a 0 en el borde, sin aro duro; antes alfa 0,4 plano), de radio la mitad de la menor dimensión horizontal de la caja de la entidad (mínimo 0,05 radios de la entidad); la caja es la de toda la entidad, no solo la de los pies. **No** es la sombra proyectada del juego ni sigue la forma de la entidad.
- **Encuadre**: el suelo y la mancha se añaden después de calcularlo, así que no lo cambian.
- `fondo:'transparente'` o un color `[r,g,b,a]` dibujan solo la mancha (sin cielo, suelo ni niebla). Una entidad vacía o de radio 0 da el aviso `escena juego: entidad vacía` y solo el cielo.
- **Qué se lee del cliente vanilla**: `textures/blocks/grass_top` y `textures/misc/enchanted_item_glint`, solo en memoria (`render/texturas_juego.mjs`); nada se copia ni se escribe. Sin cliente (o sin la textura) el suelo es de color plano y el brillo será de rayas sintéticas, con los avisos `sin cliente vanilla: suelo de color plano` y `sin cliente vanilla: brillo de encantamiento de rayas sintéticas`.

## Calidad juego: brillo de encantamiento animado

Con el perfil `juego`, las caras de material encantado dibujan su textura con luz y encima una capa de brillo: la textura de brillo se muestrea con las UV de la cara multiplicadas por una escala propia, se desplaza en `u` con el reloj de la línea de tiempo (`velocidad_u_s × t_s`), se tiñe de morado y se mezcla con un alfa propio. Velocidad, escala, alfa y tinte son aproximaciones (supuestos declarados en la traza, sin calibrar), no los del juego. Sin textura de brillo del cliente vanilla se usan rayas diagonales sintéticas, con aviso. Un PNG suelto usa `t_s = 0`. El perfil `basica` conserva la mezcla fija al 35 % sin animación.

La luz del perfil `juego` sube la luz oscura como el juego clásico: mínimo de luz 0,03 y la opción Brillo al 50 % (b' = 0,03 + 0,97·b, luego mezcla de b' con 1 - (1 - b')^4). Ambos valores son supuestos propios, sin calibrar; los materiales emisivos no se ven afectados.

## Vídeo y audio

- **Mezcla**: estéreo a 48 kHz (`aresample` + `aformat`), cada sonido retardado con `adelay` a su instante en el cliente observado (que ya incluye la latencia) y sumado con `amix` sin normalizar. Sin sonidos, el MP4 lleva igualmente una pista de audio silenciosa de la duración del vídeo.
- **Sin posición 3D (supuesto)**: los sonidos suenan centrados, sin atenuación por distancia, paneo ni reverberación; el juego sí los coloca en el mundo.
- **Archivo elegido (supuesto)**: siempre la variante 0 de la definición, la misma que usa la traza; el juego elige entre las variantes.
- **Volumen y tono**: se aplican los `volume` y `pitch` de la definición de sonido (de la variante 0, o de la definición si la variante no los trae); 1 si no hay. Un rango `[a, b]` usa el punto medio y avisa. El tono se aplica con `asetrate` + `aresample`, de modo que cambia también la duración, como en el juego; se limita a 0,25..4.
- **Silencio propio del `.ogg`**: se mide (primera muestra con amplitud > 1e-3) y se anota en el JSON del vídeo como `silencio_inicial_ms`; no se recorta el audio, y se descuenta al verificar el arranque.
- **Sonido sin archivo**: un evento sin archivo, con archivo ilegible o con `t_s` negativo se omite con el aviso `sonido '<id>': sin definición en sound_definitions`, `sin archivo` o `formato no reproducible` según el caso (el mismo texto que en el menú y la vista previa, una vez por id; un id que sí se resuelve y llega sin archivo se omite sin aviso; el motivo `archivo ilegible` del JSON se conserva) y queda en el JSON como `omitido`.
- **ffmpeg**: se usa el del sistema (o el de `WARLAND_FFMPEG`) sin shell; los datos del pack nunca entran en el grafo de filtros, solo números calculados.

### Generación del vídeo

- **Duración**: la del escenario (`hastaTick / 20` s); en un escenario implícito se suma 1 s para la cola del sonido (se mantiene el último fotograma). Con `bucles` N la animación y su sonido se repiten N veces. El vídeo fija `supuestos.fps` al de salida, de modo que cada fotograma de la simulación es un fotograma del vídeo.
- **Presupuesto**: como máximo 60 s y 1080 px de lado. Si se pasa, se recorta imagen y audio (aviso `vídeo recortado a 60 s por el presupuesto`, `recortado: true` en el JSON) o se baja el tamaño (aviso); un sonido que empieza tras el corte se anota `omitido: 'tras el corte'`. Más de 200 sonidos: los sobrantes se omiten con aviso.
- **Alfa**: el MP4 no tiene canal alfa; un fondo transparente (o la calidad básica) se aplana sobre negro, con el supuesto `fondo transparente: el vídeo MP4 no tiene alfa, se aplana sobre negro`.
- **Memoria**: los fotogramas se dibujan y se escriben a `ffmpeg` uno a uno con contrapresión; solo se conservan los objetos de fotograma de la simulación, nunca los RGBA. El directorio de trabajo de los `.ogg` se borra siempre, y un MP4 a medias se borra si `ffmpeg` falla.
- **Encuadre por fotograma (supuesto)**: la cámara de tercera persona se calcula en cada fotograma desde su pose, como en los PNG; el encuadre puede variar levemente durante el clip.
- **JSON compañero**: `<nombre>.json` con vídeo, sonidos (con `silencio_inicial_ms`, volumen, tono y `omitido`), calidad, supuestos, avisos y la traza, sin rutas absolutas.

## Calidad juego: calibración con capturas

Calibrado el 2026-12-16 con seis capturas del juego (1920×1080, gráficos clásicos, mismo sitio, tres mobs de día con `/time set noon` y de noche con `/time set midnight`, al aire libre, sin antorchas). Las capturas se leen en memoria y no se copian al repositorio (`evidencias/` está ignorada).

- **Cielo** (RGB medio de la región): día cénit `[136, 174, 255]`, horizonte `[170, 209, 254]`; noche cénit `[3, 4, 6]` (media altura; la fila superior de la captura, con nubes, daba `[10, 10, 16]`), horizonte `[10, 12, 22]`.
- **Luz de nivel noche**: una superficie iluminada conserva de noche ≈ 0,33 de su valor de día en R y G y ≈ 0,50 en B (luz de luna azulada; suelo 0,32/0,32/0,49; los tres mobs de prueba entre 0,29 y 0,35 en R y G y entre 0,48 y 0,53 en B). `factorDeNivelRGB` lo aplica por canal con `TINTE_NOCHE = [0,33; 0,33; 0,5]`: nivel noche = esos valores, nivel 15 = 1, lineal con `factorDeNivel` entre los dos, y proporcional por debajo de noche. Los emisivos no se ven afectados.
- **El suelo sigue en el verde de llanura** (`[145,189,89]`): el bioma de las capturas es una orilla azulada, no llanura, y no se calibra con él. El tinte del suelo, la luz de entidad (dos direcciones), la niebla, la mancha y el brillo de encantamiento siguen sin calibrar, y de la curva de luz entre niveles solo están calibrados los dos extremos (noche y día): `LUZ_MINIMA` y `BRILLO_OPCION` son supuestos propios y se listan como tales en `sin calibrar`.

## Comparación: detección del primer sonido

- El arranque de una grabación se detecta por energía: RMS en ventanas de 10 ms; el ruido de fondo es el RMS de los primeros 500 ms; el umbral es `max(1e-3, 8 × ruido)` y el arranque es el inicio de la primera ventana que lo supera y se mantiene 30 ms (un click más corto no cuenta). Las constantes están al principio de `animacion/arranque_audio.mjs` (`UMBRALES_ARRANQUE`) y se vuelcan a los supuestos de la comparación. Solo se decodifican los primeros 120 s de la grabación (`VENTANA_DECODIFICACION_S`; acota la memoria con grabaciones largas): si el primer sonido cae después, el resultado es `sin_salto`, el mensaje dice la ventana y se pide `--desfase`.
- Del lado de la simulación, el arranque es el `t_s` del primer sonido de la traza (ya con la latencia del cliente) más el silencio propio del `.ogg`.
- Lo que puede engañarlo: música o ambiente de fondo, un sonido que ya suena en los primeros 0,5 s o un golpe previo distinto del que se quiere alinear. Si el ruido de fondo supera 0,05 RMS, si no hay un salto claro, si no hay pista de audio o si dura menos de 0,5 s, no se inventa un arranque: se devuelve el motivo (`ruido_alto`, `sin_salto`, `sin_audio`, `demasiado_corta`) y la comparación pide `--desfase` manual.

## Comparación: vídeo lado a lado y lámina (`animacion/comparar.mjs`)

- **Es visual, no mide parecido.** La comparación pone la simulación y la grabación una junto a la otra; no calcula ninguna métrica y nunca afirma que se parezcan ni que valide Bedrock.
- **Desfase** = instante de la grabación en que cae el `t = 0` de la simulación: `arranque_grabacion − arranque_simulacion` (automático) o `--desfase` (manual, que manda siempre). Sin desfase y sin un arranque claro (o con una simulación sin sonidos) no se genera nada: error con el motivo y la petición de `--desfase`. El desfase usado y su origen salen en los avisos y en el JSON. El arranque de la simulación se lee del JSON del vídeo (`t_s` con latencia más `silencio_inicial_ms`).
- **Tramo común**: de `max(0, −desfase)` a `min(duración de la simulación, duración de la grabación − desfase)`; el vídeo dura ese tramo y, si no es positivo, la comparación falla (`no se solapan`).
- **Encuadre manual**: `recorte` `[x, y, w, h]` se aplica a la grabación antes de escalarla, sin deformarla, a la misma altura que la simulación; si su ancho pasa de dos veces esa altura se ajusta con bandas negras. Un recorte fuera del encuadre es un error. No se asume que el encuadre de la grabación sea el de la simulación; el recorte y el escalado quedan en el JSON (`encuadre`).
- **Audio por canales**: simulación en el canal izquierdo y grabación en el derecho, a 48 kHz (decisión de diseño, no una mezcla).
- **Lámina**: 8 instantes repartidos por igual en el tramo común, simulación sobre grabación, 4 columnas por 2 filas, sin texto (los tiempos están en el JSON). Cada fotograma se reduce a un máximo de 360 px de alto para acotar la memoria.
- **Rótulo de tiempo** con `drawtext`; si `ffmpeg` no lo trae, el vídeo sale sin rótulo y con aviso.

## Comparación con una grabación: resumen de aproximaciones

Todo lo que `--comparar` da por cierto (detalle en los apartados anteriores y en los `supuestos` de `<nombre>_comparacion.json`):

- **Visual, no métrica**: no se calcula ningún parecido; el resultado nunca valida Bedrock.
- **La grabación nunca se pisa**: si la grabación es (o es un enlace al mismo archivo que) cualquiera de las salidas de la ejecución (`<nombre>.mp4`, `.json`, `_lado_a_lado.mp4`, `_lamina.png`, `_comparacion.json`), la CLI se niega con código 1 antes de dibujar y la API lanza `ErrorComparacion` (`colision`) sin escribir.
- **Desfase**: automático por energía del audio (RMS en ventanas de 10 ms, umbral de 8 veces el ruido de los primeros 500 ms) o manual con `--desfase`, que manda siempre. Si no hay un arranque claro no se inventa nada.
- **Simulación**: el arranque sale del `t_s` del primer sonido (ya con la latencia del cliente observado) más el silencio propio del `.ogg`; el sonido simulado es el archivo de índice 0 de cada definición.
- **Encuadre**: la grabación se recorta con `--recorte` (si se pide), se escala sin deformarla a la altura de la simulación y se rellena con bandas negras si es demasiado ancha; el encuadre del juego y el de la simulación no coinciden por construcción.
- **Tramo común y lámina**: se compara solo el solape con el desfase usado; la lámina reparte `--laminas` instantes por igual y reduce cada fotograma a 360 px de alto como máximo.
- **Audio**: simulación en el canal izquierdo y grabación en el derecho a 48 kHz (decisión de diseño, no una mezcla); un lado sin audio se sustituye por silencio.
- **Rótulo de tiempo** con `drawtext`; sin él, el vídeo sale sin rótulo y con aviso.
- **Perfil de dibujo**: las aproximaciones del perfil `juego` (luz, niebla, cielo, suelo, mancha y brillo, parcialmente calibradas) afectan a lo que se ve en la simulación.

## Calidad juego: partículas

Con `--calidad juego` (PNG, MP4 y página) se dibujan las partículas de los clips y controladores de animación y las de `spawnParticle` de los scripts, como cuadros orientados a la cámara. `basica` y `juego` sin partículas no cambian ni un byte de imagen; todo el cableado va tras banderas `particulas` (por defecto apagadas) en `simular`, `marcasAEventos` y `construirPaquete`, que solo activan `ejecutar.mjs`/`video.mjs` con `juego`, el servidor (la petición lleva `particulas=`, aunque vacío) y la página.

- **Forma cerrada, sin estado**: cada partícula se calcula desde la semilla, el instante y la definición (`dibujo/particulas.js`), así que un fotograma suelto, retroceder o saltar en la página dan los mismos píxeles. Sin colisiones ni estado acumulado. La aceleración se evalúa en edad 0 (con aviso si depende de la edad).
- **Soportado**: Molang con el evaluador existente (`math.*`, ternario, `particle_age`, `particle_lifetime`, `particle_random_1..4`, `emitter_age`, `emitter_lifetime`, `emitter_random_1..4`); emisores `instant` y `steady` con `emitter_lifetime_once`; formas punto, caja, esfera y disco; velocidad inicial, `particle_motion_dynamic`, `particle_motion_parametric`, giro inicial y dinámico; cuadro `lookat_xyz`, `lookat_y` y `rotate_xyz`; flipbook; tinte constante o gradiente de N paradas; materiales `particles_alpha` (recorte con `umbral_alfa`), `particles_blend` y `particles_add`.
- **Avisa por campo** (el efecto se dibuja con lo demás): `particle_effect.curves`, colisión, eventos, `emitter_shape_custom` y `entity_aabb` (se dibuja como punto), `query.*` y variables ajenas (valen 0 y el aviso nombra la variable), emisores `looping`/`manual`/`expression` (se tratan como `once`), otros modos de `facing_camera_mode` (se dibujan como `lookat_xyz`), JSON roto, efecto sin definición y textura ausente (cuadro de color plano). Una partícula vanilla sin cliente instalado da color plano con aviso; las texturas y definiciones vanilla solo se leen en memoria.
- **Se ignora sin aviso**: `particle_appearance_lighting`, `particle_expire_if_*` y `emitter_local_space` (el ancla es fija).
- **Supuestos** (todos **sin calibrar**, se listan en la traza como `partículas (tamaño, material, luz)`): el emisor se ancla al localizador de `particle_effects` o, sin él, al origen de la entidad; el ancla queda **fija en el instante de la emisión** (no sigue al hueso ni gira con la entidad); los vectores de partícula se simulan en ejes de Bedrock y se pasan al modelo una vez (`[−x, y, z]·16`); un `spawnParticle` se ancla a la posición de la entidad observada del escenario (si falta, al origen con aviso); semilla = mezcla de `supuestos.semilla_random`, el índice del emisor en el orden de eventos de la traza del cliente y el índice de partícula; `max_particles` = vivas a la vez, como Bedrock: con el emisor lleno no nacen más hasta que mueran y se conservan las más antiguas (se recorren los nacimientos en orden, hasta 4000 por emisor; más allá avisa de tope); luz uniforme del nivel de luz; los cuadros semitransparentes se ordenan de atrás adelante junto con las caras semitransparentes de la entidad; con `bucles > 1` en el vídeo cada bucle reproduce las partículas desde el principio y las del bucle anterior se cortan.
- **Topes**: 200 cuadros por emisor, 2000 por fotograma y vida máxima de 60 s, cada uno con un aviso (uno por emisor o por fotograma).
- **Entidad sin caras o fuera de cuadro**: no se dibuja nada nuevo y sale el aviso `partículas: sin entidad que encuadrar, no se dibujan`.
- **Textura asíncrona en la página**: mientras llega la textura de una partícula se dibuja el cuadro blanco sin guardar el aviso; al llegar, el repintado usa la textura (nunca se cachea `null`).
- **Marcas**: `particula` deja de ser un motivo fijo de «no se dibuja» cuando la bandera está activa; sin ella el motivo sigue siendo `las partículas no se dibujan`.

Inventario medido en los addons del servidor de pruebas (332 partículas definidas en 12 RP; 118 referenciadas y definidas; 5 ids referenciados son vanilla): no hay comando `/particle`, solo `spawnParticle` (90 llamadas en los BP compilados, 43 en fuentes; 21 y 17 con id no literal).

| Característica | Cifra |
| --- | --- |
| Ritmo del emisor | `instant` 298, `steady` 34 (todos `emitter_lifetime_once`) |
| Forma | punto 157, caja 74, esfera 61, disco 20, custom 5 |
| Material | `particles_blend` 175, `particles_alpha` 82, `particles_add` 75 |
| `facing_camera_mode` | `lookat_xyz` 226, `lookat_y` 48, `rotate_xyz` 31, otros 27 |
| Tinte | constante 236, gradiente 78 (2 a 5 paradas); flipbook 19 |
| Molang | `math.*` 238, `particle_age` 262, `particle_lifetime` 184, `particle_random_*` 150, ternario 40, `emitter_*` 26, `query.*` 8, variables ajenas 39 |
| Fuera de alcance (con aviso) | curvas 26 (0 referenciadas), colisión 18 (8), eventos 2, shape custom 5 (5 referenciadas) |
| Cobertura sin aviso | 80 % de las definidas y 79 % de las referenciadas; con variables ajenas y `query.*` a 0, 89 % y 92 % |

`tests/sim_particulas_real.test.js` (condicionada a `WARLAND_EXTERNAL_ROOT`, solo lectura) recorre todos los `particles/*.json` de los RP del servidor de pruebas: `leerParticula` no lanza, al menos el 75 % no deja aviso de campo ni de variable y los cuadros a `t = 0,5` son finitos y como mucho 200. Con `WARLAND_MEDIR=1` imprime el tiempo del perfil `juego` a 1024 px con 2000 cuadros frente a sin cuadros (≈ 69 ms contra ≈ 513 ms por fotograma en el equipo de desarrollo); la prueba normal no afirma ningún tiempo.

## Calidad juego: resumen de lo aproximado y estado de la calibración

Lo que `--calidad juego` aproxima, con la luz **sin calibrar** en primer lugar. Nada de esto valida Bedrock: es una aproximación visual y cada punto sale como supuesto o aviso en la traza, en el JSON del vídeo y en el de la comparación.

- **Sin calibrar** (`CALIBRADO = false` es el indicador global y se queda así mientras `SIN_CALIBRAR` no esté vacío): luz de entidad (dos direcciones, `0,4 + 0,6 × Σ`), niebla (6 a 12 radios, ajustada a ojo frente a los 4 a 8 del spec), curva de luz entre niveles (`LUZ_MINIMA`, `BRILLO_OPCION`), tinte del suelo (verde de llanura fijo, no el del bioma), mancha de sombra (disco, no sombra proyectada), brillo de encantamiento y partículas (tamaño, material, luz; ver «Calidad juego: partículas»).
- **Calibrado con capturas** (seis capturas del juego, tres mobs, día y noche): cielo (día y noche) y luz de nivel noche (factor por canal ≈ 0,33 / 0,33 / 0,50). Los niveles `noche` 4 y `cueva` 2 y su cielo son supuesto propio; la calibración es de proporciones noche/día, no de colores absolutos de cada mob. La simulación no dibuja estrellas, nubes, sol ni luna.
- **Supuestos propios**: el nivel de luz con nombre (`dia` 15, `noche` 4, `cueva` 2), el suelo (disco de 12 radios con `grass_top` del cliente vanilla leído en memoria; plano y con aviso si no hay cliente), el encuadre y el radio de la entidad.
- **Vídeo**: sonido mezclado desde los eventos del cliente observado (archivo de índice 0 de cada definición, con la latencia de la traza); MP4 sin alfa (el fondo transparente se aplana sobre negro); presupuesto de 60 s y 1080 px con recorte avisado.
- **Comparación**: visual, con desfase automático por energía del audio o manual; ver «Comparación con una grabación: resumen de aproximaciones».
- **Aceptación con el mundo de pruebas** (`tests/sim_calidad_juego_real.test.js`, condicionada a `WARLAND_EXTERNAL_ROOT`, cliente vanilla y `ffmpeg`): vídeo del coloso con su sonido (arranque de la pista decodificada a ±1 fotograma del instante con latencia más el silencio inicial del `.ogg`) y JSON con `sin calibrar` y `calibrado con capturas`. La comparación con una grabación real busca `WARLAND_GRABACION`, luego `evidencias/coloso.mp4` de esta carpeta y luego el de `$WARLAND_EXTERNAL_ROOT/warland_api/evidencias/` (con un `AVISO` que dice cuál usó) y se omite con `AVISO` si no hay ninguno; aún no hay una grabación del usuario, así que el desfase automático solo se ha probado con vídeos sintéticos.

## Recorridos: qué es y qué no es

Un recorrido grabado y su traza son evidencia del simulador, no validación de Bedrock. La reproducción headless usa las coordenadas grabadas (con la pantalla del recorrido forzada) y los `tick` absolutos; `objetivo_distinto` en un paso `clic` delata que cayó en un botón distinto al grabado. No se reproducen: las animaciones de la página (van por reloj real; un clic sobre un botón animado puede dar `sin_boton`), las texturas vanilla tardías, la latencia real ni los `scriptevent`, propiedades de jugador o mundo ni cambios de vista (detienen la grabación). Los `ms` del archivo son informativos y nunca entran en la traza.

## Regresiones: qué es y qué no es

Las regresiones de menús comparan la traza y la lista de dibujo del simulador con un resultado aprobado. Son evidencia del simulador, no validación de Bedrock. La pantalla `movil-horizontal` (2400x1080, escala GUI 3, variables táctiles) es enteramente supuesta, igual que `noSimulado`; no se comparan píxeles ni se recorren las ramas `$touch` de los packs vanilla. Reproducir por objetivo no es fiel al gesto original, y los sonidos solo se comprueban como dato de la lista de dibujo.

## Sonido en los menús (5c)

- **Vanilla `.fsb`**: los sonidos de botón del cliente vanilla (`random.click` = `sounds/random/click.fsb`) no suenan en v1: salen como `formato no reproducible`, avisado una vez por id y sesión en la página y registrado en cada clic de la traza (`resuelto: false`). Reproducirlos exigiría un decodificador FSB5. Un RP del addon con `.ogg` propio gana sobre el vanilla.
- **Variante**: la traza lleva la variante 0 (volumen y tono de la definición); la página sortea con `weight` y usa los de la variante sorteada. La vista previa de animación sigue con la variante 0.
- **Sin simular**: `location`, `volumenMin`, categorías, distancia y `repetitions`; `pulsar(indice)` de headless no suena (sin geometría).
- **Autoplay**: el navegador bloquea el audio hasta un gesto; un script que suena antes del primer clic queda mudo con aviso de bloqueo.
- **Fuentes**: las `Fuentes` del menú viven lo que el servidor; cambiar un RP exige reiniciarlo.
- **Fuera de 5c**: `Dimension.playSound` y `revisor/tiempos.mjs` (una revisión futura debe usar `resolverSonidoUi`). No es validación de Bedrock. Cierra SIMC-N6 y la parte «sonido» de SIMC-14.

## Perfilado (5d)

- **Tiempos locales**: los tiempos de `--perfil` y del panel «Perfil» son evidencia del simulador en este equipo, no tiempos de Bedrock, y el reloj del navegador es grueso. `tick.script` mide solo la parte síncrona del tick; `sin_atribuir` significa «no medido», no una pausa de algo concreto. `ui.dom` no incluye layout ni pintado.
- **Exportación de vídeo**: la cancelación espera al final de la fase solo en `simulacion` (al terminar la simulación); en `audio` y `codificacion` se aplica en el siguiente sonido o fotograma; es anónima en un servidor local de un solo usuario; reiniciar el servidor del lanzador corta la exportación.
