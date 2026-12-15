# Agarre, combate y recuperación · 0.1.146

La grabación del 0.1.145 orientó los cambios. Las comprobaciones con jugadores en PC y móvil corresponden al 0.1.146 y quedan por hacer.

## Observaciones de la grabación

| Momento | Observación |
|---|---|
| 0:25–1:19 | El HUD reconoce el tótem en mano secundaria. La talla queda fuera de la vista en primera persona. |
| 1:51–1:57 | Arranca la recarga del rugido en mano secundaria y aparecen los efectos. |
| 2:05–2:18 | Se ve el reverso de la talla en mano principal, abajo a la derecha. |
| 5:25 y 7:05 | El despeje detecta un cambio `minecraft:bamboo → minecraft:bamboo`. Luego la retirada espera a que quede libre una celda. |
| 10:34 | El servidor confirma que terminó la cancelación y recuperó el terreno previo de las celdas propias. |
| 11:56, 13:02 y 13:51 | Los golpes llegan al flanco del ciempiés, el crustáceo pelea a corta distancia y el búho ataca desde arriba. |
| 15:06 y 16:24 | El jugador combate de frente al gorila y pegado a la Geoda. Los combates contra búho y gorila llegan a quitar varios corazones y se ve recuperación entre golpes. |

La vista en primera persona de la [preview aprobada del tótem](../../previews/totem_rugido_primordial/revision_01/totem_en_uso.mp4) muestra entre 0:06 y 0:08 la cara tallada hacia la cámara, sostenida por la izquierda. La revisión da a cada mano su propia pose en primera y tercera persona y liga el gesto a la mano que activa el rugido. El agarre usa el pivote de la talla. [Referencia de anclajes de Bedrock](https://learn.microsoft.com/en-us/minecraft/creator/documents/attachables?view=minecraft-bedrock-stable) · [Poses por mano del escudo vanilla](https://raw.githubusercontent.com/Mojang/bedrock-samples/main/resource_pack/attachables/shield.entity.json).

El diario admite cambios de hojas y avance de edad de un tallo de bambú vanilla certificado durante el despeje agrupado. El grosor debe coincidir y la permutación fresca se guarda antes de tocar el terreno. El registro antiguo solo muestra la especie a ambos lados del conflicto, por lo que no se pudo determinar qué propiedad cambió. Un BDS aislado confirmó los tres estados nativos del tallo. [Permutaciones de Bedrock](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/blockreference/examples/auxvaluetoblockstatemap?view=minecraft-bedrock-stable).

Para evaluar el ritmo de los colosos, comprobar cuánto tiempo hay para reconocer el ataque, esquivarlo y responder. Los combates de referencia ilustran avisos legibles, pausas breves y ventanas de contraataque tras comprometer un movimiento. [Margit](https://www.windowscentral.com/elden-ring-how-beat-margit-fell-omen) · [Flamelurker](https://demonssouls.wikidot.com/walk2-2-boss).

## Una pasada en el servidor de pruebas

| Caso | Acción | Resultado esperado | Resultado |
|---|---|---|---|
| Tótem y cámara | Equipar `/give @s warland_meteor:primordial_totem` en la mano principal y luego en secundaria. Alternar entre primera y tercera persona, caminar y mirar arriba y abajo. Una segunda persona puede observar el agarre. | Se distingue la talla en las cuatro combinaciones. En primera persona se ve la cara tallada y el mango se mantiene junto a la mano. | No probado |
| Tótem y rugido | Pulsar Usar en la principal. Tras recargar, pasar a secundaria y tocar Agacharse. Repetir con la principal ocupada, frente a un aliado y un hostil. | Solo responde la mano que lo sostiene. Se mantienen los 15 ticks hasta la salida y los 18 s de recarga al iniciar. Mantener Agacharse no repite el rugido. | No probado |
| Meteorito y bambú | Ensayar en una parcela autorizada con bambú. Observar el despeje y cancelar en un ensayo separado. Dejar libre cualquier celda marcada para restauración. | El bambú certificado puede conservar un cambio de hojas o edad. Si queda una celda ocupada, espera y confirma la retirada al liberarla. Abrir otro evento después del mensaje de cierre. | No probado |

Invocar un coloso a la vez desde Desarrollo. Probar primero con un jugador y repetir con dos si hay oportunidad. Para provocar una respuesta, acertar tres veces en seis segundos desde el mismo sitio o manteniendo el ataque mientras se sigue al coloso. Al 30 % de salud o menos bastan dos impactos. Durante la preparación de la respuesta, la guardia reduce un 35 % el daño del jugador que la provocó. El daño entrante vuelve a su valor habitual al llegar el impacto. Cambiar de lado durante el aviso y contraatacar en la recuperación. Limpiar el encuentro entre casos.

| Coloso | Acción | Resultado esperado | Resultado |
|---|---|---|---|
| Ciempiés Astral | Atacar repetidamente el flanco o la cola en terreno abierto. Repetir con proyectiles a distancia. | Latigazo de flanco o cola con aviso de 24 ticks. Frente a proyectiles, Emboscada con 30 ticks de preparación. | No probado |
| Crustáceo costero | Insistir detrás a corta distancia. Repetir desde un sitio a distancia de chorro y con línea de visión. | Gira antes del Barrido de 22 ticks. Responde a proyectiles alcanzables con Chorro de 34 ticks. Después se detiene 20 ticks en ataques normales y 32 en respuestas. | No probado |
| Búho Áureo | Insistir cerca desde la zona baja. Salir esprintando al primer anillo del Vórtice. Repetir con proyectiles desde más lejos. | Vórtice fija su posición, avisa durante 18 ticks y ejecuta su preparación de 26 ticks. Son 44 ticks del primer aviso al contacto. Si es una respuesta, la guardia cubre los últimos 26 ticks. Andanada reactiva con aviso de 20 ticks. | No probado |
| Gorila de la selva | Insistir pegado en suelo firme. Repetir a distancia dentro de la trayectoria de la carga. | Salto en corto con 34 ticks antes del contacto. Carga a distancia alcanzable con 19 ticks antes de empezar el recorrido. | No probado |
| Coloso de Geoda | Insistir bajo sus pies, luego desde el flanco con desnivel y por último con proyectiles a distancia. | Pisada bajo la Geoda a los 26 ticks, Desplome en el flanco a los 34 y Mortero con primer impacto a los 58. | No probado |
