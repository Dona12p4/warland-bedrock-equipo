# Calidad "juego" en la página: selector de calidad y "Exportar vídeo" · plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** en la pestaña Animaciones de Warland Studio, elegir la calidad del dibujo (`basica` / `juego`) y la luz (día, noche, cueva) y exportar el escenario elegido a vídeo MP4 con sonido, con vista previa en la propia página.

**Architecture:** la página ya dibuja con los mismos módulos que la CLI (`tools/simulador/dibujo/`); el selector solo pasa el perfil `juego` a `dibujarFotograma` construyendo la escena con `construirEscenaJuego`, igual que `animacion/ejecutar.mjs`. El vídeo se genera en el servidor local con un endpoint nuevo que llama directamente a `ejecutarAnimacion` + `generarVideo` (la CLI no se toca), con las mismas reglas de seguridad que `POST /api/animacion/script`.

**Tech Stack:** Node (ESM), `node:test`, ffmpeg del sistema (ya requerido por la CLI). Sin dependencias nuevas.

**Spec:** `warland_api/docs/superpowers/specs/2026-12-16-calidad-juego-imagen-video-design.md` §6.5 (y §6.1, §6.3).

## Global Constraints

- Las reglas del endpoint de vídeo son las del de scripts (`animacion/servicio.mjs`, `ejecutarScript`): `Origin` obligatorio e igual al propio (403), `Content-Type: application/json` (415), cuerpo ≤ 2048 bytes (413), escenario por id de `listarEscenariosAnimacion` y origen por id de `origenesDisponibles()` (404), nunca rutas del cliente, nunca `confiarOrigen`.
- Una ejecución a la vez: el endpoint de vídeo comparte el candado `ocupado` del de scripts (409).
- Salida solo a la carpeta de trabajo del servidor, nunca a `evidencias/` ni a una ruta del cliente; las respuestas llevan nombres de archivo, nunca rutas absolutas.
- `web/*.js` sin `innerHTML`, `outerHTML`, `insertAdjacentHTML` ni `cssText`; los ids actuales se conservan (guarda en `tests/sim_studio_vistas.test.js`).
- `'basica'` sigue idéntica, byte a byte (los hashes fijados de las pruebas no cambian).
- La comparación con grabación sigue solo en la CLI.
- Sin ffmpeg, el botón no rompe la página: el endpoint responde 503 con mensaje claro y la página lo muestra.
- Lo que importa la página es isomórfico: nada de `web/` importa módulos con `node:*` (p. ej. `animacion/escenario_animacion.mjs`); las validaciones que necesite la página viven en un `.js` sin dependencias de Node.
- Mensajes en español, sin rutas personales.

## Review Focus

1. Dos exportaciones o un script y una exportación a la vez: la segunda recibe 409 y la página lo dice; el candado se libera aunque ffmpeg falle.
2. Un `archivo` manipulado al descargar (`../`, ruta absoluta, nombre que no generó el servidor): 404, nunca sirve otro archivo.
3. Cambiar de escenario mientras se exporta: el resultado tardío no se pinta sobre el escenario nuevo (comprobación de vigencia, como `cambiarSeleccion`).
4. La exportación tarda o supera el presupuesto: el botón queda desactivado mientras dura y vuelve a activarse con el resultado o el error.
5. Pasar por el lanzador (`lanzador.mjs`): el POST nuevo llega al hijo con las mismas reglas (y su límite de cuerpo queda en 2048, no 4096); la descarga GET pasa por el proxy genérico, que no exige `Origin` (un `<a href>`/`<video src>` no lo envía).

---

### Task 1: Selector de calidad en la pestaña Animaciones

**Files:**
- Modify: `tools/simulador/web/animaciones_modelo.js` (`dibujar(t_s, {tam, cliente, calidad})`)
- Modify: `tools/simulador/web/animaciones.js` (selectores `anim_calidad` y `anim_luz` junto a `anim_vista`)
- Create: `tools/simulador/animacion/calidad.js` (validadores isomórficos `errorCalidad`, `errorLuz`, `errorFondo`, movidos desde `escenario_animacion.mjs`, que los reexporta)
- Modify: `tools/simulador/animacion/servicio.mjs` (`CAMPOS_ESCENARIO` añade `calidad`, `luz`, `fondo`)
- Test: `tests/sim_anim_modelo.test.js`, `tests/sim_studio_vistas.test.js`, `tests/sim_anim_servidor.test.js`

