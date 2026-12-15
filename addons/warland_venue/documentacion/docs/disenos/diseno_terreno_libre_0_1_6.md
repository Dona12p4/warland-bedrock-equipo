# Venue 0.1.6 · terreno libre y lanzamiento aleatorio de prueba

Estado: Por validar; 0.1.6 instalada en el servidor de pruebas. Autorización expresa del usuario: admitir hojas y cualquier otro material; único bloqueo material, los contenedores. Ante la aclaración, eligió proteger todos los contenedores, incluidos barriles y shulkers. Después pidió un botón en Desarrollo para lanzar un meteorito aleatorio en chunks ya cargados alrededor de los jugadores. No activa calendario ni cambia Sports.

## Decisiones aplicadas

- En Terreno libre ON, la lista de materiales naturales deja de prohibir ubicaciones. Árboles, construcciones y bloques no conocidos se admiten en el sondeo. El anclaje atraviesa copa/tronco para buscar suelo; no afirma distinguir un árbol natural de uno construido.
- Se protege inventario mediante el componente nativo `minecraft:inventory` y familias de almacenamiento conocidas. Solo se rechaza si las celdas que cambiarían el impacto o sus vecinos inmediatos afectarían un contenedor. Un cofre alejado dentro de la reserva no aborta la caída.
- Bloques con texto/datos o dependencias no recuperables mediante una permutación (carteles, unidades dobles, mecanismos, anegados y bloques custom) se conservan en su sitio, con vecinos de soporte. Esto recorta escrituras; no convierte toda la parcela en un lugar prohibido. Si un recorte compromete el cráter, se coloca el cuerpo sin excavar un foso. Los 24 núcleos se distribuyen dentro de los voxels disponibles del mismo cuerpo, sin aumentar la recompensa.
- Las exclusiones geográficas anteriores se conservan como datos del respaldo plano; la política libre aplica la nueva regla del usuario. OFF conserva la comprobación plana y sus exclusiones. Eventos anteriores mantienen su política persistida. No se borra ninguna exclusión ni se modifica otro addon.
- Cancelación/limpieza sigue conciliando cada celda propia. Antes de cualquier escritura se comprueban destino y seis vecinos: nunca se adopta un contenedor como respaldo de permutación. Un cambio protegido posterior al sondeo detiene la escritura, sin copiar ni restaurar pilas de objetos.

## Botón aleatorio

`Desarrollo → Lanzar meteorito aleatorio (chunks cargados)`; también `/warland_venue:aleatorio`, con permiso de operador. Usa Evento, Excavación, Cámara, Empuje y duración actuales. No necesita ni reemplaza la parcela fija autorizada. Solo un meteorito; una búsqueda en curso impide otro inicio y puede cancelarse.

Toma las posiciones de los jugadores del Overworld al pulsar. Baraja hasta16 jugadores, examina candidatos únicos dentro de cuatro chunks alrededor de cada posición y limita128 candidatos. Explora como máximo ocho comprobaciones de carga por tick. Requiere cargada toda la escena de ±32 bloques, incluidos trayectoria/cámara: normalmente25 chunks. Justo antes de reservar esa escena vuelve a comprobar los25 dentro del presupuesto de32. La selección no carga regiones nuevas; el evento mantiene activa la escena ya elegida durante su ejecución.

Hasta cuatro ubicaciones pasan al sondeo; un contenedor u otro impedimento técnico previo a cualquier escritura permite intentar la siguiente. Búsqueda limitada a120s, sin bucles ilimitados. Si no encuentra sitio, avisa y termina. Cancelar o recargar no programa otro impacto escondido: la búsqueda no se reconstruye y una preparación persistida vuelve a rollback. Formularios antiguos no pueden cancelar búsquedas o eventos posteriores.

## Límites técnicos y esfuerzo

Se mantienen límites del motor, altura, cuota de chunks, comprobación de soporte, espacio para24 núcleos y2.500 celdas. «Cualquier material» no promete escribir fuera del mundo ni sobrescribir datos no representados. La reserva con halo comprende10.800 bloques (18s aproximados a20TPS con32lecturas/tick, más carga). Comprobación, escritura y confirmación con seis vecinos: como máximo tres celdas por tick dentro de32operaciones. Cámara nueva hasta24s para cubrir esa formación; eventos anteriores conservan su límite. Esfuerzo medio/alto por protección y recuperación, sin nuevos modelos, partículas o premios.

La física nativa puede actualizar hojas, fluidos y otros bloques fuera de las celdas del diario. No se promete reconstruir una copa exterior entera al cancelar. Mantener el inventario de contenedores tiene prioridad; no se usa `/structure` como sustituto del diario porque restaurar cajas completas podría duplicar objetos o borrar cambios ajenos.

## Evidencia y pruebas

[Auditoría de seguridad](../../evidencias/revision_0_1_6/auditoria_seguridad.md), [auditoría y harness auxiliar](../../evidencias/revision_0_1_6/auditoria_ayudante.md). Pruebas de lógica cubren materiales, huella real, selección cargada, límites, permisos y formularios antiguos. BDS aislado comprobó árboles, ladrillos/planta doble, contenedores llenos y cofre exterior; selección real junto a jugadores y aspecto visual siguen Por validar. Cancelar una preparación sin escrituras termina sin exigir despejar ni cargar el terreno; si hubo escrituras, conserva la espera y conciliación.

Fuentes oficiales: [Block](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/block?view=minecraft-bedrock-stable) y [BlockInventoryComponent](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/blockinventorycomponent?view=minecraft-bedrock-stable). `Block.isSolid` y `getParts` aparecen en documentación actual, pero no están en los tipos estables2.6 fijados: no se emplean. `isWaterlogged` es independiente de BlockPermutation, por eso esos datos se conservan sin reemplazo.
