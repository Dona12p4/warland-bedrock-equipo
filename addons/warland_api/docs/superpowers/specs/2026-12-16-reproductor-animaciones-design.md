# Reproductor de animaciones y desplegables de la previsualización: diseño

Fecha: 2026-12-16 · Estado: diseño con enfoque elegido por el usuario, pendiente de plan de desarrollo · Familia del simulador de menús (`docs/superpowers/specs/2026-12-15-simulador-menus-design.md`): comparte servidor, página, escenarios y lector del cliente vanilla.

Marcas usadas en todo el documento:
- **[decisión del usuario]**: lo dijo o eligió el usuario.
- **[decisión del orquestador]**: la tomó quien coordina el trabajo; el usuario puede corregirla.
- "(nuevo)" tras una ruta: todavía no existe; se crea al construir.

Convención de rutas: salvo indicación, son relativas a `warland_ui/` del worktree de Warland UI. Los packs de Venue, Experiencias y del equipo viven en el repo principal, `<raíz externa>`, y son de **solo lectura** para este proyecto.

## 1. Intención y por qué

**[decisión del usuario]** El usuario trabaja con 8 GB de RAM. Tener a la vez el juego, el servidor y el navegador es pesado, y lo que más le desgasta es **entrar al juego solo para ver modelos y animaciones y confirmar que funcionan**. Sus dolores concretos:

- **Texturas** que se ven bien en Blockbench y en las ilustraciones generadas, pero mal en el juego.
- **Sincronía entre sonido y animación** de mobs y jugador.

Dos casos reales que definen el problema:

1. **Dagas de Venue (`shadow_daggers`)**. El gesto de ataque lo mueve un reloj Molang escrito a mano en el attachable: `v.venue_daggers_phase` se calcula desde `v.attack_time` suponiendo un golpe de 0,35 s, y los clips en bucle usan `anim_time_update`. En el juego las dagas acaban a media gesto o de canto. El usuario se rindió intentando arreglarlo a ciegas.
2. **Cinemática de salida del Coloso de geoda de Venue**. La cámara y el sonido arrancan en el servidor (script `ColossusExit.ts`: 80 ticks, reinvita cada 2 ticks hasta T+16), mientras que la animación arranca en el cliente cuando llega la propiedad de entidad `warland_venue:reveal` = 2. Quien llega tarde recibe la cámara reiniciada pero la animación a medias (el mismo valor de propiedad no la reinicia), y el controlador del cliente corta a los 4,15 s cuando el clip y el sonido duran 4,0 s.

**Por qué las herramientas actuales no lo ven.** Blockbench muestra cada clip por separado con un reloj perfecto, y sus herramientas sin interfaz (headless) se saltan las expresiones Molang y solo leen `.bbmodel`. Los fallos están justo en lo que ellas no ejecutan: el reloj Molang, los controladores, las propiedades que llegan por red y el orden servidor/cliente.

**Quién lo usa**: el usuario y los agentes (Codex, Claude), para comprobar sin abrir el juego.

## 2. Alcance medido

Inventario de los packs de recursos que motivan el diseño (determina qué debe soportar el motor):

| | Venue | Experiencias |
|---|---|---|
| Entidades de cliente | 17 | 63 |
| Attachables | 26 | 2 |
| Geometrías | 49 | 77 |
| Archivos de animación | 30 | 53 |
| Controladores de animación | 10 | n/d |
| Render controllers | 14 | n/d |

- **Queries distintas**: 26 en Venue, 15 en Experiencias. Las más usadas: `q.property`, `q.delta_time`, `q.life_time`, `q.cooldown_time_remaining`, `q.rotation_to_camera`, `q.distance_from_camera`, `q.camera_rotation`, `q.anim_time`, `q.variant`, `q.ground_speed`.
- Cientos de variables `v.` propias en los scripts de entidades y attachables. Matemáticas: `cos`, `sin`, `random`, `clamp`, `max`, `min`, `lerp`, `hermite_blend`, etc.
- `anim_time_update` en 140 animaciones; 497 claves `catmullrom` en Venue; 54 `sound_effects`, 54 `particle_effects`, 105 `timeline`; 50 `blend_transition`.
- En Venue además: `part_visibility`, `uv_anim`, `overlay_color`. Materiales: `entity_alphatest`, `entity_emissive_alpha`, `entity_alphatest_glint`.
- Scripts de servidor implicados: `playAnimation` (con `controller`, `blendOutTime`, `stopExpression`), `setPropertyOverrideForEntity`, `playSound`, `camera.setCamera`, `runTimeout`/`runInterval`.

