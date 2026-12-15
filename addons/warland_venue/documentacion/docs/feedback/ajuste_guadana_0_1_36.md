# Guadaña: agarre y orientación · 0.1.36

3 de diciembre de 2026. **Por validar en cliente.** Inspección explicada al usuario antes de modificar archivos. Referencias: [Guadaña](../../evidencias/0.1.36/guadana_usuario.png) y [espada vanilla](../../evidencias/0.1.36/espada_usuario.png). Las capturas muestran que R8 no resolvió la postura solicitada; se descarta la aproximación afín anterior como criterio de éxito visual.

## Inspección verificada

- BP `items/void_scythe.json`, format_version **1.26.20**: `warland_meteor:void_scythe`, icono `warland_meteor_void_scythe`, `hand_equipped: {value:true}`, sin `render_offsets`. Daño, durabilidad, componentes y comportamiento intactos.
- RP `attachables/void_scythe.json`, formato **1.10.0**: mismo identifier, geometría `geometry.warland_venue.void_scythe_tool`, textura `textures/items/warland_meteor_void_scythe`, material `entity_alphatest`, controlador `controller.render.item_default`. Selecciona FP/TP con `context.is_first_person`.
- `models/entity/void_scythe.geo.json`, formato **1.16.0**: modelo 3D de 179 prismas, textura de 32×32; no es un ítem sin attachable. Tres huesos: `scythe_grip` → `scythe_pose` → `scythe_art`.
- El pivote compartido `[0,24,0]` ya cae en el mango; `scythe_grip` usa `q.item_slot_to_bone_name(c.item_slot)`. No se desplaza el pivote ni la geometría. Las rotaciones estáticas `[125,0,0]` y `[-45,0,0]` explican por qué no se pueden insertar literalmente los ejemplos de una espada en `scythe_pose`.
- `animations/void_scythe.animation.json`, formato **1.8.0**: R8 tenía FP `[153,0,0]` y TP `[-45,0,180]`, sin traslación/escala. Ahora solo se cambia FP. TP aceptada se conserva íntegra.

## Valores finales de Bedrock

Valores del hueso `scythe_pose`, tiempo `0.0`; no son ángulos absolutos de cámara.

| Vista | Rotación XYZ (grados) | Posición XYZ (unidades de modelo) | Escala XYZ |
|---|---|---|---|
| Primera persona | `[105.12,10.95,-28.07]` | `[0.66,2.19,0.86]` | `[0.8,0.8,0.8]` |
| Tercera persona, intacta | `[-45,0,180]` | `[0,0,0]` implícita | `[1,1,1]` implícita |