**Interfaces:**
- Produces: `dibujar(t_s, {tam = 256, cliente, calidad = 'basica', luz})` en el control de la pestaña. Con `'juego'` construye la escena con `construirEscenaJuego({mallas, luz, fondo, texturas, t_s, avisos})` y `fondoDeJuego(fondo)` exactamente como `animacion/ejecutar.mjs`; `luz` = la del selector, o la del escenario, o `dia`; `fondo` = el del escenario o el de `PERFIL_JUEGO`. Con `'basica'` el resultado es idéntico al actual.
- Produces: `<select id="anim_calidad">` con `basica` ("Básica") y `juego` ("Juego (aproximado)"); valor inicial = `calidad` del escenario o `basica`. `<select id="anim_luz">` con `escenario` ("Luz del escenario"), `dia`, `noche`, `cueva`, visible solo con calidad `juego`.
- Con `juego`, los supuestos del perfil (incluidas las constantes "sin calibrar" de `describirPerfil`) aparecen en la lista de supuestos aplicados de la pestaña; al cambiar de calidad se limpian los avisos de dibujo de la calidad anterior.
- Texturas del perfil: `grass_top` y `enchanted_item_glint` por la ruta `/vanilla/` que ya sirve la página; un 404 (sin cliente instalado) se recuerda para no repetir la petición en cada fotograma y da el aviso normal de colores planos, nunca `mostrarError`.
- El aviso de imagen vacía no puede depender de `alfa === 0` con fondo de cielo: con `juego`, la detección de "entidad no dibujada" se hace sobre el dibujo sin fondo (o se omite con `juego`, diciéndolo en el aviso).

- [ ] **Step 1: pruebas que fallan**
  - `sim_anim_modelo`: `dibujar(t, {calidad: 'basica'})` da el mismo `rgba` (hash) que `dibujar(t)`; `dibujar(t, {calidad: 'juego'})` da un `rgba` distinto y con cielo (el píxel de la esquina superior no es el fondo básico); `luz: 'noche'` da un cielo distinto de `dia`; calidad desconocida → el mensaje de `errorCalidad`; un 404 de textura vanilla se pide una sola vez en 10 fotogramas; tras volver de `juego` a `basica` no queda ningún aviso de `juego`; con `juego` los supuestos aplicados incluyen "sin calibrar".
  - `sim_studio_vistas`: existen `#anim_calidad` y `#anim_luz` (oculto con `basica`); cambiarlos vuelve a dibujar; la guarda de `innerHTML` y los ids conservados siguen pasando; ningún `web/*.js` importa un `.mjs` con `node:`.
  - `sim_anim_servidor`: el escenario servido por `/api/animacion/escenario` incluye `calidad`, `luz` y `fondo` cuando el archivo los trae.
- [ ] **Step 2:** fallan.
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** pasan; `npm test` completo.
- [ ] **Step 5:** commit por ruta.

### Task 2: Endpoint `POST /api/animacion/video` y descarga

**Files:**
- Modify: `tools/simulador/animacion/servicio.mjs` (rutas `POST /api/animacion/video` y `GET /api/animacion/video?archivo=<nombre>`)
- Modify: `tools/simulador/servidor.mjs` (L~150: admitir el POST nuevo), `tools/simulador/lanzador.mjs` (L~148: reenviar el POST nuevo con sus comprobaciones y límite 2048; el GET de descarga ya pasa por el proxy genérico)
- Test: `tests/sim_anim_servidor.test.js`, `tests/sim_lanzador.test.js`

