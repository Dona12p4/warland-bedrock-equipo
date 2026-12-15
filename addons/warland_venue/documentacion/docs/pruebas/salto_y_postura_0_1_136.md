# Capa de los Céfiros · despegue y postura

El jugador informó de que el primer salto abría las alas. En la 0.1.135 bastaba recibir una pulsación cuando el servidor ya consideraba al jugador en el aire. La 0.1.136 registra cuándo se suelta el botón y consume la siguiente pulsación una sola vez. Al aterrizar se descarta la entrada anterior. Al salir andando de una cornisa se permite abrir en caída libre cuando el servidor ya ha observado Saltar suelto. [Evento de entrada de Bedrock](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/playerbuttoninputafterevent?view=minecraft-bedrock-stable).

En tercera persona las dos manos apuntan hacia delante. La cabeza compensa la inclinación del torso y permanece orientada en el sentido del cuerpo al mirar alrededor. El giro ocurre alrededor del centro de la cabeza para dejar sitio al broche. [Referencia de Wings 1.12.2](https://github.com/pau101/Wings/blob/v1.1.6-1.12.2/src/main/java/me/paulf/wings/client/ClientEventHandler.java) · [Estudio lateral, 8 s](../../previews/capa_cefiros/postura_0_1_136/vuelo.mp4).

Pasaron 871 pruebas automáticas. El ensayo de entrada cubre el salto mantenido, el primer toque recibido ya en el aire, una pulsación duplicada, el aterrizaje, la salida andando, la ráfaga y la prioridad del vuelo creativo. En el estudio se muestrearon 961 posturas sin encontrar intersecciones de la cabeza con la capa. Falta comprobar en el cliente el momento de las pulsaciones y la combinación con sus demás animaciones.

| Una persona · supervivencia · suelo y cornisa alta · 20 s | Resultado |
|---|---|
| En suelo firme salta una vez y luego mantén Saltar durante otro salto. En ambos casos las alas deben quedar plegadas. | No probado |
| En el borde salta, suelta y pulsa de nuevo antes de aterrizar. La capa debe abrirse en esa segunda pulsación. | No probado |
| En tercera persona, pica, levanta la vista y usa la ráfaga. Las manos deben verse por delante, la cabeza orientada al frente y la cámara libre. | No probado |
| Sal andando de la cornisa y pulsa Saltar durante el descenso. Debe abrirse con ese toque deliberado. | No probado |

Anotar Pasa / Falla / Rechazo conservador / No probado, dispositivo y momento de la pulsación si hay una apertura inesperada. El salto normal no tiene aviso.

El servidor de pruebas cargó la 0.1.136. Sus 537 archivos instalados coinciden por SHA-256 con la entrega.