Conclusión: no es un visor de clips; hay que reproducir la lógica de animación del juego.

## 3. Usuarios

- **El usuario y los agentes** **[decisión del usuario]**: comprobar modelos, texturas y sincronías sin abrir el juego.
- **Otros creadores**: el sistema es genérico; cualquier addon con packs de recursos entra solo, sin código propio.

## 4. Objetivos, no-objetivos y antiobjetivos

### Objetivos
- **[decisión del usuario]** Ver, fuera del juego, la animación tal como la calcula el juego (reloj Molang, controladores, propiedades, orden servidor/cliente), no como la ve Blockbench.
- **[decisión del usuario]** Detectar de forma estática inconsistencias de referencias, texturas y tiempos, sin dibujar nada.
- **[decisión del usuario]** Un desplegable de criaturas del juego y otro de escenarios de menús, para no escribir rutas ni reiniciar.
- Todo usable sin navegador por los agentes (sección 10).

### No-objetivos
- Nunca modificar Venue, Experiencias ni packs del equipo: es **solo lectura y diagnóstico**; los arreglos los decide el usuario.
- Sin iluminación, sombreadores ni fidelidad al píxel exacta.
- Las partículas se muestran como **marcadores**, no se dibujan.
- Sin red multijugador real: la latencia es un parámetro.
- No edita en Blockbench.

### Antiobjetivos (se considera fallo si ocurre)
- **Aproximación silenciosa**: cualquier función no soportada o supuesto debe aparecer como aviso.
- **RAM alta**: objetivo muy por debajo de 1 GB, navegador opcional.
- **Copiar material de Mojang al repositorio**: los archivos del cliente se leen en memoria y nunca se guardan.
- **Código especial por addon** dentro de la herramienta.

## 5. Restricciones

- Node, sin dependencias pesadas. Se reutilizan los ayudantes de PNG/zlib del simulador, el lector de `brarchive`, `cliente_vanilla` y `rutas`/`WARLAND_EXTERNAL_ROOT`.
- Mismas reglas de seguridad del servidor del simulador: solo `127.0.0.1`, comprobación de `Host`/`Origin`, protección contra recorrido de rutas (traversal), respuestas `no-store`.
- Genérico para cualquier addon.
- Vive en `tools/simulador/` como **motor hermano** (comparte servidor, página, escenarios y lector vanilla con el simulador de menús).

## 6. Regla de supuestos del motor

Hay cosas que el juego calcula por dentro y **no están en ningún JSON**. Se tratan siempre igual: son un **"supuesto"** explícito, con valor por defecto documentado, **visible en el panel y en la traza**, **ajustable por escenario** y **calibrable con una medición hecha en el juego**. Nunca se esconden.

Lista inicial:
- Curva y duración del golpe (`attack_time`). El JSON vanilla no la declara; la investigación del cliente asume unos 6 ticks (0,3 s).
- Latencia de sincronización de propiedades de entidad.
- Tasa de fotogramas del cliente e interpolación entre fotogramas.
- Reinicio de `anim_time` al entrar en un controlador.
- Semántica de mezcla (blend).
- `is_first_person`, `ground_speed`, rotación de la cámara y otras variables que el motor del juego rellena cada fotograma.

Valores por defecto **(decisión del orquestador)**, documentados, visibles, ajustables y cada uno con su fuente:
- Duración del golpe: 6 ticks (suposición de la investigación); el valor del addon (0,35 s) se muestra al lado.
- `attack_time`: 0 a 1 lineal durante el golpe y luego reinicio.
- Latencia de sincronización de propiedades: 100 ms (deslizador de 0 a 500).
- Cliente a 60 fps.
- `q.anim_time` se reinicia al entrar en un estado de controlador.
- `blend_transition` = fundido lineal.
- `ground_speed` 0 salvo que el escenario lo fije.
- Rotación de la cámara tomada del escenario.

