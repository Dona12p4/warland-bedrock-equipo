# Reproductor de animaciones, Plan 2 (motor, dibujo y pestaña "Animaciones"): Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reproducir fuera del juego la lógica de animación de Bedrock tick a tick (Molang, scripts de entidad y attachable, animaciones, controladores, render controllers, línea de tiempo servidor/cliente con latencia), dibujarla con un renderizador por software que corre igual en Node (PNG) y en el navegador (canvas), y exponerla por una traza JSON sin navegador y por la pestaña "Animaciones" con desplegable de criaturas.

**Architecture:** Un motor isomórfico (`tools/simulador/animacion/`, JS sin imports de Node) que recibe datos ya parseados (un `PaqueteCriatura`) y devuelve estados por fotograma y una traza; un renderizador isomórfico (`tools/simulador/dibujo/`) que convierte geometría + pose en un búfer RGBA; y una capa solo-Node (`*.mjs`) que construye los `PaqueteCriatura` desde los packs con las clases del Plan 1 (`FuentePack`, `Conjunto`, lectores de PNG/Ogg) y los sirve. La página reejecuta el mismo motor y el mismo renderizador en el navegador; el servidor solo sirve recursos.

**Tech Stack:** Node v26 (sin dependencias npm nuevas), ES modules sin bundler en el navegador, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-16-reproductor-animaciones-design.md` (secciones 1, 2, 4, 5, 6, 8B, 8C, "Escenarios de animación", "Rig vanilla", 10, 11, 12, 13, 17). Plan anterior (formato y lo que ya existe): `docs/superpowers/plans/2026-12-16-reproductor-p1-revisor.md`. Rutas relativas a la carpeta del proyecto, `warland_api/` (antes `warland_ui/`).

## Inventario medido (base del alcance)

Medido sobre los packs reales (solo lectura, un archivo a la vez): los 19 RP activos del mundo de pruebas (incluye Experiencias, no incluye Venue) y la carpeta de recursos de Venue. Cada número cuenta apariciones en `animations/`, `animation_controllers/`, `render_controllers/`, `entity/`, `attachables/` y `models/`.

| | Mundo de pruebas (19 RP) | Venue |
|---|---|---|
| Archivos: entidades / attachables / animaciones / controladores / render controllers / modelos | 120 / 19 / 92 / 12 / 31 / 185 | 17 / 26 / 30 / 10 / 14 / 49 |
| `poly_mesh` | **0** | **0** |
| UV por cara (objeto) / UV por caja (array) | 13 413 / 80 577 | 4 941 / 27 248 |
| Cubos con `rotation` | 4 289 | 1 013 |
| `inflate` / `mirror: true` | 56 / 18 | 0 / 0 |
| `uv_anim` / `overlay_color` / `part_visibility` | 0 / 0 / 8 | 9 / 5 / 13 |
| `texture_meshes` (no soportado) / `binding` | 0 / 2 | 4 / 9 |
| Materiales (nombre) | `entity_alphatest` 105, `entity_emissive` 21, `entity_alphablend` 5, `entity_emissive_alpha` 6, `entity_emissive_alpha_one_sided` 1; vanilla por nombre: `armor`, `armor_enchanted`, `allay`, `charged_creeper`, `fireworks_rocket` | `entity_alphatest` 22, `entity_alphatest_glint` 8, `entity_emissive_alpha` 8, `entity_alphablend` 1, `armor`, `armor_enchanted`, un material propio (`warland_event_star`) |
| Formatos de geometría | 257 geometrías `minecraft:geometry` + 10 archivos de formato antiguo (`geometry.x` en la raíz) | 520 `minecraft:geometry` (más 1 con `format_version` `1.10`) |
| `loop` true / false / `hold_on_last_frame` | 320 / 40 / 57 | 58 / 2 / 36 |
| `anim_time_update` / `override_previous_animation` / `blend_weight` | 171 / 57 / 3 | 16 / 13 / 7 |
| `lerp_mode: catmullrom` (`step` = 0) / `pre`+`post` | 0 / 312 | 497 / 497 |
| `timeline` / `sound_effects` / `particle_effects` | 111 / 25 / 26 | 9 / 49 / 42 |
| `blend_transition` / `on_entry` / `on_exit` | 66 / 8 / 0 | 50 / 8 / 0 |
| `.tga` en los packs del servidor de pruebas | 17 (de 2 069 PNG+TGA) | (en el recuento anterior) |

- **Queries `q.` distintas: 34 en total** (26 + 26, 18 comunes). Las del mundo, por uso: `property` 1 726, `delta_time` 364, `life_time` 177, `cooldown_time_remaining` 97, `rotation_to_camera` 90, `distance_from_camera` 85, `modified_move_speed` 66, `anim_time` 65, `camera_rotation` 63, `variant` 44, `swell_amount` 30, `ground_speed` 25, `time_stamp` 24, `modified_distance_moved`, `is_alive`, `is_powered`, `all_animations_finished`, `target_x_rotation`, `target_y_rotation`, `frame_alpha`, `item_slot_to_bone_name`, `is_enchanted`, `is_on_ground`, `is_item_name_any`, `health`, `is_item_equipped`. Solo en Venue: `body_y_rotation`, `head_x_rotation`, `position`, `any_animation_finished`, `main_hand_item_use_duration`, `main_hand_item_max_duration`, `ticks_since_last_kinetic_weapon_hit`, `has_target`.
- **Contexto `c.`**: `owning_entity`, `is_first_person`, `item_slot`. **Variables `v.`**: 431 nombres en el mundo, 213 en Venue; **temporales `t.`**: 35 y 46.
- **Funciones `math.` distintas: 20** (`clamp`, `sin`, `cos`, `lerp`, `hermite_blend`, `max`, `min`, `abs`, `atan`, `atan2`, `acos`, `asin`, `sqrt`, `mod`, `pow`, `exp`, `round`, `floor`, `lerprotate`, `min_angle`). Sin `loop(...)`, `for_each` ni matrices en la muestra.
- **Conclusión de alcance**: las funciones de geometría de la sección 8C del spec cubren todo lo real (`poly_mesh` no aparece, así que solo da aviso); `texture_meshes` y `uv_anim` por expresión sí aparecen en Venue (`texture_meshes` = aviso). El TGA hace falta (17 texturas, el revisor hoy las salta con aviso).

## Global Constraints

- La carpeta del proyecto será `warland_api/`; todas las rutas del plan son relativas a ella (`tools/simulador/...`). Venue, Experiencias, los packs del equipo y el servidor de pruebas son de **solo lectura**: nada se escribe dentro de `<raíz externa>` ni de un RP del registro efectivo.
- Node ≥ la versión del repositorio actual (v26); **sin dependencias npm nuevas**; sin GPU ni WebGPU (renderizador por software propio).
- **Isomórfico**: motor (`animacion/*.js`) y renderizador (`dibujo/*.js`) son el mismo JS en Node y en el navegador, sin imports de `node:*`; el servidor solo sirve recursos (paquetes JSON, texturas PNG, `.ogg`), no genera imágenes por fotograma para la página.
- "Aproximación silenciosa" es fallo: una query o función Molang desconocida, una característica de geometría fuera de la lista del spec §8C, un campo de animación no soportado o una referencia que no se resuelve producen un **aviso** (con nombre de archivo o de pack) y un **valor supuesto**; todo supuesto sale en `supuestos` de la traza y en el panel.
- **Determinista**: servidor a 20 ticks/s; cliente en fotogramas a `fps` configurable (60 por defecto); mismo escenario y mismos supuestos, misma traza byte a byte (`random` con semilla del supuesto `semilla_random`).
- Valores por defecto (spec §17.4 y §6): golpe **6 ticks** (0,3 s), latencia de propiedades **100 ms** (deslizador 0–500), **60 fps**; `q.anim_time` se reinicia al entrar en un estado de controlador; `blend_transition` lineal; `ground_speed` 0; rotación de la cámara del escenario.
- Funciones de geometría **limitadas a la lista del spec §8C** (cubos rotados con pivotes, `inflate`, `mirror`, UV por caja y por cara, `alphatest`/`alphablend`, emisivo como brillo completo, `uv_anim`, `overlay_color` como tinte); `poly_mesh`, `texture_meshes` y lo demás → aviso.
- Memoria **muy por debajo de 1 GB**: un `Conjunto` por fuente de criaturas; solo se decodifica la textura que se dibuja; el cliente vanilla se lee en memoria y nunca se guarda; una traza de 10 min como máximo.
- "Copiar material de Mojang al repositorio" es fallo; ningún fixture, prueba ni commit contiene contenido de Mojang ni de Venue (los fixtures se construyen a mano en un directorio temporal). Las pruebas contra packs reales o contra el cliente vanilla son condicionadas: `skip` con un `AVISO` visible si falta `WARLAND_EXTERNAL_ROOT` o el cliente.
- "Código especial por addon" es fallo: nada de `tools/simulador/{animacion,dibujo,web,packs}` ni de los `.mjs` nuevos nombra Venue, Experiencias ni sus ids; lo específico vive solo en las pruebas condicionadas.
- Fuentes del desplegable de criaturas (todas de solo lectura): RP del registro, **todos los packs activos de un mundo** (`--mundo`; por defecto el mundo de pruebas si existe) y `--pack <dir>`.
- Códigos de salida como el simulador: 0 correcto, 2 si la traza trae `errores` (los avisos no cuentan), 1 argumentos inválidos o escenario inexistente.
- Seguridad del servidor: solo `127.0.0.1`, `Host`/`Origin` comprobados, sin recorrido de rutas (las rutas de recursos se resuelven siempre por el `Conjunto`, nunca uniendo texto del cliente a una ruta), `Cache-Control: no-store`.
- Pruebas: `tests/sim_*.test.js`, `node:test`, desde `warland_api/`, con `await import(pathToFileURL(path.resolve('tools/…')).href)`; todo lo que ejecuta un escenario de menú corre en un proceso hijo. Sin nombres personales ni rutas absolutas de `home` en código ni documentos (`<raíz externa>`, `~` o relativas).
- Prosa y commits en español. Todo commit termina con el trailer de atribución vigente del controlador (en el Plan 1: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, segundo `-m`). `npm test` queda en verde al final de cada tarea.
- La documentación (`tools/simulador/README.md`, incluida "Para agentes", y `DIFERENCIAS.md`) se actualiza en la misma tarea que cambia el comportamiento.

## Review Focus

1. **Molang torcido** (`;` final, `return`, `Query.`/`Variable.` en mayúsculas o largos, `==` entre cadenas, ternario anidado sin paréntesis, división por cero, `NaN`, función con argumentos de menos): nunca una excepción; el resultado es un número o el valor supuesto con aviso (Task 3).
2. **Textura de otro tamaño que `texture_width/height`**, geometría sin tamaño, cubo de tamaño 0, hueso con `parent` inexistente o en ciclo, UV fuera de la textura: se dibuja lo que se puede, con aviso, sin colgarse (Tasks 5 y 12).
3. **Controladores con transiciones inmediatas en ciclo** (A→B→A en el mismo fotograma) y animaciones con `animation_length` 0, un solo keyframe, keyframes desordenados o `anim_time_update` negativo o `NaN`: tope de transiciones por fotograma con aviso, sin bucle infinito (Tasks 6 y 7).
4. **Escenario fuera de rango** (`fps` 0 o 1000, `hasta_tick` enorme, eventos desordenados o con tick negativo, tipo de evento desconocido): error claro con código 1 o aviso, nunca memoria sin tope (Tasks 10 y 13).
5. **Packs con definiciones repetidas o rotas en varias fuentes** (el mismo id de criatura en dos packs del mundo, JSON roto en un pack, entidad sin geometría, `.ogg` ausente): la lista sale completa, gana el pack de mayor prioridad y lo roto es un aviso con su pack (Task 11).

---

## Contratos compartidos (los fijan las Tasks 2, 5 y 9–11; los dos tracks los usan sin esperar)

Estos nombres son fijos para que dos implementadores trabajen en paralelo; cada tarea los reproduce en su bloque **Interfaces**.

- **Avisos y supuestos**: el motor y el renderizador reciben `avisos = {aviso(texto: string): void, supuesto(texto: string): void}`. Se usa `crearInforme()` de `tools/simulador/revisor/informe.js` (ya isomórfico) y se lee con `informe.resultado().avisos` / `.supuestos`; no se crea otra clase.
- **`Supuestos`** (Task 2): objeto plano `{golpe_ticks, latencia_propiedades_ms, latencia_eventos_ms, fps, reinicio_anim_time_en_estado, blend, ground_speed, camara_rotacion, camara_distancia, semilla_random, umbral_alfa}`.
- **`Pose`** (salida del motor, entrada del renderizador): `{huesos: {[nombreMinus: string]: {rot: [x,y,z] /*grados*/, pos: [x,y,z] /*unidades de modelo*/, esc: [x,y,z]}}, visibilidad: {[nombreMinus]: boolean}}`. Los nombres de hueso van en minúsculas. Un hueso ausente en `huesos` es la identidad; uno ausente en `visibilidad` es visible.
- **`Aspecto`** (qué dibujar; salida del render controller): `{geometria: string /*id de geometría*/, textura: string /*ruta sin extensión*/, material: string, uvAnim: {desp: [u,v], esc: [su,sv]} | null, tinte: [r,g,b,a] | null /*0..1*/}`.
- **`PaqueteCriatura`** (JSON puro, lo construye Node en la Task 11 y lo consume el motor; la Task 9 lo usa con paquetes hechos a mano):
  ```
  {id, tipo: 'entidad'|'attachable', addon, pack,
   descripcion: {geometria: {corto: id}, texturas: {corto: ruta}, materiales: {corto: nombre},
                 animaciones: {corto: idAnimacion}, render_controllers: [{id, condicion?}],
                 scripts: {initialize: string[], pre_animation: string[], animate: [{nombre, condicion?}]},
                 propiedades: {[clave]: {tipo, defecto}}},
   geometrias: {[id]: <def Bedrock>}, animaciones: {[id]: <def>}, controladores: {[id]: <def>}, renderControllers: {[id]: <def>},
   sonidos: {[idSonido]: {archivos: string[], duraciones_s: (number|null)[]}},
   texturas: {[ruta]: {ancho, alto}}, duracionesFijas: [{valor, forma, query}],
   rig: PaqueteCriatura | null, avisos: string[]}
  ```
- **`Evento`** (línea de eventos; la alimentan el escenario y, en el Plan 3, los scripts reales): `{tick: number /*entero ≥ 0*/, tipo: string, ...campos}`. Tipos de este plan: `propiedad {clave, valor}`, `golpe {duracion_ticks?}`, `equipar {objeto?}`, `sonido {id}`, `camara {plano, duracion_ticks?}`, `animacion {nombre, controlador?, blendOutTime?, stopExpression?}`, `variable {clave, valor}`. Opcionalmente `origen: 'escenario'|'script'`.
- **`Traza`**: ver Task 10; `ejecutarAnimacion` (Task 13) la completa con `png` y `avisos`.

## Pistas paralelas (dos worktrees; el controlador lanza dos implementadores)

| Pista | Tareas | Archivos que toca (sin solaparse con la otra) |
|---|---|---|
| **A: motor** | 2 → 3 → 4 → 6 → 7 → 8 → 9 → 10 | `tools/simulador/animacion/*.js`, `tests/sim_anim_*.test.js`, `tests/helpers/paquetes_animacion.mjs` |
| **B: datos y dibujo** | 1 → 5 → 11 → 12 | `tools/simulador/packs/{tga.js,imagen.mjs,png_rgba.mjs}`, `tools/simulador/revisor/texturas.mjs`, `tools/simulador/dibujo/*.js`, `tools/simulador/animacion/{fuentes_criaturas,paquete}.mjs`, `tests/sim_dib_*.test.js`, `tests/sim_packs_*.test.js`, `tests/helpers/geometrias_prueba.mjs` |

- La pista A no importa nada de B ni al revés: se hablan solo por los **Contratos compartidos** (cada pista prueba con datos hechos a mano). Los números de tarea saltan de pista a pista a propósito (la 5 y la 6 son de pistas distintas).
- **Punto de fusión 1** (tras acabar A y B): `git merge` de las dos ramas; los únicos archivos tocados por ambas son `tools/simulador/README.md` y `tools/simulador/DIFERENCIAS.md` (cada pista añade sus propias secciones: A "Motor de animación", B "Criaturas y dibujo"); si hay conflicto se conservan las dos. `npm test` en verde antes de seguir.
- **Secuencial tras la fusión**: Task 13 (CLI y traza con PNG, une las dos pistas) → Task 14 (servidor y pestaña) → Task 15 (aceptación y documentación final).

## Estructura de archivos

| Archivo | Responsabilidad |
|---|---|
| `packs/tga.js` (nuevo, B) | Lector de TGA a RGBA (isomórfico). |
| `packs/imagen.mjs` (nuevo, B) | `decodificarImagen`: PNG o TGA a RGBA, un solo punto de entrada. |
| `animacion/supuestos.js` (A) | Supuestos por defecto, validación, descripción para el panel. |
| `animacion/molang.js` (A) | Analizador y evaluador Molang (sobre `tokenizarMolang`). |
| `animacion/consultas.js` (A) | Registro extensible de queries y del contexto del juego. |
| `animacion/clip.js` (A) | Muestreo de un clip de animación. |
| `animacion/controlador.js` (A) | Máquina de estados de un controlador de animación. |
| `animacion/render_controller.js` (A) | Geometría, textura, material, `part_visibility`, `uv_anim`, tinte. |
| `animacion/entidad.js` (A) | Instancia de entidad/attachable: scripts, `animate`, composición de la pose. |
| `animacion/linea_tiempo.js` (A) | Línea de tiempo determinista servidor/cliente y traza. |
| `dibujo/geometria.js` (B) | Carga de geometrías Bedrock (formatos antiguo y nuevo) a una forma plana. |
| `dibujo/malla.js` (B) | Geometría + `Pose` → caras (quads) en el espacio. |
| `dibujo/rasterizador.js` (B) | Cámara, rasterizado por software y búfer RGBA. |
| `animacion/fuentes_criaturas.mjs`, `animacion/paquete.mjs` (B, Node) | Fuentes, lista de criaturas y construcción del `PaqueteCriatura`. |
| `animacion/escenario_animacion.mjs`, `animacion/ejecutar.mjs`, `animacion/cli.mjs` (Node) | Escenarios con campo `animacion`, ejecución con PNG, CLI `npm run animar`. |
| `servidor.mjs` (modifica), `web/animaciones_modelo.js`, `web/animaciones.js`, `web/index.html` (modifica) | Endpoints de recursos y pestaña "Animaciones". |

---

### Task 1: Lector de TGA, `decodificarImagen` y máscara de alfa (pista B)

Resuelve las dos peticiones de la revisión final del Plan 1: el revisor salta los `.tga` con aviso, y `resumenAlfa` comprueba cada píxel contra cada región.

**Files:**
- Create: `tools/simulador/packs/tga.js`, `tools/simulador/packs/imagen.mjs`
- Modify: `tools/simulador/packs/png_rgba.mjs` (`resumenAlfa` con máscara), `tools/simulador/revisor/texturas.mjs` (analiza `.tga`), `tests/helpers/packs_prueba.mjs` (añade `tgaConAlfa`)
- Test: `tests/sim_packs_tga.test.js`

**Interfaces:**
- Consumes: `decodificarPng`, `PngNoAnalizable`, `resumenAlfa` (`packs/png_rgba.mjs`); `medirImagen(bytes)` (`render/imagen.js`).
- Produces:
  - `class TgaNoAnalizable extends Error` y `decodificarTga(bytes: Uint8Array, {maxLado = 4096} = {}): {ancho: number, alto: number, rgba: Uint8Array}` (`packs/tga.js`); `medirTga(bytes): {ancho, alto} | undefined`.
  - `decodificarImagen(bytes: Uint8Array, nombre: string, {maxLado?}): {ancho, alto, rgba}` (`packs/imagen.mjs`): elige PNG o TGA por la extensión de `nombre` (y por la firma PNG si la extensión miente); lanza `PngNoAnalizable` o `TgaNoAnalizable`.
  - `mascaraRegiones(ancho: number, alto: number, regiones: {x,y,w,h}[]): Uint8Array` (1 = dentro de la unión), exportada de `png_rgba.mjs`; `resumenAlfa` conserva su firma y su resultado.
  - `tgaConAlfa(ancho, alto, pixel: (x, y) => [r,g,b,a], {rle = false, origenArriba = false}): Uint8Array` (helper de prueba, 32 bits).

- [ ] **Step 1: Escribir las pruebas (fallan).** En `tests/sim_packs_tga.test.js`:
  - `decodificarTga` de un TGA 32 bits sin compresión de 2×2 con origen abajo → `rgba` en orden RGBA y filas de arriba abajo (la fila 0 del resultado es la de arriba de la imagen); lo mismo con `origenArriba: true` y con `rle: true`.
  - TGA 24 bits (sin alfa) → alfa 255; TGA de 8 bits con paleta o de 16 bits → `TgaNoAnalizable` con mensaje que nombra el tipo; cabecera truncada o `ancho*alto` por encima de `maxLado²` → `TgaNoAnalizable` (nunca un búfer enorme ni una excepción de tipo).
  - `medirTga` devuelve `{ancho, alto}` sin decodificar; basura → `undefined`.
  - `decodificarImagen(png, 'a.png')` y `decodificarImagen(tga, 'a.tga')` devuelven el mismo `rgba` para la misma imagen; un PNG con nombre `.tga` se decodifica como PNG.
  - `mascaraRegiones(4, 4, [{x:0,y:0,w:2,h:2},{x:1,y:1,w:2,h:2}])` marca 7 píxeles (unión sin contar el solapado dos veces); regiones fuera de la imagen o con tamaño negativo se recortan sin excepción.
  - `resumenAlfa(img, regiones)` da el mismo resultado que antes en una imagen aleatoria con semilla fija y 50 regiones solapadas (compararlo con una implementación ingenua escrita en la propia prueba), y una imagen de 2048×2048 con 200 regiones se resume en menos de 1 s.
  - Revisor: un pack con una textura `.tga` con píxeles semitransparentes y material `entity_alphatest` produce el mismo hallazgo de material/alfa que con PNG, y ya no sale el aviso `textura_no_png` para ese archivo; una `.tga` de paleta sigue saliendo como aviso "no analizable" con su pack y archivo.

- [ ] **Step 2: Ejecutar y ver el fallo.** Run: `node --test tests/sim_packs_tga.test.js` → FAIL (módulos inexistentes).

- [ ] **Step 3: Implementar `decodificarTga`, `medirTga`, `decodificarImagen`, `mascaraRegiones` y la nueva `resumenAlfa`.** TGA: tipos 2 (color real) y 10 (color real con RLE), 24 o 32 bits, bit de origen (bit 5 del byte 17) y campo de ID; orden de bytes BGR(A) a RGBA; el resto de tipos → `TgaNoAnalizable`. `resumenAlfa` construye `mascaraRegiones` una vez y recorre la imagen una sola vez.

- [ ] **Step 4: Usar `decodificarImagen` y `medirTga` en `revisor/texturas.mjs`** donde hoy se rechaza lo que no es PNG (`textura_no_png`): medir con `medirImagen` o `medirTga` según la extensión y decodificar con `decodificarImagen`; solo `.jpg/.jpeg` y lo no analizable siguen siendo aviso.

- [ ] **Step 5: Ejecutar.** Run: `node --test tests/sim_packs_tga.test.js tests/sim_revisor_texturas.test.js` → PASS; luego ejecutar `node tools/simulador/revisor/cli.mjs --mundo <mundo de pruebas> --solo texturas --json` si la raíz externa existe y comprobar que `avisosAgrupados` ya no contiene `textura_no_png` para los 17 TGA (solo lectura).

- [ ] **Step 6: Documentar y commitear.** En `README.md` (sección "Revisor de packs") y `DIFERENCIAS.md`: el revisor lee TGA de 24/32 bits (sin y con RLE); paletas y 16 bits son aviso. Commit: `git add tools/simulador/packs tools/simulador/revisor/texturas.mjs tests && git commit -m "Revisor: lector de TGA y máscara de alfa por unión de regiones" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

---

### Task 2: Supuestos del motor y ayudantes de prueba (pista A)

**Files:**
- Create: `tools/simulador/animacion/supuestos.js`, `tests/helpers/paquetes_animacion.mjs`
- Test: `tests/sim_anim_supuestos.test.js`

**Interfaces:**
- Consumes: `crearInforme()` de `revisor/informe.js` (como `avisos`).
- Produces (`animacion/supuestos.js`):
  - `SUPUESTOS_POR_DEFECTO` (congelado): `{golpe_ticks: 6, latencia_propiedades_ms: 100, latencia_eventos_ms: 0, fps: 60, reinicio_anim_time_en_estado: true, blend: 'lineal', ground_speed: 0, camara_rotacion: [0, 0], camara_distancia: 4, semilla_random: 1, umbral_alfa: 0.5}`.
  - `combinarSupuestos(cambios: object | undefined, avisos): Supuestos`: copia los valores válidos sobre los defectos; clave desconocida → `avisos.aviso` y se ignora; valor fuera de rango o de tipo → aviso y se queda el defecto. Rangos: `golpe_ticks` 1–100 entero; `latencia_*_ms` 0–500; `fps` 1–240 entero; `blend` solo `'lineal'`; `camara_rotacion` `[pitch, yaw]` grados; `umbral_alfa` 0–1.
  - `describirSupuestos(s: Supuestos): {clave, valor, defecto, fuente, descripcion, min?, max?, cambiado: boolean}[]` (alimenta el panel y la traza; la `fuente` de `golpe_ticks` dice "suposición de la investigación del cliente (spec §6); el valor del addon se muestra al lado").
- Produces (`tests/helpers/paquetes_animacion.mjs`): `paqueteMinimo(extra = {}): PaqueteCriatura` (entidad con un hueso `cuerpo`, sin animaciones, avisos vacíos; `extra` se mezcla superficialmente) y `clipGirar(id, longitud_s, grados): object` (animación que gira `cuerpo` en Y), para que todas las pruebas del motor construyan sus datos igual.

- [ ] **Step 1: Pruebas (fallan).** `combinarSupuestos(undefined)` es igual a `SUPUESTOS_POR_DEFECTO` pero no es el mismo objeto; `{fps: 30, golpe_ticks: 4}` se aplica; `{fps: 0}` y `{fps: 1000}` dejan 60 y producen un aviso que nombra `fps`; `{latencia_propiedades_ms: 'x'}` aviso; `{inventada: 1}` aviso "supuesto desconocido: inventada"; `describirSupuestos` marca `cambiado: true` solo en lo modificado y todas las entradas tienen `fuente` no vacía; `SUPUESTOS_POR_DEFECTO.golpe_ticks === 6`, `.latencia_propiedades_ms === 100`, `.fps === 60`.
- [ ] **Step 2:** `node --test tests/sim_anim_supuestos.test.js` → FAIL.
- [ ] **Step 3: Implementar** `supuestos.js` y los helpers.
- [ ] **Step 4:** el mismo comando → PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** `README.md`: sección nueva "Motor de animación" con la tabla de supuestos (clave, defecto, rango, fuente) y la nota "Calibración" del spec §6 (una medición en el juego ajusta el supuesto y se guarda en el escenario con su origen). `git commit -m "Motor de animación: supuestos por defecto y ayudantes de prueba" …`.

---

### Task 3: Evaluador Molang (pista A)

**Files:**
- Create: `tools/simulador/animacion/molang.js`
- Test: `tests/sim_anim_molang.test.js`

**Interfaces:**
- Consumes: `tokenizarMolang(texto)` (`packs/molang_lexico.js`; tokens `{tipo: 'numero'|'texto'|'nombre'|'op', valor, pos}`, `query.`→`q.`, `variable.`→`v.`, `temp.`→`t.`, `context.`→`c.`); `avisos`.
- Produces:
  - `compilarMolang(texto: string, avisos): Expresion` (con caché por texto dentro del módulo; un texto con error de sintaxis compila a una expresión que evalúa a 0 y avisa una vez: `Molang no analizable: <texto recortado a 80>`).
  - `evaluar(expr: Expresion, ctx: ContextoMolang): number | string`.
  - `ContextoMolang = {v: Map, t: Map, consulta(nombre: string, args: (number|string)[]): number|string|undefined, contexto(nombre): number|string|undefined, avisos, aleatorio(): number}`; `consulta` devuelve `undefined` cuando la query no existe (la Task 4 la implementa).
  - `crearAleatorio(semilla: number): () => number` (xorshift32 determinista, en [0,1)).
  - `FUNCIONES_MATH: Record<string, (...n:number[]) => number>` con las 20 del inventario más `ceil`, `trunc`, `random`, `pi`, `sign`, `copy_sign`, `die_roll`/`die_roll_integer` (estas dos → aviso y 0).

- [ ] **Step 1: Pruebas (fallan).** Con un `ctx` de prueba (`consulta` que sabe `q.x`=3) comprobar exactamente:
  - Aritmética y precedencia: `1 + 2 * 3` = 7; `-(2) + 5` = 3; `10 / 4` = 2.5; `7 / 0` = 0 con aviso "división por cero"; comparaciones y lógicos devuelven 1/0; `!0` = 1; `a ?? b` toma `b` solo si `a` no está definida (variable `v.no_existe ?? 5` = 5); ternario `1 ? 2 : 3` y anidado `0 ? 1 : 0 ? 2 : 3` = 3; `1 ? 2` (sin `:`) = 2 si cierto y 0 si falso.
  - Trigonometría en **grados**: `math.sin(90)` = 1, `math.cos(180)` = −1, `math.atan2(1, 1)` = 45 (±1e-9); `math.clamp(5, 0, 1)` = 1; `math.lerp(0, 10, 0.25)` = 2.5; `math.hermite_blend(0.5)` = 0.5; `math.mod(7, 3)` = 1; `math.min_angle(190)` = −170; `math.lerprotate(350, 10, 0.5)` = 0 (módulo 360); `math.round(2.5)` = 3; `math.floor`, `math.pow`, `math.exp`, `math.sqrt`, `math.abs` básicas.
  - Variables: `v.a = 2; v.a * 3` = 6 y deja `v.a` en `ctx.v`; `t.x = 1; t.x + 1` = 2 y **`t.` no sobrevive** a la siguiente `evaluar` (se limpia por evaluación de nivel superior); `return 4; 9` = 4; `v.a = 1; v.a == 1 ? 7 : 8` = 7; asignación compuesta con `;` final (`'v.a = 1;'`) no es error.
  - Cadenas: `q.nombre == 'abc'` con la consulta devolviendo `'abc'` = 1; `'a' == 'b'` = 0; una cadena en aritmética es 0 con aviso.
  - Alias largos y mayúsculas: `Query.X + Variable.Y` equivale a `q.x + v.y`.
  - `random` determinista: dos contextos con la misma semilla dan la misma secuencia; `crearAleatorio(1)()` en [0,1).
  - **Desconocidos**: `q.no_existe` (la consulta devuelve `undefined`) = 0 y un aviso `query desconocida: q.no_existe; supuesto 0` (una sola vez aunque se evalúe 100 veces); `math.inventada(1)` = 0 y aviso `función Molang desconocida: math.inventada`; `v.a->v.b` (flecha) = 0 con aviso `no soportado: ->`; `loop(3, {…})` y `for_each(…)` = 0 con aviso `no soportado`; `v.arr[0]` = 0 con aviso; `math.sin()` sin argumentos = 0 con aviso; `'1 +'` (sintaxis rota) = 0 con el aviso de `compilarMolang`.
  - **Rendimiento**: evaluar 100 000 veces una expresión de 20 operadores ya compilada tarda menos de 1 s.
- [ ] **Step 2:** `node --test tests/sim_anim_molang.test.js` → FAIL.
- [ ] **Step 3: Implementar** un analizador de descenso recursivo sobre los tokens (niveles: `;`/`return`/asignación, ternario, `??`, `||`, `&&`, igualdad, comparación, `+ -`, `* /`, unarios, llamada/acceso) que produce un árbol; el evaluador lo recorre sin recursión por cadena. Ninguna ruta lanza: cualquier error interno se captura en `evaluar` y se convierte en 0 con aviso.
- [ ] **Step 4:** PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** `DIFERENCIAS.md`, sección "Molang": subconjunto soportado (lista de operadores y las 20+ funciones), grados, `t.` por evaluación, y lo que no está (`->`, `loop`, `for_each`, arrays, structs) con "aviso y 0". `git commit -m "Motor de animación: evaluador Molang" …`.

---

### Task 4: Queries y contexto del juego (pista A)

**Files:**
- Create: `tools/simulador/animacion/consultas.js`
- Test: `tests/sim_anim_consultas.test.js`

**Interfaces:**
- Consumes: `ContextoMolang` (Task 3), `Supuestos` (Task 2).
- Produces:
  - `crearEstadoCliente({supuestos, propiedades: object, variante?: number, vista: 'tercera'|'primera', variables?: object, avisos}): EstadoCliente`: `{t_s: number /*reloj del cliente*/, dt_s, vida_s /*desde que existe la entidad en este cliente*/, propiedades: Map, variante, vista, golpe: {inicio_s: number|null}, cooldowns: Map, camara: {pitch, yaw, distancia}, animTime(): number, hijos...}`.
  - `crearContexto(estado: EstadoCliente, {v, t, animTime?, avisos, aleatorio}): ContextoMolang`: su `consulta(nombre, args)` resuelve el registro `CONSULTAS` y su `contexto(nombre)` resuelve `c.owning_entity` (0), `c.is_first_person` (1 si `vista === 'primera'`), `c.item_slot` (0).
  - `CONSULTAS: Record<string, (estado, args, extra) => number|string>` con, como mínimo, las 34 del inventario: `property(clave)` (valor de `estado.propiedades`; booleano → 1/0; si falta → aviso `propiedad no definida: <clave>` y 0), `delta_time`, `life_time`, `time_stamp` (ticks del cliente), `anim_time` (tiempo de la animación/estado en evaluación, de `extra.animTime`), `variant`, `ground_speed` (supuesto), `modified_move_speed` y `modified_distance_moved` (0), `camera_rotation(i)` (supuesto), `rotation_to_camera(i)`, `distance_from_camera` (supuesto `camara_distancia`), `cooldown_time_remaining(nombre)` (desde `golpe`/`equipar`), `all_animations_finished`/`any_animation_finished` (los resuelve el controlador vía `extra`), `is_alive` 1, `is_on_ground` 1, `is_item_equipped`, `is_item_name_any(...)` (según `equipar`), `item_slot_to_bone_name(slot)` (`'rightitem'`/`'leftitem'` según slot 0/1), `frame_alpha` 1, `health` 20, y el resto del inventario (`swell_amount`, `is_powered`, `is_enchanted`, `target_x_rotation`, `target_y_rotation`, `body_y_rotation`, `head_x_rotation`, `position`, `has_target`, `main_hand_item_use_duration`, `main_hand_item_max_duration`, `ticks_since_last_kinetic_weapon_hit`) con un valor supuesto fijo **y** un aviso agrupado que lo nombra la primera vez que se usa (nunca silenciosos).
  - `variablesDelMotor(estado: EstadoCliente): object`: lo que el juego rellena antes de evaluar los scripts: `v.attack_time` (0 fuera del golpe; durante el golpe `(t - inicio_s) / (golpe_ticks / 20)` lineal de 0 a 1 y luego vuelve a 0), `v.is_first_person`, `v.is_in_water` 0, `v.is_sneaking` 0, `v.is_sprinting` 0; las no soportadas no se inventan.

- [ ] **Step 1: Pruebas (fallan).** Con `golpe_ticks` 6 (0,3 s) y un golpe en `inicio_s = 1`: `attack_time` = 0 en t=0,9; 0,5 en t=1,15 (±1e-9); 1 al terminar justo en t=1,3; 0 en t=1,31. Con `golpe_ticks` 12 el medio está en t=1,3. `q.property('a:b')` devuelve el valor guardado; booleano `true` → 1; propiedad ausente → 0 y aviso con el nombre; `q.property('a:b') == 2` con valor 2 → 1. `q.life_time` = `vida_s` y no `t_s`. `q.camera_rotation(0)` y `(1)` salen de `camara_rotacion` del supuesto. `q.cooldown_time_remaining('x')` > 0 justo tras un `golpe` y 0 después. `q.rotation_to_camera(1)` coherente con la rotación de cámara dada. Cada una de las 34 queries del inventario está registrada (`Object.keys(CONSULTAS)` las contiene) y, evaluada con un estado por defecto, devuelve un número finito. Una query fuera del registro sigue siendo `undefined` (la rama de aviso es la de la Task 3). `c.is_first_person` es 1 solo en vista primera.
- [ ] **Step 2:** `node --test tests/sim_anim_consultas.test.js` → FAIL.
- [ ] **Step 3: Implementar** `consultas.js` (sin acceso a `window`/`process`).
- [ ] **Step 4:** PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** `DIFERENCIAS.md`: tabla de queries con tres columnas (query, de dónde sale su valor, si es supuesto). `git commit -m "Motor de animación: queries y variables del motor" …`.

---

### Task 5: Carga de geometrías Bedrock (pista B)

**Files:**
- Create: `tools/simulador/dibujo/geometria.js`, `tests/helpers/geometrias_prueba.mjs`
- Test: `tests/sim_dib_geometria.test.js`

**Interfaces:**
- Consumes: JSON ya parseado de una geometría (el caller usa `parsearJsonBedrock`); `avisos`.
- Produces (`dibujo/geometria.js`):
  - `cargarGeometria(documento: object, id: string, avisos): Geometria | null`: acepta el formato nuevo (`minecraft:geometry[]` con `description.identifier`, `texture_width/height`) y el antiguo (`geometry.<id>` en la raíz con `texturewidth/textureheight`, `"geometry.a:geometry.b"` con herencia por `:`); `null` + aviso si el id no está.
  - `Geometria = {id, anchoTextura, altoTextura, huesos: Hueso[], orden: string[] /*nombres en minúsculas, padres antes que hijos*/}`; `Hueso = {nombre /*minúsculas*/, original, padre: string|null, pivote: [x,y,z], rotacion: [x,y,z], cubos: Cubo[], espejo: boolean, inflar: number, nunca_dibujar: boolean}`; `Cubo = {origen: [x,y,z], tamano: [w,h,d], pivote: [x,y,z], rotacion: [x,y,z], inflar: number, espejo: boolean, uv: {tipo: 'caja', u, v} | {tipo: 'caras', caras: {norte?, sur?, este?, oeste?, arriba?, abajo?: {u, v, ancho, alto}}}}`.
  - `CARACTERISTICAS_SOPORTADAS`: lista de las funciones del spec §8C; `cargarGeometria` emite un aviso por característica fuera de la lista **una sola vez por geometría**: `poly_mesh`, `texture_meshes`, `locators` (informativo: se ignoran), `binding` en huesos (lo resuelve la Task 9, aquí solo se conserva el texto), y cualquier clave de cubo desconocida.
  - Casos tolerados con aviso, sin excepción: hueso con `parent` inexistente (se cuelga de la raíz), ciclo de `parent` (se corta), cubo con tamaño 0 en un eje (se conserva, caras degeneradas), `texture_width` ausente (se asume 64×64 con aviso), nombres de hueso repetidos (gana el primero).
- Produces (`tests/helpers/geometrias_prueba.mjs`): `geoCubo(id, {tam = [4,4,4], uv = 'caja'|'caras', espejo, inflar}): object` y `geoBrazo(id): object` (dos huesos padre/hijo con rotación).

- [ ] **Step 1: Pruebas (fallan).** Formato nuevo y antiguo del mismo cubo producen la misma `Geometria`; herencia `"geometry.hijo:geometry.padre"` añade los huesos del padre; `orden` pone padres antes que hijos aunque el JSON los traiga al revés; nombres se normalizan a minúsculas conservando `original`; UV por caja `[0,0]` → `{tipo:'caja', u:0, v:0}` y UV por cara `{north:{uv:[8,8], uv_size:[4,4]}}` → `caras.norte = {u:8,v:8,ancho:4,alto:4}`; `inflate` y `mirror` del hueso y del cubo; `poly_mesh` → un aviso `geometría <id>: poly_mesh no soportado` y el hueso se dibuja sin esa parte; ciclo `a→b→a` no cuelga y avisa; id inexistente → `null` + aviso; `texture_width` ausente → 64×64 + aviso.
- [ ] **Step 2:** `node --test tests/sim_dib_geometria.test.js` → FAIL.
- [ ] **Step 3: Implementar** `geometria.js` (puro, sin imports de Node).
- [ ] **Step 4:** PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** `DIFERENCIAS.md`, sección "Dibujo": lista de funciones de geometría soportadas (spec §8C) y avisos por el resto, con la cifra del inventario (`poly_mesh` 0 en los packs reales; `texture_meshes` 4 en Venue). Tras el commit queda también una sección "Criaturas y dibujo" en `README.md` (la crea esta tarea; la pista A tiene la suya). `git commit -m "Dibujo: carga de geometrías Bedrock con avisos de lo no soportado" …`.

---

### Task 6: Clip de animación (pista A)

**Files:**
- Create: `tools/simulador/animacion/clip.js`
- Test: `tests/sim_anim_clip.test.js`

**Interfaces:**
- Consumes: `compilarMolang`, `evaluar`, `ContextoMolang` (Task 3); definiciones de `animaciones[id]` como en `PaqueteCriatura`.
- Produces:
  - `crearClip(id: string, def: object, avisos): Clip` (compila las expresiones una vez).
  - `muestrearClip(clip: Clip, tiempo_s: number, ctx: ContextoMolang): {huesos: {[nombreMinus]: {rot?: [x,y,z], pos?: [x,y,z], esc?: [x,y,z]}}, longitud_s: number, terminado: boolean, tiempoLocal_s: number}`: el `tiempo_s` es el reloj propio del clip (el `anim_time` ya resuelto por el llamador); aplica `loop` (`true` módulo la longitud, `false` termina y mantiene el último fotograma como `terminado: true`, `'hold_on_last_frame'` se queda en el último), `animation_length` (si falta, la última clave de cualquier hueso), `start_delay`/`loop_delay`, interpolación **lineal**, **catmullrom** (cuatro puntos, extremos repetidos) y **step** por clave (`lerp_mode`), claves `pre`/`post` (salto en una clave: antes de la clave se usa `pre`, desde ella `post`), valores como números o expresiones Molang, `relative_to` (se conserva en la salida de la clave como `relativoA` para la Task 9; sin soporte propio → aviso si no es `entity`).
  - `eventosEntre(clip: Clip, desde_s: number, hasta_s: number, ctx): {tipo: 'sonido'|'particula'|'timeline', t_s: number, id?: string, localizador?: string, expresiones?: string[]}[]`: los `sound_effects`, `particle_effects` y `timeline` cuyo instante cae en `(desde_s, hasta_s]` considerando el bucle (un clip en bucle repite sus eventos en cada vuelta); `timeline` evalúa sus expresiones con `ctx` al dispararse.
  - `tiempoDeClip(def, animTimeUpdate: string|undefined, estado: {tiempo_s, dt_s}, ctx): number`: resuelve `anim_time_update` (expresión Molang que da el nuevo tiempo del clip; sin ella avanza `dt_s`); un resultado `NaN`, infinito o negativo se trata como 0 con aviso.

- [ ] **Step 1: Pruebas (fallan).** Con un clip `rotation` `[0,0,0]` en 0 s y `[0,90,0]` en 1 s, `loop: false`: en 0,5 s → `[0,45,0]`; en 2 s → `[0,90,0]` con `terminado: true`; con `loop: true` y tiempo 1,5 → `[0,45,0]`; con `'hold_on_last_frame'` en 5 s → `[0,90,0]`, `terminado: false` (no termina, se queda); `step` en 0,99 → valor de la clave anterior; `catmullrom` con cuatro claves 0, 1, 1, 0 pasa por 1 entre las dos centrales y su valor en 0,5 entre las claves 1 y 2 difiere del lineal; `pre`/`post` con salto en 0,5: en 0,49 devuelve `pre` y en 0,5 `post`; expresiones: `"math.sin(q.anim_time * 90) * 10"` con `ctx.consulta('anim_time')` = 1 → 10; clave `"0.0": [0,0,0]` (cadena) se ordena numéricamente (`"0.5"` entre `"0.25"` y `"1.0"`, no por texto); `start_delay` `"0.5"` hace que antes de 0,5 s la salida sea la pose de t=0. `eventosEntre` de un clip con sonido en 0,5: `(0.4, 0.6]` lo da una vez, `(0.5, 0.6]` no (intervalo abierto por la izquierda), y con bucle de longitud 1 aparece de nuevo en `(1.4, 1.6]`; `particle_effects` entrega `localizador`; `timeline` con `["v.x = 1"]` ejecuta la asignación en `ctx.v`. `tiempoDeClip` con `anim_time_update` `"q.anim_time + q.delta_time * 2"` avanza al doble; con `"0/0"` o `"-5"` devuelve 0 y avisa. Casos límite sin excepción ni bucle infinito: `animation_length: 0` con `loop: true`, una sola clave, claves desordenadas en el JSON, clip sin `bones`.
- [ ] **Step 2:** `node --test tests/sim_anim_clip.test.js` → FAIL.
- [ ] **Step 3: Implementar** `clip.js`.
- [ ] **Step 4:** PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** `DIFERENCIAS.md`: semántica de `loop`/`hold_on_last_frame`/`pre`-`post`, convención de catmullrom (puntos vecinos duplicados en los extremos), "`anim_time_update` inválido → 0 con aviso". `git commit -m "Motor de animación: muestreo de clips, eventos y anim_time_update" …`.

---

### Task 7: Controlador de animación (pista A)

**Files:**
- Create: `tools/simulador/animacion/controlador.js`
- Test: `tests/sim_anim_controlador.test.js`

**Interfaces:**
- Consumes: `compilarMolang`, `evaluar`; `Supuestos` (`reinicio_anim_time_en_estado`, `blend`).
- Produces:
  - `crearControlador(id: string, def: object, avisos): Controlador` (`def` con `initial_state`, `states`).
  - `avanzarControlador(c: Controlador, dt_s: number, ctx: ContextoMolang, supuestos: Supuestos): {estado: string, tiempoEnEstado_s: number, animaciones: {nombre: string, peso: number}[], variables: object, eventos: {tipo: 'entrada'|'salida'|'transicion', estado: string, desde?: string, t_s: number}[], todasTerminadas: boolean}`: evalúa las transiciones del estado actual **en orden** (la primera cuya expresión sea distinta de 0 gana), con tope de **8 transiciones por avance** (al llegar al tope deja de transicionar y avisa `controlador <id>: ciclo de transiciones inmediatas`), `blend_transition` como mapa `{tiempo: peso}` interpolado linealmente (supuesto `blend: 'lineal'`; el peso de salida es el complemento) o número (duración con fundido lineal), `on_entry`/`on_exit` (expresiones Molang que se ejecutan al entrar y salir, con efecto en `ctx.v`), `variables` por estado (`{nombre: {input, remap_curve}}` con `input` Molang y `remap_curve` lineal por tramos), `animations` del estado como cadenas o `{nombre: expr de peso}`, y `q.anim_time` = tiempo en el estado (si `reinicio_anim_time_en_estado` es `true`).
  - `reiniciarControlador(c): void`.

- [ ] **Step 1: Pruebas (fallan).** Controlador de dos estados `idle → walk` con transición `"q.ground_speed > 0.1"`: sin velocidad se queda en `idle`; con velocidad pasa a `walk` y reinicia `tiempoEnEstado_s` a 0; la misma condición cierta de nuevo (mismo valor) **no** reinicia el estado en el que ya está; con `blend_transition: 0.5`, a 0,25 s de la transición `animaciones` trae `idle` con peso 0,5 y `walk` con peso 0,5, y a 0,5 s solo `walk` con peso 1; `blend_transition: {"0.0": 1.0, "0.5": 0.0}` es equivalente; `on_entry: ["v.x = 5"]` deja `ctx.v.get('x') === 5` al entrar y `on_exit` al salir; transición A→B→A inmediata (ambas condiciones `1`) produce exactamente 8 transiciones en el avance, un aviso y no cuelga; animación con peso por expresión `{"giro": "q.anim_time < 1"}` pesa 0 pasado 1 s; `todasTerminadas` se calcula con los clips (el llamador pasa `ctx.todasTerminadas`) y habilita `q.all_animations_finished`; estado inicial inexistente → aviso y primer estado del mapa; transición a un estado que no existe → aviso y se ignora.
- [ ] **Step 2:** `node --test tests/sim_anim_controlador.test.js` → FAIL.
- [ ] **Step 3: Implementar** `controlador.js`.
- [ ] **Step 4:** PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** `DIFERENCIAS.md`: "semántica de mezcla: fundido lineal, supuesto; transiciones: primera que cumple; tope 8". `git commit -m "Motor de animación: controladores de animación con fundido y tope de transiciones" …`.

---

### Task 8: Render controllers (pista A)

**Files:**
- Create: `tools/simulador/animacion/render_controller.js`
- Test: `tests/sim_anim_render_controller.test.js`

**Interfaces:**
- Consumes: `PaqueteCriatura.descripcion` (`geometria`, `texturas`, `materiales`, `render_controllers`), `renderControllers[id]`; `compilarMolang`/`evaluar`.
- Produces:
  - `crearRenderControllers(paquete: PaqueteCriatura, avisos): RenderControllers`.
  - `resolverAspecto(rc: RenderControllers, ctx: ContextoMolang, avisos): {aspectos: Aspecto[], visibilidad: {[nombreMinus]: boolean}}` (un `Aspecto` por render controller cuya `condicion` del paquete sea cierta; el contrato `Aspecto` está arriba). Resuelve: `geometry: "Geometry.default"` contra `descripcion.geometria`, `textures: ["Texture.default"]` y `Array.<nombre>[<expr>]` (arrays de la sección `arrays` del render controller, índice truncado y acotado), `materials: [{"*": "Material.default"}]` (el primer patrón con comodín que coincida con el hueso; se devuelve el material del patrón `*`/primero), `part_visibility: [{"hueso*": "expr"}]` (comodín `*`, sin distinguir mayúsculas; cada hueso toma la última regla que lo cubre), `uv_anim: {offset: [expr, expr], scale: [expr, expr]}` → `uvAnim.desp`/`.esc`, `overlay_color: {r,g,b,a}` expresiones → `tinte` (0..1; sin `overlay_color` → `null`), y `is_hurt_color`, `on_fire_color`, `ignore_lighting`, `color` → aviso `render_controller <id>: <campo> no soportado` una vez.
  - Referencias que no se resuelven (geometría o textura inexistentes en la descripción) → aviso con el render controller y `Aspecto` con `geometria: ''` (no se dibuja).

- [ ] **Step 1: Pruebas (fallan).** Render controller con `geometry: "Geometry.default"`, `textures: ["Texture.default"]`, `materials: [{"*": "Material.default"}]` produce el `Aspecto` esperado con los ids de la descripción; `array` de texturas `Array.skins[q.variant]` con `q.variant` = 1 elige la segunda; índice 7 en un array de 2 se acota al último; condicion del `render_controllers` del paquete falsa → no aparece; `part_visibility: [{"*": 0}, {"cabeza": 1}]` deja visible solo `cabeza` (y `Cabeza` con otra capitalización); `uv_anim` con `offset: ["0", "q.life_time * 0.5"]` evalúa por fotograma; `overlay_color` con `a: "q.property('x:hit') * 0.5"` da un tinte con alfa 0,5 y sin él `null`; `on_fire_color` → un único aviso aunque se resuelva 100 veces; textura sin referencia → aviso y `geometria: ''`.
- [ ] **Step 2:** `node --test tests/sim_anim_render_controller.test.js` → FAIL.
- [ ] **Step 3: Implementar** `render_controller.js`.
- [ ] **Step 4:** PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** `DIFERENCIAS.md`: render controllers soportados/no soportados. `git commit -m "Motor de animación: render controllers" …`.

---

### Task 9: Entidad en ejecución: scripts, `animate` y composición de la pose (pista A)

**Files:**
- Create: `tools/simulador/animacion/entidad.js`
- Test: `tests/sim_anim_entidad.test.js`

**Interfaces:**
- Consumes: Tasks 2–4 y 6–8; `PaqueteCriatura`; `crearInforme`.
- Produces:
  - `crearEntidad({paquete: PaqueteCriatura, supuestos: Supuestos, propiedades?: object, variante?: number, vista?: 'tercera'|'primera', variables?: object, avisos}): Entidad` con `entidad.estado: EstadoCliente`, `entidad.v: Map`, y los métodos:
    - `entidad.inicializar(): void` (ejecuta `scripts.initialize` una vez).
    - `entidad.fotograma(t_s: number, dt_s: number, entrada: {propiedades: object, golpe: boolean, equipado: object|null, animacionesExtra: {nombre, ...}[]}): EstadoFotograma` con `EstadoFotograma = {pose: Pose, aspectos: Aspecto[], visibilidad: object, pistas: {id: string, tipo: 'animacion'|'estado', peso: number, tiempo_s: number, terminada: boolean}[], eventos: {tipo, t_s, id?, localizador?, expresiones?}[], observadas: {[expr]: number|string}}`.
    - `entidad.observar(expresiones: string[]): void` (cada fotograma evalúa esas expresiones con el contexto y las devuelve en `observadas`, para que el escenario siga `v.venue_…` sin código de addon).
  - Orden por fotograma, igual que el juego: variables del motor (`variablesDelMotor`) → `pre_animation` → `animate` (entradas cuyo `condicion` sea cierta; cada nombre se resuelve en `descripcion.animaciones` a un clip o a un controlador) → composición → render controllers.
  - Composición de la pose: cada hueso suma `rot`/`pos` (y multiplica `esc`) de las animaciones activas **ponderadas** por su peso (`blend_weight` del clip por expresión × peso del controlador); `override_previous_animation: true` descarta lo acumulado en ese hueso por animaciones anteriores; `relativoA: 'entity'` se trata como absoluto con aviso una vez. Si `paquete.rig` existe, se evalúa primero con su propia `Entidad` (variables del motor compartidas, `v.` propios) y sus huesos entran en la pose; los huesos del attachable cuyo nombre coincide con uno del rig se pegan a él (sus transformaciones se encadenan en el renderizador: la `Pose` lleva ambos con el prefijo `rig:` para los del rig, y el attachable declara su enlace con `enlaces: {[huesoAttachable]: 'rig:<hueso>'}` en la `Pose` extendida); un `binding` de hueso se evalúa (`q.item_slot_to_bone_name(c.item_slot)`) y si no resuelve a un hueso del rig → aviso y se dibuja sin enlace.
  - `entrada.animacionesExtra` (de eventos `animacion`, ver Task 10) se reproducen como pistas adicionales con peso 1, fundido de salida `blendOutTime` y parada por `stopExpression`; `controlador` presente → aviso `playAnimation con controller no soportado` y se reproduce el clip directamente.

- [ ] **Step 1: Pruebas (fallan).** Con paquetes hechos a mano (`paqueteMinimo`, `clipGirar`):
  - Entidad con `animate: ["giro"]` y clip de 1 s que gira 90° en Y: a t=0,5 la pose de `cuerpo` es `[0,45,0]`; con `animate: [{"giro": "q.property('x:on') == 1"}]` el clip no actúa hasta que la propiedad vale 1.
  - Dos clips que ambos giran el mismo hueso con pesos 1 y 1 suman; con `override_previous_animation` en el segundo solo cuenta el segundo; con `blend_weight` `0.5` la contribución es la mitad.
  - `scripts.pre_animation: ["v.t0 = q.life_time"]` y un clip que usa `v.t0` ven el valor; `scripts.initialize: ["v.n = 3"]` corre una sola vez (un `pre_animation` `v.n = v.n + 1` da 3+N tras N fotogramas, no se reinicia a 3).
  - Un controlador en `animate` aporta pistas `tipo: 'estado'` con su nombre de estado y pesos de fundido.
  - `entidad.observar(['v.x'])` devuelve `observadas['v.x']` por fotograma.
  - Attachable con rig: bone `rightitem` con `binding` que resuelve a `rightitem` del rig se enlaza (`enlaces`); un `binding` que no existe en el rig avisa y no se enlaza.
  - Una animación referenciada en `animate` que no existe en el paquete → aviso con el nombre y sin excepción; entidad sin `render_controllers` → `aspectos: []` y un aviso.
  - Determinismo: dos ejecuciones idénticas devuelven `EstadoFotograma` iguales (comparar con `deepStrictEqual`).
- [ ] **Step 2:** `node --test tests/sim_anim_entidad.test.js` → FAIL.
- [ ] **Step 3: Implementar** `entidad.js`; documentar en un comentario de cabecera el orden por fotograma.
- [ ] **Step 4:** PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** `DIFERENCIAS.md`: orden de evaluación, composición de pesos, "las `v.` del rig no se comparten con el attachable; solo las variables del motor" (supuesto). `git commit -m "Motor de animación: entidad en ejecución, scripts y composición de pose" …`.

---

### Task 10: Línea de tiempo determinista y traza (pista A)

**Files:**
- Create: `tools/simulador/animacion/linea_tiempo.js`
- Test: `tests/sim_anim_linea_tiempo.test.js`

**Interfaces:**
- Consumes: `crearEntidad` (Task 9), `Supuestos`, `Evento` (contrato).
- Produces:
  - `TICKS_POR_SEGUNDO = 20`; `MAX_TICKS = 12000` (10 min); `MAX_FOTOGRAMAS = 150000`.
  - `validarEventos(eventos: unknown, avisos): Evento[]`: ordena por `tick` (estable) y lanza `ErrorEscenario` (clase exportada, `extends Error`) con el campo y el índice para tick negativo/no entero, `tipo` desconocido, campos obligatorios ausentes (`propiedad` sin `clave`, `sonido` sin `id`, `animacion` sin `nombre`…); eventos con `tick` mayor que `hastaTick` → aviso y se descartan.
  - `registrarTipoEvento(tipo: string, {validar?(ev): string|undefined, servidor?(ev, ctxServidor): void, cliente?(ev, ctxCliente): void}): void`: punto de extensión para el Plan 3 (los eventos de los scripts reales entran por la misma lista `eventos` con `origen: 'script'`).
  - `simular({paquete, eventos, supuestos, clientes, hastaTick, observar, avisos}): Traza`, con `clientes: {nombre: string, entra_tick?: number /*0*/, latencia_propiedades_ms?: number /*del supuesto*/}[]` (por defecto un cliente `principal`), `hastaTick` entero 1..`MAX_TICKS` (fuera de rango → `ErrorEscenario`), y `supuestos.fps * hastaTick / 20 ≤ MAX_FOTOGRAMAS` (si no, `ErrorEscenario`).
  - `Traza = {version: 1, criatura: {id, tipo, addon, pack}, supuestos: {[clave]: {valor, defecto, fuente}}, hastaTick, fps, servidor: {eventos: Evento[]}, clientes: {nombre, entra_tick, latencia_propiedades_ms, pistas: {id, tipo, desde_s, hasta_s, pesos: [t_s, peso][] /*cada 50 ms*/}[], eventos: {t_s, tipo, id?, duracion_s?, archivo?, tick_servidor?, clave?, valor?, plano?, estado?, desde?}[], observaciones: {expr, muestras: [t_s, valor][] /*una por tick*/}[], fotogramas: EstadoFotograma | undefined /*solo con opciones.guardarFotogramas*/}[], resumen: {desfases: {sonido, animacion, t_sonido_s, t_inicio_animacion_s, desfase_s}[], cortes: {pista, hasta_s}[], avisos?: string[]}, avisos: string[], errores: string[]}`.
  - `simular` expone también `reproducirHasta(t_s: number, cliente?: string): EstadoFotograma` (para la página: el estado en un instante; recalcula desde 0 de forma determinista).

- [ ] **Step 1: Pruebas (fallan).** Con paquetes a mano:
  - **Tiempos**: servidor a 20 ticks/s y cliente a 60 fps: el evento `{tick: 20, tipo: 'sonido', id: 's'}` aparece en el cliente en `t_s = 1.0 + latencia_eventos_ms/1000` (supuesto 0 → 1.0); la `propiedad` en tick 20 llega al cliente a `1.0 + 0.1` con el supuesto por defecto, a `1.3` con `latencia_propiedades_ms: 300`, y el fotograma en que la entidad ve el valor es el primero con `t ≥ 1.1` (a 60 fps, `t = 66/60 = 1.1` exacto; a 30 fps, el siguiente).
  - **Golpe**: `{tick: 10, tipo: 'golpe'}` con `golpe_ticks` 6 → `observar: ['v.attack_time']` da 0 antes de 0,5 s, 0,5 en 0,65 s (±1/fps), 1 al terminar (0,8 s) y 0 después; con `golpe_ticks: 12` el medio está en 0,8 s (cambiar el supuesto cambia la fase).
  - **Controlador y reinicio**: un controlador `reposo → revelar` con `q.property('x:reveal') == 2` y un clip de 4 s; el mismo valor reenviado en otro evento (`propiedad` 2 de nuevo) no reinicia el estado (una sola pista `revelar`); la pista termina a 4,0 s y el estado de controlador sale a 4,15 s (`transicion` por `q.anim_time >= 4.15`) → `resumen.cortes` contiene `{pista: 'revelar', hasta_s ≈ 4.15}` y la pista de animación `hasta_s ≈ 4.0`.
  - **Desfase**: sonido en el tick 0 y animación que arranca cuando llega la propiedad: `resumen.desfases[0].desfase_s` = `latencia_propiedades_ms/1000` (±1/fps) para latencias 100, 200 y 300 ms.
  - **Espectador tardío**: cliente `{nombre: 'tarde', entra_tick: 40}` recibe, al entrar, los valores de propiedad vigentes (sin haber visto el evento) y solo los eventos `sonido`/`camara` con `tick ≥ 40`; su estado de controlador entra en `revelar` en `t = 2.0` (entrada) y no a mitad, y `q.life_time` del cliente tardío parte de 0 en `t = 2.0`.
  - **Determinismo**: dos `simular` con las mismas entradas dan `JSON.stringify` idéntico, incluso con `q.random`-like (`math.random()` usa `semilla_random`).
  - **Límites**: `hastaTick` 0, 12001 o no entero → `ErrorEscenario`; `fps` 240 con `hastaTick` 12000 → `ErrorEscenario` por exceso de fotogramas; evento con tick −1 → `ErrorEscenario` que nombra el índice; tipo `volar` → `ErrorEscenario`; eventos desordenados en la entrada salen ordenados.
  - **Extensión**: `registrarTipoEvento('custom', {cliente})` hace que un evento `custom` llegue al callback, y un `custom` sin registrar es `ErrorEscenario`.
- [ ] **Step 2:** `node --test tests/sim_anim_linea_tiempo.test.js` → FAIL.
- [ ] **Step 3: Implementar** `linea_tiempo.js`: dos relojes (ticks enteros del servidor; fotogramas `t = k / fps` del cliente), cola de entregas al cliente ordenada por `(t_llegada, tick, orden)`, duración real de cada sonido leída de `paquete.sonidos[id].duraciones_s` (si es `null` → aviso y sin `duracion_s`).
- [ ] **Step 4:** PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** `README.md` "Motor de animación": esquema de la traza, tipos de evento (tabla de campos), cómo los alimenta el Plan 3 (`origen: 'script'`). `DIFERENCIAS.md`: latencia de propiedades vs eventos, golpe local sin latencia (supuesto). `git commit -m "Motor de animación: línea de tiempo determinista servidor/cliente con traza" …`.

> **Fin de la pista A.** Punto de fusión 1 tras la Task 12.

---

### Task 11: Fuentes y paquete de criatura (pista B)

**Files:**
- Create: `tools/simulador/animacion/fuentes_criaturas.mjs`, `tools/simulador/animacion/paquete.mjs`
- Modify: `tests/helpers/packs_prueba.mjs` (añade `packCriatura(dir, {id, addon})`: un pack con una entidad, un attachable, una geometría, una animación, un controlador, un render controller, una textura PNG de 2×2 y un `.ogg` de `oggVorbis` de duración conocida, todo inventado)
- Test: `tests/sim_packs_criaturas.test.js`

**Interfaces:**
- Consumes: `abrirPackCarpeta`, `abrirVanilla` (`packs/fuentes.mjs`); `indexarPack`, `crearConjunto` (`packs/indice.mjs`); `packsDelMundo`, `packsDelRegistro`, `bpDelPack` (`packs/mundo.mjs`); `localizarCliente` (`render/cliente_vanilla.mjs`); `duracionOgg` (`packs/ogg.js`); `decodificarImagen`/`medirTga` (Task 1); `tokenizarMolang`, `duracionesFijas` (`packs/molang_lexico.js`); `rutaExterna` (`rutas.mjs`).
- Produces:
  - `MUNDO_PRUEBAS_REL = 'servidor_pruebas_bedrock/worlds/Warland Sports Pruebas'` (solo se usa si existe bajo la raíz externa; sin él, la lista del registro y de `--pack`).
  - `abrirFuentes({registro = true, mundo, packs = [], router = {}, cliente = localizarCliente()}): Fuentes` con `Fuentes = {conjunto, indices, grupos: {addon: string, packs: string[]}[], avisos: string[], fuentes: {tipo: 'registro'|'mundo'|'pack', nombre: string}[]}`. Orden de prioridad: `--pack` > mundo (orden de `world_resource_packs.json`) > registro; un id repetido gana por esa prioridad y los perdedores quedan en `avisos` con su pack. Solo `entidades` y `attachables` con definición; el resto de categorías se indexan al pedir una criatura (`conDef` según la categoría).
  - `listarCriaturas(f: Fuentes): {addon, criaturas: {id, tipo: 'entidad'|'attachable', pack, geometria?: string}[]}[]`: agrupadas por addon (el espacio de nombres del id, o el nombre del pack si no lo tiene), ordenadas por id; criaturas sin geometría resoluble salen marcadas (`geometria` ausente) y con aviso, no se omiten.
  - `construirPaquete(f: Fuentes, id: string, {pack?: string}): PaqueteCriatura` (contrato arriba): la definición, las geometrías, animaciones, controladores y render controllers que referencia (resueltos con `conjunto.resolver`, con prioridad de packs, vanilla incluido), los sonidos de `sound_effects` resueltos a `sound_definitions` con `duracionOgg` por archivo (ausente o no analizable → `duraciones_s[i] = null` y aviso), el tamaño de cada textura (PNG con `medirImagen`, TGA con `medirTga`) y `duracionesFijas` de todos los scripts y expresiones de la criatura (las 0,35 s de unas dagas aparecerán aquí sin que el código conozca ese addon). Un id inexistente → `ErrorCriatura` (clase exportada).
  - `rigJugador(f: Fuentes): PaqueteCriatura | null`: entidad cliente del jugador vanilla (id `minecraft:player`), su geometría humanoide, animaciones y controladores, leídos en memoria del cliente (`abrirVanilla`); sin cliente → `null` + aviso `sin cliente vanilla: el attachable se dibuja sin rig` en `f.avisos`. `construirPaquete` pone `rig` en los attachables cuando `rigJugador` lo da.
  - `bytesTextura(f, ruta): {bytes: Uint8Array, tipo: 'image/png'}` (un TGA se devuelve ya convertido a PNG con `pngDesdeRgba`) y `bytesSonido(f, id, indice): Uint8Array`, ambos resueltos solo por el `Conjunto` (sin unir texto a una ruta).

- [ ] **Step 1: Pruebas (fallan).** Con `packCriatura` en directorios temporales: `listarCriaturas` de un pack da una entidad y un attachable agrupados bajo su espacio de nombres; dos packs con la misma entidad → un solo item con el pack de mayor prioridad y un aviso con el perdedor; JSON roto en un pack → aviso con pack y archivo, los demás criaturas siguen; entidad sin geometría → listada sin `geometria` y aviso; `construirPaquete` devuelve geometría, animación, controlador, render controller y `sonidos[id].duraciones_s[0]` igual a la duración conocida del `.ogg` de prueba (±0,01); un `.ogg` ausente → `null` y aviso; un `.tga` de prueba figura en `texturas` con su tamaño y `bytesTextura` lo entrega como PNG decodificable; `duracionesFijas` contiene `{valor: 0.35, forma: 'division', …}` para un script de prueba `v.fase = v.attack_time / 0.35` (valor inventado en la prueba, no tomado de ningún addon real); `rigJugador` sin cliente → `null` y aviso; id inexistente → `ErrorCriatura`; `listarCriaturas` con `mundo` apuntando a un mundo de prueba (un `world_resource_packs.json` hecho a mano) incluye los packs activos en su orden. Prueba condicionada (AVISO visible si falta `<raíz externa>` o el cliente): `abrirFuentes({mundo: rutaExterna(MUNDO_PRUEBAS_REL)})` lista al menos una criatura y no escribe en ningún directorio (comparar el hash del árbol antes y después, como en la prueba del revisor); con cliente vanilla, `rigJugador` devuelve geometría con huesos y `f` no guarda ningún archivo del cliente.
- [ ] **Step 2:** `node --test tests/sim_packs_criaturas.test.js` → FAIL.
- [ ] **Step 3: Implementar** los dos módulos reutilizando los lectores existentes (no copiar lógica de `revisor/`).
- [ ] **Step 4:** PASS; `npm test` verde; `process.memoryUsage().rss` tras abrir el mundo de pruebas y listar queda por debajo de 400 MB (comprobación manual anotada en el commit si hay raíz externa).
- [ ] **Step 5: Documentar y commitear.** `README.md` "Criaturas y dibujo": las tres fuentes (registro, `--mundo`, `--pack`), la prioridad y el mundo de pruebas por defecto. `git commit -m "Criaturas: fuentes de packs, lista agrupada por addon y paquete de criatura" …`.

---

### Task 12: Malla y rasterizador por software (pista B)

**Files:**
- Create: `tools/simulador/dibujo/malla.js`, `tools/simulador/dibujo/rasterizador.js`
- Test: `tests/sim_dib_rasterizador.test.js`

**Interfaces:**
- Consumes: `Geometria` (Task 5), `Pose` y `Aspecto` (contratos), `avisos`.
- Produces:
  - `construirMalla(geo: Geometria, pose: Pose, aspecto: Aspecto, textura: {ancho, alto, rgba: Uint8Array}, avisos): Malla` con `Malla = {caras: Cara[]}`, `Cara = {vertices: [[x,y,z]×4], uv: [[u,v]×4] /*en píxeles de textura, escalados a la textura real*/, normal: [x,y,z], material: string, hueso: string}`; aplica pivotes y rotaciones de hueso y de cubo en orden `Z·Y·X` de Bedrock, `pos`/`rot`/`esc` de la pose, `inflate`, `mirror`, UV por caja (disposición estándar de Bedrock: arriba/abajo/laterales a partir de `u,v` y `[w,h,d]`) y por cara, `uv_anim` (`desp` y `esc` con envoltura), enlaces de huesos de attachable al rig (`pose.enlaces`), `visibilidad`, `nunca_dibujar`, y la relación `textura.ancho / geo.anchoTextura` (textura de otra resolución → se escala, con aviso si las proporciones X e Y no coinciden).
  - `crearCamara({vista: 'tercera'|'primera', yaw?: number, pitch?: number, zoom?: number, objetivo?: [x,y,z], campoDeVision?: number}): Camara` (por defecto tercera persona, `yaw` 30°, `pitch` −15°, ortográfica-perspectiva con `campoDeVision` 40°; en primera persona la cámara está en el hueso `head` mirando adelante, o en el origen si no existe).
  - `rasterizar(malla: Malla, camara: Camara, {ancho, alto, fondo?: [r,g,b,a], umbralAlfa = 0.5}, avisos): {ancho, alto, rgba: Uint8ClampedArray}`: búfer de profundidad, interpolación de UV con corrección de perspectiva, muestreo **vecino más próximo**, `alphatest` (descarta alfa < `umbralAlfa`), `alphablend` (se dibuja después de los opacos, ordenado de lejos a cerca por cara, sin escribir profundidad), sombreado fijo por cara (arriba 1,0; norte/sur 0,8; este/oeste 0,6; abajo 0,5) salvo materiales emisivos (nombre que contiene `emissive`) que usan brillo 1,0, tinte (`aspecto.tinte` mezclado con el color del texel por su alfa), y sin iluminación real. Un material desconocido → se trata como opaco con aviso una vez.
  - `dibujarCriatura({geometria, pose, aspecto, textura, camara, tam, avisos}): {ancho, alto, rgba}` conveniencia que encadena las tres; la usarán la CLI (Task 13) y la página (Task 14).

- [ ] **Step 1: Pruebas (fallan).**
  - **UV por caja**: un cubo `[0,0,0]` de `[4,4,4]` con UV `[0,0]` sobre una textura de 16×16 construida en la prueba con una celda de color distinto por región de cara produce, para cada una de las 6 caras, los rectángulos UV esperados de la disposición estándar (norte en `u=d, v=d` de tamaño `w×h`, etc.); `mirror: true` invierte horizontalmente las caras laterales; `inflate: 1` agranda el cubo 1 en cada eje.
  - **UV por cara**: usa exactamente `{u, v, ancho, alto}` de la cara; `ancho` negativo (espejo) invierte.
  - **Pose**: `rot: [0, 90, 0]` en un hueso gira el cubo (los vértices pasan de `x` a `z` con ±1e-9); `pos` desplaza; `esc: [2,2,2]` duplica; pivote del hueso respetado; huesos hijos heredan la transformación del padre; `visibilidad: {cuerpo: false}` quita sus caras.
  - **Rasterizado** sobre una malla de un cubo con textura sólida roja con cámara por defecto en 32×32: el píxel central es rojo y las esquinas son el fondo; **alphatest**: texel con alfa 0,4 se descarta y con 0,6 se dibuja; **alphablend** sobre un fondo opaco mezcla (alfa 0,5 da la media); **emisivo** (material `entity_emissive_alpha`) no se oscurece en caras laterales mientras que el opaco sí; **tinte** `[1,0,0,0.5]` sobre blanco da un rosa conocido; **determinismo**: dos rasterizados iguales dan los mismos bytes.
  - **Robustez**: textura de 32×32 para una geometría de 64×64 se escala sin error y con aviso si las proporciones difieren; cubo de tamaño 0 no lanza ni cuelga; UV fuera de la textura se limita al borde; malla vacía → imagen de fondo; imagen de 512×512 con 200 cubos se dibuja en menos de 2 s.
  - **Primera persona**: con un hueso `head` en la pose, la cámara de primera persona mira desde él (una cara a 1 unidad delante cae en el centro).
- [ ] **Step 2:** `node --test tests/sim_dib_rasterizador.test.js` → FAIL.
- [ ] **Step 3: Implementar** `malla.js` y `rasterizador.js` (JS puro, `Uint8ClampedArray`, sin DOM ni Node).
- [ ] **Step 4:** PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** `DIFERENCIAS.md` "Dibujo": cámara, sombreado fijo por cara (supuesto de dibujo), muestreo vecino más próximo, orden del alphablend, "sin luz real ni sombras; las diferencias de alfa respecto al juego las cubre el revisor de material y alfa". `git commit -m "Dibujo: malla de cubos y rasterizador por software isomórfico" …`.

> **Fin de la pista B. Punto de fusión 1**: fusionar las ramas de A (Tasks 2–10) y B (Tasks 1, 5, 11, 12); resolver README/DIFERENCIAS conservando ambas secciones; `npm test`.

---

### Task 13: Escenarios de animación, ejecución con PNG y CLI `npm run animar`

**Files:**
- Create: `tools/simulador/animacion/escenario_animacion.mjs`, `tools/simulador/animacion/ejecutar.mjs`, `tools/simulador/animacion/cli.mjs`, `tools/simulador/escenarios_animacion/_plantilla.mjs`
- Modify: `package.json` (`"animar": "node tools/simulador/animacion/cli.mjs"`)
- Test: `tests/sim_anim_cli.test.js`

**Interfaces:**
- Consumes: Tasks 2, 9 y 10 (motor), 5 y 12 (dibujo), 11 (fuentes y paquete), `pngDesdeRgba` (`muestras/png.mjs`).
- Produces:
  - `validarEscenarioAnimacion(obj: unknown, origen: string): void` (lanza `Error` con el campo y el archivo) y `cargarEscenarioAnimacion(nombre, {dir}): Promise<EscenarioAnimacion>` en `escenario_animacion.mjs`; `listarEscenariosAnimacion({dir})`. Forma (archivo `.mjs` con `export default`, solo datos): `{nombre, descripcion?, animacion: {criatura: {id, pack?}, vista?: 'tercera'|'primera', supuestos?: object, propiedades?: object, variables?: object, variante?: number, observar?: string[], eventos?: Evento[], hastaTick: number, clientes?: [...], capturas?: {tick?: number, t_s?: number, cliente?: string}[], fuentes?: {mundo?: string, packs?: string[]}}}`. Vive en `tools/simulador/escenarios_animacion/` (**no** en `escenarios/`, para que el catálogo de menús no los marque como error por no tener `jugador` ni `abrir`; así queda en una carpeta propia **(decisión del orquestador)**).
  - `escenarioImplicito(paquete: PaqueteCriatura): EscenarioAnimacion['animacion']`: propiedades por defecto de `descripcion.propiedades`, variante 0, `hastaTick` 40, sin eventos, captura en el tick 0 y en el último (la criatura "sin escenario" del spec).
  - `ejecutarAnimacion({escenario, fuentes, dirSalida?: string, png = true}): Promise<{traza: Traza, archivos: string[]}>`: construye el paquete, corre `simular`, dibuja con `dibujarCriatura` cada captura (textura decodificada con `decodificarImagen` solo para la criatura dibujada), escribe los PNG en `dirSalida` (por defecto un directorio temporal del sistema, nunca dentro del repositorio ni de un pack) con nombre `<escenario>_<cliente>_<tick>.png`, y añade `png: string[]` (nombres relativos, nunca rutas absolutas) a cada cliente de la traza. Los avisos de todo (paquete, motor, dibujo) se unen en `traza.avisos`; una excepción del motor entra en `traza.errores` en vez de matar el proceso.
  - CLI: `npm run animar -- <escenario> [--escenarios <dir>] [--mundo <dir>] [--pack <dir>]... [--salida <dir>] [--sin-png] [--json]`, `npm run animar -- --criatura <id> [--pack <nombre>] [...]` (escenario implícito) y `npm run animar -- --listar-criaturas [...]` (la lista agrupada por addon en JSON). Salida por stdout: la traza JSON; por stderr: un resumen legible (supuestos usados, avisos, desfases). Códigos: 0 correcto, 2 si `traza.errores` no está vacío, 1 argumentos inválidos, escenario o criatura inexistente, o `ErrorEscenario`.

- [ ] **Step 1: Pruebas (fallan).** `tests/sim_anim_cli.test.js` ejecuta la CLI en un proceso hijo con un pack de `packCriatura` y un escenario escrito en un directorio temporal: `--criatura` con el id de prueba sale 0, la traza trae `version: 1`, `clientes[0].png` con dos nombres y los archivos existen en `--salida` y se leen como PNG de la anchura pedida; un escenario con `fps: 1000` en `supuestos` sale 1 con el motivo por stderr y sin traza; un `hastaTick: 99999` sale 1; un id inexistente sale 1; un escenario con un evento `propiedad` y `observar: ['v.x']` devuelve `observaciones` con muestras; `--listar-criaturas` imprime JSON con el grupo del addon de prueba; un escenario con un campo desconocido en `animacion` sale 0 con un aviso en la traza; dos ejecuciones iguales dan trazas idénticas salvo los nombres de los PNG (que dependen de `--salida` y no de la hora); `ejecutarAnimacion` no crea archivos fuera de `dirSalida` (comparar el árbol del pack antes y después). Un attachable sin cliente vanilla (fuente sin cliente) se dibuja solo, con el aviso `sin cliente vanilla` en `traza.avisos`.
- [ ] **Step 2:** `node --test tests/sim_anim_cli.test.js` → FAIL.
- [ ] **Step 3: Implementar** los tres módulos; la CLI sigue el patrón de `tools/simulador/revisor/cli.mjs` (parseo, `uso()` por stderr, códigos); la plantilla `_plantilla.mjs` documenta cada campo con comentarios.
- [ ] **Step 4:** PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** `README.md`: sección "Escenarios de animación" (campos, eventos, plantilla), "Para agentes" ítem nuevo: `npm run animar -- --headless`-equivalente (`npm run animar -- <escenario>`), `--criatura`, `--listar-criaturas`, cómo leer la traza (`supuestos`, `avisos`, `resumen.desfases`, `resumen.cortes`, `observaciones`) y los códigos 0/2/1; actualizar `.gitignore` solo si hace falta (no hay directorios de salida dentro del repo). `git commit -m "Animaciones: escenarios, traza con PNG y comando animar" …`.

---

### Task 14: Servidor de recursos y pestaña "Animaciones"

**Files:**
- Modify: `tools/simulador/servidor.mjs` (endpoints y opción `animacion`), `tools/simulador/cli.mjs` (`--mundo`, `--pack` para el servidor), `tools/simulador/lanzador.mjs` y `tools/simulador/servidor_hijo.mjs` (pasan las fuentes al hijo por la variable de entorno `WARLAND_SIM_ANIM_FUENTES`, JSON `{mundo?, packs?}`), `tools/simulador/web/index.html` (pestañas "Menús" / "Animaciones")
- Create: `tools/simulador/web/animaciones_modelo.js` (lógica sin DOM, inyectable como `panel.js`), `tools/simulador/web/animaciones.js` (pegamento con el DOM)
- Test: `tests/sim_anim_servidor.test.js`, `tests/sim_anim_modelo.test.js`

**Interfaces:**
- Consumes: `abrirFuentes`, `listarCriaturas`, `construirPaquete`, `bytesTextura`, `bytesSonido` (Task 11); `simular`, `describirSupuestos`, `combinarSupuestos`, `dibujarCriatura`, `crearInforme` (en el navegador por `/sim/…`); `comprobarAcceso`, `responder` del servidor.
- Produces:
  - Endpoints `GET` (en `crearServidor`, con la opción `animacion = {mundo?, packs?, registro?, cliente?}`; sin ella usa `WARLAND_SIM_ANIM_FUENTES` y, si no hay, el mundo de pruebas si existe): `/api/animacion/criaturas` → `{fuentes, grupos, avisos}` (los de `listarCriaturas`); `/api/animacion/criatura?id=<id>&pack=<nombre>` → `PaqueteCriatura` JSON (404 `{error}` si no existe; gzip si el cliente lo acepta); `/api/animacion/textura?id=<id>&ruta=<ruta de textura>` → PNG (la ruta debe figurar en `paquete.texturas` de esa criatura, si no 404); `/api/animacion/sonido?id=<id>&sonido=<idSonido>&n=<índice>` → bytes del `.ogg`; `/api/animacion/escenarios` → lista de escenarios de animación. Todos con `Cache-Control: no-store`, solo `GET`, y `comprobarAcceso` como el resto.
  - `animaciones_modelo.js`: `opcionesCriaturas(respuesta): {grupo: string, opciones: {valor, texto, tipo, sinGeometria}[]}[]`; `crearControlAnimaciones({peticion, avisos}): {cargarLista(), cargarCriatura(id, pack), cargarTextura(id, ruta), supuestos(): ControlSupuestos[], fijarSupuesto(clave, valor), fijarPropiedad(clave, valor), disparar(evento), ejecutar(): Traza, estadoEn(t_s): EstadoFotograma, marcasTiempo(): {t_s, tipo, texto}[]}`; `golpeDelAddon(paquete): {segundos, forma} | undefined` (de `duracionesFijas`, para mostrarlo al lado del supuesto de golpe).
  - Página: pestañas; desplegable de criaturas agrupadas por addon; selectores de animación/controlador/escenario; barra de tiempo (scrubber) y botón reproducir; deslizadores de latencia (0–500), fps y golpe (`golpe_ticks`) con la nota de calibración; lista de avisos y supuestos; lienzo (`<canvas>`) donde se vuelca el `rgba` de `dibujarCriatura` con cada cambio; vista tercera/primera; pistas y marcas de la línea de tiempo (sonido, cámara, propiedad, golpe); reproducción de los `.ogg` reales con `AudioContext` en sus instantes (decodificados una vez, programados con `start(when)`), y aviso si el navegador bloquea el audio hasta el primer clic.

- [ ] **Step 1: Pruebas (fallan).**
  - `sim_anim_servidor.test.js`: servidor de prueba con `animacion: {packs: [<pack de prueba>]}`; `/api/animacion/criaturas` devuelve el grupo del addon de prueba; `/api/animacion/criatura?id=<id>` devuelve un paquete con `geometrias` y `texturas`; id inexistente → 404 `{error}`; `/api/animacion/textura` con una ruta que **no** pertenece a la criatura → 404 y con `..` o `%2e%2e` → 404 (sin recorrido); una textura `.tga` de prueba se entrega con `Content-Type: image/png` y firma PNG; `/api/animacion/sonido` devuelve los bytes exactos del `.ogg` de prueba; `Host` ajeno o `Origin` ajeno → 403 como el resto; método `POST` → 405; sin cliente vanilla y sin pack el servidor sigue sirviendo `/api/animacion/criaturas` con la lista vacía y un aviso; el servidor no escribe en los packs (hash del árbol).
  - `sim_anim_modelo.test.js` (sin DOM, `peticion` inyectada): `opcionesCriaturas` agrupa por addon, ordena y marca `sinGeometria`; `fijarSupuesto('latencia_propiedades_ms', 300)` cambia el resultado de `ejecutar()` (desfase 0,3 s) y `fijarSupuesto('fps', 0)` deja 60 con aviso visible; `disparar({tipo: 'golpe', tick: 10})` aparece en `marcasTiempo()`; `estadoEn(0.5)` es determinista; `golpeDelAddon` devuelve `{segundos: 0.35, forma: 'division'}` para un paquete con esa duración fija y `undefined` sin ella; ante un 404 de la lista, `cargarLista()` deja la lista vacía con un aviso (no lanza).
  - Prueba del navegador, **manual y documentada** (no se automatiza): receta del README (Chromium sin interfaz con CDP) para abrir la pestaña, elegir una criatura de prueba y comprobar que el `<canvas>` no está vacío; las capturas con contenido vanilla no se commitean.
- [ ] **Step 2:** `node --test tests/sim_anim_servidor.test.js tests/sim_anim_modelo.test.js` → FAIL.
- [ ] **Step 3: Implementar** servidor, hijo, lanzador y CLI (los `GET` desconocidos ya pasan por el proxy del lanzador; comprobarlo con la prueba de `sim_lanzador`), `animaciones_modelo.js` y `animaciones.js`; en `index.html` la pestaña "Animaciones" oculta `#simulador` y muestra su propio `<main>`; un único `<script type="module">` por pestaña, sin bundler.
- [ ] **Step 4:** PASS; `npm test` verde; comprobar a mano con `npm run simular:rapido -- menu_muestra --no-abrir --puerto 8767` y Chromium: la pestaña carga la lista, una criatura de prueba se dibuja, el scrubber mueve la pose y un cambio del deslizador de latencia cambia la línea de tiempo.
- [ ] **Step 5: Documentar y commitear.** `README.md`: "Pestaña Animaciones" (fuentes `--mundo`/`--pack`, qué hace cada control, cómo calibrar un supuesto con una medición del juego y guardarlo en el escenario con su origen), "Para agentes": endpoints `curl` y que la traza es la misma que la de `npm run animar`. `git commit -m "Animaciones: endpoints de recursos y pestaña con desplegable de criaturas" …`.

