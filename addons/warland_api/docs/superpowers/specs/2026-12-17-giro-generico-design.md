# Proyecto 3: generador de giro genérico: diseño

Fecha: 2026-12-17 · Estado: diseño v1 revisado (tras Neon, egm-design y decisiones del orquestador), pendiente de plan · Inventario: SIMC-12. Rutas relativas a `warland_api/`; las de Hogar son del addon de Experiencias, solo lectura.

Marcas: **Decisión** = tomada por quien coordina (usuario: opción A, 2026-12-17) con el porqué y la alternativa descartada.

## 1. Intención

Un addon que quiere un modelo girando en un menú escribe hoy su propio renderizador, atlas y animación JSON UI. Hogar (referencia) son tres piezas: `tools/hogar_render.cjs` (Node), `tools/hogar_ui.py` (atlas con Pillow) y `tools/libro_ui.py` (animación). Se ofrece una herramienta de Warland API, genérica: **generaliza el método de `hogar_render.cjs`** en un módulo propio `tools/giro/`, con configuración declarativa, API de función y CLI, para sustituir a Hogar con el mismo contrato de salida y servir a cualquier addon.

No objetivos v1: modificar Experiencias (se entrega nota de migración, §12); calibrar la cámara contra el juego (SIMC-2); comparar con grabaciones (SIMC-6); página/botón del Estudio; perspectiva; luz de juego; alfa real; `.geo.json` de entidades (v2, con su conversión de ejes); `vistas_manuales`; `--solo`; `--json`.

## 2. Lo comprobado en Hogar

- **Entrada real** (`hogar_ui.py` `render_variant`): el addon pasa `{elements, width, rgba(base64), angle?}` con los `elements` de un `.bbmodel` ya **preparados**. El `.bbmodel` no se renderiza crudo: `hogar.py` `load_variant` quita cubos por prefijo (`cloth_` si no hay adorno; el detalle de estado según la pieza), escala `from/to/origin` por `1/max(1,extent)` y tiñe el atlas (`tint_atlas`). La hamaca no usa `hammock.bbmodel`: `hamaca.py` `preview_model` monta un modelo sintético de 3 bloques (cubos largos en Z, caras `up`/`down` con `rotation` 270/90, atlas reempaquetado de 256), con `angle = -1.08`. Siete piezas (`PREVIEW_VISUALS`: sofa, olla, festin, estante, mecedora, parrilla, mesita) no se renderizan: copian PNG preaprobados.
- **Fuentes `.bbmodel`** (28 archivos, 1218 cubos en `models_src/hogar`): 87 cubos con rotación de **un solo eje**, ninguno con varios ejes, ninguna cara con `rotation`, ningún `inflate`. La rotación de cara solo aparece en la hamaca sintética. Por eso la prueba de orientación debe incluir `rotation` de cara (90/180/270) aunque las fuentes no la usen.
- **Proyección** (`hogar_render.cjs`): oblicua, no un pitch ortográfico. Con `tilt = .43` y azimut `a`: `x' = x·cos a + z·sin a`; `y' = −y + (−x·sin a + z·cos a)·tilt`; profundidad `d = −x·sin a + y·tilt + z·cos a` (mayor = más cerca; z-buffer por `d`); cara visible si `d(normal) > 0`. Altura sin acortar por `cos(pitch)`.
- **Euler** de cubo: grados, se aplica en el orden Z, luego Y, luego X, sin negar ejes, alrededor de `origin`.
- **Luz**: multiplica el RGB por cara: `up 1.07, north 1, west .93, south .89, east .83, down .69`, con tope 255; sin sombras.
- **UV** de cara en texels de la textura (`width` de la entrada); el rectángulo de la cara se muestrea por `(u,v)∈[0,1)` y `rotation` gira `(u,v)→(v,1−u)` una vez por cada 90°. Texel con alfa < 128 se descarta; el resto sale con alfa 255.
- **Encuadre**: cada vista se centra por su caja proyectada; escala común `size·.84 / max(extensión de las 32 vistas)`. El origen salta entre vistas (el «salto de encuadre»).
- **Salida**: 32 vistas × `size²×4` RGBA crudo en stdout; Python reduce 384→192 con BOX (`HOME_TILE 192`, `SUPERSAMPLE 2`) y pega en atlas 8×4 (1536×768). Ese BOX produce bordes semitransparentes en el atlas final aunque el render sea binario. Nombres: `textures/ui/warland_experiencias/hogar/{kind}_{wood}_{trim}.png` y `fija_{kind}_{wood}_{trim}.png` (cuadro 0).