Una nota "Calibración" en el panel explica cómo una medición en el juego actualiza un valor por defecto.

Calibración: con una sola medición en el juego (por ejemplo, cuánto dura realmente el golpe) se ajusta el supuesto y queda guardado en el escenario con su origen anotado.

## 7. Enfoques

| | Idea | Ventajas | Costes |
|---|---|---|---|
| 1 | Solo revisor estático de tiempos y consistencia | Rápido, sin imágenes | No enseña la pose ni el desfase; solo sospechas |
| **2 (elegido)** | Reproductor que reproduce la lógica de animación del juego tick a tick, con línea de tiempo y fotogramas, y el revisor como primera fase | Ve el fallo, no solo lo sospecha; sirve a usuario y agentes | Proyecto grande; el revisor llega pronto como valor intermedio |
| 3 (aplazado) | Analizador de vídeos de partida del usuario (fotogramas en el inicio de cada sonido) | Mide el juego real | Útil después, para calibrar, si sigue haciendo falta |

**[decisión del usuario]** Elige el 2, con el revisor como su primera fase.

## 8. Fases

### A) Revisor (estático, sin interfaz, rápido)

Comprueba, para cada pack de recursos:
- **Referencias**: ids de geometría, texturas, animaciones y controladores referenciados existen; los huesos animados existen en la geometría; los `sound_effects` apuntan a `sound_definitions` y de ahí a archivos `.ogg` que existen; ids de partículas.
- **Tamaño de textura** contra `texture_width/height` de la geometría (respetando tiras de flipbook).
- **Material contra alfa de la textura**: material opaco con píxeles transparentes; `alphatest` con píxeles semitransparentes.
- **Colisiones de textura o ruta** entre packs activos en el mundo, **en orden de packs**, incluidos los del equipo.
- **Coherencia de tiempos**, como **"sospecha"** (heurística, no certeza): duraciones fijas en Molang o scripts contra la longitud del clip y la duración del `.ogg` (por ejemplo 4,15 contra 4,0); el mismo valor de propiedad reenviado que no reinicia una animación; cadenas de `runTimeout` contra la longitud del clip.

Salida: JSON y resumen legible; códigos de salida como el simulador: 0 sin hallazgos, 2 con hallazgos, 1 argumentos inválidos. **(decisión del orquestador)**

### B) Motor

- **Evaluador Molang** del subconjunto que muestra el inventario, extensible. Una query desconocida produce un **aviso** y usa un **valor supuesto**, nunca falla en silencio.
- **Scripts** de entidad y attachable (`initialize`, `pre_animation`, `animate`).
- **Animaciones**: `loop` true/false/`hold_on_last_frame`, `anim_time_update`, `blend_weight`, `override_previous_animation`, interpolación linear/catmullrom/step, `pre`/`post`, `start_delay`, `relative_to`, claves de sonido, partículas y `timeline`.
- **Controladores**: transiciones, `blend_transition`, `on_entry`/`on_exit`.
- **Render controllers**: elección de geometría, textura y material, `part_visibility`.
- **Determinista**: el servidor a 20 ticks/s; el cliente a fotogramas con tasa configurable (por defecto 60).
- **Salida en línea de tiempo**: pistas de animaciones activas con sus pesos, estados de controlador, eventos de sonido (inicio y duración real del `.ogg`, leída del propio archivo sin ffmpeg), marcadores de partículas y `timeline`, planos de cámara, y cambios de propiedad (envío del servidor contra llegada al cliente con latencia).

### C) Dibujo y página

