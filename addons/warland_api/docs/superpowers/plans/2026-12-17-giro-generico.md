# Generador de giro genérico Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Ejecución decidida: subagent-driven (Sonnet implementa, Hydrogen revisa cada tarea, Opus revisión final).

**Goal:** Herramienta `tools/giro/` de Warland API que renderiza N vistas giratorias de un modelo de cubos, arma el atlas PNG y el fragmento JSON UI, con API, stdin compatible con `hogar_render.cjs` y CLI `npm run giro`.

**Architecture:** Módulo ESM nuevo y determinista que porta el método de `hogar_render.cjs` (oblicua, Euler Z→Y→X, `inflate`, pesos por cara, rotación UV de cara, z-buffer por `d`); no toca el rasterizador del simulador. Núcleo puro (`render`, `encuadre`, `atlas`, `fragmento`, `giro`) y capas finas de E/S (`rutas`, `bbmodel`, `cli`). Se reutilizan `pngDesdeRgba` (codificar) y `decodificarPng` (decodificar).

**Tech Stack:** Node ESM (`.mjs`), `node:test`, `tools/simulador/muestras/png.mjs` (`pngDesdeRgba(ancho, alto, rgba)`), `tools/simulador/packs/png_rgba.mjs` (`decodificarPng(bytes) -> {ancho, alto, rgba}`). Sin dependencias nuevas.

**Spec:** `warland_api/docs/superpowers/specs/2026-12-17-giro-generico-design.md`

## Global Constraints

Rutas relativas a `warland_api/`; el repo de Experiencias (Hogar) es solo lectura y nunca se modifica.
- Defectos: `vistas 32`, `columnas 8`, `fotograma 192`, `supermuestreo 2`, `inclinacion .43`, `margen .84`, `duracion .16`; se valida `vistas % columnas == 0`.
- Pesos por cara: `up 1.07, north 1, west .93, south .89, east .83, down .69`; canal = `min(255, Math.round(base·peso))`; sin sombras.
- Proyección: `x' = x·cos a + z·sin a`; `y' = −y + (−x·sin a + z·cos a)·tilt`; `d = −x·sin a + y·tilt + z·cos a` (mayor = más cerca); cara visible si `d(normal) > 0`; caras con `texture` null/false se filtran; orden elementos → `Object.entries(faces)`; empate en z-buffer gana el último. Euler en grados, orden Z, Y, X, sin negar ejes, alrededor de `origin`; `inflate` como Hogar.
- UV en texels de la textura; `rotation` de cara gira `(u,v)→(v,1−u)` una vez por cada 90°; alfa < 128 se descarta; el resto sale con alfa 255; caras con |det| < 1e-8 se descartan. Cubo plano: se porta tal cual (su cara `up` se dibuja).
- `azimut_inicial` en radianes (`−2.54` por defecto; hamaca `−1.08`), paso `2π/N` en el mismo sentido, configurable por variante.
- Encuadre: `calcularMarcos` devuelve un marco `{cx,cy,escala}` por vista. `estable` (defecto): escala común por cilindro (radio máximo XZ desde el `pivote`, centro de la caja XZ si no se da; `ymin/ymax`), `cx = px·cos a + pz·sin a`, `cy = −(ymin+ymax)/2 + (−px·sin a + pz·cos a)·tilt`. `hogar`: centrado por la caja proyectada de cada vista y escala común `size·.84 / max(extensión de las N vistas)`, solo compatibilidad. `renderizarVista` no recibe pivote.
- Reducción BOX 2× con alfa premultiplicado como Pillow (`[(200,0,0,255),(0,0,0,0)]` → `(199,0,0,128)`, ±1); equivalencia con el atlas de Hogar ±2 por canal (medido: Pillow cuantiza el intermedio premultiplicado a 8 bits; `reducirBox` no lo replica), byte a byte a 384 px sin reducir; bordes semitransparentes, no se promete «sin halos».
- Topes duros, en este orden: render ≤ 1024 px por lado; atlas ≤ 4096 px por lado; error claro con valor y límite. stdin no construye atlas ni aplica el tope de atlas. Sin códigos de salida extra ni `--presupuesto-max`.
- Vacío: sin caras con textura → cuadros y atlas transparentes sin escala (el informe lo dice); con caras y extensión 0 → error claro.
- Salida: `<ruta>/<id>.png`, `<ruta>/fija_<id>.png` (solo si se pide) y `<ruta>/<id>.giro.json` (fragmento, uno por variante). Se rechaza solo lo que cae bajo `<raiz>/INSTALLED_REL` (prefijo; `INSTALLED_REL` de `tools/drift.mjs`), fuera de la raíz, con `..` o con symlink que escapa; `addon/RP/textures/ui/warland_experiencias/hogar` se admite.
- Determinismo: mismas entradas → mismos bytes (sin reloj ni aleatorio; claves JSON en orden fijo).
- Fragmento: `{animaciones:{"<prefijo>_0".."<prefijo>_N-1"}, control}`; cada animación `{"anim_type":"uv","duration":0.16,"from":[col*F,fila*F],"to":[col*F,fila*F],"next":"@<espacio>.<prefijo>_<(i+1)%N>"}`; control `{"uv":"@<espacio>.<prefijo>_0","uv_size":[F,F],"keep_ratio":false,"disable_anim_fast_forward":true}`, sin más campos; nada en `_ui_defs`.
- Entrada: los `elements` llegan preparados; la textura debe medir igual que la `resolution` del modelo (error si no; no se escalan UV; no hay parámetro `resolucion`). El lector `.bbmodel` solo toma `elements`, `resolution` y textura incrustada, aplica `quitar_cubos` y descarta caras con `texture` null/false.
- No objetivos: modificar Experiencias, calibrar cámara, perspectiva, luz de juego, alfa real, `.geo.json`, `vistas_manuales`, `--solo`, `--json`. Nada de Mojang se copia. Pruebas de `dibujo/` y `animacion/` sin tocar.

