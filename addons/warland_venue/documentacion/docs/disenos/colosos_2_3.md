# Colosos 2.3 · Lectura del jugador y combinaciones

**0.1.160 · Por validar.** [Prueba única](../pruebas/colosos_0_1_160.md) · [Estudio de presentación](../../previews/colosos_errantes/combate_05/README.md) · [Registro técnico](../../evidencias/0.1.160/README.md)

La actualización se concentra en «Prueba de 1 minuto · 2.0». La prueba clásica y el recorrido programado conservan el combate anterior. Los resultados de [Test colosos](../feedback/colosos_0_1_159.md) sirven de referencia. El Gorila y el Crustáceo llegaron al umbral de retirada en 38,4 y 46,9 segundos. El Búho ejecutó nueve vórtices y ninguna andanada.

## Decisiones de combate

La transición al 50 % espera que termine la acción en curso. La segunda fase combina acciones de cada especie con pausas en las que se puede romper la secuencia. Los avisos visuales carecen de daño autónomo. El ataque físico o su proyectil deben conectar.

| Especie | Secuencia posible | Cómo romperla |
|---|---|---|
| Geoda | Embestida con rumbo fijado, giro y desplome | Salir de la línea y alejarse del costado durante el giro |
| Ciempiés | Enterramiento, emboscada y latigazo | Abandonar el alcance de la cola tras la salida |
| Crustáceo | Chorro, avance y pinza | Ganar distancia, cruzar por detrás o buscar cobertura |
| Búho | Andanada, picado y posible presa | Romper la línea de visión antes del picado o apartarse de la sombra. La elevación exige contacto, espacio y protección de caída |
| Gorila | Roca, salto y hasta dos manotazos | Salir del eje de avance. Esquivar el primer manotazo impide el segundo sobre el objetivo original |

El rival puede responder a presión cercana, inmovilidad, órbita, retirada, disparos o una posición elevada. La memoria dura un encuentro y tiene un límite de ocho agresores recientes. Se observa el movimiento del jugador para distinguir una retirada de un avance del propio coloso. Una retirada para curarse se reconoce por el desplazamiento. No se inspecciona el inventario para adivinar intenciones.

La persecución conserva brevemente la última posición conocida al perder visibilidad. Antes de armar el siguiente ataque se comprueban las condiciones de la especie. Un remate puede cancelarse por falta de suelo, alcance, objetivo o espacio. La predicción se limita a la preparación. Una vez anunciado el punto de caída, el jugador puede apartarse.

## Balance y recuperación

En el ensayo se conserva el escalado del daño recibido por el coloso según los agresores activos, con un máximo de cuatro para el cálculo. El bono de contraataque se evalúa por persona. Recibir el ataque en fase II quita el bono de esa apertura. El grupo conserva las oportunidades individuales de quienes lo evitaron.

El ajuste de presión se aplica sobre el daño restante, con límite por movimiento. Se mantienen las inmunidades y los límites sin equipo. Las cifras de las sondas son de entidades equipadas en el servidor aislado. No miden la regeneración, el control táctil o la percepción de la dificultad de una partida completa.

Las secuencias transitorias se descartan al recargar. La deuda de minerales sigue en el registro persistente del recorrido. El cierre del ensayo bloquea los ataques pendientes y deja terminar los pagos ganados y la retirada.

## Lectura visual

Las cinco especies reutilizan las duraciones de los gestos aprobados. Los efectos salen de puntos del cuerpo que siguen los huesos. La lámina y el vídeo permiten revisar el ritmo local. Quedan fuera del estudio el terreno de una partida, la mezcla final del cliente, el movimiento dirigido por el servidor y la visibilidad en una pantalla de móvil.

Durante el combate se mantiene el control del jugador. La toma de retirada busca espacio para la cámara y puede cancelarse si una pared interrumpe la vista. Esta protección de la cámara dirigida no garantiza que un jugador en primera persona nunca atraviese una parte del modelo al pegarse a él.
