# Equipo astral · 0.1.90 · Por validar

El Herrero ofrece las cuatro piezas de cada una de las dos [armaduras R1 aprobadas](../../previews/armaduras_astrales/revision_01/README.md). Cada mejora usa la pieza de netherita correspondiente y dos polvos de blaze. Los costes de casco, peto, grebas y botas son respectivamente 2, 3, 2 y 1 lingotes de la rama. Las piezas aportan 5, 10, 8 y 5 puntos de armadura. Su descripción explica los beneficios del conjunto completo.

| Conjunto | Bono con el 50 % de vida roja o menos | Habilidad con cuatro piezas |
|---|---|---|
| Luz | Reduce un 15 % el daño recibido de golpes y proyectiles. | Cada 75 s de juego con el conjunto equipado, sortea Fuerza, Resistencia, Absorción, Saturación, Visión nocturna o Caída lenta. Los seis tienen la misma probabilidad, nivel I y duración de 15 s. Puede repetirse el resultado. Una poción más potente se conserva. |
| Oscuridad | Aumenta un 20 % el daño cuerpo a cuerpo. | Cada nivel por debajo de luz 15 añade un 2 % a los golpes, proyectiles y daño mágico atribuido al portador. Con luz 0 aporta un 30 %. En cuerpo a cuerpo los dos bonos se suman hasta un 50 %. |

La espera de Luz empieza al equipar el conjunto y vuelve a empezar si lo interrumpes, mueres, cambias de dimensión o sales. Oscuridad lee la luz total del bloque a la altura de los ojos del atacante en el momento del golpe. La escala del 2 % y el nivel I de las bendiciones son valores iniciales del lote. [API de luz local en Bedrock](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/dimension?view=minecraft-bedrock-stable#getlightlevel).

**Arco de Horizonte.** Agacharse y disparar genera al impactar un campo de radio 4 que dura 3 s. Al entrar, cada objetivo elegible recibe Lentitud III durante 3 s. El mismo campo solo aplica su efecto una vez al objetivo.

**Dagas de Sombra.** El primer Paso Umbrío válido abre una ventana de 5 s. Suelta y vuelve a pulsar Usar para encadenar impulsos, también al cambiar de dirección. La ventana termina a la hora original. Después transcurren 12 s de recarga. El vencimiento queda guardado al cambiar de arma o reconectar.

**Golpe de dagas y guadaña.** El motor sigue eligiendo el objetivo. El script admite que el daño llegue hasta dos ticks después del gesto dirigido en la misma ranura. La cadencia entre contactos sigue siendo de 0,35 s con dagas y 0,70 s con guadaña.

## Pasada en el juego

Un jugador en supervivencia, con acceso al Herrero, una zona iluminada y otra oscura. Se pueden hacer las pruebas de armas mientras transcurren los 75 s de Luz.

| Caso | Qué observar | Resultado del jugador |
|---|---|---|
| 1. Herrero | Forjar con una pieza nombrada y encantada. Revisar coste, nombre, encantamiento, descripción y ajuste de ambas armaduras en tercera persona. | No probado |
| 2. Luz | Equipar las cuatro piezas, esperar 75 s y ver un efecto de 15 s. A media vida, comparar un golpe o proyectil con el recibido por encima de media vida usando la misma armadura. | No probado |
| 3. Arco | Agacharse y disparar junto a dos objetivos. Uno a 3,5 bloques recibe Lentitud III y otro a más de 4 queda fuera. | No probado |
| 4. Paso Umbrío | Pulsar varias veces durante los 5 s, girar, observar los 12 s de recarga y volver a usar. | No probado |
| 5. Contacto | Alternar espada de netherita, dagas y guadaña contra el mismo tipo de objetivo a casi 3 bloques. Comparar golpes dirigidos y fallos al sacar la mira. | No probado |
| 6. Oscuridad | Comparar golpes idénticos a plena vida en zona iluminada y cueva cerrada. Repetir allí a media vida. El daño debe aumentar en ese orden. | No probado |

Anotar dispositivo, lo que había cerca, resultado y texto exacto de cualquier aviso. La forja, la puntería y el daño tienen [registro de servidor aislado](../../evidencias/0.1.90/equipo.log). La comparación de puntería emplea la acción nativa según la mirada del jugador simulado. [API de ataque](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server-gametest/simulatedplayer?view=minecraft-bedrock-experimental#attack).

## Evidencia automática

En Bedrock Dedicated Server 1.26.70.3 se forjaron las ocho piezas astrales y se verificaron nombre, desgaste, encantamientos y descripción de inventario. Con espada de hierro se midieron 7,14 HP con luz 14, 9,10 HP con luz 0 y 10,50 HP en ese mismo lugar a media vida. En Luz, un golpe que quitaba 2 HP pasó a quitar 1,70 HP a media vida. El ensayo de 75 s sorteó Absorción I. [Registro del equipo](../../evidencias/0.1.90/equipo.log).

Un jugador simulado encadenó tres impulsos de 4,36, 4,32 y 4,37 bloques con un único vencimiento. Una flecha contra una pared creó un campo que alcanzó a un jugador colocado a 3,5 bloques del impacto y dejó fuera al situado a 5. Las sondas pueden repetirse con `python venue/addon/tools/smoke_colossi.py --gear` y `--astral-weapons`. [Registro de armas](../../evidencias/0.1.90/armas.log).