## Review Focus

1. `elements` vacío o sin caras con textura: atlas transparente sin excepción ni `NaN` (Task 3, `modelo vacio da atlas transparente`).
2. Caras con extensión 0 en todos los ejes: error claro, no escala infinita (Task 2, `extension cero lanza error claro`).
3. `rgba` de longitud ≠ `ancho*alto*4`, o UV fuera de la textura: error con los valores; el texel fuera de rango se descarta, nunca pinta negro opaco (Task 1 `uv fuera de la textura no pinta`; Task 3 `textura con longitud incorrecta`).
4. `id`/`prefijo`/`espacio` con `/`, `..` o vacío, y symlink que escapa de la raíz: rechazados (Task 4 `prefijo y espacio invalidos`; Task 5, `id con separador rechazado`, `symlink que escapa rechazado`).
5. Modelo con pivote descentrado en XZ: en `estable` el cuadro no se sale del marco en ningún azimut (Task 2, `estable descentrado: caja dentro del margen`).

## Estructura de archivos

- `tools/giro/render.mjs`: `DEFECTOS`, `renderizarVista`. `encuadre.mjs`: `calcularMarcos`. `atlas.mjs`: `reducirBox`, `armarAtlas`. `fragmento.mjs`: `crearFragmento`, `compararFragmento`. `giro.mjs`: `generarGiro`.
- `rutas.mjs`: `resolverSalida`. `bbmodel.mjs`: `leerBbmodel`. `cli.mjs`: config y stdin.
- `tests/giro_*.test.js` (uno por tarea; `npm test` los compila a `.test/tests/`). `package.json`: script `"giro": "node tools/giro/cli.mjs"`.
- `docs/GUIA_GIRO.md`, `docs/superpowers/plans/2026-12-17-giro-nota-migracion-codex.md`.

Convención de pruebas (como `tests/sim_anim_cli.test.js`): `node:test`, `node:assert/strict`, import dinámico `pathToFileURL(path.resolve('tools/giro/x.mjs')).href`, temporales con `fs.mkdtempSync(os.tmpdir())` limpiados en `test.after`. Para iterar: `cd warland_api && npx tsc -p tsconfig.test.json && node --test .test/tests/<archivo>.test.js`; el cierre de cada tarea corre `npm test` (tsc + tsc -p tsconfig.test.json + node --test).

Valores de las pruebas medidos ejecutando `hogar_render.cjs` en solo lectura con entradas sintéticas; el implementador los usa tal cual.

---

### Task 1: Núcleo del renderizador

**Files:**
- Create: `tools/giro/render.mjs`, `tests/giro_render.test.js`

**Interfaces:**
- Produces: `DEFECTOS` (los de Global Constraints, con `pesos`); `renderizarVista(modelo: {elements, ancho, alto, rgba: Uint8Array}, azimut: number, marco: {cx:number, cy:number, escala:number}, opc: {lado:number, inclinacion?:number, pesos?:object}) -> Uint8Array` (RGBA crudo `lado²·4`, sin supermuestreo). Pantalla: `lado/2 + (x' − cx)·escala`.

