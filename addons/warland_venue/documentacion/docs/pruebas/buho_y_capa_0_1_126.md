# Búho Áureo y Capa de los Céfiros · 0.1.126

**Por validar en cliente [PC] [móvil].** Arte de origen: [búho R3](../../previews/buho_aureo/revision_03/README.md) y [capa R2](../../previews/capa_cefiros/revision_02/README.md).

## Entrar a la prueba

Desde Desarrollo → Colosos errantes el operador puede invocar el Búho Áureo por un minuto, o hacer el recorrido de 18 minutos. El ensayo manual busca una cornisa al aire libre en el Overworld. También se puede iniciar el recorrido completo con `/warland_venue:spawn_golden_owl` o `/scriptevent warland:spawn_golden_owl`. El calendario utiliza su interruptor existente. Los sitios automáticos del búho requieren una cumbre de al menos Y=110 en uno de los cuatro biomas del diseño.

Para revisar la capa directamente, usa `/give @s warland_meteor:zephyr_cloak 1` y equípala en el pecho. La receta de mesa se divide en dos paños. Cada uno usa 6 plumas, una membrana de fantasma, un lingote de oro y un fragmento de amatista. Dos paños y un hilo forman la capa. Este lote usa 6 de protección y 432 de durabilidad.

## Pasada con un jugador

| Caso | Acción y resultado esperado | Resultado |
|---|---|---|
| Anclaje y planeo | En supervivencia, equipa la capa y sal de una cornisa. Mantén Saltar durante el descenso, gira y aterriza. Las alas salen de los omóplatos y se pliegan en tierra. Revisa en tercera persona que despejen la nuca. | No probado |
| Ráfaga y recarga | Durante el planeo, suelta y vuelve a pulsar Saltar. También puedes usar Agacharse + Saltar en el aire. Objetivo de altura: unos 8 bloques. La barra muestra «Ráfaga ascendente · 12 s». Repetir en el aire respeta la recarga y el requisito de aterrizar. | No probado |
| Botín y confección | Invoca el recorrido corto, cruza un umbral del 10 % y recoge las 2–3 plumas. Espera sin golpear y comprueba que no se repita el lote. Confecciona ambos paños y combínalos con un hilo. | No probado |
| Combate | Cruzar un umbral provoca Vórtice. A 10–22 bloques se puede esquivar el Picado saliendo del círculo. A más de 14 bloques, varios impactos a distancia provocan una Andanada de cinco plumas. | No probado |
| Retirada | Deja vencer el recorrido corto con vida. El búho se posa, se petrifica y desaparece. En el recorrido completo la estatua dura dos minutos. | No probado |

Anota Pasa / Falla / Rechazo conservador / No probado, dispositivo, perspectiva, texto exacto y qué había cerca. La altura real de la ráfaga, el manejo táctil, la visibilidad para un segundo jugador y la mezcla con la animación vanilla quedan por confirmar en Bedrock.

## Evidencia técnica

El build exporta la geometría, los atlas y los clips directamente desde las revisiones aprobadas. La suite comprueba los pivotes, enlaces y coste de receta, además de la protección en planeo y la reserva de una ráfaga por vuelo. En BDS 1.26.70.3 aislado se comprobaron las dos invocaciones (500 y 2200 de vida), un lote de plumas al cruzar el primer umbral, el estado de Vórtice y la retirada. La API de encantamientos del servidor aceptó Irrompibilidad III y Reparación I en una misma capa. El ensayo no reproduce el yunque ni los controles del cliente.

Publicación del 11 de diciembre. Pasaron 864 pruebas automáticas. Los 533 archivos del compilado coinciden por SHA-256 con el paquete y con BP/RP instalados. El BDS compartido aceptó conexiones en el puerto 19132 y registró «[Venue] 0.1.126 laboratorio cargado».
