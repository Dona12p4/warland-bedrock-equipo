# Dagas R7 — separación FP, filo TP y escala

El usuario aceptó que ambas dagas ya aparecen en R6. En el nuevo `Arma.mp4` pidió una daga a cada lado en primera persona, un agarre natural en tercera persona y un tamaño aproximado a media espada vanilla. R7 ajusta sólo ocho canales de pose/escala. **Visibilidad R6 aceptada; encuadre, agarre y tamaño R7 Por validar.**

Forma R4, geometría, 112 cubos, UV, PNG, pivotes y bindings permanecen idénticos a R6. `shadow_daggers.geo.json`, attachable y render controller son copias byte a byte de R6. Se mantiene el único clip `hold` y la prioridad de cualquier objeto real en la mano secundaria. BP, daño, dash, partículas y otras armas no cambian. Revisiones anteriores intactas.

## Ajustes

Todos estos valores son **Blockbench**. El exportador invierte posición X y rotación X/Y al generar Bedrock.

| Rama | Antes R6 | R7 |
|---|---|---|
| FP derecha, posición | `[0,0,0]` | `[1.5,1,0]` |
| FP izquierda, posición | `[-10.5,0,0]` | `[-20.5,1,0]` |
| FP ambas, escala | `0.8` | `0.65` |
| TP derecha, rotación | `[90,45,90]` | `[90,-83,-90]` |
| TP izquierda, rotación | `[90,-27,-90]` | `[90,65,90]` |
| TP ambas, escala | `1` | `0.85` |

FP conserva exactamente las rotaciones de ambas dagas y el marco común R6. La separación pasa de 10.5 a 22 unidades del marco, se abre ligeramente la derecha y se suben ambas una unidad para compensar la reducción de tamaño. Según los fotogramas R6, la derecha estaba aproximadamente al 70% del ancho y la izquierda al 50%; la nueva distribución pretende acercarse a 73%/29%. Es una estimación, no una medición del encuadre final del cliente.

TP corrige **la orientación del filo**, no sólo la punta: el filo R4 es −X local en la derecha y +X local en la izquierda. En R6 ambos filos apuntaban hacia arriba. Se aplica `Rx_world(-38°) × pose_world_R6 × Ry_local(180°)`, compensando el padre nativo y el agarre, para obtener:

- Punta en ambos lados: `[0,-0.173648,-0.984808]`, hacia delante y 10° abajo.
- Filo en ambos lados: `[0,-0.984808,0.173648]`, hacia abajo.

El cálculo usa el padre derecho de reposo `18°` en Blockbench y el izquierdo `0°` con secundaria vacía, más agarre `-125°`. La animación vanilla `animation.player.holding` aplica `-this * 0.5 - 18.0` al brazo derecho en coordenadas Bedrock; caminar, agacharse y el movimiento del brazo modifican la pose final. [Fuente oficial](https://raw.githubusercontent.com/Mojang/bedrock-samples/main/resource_pack/animations/player.animation.json).

## Criterio de tamaño

Medida exacta del modelo aprobado, transformando los ocho vértices de cada cubo por su rotación local: longitud Y **11.893233176** unidades. En R7 queda en **10.109248200** unidades con escala TP 0.85 y **7.730601565** con escala FP 0.65.

El [sprite oficial de espada de hierro](https://raw.githubusercontent.com/Mojang/bedrock-samples/main/resource_pack/textures/items/iron_sword.png) mide 16×16 píxeles, pero los recursos consultados no exponen su escala equipada nativa. Por tanto **no se afirma que la daga mida exactamente el 50% de una espada en pantalla o en el mundo**. El objetivo aproximado requiere comparación en el cliente con la misma cámara/FOV.

## Fuente y estudios

- `dagas.bbmodel`: fuente R6 copiada y ajustada mediante ocho operaciones reales de MCP Blockbench; `dagas_blockbench4.bbmodel`: copia compatible con Blockbench 4.x.
- `preparar_revision.py`, `operaciones_mcp.json`, `presentacion.json`: cálculo/valores y operaciones reproducibles.
- `blockbench.geo.json`, `blockbench.animation.json`: exportaciones MCP. Geometría byte idéntica a R6. Formatos del proyecto conservados: geo 1.16.0 y animación/attachable/controller 1.10.0.
- `finalizar_exportacion.py`: comprueba campos geométricos intactos, copia recursos no alterados y registra hashes.
- `preservacion_r6.json`, `fidelidad_r4.json`, `validacion_mcp.json`, `reproducibilidad.json`: evidencias de preservación, comprobaciones y segunda exportación idéntica byte a byte.
- `estudio_fp.png` / `estudio_tp.png`: renders MCP del rig R7 con padres nativos aproximados y offhand vacío. Las copias `.bbmodel` y `operaciones_estudios_mcp.json` registran su reproducción.

Las imágenes de estudio usan cámara ortográfica y encuadre automático; **no representan el FOV ni el tamaño final en pantalla**. TP separa las manos mediante padres de estudio. FP conserva el marco real y la separación nueva. Las expresiones de visibilidad se evalúan como constantes de la cámara elegida sólo en estas copias de estudio; el modelo integrado mantiene Molang R6.

Para reproducir la fuente: copiar R6 a otra revisión, ejecutar `preparar_revision.py`, aplicar `operaciones_mcp.json` con `bbmodel_edit`, exportar geo y animación mediante MCP, y ejecutar `finalizar_exportacion.py`. Los estudios se reproducen aplicando sus operaciones a copias del modelo, renderizando `hold` a t=0; vistas back para FP y three-quarter para TP.

## Comprobaciones y pendiente

`node --test venue/addon/tests/daggers_assets.test.js`: **12/12**. Incluye fidelidad R4, geometría/attachable/controller idénticos R6, sólo ocho canales cambiados, un escritor por hueso, escala heredada, cambio FP→TP→FP y secundaria real, compensación matricial FP/TP, filo/punta calculados y tamaño medido por vértices.

MCP: **0 errores / 0 avisos**, autoensayos detectan defectos. La evaluación booleana de las pruebas no es un intérprete Molang y no sustituye la prueba en Bedrock.

| Comprobación breve | Esperado | Estado |
|---|---|---|
| FP en reposo, caminar y atacar | Una daga a cada lado, centro despejado, sin recorte incómodo. | No probado |
| TP frontal y lateral | Mango en cada mano; filos abajo y puntas hacia delante/ligeramente abajo. | No probado |
| Comparar con espada vanilla, misma cámara | Tamaño de daga cercano al objetivo solicitado. | No probado |
| Cambiar FP/TP y ocupar/vaciar secundaria | Conserva visibilidad aceptada R6 y prioridad del objeto real. | No probado |

Anotar dispositivo, FOV/cámara, contenido de secundaria y resultado Pasa/Falla/Rechazo conservador/No probado. No se marca validado por estas comprobaciones automáticas.