- [ ] **Step 1: Pruebas que fallan.** Cubo `from [0,0,0] to [16,16,16]`, `lado 32`, `marco {cx:8, cy:-4.56, escala:1}`; textura 6×1 con un texel por cara, orden north, south, east, west, up, down, colores (100,0,0), (0,100,0), (0,0,100), (100,100,0), (100,0,100), (0,100,100), uv de cara `[i,0,i+1,1]`:
  - `caras visibles por azimut`: colores opacos presentes = `{107,0,107 (up)}` más: azimut 0 → `0,89,0` (south); π/2 → `93,93,0` (west); π → `100,0,0` (north); 3π/2 → `0,0,83` (east); `down` (69) nunca aparece.
  - `luz con tope`: texel up (250,0,0) → canal 255; texel south (100,..) → 89.
  - `rotation de cara`: cubo con solo `up`, `uv [0,0,2,2]`, textura 2×2 a=(200,0,0) b=(0,200,0) c=(0,0,200) d=(200,200,0), azimut 0, `lado 64`; colores en los cuartos TL/TR/BL/BR de la caja opaca: rotation 0 → a,b,c,d (como `214,0,0`, `0,214,0`, `0,0,214`, `214,214,0`); 90 → c,a,d,b; 180 → d,c,b,a; 270 → b,d,a,c.
  - `rotacion de cubo en un eje`: `rotation [0,0,45]` con `origin [8,8,8]` (centro del cubo, nada se recorta) cambia la caja opaca respecto a `[0,0,0]` y es simétrica respecto a la del cubo sin rotar al girar 90° (valor exacto lo fija la prueba real de Task 2).
  - `alfa en el umbral`: texel alfa 127 → no pinta; alfa 128 → pinta con alfa 255.
  - `zbuffer`: dos cubos solapados (z 0..16 y 8..24 sobre el mismo x/y), gana el más cercano a la cámara.
  - `cubo plano pinta su cara`: elemento `from.y == to.y`, solo `up`: algún píxel con alfa 255.
  - `uv fuera de la textura no pinta`: `uv [0,0,9,9]` en textura 2×2: no hay píxeles negros opacos (`0,0,0,255`).
- [ ] **Step 2:** `npx tsc -p tsconfig.test.json && node --test .test/tests/giro_render.test.js`. Esperado: FAIL, módulo inexistente.
- [ ] **Step 3: Implementar `renderizarVista` y `DEFECTOS` en `tools/giro/render.mjs`**, portando `hogar_render.cjs` línea a línea en lógica (vértices y normales de `sides`, `rotate`, `faceData`, `rasterFace`, `render`) sin su E/S; texel fuera de rango = descartado.
- [ ] **Step 4:** mismo comando. Esperado: PASS.
- [ ] **Step 5: Commit**
```bash
git add -- tools/giro/render.mjs tests/giro_render.test.js
git commit -m "Giro genérico: núcleo del renderizador oblicuo (Proyecto 3, tarea 1)" -- tools/giro/render.mjs tests/giro_render.test.js
```
(El mensaje termina con la línea `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`; igual en las demás tareas.)

---

### Task 2: Encuadre y equivalencia vista a vista con Hogar

**Files:**
- Create: `tools/giro/encuadre.mjs`, `tests/giro_encuadre.test.js`, `tests/giro_hogar_real.test.js`

**Interfaces:**
- Consumes: `renderizarVista`, `DEFECTOS` (Task 1).
- Produces: `calcularMarcos(elements, o: {vistas, azimutInicial, inclinacion, margen, lado, modo:'estable'|'hogar', pivote?:[x,z]}) -> {marcos: {cx,cy,escala}[], escalaEstable: number|null, escalaHogar: number|null, vacio: boolean}`; sin caras con textura devuelve `vacio:true`, marcos de escala 0 y escalas `null`; con caras y extensión 0 lanza `/extensi[oó]n/`. Calcula siempre ambas escalas.

