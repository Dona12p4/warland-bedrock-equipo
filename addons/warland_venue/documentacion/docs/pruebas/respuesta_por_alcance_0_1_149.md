# Respuesta a distancia y en desnivel · 0.1.149

Hydrogen identificó las posiciones de alcance ciego en una auditoría estática. Las coordenadas de esta tabla son relativas al centro del coloso. El contorno por el que Bedrock recibe una flecha puede quedar más cerca del jugador que ese centro.

| Caso en 0.1.148 | Comprobación |
|---|---|
| Gorila, arco a 13 bloques | El golpe con proyectil se registra, pero la selección del gorila solo consulta a 12 bloques. En la simulación, conserva su rumbo y no se acerca al arquero. |
| Crustáceo, arco a 14 bloques | La consulta del agresor llega a 13 bloques. El chorro conserva su propio alcance, separado de la distancia para reconocer al atacante. |
| Geoda, arco a 17 bloques | La búsqueda reactiva llega a 18 bloques, pero el Mortero reactivo llega a 16. La Geoda puede continuar su recorrido sin elegir al arquero. |
| Gorila en terraza, `x=2,2`, `dy=+2,6` | La prueba sintética queda por encima del límite del ataque normal. Tampoco entra en la respuesta vertical corta anterior. |
| Crustáceo en terraza, `dy=+2,4` a 2,5 bloques, y Geoda frontal, `x=0`, `z=2,2`, `dy=+2,8` al mirar hacia +Z | El caso rebasa los límites verticales de los ataques ordinarios. El alcance de espada desde cada escalón queda por comprobar en cliente. |

Las cajas nativas del paquete son 3,2 × 3,5 bloques para Gorila y Geoda y 2,5 × 1,52 para Crustáceo. El código también usa medidas separadas para ajustar sus apoyos al terreno.

En la simulación, el gorila de 0.1.148 conservó su recorrido ante un arquero a 13 bloques. En 0.1.149 se acercó y lanzó la Carga. La terraza visible a 2,6 bloques de altura recibió una respuesta con aviso. La pared y el control sin impactos conservaron cero contactos. [Comparación reproducible](../../evidencias/0.1.149/README.md).

Para responder fuera de la consulta ordinaria, el coloso puede revisar hasta ocho atacantes registrados en los últimos 120 ticks y a un máximo de 32 bloques, con terreno ya cargado. Cada ataque conserva su alcance y daño. El Búho conserva sus ataques de la versión anterior.

## Prueba en cliente

Usar «Prueba de 1 minuto» o el encuentro natural. Medir desde el centro del coloso, disparar hasta que al menos tres flechas hagan daño y dejar espacio para observar cómo gira, avanza o marca su ataque. Probar la pared antes y después de la marca.

| Caso | Acción | Resultado esperado | Resultado |
|---|---|---|---|
| Gorila, arco a 13 bloques | Disparar en terreno llano. Repetir desde la misma posición sin acertarle primero. | Tras registrar los impactos, el gorila puede buscar una ruta hacia el arquero y entrar en alcance. El jugador sin impactos conserva el comportamiento ordinario. | No probado |
| Gorila, terraza con +2,6 bloques | Disparar desde `x=2,2` y `dy=+2,6` con visión directa y sin un paso seguro hacia arriba. Repetir alejándose de la marca y detrás de una pared. | El Salto marca una zona de 1,5 bloques de radio y avisa 34 ticks antes del impacto. Salir de la zona o poner una pared entre ambos evita el contacto. | No probado |
| Crustáceo, arco a 13–14 bloques | Disparar en llano con un corredor libre. | Tras registrar los impactos, el Crustáceo busca una ruta segura hasta una posición desde la que pueda atacar. | No probado |
| Crustáceo, terraza con +2,4 bloques | Disparar desde `x=0`, `z=2,5` con el Crustáceo mirando a +Z. Repetir detrás de una pared. | Puede usar la Salmuera corta e inclinada, con contacto a los 34–38 ticks. La pared bloquea el chorro. | No probado |
| Geoda, arco a 17 bloques y terraza frontal | Probar primero a distancia y después desde `x=0`, `z=2,2`, `dy=+2,8` con la Geoda mirando a +Z. | Puede anunciar el Mortero. El terreno puede interceptar el proyectil. | No probado |
| Ciempiés, arco a 19 bloques | Disparar desde un punto con ruta libre y repetir con una salida bloqueada. | Puede anunciar la Emboscada si la salida y su recorrido son aptos. | No probado |

Para comprobar la visibilidad y el gesto del tótem en las dos manos, repetir las pruebas de PC y móvil de la versión anterior. [Guion del tótem](totem_y_terreno_0_1_148.md).
