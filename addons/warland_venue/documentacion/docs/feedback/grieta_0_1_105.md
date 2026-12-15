# 0.1.105 · Cofre Astral Sellado

Tras ganar la cuarta oleada por muerte del Heraldo o por purificación, los enemigos desaparecen y aparece un cofre en la grada sur del núcleo. Los defensores tienen **30 segundos desde la victoria** para tocarlo. La barra sobre la experiencia muestra cuánto falta para volver a la superficie. La plataforma de salida sigue disponible durante ese tiempo.

## Quién puede cobrar

Cada jugador necesita haber causado al menos **25 PV de daño** a enemigos de esa visita desde dentro de la cámara. Se suman golpes y proyectiles del mismo defensor entre oleadas, hasta alcanzar el umbral. Si a un enemigo le queda un punto de vida, rematarlo suma un punto. Cada defensor elegible puede cobrar una vez, aunque otro haya abierto el cofre antes. Los ensayos que terminan en la primera, segunda o tercera oleada y las derrotas terminan sin premio.

El cofre entrega directamente al inventario. Si falta espacio, el jugador ve «Haz espacio en tu inventario para recibir el botín completo.» y puede volver a tocarlo dentro del plazo. La tirada se mantiene. Si se corta una entrega que ya empezó a escribir en el inventario, el registro personal permite recuperarla al reconectar. El evento guarda la hora límite y el daño de cada participante. [Prueba de entrega e interrupciones en BDS](../../evidencias/0.1.105/botin_bds.log)

## Qué puede salir

Las cinco categorías se sortean por separado para cada jugador. Dos personas pueden obtener resultados diferentes o coincidir por azar.

| Probabilidad | Premio |
|---:|---|
| 100 % | 4–8 fragmentos de amatista o polvos de blaze |
| 75 % | 1–2 fragmentos de eco o rosas de Wither |
| 65 % | 1 Núcleo de Reparación Astral |
| 80 % | 1 libro vanilla con Protección IV, Irrompibilidad III, Filo IV–V, Poder IV–V o Botín III |
| 50 % | 1 libro de Warland con Sifón Astral I, Impulso Cinético I o Égida de Contraataque I |

Esta entrega incorpora el núcleo y los libros de Warland como recompensas. Su aplicación en el yunque corresponde al siguiente hito.

En la prueba con tres defensores simulados, dos cobraron tras causar 25 y 12 + 13 PV. El tercero, con 24 PV propios y otros 25 a una criatura ajena, quedó sin premio. Se observaron el cofre tras ambas condiciones de victoria, el plazo original tras reinicio y el retorno al cumplirse los 30 s. [Ciclo en BDS](../../evidencias/0.1.105/ciclo_bds.log) · [786 pruebas automáticas](../../evidencias/0.1.105/pruebas_node.log)

## Prueba en cliente

Abrir «Ensayar el Heraldo · oleada 4» en Desarrollo permite probar el cierre sin repetir las primeras tres oleadas. Para verificar el reparto entre dos personas, ambas deben entrar y causar sus propios 25 PV.

| Caso | Qué observar | Resultado en cliente |
|---|---|---|
| Victoria individual | El cofre aparece junto al núcleo. Al tocarlo llegan los objetos al inventario. Al tocarlo otra vez aparece «Ya reclamaste el botín de esta grieta.» | No probado |
| Bolsa llena | El aviso pide espacio. Al liberar varias ranuras y tocar dentro del plazo llega una única entrega. | No probado |
| Dos defensores | Ambos pueden cobrar aunque el otro haya tocado primero. Un espectador o un jugador sin participación suficiente queda sin premio. | No probado |
| Salida | Al terminar la cuenta de 30 s vuelves a la superficie y se restaura el terreno. | No probado |