---

### Task 15: Aceptación con addons reales (condicionada) y documentación final

**Files:**
- Create: `tests/sim_anim_real.test.js`
- Modify: `tools/simulador/README.md` ("Hecho cuando" para el reproductor), `tools/simulador/DIFERENCIAS.md` (revisión final de todas las secciones del motor)

**Interfaces:**
- Consumes: `ejecutarAnimacion`, `abrirFuentes`, `construirPaquete` (Tasks 11 y 13), `rutaExterna` (`rutas.mjs`), `cargarEscenarioAnimacion`.
- Produces: pruebas de aceptación del spec §11 hasta donde llegan B y C sin scripts reales (el escenario con scripts reales es el Plan 3). Los escenarios se construyen **dentro de la prueba** (objetos en un directorio temporal) porque nombran ids de addons reales: nada de eso entra en `tools/simulador/`.

- [ ] **Step 1: Escribir la prueba condicionada** (`omitir(ruta, etiqueta)` con `console.warn('AVISO: …')`, como `sim_revisor_real.test.js`). Antes, hash del árbol de `venue/addon/resource_packs` para comprobar al final que no se escribió nada.
  - **Dagas (spec §11.1)**: `abrirFuentes({packs: [rutaExterna('venue/addon/resource_packs')]})`; escenario `{criatura: {id: 'warland_meteor:shadow_daggers'}, vista: 'primera', observar: ['v.venue_daggers_phase', 'v.attack_time'], eventos: [{tick: 10, tipo: 'golpe'}], hastaTick: 40, supuestos: {golpe_ticks: 6}}`. Comprobaciones: `observaciones` contiene muestras de ambas expresiones; con `golpe_ticks: 6` la fase del gesto (`v.venue_daggers_phase`) no alcanza su fin cuando `v.attack_time` llega a 1 (golpe de 0,3 s contra 0,35 s del addon) y `paquete.duracionesFijas` incluye 0,35; repitiendo con `golpe_ticks: 7` (0,35 s) la fase llega a su valor final al terminar el golpe y la pose del último fotograma capturado cambia (`rgba` distinto al de `golpe_ticks: 6`, o, si no hay cliente vanilla, `traza.avisos` incluye `sin cliente vanilla` y se comprueba solo lo anterior de la traza). Si los nombres de variable cambiaran en el addon la prueba se actualiza aquí, nunca en la herramienta.
  - **Coloso (spec §11.2)**: `criatura: {id: 'warland_meteor:geode_colossus'}`, eventos escritos a mano `[{tick: 0, tipo: 'propiedad', clave: 'warland_venue:reveal', valor: 2}, {tick: 0, tipo: 'sonido', id: <id de sonido del coloso en el pack>}, {tick: 0, tipo: 'camara', plano: 'salida'}]`, `hastaTick: 120`, para `latencia_propiedades_ms` 100, 200 y 300: `resumen.desfases` del sonido contra la pista de la animación crece con la latencia (≈ 0,1 / 0,2 / 0,3 s, ±1/fps), la pista de animación termina cerca de 4,0 s y el controlador/estado sale cerca de 4,15 s (`resumen.cortes`), y un cliente `{nombre: 'tarde', entra_tick: 40}` empieza su animación con `q.life_time` reiniciado (su pista arranca a `t = 2.0` mientras la cámara, reenviada con un evento en el tick 40, también) y no a mitad. Si el id del sonido no existe se descubre leyendo el `sound_effects` de la animación (`paquete.animaciones`), nunca se inventa.
  - Ambas comprueban `traza.errores` vacío y que el hash del árbol de Venue no cambió.
