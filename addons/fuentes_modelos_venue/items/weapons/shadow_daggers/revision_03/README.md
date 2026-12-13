# Dagas R3 · modelo y agarre en Blockbench

Corrección del vídeo `Arma`: R2 aparecía atravesada y separada del agarre en FP, y colgando demasiado baja en TP. Esta revisión sustituye `texture_meshes` por **cubos exportados desde un `.bbmodel` real**, sin cambiar el PNG R1, BP, estadísticas, habilidad o partículas.

- [Modelo editable Blockbench5](dagas.bbmodel) · [copia Blockbench4](dagas_blockbench4.bbmodel) · [abrir modelo completo en Blockbench web](abrir_blockbench.html).
- [Vista FP de estudio](estudio_fp.png) y [vista TP de estudio](estudio_tp.png). Son renders MCP de los modelos `estudio_fp.bbmodel` y `estudio_tp.bbmodel`, con transformación de anclajes aproximada; **no son capturas de Minecraft**. Los cubos alrededor de los mangos en TP son marcadores del agarre únicamente para el estudio, no se exportan al juego.

## Fuente y coste

La textura sigue siendo `../revision_01/shadow_daggers.png`, byte por byte, con los colores aprobados. Se agrupan sus237texeles opacos en28filas contiguas: **28cubos por daga,84cubos en la geometría y56visibles como máximo**. La cota antes de descarte de caras es672triángulos visibles. Tres raíces representan derecha, izquierda FP e izquierda TP; solo una izquierda se muestra según la cámara y ambas se ocultan ante cualquier objeto real en offhand. No se ocupa la ranura secundaria ni se añade un segundo golpe.

Cada fila conserva su UV frontal completa. Las caras opuestas invierten U para que la misma textura acompañe la silueta, y las caras cortas toman un texel del borde. No se estira la fila completa sobre el grosor. Texel físico0,45u, grosor0,65u. Las caras internas permanecen; no se ha medido el rendimiento en móvil.

## Rig y poses

Pivote `[0,24,0]` en el mango, correspondiente al texel `[7.5,24.5]`. Jerarquía por daga: raíz de agarre → pose → arte. En Blockbench, agarre `Rx(-125°)` y arte `Rx(45°)`, siguiendo el esquema de la guadaña aceptada. Tras el arte, la longitud del mango es `+Z` y la normal de la hoja `+X`.

`calcular_rig.py` resuelve matrices, no añade giros arbitrarios. FP usa el padre del preset previo `Rz(115) Ry(45) Rx(-95)` y el giro del agarre: `pose = inversa(padre × agarre) × orientación_deseada`. Las puntas suben y se inclinan ligeramente al centro; la normal apunta hacia la cámara para leer la hoja. La izquierda FP usa el mismo anclaje principal y un desplazamiento lateral de14u convertido mediante la inversa de la cadena completa. Así no depende del brazo secundario vacío que baja Minecraft. En TP cada daga tiene su anclaje de mano real y el pivote coincide con el agarre, sin desplazamiento añadido.

Valores de las poses **exportadas a Bedrock**:

| Vista | Daga | Rotación | Posición | Escala |
|---|---|---|---|---|
| FP | Derecha | `[-80.021164,-31.409167,129.532719]` | `[0.66,2.19,0.86]` | `0.8` |
| FP | Izquierda | `[-110.773245,-39.401799,130.458408]` | `[4.843707,9.220573,12.220794]` | `0.8` |
| TP | Derecha | `[-45,0,180]` | `[0,0,0]` | `1` |
| TP | Izquierda | `[27,0,0]` | `[0,0,0]` | `1` |

Las posiciones/rotaciones de `presentacion.json` son las de Blockbench, cuyo codec invierte X de posición y X/Y de rotación para Bedrock. Las pruebas verifican esa exportación y la orientación calculada. Los bindings permanecen fijos. La visibilidad usa prefijos `dagger_left_fp*` y `dagger_left_tp*` para incluir las tres partes de cada jerarquía; los clips también ponen a escala0 la variante que no corresponde a la vista.

No se sobrescribe el jugador ni se agrega otro reloj de ataque. La pareja acompaña las transformaciones nativas de sus anclajes. El ataque script y su selección de objetivos no pertenecen a esta revisión.

## Edición y exportación

1. Editar `dagas.bbmodel` con Blockbench o MCP. El modelo se creó y editó con `bbmodel_create`, `bbmodel_add_texture` y `bbmodel_edit`.
2. Conservar `bedrock_binding` en las tres raíces; el exportador MCP lo traslada a `binding` y el cierre verifica que coincida.
3. Exportar con `bbmodel_export_bedrock_geometry` a `blockbench.geo.json` y `bbmodel_export_bedrock_animation` a `blockbench.animation.json`. Son exportaciones directas del modelo.
4. Ejecutar `node exportar.mjs`. Solo ajusta límites visibles, conserva el `format_version:1.10.0` del RP de animación y genera attachable/controlador/hashes. No cambia cubos ni claves exportadas. El generador del addon verifica los hashes antes de copiar los recursos.
5. Actualizar estudio y repetir las comprobaciones pertinentes; después compilar, empaquetar y desplegar mediante el flujo general del proyecto.

`calcular_rig.py` documenta y reproduce las matrices y genera operaciones MCP en `/tmp/venue57_dagas_ops.json`; no aplicar todas las operaciones sobre un modelo ya poblado. `filas.json` registra máscara y recuentos. R1/R2 y paquetes publicados permanecen intactos.

## Evidencia y límites

`comprobacion_mcp.json`: comprobaciones de jerarquía, referencias y volúmenes sin errores, incluyendo defectos introducidos por el self-test. No se usa la prueba global de solapamientos porque las tres representaciones coinciden en la pose fuente y solo se separan/ocultan al animar. Dos renders MCP inspeccionados, UV corregidos y exportación con cero primitivas omitidas. Siete pruebas focales del generador pasan.

**Cliente: No probado.** Verificar ambas dagas en FP/TP, agarre al caminar/golpear, manos delgadas/clásicas, cambio de vista y escudo/mapa reales. El estudio matemático no reproduce FOV, todas las poses del brazo, latencia ni evaluación Molang del cliente; no cierra esos casos.

Fuentes: [bindings y animaciones de attachables](https://learn.microsoft.com/en-us/minecraft/creator/documents/attachables?view=minecraft-bedrock-stable), [geometría1.16 con cubos/UV por cara](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/visualreference/geometry.v1.16.0?view=minecraft-bedrock-stable), [ocupación de offhand](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/molangreference/examples/molangconcepts/queryfunctions/query_is_item_equipped?view=minecraft-bedrock-stable). Referencia local de poses aceptadas: `weapons/revision_20/guadana.bbmodel`; solo lectura.
