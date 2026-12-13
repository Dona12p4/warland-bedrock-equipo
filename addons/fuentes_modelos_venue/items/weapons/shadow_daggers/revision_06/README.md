# Dagas R6 — visibilidad con un único clip, Por validar

En el vídeo `Arma` de la 0.1.60 el usuario mostró **ambas dagas invisibles en FP y TP**. Las comprobaciones estructurales de R5 no validaron el render de Bedrock. R6 elimina dos mecanismos simultáneos de ocultación: clips separados que escribían escala cero en la rama contraria y `part_visibility` del controlador. La doble ocultación o mezcla de escalas es una **hipótesis**, no una causa demostrada mediante registros del cliente.

R5 permanece intacta. R6 conserva exactamente geometría, 112 cubos, UV, PNG, pivotes, bindings y poses activas FP/TP de R5; los cuatro conjuntos de 28 piezas siguen siendo idénticos a R4. No cambia BP, daño, partículas, inventario, dash ni otras armas.

## Selección en un solo lugar

Un clip `animation.warland_venue.shadow_daggers.hold` siempre activo escribe los cinco huesos animados una vez por canal. Las rotaciones y posiciones permanecen en su pose activa y la selección sucede sólo mediante escala. El controlador de render conserva geometría/materiales/texturas, sin `part_visibility`.

Preanimación:

```molang
v.venue_daggers_fp = c.is_first_person;
v.venue_daggers_offhand = (c.owning_entity->q.is_item_equipped('off_hand'));
v.venue_daggers_left = v.venue_daggers_offhand == 0.0;
```

| Hueso | Escala uniforme del único clip |
|---|---|
| `daggers_fp_pose` | `v.venue_daggers_fp ? 1 : 0` |
| `dagger_fp_right` | `0.8` |
| `dagger_fp_left` | `v.venue_daggers_left ? 0.8 : 0` |
| `dagger_tp_right` | `v.venue_daggers_fp ? 0 : 1` |
| `dagger_tp_left` | `!v.venue_daggers_fp && v.venue_daggers_left ? 1 : 0` |

Las dos dagas FP heredan la escala del marco común. Resultado esperado: dos FP a escala efectiva 0.8 o dos TP a escala 1 si la secundaria está vacía; una sola daga derecha si está ocupada. Cambiar cámara no activa otro clip ni conserva un escritor de escala cero de la cámara anterior. Las copias izquierdas siguen siendo cosméticas, sin ocupar el inventario ni añadir daño.

## Archivos y reproducibilidad

- `dagas.bbmodel`: copia R5 con animaciones reemplazadas por MCP Blockbench. `dagas_blockbench4.bbmodel` es copia para abrir en Blockbench 4.x.
- `preparar_revision.py`: copia fuente R5 si el destino no existe y genera `operaciones_mcp.json` / `presentacion.json`. No ejecutar las operaciones otra vez sobre una fuente ya convertida: ya no contiene los clips que elimina.
- `operaciones_mcp.json`: 18 operaciones MCP reales: eliminar dos clips, crear `hold` y escribir sus 15 canales. Molang está en las claves del modelo, no sólo en el RP generado.
- `blockbench.geo.json` / `blockbench.animation.json`: exportación directa MCP. Geometría byte idéntica a R5.
- `finalizar_exportacion.py`: comprueba preservación, genera attachable/controlador y adapta sólo versión de animación de la salida MCP 1.8.0 al formato del proyecto 1.10.0. Geometría sigue 1.16.0; attachable/controlador siguen 1.10.0.
- `shadow_daggers.*.json`: fuente consumida por `addon/tools/daggers_assets.mjs`, ahora apuntando a R6.
- `preservacion_r5.json`: comparaciones de geometría y campos intactos del modelo; `fidelidad_r4.json`: huellas de las 28 piezas por copia.
- `validacion_mcp.json`: 0 errores y 0 advertencias en outliner/nodos/grosor, con autoensayos que detectan defectos.
- `reproducibilidad.json`: exportaciones MCP repetidas idénticas byte a byte.
- `exportacion.json`: hashes de fuente y recursos verificados al generar assets.

Para reproducir: crear otra revisión desde `../revision_05/dagas.bbmodel`, aplicar las operaciones con `bbmodel_edit`, exportar geometría (`geometry.warland_venue.shadow_daggers_pair`, límites visibles activos) y animación por MCP a los nombres anteriores, y ejecutar `finalizar_exportacion.py`. Los estudios de forma/pose de R5 siguen describiendo las poses activas de R6; no se generó una imagen nueva que aparentase demostrar la visibilidad en Bedrock.

## Comprobaciones

`node --test venue/addon/tests/daggers_assets.test.js`: **11/11**. Comprueba un escritor por hueso/canal, selección efectiva incluyendo ancestros, dos dagas con secundaria vacía, una con objetos reales, alternancia FP→TP→FP, ocupar/vaciar secundaria, poses activas idénticas a R5, geometría byte idéntica y fidelidad R4.

La evaluación booleana de pruebas cubre únicamente estas expresiones; **no es un intérprete Molang ni valida el cliente**. El paquete y despliegue se comprueban en el flujo general del proyecto, fuera de esta revisión de modelo.

| Prueba breve de cliente | Esperado | Estado |
|---|---|---|
| Equipar dagas, secundaria vacía, FP | Dos dagas visibles. | No probado |
| Cambiar FP→TP→FP | Dos visibles en cada vista, sin desaparecer al volver. | No probado |
| Poner escudo/mapa/tótem/flecha en secundaria | Daga izquierda cosmética oculta; objeto real intacto. | No probado |
| Vaciar secundaria y cambiar de ítem/volver | Reaparecen ambas dagas. | No probado |
| Caminar, atacar y Paso Umbrío | Apariencia sin cambiar mecánicas previas. | No probado |

Registrar Pasa/Falla/Rechazo conservador/No probado, dispositivo, cámara y contenido de la secundaria. **Estado final: Por validar.**
