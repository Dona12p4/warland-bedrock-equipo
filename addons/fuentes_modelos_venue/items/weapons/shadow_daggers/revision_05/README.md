# Dagas de Sombra R5 — pareja R4 integrada, por validar

El usuario aprobó las vistas R4 y pidió incluir **las dos dagas**. R5 integra esa forma sin rediseñarla: cada daga tiene los mismos 28 cubos, posiciones relativas al agarre, giros, UV y atlas PNG de R4. R1–R4 permanecen intactas. El aspecto en cliente queda **Por validar**; estas comprobaciones no son validación en Bedrock.

## Qué se integra

- `dagas.bbmodel`: modelo Bedrock construido mediante MCP Blockbench real, 8 huesos y 112 cubos (cuatro copias de 28). No es una imagen conceptual. Se dibujan dos dagas por cámara con mano secundaria vacía; con objeto real secundario, sólo la derecha.
- FP: una sola raíz `daggers_fp`, binding `main_hand`, contiene un marco común y dos dagas. La izquierda se separa lateralmente en ese marco; no depende de un segundo binding FP ni de un desplazamiento largo repartido por tres ejes.
- TP: dos raíces, `main_hand` y `off_hand`; pivote de cada arma en el centro del mango. Escala 1.
- Visibilidad: una consulta `owning_entity->q.is_item_equipped('off_hand')`, en una sentencia propia; segunda sentencia transforma ese dato en permiso para la copia izquierda. Cuatro reglas exactas, sin comodines solapados, eligen los cuatro huesos con cubos. Una animación constante por cámara oculta también la geometría inactiva mediante escala cero.
- No cambia inventario, estadísticas, daño, dash, enfriamientos, texturas ni otras armas. La copia izquierda es cosmética, no agrega golpes. Conserva el swing nativo.

R3 usaba tres bindings y una sentencia Molang con dos remapeos de contexto y condiciones redundantes. R5 reduce esos puntos de fallo. No se demostró que alguno fuese la causa exacta de la ausencia de la izquierda en R3.

## Fuente y salidas

| Archivo | Uso |
|---|---|
| `preparar_modelo.py` | Calcula matrices, poses y las operaciones MCP desde los cubos R4. |
| `operaciones_mcp.json` | Operaciones realmente aplicadas: huesos, 112 cubos y dos animaciones constantes. |
| `aplicar_bindings.py` | Inserta sólo el metadato de binding no expuesto por `add_group` de MCP. |
| `dagas.bbmodel` | Fuente editable integrada, formato Blockbench 5.0. |
| `dagas_blockbench4.bbmodel` | Copia de compatibilidad para abrir en Blockbench 4.x; no es la fuente de exportación. |
| `blockbench.geo.json`, `blockbench.animation.json` | Exportaciones originales MCP. |
| `shadow_daggers.*.json` | Recursos fuente de RP leídos por `addon/tools/daggers_assets.mjs`. |
| `finalizar_exportacion.py` | Conserva geometría, adapta sólo versión de animación a 1.10.0 y genera visibilidad/manifiesto. |
| `presentacion.json` | Parámetros, matrices y limitaciones del estudio. |
| `fidelidad_r4.json` | Cuatro fingerprints normalizados de 28 piezas; cada copia coincide con R4. |
| `validacion_mcp.json` | 0 errores / 0 avisos en outliner, nodos y grosor; autoensayos discriminan fallos. |
| `reproducibilidad.json` | Segunda exportación MCP idéntica byte a byte a ambas salidas originales. |
| `exportacion.json` | SHA256 de fuente/recursos y atlas; el generador rechaza divergencias. |
| `estudio_fp.png`, `estudio_tp.png` | Vistas MCP del rig real con padres nativos aproximados; no capturas del cliente. |
| `estudio_fp.bbmodel`, `estudio_tp.bbmodel`, `operaciones_estudios_mcp.json` | Copias de estudio y operaciones para reproducirlas; no se empaquetan. |

## Poses y cálculo

Matrices de Blockbench: Euler `Rz × Ry × Rx`; el codec Bedrock invierte posición X y rotación X/Y. El pivote de todas las armas es `[0,24,0]`. El punto original de agarre de R4 es `[−3.5,−2,0]` para derecha y `[3.5,−2,0]` para izquierda. Sólo se trasladaron los cubos desde esos puntos; sus rotaciones y UV no cambian.