- [ ] **Step 1: Pruebas que fallan.** `giro_encuadre.test.js`, cubo `[0,0,0]..[16,16,16]` con 6 caras, `vistas 32`, `azimutInicial −2.54`, `lado 384`:
  - `hogar: marcos por vista`: vista 0 `cx −11.1231321530074, cy −8.889167960306107`; vista 1 `cx −11.312818389283372, cy −7.938976210844382` (tolerancia 1e-9); `escala` común = `384·.84/25.7290238147837` = 12.536814545395208 (1e-9).
  - `estable: pivote por defecto`: mismos `cx, cy` que `hogar` en las vistas 0 y 1 (cubo centrado en su pivote `(8,8)`), `escalaEstable = 384·.84/25.729789309126893` = 12.536441559029061, `escalaEstable/escalaHogar = 0.9999702487131163` (1e-12).
  - `estable descentrado: caja dentro del margen` (Review Focus 5): pivote `[0,0]` con el mismo cubo; en las 32 vistas renderizadas (lado 64) la caja de píxeles con alfa>0 cabe en `[0,64)` y la escala es idéntica en todas.
  - `extension cero lanza error claro`: un cubo `from == to` con caras → lanza `/extensi[oó]n/`.
  - `vacio`: `elements: []` y cubo con todas las caras `texture:false` → `vacio:true`, sin `NaN`.
  - `giro_hogar_real.test.js` (condicional, ver Step 2).
- [ ] **Step 2: Prueba real condicional.** Nombre `modo hogar coincide vista a vista con hogar_render.cjs`. Se salta con `t.skip` y aviso si falta `WARLAND_EXTERNAL_ROOT`, `experiencias/addon/tools/hogar_render.cjs` o los modelos. Para `basket`, `estante` (Z), `parrilla` (Y), `mecedora` (X) de `<raíz>/experiencias/models_src/hogar/modelos/<n>.bbmodel`: `JSON.parse`, `elements` tal cual, textura de `textures[0].source` (data URI) con `decodificarPng`, `width` = ancho; `spawnSync(process.execPath, [cjs, '384'], {input, maxBuffer: 64*1024*1024})` (stdin, solo lectura) y comparación de las 32 vistas con `calcularMarcos(modo 'hogar')` + `renderizarVista` a 384 px sin reducir, byte a byte (`TOLERANCIA = {pixelesDistintos: 0}` declarada arriba; si hay diferencias se sube con comentario de la causa medida, nunca se oculta). Nada se escribe en Experiencias ni fuera de `os.tmpdir()`.
- [ ] **Step 3: Implementar `calcularMarcos`.** Modo `hogar`: caja proyectada de las esquinas de las caras con textura, como `camera()` de `hogar_render.cjs`. Modo `estable`: radio y `ymin/ymax` calculados una vez sobre esquinas ya rotadas e infladas; extensión = `max(2r, (ymax−ymin)+2r·tilt)`; marcos por vista con las fórmulas de Global Constraints.
- [ ] **Step 4:** `npx tsc -p tsconfig.test.json && node --test .test/tests/giro_encuadre.test.js .test/tests/giro_hogar_real.test.js` (también con `WARLAND_EXTERNAL_ROOT=<raíz>` apuntando al repo de trabajo). Esperado: PASS; sin variable, SKIP con aviso. Si falla por signo u orden de Euler, corregir `render.mjs` y repetir Task 1 antes de seguir.
- [ ] **Step 5: Commit**
```bash
git add -- tools/giro/encuadre.mjs tests/giro_encuadre.test.js tests/giro_hogar_real.test.js
git commit -m "Giro genérico: encuadre estable/hogar y equivalencia vista a vista con Hogar (Proyecto 3, tarea 2)" -- tools/giro/encuadre.mjs tests/giro_encuadre.test.js tests/giro_hogar_real.test.js
```

---

### Task 3: Atlas, PNG y `generarGiro`

**Files:**
- Create: `tools/giro/atlas.mjs`, `tools/giro/giro.mjs`, `tests/giro_atlas.test.js`
- Modify: `tests/giro_hogar_real.test.js` (añade la comparación del atlas)

**Interfaces:**
- Consumes: `renderizarVista`, `calcularMarcos`, `DEFECTOS`; `pngDesdeRgba`.
- Produces:
  - `reducirBox(rgba: Uint8Array, ancho, alto, f: number) -> Uint8Array` (promedio con alfa premultiplicado).
  - `armarAtlas(cuadros: Uint8Array[], columnas, fotograma) -> {ancho, alto, rgba}`.
  - `generarGiro(entrada: {elements, textura:{ancho,alto,rgba}, vistas?, columnas?, fotograma?, supermuestreo?, inclinacion?, margen?, pesos?, azimutInicial?, encuadre?, pivote?, fija?:boolean}) -> {vistas: Uint8Array[] (a resolución de render), atlas:{ancho,alto,rgba}, atlasPng: Buffer, fijaPng: Buffer|null, informe: {resolucion_render, vistas, bytes_atlas, ms_por_vista, ms_total, escala_estable, escala_hogar, factor_escala, vacio, limitaciones}}`.

