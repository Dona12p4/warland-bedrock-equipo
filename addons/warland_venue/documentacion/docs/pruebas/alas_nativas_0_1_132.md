# Alas del búho · 0.1.132

En `evidencias/buho.mp4` se ven las élitras grises a 0:22, la capa turquesa a 0:58 y los libros a 2:10 y 4:34. El jugador confirma los dos encantamientos. La versión anterior dirigía la capa hacia una velocidad fija. En esta entrega el motor controla el planeo, la inclinación del cuerpo, el uso de cohetes y la colisión. La ráfaga, la estela y las cinco animaciones de la capa siguen siendo propias del búho.

La receta conserva su coste. Al equipar la capa se prepara la pieza nativa en memoria y se escribe en una sola ranura. Las élitras del End y las renombradas en un yunque carecen de la marca de Warland. El icono de la capa equipada y su reparación con membranas pasan a ser los de unas élitras. La defensa adicional en golpes se aplica por script. El visor de armadura muestra la protección de las otras piezas.

**Un recorrido, un jugador, una cornisa con espacio.** Usa supervivencia o aventura y una capa con los dos libros. Para obtener la pieza de ensayo usa `/give @s warland_meteor:zephyr_cloak`.

| Acción | Qué observar | Resultado |
|---|---|---|
| Equipa la capa. Salta desde la cornisa y toca brevemente Saltar al caer. Pica hacia el valle, luego levanta la mirada. | Alas turquesas abiertas, postura de élitras, aumento de velocidad al bajar y remontada al levantar la vista. | No probado |
| Toca Agacharse en vuelo. | Ráfaga con partículas. El rumbo sigue respondiendo al movimiento de la cámara. Con Segunda ráfaga se puede repetir una vez. | No probado |
| Aterriza, espera la recarga y vuelve a salir. En móvil **mantén el mismo botón Saltar con el que abres las alas** medio segundo y suéltalo. | Una ráfaga durante el planeo. Mantener el dedo pulsado no gasta la segunda carga. Otro toque corto de Saltar conserva el plegado nativo. | No probado |
| Equipa unas élitras corrientes, planea y prueba el cohete. En creativo prueba también el ascenso normal. | Modelo y controles vanilla. Agacharse con las élitras corrientes no dispara la ráfaga. | No probado |

En el HUD, «Segunda ráfaga disponible», «Ráfaga ascendente · 8 s» (el número depende de la recarga) o «Ráfaga · aterriza para recargar». Anotar Pasa / Falla / Rechazo conservador / No probado, dispositivo, esquema táctil y el aviso exacto.

En BDS 1.26.70.3 aislado, la conversión de una pieza con nombre, desgaste 73/432, descripción traducida, Reparación I, Irrompibilidad III y ambos libros de rango II conservó esos datos. El mismo ensayo aplicó Corriente sostenida I y II después de la conversión y comprobó el rechazo de unas élitras ordinarias. La posición de los controles y la animación en cliente requieren la pasada anterior. [API estable de Player](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/player?view=minecraft-bedrock-stable#isgliding) · [Controles en móvil](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/inputbutton?view=minecraft-bedrock-stable).

Pasaron 869 pruebas automáticas. El servidor de pruebas aceptó conexiones y cargó Venue 0.1.132. Los 538 archivos instalados coincidieron por SHA-256 con el compilado.