La nueva rotación se calcula compensando la jerarquía completa, no sumando otro giro X. Referencia de estudio: [preset oficial de Blockbench](https://github.com/JannisX11/blockbench/blob/master/js/formats/bedrock/attachable_preview.js). Padre FP en coordenadas Blockbench `Rz(115) Ry(45) Rx(-95)`; grip `Rx(-125)`; art `Rx(45)`. Objetivo de estudio `Ry(20) Rx(10) Ry(90) Rx(-45)`, para mostrar el mango aproximadamente vertical y el canto sin ocultar la cara. Se resuelve la rotación de pose y se redondea a dos decimales. Blockbench invierte X/Y de rotación y X de posición al exportar a Bedrock.

**Límite:** el preset y el render de estudio no reproducen el balanceo, FOV ni toda la composición de animaciones del cliente. La [vista de orientación](../../evidencias/0.1.36/estudio_orientacion.png) confirma la silueta en ese estudio; no demuestra el encuadre en juego. La escala baja un 20% respecto a R8, con pequeño desplazamiento de encuadre.

## Ajuste y reversión

Fuente vigente: [R9](../../models_src/items/weapons/revision_09/README.md). En Blockbench, FP usa rotación `[-105.12,-10.95,-28.07]`, posición `[-0.66,2.19,0.86]`, escala `0.8`. Modificar el clip FP, exportar animaciones y actualizar `exportacion.json`; después compilar y publicar una versión nueva. No editar solo el RP generado: el build lo reemplaza.

- **Tamaño:** cambiar los tres `0.8` a `0.75` reduce un poco más; `0.85` aumenta.
- **Giro local:** variar la tercera componente de `rotation` (`-28.07`) en pasos de 2°; la inclinación visible combina los tres ejes y debe comprobarse en cliente.
- **Altura:** por la rotación heredada, aumentar solo Y local no equivale a subir en pantalla. En el preset, sumar `h × [-0.641,0.736,-0.219]` a la posición Bedrock sube `h` unidades de estudio. Ejemplo `h=1`: `[0.019,2.926,0.641]`.
- **Acercar:** en el mismo preset sumar `d × [-0.707,-0.455,0.542]` a la posición Bedrock acerca `d` unidades al plano de cámara. Para ajustar tamaño aparente con menos cambios de agarre, preferir escala.

Esas direcciones son estimaciones del preset; hacer cambios pequeños, no aplicarlas como coordenadas globales del jugador. [R8 inmutable](../../models_src/items/weapons/revision_08/README.md) y el paquete 0.1.35 quedan como respaldo. Para revertir código, seleccionar R8 en `equipment_assets.mjs`, restaurar expectativas correspondientes y generar otra versión; no sobrescribir 0.1.35/0.1.36.

## Verificación y prueba breve

491 pruebas pasan; 57 JSON, 151 archivos. Comprobados enlaces BP/RP, exportaciones y geometría/TP idénticas. Se retira la prueba de proyección afín que no predijo el cliente, conservando caracterización de arte, agarre y TP. No cambia PNG, UV, estadísticas, otros ítems ni animaciones del jugador. No se repite la sonda de forja porque su BP es idéntico.

Un solo jugador, armas existentes, 20–30 segundos estimados; sin repetir forja. Registrar dispositivo, FOV si se conoce y versión:

| Caso | Resultado esperado | Resultado |
|---|---|---|
| FP quieto y mirando arriba/abajo | Mango aproximadamente recto, cabeza arriba; no tapa media pantalla | [ ] No probado |
| Caminar y dar dos golpes | Mantiene agarre y vuelve a la misma postura; sin saltos ni recortes evidentes | [ ] No probado |
| TP breve | Presentación previamente aceptada conservada | [ ] No probado |

Resultados permitidos: Pasa / Falla / Rechazo conservador / No probado. No hay avisos nuevos. Las animaciones de ataque y partículas nuevas se abordan después de aceptar este ajuste.

## Archivos de esta entrega

- Nuevo respaldo editable de trabajo: `models_src/items/weapons/revision_09/{guadana.bbmodel,guadana_blockbench4.bbmodel,void_scythe.geo.json,void_scythe.animation.json,exportacion.json,README.md}`. Geometría copiada idéntica, sin modificar R8.
- Selección de fuente: `addon/tools/equipment_assets.mjs`. Caracterización: `addon/tests/equipment_assets.test.js`.
- RP funcional modificado: `addon/resource_packs/animations/void_scythe.animation.json`.
- Versión/compilación: `addon/package.json`, `addon/package-lock.json`, `addon/behavior_packs/manifest.json`, `addon/resource_packs/manifest.json`, `addon/behavior_packs/scripts/config/Version.js`, `addon/release_manifest.json`.
- Índices actualizados: `README.md`, `PLAN_DESARROLLO.md`, `HISTORIAL_VERSIONES.md`, `CHANGELOG_PRUEBAS.md`, `FUNCIONALIDADES_PARA_DISENADOR.md`, `armas_de_luz_y_oscuridad.md`, `addon/README.md`, `docs/README.md`, `docs/pruebas/PRUEBA_ARMAS_A.md`, `models_src/items/weapons/README.md`, `paquetes/README.md`.
- Nuevo informe: este archivo. Evidencia nueva agrupada en `evidencias/0.1.36/`; paquete nuevo `paquetes/warland_venue_0.1.36.mcaddon` y su `.sha256`. Las copias de Venue en servidor aislado/compartido y los registros del instalador se sincronizan con la entrega.

BP/items, attachable, geometría del RP y PNG **sin cambios de contenido**. El generador puede reescribir recursos idénticos; la comparación por contenido permite distinguirlos.
