# Calidad "juego", Plan A (perfil de dibujo, vídeo con sonido y comparación con grabaciones): Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que el reproductor de animaciones dibuje con un perfil `calidad:'juego'` parecido a los gráficos clásicos de Bedrock (luz de entidad, nivel de luz, niebla, cielo, suelo, mancha, brillo animado), saque un MP4 con los sonidos del addon mezclados en su tiempo y lo compare lado a lado con una grabación real, todo desde `npm run animar`.

**Architecture:** El perfil se añade al rasterizador isomórfico existente como opciones nuevas (`opciones.escena`); sin ellas, el camino de `'basica'` no ejecuta ni una línea nueva y su salida no cambia. Las constantes de luz, niebla, cielo y brillo viven en un único módulo isomórfico (`dibujo/perfil_juego.js`), de modo que calibrarlas es un cambio de un archivo. El vídeo y la comparación son `.mjs` que lanzan el `ffmpeg` del sistema: los fotogramas se dibujan de uno en uno y se escriben a su `stdin` como `rawvideo` (sin acumularlos); el audio se mezcla con `adelay` + `amix` a partir de los eventos `sonido` de la traza del cliente observado (que ya llevan la latencia).

**Tech Stack:** Node v26 (sin dependencias npm nuevas), ES modules, `node --test`, `ffmpeg`/`ffprobe` del sistema (solo en `.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-16-calidad-juego-imagen-video-design.md` (§3 a §9 y las decisiones vinculantes de §12). Plan anterior de la misma base (formato y contratos): `docs/superpowers/plans/2026-12-16-reproductor-p3-scripts-reales.md`. Rutas relativas a `warland_api/`. Fuera de este plan, solo como continuación: **Plan B** (partículas básicas, spec §6.2 y §12.9), la **tarea de página** (§6.5, cuando Warland Studio esté en master) y el **paso corto de calibración de la luz** (§12, decisión del usuario).

## Lo que ya existe y este plan reutiliza (leído del código)

- `dibujo/rasterizador.js`: `crearCamara`, `rasterizar(entrada, camara, opciones, avisos)` con `opciones = {ancho, alto, fondo, umbralAlfa}` (tamaño máximo `MAX_LADO` 4096; las caras de varias mallas se mezclan en una; el encuadre de tercera persona sale del radio de **todas** las caras de la malla, en `prepararVista`), `dibujarCriatura`, y constantes internas `SOMBRA` (arriba 1,0, N/S 0,8, E/O 0,6, abajo 0,5) y `ALFA_GLINT` (0,35). `claseMaterial(nombre)` da `{glint, mezcla, prueba, emisivo, conocido}`; el sombreado fijo es `brillo = emisivo ? 1 : sombreado(normal)`. Una cara es `{vertices: [4 × [x,y,z]], uv: [4 × [u,v]], normal, material}`; una malla `{caras, textura: {ancho, alto, rgba}, tinte?, envolver?, huesos}`. La profundidad es `1/z`; las caras mezcladas se ordenan de atrás adelante.
- `dibujo/escena.js`: `mallasDeFotograma({paquete, fotograma, texturaDe, avisos, ocultarRig})`, `dibujarFotograma`, `camaraDeFotograma({vista, fotograma, paquete, supuestos, rotacion, avisos})`, `imagenVacia`, `AVISO_IMAGEN_VACIA`.
- `animacion/ejecutar.mjs`: `ejecutarAnimacion({escenario, fuentes, dirSalida, png, tam, paquete, avisosDesde, entornoScript}) → {traza, archivos}`; dibuja cada captura con `traza.reproducirHasta(t_s, cliente)` + `camaraDeFotograma` + `mallasDeFotograma` + `rasterizar`, y escribe PNG con `pngDesdeRgba` (`muestras/png.mjs`). `TAM_POR_DEFECTO = 256`. Texturas decodificadas con `decodificarImagen(bytes, nombre)` (`packs/imagen.mjs`) y `bytesTextura(f, ruta)`.
- `animacion/cli.mjs`: `parsear(argv)` (flags con `valor`/`entero`/`par`, `ErrorArgs`, códigos 0/2/1), `--tam` entre 16 y 1024, `--salida`, `--sin-png`, `--json`. `package.json`: `"animar": "node tools/simulador/animacion/cli.mjs"`.
- `animacion/linea_tiempo.js`: `simular({…, guardarFotogramas, variante, vista})`; el cliente de la traza trae `eventos` con `{t_s, tipo:'sonido', id, archivo?, duracion_s?, tick_servidor?}` (el instante ya incluye la latencia del cliente; el archivo elegido es siempre el índice 0 de la definición) y `traza.reproducirHasta(t_s, cliente)` **vuelve a simular desde cero en cada llamada** (por eso el vídeo no la usa). `TICKS_POR_SEGUNDO = 20`, `supuestos.fps` por defecto 60.
- `animacion/paquete.mjs`: `bytesSonido(f, id, indice)` (bytes del `.ogg`), `conSonidos`, `bytesTextura`; `packs/ogg.js`: `duracionOgg(bytes)`.
- `render/cliente_vanilla.mjs`: `localizarCliente({env, raiz}) → {disponible, motivo?, version, …}` y `leerTexturaVanilla(cliente, ruta) → {bytes, tipo} | undefined` (lee de los brarchive en memoria).
- Pruebas fijadas que vigilan que `'basica'` no cambia: `tests/sim_script_cli.test.js` (`HASH_PLAN2`, sha256 de la traza del Plan 2), `tests/sim_dib_rasterizador.test.js` y `tests/sim_dib_escena.test.js` (comparaciones de `rgba`), `tests/sim_anim_cli.test.js`. No hay hashes de PNG fijados: la Task 1 los añade.
- Entorno medido: `ffmpeg` y `ffprobe` 9.0 en `/usr/bin` con `libx264`, `aac`, `libvorbis`, `adelay`, `amix`, `hstack` y `drawtext`; 8 GB de RAM. Las pruebas que necesitan `ffmpeg` generan sus `.ogg` con `ffmpeg -f lavfi -i sine… -c:a libvorbis` en un directorio temporal.

## Global Constraints

- Node v26, **sin dependencias npm nuevas** (el vídeo usa el `ffmpeg` del sistema); memoria muy por debajo de 600 MB en un vídeo de 10 s a 1024 px y 30 fps (máquina de 8 GB): los fotogramas van a `ffmpeg` uno a uno por `stdin` con contrapresión, nunca se guardan todos los RGBA.
- **El perfil por defecto no cambia.** Sin `--calidad juego` las trazas y los PNG del Plan 2 y del Plan 3 son idénticos byte a byte: `calidad:'basica'` no ejecuta código nuevo; las pruebas fijadas (`HASH_PLAN2` y los hashes de PNG de la Task 1) lo vigilan.
- **Isomórfico**: `dibujo/*.js`, `animacion/*.js` y `mc/*.js` sin imports de `node:*`. El vídeo, la comparación, la lectura del cliente vanilla y todo lo que invoque `ffmpeg` van en `.mjs`.
- Se invoca el binario `ffmpeg`/`ffprobe` del sistema, sin dependencia npm. Si no está, la CLI da un error claro (código 1) y los PNG siguen saliendo.
- **Sin material de Mojang en el repositorio**: las texturas vanilla (`grass_top`, brillo de encantamiento) solo se leen en memoria desde el cliente instalado (`localizarCliente`); las pruebas usan fixtures sintéticos. Sin cliente: colores planos y aviso.
- **Sin nombres de addons en el código del producto** ni en la documentación genérica. Los addons reales solo aparecen en pruebas condicionadas que se omiten con `console.warn('AVISO: …')` visible si falta `WARLAND_EXTERNAL_ROOT`.
- **Rutas**: las grabaciones se leen en solo lectura; las salidas van solo a `--salida` o a una carpeta de trabajo temporal; **nunca** se escribe en `evidencias/` sin que se pida.
- **No tocar `tools/simulador/web/`** (otra persona del equipo la reescribe en otra rama). La parte de página queda fuera de este plan.
- Sin nombres personales ni rutas del directorio personal en el código, la traza, los avisos ni los documentos (`sinRutas(..., {generico: true})`).
- **Toda aproximación es un supuesto o un aviso** en la traza (y en el JSON del vídeo y de la comparación) y en `DIFERENCIAS.md`; nada se aproxima en silencio. El resultado nunca se presenta como validación de Bedrock.
- **Determinista**: la misma entrada da los mismos fotogramas byte a byte. El vídeo se verifica por fotogramas decodificados y por los arranques de sonido de la pista decodificada, no por el hash del MP4.
- Las pruebas que necesitan `ffmpeg` se omiten con `console.warn('AVISO: …')` visible si falta; `npm test` en verde al final de cada tarea.
- Prosa y commits en español. Cada commit termina con el trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` (segundo `-m`). README (incluida "Para agentes") y `DIFERENCIAS.md` se actualizan en la tarea que cambia el comportamiento.

## Review Focus

1. **`ffmpeg` ausente o que muere a medias** (no está en el `PATH`, falta `libx264`, el proceso termina antes de leer todo el `stdin`, disco lleno): error claro con código 1, sin MP4 a medias ni `EPIPE` sin capturar, y los PNG siguen saliendo (Tasks 6, 7 y 8).
2. **Escenario que pasa del presupuesto** (más de 60 s, `--tam` mayor de 1080, miles de fotogramas, un sonido que empieza tras el final): se corta imagen y audio con aviso en la traza y en el JSON; nunca error mudo ni vídeo mayor que lo declarado (Task 7).
3. **Sonidos torcidos**: id sin definición, `.ogg` ausente o ilegible, dos sonidos en el mismo tick, sonido que empieza en `t_s` negativo o más allá del final, escenario sin ningún sonido (el MP4 sigue llevando pista de audio silenciosa) (Tasks 6 y 7).
4. **Grabación inservible** (sin pista de audio, ruido de fondo alto en el primer medio segundo, solo ruido sin arranque claro, más corta que el desfase, recorte fuera del encuadre, fichero que no es un vídeo): lo dice, pide `--desfase` o falla con código 1 y mensaje; nunca inventa un desfase (Tasks 9, 10 y 11).
5. **Datos del perfil `juego` fuera de rango**: `luz` desconocida o fuera de 0..15 (o `NaN`), `fondo` mal formado, `--tam` impar o menor de 16, cliente vanilla sin `grass_top`, entidad vacía o de radio 0 (el suelo y la niebla se calculan del radio), `fondo:'transparente'` en un vídeo (sin canal alfa en MP4) (Tasks 2, 3, 5 y 7).

---

## Contratos compartidos (los fijan las Tasks 2, 3, 6 y 7; el resto los consume)

- **`PERFIL_JUEGO`** (`dibujo/perfil_juego.js`, único lugar de constantes; `CALIBRADO = false`, y la traza dice `sin calibrar` mientras sea `false`). Valores de §12:
  - luz de entidad: `LUZ_ENTIDAD = {ambiente: 0.4, difusa: 0.6, direcciones: [l1, l2]}` con `l1`, `l2` unitarias simétricas respecto al eje vertical (propuesta de partida: `[0.2, 1.0, -0.7]` y `[-0.2, 1.0, 0.7]` normalizadas, la parte vertical hacia arriba como en el modelo clásico); modelo `min(1, ambiente + difusa × Σ max(0, n·lᵢ))`.
  - `brilloDeNivel(nivel0a15) = b/(4−3b)` con `b = nivel/15` (nivel 15 → 1, nivel 0 → 0). `NIVELES = {dia: 15, noche: 4, cueva: 2}` (supuesto propio, en este módulo). Con el nivel 0 el brillo es 0 y los materiales emisivos siguen a su color (`emisivo` ignora la luz).
  - niebla lineal: `NIEBLA = {inicio_radios: 4, fin_radios: 8}`, color = color de horizonte del cielo.
  - cielo: `CIELO = {dia: {horizonte, cenit}, noche: {…}, cueva: {…}}` en RGB 0..255 (el color de cada nivel se interpola con `brilloDeNivel` entre noche y día; `cueva` es plano); `SUELO = {radios: 8, verde_llanura: [r,g,b], plano: [r,g,b]}`; `MANCHA = {radio_radios, alfa}`; `GLINT = {velocidad_u_s, escala, alfa, tinte}`; `TAM_JUEGO = 1024` (la Task 1 puede cambiarlo a 768).
  - `describirPerfil(): string[]`: los supuestos textuales (con todas las constantes) que se vuelcan a la traza; incluye `sin calibrar` si `!CALIBRADO`.
- **`EscenaJuego`** (lo que `rasterizar` recibe en `opciones.escena`; JSON puro salvo las texturas): `{luz: number /*0..15 ya resuelto*/, cielo: {horizonte: number[3], cenit: number[3]} | null, niebla: {inicio: number, fin: number} | null /*en unidades del modelo*/, suelo: {radio, y, textura: Textura | null, color: number[3], tinte: number[3]} | null, mancha: {radio, y, alfa} | null, glint: {t_s: number, textura: Textura | null} | null}`. `Textura = {ancho, alto, rgba}`. `rasterizar` solo ejecuta código del perfil si `opciones.escena` existe.
- **`ParametrosJuego`** (lo que el escenario y la CLI dan): `{calidad: 'basica'|'juego', luz: 'dia'|'noche'|'cueva'|0..15, fondo: 'cielo'|'transparente'|[r,g,b,a]}`; en el escenario viven en `animacion.calidad|luz|fondo`. Valores por defecto: `'basica'`, `'dia'`, `'cielo'`.
- **`EventoSonidoMezcla`** (`animacion/mezcla_audio.mjs`): `{t_s: number /*llegada al cliente observado, con latencia*/, id: string, archivo: string /*ruta en el pack, solo informativa*/, bytes: Uint8Array, volumen: number /*1 por defecto*/, tono: number /*1 por defecto*/, silencio_inicial_ms: number}`.
- **JSON compañero del vídeo** (`<nombre>.json`): `{version: 1, video: {archivo, fps, ancho, alto, duracion_s, fotogramas, recortado: boolean}, audio: {pista: 'estéreo 48 kHz', sonidos: [{t_s, id, archivo, silencio_inicial_ms, volumen, tono, omitido?: string}]}, calidad, supuestos: string[], avisos: string[], traza: <traza del escenario>}`.
- **Resultado de la comparación** (`<nombre>_comparacion.json`): `{version: 1, desfase_s, origen_desfase: 'automatico'|'manual', arranque_grabacion_s?, arranque_simulacion_s?, recorte?: [x,y,w,h], tramo_comun_s: [t0, t1], fotogramas_lamina: {t_s_simulacion: number[], t_s_grabacion: number[]}, avisos, supuestos}`.

## Estructura de archivos

| Archivo | Responsabilidad |
|---|---|
| `dibujo/perfil_juego.js` (nuevo) | Constantes y funciones puras del perfil: `PERFIL_JUEGO`, `CALIBRADO`, `brilloDeNivel`, `resolverNivel`, `luzDeEntidad(normal)`, `colorCielo(nivel)`, `describirPerfil()`. El único archivo que cambia al calibrar. |
| `dibujo/escena_juego.js` (nuevo) | Construye la `EscenaJuego` de un fotograma (radio de la entidad, suelo, mancha, niebla en unidades del modelo) y las caras del suelo y la mancha; relleno de cielo por filas. |
| `dibujo/rasterizador.js`, `dibujo/escena.js` (modifican) | `opciones.escena` en `rasterizar`; `dibujarFotograma` la pasa. Sin `escena` nada cambia. |
| `render/texturas_juego.mjs` (nuevo) | Lee en memoria `grass_top` y el brillo de encantamiento del cliente vanilla; sin cliente devuelve `null` y los avisos. |
| `animacion/ffmpeg.mjs` (nuevo) | `localizarFfmpeg`, `ejecutarFfmpeg`, `abrirCodificador` (rawvideo por `stdin` con contrapresión), `sondear` (ffprobe). |
| `animacion/mezcla_audio.mjs` (nuevo) | De la traza del cliente observado a `EventoSonidoMezcla[]` y al `filter_complex` (`adelay` + `amix`). |
| `animacion/video.mjs` (nuevo) | `generarVideo`: fotogramas en flujo, presupuesto, JSON compañero. |
| `animacion/arranque_audio.mjs` (nuevo) | Detección de arranque de sonido por energía (en grabaciones y en `.ogg`). |
| `animacion/comparar.mjs` (nuevo) | Alineación, vídeo lado a lado, lámina de 8 fotogramas. |
| `animacion/ejecutar.mjs`, `animacion/cli.mjs`, `animacion/escenario_animacion.mjs` (modifican) | Parámetros de calidad, `--video`, `--comparar` y el resto de flags; opción para conservar los fotogramas sin tocar la traza. |
| `animacion/medir_rendimiento.mjs` (nuevo) | Medición del §12.8, reutilizada al cierre. |
| `tests/sim_juego_*.test.js`, `tests/sim_video_*.test.js`, `tests/sim_comparar_*.test.js`, `tests/helpers/medios_prueba.mjs` (nuevos) | Pruebas; el helper genera `.ogg`/MP4 sintéticos con `ffmpeg`. |
| `tools/simulador/README.md`, `tools/simulador/DIFERENCIAS.md` (modifican) | "Para agentes", "Grabar para comparar", diferencias. |

---

### Task 1: Fijar el perfil básico y medir el rendimiento (§12.8)

**Files:**
- Create: `tools/simulador/animacion/medir_rendimiento.mjs`, `tests/sim_juego_basica_fijada.test.js`
- Test: el mismo archivo de pruebas

**Interfaces:**
- Consumes: `rasterizar`, `crearCamara` (`dibujo/rasterizador.js`); `paqueteMinimo` (`tests/helpers/paquetes_animacion.mjs`); `pngDesdeRgba`.
- Produces: `medirRendimiento({tam = 1024, fps = 30, segundos = 10, fotogramas?: number}): {tam, fotogramas, ms_total, ms_por_fotograma, rss_max_mb, proyeccion_clip_s}` (dibuja `fotogramas` cuadros, por defecto `fps × segundos`, de una malla sintética con ~200 caras usando el camino actual; la Task 12 vuelve a llamarla con el perfil completo). Lo consumen las Tasks 2 (decisión de `TAM_JUEGO`) y 12.

- [ ] **Step 1: Fijar `'basica'` antes de tocar nada.** En `tests/sim_juego_basica_fijada.test.js`, tres pruebas con los hashes calculados **ahora** sobre el código sin modificar (el implementador los calcula y los pega como constantes con un comentario de cómo regenerarlos): (a) `rasterizar` de una malla sintética de un cubo con textura de 16×16 a 128 px, tercera persona, sombreado fijo → sha256 del `rgba`; (b) lo mismo con un material `entity_alphablend` y otro `entity_emissive`; (c) el PNG que escribe `npm run animar` para una criatura de fixture (`tests/helpers/packs_prueba.mjs`) con `--tam 64` → sha256 del archivo. Además un cuarto test: `Object.keys(opciones)` no cambia nada: `rasterizar` con `opciones` sin `escena` y el mismo `rgba` que (a).
- [ ] **Step 2:** `node --test tests/sim_juego_basica_fijada.test.js` → PASS (fijan lo existente; si falla es que la fixture no es determinista y hay que arreglar la fixture).
- [ ] **Step 3: Implementar `medirRendimiento`** en `animacion/medir_rendimiento.mjs` y un `main` que lo ejecute con `--tam`, `--fps`, `--segundos`, imprima el objeto en JSON, acepte `--perfil basica|juego` (`juego` queda reservado: hasta la Task 12 solo `basica` está implementado y `juego` sale con error claro) y use `process.resourceUsage().maxRSS` para `rss_max_mb`. Es un script de mantenimiento: no se publica en `package.json`.
- [ ] **Step 4: Medir y decidir.** Ejecutar `node tools/simulador/animacion/medir_rendimiento.mjs --tam 1024 --fps 30 --segundos 10` y anotar el resultado en `DIFERENCIAS.md` (sección nueva "Calidad juego: rendimiento medido") con fecha. Regla de §12.8: si `proyeccion_clip_s > 180` o `rss_max_mb > 600`, `TAM_JUEGO` pasa a 768 (la Task 2 lo escribe en `perfil_juego.js`) y se anota; si no, queda 1024. Como esta medición aún no incluye cielo, suelo ni niebla, se repite con el perfil real en la Task 12 y ahí se confirma o se baja.
- [ ] **Step 5: Commit.** `git commit -m "Calidad juego: pruebas que fijan el perfil básico y medición de rendimiento" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

---

### Task 2: Módulo del perfil y luz de entidad con nivel de luz

**Files:**
- Create: `tools/simulador/dibujo/perfil_juego.js`, `tests/sim_juego_luz.test.js`
- Modify: `tools/simulador/dibujo/rasterizador.js`, `tools/simulador/dibujo/escena.js` (`dibujarFotograma` reenvía `escena`)
- Test: `tests/sim_juego_luz.test.js`

**Interfaces:**
- Consumes: `claseMaterial`, `sombreado`, `rasterizar` (Task 1 los fijó).
- Produces (`perfil_juego.js`, ver "Contratos compartidos"): `PERFIL_JUEGO`, `CALIBRADO`, `brilloDeNivel(nivel: number): number`, `resolverNivel(luz: 'dia'|'noche'|'cueva'|number, avisos?): number` (entero 0..15; un valor desconocido o fuera de rango vuelve a `dia` con aviso `luz: <valor> no válida, se usa dia`), `luzDeEntidad(normal: number[3]): number` (el factor de la fórmula, sin nivel), `describirPerfil(): string[]`. `rasterizar` acepta `opciones.escena.luz`: cuando existe, el `brillo` de cada cara no emisiva es `luzDeEntidad(normal) × brilloDeNivel(luz)` y el supuesto `sombreado fijo por cara…` se sustituye por `describirPerfil()`; las caras emisivas siguen a brillo 1.

- [ ] **Step 1: Escribir las pruebas (fallan).** Con una malla sintética de un cubo opaco blanco (textura 1×1 blanca) a 64 px: (a) `brilloDeNivel(15) === 1`, `brilloDeNivel(0) === 0`, `brilloDeNivel(7.5)` igual a `0.5/(4−1.5)` (0,2) con tolerancia 1e-9, creciente y cóncavo; (b) con `luz` 15 el píxel de la cara superior es más claro que el de una lateral, y la inferior la más oscura (escenario 2 del spec); (c) con `luz` 'noche' todo píxel no emisivo es menor o igual que con 'dia' y estrictamente menor en las tres caras, y una cara `entity_emissive` mantiene exactamente el mismo valor; (d) `luzDeEntidad([0,1,0]) ≤ 1` y `luzDeEntidad` de la normal hacia abajo es la mínima de las seis; (e) `resolverNivel('xyz')`, `-3`, `NaN`, `16` dan 15 con aviso y `resolverNivel(7)` da 7; (f) la traza de supuestos incluye `sin calibrar` mientras `CALIBRADO` sea `false`; (g) sin `opciones.escena` el `rgba` es idéntico al de la Task 1 (el hash fijado sigue pasando).
- [ ] **Step 2:** `node --test tests/sim_juego_luz.test.js` → FAIL (módulo inexistente).
- [ ] **Step 3: Implementar** `perfil_juego.js` con los valores de §12 (ambiente 0,4, difusa 0,6, curva `b/(4−3b)`) y los demás de "Contratos compartidos"; y en `rasterizar` la rama `if (op.escena)` que calcula el brillo de cada cara con `luzDeEntidad`; el resto del código no se toca (el camino sin `escena` debe seguir pasando por las mismas líneas). `TAM_JUEGO` según la Task 1.
- [ ] **Step 4:** el mismo comando → PASS; `node --test tests/sim_juego_basica_fijada.test.js tests/sim_dib_rasterizador.test.js` → PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** `DIFERENCIAS.md`, sección "Calidad juego": el modelo de luz y que está **sin calibrar**, los niveles `dia/noche/cueva` (supuesto propio) y la curva. `git commit -m "Calidad juego: módulo del perfil y luz de entidad con nivel de luz" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

---

### Task 3: Niebla, cielo, suelo, mancha de sombra y texturas vanilla en memoria

**Files:**
- Create: `tools/simulador/dibujo/escena_juego.js`, `tools/simulador/render/texturas_juego.mjs`, `tests/sim_juego_escena.test.js`
- Modify: `tools/simulador/dibujo/rasterizador.js` (`opciones.escena` completa), `tools/simulador/dibujo/escena.js` (`dibujarFotograma`)
- Test: `tests/sim_juego_escena.test.js`

**Interfaces:**
- Consumes: Task 2 (`PERFIL_JUEGO`, `resolverNivel`, `colorCielo`, `describirPerfil`); `localizarCliente`, `leerTexturaVanilla`, `decodificarImagen`.
- Produces:
  - `construirEscenaJuego({mallas, luz, fondo, texturas, t_s = 0, avisos}): EscenaJuego` (`dibujo/escena_juego.js`): `mallas` son las del fotograma (solo entidad); calcula `radio` (mitad de la diagonal de la caja que envuelve **todas** las caras de la entidad, como `prepararVista`; sin caras o radio < 1e-3 → aviso `escena juego: entidad vacía` y escena sin suelo ni niebla), `y` de los pies (mínimo de las `y` de las caras), `niebla {inicio: 4·radio, fin: 8·radio}`, `suelo {radio: 8·radio, …}`, `mancha`. `fondo:'cielo'` (por defecto) activa cielo, suelo y mancha; `'transparente'` o `[r,g,b,a]` solo la mancha (y el fondo plano o transparente); con `fondo` mal formado, aviso y `'cielo'`.
  - `carasDeSuelo(escena): Cara[]` y `carasDeMancha(escena): Cara[]` (mallas con el formato de `rasterizar`): el suelo es un disco de 8 radios como abanico de caras en `y` de los pies (el horizonte queda a la altura de los pies), con `textura` de `grass_top` y `tinte` verde de llanura, o color plano si `textura` es `null`; la mancha es un disco con material `alphablend` y alfa `MANCHA.alfa` a `y + ε` para que no haya z-fighting.
  - `cargarTexturasJuego({cliente = localizarCliente()}): {suelo: Textura|null, glint: Textura|null, avisos: string[]}` (`render/texturas_juego.mjs`): lee `textures/blocks/grass_top` y `textures/misc/enchanted_item_glint`; sin cliente o sin la textura devuelve `null` y el aviso `sin cliente vanilla: suelo de color plano` (o `…brillo de encantamiento de rayas sintéticas`).
  - `rasterizar` con `opciones.escena`: añade las caras del suelo y la mancha **después** de calcular el encuadre (el encuadre usa solo las caras de la entidad, para que el suelo no lo cambie); rellena el fondo con el degradado de cielo por filas según el ángulo del rayo respecto del horizonte (horizonte→cénit) y, bajo el horizonte, el color de horizonte; mezcla cada píxel dibujado hacia el color de horizonte con `f = clamp((z − inicio) / (fin − inicio), 0, 1)` usando la profundidad `z` de la cámara (el borde del disco queda exactamente en el color de la niebla, así no hay costura); la mancha se dibuja en la capa mezclada.

- [ ] **Step 1: Escribir las pruebas (fallan).** Con `texturas` sintéticas (suelo: 2×2 gris; sin red ni cliente): (a) con `fondo:'cielo'` el píxel de la fila superior es el color de cénit y el de la fila justo sobre el horizonte se acerca al de horizonte, y con `luz:'noche'` ambos son más oscuros que con `'dia'`; (b) una entidad cuyo cubo está a 6 radios del eje (modelo auxiliar con dos cubos separados) se oscurece hacia el color de horizonte: el píxel del cubo lejano está más cerca de ese color que el del cercano, y a ≥ 8 radios es exactamente ese color (escenario 2); (c) hay suelo (píxel bajo los pies distinto del cielo) y mancha (más oscuro bajo el centro que a la misma distancia fuera del radio de la mancha); (d) añadir el suelo **no** cambia el encuadre: la silueta de la entidad ocupa los mismos píxeles que con `fondo:'transparente'` (compárense las máscaras de alfa de la entidad); (e) `fondo:'transparente'` deja `a = 0` en los píxeles sin entidad ni mancha y `fondo:[10,20,30,255]` los pinta de ese color; (f) `cargarTexturasJuego({cliente: {disponible: false}})` da `suelo: null`, `glint: null` y los dos avisos, y la escena resultante usa el color plano `SUELO.plano`; (g) entidad vacía y radio 0: no lanza, aviso `escena juego: entidad vacía`; (h) misma entrada dos veces → `rgba` idéntico byte a byte; (i) los supuestos incluyen `niebla lineal de 4 a 8 radios`, `suelo de 8 radios` y que el verde de llanura no es el del bioma. Prueba condicionada `hayCliente()`: con cliente real, `suelo` no es `null` y su tamaño es múltiplo de 16 (se omite con `AVISO` si no hay cliente).
- [ ] **Step 2:** `node --test tests/sim_juego_escena.test.js` → FAIL.
- [ ] **Step 3: Implementar** `escena_juego.js`, `texturas_juego.mjs` y la parte de `rasterizar` que dibuja suelo, mancha, cielo y niebla (la niebla se aplica en el cálculo del color final del píxel, antes de escribir; los materiales emisivos también se ven afectados por la niebla pero no por la luz). El teñido de `grass_top` multiplica el gris de la textura por el verde de llanura.
- [ ] **Step 4:** el mismo comando → PASS; `node --test tests/sim_juego_basica_fijada.test.js` → PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** `DIFERENCIAS.md`: cielo, suelo (verde de llanura fijo, sin bioma), niebla lineal 4→8 radios, mancha redonda, qué se lee del cliente y qué pasa sin él. `git commit -m "Calidad juego: niebla, cielo, suelo, mancha de sombra y texturas vanilla en memoria" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

---

### Task 4: Brillo de encantamiento animado

**Files:**
- Modify: `tools/simulador/dibujo/rasterizador.js`, `tools/simulador/dibujo/perfil_juego.js`
- Test: `tests/sim_juego_glint.test.js`

**Interfaces:**
- Consumes: `EscenaJuego.glint {t_s, textura}` (Task 3 ya lo rellena desde `cargarTexturasJuego`); `claseMaterial(...).glint`.
- Produces: con `opciones.escena.glint` presente, las caras de material encantado ya no usan la mezcla fija `ALFA_GLINT` sino una capa de brillo: color base de la textura de la cara (con su luz) y encima la textura de brillo muestreada con UV de la cara multiplicadas por `GLINT.escala` y desplazadas `u += GLINT.velocidad_u_s × t_s`, tintada con `GLINT.tinte` (morado clásico) y mezclada con `GLINT.alfa`; sin textura de brillo (`null`) se usa un patrón de rayas diagonales sintético y el aviso `brillo de encantamiento: sin textura vanilla, rayas sintéticas`. Sin `escena` el camino sigue con `ALFA_GLINT` (la Task 1 lo vigila).

- [ ] **Step 1: Escribir las pruebas (fallan).** (a) Cubo con material `entity_alphatest_glint` (nombre que contiene `enchanted` para `claseMaterial`) y `t_s: 0` frente a `t_s: 0.5`: los `rgba` difieren (el brillo se mueve) y ambos son deterministas; (b) con `velocidad_u_s` mockeada a 0 (la prueba pasa un `PERFIL` alterno solo si el módulo exporta `crearPerfil(overrides)`; si no, se prueba con `t_s` igual a un periodo entero, que debe dar el mismo `rgba` que `t_s: 0`); (c) un PNG suelto usa `t_s = 0`: `dibujarFotograma(..., escena con t_s 0)` es idéntico a la llamada sin `t_s`; (d) un material no encantado no cambia con `t_s`; (e) el supuesto `brillo de encantamiento animado: velocidad … en el reloj de la línea de tiempo` aparece una vez; (f) con `glint.textura: null` salen las rayas y el aviso.
- [ ] **Step 2:** `node --test tests/sim_juego_glint.test.js` → FAIL.
- [ ] **Step 3: Implementar** la capa de brillo en `dibujarTriangulo` (rama `cl.glint` bajo `opciones.escena`) y las constantes `GLINT` en `perfil_juego.js` (velocidad, escala, alfa y tinte son **supuestos** declarados).
- [ ] **Step 4:** el mismo comando → PASS; `node --test tests/sim_juego_basica_fijada.test.js tests/sim_juego_escena.test.js` → PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** `DIFERENCIAS.md`: el brillo es una aproximación (velocidad y escala propias). `git commit -m "Calidad juego: brillo de encantamiento animado con el reloj de la línea de tiempo" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

---

### Task 5: Perfil `juego` en el escenario, `ejecutar` y la CLI de imagen

**Files:**
- Modify: `tools/simulador/animacion/escenario_animacion.mjs` (validar y listar `calidad`, `luz`, `fondo`), `tools/simulador/animacion/ejecutar.mjs`, `tools/simulador/animacion/cli.mjs`, `tools/simulador/escenarios_animacion/_plantilla.mjs`
- Test: `tests/sim_juego_cli.test.js`

**Interfaces:**
- Consumes: Tasks 2 a 4 (`construirEscenaJuego`, `cargarTexturasJuego`, `describirPerfil`, `TAM_JUEGO`).
- Produces:
  - Campos `calidad`, `luz`, `fondo` en `animacion` (validados con las reglas de "Contratos compartidos"; un valor inválido es error de escenario, código 1, sin tocar nada).
  - Flags `--calidad basica|juego`, `--luz dia|noche|cueva|0..15`, `--fondo cielo|transparente|r,g,b,a` (los de la CLI mandan sobre los del escenario).
  - `ejecutarAnimacion({…, calidad, luz, fondo})` (los mismos nombres; opcionales) y, con juego, el PNG se dibuja con `construirEscenaJuego` (t = 0 para un PNG suelto) y el tamaño por defecto es `TAM_JUEGO`; `--tam` sigue mandando (rango 16..1024 en `basica` y 16..1080 en `juego`; un valor impar da error de argumentos solo para vídeo, Task 8).
  - `traza.calidad = {perfil: 'juego', luz, fondo, calibrado: false}` **solo** con `juego`; con `basica` la traza no lleva el campo (por eso `HASH_PLAN2` no se mueve). `traza.supuestosAplicados` añade `describirPerfil()` (con `sin calibrar`) y los avisos de `cargarTexturasJuego`.

- [ ] **Step 1: Escribir las pruebas (fallan).** (a) Sin `--calidad`, la traza de `npm run animar` para la criatura de fixture es idéntica byte a byte a la de antes (`HASH_PLAN2` en `tests/sim_script_cli.test.js` y los hashes de PNG de la Task 1 pasan); (b) con `--calidad juego --tam 64`, el PNG existe, mide 64×64, tiene cielo y suelo (píxeles en la primera fila y bajo los pies que no son del fondo transparente) y `traza.calidad.calibrado === false` con `sin calibrar` en `supuestosAplicados`; (c) sin `--tam` el PNG de `juego` mide `TAM_JUEGO` (se comprueba con `medirImagen` de `render/imagen.js`); (d) `--luz noche` da un PNG más oscuro que `--luz dia` (media de luminancia) y `--luz 99` sale con aviso y usa `dia`; (e) `--fondo transparente` deja alfa 0 en la esquina; (f) `--calidad raro` y `--fondo 1,2` salen con código 1 y mensaje; (g) dos ejecuciones iguales dan el mismo PNG byte a byte; (h) sin cliente vanilla (`WARLAND_BEDROCK_VERSION_DIR` apuntando a un directorio vacío) hay aviso `sin cliente vanilla: suelo de color plano` y el PNG sigue saliendo.
- [ ] **Step 2:** `node --test tests/sim_juego_cli.test.js` → FAIL.
- [ ] **Step 3: Implementar** los campos, los flags (usar los helpers `valor`/`entero` de `parsear`), la rama de dibujo de `juego` en `ejecutarAnimacion` (la rama de `basica` no cambia ni una línea) y la plantilla de escenario con los tres campos comentados.
- [ ] **Step 4:** `node --test tests/sim_juego_cli.test.js tests/sim_script_cli.test.js tests/sim_anim_cli.test.js` → PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** README: sección "Calidad juego" (flags, `luz`, `fondo`, tamaño por defecto, límites) y fila en "Para agentes". `git commit -m "Calidad juego: perfil juego en el escenario y en la CLI de imagen" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

---

### Task 6: Envoltura de `ffmpeg` y mezcla de audio

**Files:**
- Create: `tools/simulador/animacion/ffmpeg.mjs`, `tools/simulador/animacion/mezcla_audio.mjs`, `tests/helpers/medios_prueba.mjs`, `tests/sim_video_ffmpeg.test.js`
- Test: `tests/sim_video_ffmpeg.test.js`

**Interfaces:**
- Consumes: `bytesSonido(f, id, 0)`, `duracionOgg` (para validar), la traza (`cliente.eventos` con `tipo:'sonido'`).
- Produces (`ffmpeg.mjs`):
  - `class ErrorFfmpeg extends Error` (mensaje claro, sin rutas absolutas).
  - `localizarFfmpeg({env = process.env} = {}): {disponible: true, ffmpeg: string, ffprobe: string, version: string} | {disponible: false, motivo: string}` (busca en `PATH`; `WARLAND_FFMPEG` puede apuntar a un binario concreto; comprueba que existan `libx264` y `aac` con `-encoders`, y si falta alguno devuelve `disponible: false` con ese motivo).
  - `ejecutarFfmpeg(args: string[], {entrada?: Buffer, limite_ms = 120000}): Promise<{codigo, stdout: Buffer, stderr: string}>` (sin shell; `args` siempre array).
  - `abrirCodificador({ffmpeg, ancho, alto, fps, entradasAudio: {ruta: string}[], filtro: string, duracion_s, salida}): {escribir(rgba: Uint8Array): Promise<void> /*espera 'drain'*/, cerrar(): Promise<{codigo, stderr}>, abortar(): void}` (lanza `ffmpeg -f rawvideo -pix_fmt rgba -s WxH -r fps -i pipe:0 <-i audio…> -filter_complex <filtro> -map 0:v -map [a] -c:v libx264 -pix_fmt yuv420p -c:a aac -ar 48000 -ac 2 -t duracion_s -movflags +faststart -y salida`; un error de `stdin` o una salida prematura del proceso rechaza la siguiente `escribir`/`cerrar` con `ErrorFfmpeg` y borra el MP4 parcial).
  - `sondear(ruta: string): Promise<{duracion_s, fps, ancho, alto, fotogramas, tieneAudio: boolean, audio?: {canales, tasa}}>` con `ffprobe -show_streams -show_format -of json`.
  - `decodificarAudio(ruta: string, {canales = 1, tasa = 16000, canal?: number}): Promise<Float32Array>` (`-f f32le`).
- Produces (`mezcla_audio.mjs`): `eventosSonidoDe(cliente, {fuentes, paquete, avisos}): EventoSonidoMezcla[]` (los eventos `sonido` del cliente observado con `t_s ≥ 0`; los que no tienen `archivo`, o cuyos bytes no se pueden leer, se omiten con aviso `sonido <id>: sin archivo, se omite` y quedan en el JSON como `omitido`); `ajustesSonido(fuentes, id): {volumen, tono}` (nueva exportación **aditiva** en `paquete.mjs`: lee `volume`/`pitch` de la definición, 1 si no hay; si son rangos `[a,b]` usa el punto medio con aviso); `construirFiltroAudio(sonidos: EventoSonidoMezcla[], {duracion_s, primeraEntrada: number}): string` (por sonido: `[k:a]aresample=48000,aformat=channel_layouts=stereo,volume=v,asetrate=48000*tono,aresample=48000,adelay=Dms|Dms[ak]` con `D = round((t_s·1000))`; luego `amix=inputs=N:normalize=0:duration=longest[a]`; sin sonidos: `anullsrc=r=48000:cl=stereo` limitada a `duracion_s`, para que el MP4 lleve siempre una pista de audio); `medirSilencioInicial(ruta: string, ffmpegInfo): Promise<number /*ms*/>` (decodifica con `decodificarAudio` y devuelve el primer instante con amplitud > 1e-3 redondeado al ms; se anota en el JSON y se descuenta al verificar, no se recorta el audio).
- Produces (`tests/helpers/medios_prueba.mjs`): `hayFfmpeg(): boolean`, `crearOggPitido({dir, nombre, frecuencia = 880, duracion_s = 0.3, silencio_inicial_s = 0}): string` (con `ffmpeg -f lavfi -i sine… -c:a libvorbis`; omite con `AVISO` si falta `libvorbis`), `crearVideoPitido({dir, nombre, duracion_s, pitido_en_s, ancho = 320, alto = 180, fps = 30}): string` (MP4 con `testsrc` y un pitido en `pitido_en_s`, sobre silencio), `omitirSinFfmpeg(): string | false` (usa `console.warn('AVISO: …')`).

- [ ] **Step 1: Escribir las pruebas (fallan).** (a) `localizarFfmpeg({env: {PATH: ''}})` devuelve `disponible: false` con motivo que nombra `ffmpeg`, y `WARLAND_FFMPEG=/no/existe` también; (b) con ffmpeg: `abrirCodificador` con 5 fotogramas RGBA de 16×16 y sin sonidos produce un MP4 que `sondear` ve con `duracion_s` ≈ 5/fps (±1 fotograma), `fps` exacto, 16×16, `tieneAudio` verdadero (pista silenciosa) y 5 fotogramas; (c) `escribir` espera la contrapresión: con 200 fotogramas de 256×256 el RSS del proceso no pasa de +150 MB sobre el inicial (se mide `process.memoryUsage().rss`); (d) un `ffmpeg` que muere (se fuerza con un `filtro` inválido) rechaza con `ErrorFfmpeg` sin `EPIPE` sin capturar y no deja el archivo; (e) `construirFiltroAudio` con dos sonidos a 0,25 s y 1,0 s contiene `adelay=250|250` y `adelay=1000|1000`, `amix=inputs=2:normalize=0` y no contiene rutas; con cero sonidos usa `anullsrc`; (f) `eventosSonidoDe` omite con aviso un evento sin `archivo`, ignora los de `t_s < 0` con aviso y deja dos sonidos del mismo `t_s` ambos; (g) `medirSilencioInicial` de un `.ogg` con 0,2 s de silencio inicial da 200 ± 30 ms; (h) `ajustesSonido` con `volume: 0.5, pitch: [0.8, 1.2]` da `{volumen: 0.5, tono: 1}` con aviso de rango. Sin `ffmpeg` las pruebas (b) a (d) y (g) se omiten con `AVISO` visible.
- [ ] **Step 2:** `node --test tests/sim_video_ffmpeg.test.js` → FAIL.
- [ ] **Step 3: Implementar** `ffmpeg.mjs`, `mezcla_audio.mjs`, `ajustesSonido` en `paquete.mjs` y el helper. `tono` se aplica con `asetrate` + `aresample` (cambia la duración, como en el juego; se declara supuesto).
- [ ] **Step 4:** el mismo comando → PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** `DIFERENCIAS.md`, sección "Vídeo y audio": mezcla estéreo a 48 kHz, sonido sin posición 3D (supuesto), volumen y tono aplicados cuando `sound_definitions` los dice, silencio propio del `.ogg` medido y anotado, un sonido sin archivo se omite con aviso. `git commit -m "Vídeo: envoltura de ffmpeg y mezcla de audio con adelay y amix" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

---

### Task 7: Generación del vídeo en flujo, presupuesto y JSON compañero

**Files:**
- Create: `tools/simulador/animacion/video.mjs`, `tests/sim_video_generar.test.js`
- Modify: `tools/simulador/animacion/ejecutar.mjs` (opción para conservar los fotogramas)
- Test: `tests/sim_video_generar.test.js`

**Interfaces:**
- Consumes: Tasks 3 a 6 (`construirEscenaJuego`, `cargarTexturasJuego`, `abrirCodificador`, `eventosSonidoDe`, `construirFiltroAudio`, `sondear`, `localizarFfmpeg`).
- Produces:
  - `ejecutarAnimacion({…, conservarFotogramas: true})`: pasa `guardarFotogramas: true` a `simular` y mueve `cliente.fotogramas` a una propiedad **no enumerable** `fotogramas` de cada cliente de la traza (`Object.defineProperty`, `enumerable: false`), de modo que la traza JSON no cambia; sin la opción no se ejecuta nada nuevo. La traza también devuelve, no enumerables, `paquete` y `fuentes` ya usados (los necesita `generarVideo`). El implementador comprueba que `guardarFotogramas` de `simular` entrega un fotograma por paso de `1/fps` (el vídeo fija `supuestos.fps = --fps` para que cada fotograma de la simulación sea un fotograma del vídeo y no se llame a `reproducirHasta`, que re-simula desde cero).
  - `generarVideo({traza, escenario, fuentes, paquete, cliente?: string, salida: string, fps = 30, tam, calidad: ParametrosJuego, presupuesto = {duracion_max_s: 60, lado_max: 1080}, bucles = 1, incluirPng = false, dirTrabajo?: string}): Promise<{archivo: string, json: string, meta: object}>`. `cliente` por defecto es el primero de la traza (el observado). Pasos: validar `ancho = alto = tam` entero par ≥ 16 (impar o `NaN`: `ErrorFfmpeg`-like de argumentos, código 1; mayor que `lado_max`: se baja a `lado_max` con aviso en `meta.avisos`); duración = `hastaTick/20` s del escenario (escenario sin `eventos` de fin, o implícito: duración del clip + 1 s para la cola del sonido, la calcula `ejecutarAnimacion` como `hastaTick`; este módulo solo suma el 1 s si `escenario.implicito === true`), multiplicada por `bucles` (`--bucles N`, por defecto 1, sin bucle); si pasa `duracion_max_s` se corta imagen y audio con el aviso `vídeo recortado a 60 s por el presupuesto` y `meta.video.recortado = true`; un sonido que empieza tras el corte se anota `omitido: 'tras el corte'`; el audio se escribe a archivos temporales en `dirTrabajo` (que se borra al terminar, con éxito o error); fondo transparente se aplana sobre negro con el supuesto `fondo transparente: el vídeo MP4 no tiene alfa, se aplana sobre negro`; el JSON compañero cumple el contrato de arriba y lleva la traza del escenario, los supuestos y los avisos, sin rutas absolutas.
  - Con `incluirPng` también escribe los PNG de las capturas (la CLI lo pone con `--png`); sin él no se escribe ningún PNG.

- [ ] **Step 1: Escribir las pruebas (fallan).** Fixture sintético: criatura de `tests/helpers/packs_prueba.mjs` con un sonido `.ogg` real de pitido (`crearOggPitido`), escenario de 2 s con dos `sonido` en los ticks 10 (0,5 s) y 30 (1,5 s) y `latencia_eventos_ms` conocida (supuesto, p. ej. 100 ms). Todo con `--calidad juego` y `tam: 64`, `fps: 30`. (a) `sondear` da `duracion_s` 2 (±1 fotograma = 0,034 s), `fps` 30, 64×64 (escenario 3 del spec); (b) en la pista decodificada (`decodificarAudio` con `canales: 1`) el primer arranque (energía > umbral) cae a 0,6 s y el segundo a 1,6 s, cada uno ±1 fotograma, **descontando `silencio_inicial_ms`** anotado en el JSON; (c) tres fotogramas extraídos del MP4 (por `ffmpeg -vf select=eq(n\,k)` a PNG) coinciden con los PNG que `ejecutarAnimacion` dibuja para los mismos instantes con tolerancia por cuantización de H.264 (diferencia media por canal < 12 sobre 255), no por hash del MP4; (d) con `--video` por defecto no se escribe ningún PNG, y con `incluirPng: true` sí; (e) presupuesto: `presupuesto: {duracion_max_s: 1, lado_max: 32}` sobre el escenario de 2 s da vídeo de 1 s, `tam` bajado a 32, `recortado: true`, el sonido de 1,5 s `omitido: 'tras el corte'` y los tres avisos en el JSON; (f) un sonido sin definición en el paquete y otro con `.ogg` ausente: avisos, el vídeo sale, el JSON los lista con `omitido`; (g) escenario sin ningún sonido: MP4 con pista de audio y `audio.sonidos` vacío; (h) dos sonidos en el mismo tick: ambos suenan (dos arranques en el mismo instante, el nivel mezclado no recorta); (i) `fondo:'transparente'` produce vídeo con el supuesto de aplanado; (j) RSS máximo de la prueba con 60 fotogramas a 128 px por debajo de 300 MB (memoria acotada); (k) `tam` impar o `bucles: 0` rechaza con mensaje antes de lanzar `ffmpeg`; (l) sin `ffmpeg` (`WARLAND_FFMPEG` roto): error `ffmpeg no disponible`, sin MP4 y los PNG de la misma llamada siguen escritos si se pidieron; (m) dos ejecuciones dan fotogramas idénticos (se comparan los PNG extraídos) y la misma lista de eventos de sonido.
- [ ] **Step 2:** `node --test tests/sim_video_generar.test.js` → FAIL.
- [ ] **Step 3: Implementar** `generarVideo` y la opción `conservarFotogramas`. Para cada fotograma: `camaraDeFotograma` + `mallasDeFotograma` + `construirEscenaJuego({t_s})` + `rasterizar`, escribir con `codificador.escribir`, y soltar la referencia al `rgba` antes del siguiente (nada de listas de imágenes). Un `finally` aborta el codificador y borra el directorio de trabajo.
- [ ] **Step 4:** el mismo comando → PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** `DIFERENCIAS.md`: duración, presupuesto, bucles, aplanado del alfa, memoria. `git commit -m "Vídeo: fotogramas en flujo hacia ffmpeg, presupuesto y JSON compañero" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

---

### Task 8: Flags de vídeo en la CLI

**Files:**
- Modify: `tools/simulador/animacion/cli.mjs`
- Test: `tests/sim_video_cli.test.js`

**Interfaces:**
- Consumes: `generarVideo` (Task 7), `localizarFfmpeg`.
- Produces (los nombres de §12.6 y los secundarios, estos últimos decisión de este plan):
  - `--video [archivo.mp4]` (el valor es opcional: si el siguiente argumento no empieza por `--` y termina en `.mp4` es el archivo; si no, `<nombre del escenario>.mp4` dentro de `--salida` o de un directorio temporal); escribe el MP4 y su JSON, **no** los PNG.
  - `--png` (junto con `--video`, añade los PNG de las capturas); `--sin-png` conserva su sentido.
  - `--fps <n>` (entero 1 a 60; por defecto 30 con vídeo), `--bucles <n>` (entero ≥ 1), `--duracion-max <s>` (por defecto 60), `--lado-max <px>` (por defecto 1080), `--cliente <nombre>` (qué cliente observa para el sonido).
  - `--comparar`, `--desfase` y `--recorte` (§12.6) llegan en la Task 11; hasta entonces son argumentos desconocidos.
  - Con `--video` la traza de stdout sigue siendo el JSON de la traza (como hoy) más `video: {archivo, json}` con nombres relativos; el resumen de stderr añade las líneas `vídeo: …` y `avisos del vídeo`; código 0 correcto, 2 traza con errores, 1 argumentos o `ffmpeg` ausente.
  - Sin `--calidad juego`, `--video` también es válido (sale el perfil `basica` con el fondo plano de siempre); el aviso `vídeo con perfil básico: sin luz, niebla ni cielo` lo dice.

- [ ] **Step 1: Escribir las pruebas (fallan).** (a) `--video out.mp4 --calidad juego --tam 64 --fps 30` con la criatura de fixture escribe `out.mp4` y `out.json` en `--salida`, sin PNG, y el JSON valida contra el contrato; (b) `--video --png` escribe también los PNG; (c) `--fps 0`, `--fps 200`, `--bucles 0`, `--tam 63` salen con código 1 y mensaje que nombra el flag; (d) `--video` sin `ffmpeg` (`WARLAND_FFMPEG` roto) sale con código 1, mensaje `ffmpeg no disponible: …` y, con `--png`, los PNG sí existen; (e) `--video` con perfil básico emite el aviso del perfil; (f) sin ninguna de las flags nuevas, stdout es idéntico byte a byte al de antes (`HASH_PLAN2`); (g) `--duracion-max 1` recorta con aviso en stderr y en el JSON; (h) la salida no contiene la ruta del directorio personal.
- [ ] **Step 2:** `node --test tests/sim_video_cli.test.js` → FAIL.
- [ ] **Step 3: Implementar** los flags en `parsear`/`uso`/`main`, reutilizando `valor` y `entero`. El archivo de salida se resuelve siempre bajo `--salida` o un directorio temporal: un `archivo.mp4` con directorios (`../x.mp4`, ruta absoluta) es error de argumentos, para no escribir donde no se pidió.
- [ ] **Step 4:** el mismo comando → PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** README: sección "Vídeo" y fila en "Para agentes" (flags, presupuestos, salidas, `ffmpeg` necesario, códigos de salida). `git commit -m "Vídeo: flags --video, --png, --fps, --bucles y límites en la CLI de animaciones" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

---

### Task 9: Detección del primer sonido en una grabación

**Files:**
- Create: `tools/simulador/animacion/arranque_audio.mjs`, `tests/sim_comparar_arranque.test.js`
- Test: `tests/sim_comparar_arranque.test.js`

**Interfaces:**
- Consumes: `decodificarAudio`, `sondear` (Task 6).
- Produces:
  - `detectarArranque(muestras: Float32Array, {tasa = 16000, ventana_ms = 10, ruido_ms = 500, factor = 8, minimo = 1e-3, sostenido_ms = 30}): {arranque_s: number, ruido_rms: number, umbral: number, claro: true} | {claro: false, motivo: 'sin_audio'|'sin_salto'|'ruido_alto'|'demasiado_corta', ruido_rms: number}`: energía RMS por ventana de 10 ms; el ruido de fondo es el RMS de los primeros 500 ms; el umbral es `max(minimo, factor × ruido_rms)`; el arranque es el inicio de la primera ventana que lo supera y se mantiene `sostenido_ms`. Es `'ruido_alto'` si el ruido de fondo ya supera `0.05` de RMS (grabación con música o ambiente) y `'demasiado_corta'` si hay menos de 0,5 s de audio.
  - `arranqueDeGrabacion(ruta: string): Promise<ResultadoArranque>` (decodifica la pista con `decodificarAudio` mono a 16 kHz; sin pista de audio devuelve `{claro: false, motivo: 'sin_audio'}`).
  - `arranqueDeSimulacion(cliente, eventosSonido: EventoSonidoMezcla[], ffmpegInfo): Promise<{arranque_s: number, id: string, t_s: number, silencio_inicial_ms: number} | undefined>`: el primer sonido que oye el cliente observado, con la latencia ya aplicada (`t_s` de la traza) más el silencio propio del `.ogg` (`medirSilencioInicial`), sobre el mismo criterio de umbral; `undefined` si no hay sonido.

- [ ] **Step 1: Escribir las pruebas (fallan).** Sobre señales sintéticas en memoria: (a) silencio de 0,5 s con ruido gaussiano de RMS 0,002 y un tono de 880 Hz de 0,3 s desde 1,25 s: `arranque_s` en 1,25 ± 0,02 y `claro: true`; (b) solo ruido: `sin_salto`; (c) ruido de fondo RMS 0,08 desde el principio: `ruido_alto`; (d) 0,3 s de audio: `demasiado_corta`; (e) un tono que ya suena en los primeros 0,5 s (`ruido_rms` alto): `ruido_alto`, no se inventa un arranque; (f) un click de 5 ms (menos que `sostenido_ms`) no cuenta. Con ffmpeg: (g) `arranqueDeGrabacion(crearVideoPitido({pitido_en_s: 1.25, duracion_s: 3}))` da 1,25 ± 0,034 (un fotograma a 30 fps); (h) un MP4 sin pista de audio da `sin_audio`; (i) `arranqueDeSimulacion` con un sonido a `t_s` 0,75 y un `.ogg` con 0,2 s de silencio inicial da 0,95 ± 0,03 y `silencio_inicial_ms` ≈ 200; con dos sonidos devuelve el de menor `t_s` aunque estén desordenados; sin sonidos, `undefined`.
- [ ] **Step 2:** `node --test tests/sim_comparar_arranque.test.js` → FAIL.
- [ ] **Step 3: Implementar** (RMS por ventanas sin dependencias; los umbrales son constantes con nombre al principio del archivo y se vuelcan a los supuestos de la comparación).
- [ ] **Step 4:** el mismo comando → PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** `DIFERENCIAS.md`: cómo se detecta el arranque, qué lo puede engañar (música, ambiente), por qué pide `--desfase`. `git commit -m "Comparación: detección del primer sonido por energía sobre el ruido de fondo" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

---

### Task 10: Vídeo lado a lado y lámina de fotogramas emparejados

**Files:**
- Create: `tools/simulador/animacion/comparar.mjs`, `tests/sim_comparar_lado.test.js`
- Test: `tests/sim_comparar_lado.test.js`

**Interfaces:**
- Consumes: `generarVideo` (Task 7, produce el vídeo de la simulación), `arranqueDeGrabacion`/`arranqueDeSimulacion` (Task 9), `sondear`, `ejecutarFfmpeg`, `decodificarImagen`, `pngDesdeRgba`.
- Produces: `compararConGrabacion({videoSimulacion: {archivo, json}, grabacion: string, salida: string, nombre: string, desfase_s?: number, recorte?: [x,y,w,h], laminas = 8, ffmpegInfo}): Promise<{lado_a_lado: string, lamina: string, json: string, meta: ResultadoComparacion}>`:
  - **Desfase** = tiempo de la grabación en el que cae el `t = 0` de la simulación: `arranque_grabacion_s − arranque_simulacion_s` (automático) o `desfase_s` (manual, que manda siempre). Sin `desfase_s` y sin detección clara (cualquier `claro: false`, o simulación sin sonidos) **no genera nada**: lanza `ErrorComparacion` con `motivo` y el texto `no hay un arranque de sonido claro (<motivo>); pasa --desfase <segundos>` (código 1 en la CLI). El desfase usado y su origen salen siempre en el resultado y en los avisos.
  - **Tramo común** de la simulación: `[max(0, −desfase), min(duracionSim, duracionGrabacion − desfase)]`; si no es positivo, `ErrorComparacion` (`la grabación y la simulación no se solapan con ese desfase`). El vídeo lado a lado dura ese tramo (el más corto de los dos).
  - **Encuadre**: `recorte` se aplica a la grabación antes de escalar; si cae fuera del encuadre o `w`/`h` ≤ 0, `ErrorComparacion` sin tocar nada. La grabación se escala sin deformarla a la **misma altura** que la simulación; si su ancho escalado supera dos veces esa altura se escala para que quepa y se rellena con bandas negras; el ancho se redondea a par. El recorte y el escalado se apuntan en el resultado; nunca se afirma que el encuadre sea el mismo (`supuestos`).
  - **Lado a lado**: `hstack` con la simulación a la izquierda y la grabación a la derecha, `drawtext` con el tiempo de la simulación si `ffmpeg` trae el filtro `drawtext` (si no, se omite el rótulo con aviso `sin drawtext: el vídeo no lleva rótulo de tiempo`); audio: simulación en el canal izquierdo y grabación en el derecho (decisión de este plan, anotada como supuesto), a 48 kHz.
  - **Lámina**: `laminas` (por defecto 8) instantes `t_i = t0 + (i + 0.5) · (t1 − t0) / laminas` de la simulación; para cada uno, un fotograma de la simulación y uno de la grabación (`t_i + desfase`) extraídos con `ffmpeg … -frames:v 1 -f image2pipe -c:v png`, escalados con el mismo criterio y compuestos en un PNG de 4 columnas por 2 filas de pares (simulación sobre grabación en cada celda, 4 px de separación, sin texto: los tiempos están en el JSON); `fotogramas_lamina` del resultado lleva los dos listados.

- [ ] **Step 1: Escribir las pruebas (fallan).** Con la simulación sintética de la Task 7 (2 s, sonidos a 0,5 y 1,5 s con latencia) y `crearVideoPitido({duracion_s: 4, pitido_en_s: 1.25, ancho: 320, alto: 180})` (escenario 4 del spec): (a) con detección automática el `desfase_s` está a ±1 fotograma de `1,25 − arranque_simulacion_s` (el pitido de la grabación contra el primer sonido oído en la simulación) y `origen_desfase === 'automatico'`; (b) `sondear` del lado a lado da la duración del tramo común (±1 fotograma), alto igual al de la simulación y ancho `64 + round(64·320/180)` redondeado a par para `tam: 64`; (c) con `desfase_s: 0.5` manual el resultado dice `manual` y el tramo común es `[0, min(2, 3.5)]`; (d) un `desfase_s` de 10 s lanza `ErrorComparacion` de no solapamiento; (e) una grabación sin sonido y sin `--desfase` lanza el error que pide `--desfase`, y con `--desfase` funciona; (f) la lámina es un PNG válido con 4×2 pares y `fotogramas_lamina` tiene 8 instantes repartidos por igual dentro del tramo común (los instantes caen dentro de él y la diferencia entre consecutivos es constante); (g) `recorte: [0,0,160,90]` da el mismo alto y un ancho acorde y lo apunta en el JSON, un recorte `[300,0,100,90]` (fuera de 320) lanza error; (h) una grabación ultra ancha (1000×100) se escala con bandas y el alto se mantiene; (i) un archivo que no es un vídeo lanza `ErrorComparacion` con mensaje, sin MP4 a medias; (j) nada se escribe fuera de `salida` y la grabación no se modifica (hash antes y después); (k) en el canal izquierdo del audio hay un arranque en el instante de la simulación y en el derecho en el de la grabación, ±1 fotograma del tramo.
- [ ] **Step 2:** `node --test tests/sim_comparar_lado.test.js` → FAIL.
- [ ] **Step 3: Implementar** `compararConGrabacion` y `ErrorComparacion`. El filtro de vídeo se arma con `crop` (si hay recorte), `scale`+`pad` y `hstack`; el tramo común se aplica con `-ss`/`-t` sobre ambas entradas.
- [ ] **Step 4:** el mismo comando → PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** `DIFERENCIAS.md`: la comparación es visual, no mide parecido; el encuadre manual; audio por canales. `git commit -m "Comparación: vídeo lado a lado y lámina de fotogramas emparejados" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

---

### Task 11: Flags de comparación y documentación de grabación

**Files:**
- Modify: `tools/simulador/animacion/cli.mjs`, `tools/simulador/README.md`, `tools/simulador/DIFERENCIAS.md`
- Test: `tests/sim_comparar_cli.test.js`

**Interfaces:**
- Consumes: `compararConGrabacion`, `ErrorComparacion` (Task 10), `generarVideo` (Task 7).
- Produces: `--comparar <grabacion.mp4>` (implica `--video`; la grabación debe existir y se abre en solo lectura), `--desfase <segundos>` (número, puede ser negativo), `--recorte x,y,w,h` (cuatro enteros ≥ 0, `w` y `h` > 0), `--laminas <n>` (entero 1 a 16, por defecto 8). Salidas en `--salida` o un directorio temporal: `<nombre>_lado_a_lado.mp4`, `<nombre>_lamina.png` y `<nombre>_comparacion.json`; stdout lleva `comparacion: {desfase_s, origen_desfase, lado_a_lado, lamina, json}` con nombres relativos. Códigos: 0 correcto; 1 si falta `ffmpeg`, argumentos inválidos, grabación ilegible o `ErrorComparacion` (incluido el que pide `--desfase`); 2 si la traza trae errores. Una salida que apuntaría dentro de `evidencias/` sin que se pase `--salida` explícitamente a ese directorio es error de argumentos.

- [ ] **Step 1: Escribir las pruebas (fallan).** (a) Con la simulación y la grabación sintética de la Task 10: la CLI escribe los tres archivos, imprime el desfase usado y el código es 0; (b) `--comparar` sin `--desfase` y con una grabación muda: código 1 y el mensaje contiene `--desfase`, sin archivos creados; (c) `--comparar noexiste.mp4`: código 1; (d) `--recorte 1,2,3` y `--desfase abc` dan código 1 con mensaje que nombra el flag; (e) `--comparar` no modifica la grabación (hash igual) ni crea nada fuera de `--salida`; (f) sin `--comparar`, stdout es idéntico al de la Task 8.
- [ ] **Step 2:** `node --test tests/sim_comparar_cli.test.js` → FAIL.
- [ ] **Step 3: Implementar** los flags y la salida; escribir README: tabla de flags de vídeo y comparación en "Para agentes" (qué pedir, qué leer del JSON, cómo interpretar el desfase y cuándo repetir con `--desfase`) y la sección **"Grabar para comparar"** con: bajar a 0 en el juego las categorías de sonido ambiente, clima, bloques y música; grabar **solo el audio de la aplicación del juego** (por ejemplo, la captura de aplicación de OBS con PipeWire), sin otros sonidos del PC; sin interfaz (F1) y con encuadre estable; empezar a grabar unos segundos antes del primer sonido (hacen falta 0,5 s de silencio para medir el ruido de fondo); dejar la grabación en `evidencias/` (carpeta ignorada por git, la herramienta no escribe ahí). `DIFERENCIAS.md`: todas las aproximaciones de la comparación en un apartado.
- [ ] **Step 4:** el mismo comando → PASS; `npm test` verde.
- [ ] **Step 5: Commit.** `git commit -m "Comparación: flags --comparar, --desfase, --recorte y guía para grabar" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

---

### Task 12: Aceptación condicionada, rendimiento final y cierre de documentación

**Files:**
- Create: `tests/sim_calidad_juego_real.test.js`
- Modify: `tools/simulador/README.md`, `tools/simulador/DIFERENCIAS.md`, `tools/simulador/dibujo/perfil_juego.js` (solo si la medición manda bajar `TAM_JUEGO`)
- Test: `tests/sim_calidad_juego_real.test.js`, `tests/sim_juego_rendimiento.test.js`

**Interfaces:**
- Consumes: todo lo anterior; el escenario y el helper de la prueba condicionada `tests/sim_script_real.test.js` (se reutiliza `escenarioColoso(...)`: si no es importable, se extrae a `tests/helpers/escenario_coloso.mjs` sin cambiar la prueba existente y esta pasa a importarlo); `rutaExterna`, `localizarCliente`.
- Produces: nada que consuman otras tareas.

- [ ] **Step 1: Escribir las pruebas (fallan).** (a) `tests/sim_juego_rendimiento.test.js` (sin condición, con `ffmpeg`): `medirRendimiento` con el perfil `juego` completo, `tam: 1024`, 30 fotogramas, y comprobación de que `rss_max_mb < 600` y que la proyección a 300 fotogramas es coherente; si falta `ffmpeg` se omite con `AVISO`. (b) `tests/sim_calidad_juego_real.test.js`, condicionada a `WARLAND_EXTERNAL_ROOT` (cada `test` con `skip: omitir(...)` y `console.warn('AVISO: …')` visible): (i) el vídeo de la salida del coloso con su sonido: `ffprobe` da un fps y duración coherentes con el escenario (escenario de `tests/sim_script_real.test.js`, observado el cliente principal), la pista decodificada tiene su arranque de sonido a ±1 fotograma del instante con latencia de la traza **menos** el silencio inicial del `.ogg`, y el JSON compañero trae los avisos y los supuestos `sin calibrar`; (ii) la comparación con una grabación del usuario: si existe un archivo `evidencias/coloso.mp4` (o el que fije `WARLAND_GRABACION`), se compara en solo lectura con salida a un directorio temporal, se comprueba que el desfase tiene origen y está dentro del tramo, y que la grabación no cambió (hash); si no existe, `console.warn('AVISO: sin grabación del usuario en evidencias/; se omite la comparación')` y la prueba se marca omitida. La prueba no escribe en `evidencias/`.
- [ ] **Step 2:** `node --test tests/sim_juego_rendimiento.test.js tests/sim_calidad_juego_real.test.js` → FAIL (la de rendimiento por helpers que faltan; la real omitida o fallando según la raíz externa).
- [ ] **Step 3: Medir y cerrar §12.8.** Ejecutar `node tools/simulador/animacion/medir_rendimiento.mjs --tam 1024 --fps 30 --segundos 10` con el perfil real (la Task 12 implementa `--perfil juego` en el script, que la Task 1 dejó reservado) y anotar el resultado en `DIFERENCIAS.md`. Si `proyeccion_clip_s > 180` o `rss_max_mb > 600`, cambiar `TAM_JUEGO` a 768 en `perfil_juego.js`, anotarlo en `DIFERENCIAS.md` y en el README y actualizar las pruebas que dependan del tamaño por defecto; si no, dejar 1024 y anotar el tope medido.
- [ ] **Step 4:** los mismos comandos → PASS (o omitidas con `AVISO`); `npm test` verde.
- [ ] **Step 5: Documentación final y commit.** README, "Para agentes": receta de extremo a extremo (generar vídeo de un mob con `--calidad juego`, leer fotogramas y JSON, comparar con una grabación), lista de límites, lo que no se aproxima y los pasos pendientes (calibración de luz con 4 a 6 capturas `luz_<mob>_dia.png`/`luz_<mob>_noche.png` en `evidencias/`; Plan B de partículas; botón de la página). `DIFERENCIAS.md`: resumen de todo lo aproximado, con la luz **sin calibrar** en primer lugar. `git commit -m "Calidad juego: aceptación condicionada, rendimiento medido y documentación final" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

---

## Autorrevisión

**Cobertura del spec.** §6.1: luz de entidad con los valores de §12.1, nivel de luz y curva `b/(4−3b)` (Task 2), niebla 4→8 radios, cielo, suelo de 8 radios con `grass_top` leído en memoria y color plano con aviso, mancha (Task 3), brillo animado con t = 0 en el PNG suelto (Task 4), 1024 px por defecto, vecino más cercano y `fondo` (Tasks 2, 3 y 5). §6.3 y §12.4/12.5/12.6: vídeo H.264 + AAC, `adelay`+`amix`, estéreo 48 kHz sin 3D, sonido sin archivo omitido con aviso, silencio inicial del `.ogg` anotado, 60 s y 1080 px con corte y aviso, `--bucles`, `--video` sin PNG y `--png`, `ffmpeg` ausente con error claro (Tasks 6 a 8). §6.4 y §12.7: arranque por energía con ruido de los primeros 0,5 s, primer sonido oído con latencia, mismo alto con bandas, el más corto, lámina de 8, `--desfase`/`--recorte`, pedir `--desfase` si no hay salto claro, aviso de la sección "Grabar para comparar" (Tasks 9 a 11). §8: escenarios 1 (Task 1 y los hashes siguen pasando en cada tarea), 2 (Tasks 2 y 3), 3 (Task 7), 4 (Task 10), 6 (Task 12; la calibración queda como paso posterior, `CALIBRADO` es una constante en un módulo), 7 (Tasks 1, 7 y 12); el escenario 5 (partículas) es del Plan B. §12.8: Task 1 y Task 12. README "Para agentes" y `DIFERENCIAS.md`: en las Tasks 5, 6, 7, 8, 10, 11 y 12. Sin tocar `web/`: ninguna tarea modifica ese directorio.

**Escaneo de pasos.** Cada paso nombra archivo, firma o valor; las pruebas llevan los números del spec (±1 fotograma, 1,25 s, 8 fotogramas, 600 MB, 180 s, 60 s, 1080 px, 4 y 8 radios, 0,4 y 0,6). Los cuerpos de función no se escriben; los únicos valores abiertos están declarados como decisiones propias (abajo).

**Consistencia de tipos.** `EscenaJuego` y `ParametrosJuego` (Task 2 y 3) los usan las Tasks 4, 5 y 7; `EventoSonidoMezcla` (Task 6) lo usan las Tasks 7 y 9; `generarVideo` (Task 7) lo consumen las Tasks 8, 10 y 11; `ResultadoArranque` (Task 9) lo consume la Task 10; `ErrorComparacion` (Task 10) lo captura la CLI de la Task 11; `medirRendimiento` (Task 1) se reutiliza en la Task 12 con `--perfil juego`.

**Review Focus.** 1 → Tasks 6, 7 y 8; 2 → Task 7; 3 → Tasks 6 y 7; 4 → Tasks 9, 10 y 11; 5 → Tasks 2, 3, 5 y 7.

**Proporción.** El plan es más largo que el spec porque cierra interfaces entre doce tareas que tocan rasterizador, procesos externos y CLI; ninguna tarea trae cuerpos de función.

## Decisiones tomadas en el plan

1. **(decisión del orquestador, §12)** Constantes de luz 0,4 / 0,6, curva `b/(4−3b)`, niebla 4→8 radios, disco de suelo de 8 radios, horizonte a los pies, `grass_top` con verde de llanura, mancha redonda, brillo animado con el reloj de la línea de tiempo (t = 0 en el PNG suelto), mezcla estéreo 48 kHz sin 3D, límites 60 s y 1080 px, `--video` sin PNG, benchmark de §12.8 como primera tarea, calibración de luz posterior.
2. **(decisión del plan, corregible)** Las constantes numéricas que el spec deja a quien construya (direcciones de las dos luces, `NIVELES` de `noche` y `cueva`, colores de cielo, verde de llanura, radio y alfa de la mancha, velocidad y tinte del brillo, umbral 8× y 10 ms del detector) van todas en `dibujo/perfil_juego.js` y `animacion/arranque_audio.mjs` como constantes con nombre y salen en los supuestos; al calibrar se cambia solo ese archivo y `CALIBRADO` pasa a `true`.
3. **(decisión del plan, corregible)** El suelo y la mancha se añaden como caras **después** del encuadre, para que el suelo no cambie el tamaño de la entidad en el cuadro (el encuadre sigue calculándose con las caras de la entidad). La niebla usa el color de horizonte del cielo y se aplica también a los emisivos.
4. **(decisión del plan, corregible)** El vídeo no usa `traza.reproducirHasta` (re-simula desde cero en cada llamada: cuadrático) sino `guardarFotogramas` de `simular`, con `supuestos.fps = --fps`; los fotogramas se cuelgan de la traza como propiedad no enumerable para no cambiar el JSON. El implementador debe confirmar que la salida de `simular` es la misma (misma pose) que la de `reproducirHasta`, y si no lo es, avisar.
5. **(decisión del plan, corregible)** El sonido elegido es siempre el índice 0 de la definición (lo que ya hace `linea_tiempo.js`); el spec habla de elegir la variante con `semilla_random`, pero hoy la traza no lo hace, así que el vídeo reproduce lo que dice la traza. Si se corrige en el motor, el vídeo lo hereda. `volumen` y `tono` salen de `sound_definitions` (nueva exportación aditiva `ajustesSonido`); los `volumen`/`tono` de las marcas de script no llegan a la traza y no se aplican (queda en `DIFERENCIAS.md`).
6. **(decisión del plan, corregible)** El MP4 siempre lleva pista de audio (silenciosa si no hay sonidos); el fondo transparente se aplana sobre negro con supuesto; el tamaño máximo de `--tam` pasa a 1080 solo con `juego`, y un tamaño impar es error en vídeo (H.264 `yuv420p` pide dimensiones pares).
7. **(decisión del plan, corregible)** Flags secundarios (§11 los deja a quien construya): `--png`, `--fps`, `--bucles`, `--duracion-max`, `--lado-max`, `--cliente`, `--laminas`, `--luz`, `--fondo`. El audio del vídeo lado a lado va simulación a la izquierda y grabación a la derecha. La lámina es un PNG de 4×2 pares sin texto (los tiempos van en el JSON); el rótulo de tiempo del vídeo usa `drawtext` si `ffmpeg` lo tiene.
8. **(decisión del plan, corregible)** Definición de desfase: tiempo de la grabación en el que cae el `t = 0` de la simulación; el tramo común y los instantes de la lámina (`t0 + (i + 0.5)·(t1 − t0)/8`) salen de ahí. Sin detección clara el CLI sale con código 1 y pide `--desfase`, sin generar nada.
9. **(decisión del plan, corregible)** La medición de rendimiento de la Task 1 usa el rasterizador actual (antes de que exista el perfil) como primera cota y se repite con el perfil completo en la Task 12; si la segunda medición manda bajar a 768 px, el cambio es una constante.
10. **Fuera de este plan** (seguimientos): Plan B (partículas, spec §6.2 y §12.9), la tarea de página (spec §6.5, tras Warland Studio) y el paso corto de calibración de la luz con las capturas del usuario.
