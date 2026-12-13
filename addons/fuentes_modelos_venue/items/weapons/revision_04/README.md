# R4 · imagen aprobada y poses de Guadaña en Blockbench

03/12/2026. Petición tras `Armas.mp4`: restaurar la textura de Lanza **tal cual** aparece en previews y corregir la Guadaña mediante Blockbench. Esta instrucción reemplaza la restricción documental inicial de no empaquetar la fuente ampliada. No hay nueva generación ni reinterpretación de arte.

## Lanza: fuente exacta

[PNG aprobado](../../../../previews/armas/revision_01/fuentes/lanza_astral.png) → `astral_spear_item.png`: copia byte a byte, SHA `256309790cc128d7c8b40bd96d03562ba41d028e95cf95fab4d949834a9efef1`. La textura en mano `astral_spear_entity.png` es la misma imagen reflejada horizontalmente para la orientación nativa. Deshacer esa reflexión produce los mismos píxeles RGBA que la fuente, comprobado automáticamente. No se reduce, recorta, impone máscara vanilla ni repinta.

Se conserva resolución original **1254×1254**, con dimensiones lógicas32 del modelo. [Procedencia](procedencia.json). Geometría, pose, animaciones/controladores, alcance, daño y habilidades de lanza son idénticos a0.1.30. El encantamiento y la iluminación de Minecraft siguen afectando cómo se ve el material; igualdad de PNG no significa igualdad de captura con todos los efectos.

Coste por confirmar en móvil: la fuente exacta ocupa aproximadamente6MiB RGBA sin comprimir, cerca de8MiB con mipmaps por textura. El contorno de la imagen requiere más geometría que el sprite32 en un `texture_mesh`; no se ha medido el coste del motor. No se afirma equivalencia de rendimiento. El PNG fuente se conserva por petición expresa. La [guía oficial de recursos](https://learn.microsoft.com/en-us/minecraft/creator/documents/practices/improvingperformanceandresourceusage?view=minecraft-bedrock-stable) ya no recomienda forzar todas las texturas a potencias de2 y distingue el atlas automático de las texturas de entidad; recomienda hasta256×256 para texturas no-entidad y advierte que el atlas puede reducirse automáticamente. El icono conserva el archivo pedido, pero su resolución final dentro del atlas y rendimiento requieren cliente.

## Guadaña: fuente editable y exportaciones

- [Proyecto Blockbench5](guadana.bbmodel), fuente canónica; [copia para Blockbench4](guadana_blockbench4.bbmodel).
- [Geometría exportada](void_scythe.geo.json) y [animaciones exportadas](void_scythe.animation.json), vinculadas por [hashes](exportacion.json).
- [Vista de estudio](vista_primera_persona.bbmodel), solo para revisar orientación; no se empaqueta.

El vídeo muestra que la R3 se sostiene completa en tercera persona, pero en primera la cabeza queda abajo/izquierda y el mango arriba/derecha. R3 no tenía poses por perspectiva. Su comprobación matemática anterior tampoco aplicaba la inversión X/Y del codec: no demostraba orientación en cliente.

En R4 se importa fielmente la geometría R3 (179 cubos y textura intactos), con conversiones del [codec oficial de Blockbench](https://raw.githubusercontent.com/JannisX11/blockbench/master/js/formats/bedrock/bedrock.js). Se añade el hijo `scythe_pose` en el mismo pivote del agarre. Primera persona: −90°X en Blockbench, exportado como +90°X de Bedrock. Tercera: pose0, mismas coordenadas y rotaciones anteriores. `context.is_first_person` selecciona una sola pose; no se anima el brazo ni se duplica `attack_time`. El swing nativo sigue heredado por el binding a la mano.

Se usa `bedrock_binding` en el proyecto editable; el exportador lo convierte a `binding` en geometría1.16. Los exports se comprueban antes de generar el paquete. No editar únicamente el JSON compilado.

## Vistas y límites

La vista de estudio aplica la orientación del [preset first-person oficial](https://raw.githubusercontent.com/JannisX11/blockbench/master/js/formats/bedrock/attachable_preview.js): Euler(−95,45,115), ordenZYX. Se renderiza con encuadre automático ortográfico, **sin simular cámara/hand/FOV exactos del cliente**:

- [Pose anterior](../../../../evidencias/0.1.31/guadana_fp_anterior.png): reproduce la orientación incorrecta del vídeo.
- [Pose corregida](../../../../evidencias/0.1.31/guadana_fp_corregida.png): cabeza arriba/delante y mango hacia abajo/derecha.

La caja de visibilidad se toma de `visible_box:[3,4,1]` del modelo editable y cubre ambas poses; el exportador MCP ajustaba automáticamente solo el reposo. [Muestreo de poses](../../../../evidencias/0.1.31/poses_blockbench.json).

[Comparativa etiquetada](../../../../previews/armas/revision_04/index.html). Validación estructural/animaciones sin errores; [detalle de gates y límites](../../../../evidencias/0.1.31/blockbench_validaciones.json). El suelo no es requisito de un objeto sostenido; no se interpreta ese gate como prueba de colisión. Los tests comparan tercera persona, pivote, texeles y signos de exportación.

**Por validar en Minecraft:** tamaño/encuadre final, agarre durante el swing y textura original de lanza bajo iluminación y glint. No se declara Hecho.
