# Herrero R2 · integración visual de la maqueta aprobada R1

El usuario aprobó R1 y pidió verla en Minecraft. Esta revisión adapta las exportaciones a **Venue 0.1.66**, sin modificar la autoría, el PNG, las curvas ni los paquetes anteriores.

`integracion.mjs` es la fuente de los recursos y constantes de preview. `addon/tools/herrero_assets.mjs` la integra en el build habitual y `tools/verify.mjs` comprueba los enlaces. R1 se conserva como respaldo.

Dos entidades exclusivas de laboratorio: `warland_venue:smith_preview_camp` y `warland_venue:smith_preview_npc`. Ambas comparten el origen de escena para conservar la colocación aprobada sin inferir la transformación de ejes/yaw del cliente. La geometría del NPC se deriva del mismo campamento; no hay un segundo herrero dentro del modelo del campamento. El identificador público `warland_meteor:nomad_blacksmith` sigue reservado para el evento posterior.

Se excluyen los 49 cubos del suelo de estudio. Los 119 elementos restantes se distribuyen entre el campamento y el NPC. Las chispas se mueven al árbol del NPC, preservando coordenadas, para compartir su reloj de martillado. La interpolación es nativa por fotograma; no depende de una propiedad enviada cada tick. Formatos: BP 1.21.0, cliente 1.10.0, geometría 1.12.0, animación/controlador 1.8.0, como las familias de recursos existentes.

La maqueta es atravesable. No coloca bloques, no da recursos, no tiene interfaz de forja ni santuario. La retirada sólo elimina estas entidades de laboratorio; el resto del mundo no se restaura ni se escribe porque no se modifica. Se admite una escena activa y se retira tras recarga, también cuando vuelvan a cargar piezas lejanas.

Registro propio `warland_venue:smith_preview_session`, separado del diario del meteorito y del laboratorio de inventario. Intención antes de spawn, retirada de creación parcial, comprobación de las dos piezas una vez por segundo y barrido al cargar; no reaparición automática.

Fuentes oficiales consultadas: [animaciones y scripts/animate](https://learn.microsoft.com/en-us/minecraft/creator/documents/animations/animationsoverview?view=minecraft-bedrock-stable), [avance nativo del tiempo de animación](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/visualreference/actor_animation.v1.8.0?view=minecraft-bedrock-stable) y [componentes de entidad](https://learn.microsoft.com/en-us/minecraft/creator/documents/entitycomponentsguide?view=minecraft-bedrock-stable). El ensayo BDS comprueba ciclo de vida, no el render del cliente.

[Guion de prueba](../../../docs/feedback/herrero_visual_0_1_66.md). Arte de estudio aprobado; presentación en Bedrock **Por validar**. Armaduras y evento público fuera de esta entrega.