**Interfaces:**
- Produces: `POST /api/animacion/video` con cuerpo `{escenario: string, origen?: string, calidad?: 'basica'|'juego', luz?: 'dia'|'noche'|'cueva'}` → 200 `{archivo: '<nombre>.mp4', escenario, calidad, luz, duracion_s, tam, avisos, supuestos}`; 400/403/404/409/413/415 como el de scripts; 503 si falta ffmpeg; 422 si la traza tiene errores o la criatura no se encuentra (`ErrorCriatura`), con el mensaje limpio y sin rutas. Llama a `ejecutarAnimacion({..., conservarFotogramas: true, calidad, luz})` y, sin errores, a `generarVideo` con `fps` 30 y el tamaño por defecto del perfil; nunca abre las `fuentes` que declare el escenario por su cuenta, solo las del servidor.
- El mensaje del 409 pasa a ser genérico ("Ya hay otra ejecución en curso (script o vídeo)") para los dos endpoints.
- Produces: `GET /api/animacion/video?archivo=<nombre>` sirve el MP4 en flujo (`fs.createReadStream`, `Content-Type: video/mp4`) solo si `<nombre>` cumple `^[A-Za-z0-9_-]+\.mp4$` y existe en la carpeta de vídeos; si no, 404. No exige `Origin` (las descargas y `<video>` no lo envían); `comprobarAcceso` (Host) sigue aplicando. `shortcut: sin soporte de Range; añadirlo si el <video> no deja buscar en clips largos.`
- Carpeta de vídeos: opción del servidor `dirVideos`; por defecto `<os.tmpdir()>/warland-simulador-videos`, creada al primer uso. Se conservan los 10 MP4 más recientes: al crear uno nuevo se borran los más antiguos (y su `.json`). Nombre: `<escenario>_<calidad>_<AAAAMMDD-HHMMSS-mmm>` más un contador si ya existe.
- El candado se libera en `finally` aunque ffmpeg falle; si el servidor se cierra mientras exporta, el proceso de ffmpeg activo se termina.

- [ ] **Step 1: pruebas que fallan** (servidor real en puerto efímero, como las del script; las que generan vídeo usan `omitirSinFfmpeg()`):
  - éxito: POST con un escenario de la fixture → 200, `archivo` sin `/`, y el GET de ese `archivo` (sin cabecera `Origin`) devuelve `Content-Type: video/mp4` con bytes > 0.
  - reglas: sin `Origin` 403, `text/plain` 415, cuerpo de 5000 bytes 413, escenario o origen fuera de lista 404, `calidad: 'ultra'` y `luz: 'atardecer'` 400; criatura ausente 422 sin rutas.
  - limpieza: con 11 exportaciones (o 11 archivos sembrados) quedan 10 MP4; dos exportaciones en el mismo segundo no se pisan.
  - candado: un POST de vídeo y uno de script a la vez → uno recibe 409; tras un fallo de ffmpeg simulado el siguiente POST ya no da 409.
  - descarga: `archivo=../x.mp4`, `archivo=/etc/passwd`, `archivo=x.json`, un nombre válido que no existe → 404.
  - sin ffmpeg (forzado por opción de prueba) → 503 con mensaje en español.
  - lanzador: el POST pasa por el proxy con sus reglas (sin `Origin` → 403; cuerpo de 3000 bytes → 413) y la descarga GET llega al hijo.
- [ ] **Step 2:** fallan.
- [ ] **Step 3:** implementar las rutas en `servicio.mjs`, `servidor.mjs` y `lanzador.mjs`.
- [ ] **Step 4:** pasan; `npm test` completo en los dos modos (con y sin `WARLAND_EXTERNAL_ROOT`).
- [ ] **Step 5:** commit por ruta.

### Task 3: Botón "Exportar vídeo" y documentación

**Files:**
- Modify: `tools/simulador/web/animaciones_modelo.js` (`exportarVideo()` usa `pedir` con POST y devuelve el resultado o el error)
- Modify: `tools/simulador/web/animaciones.js` (botón `anim_exportar` en la fila de `anim_jugar`; enlace de descarga creado con `el('a', {href, download, texto})`; comentario de L~43 "el único POST" corregido)
- Modify: `tools/simulador/README.md` (sección "Pestaña Animaciones": selector y botón, reglas del endpoint; L~422/426 dejan de decir "pendiente"), `tools/simulador/DIFERENCIAS.md` (la página exporta con las mismas aproximaciones que la CLI)
- Test: `tests/sim_anim_modelo.test.js`, `tests/sim_studio_vistas.test.js`