## 3. Motor

**Decisión: módulo nuevo, pequeño y determinista `tools/giro/`, que porta el método de `hogar_render.cjs` (proyección oblicua, Euler Z→Y→X, pesos por cara, rotación UV de cara, culling y z-buffer por `d`); no se reutiliza el rasterizador del simulador.** Por qué: el rasterizador es de perspectiva (z-buffer `1/z`, recorte de plano cercano), tiene 4 pesos de cara simétricos (`SOMBRA`: N=S, E=O) y no soporta `uv_rotation` de cara ni el orden/signo de Euler de Blockbench `elements` (`malla.js` rota X→Y→Z con X negada); añadir una rama ortográfica, seis pesos y rotación UV arriesga la vista de juego y no daría equivalencia exacta con Hogar. Alternativa descartada: ampliar el rasterizador compartido (más coste y riesgo, equivalencia solo aproximada). Se reutilizan solo el codificador `tools/simulador/muestras/png.mjs` `pngDesdeRgba` (RGBA 8 bits, filtro 0, `zlib.deflateSync`, sin metadatos), determinista para el mismo Node/zlib; los hashes de prueba se anclan a esa premisa.

## 4. Entrada y API

**Decisión: la API de función es lo primario**: `generarGiro({elements, textura:{ancho, alto, rgba}, ...opciones})`. No hay parámetro `resolucion` como parámetro: el tamaño de la textura debe igualar la `resolution` del modelo (como `hogar_ui.py`) o es error; no se escalan UV. Los `elements` llegan **ya preparados** por el addon: filtrado de cubos por variante, geometría sintética (hamaca) y tinte son responsabilidad del addon, no del generador. Por qué: Hogar compone en código geometría y textura por variante (piezas × maderas × adornos); un lector de `.bbmodel` solo cubriría los casos estáticos. Alternativa descartada: entrada solo por `.bbmodel`/entidad.

Tres modos de entrada:
1. **API de función** (otros módulos Node).
2. **stdin JSON, espejo de `hogar_render.cjs`**: array de `{elements, width, rgba(base64), angle?}`, `argv[2]` = lado en px; stdout = las N vistas RGBA crudas. Así `hogar_ui.py` solo cambia el nombre del comando.
3. **CLI con config**: `npm run giro -- <config.giro.json>` con variantes `{id, modelo (.bbmodel), textura? (PNG), quitar_cubos? [prefijos], azimut_inicial?}`; el lector `.bbmodel` es una envoltura fina: toma `elements`, `resolution` y la textura incrustada (`textures[0].source`, decodificada con `decodificarPng` de `tools/simulador/packs/png_rgba.mjs`) si no se da PNG, aplica `quitar_cubos` y descarta caras con `texture` nulo o falso (como Hogar).

Defectos de Hogar: `vistas 32`, `columnas 8`, `fotograma 192`, `supermuestreo 2`, `inclinacion .43`, `margen .84`, pesos de cara de §2, `duracion .16`. Se valida `vistas % columnas == 0`.

## 5. Ángulos

**Decisión: `azimut_inicial` en radianes, como Hogar (`−2.54` por defecto), paso `2π/N` en el mismo sentido; configurable por variante** (hamaca `−1.08`). Por qué: el cuadro 0, el sentido y `fija_` deben coincidir con los de hoy, o los botones de giro del menú quedarían invertidos. Alternativa descartada: grados y yaw del simulador (otro origen y signo).

## 6. Encuadre

