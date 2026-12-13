# R5 · agarre y profundidad de armas

03/12/2026. Corrección solicitada tras el nuevo `Armas.mp4` de74,15s. Texturas aprobadas, orientación de las hojas y animaciones conservadas. Esta revisión modifica geometría; no hay nuevos bitmaps.

## Guadaña

[Proyecto Blockbench5](guadana.bbmodel), [copia Blockbench4](guadana_blockbench4.bbmodel), [geometría](void_scythe.geo.json), [animaciones](void_scythe.animation.json) y [hashes de exportación](exportacion.json). Se modifica el proyecto con MCP y se exporta; el generador comprueba sus hashes antes de compilar.

El pivote anterior `[0.1,19,-6]` no coincide con la mano del binding. R5 traslada todos los cubos y pivotes en Bedrock por `[-0.1,+5,+6]` (en Blockbench `[+0.1,+5,+6]`). El mango queda en `[0,24,0]`. No basta con cambiar solo el pivote. El grosor de cada cubo aumenta de0,5 a1 unidad, simétricamente; mismas179 piezas y mismos texeles. Giros de raíz/arte y poses FP/TP no cambian.

Comprobación con el [preset oficial de Blockbench](https://raw.githubusercontent.com/JannisX11/blockbench/master/js/formats/bedrock/attachable_preview.js) y el [humanoide de Mojang](https://raw.githubusercontent.com/Mojang/bedrock-samples/main/resource_pack/models/entity/humanoid.custom.geo.json): el punto de mano es `[6,15,1]` en coordenadas Blockbench antes de inclinar el brazo. La transformación de TP es `[5,22,0]+Rx(15°)·([1,-31,1]+p)`. Con p=`[0,24,0]` coincide exactamente con el punto transformado de la mano. R4 quedaba separado aproximadamente7,81 unidades de modelo.

Estudios editables [antes](estudio_agarre_r04.bbmodel) / [después](estudio_agarre_r05.bbmodel) incluyen el brazo de referencia oficial; **solo estudio, no se exportan al addon**. Su textura procede de `Blockbench/assets/player_skin.png`, incrustada sin cambios; no representa la skin del jugador. [Vista FP](estudio_primera_persona.bbmodel): orientación del preset, encuadre automático ortográfico, no simulación del FOV del cliente. [Comparativa](../../../../previews/armas/revision_05/index.html).

## Lanza

Conserva exactamente los PNG deR4 y el modelo/animaciones nativos. Único cambio: `texture_meshes.use_pixel_depth:true` en el generador. La [documentación de Bedrock](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/visualreference/geometry.v1.16.0?view=minecraft-bedrock-stable) define profundidad de un píxel en espacio de entidad; confalse se usan voxeles cúbicos ligados a la resolución. Con textura1254 y extensión32, el espesor anterior inferido era32/1254≈0,0255 unidades. El nuevo espesor1 mantiene la silueta y su profundidad no depende de la resolución de la imagen. Escala/rotación/UV/pose vanilla conservadas.

No se reduce ni regenera la fuente1254 aprobada. Su coste en móvil permanece por medir. Blockbench representa texture_mesh con espesor propio; una vista suya no acredita el valorfalse del motor, por eso la corrección de lanza se contrasta con el contrato oficial y queda pendiente de cliente.

## Comprobación y límites

[Poses](../../../../evidencias/0.1.32/poses_blockbench.json), [gates](../../../../evidencias/0.1.32/blockbench_validaciones.json). Bounds `[3,4,1]` contienen ambas poses: FP y10,182..28,2/z−16,21..5,459; TP y18,541..40,21/z−13,818..4,2. El gate de suelo usa−1000 porque es un arma sostenida; detachment no aplica a padres sin cubos. La coincidencia mano/mango se comprueba expresamente en el test del preset. No equivale a validar swing, cámara, brazo slim o render de Minecraft. Estado: **Por validar**.