- [ ] **Step 2:** `node --test tests/sim_anim_real.test.js` → PASS con la raíz externa (y con AVISO visible y `skip` sin ella: probar quitando `WARLAND_EXTERNAL_ROOT` a una ruta inexistente).
- [ ] **Step 3: Revisar las promesas del spec**: `npm run animar -- --listar-criaturas --mundo <mundo de pruebas>` devuelve criaturas agrupadas por addon con los 19 packs y sin escribir nada; `npm run revisar -- --json` sigue en 0/2 como antes; medir la RAM de pico de `npm run animar` sobre el mundo de pruebas (`/usr/bin/time -v`) y anotar el número en `DIFERENCIAS.md` (objetivo: muy por debajo de 1 GB).
- [ ] **Step 4: Documentación final.** `README.md`: "Hecho cuando (criterios del reproductor, fases B y C)" con las dos aceptaciones y qué falta para el Plan 3 (scripts reales: `ColossusExit`, `playAnimation` desde el script). `DIFERENCIAS.md`: recorrer todas las secciones nuevas (supuestos, Molang, queries, geometría, dibujo, línea de tiempo) y comprobar que cada "aviso y supuesto" del código tiene su entrada.
- [ ] **Step 5:** `npm test` completo en verde; commit: `git add tests/sim_anim_real.test.js tools/simulador/README.md tools/simulador/DIFERENCIAS.md && git commit -m "Animaciones: aceptación condicionada con dagas y coloso, y documentación final" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

---

## Autorrevisión

**Cobertura del spec.** 8B: Molang con avisos (T3, T4), scripts (T9), animaciones con `loop`/`anim_time_update`/`blend_weight`/`override_previous_animation`/interpolaciones/`pre`-`post`/`start_delay`/`relative_to`/sonidos-partículas-`timeline` (T6, T9), controladores con `blend_transition`/`on_entry`/`on_exit` (T7), render controllers con `part_visibility` (T8), determinismo 20 ticks/60 fps y salida en línea de tiempo con sonido (duración real del `.ogg` en T11), cámara y propiedades con latencia (T10). 8C: renderizador isomórfico (T12, T14), funciones de geometría acotadas con aviso (T5), vistas tercera/primera y rig vanilla (T9, T11, T12), pestaña con desplegable y fuentes registro/mundo/`--pack` (T11, T14), reproducción de `.ogg` (T14). §10 uso por agentes: traza JSON y lista de criaturas sin navegador (T13). §11: aceptación dagas y coloso (T15). §17: supuestos 4, escenarios con campo `animacion` (T13; carpeta propia, ver decisiones). Fuera de este plan por diseño: Fase D (scripts reales, `playAnimation` desde el código del addon), dibujar desde la cámara del plano, partículas dibujadas. Revisión final del Plan 1: TGA y máscara de alfa (T1).

**Escaneo de pasos.** Cada paso nombra el archivo, la firma o el valor del spec; las pruebas listan aserciones con los números exactos del spec (6 ticks, 100 ms, 60 fps, 0,35, 4,0, 4,15, 100–300 ms). Los cuerpos de función no se escriben salvo comportamientos que la firma y las pruebas no determinan.

**Consistencia de tipos.** `Pose`, `Aspecto`, `PaqueteCriatura`, `Evento`, `Traza` y `Supuestos` se definen una vez (Contratos) y las Tasks 2–14 usan esos nombres; `crearInforme` es el `avisos` en todas; `construirPaquete`/`abrirFuentes`/`listarCriaturas` (T11) son los que consumen T13 y T14; `dibujarCriatura` (T12) lo usan T13 y T14; `simular`/`reproducirHasta` (T10) lo usan T13 y T14. `Pose.enlaces` aparece en T9 (se produce) y en T12 (se consume) y está en los dos bloques.

**Review Focus.** Cada línea tiene su prueba: 1→T3 (casos de Molang torcido), 2→T5 y T12 (textura de otro tamaño, ciclo de `parent`, cubo de tamaño 0), 3→T6 y T7 (clips límite, tope de 8 transiciones), 4→T10 y T13 (`fps`, `hastaTick`, eventos inválidos), 5→T11 (id repetido, JSON roto, `.ogg` ausente).

**Proporción.** El plan es varias veces más corto que el código que describe y más largo que el spec porque cada tarea fija contratos y aserciones para dos implementadores en paralelo; ninguna tarea trae cuerpos de función.

## Decisiones tomadas en el plan (candidatas a "(decisión del orquestador)")

1. **Escenarios de animación en `tools/simulador/escenarios_animacion/`**, no en `escenarios/`: el catálogo y el validador de menús exigen `jugador` y `abrir` y los marcarían como error. El campo `animacion` y el formato (`export default`) son los del spec.
2. **Latencia de eventos separada de la de propiedades**: `latencia_propiedades_ms` 100 (spec) y `latencia_eventos_ms` 0 (sonido y cámara llegan sin demora adicional); el desfase sonido/animación que enseña la línea de tiempo es entonces la latencia de propiedades. El golpe es local (sin latencia).
3. **Los escenarios de aceptación de dagas y coloso no se commitean**: se construyen dentro de la prueba condicionada (nombran ids de Venue; "sin contenido de Venue en commits").
4. **Primera persona = solo el attachable**, colgado de los huesos del rig vanilla; el cuerpo del jugador no se dibuja. Las `v.` del rig no se comparten con el attachable (solo las variables del motor).
5. **Sombreado fijo por cara y muestreo vecino más próximo** como único "modelo de luz" del dibujo (sin luz real), con umbral de alfa 0,5 como supuesto ajustable.
6. **Un `.tga` se sirve a la página convertido a PNG** por el servidor, para que el navegador tenga un solo camino de textura; el motor y el renderizador solo ven RGBA.
7. **Tope de traza**: 12 000 ticks (10 min) y 150 000 fotogramas; fuera de eso, error de escenario (código 1).
8. **El mundo de pruebas por defecto** se nombra en una sola constante (`MUNDO_PRUEBAS_REL`) de `fuentes_criaturas.mjs` y solo si existe bajo la raíz externa.
9. **`texture_meshes` y `poly_mesh` → aviso**, pese a que `texture_meshes` aparece 4 veces en Venue (el inventario mostró `poly_mesh` = 0, así que la lista del spec §8C alcanza).
10. **La traza lleva `pistas` muestreadas cada 50 ms y `observaciones` por tick**, no un registro por fotograma, para que una traza de 10 min quepa en memoria; los fotogramas completos solo se guardan con `guardarFotogramas`.