- [ ] **Step 1: Pruebas que fallan** (cubo de Task 2, `vistas 8, columnas 4, fotograma 16, supermuestreo 2`):
  - `reducirBox premultiplicado`: bloque 2×2 con columnas `(200,0,0,255)` y `(0,0,0,0)` → `(199|200, 0, 0, 128)` (±1); alfa 127.5 redondea a 128.
  - `atlas 8x4 por defecto`: valores por defecto → 1536×768; cuadro `i` en `((i%8)·192, floor(i/8)·192)`.
  - `determinismo`: `sha256(atlasPng)` y de `fijaPng` idénticos en dos ejecuciones.
  - `fija es el cuadro 0`: `fijaPng` decodificado == `reducirBox(vistas[0])`.
  - `vistas no divisible por columnas`: `vistas 30, columnas 8` lanza con `30` y `8`.
  - `tope de resolucion`: `fotograma 600` (render 1200) lanza con `1200` y `1024`; `vistas 64, columnas 4, fotograma 300, supermuestreo 1` lanza con `4800` y `4096` (atlas por lado); el tope de render se evalúa primero.
  - `modelo vacio da atlas transparente`: `elements: []` → todos los alfas 0, `informe.vacio === true`, sin excepción.
  - `textura con longitud incorrecta`: `rgba.length != ancho*alto*4` → error que contiene ambos números.
  - `informe`: contiene exactamente las claves de Interfaces; `limitaciones` incluye «aproximado; no valida el cliente»; `factor_escala == escala_estable/escala_hogar`.
  - En `giro_hogar_real.test.js`, `atlas con ±2 por canal frente a Hogar`: para los 4 modelos, el atlas de `generarGiro({encuadre:'hogar'})` frente al de reducir con Pillow (`python3 -c` con `Image.resize(BOX)`, solo si hay Pillow; si no, se compara con `reducirBox`) difiere ≤ 2 por canal; si Pillow no está, se salta esa parte con aviso.
- [ ] **Step 2:** `npx tsc -p tsconfig.test.json && node --test .test/tests/giro_atlas.test.js`. Esperado: FAIL.
- [ ] **Step 3: Implementar `reducirBox`, `armarAtlas`, `generarGiro`.** Validaciones en este orden: `vistas % columnas`, longitud de textura, tope de render, tope de atlas. `ms_*` con `performance.now()` solo en el informe. PNG con `pngDesdeRgba`.
- [ ] **Step 4:** mismo comando; luego `npm test`. Esperado: PASS.
- [ ] **Step 5: Commit**
```bash
git add -- tools/giro/atlas.mjs tools/giro/giro.mjs tests/giro_atlas.test.js tests/giro_hogar_real.test.js
git commit -m "Giro genérico: atlas con alfa premultiplicado, PNG y generarGiro (Proyecto 3, tarea 3)" -- tools/giro/atlas.mjs tools/giro/giro.mjs tests/giro_atlas.test.js tests/giro_hogar_real.test.js
```

---

### Task 4: Fragmento JSON UI y comparación 1:1

**Files:**
- Create: `tools/giro/fragmento.mjs`, `tests/giro_fragmento.test.js`
- Modify: `tools/giro/giro.mjs`

**Interfaces:**
- Consumes: `generarGiro`, `reducirBox` (Task 3).
- Produces:
  - `crearFragmento({espacio, prefijo, vistas, columnas, fotograma, duracion = 0.16}) -> {animaciones, control}`.
  - `compararFragmento(fragmento, atlas:{ancho,alto,rgba}, vistas: Uint8Array[], {fotograma, supermuestreo}) -> {ok:boolean, discrepancias:string[], diferencia:{max:[r,g,b,a], media:[r,g,b,a]}}`.
  - `generarGiro` acepta además `espacio?`, `prefijo?`, `duracion?`; devuelve `fragmento` y `comparacion` solo si vienen `espacio` y `prefijo`; si viene solo uno, lanza `/espacio.*prefijo/`.