- **Motor y renderizador isomórficos** (como el renderizador de menús) **(decisión del orquestador)**: el mismo JS corre en Node (sin interfaz, genera PNG con los ayudantes de PNG existentes) y en el navegador (se reejecuta con cada cambio de deslizador o de barra de tiempo y vuelca un búfer RGBA a un canvas). El servidor solo sirve recursos (geometrías, animaciones, texturas, `.ogg` y el rig vanilla en memoria); no genera PNG por fotograma para la página.
- **Renderizador propio por software** **[decisión del orquestador]**: sin GPU ni WebGPU, poca RAM, lee directamente `geo.json`. Se descartó `bb-render` porque necesita `.bbmodel` y unos 130 MB de WebGPU. Dibuja cubos texturizados con UV por cara o por caja y prueba o mezcla de alfa, a PNG.
- **Funciones de geometría soportadas** **(decisión del orquestador)**: cubos rotados con pivotes, `inflate`, `mirror`, UV por caja y por cara, `alphatest`/`alphablend`, emisivo como brillo completo, `uv_anim`, `overlay_color` como tinte. `poly_mesh` y cualquier otra función producen aviso. El Plan 2 empieza con un inventario de las funciones de geometría realmente usadas.
- **Vistas**: tercera persona y primera persona (attachables sobre el rig vanilla del jugador, leído en memoria del cliente).
- **Pestaña "Animaciones"** en la página existente del simulador:
  - Desplegable de criaturas (entidades de cliente, attachables y objetos que lleva el jugador), listadas **automáticamente** desde los packs de recursos de los addons registrados o externos, agrupadas por addon.
  - **[decisión del usuario]** **Fuentes de packs, para cualquier addon y no solo los propios**: la lista y el revisor aceptan las mismas fuentes que `npm run revisar`: (1) los RP del registro de Warland UI; (2) **todos los packs activos de un mundo** (`--mundo`), lo que incluye los packs del equipo instalados en el servidor de pruebas; (3) cualquier carpeta de pack (`--pack <dir>`), por ejemplo un pack del equipo descargado de su repositorio. Por defecto la página usa el mundo de pruebas si existe, para que los modelos del equipo aparezcan sin configurar nada. Todo en solo lectura.
  - Elección de animación, controlador o escenario; barra de tiempo (scrubber); reproducir.
  - Deslizadores de latencia y del resto de supuestos.
  - El navegador reproduce los `.ogg` reales en sus instantes de la línea de tiempo para **juzgar la sincronía de oído**.

### D) Integración con los scripts reales

Un escenario de animación puede **ejecutar el código real del script del addon** en la API de Script simulada que ya existe en el simulador, ampliada con `setPropertyOverrideForEntity`, `playSound`, `camera.setCamera`, `playAnimation` y registro de marcas de tick. Así los eventos del servidor alimentan la reproducción del cliente con latencia. Si no hace falta el script, el escenario puede declarar una línea de eventos a mano.

Extiende la API de Script simulada existente, sin rediseñarla **(decisión del orquestador)**: `setPropertyOverrideForEntity`, `playSound`, `camera.setCamera` y `playAnimation` (con `controller`, `blendOutTime` y `stopExpression`, que gobiernan la reproducción del cliente) se registran con marca de tick. Aceptación: `ColossusExit` corre **sin modificar**. Los planos de cámara aparecen como pista de la línea de tiempo; dibujar desde el punto de vista de la cámara queda para después.

### Escenarios de animación y criaturas sin escenario **(decisión del orquestador)**

Son archivos como los escenarios de menú (`tools/simulador/escenarios`), con un campo `animacion`: id de entidad o attachable, vista (tercera o primera persona), cambios de supuestos, propiedades, variables y variante iniciales, y una línea de eventos `[{tick, tipo: propiedad|golpe|equipar|sonido|camara|animacion|…}]`.

Una criatura elegida en el desplegable **sin escenario** recibe uno implícito: propiedades por defecto de la definición de la entidad en el BP, variante 0, reposo (scripts evaluados, controladores en su estado inicial). El panel permite editar propiedades y variables y disparar eventos (por ejemplo `golpe` en attachables). Los escenarios de aceptación de dagas y coloso son archivos escritos a mano que leen Venue en solo lectura por la raíz externa.

### Rig vanilla del jugador **(decisión del orquestador)**

Los attachables lo necesitan: geometría, animaciones y controladores del jugador se leen en memoria del cliente y los evalúa el mismo motor (vanilla usa el mismo subconjunto). `v.attack_time` y demás valores del motor salen de los supuestos (curva y duración). Sin el cliente, el attachable se dibuja solo con un aviso. Las pruebas de aceptación que exigen el cliente o Venue están condicionadas y se saltan con un **AVISO** visible, como en el simulador.

## 9. Desplegable de menús (calidad de vida, mismo proyecto)