El padre FP nativo usado para el estudio es `[-95,45,115]`, heredado del cálculo R3. Con agarre `[-125,0,0]`, se calcula `pose común = inverse(padre × agarre) × marco frontal`. El marco frontal es `diag(-1,1,-1)`. Luego se resuelven las orientaciones de ambas hojas para que su eje Y suba y la cara −Z mire a cámara. La separación izquierda se expresa directamente en X del marco común.

Valores **Blockbench**, no copiar sin conversión al JSON Bedrock:

| Hueso / cámara | Rotación | Posición | Escala |
|---|---|---|---|
| `daggers_fp_pose` FP | `[-22.038153,54.2413,-59.244248]` | `[-0.66,2.19,0.86]` | 1 |
| `dagger_fp_right` FP | `[15.069291,0,15.619392]` | `[0,0,0]` | 0.8 |
| `dagger_fp_left` FP | `[15.069291,0,-15.619392]` | `[-10.5,0,0]` | 0.8 |
| `dagger_tp_right` TP | `[90,45,90]` | `[0,0,0]` | 1 |
| `dagger_tp_left` TP | `[90,-27,-90]` | `[0,0,0]` | 1 |

Para ajustar separación FP: `dagger_fp_left.position[0]` en `preparar_modelo.py` (más negativo separa más en este marco). Para tamaño: escala `.8` de ambas dagas FP. El centro del mango continúa siendo el pivote; no mover cubos ni rediseñar la hoja para corregir encuadre.

Los estudios añaden un padre nativo estimado al rig real y lo renderizan ortográficamente. TP añade separación entre manos sólo en la copia de estudio. No simulan FOV, bobbing, brazo, todas las posturas del jugador ni la evaluación Molang del cliente; no garantizan el encuadre en PC/móvil. Sus colores usan iluminación de estudio, conservando el PNG original.

## Reproducción

1. Ejecutar `python preparar_modelo.py` dentro de esta carpeta.
2. En una copia de trabajo nueva: MCP `bbmodel_create` (bedrock, 32×32, box_uv false), `bbmodel_add_texture` desde `../revision_01/shadow_daggers.png`, nombre `atlas_aprobado_R1`, y `bbmodel_edit` con `operaciones_mcp.json`.
3. Ejecutar `python aplicar_bindings.py`; sólo añade los tres bindings.
4. MCP `bbmodel_export_bedrock_geometry` a `blockbench.geo.json`, identificador `geometry.warland_venue.shadow_daggers_pair`, `visible_bounds:true`. MCP `bbmodel_export_bedrock_animation` a `blockbench.animation.json`.
5. Ejecutar `python finalizar_exportacion.py`. Geometría mantiene formato 1.16.0; animación empaquetada conserva formato del proyecto 1.10.0. Attachable/controlador permanecen 1.10.0.
6. `node --test venue/addon/tests/daggers_assets.test.js` desde la raíz: **8/8**. Prueban copias R4, PNG, rig, matrices, recursos, estados booleanos esperados y exportación. El test booleano no es un intérprete Molang.
7. Para estudios: copiar el modelo, aplicar `operaciones_estudios_mcp.json` ajustando rutas y renderizar clips FP/TP (back / three-quarter, respectivamente), 1200×900, studio, ortográfico. Abrir los PNG antes de integrar.

## Prueba breve pendiente

| Caso | Esperado | Estado |
|---|---|---|
| FP, mano secundaria vacía, seleccionar dagas | Dos dagas, mangos en zonas de agarre y centro libre. | No probado |
| Caminar, correr, atacar y Paso Umbrío | Ambas siguen la pose; ataque/dash previos intactos. | No probado |
| Equipar escudo/mapa/tótem/flecha en secundaria | Objeto real conserva prioridad y la copia izquierda desaparece. | No probado |
| Vaciar secundaria, cambiar de slot y volver | Reaparece la daga izquierda. | No probado |
| TP frontal, lateral y movimiento | Dos dagas en sus manos; no atraviesan el cuerpo. | No probado |
| Repetir FP en móvil | Encuadre proporcionado; no oculta botones ni mira. | No probado |

Registrar resultado Pasa/Falla/Rechazo conservador/No probado, dispositivo, modo de cámara y contenido real de la mano secundaria. El comportamiento en Bedrock sólo puede cerrarlo la prueba del usuario.