- [ ] **Step 1: Pruebas que fallan** (`vistas 8, columnas 4, fotograma 16`):
  - `cadena cerrada`: claves `p_0..p_7`; `p_7.next == "@ns.p_0"`, `p_2.next == "@ns.p_3"`.
  - `uv alineado`: `p_5.from` y `p_5.to` `== [16,16]`; `p_0.duration == 0.16`; con `duracion 0.2` → 0.2.
  - `control`: `deepEqual(control, {uv:"@ns.p_0", uv_size:[16,16], keep_ratio:false, disable_anim_fast_forward:true})` y mismo orden de claves.
  - `JSON estable`: `JSON.stringify` idéntico en dos llamadas.
  - `compara ok`: con la salida de `generarGiro`, `ok == true`, `discrepancias` vacío y `diferencia.max` == `[0,0,0,0]` (mismo `reducirBox`).
  - `detecta cadena rota`: `next` → `@ns.p_9` → `ok == false`, una discrepancia con `p_9`.
  - `detecta uv fuera o desalineado`: `from [1000,0]` y `from [3,0]` → una discrepancia cada uno.
  - `detecta cuadro distinto`: alterar un píxel del cuadro 3 del atlas → discrepancia con `3` y `diferencia.max` > 0.
  - `la celda sale de from`: intercambiar `from` de `p_1` y `p_2` → discrepancias (la celda indicada por `from` de `p_i` debe ser la del cuadro `i`).
  - `prefijo y espacio invalidos`: `crearFragmento` con `prefijo` o `espacio` vacío, con `/`, `\` o `..` lanza `/prefijo|espacio/` (Review Focus 4).
  - `anim_type` distinto de `uv` o `duration` ≤ 0 → discrepancia.
- [ ] **Step 2:** `npx tsc -p tsconfig.test.json && node --test .test/tests/giro_fragmento.test.js`. Esperado: FAIL.
- [ ] **Step 3: Implementar `crearFragmento` y `compararFragmento`** (la celda a recortar es la de `from` de `p_i`; se comprueba que coincide con la celda `i`); cablear en `generarGiro`.
- [ ] **Step 4:** mismo comando y `npm test`. Esperado: PASS.
- [ ] **Step 5: Commit**
```bash
git add -- tools/giro/fragmento.mjs tools/giro/giro.mjs tests/giro_fragmento.test.js
git commit -m "Giro genérico: fragmento JSON UI y comparación 1:1 (Proyecto 3, tarea 4)" -- tools/giro/fragmento.mjs tools/giro/giro.mjs tests/giro_fragmento.test.js
```

---

### Task 5: Rutas, lector `.bbmodel` y CLI con config

**Files:**
- Create: `tools/giro/rutas.mjs`, `tools/giro/bbmodel.mjs`, `tools/giro/cli.mjs`, `tests/giro_cli.test.js`
- Modify: `package.json` (script `"giro": "node tools/giro/cli.mjs"`)

**Interfaces:**
- Consumes: `generarGiro` (Tasks 3-4); `INSTALLED_REL` de `tools/drift.mjs`; `decodificarPng`.
- Produces:
  - `resolverSalida(raiz: string, rutaRel: string, id: string, {fija?:boolean}) -> {png:string, fija:string|null, fragmento:string}` (absolutas; `fragmento` = `<ruta>/<id>.giro.json`); lanza si `rutaRel` es absoluta o tiene `..`, si `id` está vacío o contiene `/`, `\` o `..`, si el real-path (ancestro existente más profundo) sale de `raiz`, o si cae bajo `<raiz>/INSTALLED_REL`.
  - `leerBbmodel(ruta: string, {quitar_cubos?: string[]}) -> {elements, ancho, alto, textura?: {ancho,alto,rgba}}` (textura de `textures[0].source` data URI si existe).
  - CLI: `node tools/giro/cli.mjs <config.giro.json>`; stdout = informe JSON (un objeto por variante, clave `id`). Config (claves en snake_case, mapeadas a camelCase de la API: `azimut_inicial`→`azimutInicial`, `quitar_cubos`): `{raiz, salida, espacio, prefijo, vistas?, columnas?, fotograma?, supermuestreo?, encuadre?, pivote?, fija?, variantes:[{id, modelo, textura?, quitar_cubos?, azimut_inicial?}]}`. `raiz`, `modelo` y `textura` son relativos al directorio de la config; `salida` es relativo a `raiz`. Se lanza si el tamaño de la textura ≠ `resolution` del modelo. `argv[2]` es modo config salvo que sea un entero (modo stdin, Task 6).

- [ ] **Step 1: Pruebas que fallan** (procesos hijos con `spawnSync`, `.bbmodel` y PNG inventados en un temporal):
  - `ruta con .. rechazada`, `ruta absoluta rechazada`, `ruta en pack instalado rechazada` (`<raiz>/servidor_pruebas_bedrock/resource_packs/warland_experiencias/x`), `RP de trabajo admitido` (`addon/RP/textures/ui/warland_experiencias/hogar` bajo la raíz).
  - `id con separador rechazado`: `a/b`, `..`, `""` (Review Focus 4); `symlink que escapa rechazado`: symlink dentro de la raíz hacia otro temporal.
  - `bbmodel quitar_cubos y caras sin textura`: cubos `cloth_a`, `cloth_b`, `madera`, una cara `texture:null` y otra `texture:false`; con `quitar_cubos:['cloth_']` queda solo `madera` sin esas caras; `ancho/alto` = `resolution`; `textura` decodificada del data URI.
  - `textura distinta de resolution`: lanza con ambos tamaños.
  - `config escribe atlas, fija y fragmento`: salida con `<id>.png`, `fija_<id>.png`, `<id>.giro.json`; el PNG empieza `89 50 4E 47` y mide 1536×768 con defectos; stdout parsea como JSON con `id` y `factor_escala`.
  - `config es determinista`: dos ejecuciones → mismos SHA-256 de los tres archivos.
  - `rutas relativas al config`: ejecutar con `cwd` distinto produce la misma salida.
  - `no escribe fuera de salida`: el árbol del temporal solo contiene lo esperado.
- [ ] **Step 2:** `npx tsc -p tsconfig.test.json && node --test .test/tests/giro_cli.test.js`. Esperado: FAIL.
- [ ] **Step 3: Implementar los tres módulos y el script.** `resolverSalida`: `path.resolve` y `fs.realpathSync` del ancestro existente más profundo; el rechazo de instalados es por prefijo `path.join(raiz, INSTALLED_REL)`. CLI: errores a stderr con `process.exitCode = 1`, como `tools/simulador/animacion/cli.mjs`.
- [ ] **Step 4:** mismo comando y `npm test`. Esperado: PASS, sin fallos en `dibujo/` ni `animacion/`.
- [ ] **Step 5: Commit**
```bash
git add -- tools/giro/rutas.mjs tools/giro/bbmodel.mjs tools/giro/cli.mjs tests/giro_cli.test.js package.json
git commit -m "Giro genérico: rutas seguras, lector .bbmodel y CLI con config (Proyecto 3, tarea 5)" -- tools/giro/rutas.mjs tools/giro/bbmodel.mjs tools/giro/cli.mjs tests/giro_cli.test.js package.json
```

---

### Task 6: Modo stdin, documentación y nota de migración

**Files:**
- Create: `docs/GUIA_GIRO.md`, `docs/superpowers/plans/2026-12-17-giro-nota-migracion-codex.md`
- Modify: `tools/giro/cli.mjs`, `tests/giro_cli.test.js`

**Interfaces:**
- Consumes: `calcularMarcos`, `renderizarVista`, `DEFECTOS` (directamente; sin atlas ni PNG).
- Produces: `node tools/giro/cli.mjs <lado>` con stdin JSON = array de `{elements, width, rgba(base64), angle?}`; stdout = por variante, 32 vistas RGBA crudas de `lado²·4` bytes, modo `hogar`, `azimutInicial = angle ?? −2.54`, `alto = rgba.length/4/width`; único tope: `lado ≤ 1024`.

- [ ] **Step 1: Pruebas que fallan** (en `tests/giro_cli.test.js`):
  - `stdin espejo`: `argv[2] = 16`, una variante: stdout mide exactamente `32·16·16·4` bytes; con `angle` distinto el cuadro 0 cambia.
  - `stdin coincide con generarGiro hogar`: las 32 vistas igualan `renderizarVista` con `calcularMarcos(modo 'hogar')` a lado 16.
  - `stdin lado 600 sin tope de atlas`: `argv[2] = 600` (con `maxBuffer: 64*1024*1024` en `spawnSync`) termina con código 0 (el atlas 8·600 no se construye); `argv[2] = 1100` falla con `1100` y `1024` en stderr.
  - `stdin entrada invalida`: JSON roto o `rgba` con longitud no múltiplo de `width·4` → código ≠ 0 con mensaje.
- [ ] **Step 2:** `npx tsc -p tsconfig.test.json && node --test .test/tests/giro_cli.test.js`. Esperado: FAIL.
- [ ] **Step 3: Implementar el modo stdin en `cli.mjs`.**
- [ ] **Step 4: Documentos.** `GUIA_GIRO.md`: API, config de ejemplo con una variante, stdin, modos de encuadre y cambio de escala, topes, fragmento y qué fusiona el addon, límites (sin perspectiva ni alfa real; el simulador ignora `disable_anim_fast_forward`). Nota de migración con los 5 puntos de §13 del spec (qué sustituye, `hogar` primero y luego `estable`, qué conserva el addon, avisos nuevos, cómo comprobar equivalencia con la prueba real (±2 en el atlas) y `factor_escala`). Sin rutas personales ni contenido de Mojang.
- [ ] **Step 5:** `npm test`. Esperado: PASS (la condicional se salta sin `WARLAND_EXTERNAL_ROOT`).
- [ ] **Step 6: Commit**
```bash
git add -- tools/giro/cli.mjs tests/giro_cli.test.js docs/GUIA_GIRO.md docs/superpowers/plans/2026-12-17-giro-nota-migracion-codex.md
git commit -m "Giro genérico: modo stdin, guía y nota de migración para Codex (Proyecto 3, tarea 6)" -- tools/giro/cli.mjs tests/giro_cli.test.js docs/GUIA_GIRO.md docs/superpowers/plans/2026-12-17-giro-nota-migracion-codex.md
```

---

## Self-review

- Cobertura: §3 motor (T1-3), §4 entrada (T3 API, T5 config, T6 stdin), §5 ángulos (T2-3, T5), §6 encuadre y marco por vista (T2), §7 alfa/luz/reducción premultiplicada (T1, T3), §8 rutas y nombres (T5), §9 fragmento (T4), §10 topes, vacío, informe y 1:1 (T2-4), §12 pruebas incluida la real con 4 modelos (T2-3), §13 migración (T6).
- Firmas coherentes: `renderizarVista`, `calcularMarcos`, `reducirBox`, `armarAtlas`, `generarGiro`, `crearFragmento`, `compararFragmento`, `resolverSalida`, `leerBbmodel`; claves del informe iguales en T3 y T5.
- Revisiones egm y Neon: todos los hallazgos aplicados (premultiplicado, marco por vista, cubo descentrado, textura fijada, rotación con azimut 0, cubo plano portado, `inflate`/empates, vacío vs extensión 0, topes por lado, `resolucion` eliminado, modelos reales rotados en `modelos/`, prueba real en T2, `decodificarPng`, `leerBbmodel` con textura, stdin sin atlas y con `alto` derivado, rutas por prefijo, nombre del fragmento, base de rutas, mapeo snake/camel, informe JSON, celda por `from`). Sin aplicar: `compararFragmento` sigue sin umbral de píxel configurable (se exige 0 porque usa el mismo `reducirBox`); `...opciones` de stdin se limita a `angle` (el resto de opciones solo por API/config), para mantener el contrato idéntico al de Hogar.
- Proporción: sin cuerpos de función; el plan es más corto que el código descrito.

## Decisiones

- Módulo propio `tools/giro/` que porta el método de `hogar_render.cjs`; no se amplía el rasterizador del simulador.
- API de función primaria; los `elements` llegan preparados; sin parámetro `resolucion` (la textura debe igualar la `resolution`).
- Tres entradas: API, stdin espejo (solo `angle`, sin atlas) y CLI con config y envoltura `.bbmodel` (rutas relativas a la config).
- `azimut_inicial` en radianes como Hogar (`−2.54`), configurable por variante.
- Encuadre `estable` por defecto (un marco por vista, escala común, pivote) y `hogar` solo para compatibilidad; el informe da `escala_estable`, `escala_hogar` y `factor_escala`.
- Alfa por umbral 128; reducción 2× con alfa premultiplicado como Pillow; equivalencia ±2 por canal en el atlas y byte a byte a 384 px.
- Luz: solo pesos por cara configurables con los de Hogar por defecto.
- Rutas: se rechaza solo lo que cae bajo `<raiz>/INSTALLED_REL`, fuera de la raíz, `..` o symlink que escapa; el RP de trabajo se admite.
- Determinismo por SHA-256 de dos ejecuciones, atado al zlib del Node usado.
- Fragmento JSON UI para fusionar, un `<id>.giro.json` por variante; el addon añade `type`, posición y `#texture`.
- Topes: render ≤ 1024 (primero) y atlas ≤ 4096 por lado; vacío = atlas transparente; extensión 0 con caras = error.
- Comparación 1:1 sin motor de menús: celda por `from` de `p_i` contra el cuadro `i`.
- Prueba real condicional (`WARLAND_EXTERNAL_ROOT`, solo lectura) con basket, estante, parrilla y mecedora, en la Task 2; nota de migración para Codex en la Task 6.
