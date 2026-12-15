# Colosos errantes · contacto con el suelo · 0.1.80

En «Colosos.mp4» (3 min 30 s), hacia 0:40 y 1:04 se ve aire entre varias patas del ciempiés y la arena. Hacia 3:20 también se ve el hueco bajo la geoda junto al desnivel. En 0.1.79 el punto más alto de la huella intervenía tanto en la búsqueda de paso como en la altura del animal entero. [Grabación del jugador](../../evidencias/Colosos.mp4).

## Qué cambia

- **Ciempiés Astral.** La cabeza y los trece segmentos consultan el suelo a ambos lados. La altura del lomo mezcla apoyos vecinos, y cada pareja de patas recibe su propia corrección. Al superar un escalón el cambio recorre el cuerpo desde la cabeza hacia la cola. La parte central mantiene el anclaje de la entidad.
- **Coloso de Geoda.** Los cuatro cascos toman sus alturas del terreno bajo cada pata. El torso se inclina entre el apoyo delantero y el trasero. La pose suma la corrección que le falta a cada pata después de esa inclinación.
- Ambas criaturas levantan el apoyo al aproximarse al borde superior y lo bajan al salir de él. El alcance de cada pata tiene un límite en un barranco. La comprobación de espacio para pasar se conserva por separado y reutiliza las consultas de terreno del mismo paso.

El referente fue el Cave Centipede de Alex’s Mobs. En los fotogramas del capítulo se aprecia el cuerpo articulado entre los bloques de la cueva. El código de esa criatura comprueba el relieve por tramo y limita el cambio de inclinación respecto al tramo contiguo. En Venue se conserva una entidad por criatura y se aplica el ajuste a su esqueleto. [Capítulo del mod desde 40:06](https://www.youtube.com/watch?v=l8_R0aK-wbs&t=2406s) · [Implementación de Alex’s Mobs](https://github.com/AlexModGuy/AlexsMobs/blob/1.20/src/main/java/com/github/alexthe666/alexsmobs/entity/EntityCentipedeBody.java#L199-L224) · [Capas de animación en Bedrock](https://learn.microsoft.com/en-us/minecraft/creator/documents/animations/animationsoverview?view=minecraft-bedrock-stable).

[Esquema animado del Ciempiés Astral sobre dos escalones](../../evidencias/0.1.80/perfil_ciempies.mp4). Usa las alturas del addon y las expresiones de la animación. Es una vista lateral de estudio.

[Vídeo de estudio del Coloso de Geoda](../../evidencias/0.1.80/perfil_geoda.mp4). El modelo de Blockbench sube y baja dos escalones de costado. Desde el segundo 9 se ve de frente cómo apoya los cascos a dos alturas.

## Pruebas en Bedrock dedicado 1.26.70.3

En una rampa de ocho bloques, ambos animales recorrieron más de 54 bloques, subieron y bajaron. La sonda comparó la altura comunicada para cada apoyo con la superficie del bloque, tomando la muestra cerca del centro de la columna. El margen incluye la llegada de las propiedades al tick siguiente.

| Criatura | Muestras | Diferencia máxima en bloques |
|---|---:|---:|
| Ciempiés | 3128 | 0,44 |
| Geoda | 542 | 0,25 |

En una copia del mundo se repitieron las invocaciones en X −1437, Z −1705 y X −1539, Z −1760, usando los rumbos cardinales anunciados. Se midieron diferencias de altura entre los apoyos en ambas zonas. También se comprobó la reanudación tras la pisada y la retirada con formación. [Rampa y apoyos](../../evidencias/0.1.80/pendientes.log) · [Zonas del vídeo](../../evidencias/0.1.80/invocacion_video.log) · [Obstáculos](../../evidencias/0.1.80/guardias.log).

Pasaron 707 pruebas automáticas del addon y 14 del instalador. Durante el desarrollo el watchdog interrumpió dos servidores de ensayo ejecutados simultáneamente bajo carga. Se compartió la lectura del terreno entre la ruta y las patas, y las sondas finales se ejecutaron con un máximo de dos servidores aislados a la vez. No se midió el rendimiento con varios clientes conectados. [Reinicio y lotes](../../evidencias/0.1.80/bds_colosos.log).

## Pasada breve en cliente

En **Desarrollo → Colosos errantes**, un operador puede usar las dos invocaciones de un minuto. Conviene mirar de costado y a ras del suelo.

| Caso | Qué observar | Resultado en cliente |
|---|---|---|
| Ciempiés en una duna con cresta | La cabeza sube, el centro la sigue y la cola termina de subir. Al bajar, los segmentos delanteros ya descienden mientras los traseros siguen arriba. | No probado |
| Geoda en una pendiente transversal | Observar el casco del lado bajo y el del lado alto durante la marcha. Al llegar a terreno llano el cuerpo vuelve al nivel del suelo. | No probado |

En un escalón, una pata en la fase elevada de su pisada puede quedar en el aire. El punto a revisar es que el animal entero no permanezca suspendido mientras avanza.