**Decisión: dos modos.** `estable` (por defecto): escala común a todas las vistas; se calculan una vez el radio máximo en XZ desde el `pivote` (centro de la caja en XZ si no se da) y los `ymin/ymax` de la geometría, y de ahí la extensión proyectada con la inclinación; el centro del marco sigue al pivote en cada vista (ver «Marco por vista»). `hogar`: centrado por vista y escala por extensión real, exactamente como hoy, **solo para reproducción byte-equivalente y migración** (marcado como compatibilidad). Por qué: Codex puede cambiar de generador sin diferencia visual y pasar después a `estable`. Un cilindro en lugar de una esfera: la altura proyectada con inclinación no es 2r y una esfera centrada en un pivote de base dejaría media celda vacía. Alternativa descartada: esfera; y solo `estable` (impide comprobar la equivalencia). **Marco por vista:** `calcularMarcos` devuelve un marco `{cx,cy,escala}` por vista (centro proyectado y escala); en `estable` la escala es común y `(cx,cy)` siguen la proyección del pivote `(px,pz)`: `cx = px·cos a + pz·sin a`, `cy = −(ymin+ymax)/2 + (−px·sin a + pz·cos a)·tilt`, de modo que el modelo gira sobre su pivote sin salirse del marco. **Cambio de escala:** `estable` usa el radio máximo de revolución, no el máximo de extensiones reales, así que las piezas salen algo más pequeñas que con `hogar` (el informe da el factor `escala_estable / escala_hogar`).

## 7. Alfa, luz y reducción

- **Alfa. Decisión:** umbral 128 al renderizar (como Hogar) y reducción 2× por caja; el resultado **tiene bordes semitransparentes** como el de Hogar tras Pillow; no se promete «sin halos». Alfa real queda como mejora futura. Alternativa descartada: alfa real en v1 (cambia el aspecto y rompe la equivalencia).
- **Luz. Decisión:** solo pesos por cara configurables (`pesos: {up,north,west,south,east,down}`), con los de Hogar por defecto. Perfil de juego y perspectiva fuera de v1 (el perfil sigue sin calibrar, `CALIBRADO = false`).
- **Reducción.** BOX 2× con **alfa premultiplicado**, como el `resize(BOX)` de Pillow sobre RGBA (comprobado con Pillow 12.3.0: `[(200,0,0,255),(0,0,0,0)]` → `(199,0,0,128)`; el transparente de Hogar tiene RGB 0). La equivalencia con el atlas de Hogar es **±2 por canal** (medido en 4 modelos reales: Pillow cuantiza a 8 bits el intermedio premultiplicado y la aritmética de punto fijo redondea distinto; el máximo observado es 2), declarada en la prueba real; el render a 384 px sin reducir se compara byte a byte.

## 8. Salida y rutas

**Decisión:** PNG y fragmento JSON a la ruta declarada. Se admite un RP de trabajo o de fuente (Hogar escribe en `addon/RP/textures/ui/...`, que lo es). Se rechaza solo lo que cae bajo `<raíz>/INSTALLED_REL` (prefijo; `INSTALLED_REL` de `tools/drift.mjs`), cualquier ruta fuera de la raíz declarada, con `..` o que escape por un enlace simbólico; `addon/RP/textures/ui/warland_experiencias/hogar` se admite. Por qué: bloquear «parece pack» impediría la integración en el build de Hogar. Nada de Mojang se copia. **Determinismo:** mismas entradas → mismos bytes (sin reloj ni aleatorio; PNG de §3; claves JSON en orden fijo); prueba con SHA-256 de dos ejecuciones.

**Nombres:** `<ruta>/<id>.png` (atlas) y `<ruta>/fija_<id>.png` (cuadro 0) y `<ruta>/<id>.giro.json` (fragmento, uno por variante); el addon fija `id` (Hogar: `{kind}_{wood}_{trim}`). Sin `fija_` si no se pide.

## 9. Fragmento JSON UI

**Decisión: no un archivo de menú, sino un fragmento para fusionar**: `{animaciones: {"<prefijo>_0": …, "<prefijo>_N-1": …}, control: {…}}`, con `espacio` (namespace) y `prefijo` dados por la config, y la fusión la hace el addon (Hogar lo hace en `libro_ui.py`); no se registra nada en `_ui_defs`. Por qué: el validador de Hogar rechaza referencias fuera de su namespace y el control real lleva `bindings`, `offset`, `size` y `layer` propios del menú. Forma (valores de Hogar):

```
"<prefijo>_i": {"anim_type":"uv","duration":0.16,"from":[col*F,fila*F],"to":[col*F,fila*F],
                "next":"@<espacio>.<prefijo>_<(i+1)%N>"}
control: {"uv":"@<espacio>.<prefijo>_0","uv_size":[F,F],"keep_ratio":false,
          "disable_anim_fast_forward":true}
```
El control del fragmento solo lleva esos campos; el addon añade `type: image`, posición y `#texture` por título. Nota: el simulador de menús ignora `disable_anim_fast_forward` (sale en `propiedadesIgnoradas`).