**Interfaces:**
- Consumes: endpoint de la Task 2; `#anim_calidad` de la Task 1.
- Produces: botón `#anim_exportar` ("Exportar vídeo"). Al pulsarlo: se desactiva y muestra "Generando vídeo… con calidad juego puede tardar un par de minutos"; envía `{escenario, origen, calidad, luz}` del estado actual; con 200 muestra un `<video controls>` pequeño con el clip, un enlace "Descargar vídeo" con `download` y la etiqueta `<escenario> · <calidad> · <luz> · <duración> s · <tam> px`, y los avisos; con error muestra el mensaje (409: "Ya hay otra ejecución en curso"; 503: "Falta ffmpeg en el equipo"; 422: el error de la traza). Se reactiva siempre al terminar. Si el escenario cambió mientras tanto, el resultado no se muestra. Sin escenario seleccionado, el botón está desactivado y una línea visible lo explica. Junto al botón, una línea fija: "Exporta el escenario guardado con la calidad y la luz elegidas; no incluye los cambios hechos en la pestaña (eventos, vista, duración, propiedades, supuestos)".

- [ ] **Step 1: pruebas que fallan**: modelo con `peticion` falsa (200 → resultado con `archivo`; 409, 503 y 422 → mensajes de arriba; respuesta tardía tras cambiar de escenario → descartada); vistas con DOM falso (`#anim_exportar` existe, desactivado sin escenario con la línea visible, se desactiva durante la petición y se reactiva, aparecen el `<video>` y el enlace con `download` y la etiqueta); guarda de `innerHTML` y ids conservados.
- [ ] **Step 2:** fallan.
- [ ] **Step 3:** implementar y actualizar la documentación.
- [ ] **Step 4:** pasan; `npm test` completo; prueba manual con la receta de captura del README ("Para agentes", punto 7): Brave flatpak sin ventana con perfil temporal, pestaña Animaciones, calidad `juego`, exportar un escenario corto y comprobar que se descarga.
- [ ] **Step 5:** commit por ruta.

## Decisiones tomadas en el plan

1. **(decisión del plan, corregible)** El vídeo de la página exporta el escenario guardado elegido con la calidad y la luz de los selectores, no los demás cambios hechos a mano en la pestaña. Es un recorte de alcance de esta primera versión (la seguridad solo exige que el origen sea un id de lista fija); aceptar `vista` o `hastaTick` validados es una ampliación posible.
2. **(decisión del plan, tras Neon)** Además de la calidad hay un selector de luz (día, noche, cueva o la del escenario), visible solo con `juego`, porque ver el mob de día y de noche es el uso principal del perfil.
3. **(decisión del plan)** La vista previa mantiene 256 px; el vídeo usa el tamaño por defecto del perfil (`PERFIL_JUEGO.TAM_JUEGO` con `juego`), medido en el Plan A por debajo de 3 min para 10 s.
4. **(decisión del plan)** El endpoint comparte el candado del de scripts; el mensaje del 409 pasa a ser genérico.
5. **(decisión del plan, tras Neon)** Los vídeos van a una carpeta del servidor en el directorio temporal y se conservan los 10 más recientes.
6. **(decisión del plan, tras Neon)** La CLI no se refactoriza: el endpoint llama a `ejecutarAnimacion` + `generarVideo` directamente. El JSON compañero no se sirve a la página (la pestaña ya muestra avisos y supuestos). Sin parámetro `fps` en el endpoint.

## Aportaciones de Neon (segunda opinión, 2026-12-16)

Adoptadas: texto exacto de qué se exporta; vista previa con `<video>` y etiqueta del clip; "Juego (aproximado)" y supuestos del perfil visibles; aviso de espera; validadores isomórficos (no importar `.mjs` con `node:` desde la página); dos texturas vanilla y 404 recordado; aviso de imagen vacía con cielo y limpieza de avisos al cambiar de calidad; vigencia del resultado; nombres sin colisión; límite 2048 en el lanzador; descarga sin `Origin` y en flujo; `ErrorCriatura` → 422; selector de luz; limpieza de los 10 más recientes; quitar refactor de la CLI, `fps` y JSON.

No adoptadas: tamaño de vídeo elegible (512 px) — el Plan A midió 1024 px dentro de presupuesto; se añade si el usuario lo pide. Cancelar la exportación al cerrar la pestaña — basta con liberar el candado en `finally` y matar ffmpeg al cerrar el servidor.
