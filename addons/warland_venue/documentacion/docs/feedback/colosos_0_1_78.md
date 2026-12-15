# Colosos errantes · pausas y terreno · 0.1.78

En «Colosos.mp4» (2 min 48 s) se ve al ciempiés entre las dunas. Hacia 0:30 la arena oculta casi todo el cuerpo mientras los cristales siguen a la vista. Hacia 2:42 el chat muestra «[Venue] La petrificación termina sin colocar piedra: el terreno o los ocupantes requieren espacio.» La versión 0.1.77 usaba ese mismo aviso para varios rechazos. La toma muestra una ladera con hierba y un espectador próximo. [Vídeo del jugador](../../evidencias/Colosos.mp4).

## Cambios para jugar

- Durante la alerta inicial, la sacudida, el mordisco o la pisada, la criatura se detiene. El impacto, el crujido y la entrega de fragmentos conservan su momento dentro del clip. Un umbral ganado durante un ataque espera a que termine. La marcha recupera su velocidad normal al reanudarse. El cronómetro del evento sigue corriendo durante las pausas.
- Antes de avanzar o girar se comprueba la superficie que ocuparán la cabeza, el cuerpo y la cola. El ciempiés se eleva antes de entrar en un escalón y baja después de franquearlo. En terreno muy irregular puede rodear el obstáculo o quedar detenido. Sobre una depresión, parte del cuerpo puede quedar por encima del suelo.
- La geoda forma piedra, andesita y toba desde el suelo de cada columna. Un espectador próximo puede seguir mirando. Se reserva una salida en su dirección y se evitan inventarios y puertas. Si queda poco sitio bajo el cuerpo se prueban cuatro puntos a cuatro bloques. Sin ninguna columna segura, el chat explica la omisión.
- La limpieza de una formación corta retira sus bloques registrados y repone la vegetación pequeña que ocupaban. La formación de un recorrido completo permanece en el mundo.

## Comprobado en Bedrock dedicado

En la pisada de la geoda se midieron 52 ticks con la entidad en el mismo punto y se comprobó la reanudación. En ambas especies se comparó la posición antes y después de entregar el lote durante la sacudida. En un escenario de arena y arenisca el ciempiés elevó el cuerpo antes de que el centro llegara al escalón. Se comprobó la posición de ambos extremos ante un muro de cuatro bloques.

En una copia del mundo se preparó el final del recorrido cerca de la posición del jugador a 2:38 (X −1547, Y 95, Z −1760). La geoda dejó 94 bloques y se cotejó cada uno en Bedrock.

En una ladera de ensayo con un cofre y hierba, la geoda dejó 72 bloques. El cofre conservó sus esmeraldas y la limpieza repuso la hierba. La prueba de reinicio pagó una sola vez el lote pendiente. Las 698 pruebas automáticas del addon y las 14 del instalador pasaron.

## Una pasada en cliente

Un operador puede usar las dos invocaciones de un minuto desde **/warland_venue:desarrollo → Colosos errantes**.

| Caso | Qué observar | Resultado |
|---|---|---|
| Ciempiés junto a una duna | Al subir, las pinzas y la cola siguen visibles. Al acercarte a la cabeza o quitarle un tramo de vida, se detiene durante el mordisco o la sacudida y después continúa. | No probado |
| Geoda en una ladera con hierba | Durante la pisada se queda en el sitio. Quédate mirando desde un costado hasta el cierre. Debe quedar una formación de bloques con espacio para salir. | No probado |
| Limpiar esa prueba | Desaparecen las rocas registradas y la hierba sustituida vuelve a su sitio. | No probado |

[Pruebas de movimiento y obstáculos](../../evidencias/0.1.78/guardias.log) · [Prueba en copia de la sabana](../../evidencias/0.1.78/invocacion_video.log) · [Umbrales, terreno y reinicio](../../evidencias/0.1.78/bds_colosos.log).