## 10. Presupuesto y comparación 1:1

**Decisión: tope duro**, sin códigos de salida extra ni `--presupuesto-max`: render ≤ 1024 px por lado (se comprueba primero) y atlas ≤ 4096 px **por lado**; el modo stdin no construye atlas y no aplica el tope de atlas; si se excede, error claro con el valor y el límite. Un modelo sin caras con textura da cuadros y atlas transparentes sin escala (el informe lo dice); con caras y extensión 0 es error claro. El informe JSON da resolución de render, número de vistas, bytes del atlas, ms por vista y total, `escala_estable`, `escala_hogar`, `factor_escala` y limitaciones («aproximado; no valida el cliente»).

**Decisión: comparación v1 sin pasar por el motor de menús** (el simulador no rasteriza píxeles en Node). Valida el fragmento: cadena `uv` cerrada con N elementos, cada `uv` dentro del atlas y alineado a celda, duraciones; recorta la celda `i` del atlas y la compara con el cuadro `i` renderizado (diferencia máxima y media por canal y lista de discrepancias). Prueba que el JSON recorre el atlas previsto, no que el cliente lo muestre igual. Alternativa descartada: dibujar en el motor de menús (no hay raster).

## 11. Enfoques considerados

1. **Port genérico del método de Hogar en `tools/giro/` (elegido).** Equivalencia exacta, riesgo cero para el simulador; contra: segundo rasterizador (pequeño) en el repo.
2. **Ampliar el rasterizador del simulador** (rama ortográfica, 6 pesos, `uv_rotation`, lector `bbmodel`). Un solo motor, pero riesgo en la vista de juego y equivalencia aproximada.
3. **Solo documentar/portar `hogar_render.cjs` tal cual.** Aceptado como base, pero sin config, sin encuadre estable y sin API para otros addons.

## 12. Pruebas

- **Sintética:** cubo con caras distintas: orientación de cada cara, `rotation` de cara 90/180/270, rotación de cubo en un eje; determinismo (SHA-256 dos ejecuciones); estabilidad (en `estable` la caja de píxeles de todos los cuadros cabe en el marco fijo y el marco no cambia); `vistas % columnas`; tope de resolución; ruta en pack instalado rechazada; fragmento con cadena cerrada y `uv_size`.
- **Condicional** (`WARLAND_EXTERNAL_ROOT` y el repo de Experiencias presentes; se salta con aviso): modo `hogar` con `.bbmodel` reales de `experiencias/models_src/hogar/modelos/` (basket sin rotación, estante con Z, parrilla con Y, mecedora con X) preparados en memoria, vista a vista a 384 px sin reducir (byte a byte), y después el atlas con ±2 por canal, comparado con la salida de `hogar_render.cjs` ejecutado en memoria (solo lectura, nada se escribe en Experiencias). Si hay diferencias, tolerancia declarada y registrada en la prueba, no oculta.
- Las pruebas existentes de `dibujo/` y `animacion/` no se tocan.

## 13. Nota de migración para Codex (esquema; se entrega con el plan)

1. Qué sustituye: `hogar_render.cjs`, la parte de render y atlas de `hogar_ui.py` (se conserva la preparación por variante) y la generación `hogar_giro_*` de `libro_ui.py`.
2. Modo `hogar` primero (stdin idéntico, byte-equivalente); luego `estable`, con el **cambio de escala** declarado y el factor del informe.
3. Qué conserva el addon: filtrado de cubos, tinte, hamaca sintética con `azimut_inicial −1.08`, namespace `warland_experiencias_hogar`, nombres `{kind}_{wood}_{trim}.png`/`fija_`, fusión del fragmento y `#texture` por título, `vista_0..15` manuales y los siete `PREVIEW_VISUALS` (siguen fuera del generador).
4. Dónde queda el `disable_anim_fast_forward` por control y qué avisos nuevos aparecen (tope, `vistas % columnas`).
5. Cómo comprobar la equivalencia: la prueba condicional y el informe de §10.

## 14. Riesgos

- El port debe replicar signos y orden de Euler; la prueba condicional lo vigila.
- Determinismo atado a la versión de zlib del Node usado; se declara en la prueba.
- Piezas con `rotation` de cara solo se ejercitan con la hamaca sintética y con la prueba sintética.
