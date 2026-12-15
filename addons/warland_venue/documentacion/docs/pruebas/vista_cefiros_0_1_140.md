# Vista de la Capa de los Céfiros · 0.1.140

En «buho.mp4» el jugador cruza el lago hacia la cascada. La mira y la barra de objetos dan una referencia fija mientras se desplazan los bordes de la ladera. La grabación disponible dura 8,63 s y es anterior a la 0.1.139. La persistencia del temblor después del ajuste de aceleración la reportó el jugador.

El recurso vanilla de las élitras tiene su propio controlador de animación. El clip de ejemplo `animation.player.glide` solo contiene pistas de extremidades y Mojang anota que aparentemente el contenido vanilla no lo usa. Sirve para estudiar los huesos, no para deducir cómo mueve la cámara el ejecutable. [Élitras de Mojang](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/attachables/elytra.json) · [Animaciones del jugador](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/animations/player.animation.json).

Venue aplicaba una rotación y traslación del hueso raíz al jugador local. Ahora la señal de abrir, impulsar o plegar las alas se comunica sin mover huesos. La inclinación sale de la cintura únicamente en tercera persona, con brazos adelantados y compensación en las piernas. El recurso de la capa también omite sus animaciones de modelo en primera persona. El control visual usa la variable de perspectiva que recomienda la documentación estable. [Referencia Molang](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/molangreference/examples/molangconcepts/queryfunctions/query_is_first_person?view=minecraft-bedrock-stable).

La física de esta entrega coincide con la 0.1.139. Bedrock predice el movimiento en el cliente y puede corregirlo desde el servidor. Los fotogramas por sí solos no identifican esas correcciones ni prueban que la animación fuese la causa del temblor. [Modelo de movimiento de Bedrock](https://mojang.github.io/bedrock-protocol-docs/guides/player-movement-overview/).

Pasaron 875 pruebas automáticas. Se comprobaron las tres transiciones visuales, la exclusión de la postura en primera persona y la ausencia de transformaciones del hueso raíz. El jugador comunica que el temblor persiste en primera persona. Resultado global: **Falla**. Seguimiento aplazado a petición suya. No especificó dispositivo, fase del vuelo ni resultado del cambio de perspectiva en este reporte.

| Un jugador, un cruce del lago | Resultado |
|---|---|
| Mantén la mira en el borde de la cascada durante tres segundos y activa la ráfaga. Comprueba si el borde avanza de forma continua en ambas fases. | No probado |
| Durante el mismo planeo cambia a tercera persona para ver las alas y vuelve a primera. Comprueba si al volver reaparece la vibración. | No probado |

Registrar Pasa / Falla / Rechazo conservador / No probado, dispositivo y fase donde aparezca el tirón.

El servidor de pruebas cargó Venue 0.1.140. Se cotejaron por SHA-256 los 538 archivos instalados con el compilado.
