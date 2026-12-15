# Colosos 2.1 · El golpe sigue al movimiento

Propuesta aprobada y primer lote 0.1.154, por validar. El combate nuevo se limita a la prueba corta 2.0. El recorrido completo y la prueba clásica siguen disponibles. Los efectos que comparten identificador entre recorridos sí reciben el arte nuevo.

## Evidencia y criterio

En Test colosos del 13 de diciembre, 4:48–4:50, los puntos en la arena preceden a la pérdida de vida y al aviso de contraataque. En 0.1.153 TrialSignals ejecutaba una segunda fuente de daño a los 30 ticks. Ahora solo informa la fase y la apertura. TrialPressure puntúa candidatos y carece de temporizadores. La amenaza nace de una acción de la criatura. Conservar el 45 % de reducción fuera del verde en fase II y el multiplicador 1,25 durante el primer segundo de recuperación permite comparar sin aumentar el daño base.

La lectura de posturas y esquivas de [Elden Ring](https://en.bandainamcoent.eu/elden-ring/elden-ring) orienta las anticipaciones. La [guía de claridad de Riot](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/) orienta la correspondencia entre silueta y daño. Para alternar amenazas aplicamos una puntuación simple inspirada en [Game AI Pro](https://www.gameaipro.com/GameAIPro3/GameAIPro3_Chapter13_Choosing_Effective_Utility-Based_Considerations.pdf). En las selecciones adaptadas de Geoda, Ciempiés, Gorila y Crustáceo, el último objetivo recibe una penalización equivalente a cuatro bloques al ordenar candidatos. Alcance, protección y visibilidad se evalúan por separado. El Búho elige una sola presa al contacto.

## En el ensayo

| Criatura | Ataque y forma de evitarlo | Zona para golpearla |
|---|---|---|
| Geoda | Pisada que abre una fractura progresiva de hasta 16 bloques. Salir de la línea. La pérdida de apoyo o una pared cortan el recorrido. | Tronco, cabeza, morro, patas y núcleo de la cresta |
| Ciempiés | El surco anticipa la salida de la cabeza. Salir de su trayectoria. Fuera del barrido se elimina el disco de daño de la cola. | Ocho tramos longitudinales en vez de seis |
| Crustáceo | Salmuera en arco de 48° alrededor de la dirección fijada. Buscar cobertura o cruzar a su espalda. Un contacto por jugador. | Caparazón, articulaciones y ambas pinzas |
| Gorila | Tras saltar puede enlazar un manotazo si sigue habiendo un objetivo cercano. Salir al aterrizar. Si no puede saltar, puede lanzar una roca con colisión. | Torso, cabeza, brazos y piernas |
| Búho | Salir de la sombra antes del contacto en el tick 42. Con las garras en un radio de 1,35 bloques captura a una persona en suelo abierto. Se puede escapar lateralmente. | Perfiles de percha, vuelo y presa en fase II |

El Búho da un golpe al contactar. Solo eleva si consigue proteger la caída. Aplica impulsos durante un máximo de 22 ticks hacia seis bloques de altura, con Caída Lenta durante 115 ticks. Se interrumpe al salir lateralmente, perder la protección o encontrar obstáculos. El efecto preventivo expira solo. No se monta al jugador ni se le bloquean los controles. La animación de presa incluye cierre de patas y doble aleteo. La altura y la coincidencia visual están por confirmar.

Se usan [zonas de impacto de Bedrock](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/entityreference/examples/entitycomponents/minecraftcomponent_custom_hit_test?view=minecraft-bedrock-stable) separadas de la colisión física. Son aproximaciones al modelo. Comprobar especialmente desniveles, cuerpo curvado y pinzas en movimiento. No se promete seguimiento de cada hueso ni equivalencia entre flecha y golpe cercano.

## Arte y alcance

[Lámina de texturas](../../previews/colosos_errantes/combate_03/particulas.png). Espuma de cuatro cuadros mediante [animación de partículas de Bedrock](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/particlesreference/examples/particlecomponents/particle_appearance_billboard_flipbook_data?view=minecraft-bedrock-stable), siluetas por especie, destello verde compartido. Se retira el anillo rojo autónomo. Se mantienen avisos que sí corresponden a áreas de ataques reales. No se reemplaza el grano compartido del Heraldo y del equipo.

Los ataques aprovechan animaciones existentes salvo la presa. Quedan para revisión posterior las transiciones corporales exclusivas de fase por especie, la variación de ojos o cristales y el ajuste fino de la dificultad después de comparar PC y móvil. Sin cambios en botín ni en Sports.

## Segundo lote 0.1.155

La transición ahora espera una pausa del combate. Durante 32 ticks detiene el avance, emite un sonido por criatura y reproduce el gesto. Una única propiedad tiene cuatro estados visuales (base, transición, furia y especial). En una recarga por debajo del umbral se retoma la fase sin repetir la presentación. Se iluminan partes seleccionadas del modelo mediante materiales, sin cambiar el atlas. Las nuevas animaciones sustituyen temporalmente la pose de ataque en la prueba 2.0.

El lote añade polvo y salpicaduras en función de ocho superficies, con una consulta de suelo por emisión. Geoda y Ciempiés recuerdan durante 12 segundos su respuesta y consideran una alternativa alcanzable. El resto conserva sus reglas propias. Falta extender memoria y flanqueo, probar la lectura en pantalla y comparar dificultad antes de modificar más tiempos. Los fragmentos visuales siguen siendo partículas planas.

Cada especie tiene dos arreglos de ocho compases. El servidor reproduce música individual según las preferencias y atenúa los avisos musicales durante acciones. [Previas de audio y vídeo](../../previews/colosos_errantes/combate_04/README.md) y [pruebas](../pruebas/colosos_0_1_155.md).
