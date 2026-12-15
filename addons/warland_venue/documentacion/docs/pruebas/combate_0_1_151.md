# Venue 0.1.151 · Combate en la orilla

**Por validar en cliente** · 13 de diciembre de 2026 · [Paquete](../../paquetes/warland_venue_0.1.151.mcaddon) · [Evidencias](../../evidencias/0.1.151/README.md)

## Qué se ve en Test colosos

La grabación revisada dura 3 min 50 s. En 00:29 y 00:50 el Gorila quita unos cinco corazones. Cerca de 01:00 el jugador se aparta lateralmente y conserva la vida. Esa esquiva sigue siendo posible. En 01:59, 02:11, 03:28 y 03:34 la barra baja bastante menos frente al Crustáceo. El [montaje de la barra](../../evidencias/0.1.151/vida_0_1_150.png) permite comparar los seis momentos. La barra por sí sola no identifica los encantamientos ni permite medir el daño exacto.

## Cambios y límites

- La roca comprueba el volumen del arquero marcado en cada tramo del vuelo y termina al primer contacto o sólido. Un impacto directo consume la roca. Conserva el área de aterrizaje si sigue en vuelo. Se mantiene la potencia, el escudo y la cadencia. Un salto breve del reloj hasta el tick 44 recupera el aterrizaje previsto en 42 si ya se procesó al menos el 38. Un salto mayor descarta ese golpe.
- Bedrock 1.26.70.3 omitió una pared a 0,2 bloques en una consulta de 0,6. Las trayectorias de colosos consultan hasta el siguiente entero y descartan choques más allá del extremo real. Para la roca se mide directamente la caja del jugador ya seleccionado, sin búsquedas de entidades en cada tramo.
- Si la predicción de Salmuera sale del alcance o queda bloqueada, se comprueba la posición actual del agresor reciente. Solo se fija una trayectoria viable, con el alcance y desnivel anteriores. Alejarse o cubrirse sigue funcionando.
- El Crustáceo aplica un único impacto por ataque y jugador. Sobre el daño que deja pasar Bedrock suma como máximo 3,3 puntos de vida, reduciendo el ajuste cerca de cero y del tope. Respeta la inmunidad y mantiene los topes sin armadura. No se alteran otros perfiles de daño.

## Medición en el servidor aislado

Corazones perdidos por entidades de prueba con las cuatro piezas y Protección IV en cada una, sin otros efectos. Se compararon dos entidades distintas por caso, una con contacto nativo y otra con ajuste. Esta medición no reproduce los bonos condicionados a un jugador, su escudo o su estado de vida.

| Equipo | Salmuera | Barrido | Carga |
|---|---:|---:|---:|
| Netherita | 2,29 | 2,59 | 2,95 |
| Geoda, Quitina, Luz u Oscuridad | 2,08 | 2,23 | 2,66 |
| Sin equipo | 6 | 8 | 10 |

## Una pasada de prueba

Un jugador en Supervivencia, con vida llena y cuatro piezas de Protección IV. Usar dos ensayos cortos desde `/warland_venue:menu`. Recuperar la vida entre golpes. Evitar Absorción y Resistencia al medir. No se añaden avisos.

| Caso | Acción y resultado esperado | Resultado |
|---|---|---|
| Crustáceo | Provocarlo con el arco desde la playa. Retroceder unos pasos y detenerse dentro del chorro. Esperar un único golpe de 2–3 corazones. | No probado |
| Crustáceo | En el aviso siguiente, salir de la trayectoria o cubrirse. El chorro no atraviesa la pared. A corta distancia comprobar Barrido y Carga si aparecen. | No probado |
| Gorila | Desde la otra orilla, provocar una roca. Cruzar su trayectoria en un desnivel. Debe golpear una sola vez. En otro lanzamiento, abandonar la trayectoria y la marca. | No probado |

Registrar [ind], [PC] o [móvil], equipo, efectos, obstáculos, hora del vídeo y texto literal de cualquier aviso. Usar Pasa / Falla / Rechazo conservador / No probado.

**Pendiente de decisión.** El registro de agresores recientes alcanza 32 bloques. Por lectura del código, desde más lejos una flecha puede causar daño sin registrar al arquero para una respuesta. Conviene medir ese caso antes de elegir una protección contra el farmeo a larga distancia. No se restringieron los disparos.