**[decisión del usuario]** Sí se hace. La página del simulador gana un **desplegable de escenarios** para cambiar de menú sin reiniciar la línea de comandos (cada cambio lanza un proceso hijo nuevo por escenario **(decisión del orquestador)**, coherente con el modelo actual de un proceso por escenario y sin refactorizar el motor). Las interfaces de Warland UI registradas **sin escenario** aparecen marcadas **"sin escenario"**, con una acción que crea **solo un escenario básico** (registra la SDK y abre esa interfaz con datos de formulario de relleno) en `tools/simulador/escenarios` o en un directorio ignorado por git; **nunca** se escribe dentro de un addon ni de un pack de recursos.

## 10. Uso por agentes

Todo es utilizable sin navegador:
- `--headless` con un escenario de animación devuelve una **traza JSON**: línea de tiempo, avisos, supuestos usados y rutas de los PNG.
- Salida JSON del revisor.
- La misma lista de criaturas está disponible sin interfaz, para revisar todo de una pasada.

## 11. Escenarios que definen "hecho"

1. **Dagas**: la reproducción muestra la fase del gesto contra el golpe supuesto; cambiar el supuesto de duración del golpe reproduce la pose a medias; el revisor señala los 0,35 s fijos.
2. **Salida del Coloso**: la línea de tiempo muestra el desfase entre sonido y cámara del servidor y la animación del cliente para latencias de 100 a 300 ms; el espectador tardío con la animación a medias contra la cámara reiniciada; y el corte a los 4,15 s; el revisor señala 4,15 contra 4,0.

## 12. Entrega y pruebas **(decisión del orquestador)**

Planes separados por fase:
- **Plan 1**: fase A (revisor) y el desplegable de escenarios de menú.
- **Plan 2**: fases B y C (motor, renderizador, pestaña y desplegable de criaturas).
- **Plan 3**: fase D (scripts reales).

Pruebas: unitarias con fixtures escritos a mano para Molang, animación, controladores y renderizador (sin contenido de Mojang ni de Venue en los fixtures). Los escenarios de addons reales están condicionados.

## 13. Riesgos

- Un supuesto mal calibrado da una falsa tranquilidad. Mitigación: supuestos siempre visibles y calibración con una medición del juego.
- El subconjunto Molang crece con cada addon nuevo. Mitigación: aviso por cada función desconocida y evaluador extensible.
- El dibujo por software puede diferir del juego en texturas con alfa. Mitigación: el revisor de material y alfa (fase A) cubre lo estático y se documenta la diferencia.
- Sin vanilla local no hay rig del jugador ni primera persona: aviso claro, el resto sigue funcionando.

## 14. Fuera del alcance

Iluminación y sombreadores, partículas dibujadas, multijugador real, edición en Blockbench, arreglar los packs analizados, y el analizador de vídeos (enfoque 3, solo si luego hace falta).

## 15. Estado de las decisiones

Todas las marcadas **[decisión del usuario]** están confirmadas; las **[decisión del orquestador]** (renderizador propio sin GPU) están abiertas a corrección.

## 16. Lo que decide quien construya

Distribución de archivos, detalles del algoritmo del renderizador, esquema exacto de la traza, técnica del analizador Molang y la disposición de la pestaña.

## 17. Decisiones tras la revisión del constructor

Todas **(decisión del orquestador)**:
1. Motor y renderizador isomórficos: Node (PNG) y navegador (canvas); el servidor solo sirve recursos.
2. Escenarios de animación como archivos con campo `animacion`; las criaturas sin escenario reciben uno implícito.
3. Rig vanilla del jugador leído en memoria del cliente; sin cliente, aviso y pruebas condicionadas.
4. Supuestos por defecto documentados (golpe de 6 ticks, latencia de 100 ms, 60 fps, etc.).
5. Entrega en tres planes: revisor y desplegable de menús; motor y dibujo; scripts reales.
6. Funciones de geometría acotadas; lo demás, aviso.
7. La fase D extiende la API de Script simulada; `ColossusExit` corre sin modificar.
8. Desplegable de menús con un proceso hijo por escenario.
9. Códigos de salida del revisor: 0, 2 y 1 como el simulador.
