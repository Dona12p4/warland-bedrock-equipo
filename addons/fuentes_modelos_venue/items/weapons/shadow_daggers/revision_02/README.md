# Dagas de Sombra · revisión 02 · pareja visual

Corrección solicitada tras ver una sola daga en el lote inicial. Un único `warland_meteor:shadow_daggers` muestra dos mallas; **no añade un segundo ítem, golpe o coste de durabilidad**, no escribe el inventario ni ocupa la ranura secundaria. BP, daño, cadencia y habilidad permanecen fuera de esta revisión visual.

La textura es **el PNG de R1, byte por byte**. Se extruye su transparencia mediante `texture_meshes`, el mecanismo del arco oficial. Tres raíces sencillas reutilizan la misma textura y admiten el brillo de encantamiento: derecha, izquierda FP e izquierda TP. **Solo una de las dos izquierdas puede verse**, de modo que se presentan dos dagas, o una si offhand está ocupada. UV de16unidades y PNG32; `use_pixel_depth:false`, como el arco ya integrado. El pivote local `[3.75,0,3.75]` corresponde al mango (aproximadamente el texel7,24).

`node exportar.mjs` genera los cuatro JSON fuente y `exportacion.json`; `presentacion.json` concentra las poses. El generador del addon verifica sus hashes y exporta estos recursos. R1 y sus fuentes no se sobrescriben.

## Anclajes y animación

- **FP:** ambas mallas siguen el anclaje del ítem principal y, por tanto, su movimiento nativo. La secundaria tiene desplazamiento local Bedrock `[3.586,4.5203,-10.5218]`, calculado para desplazar12unidades a la izquierda en el preset de estudio. Se usa la inversa de la rotación nativa del preset `Rz(115) Ry(45) Rx(-95)` y se invierte X al pasar de Blockbench a Bedrock, como en los estudios anteriores. No se suma12al eje local X a ciegas. Esto evita que la mano secundaria vacía, que Minecraft baja durante `swap_item`, se lleve la daga fuera de la pantalla. Es una representación visual de la pareja, no una modificación de brazos o del inventario.
- **TP:** cada malla se liga a su mano (`main_hand`/`off_hand`) y hereda el movimiento de su brazo. El brazo izquierdo no recibe un golpe script extra. No se reemplaza `player.entity.json`, sus animaciones ni skins.
- Se ocultan **solo `dagger_left_fp` y `dagger_left_tp`** cuando `c.owning_entity->q.is_item_equipped('off_hand')` indica un objeto real. Escudo, mapa, tótem, flechas y otros ítems reales conservan prioridad. También se exige que las Dagas estén equipadas en la mano principal. El controlador elige cuál izquierda corresponde a la cámara actual mediante `c.is_first_person`.
- Las animaciones nuevas son poses constantes; no contienen otro reloj ni otro ciclo de golpe. Reposo, caminar y ataque dependen del movimiento nativo del propietario. Cambiar de ítem retira el attachable.

## Hechos comprobados y límites

[Microsoft documenta](https://learn.microsoft.com/en-us/minecraft/creator/documents/attachables?view=minecraft-bedrock-stable) el enlace de huesos a manos y las poses FP/TP. [`query.is_item_equipped`](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/molangreference/examples/molangconcepts/queryfunctions/query_is_item_equipped?view=minecraft-bedrock-stable) admite `'off_hand'` y devuelve si está ocupada. [`query.item_slot_to_bone_name`](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/molangreference/examples/molangconcepts/queryfunctions/query_item_slot_to_bone_name?view=minecraft-bedrock-stable) resuelve el hueso de una ranura. [`part_visibility`](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/visualreference/render_controller.v1.8.0?view=minecraft-bedrock-stable) controla nuestras partes sin modificar el propietario.

Referencias oficiales fijadas: [geometría del arco](https://github.com/Mojang/bedrock-samples/blob/15701fa9c13923f12662984c32c124327e40e3d3/resource_pack/models/entity/bow.geo.json), [controlador del arco](https://github.com/Mojang/bedrock-samples/blob/15701fa9c13923f12662984c32c124327e40e3d3/resource_pack/render_controllers/bow.render_controllers.json), [animaciones FP del jugador](https://github.com/Mojang/bedrock-samples/blob/15701fa9c13923f12662984c32c124327e40e3d3/resource_pack/animations/player_firstperson.animation.json). No se copian ni sobrescriben estos recursos vanilla.

**Por validar:** encuadre y agarre FP/TP, skins clásicos/delgados, mano secundaria vacía, escudo y mapa reales, cambio de arma y movimiento al atacar. La composición calculada no prueba dónde aparece cada malla en el cliente; separación y orientaciones son punto inicial ajustable. No se afirma que la mano izquierda física dé un segundo golpe.

Los tres `binding` son fijos: derecha e izquierda FP usan `main_hand`; izquierda TP usa `off_hand`. Cambiar la cámara alterna visibilidad, no reasigna el hueso enlazado. Así no se depende de que Bedrock reevalúe un `binding` condicional durante el cambio FP/TP. La comprobación JSON no demuestra el encuadre final en cliente.

## Ajustes

En `presentacion.json`, `first_person.dagger_left_fp.position` ajusta la copia visual en ejes locales del anclaje; la separación lateral se calcula con la matriz del apartado anterior. `mesh.left_rotation` ajusta su orientación. El grupo `third_person.dagger_left_tp` solo afecta TP. Tras editar, ejecutar `node exportar.mjs` y recompilar/empaquetar todo con el flujo del proyecto.
