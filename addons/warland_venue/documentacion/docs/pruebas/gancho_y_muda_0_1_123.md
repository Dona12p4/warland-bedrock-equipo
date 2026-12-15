# 0.1.123 · Gancho de muda y recompensa del crustáceo

El jugador comunica que el movimiento ha mejorado y que el daño le parece adecuado. De la 0.1.122 queda pendiente su prueba del chorro. En el nuevo vídeo se ve el intento con el gancho bajo el bloque flotante de lana al final de la grabación. [crustaceo.mp4](../../evidencias/crustaceo.mp4).

## Corrección y evidencia

La comprobación anterior repetía el rayo hacia la cara del bloque con una distancia fraccionaria más un margen de 0,04. En el servidor Bedrock dedicado 1.26.70.3, al apuntar verticalmente a lana a 7,2, 7,5 y 7,8 bloques, la adquisición inicial alcanzó la lana y el rayo de comprobación quedó corto en los tres casos. La corrección guarda el bloque y sus estados al disparar, y comprueba los obstáculos con un alcance redondeado hacia arriba. Un bloque situado detrás del punto guardado queda fuera de la comprobación de obstáculos. El ensayo distinguió una pared interpuesta de la lana eliminada. Se utiliza la API estable. [Registro del servidor](../../evidencias/0.1.123/costa_bds.log) · [BlockRaycastOptions de Microsoft](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/blockraycastoptions?view=minecraft-bedrock-stable).

La primera muda se gana cuando queda el 50 % de la salud máxima efectiva o menos. En una prueba de un minuto el umbral es 250 de 500 puntos. En la visita completa son 1500 de 3000. La pinza sale durante la animación, una vez por encuentro. Un encuentro anterior conserva las recompensas ya ganadas.

## Una pasada en el cliente

| Orden | Quién | Caso y resultado esperado | Resultado |
|---|---|---|---|
| 1 | Un jugador | Repetir el disparo bajo la lana a unos 7–8 bloques y probar otra cara en una cornisa. La cuerda se sujeta y comienza la tracción. | No probado |
| 2 | Operador en la visita de 1 min | Desarrollo → Colosos errantes → Ensayar ataque → Chorro de salmuera. Situarse delante en supervivencia y probar a esquivarlo de lado en el segundo ensayo. | No probado |
| 3 | El mismo jugador | Dejar al crustáceo por encima de media vida, comprobar que conserva la pinza y cruzar la mitad. Tras la muda debe haber una sola pinza. | No probado |

Si se rompe el soporte, el aviso es «Gancho de muda · anclaje perdido.». Si se interpone una pared, es «Gancho de muda · camino bloqueado.». Anota dispositivo, distancia y aviso exacto si no coincide.
