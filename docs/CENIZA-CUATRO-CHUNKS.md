# Ceniza en cuatro chunks

Ampliación solicitada el 08/12/2026 para El Pasado destruido. Conserva la ceniza cercana y media (8/24 bloques), añadiendo una distribución circular de 24 a 64 bloques alrededor de cada jugador o de su cámara cinematográfica. No cambia la niebla. La versión intacta conserva su exclusión, también durante la introducción.

La capa lejana emite 192 partículas por ráfaga, cuatro veces por segundo, con vida máxima de 1,8 s. Las tres capas suman un máximo teórico de 3.264 partículas de ceniza vivas por cliente; colisionar contra bloques las retira antes. Se conservan caída, viento, trazos inclinados, color gris y textura existente. El viento puede desplazar partículas más allá del borde de emisión: no hay un corte rígido a 64 bloques.

Cada jugador recibe sus propios efectos en coordenadas del mundo. Ve su campo completo, sin sumar el de otros espectadores ni quedar excluido después de los primeros cuatro visitantes. No hay generación de chunks, barridos del terreno ni escrituras persistentes. Las ráfagas se centran en la posición actual y no arrastran las partículas ya emitidas.

Implementación basada en [Player.spawnParticle](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/player?view=minecraft-bedrock-stable#spawnparticle), visible solo al destinatario, y [emitter_shape_custom](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/particlesreference/particlecomponents/minecraftemitter_shape_custom?view=minecraft-bedrock-stable), evaluado por partícula. Ambas capacidades conservan la API y formato de los paquetes existentes.

Pruebas: `tests/past_ash_radius.mjs` evalúa los offsets reales en todo el círculo y el presupuesto; `tests/past_runtime.mjs` ejecuta el intervalo real con veinte visitantes, movimiento y exclusiones de muerte, película intacta y otra dimensión. No equivalen a revisión visual ni medición de FPS Android. Esta delta debe incorporarse al único candidato combinado antes de instalar; no sustituye por sí sola la actualización pendiente del encuentro, HUD, cristal y menú.

La delta pasó 92 pruebas completas sin omisiones y `team.py check` (31 módulos, 1.453 archivos). El registro local está en `.local/ash-tests.log`. La instalación y las sondas nativas deben comprobar el candidato combinado, conservando el respaldo y progreso del mundo normal.
