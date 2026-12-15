# Capa de los Céfiros · 0.1.133

**Para probar tu capa anterior**, ponte en suelo firme con ella equipada. Venue reconoce las élitras marcadas de la 0.1.132, comprueba los datos antes del cambio y restaura la pieza en el pecho. Si hay una operación de forja pendiente, la conversión espera. Una pieza guardada se recupera al equiparla. Las élitras ordinarias conservan su identidad aunque alguien las renombre.

El objetivo del planeo es que una decisión con la cámara tenga un coste visible. Picar da velocidad. Tirar hacia arriba permite recuperar altura y frena. Sostener la mirada alta con poca velocidad acaba en descenso. La capa calcula el impulso usando la velocidad real en cada tick, de modo que después de chocar no conserva una velocidad de vuelo ficticia. La ráfaga manual queda disponible para una segunda remontada. [Descripción de vuelo de Mojang](https://www.minecraft.net/en-us/article/taking-inventory--elytra) · [Planeo y pérdida de velocidad](https://minecraft.wiki/w/Elytra).

En simulación, desde la misma velocidad inicial y durante 70 ticks, el avance horizontal final fue de 1,14 bloques/tick mirando al horizonte y de 1,91 picando 48°. Al tirar 36° hacia arriba durante los 22 ticks siguientes al picado, el modelo recuperó 7 bloques netos. Son cifras de prueba del modelo con resistencia de aire estimada. El tacto y el alcance reales se comprueban en cliente.

Comparación con el paquete 0.1.131: coincidieron por bytes la geometría, textura de la capa, animaciones, controlador, definición de la pieza equipada y partícula de viento. En BDS 1.26.70.3 se recuperó una pieza de muestra de la 0.1.132 con nombre propio, descripción traducida, 73 puntos de desgaste, Reparación I, Irrompibilidad III y ambos libros Warland II. Unas élitras ordinarias renombradas fueron rechazadas por la conversión.

| Una pasada desde una cornisa alta en supervivencia | Resultado inicial |
|---|---|
| Equipa la pieza en suelo firme, mira en tercera persona y salta. Un toque de Saltar en el aire abre las alas turquesas. | No probado |
| Pica durante dos o tres segundos, nivela y levanta la vista. Busca aumento de velocidad, remontada breve y descenso posterior sin pulsar botones. | No probado |
| Pulsa Saltar durante el planeo. Observa la ráfaga y la estela. Con Segunda ráfaga, repite. El siguiente toque sin cargas pliega las alas. | No probado |
| En creativo comprueba el ascenso normal con el pecho equipado y vacío. | No probado |

Anota Pasa / Falla / Rechazo conservador / No probado, dispositivo y aviso exacto. Posibles avisos: «Segunda ráfaga disponible», «Ráfaga ascendente · 8 s» (el número cambia con los segundos restantes) y «Ráfaga · aterriza para recargar».

Pasaron 870 pruebas automáticas. El servidor de pruebas cargó la 0.1.133. Los 537 archivos instalados coincidieron por SHA-256 y se comprobó la retirada del reemplazo visual de las élitras.
