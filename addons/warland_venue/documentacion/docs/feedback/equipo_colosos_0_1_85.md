# 0.1.85 · Revisión de las dos pruebas de armadura

## Evidencia del jugador en 0.1.84

- **Geoda.** En torno a 0:29–0:42 se ve el conjunto mientras el personaje se desplaza. El acabado de las piernas se pierde frente al contraste entre rodillera, espinillera y bota de R2. Después aparece el martillo en primera persona. El jugador señala que su gesto difiere del aprobado. [Test armaduras 1](<../../evidencias/Test armaduras 1.mp4>) · [Piernas en R2](../../previews/equipo_colosos/revision_02/piernas_geoda.jpg) · [Golpe del martillo en R3](../../previews/equipo_colosos/revision_03/martillo.mp4).
- **Quitina.** El jugador acepta el aspecto del conjunto. Entre 1:20 y 2:00 se ven los ensayos con camellos sobre arena. Reporta falta de daño de la emergencia y del báculo, y diferencia en la animación del báculo. La prueba nativa anterior había empleado jugadores simulados como blancos. [Test armaduras 2](<../../evidencias/Test armaduras 2.mp4>) · [Gesto del báculo en R2, desde 2,96 s](../../previews/equipo_colosos/revision_02/habilidades.mp4).
- **Minerales.** En el segundo vídeo, alrededor de 3:23 y 3:34, se ve el resultado de cada mezcla en la mesa. En 0.1.84 ambas mezclas apuntaban en el atlas al mismo PNG que su fragmento. La pieza vitrificada y la placa templada tenían además una silueta muy parecida al lingote de su rama.

## Cubierta de las piernas y gesto de las armas

La fuente de Geoda R5 extiende cada quijote y canillera por el interior de su propia pierna. Cierra también la unión entre rodilla y bota durante la zancada. La prueba de geometría incluye la segunda capa de la skin en ambos lados. [Comparación de la zancada con el vídeo y el modelo](../../evidencias/0.1.85/piernas_geoda.jpg) · [Modelo de Geoda R5](../../previews/equipo_colosos/revision_05/geoda/armadura.bbmodel).

En el primer vídeo el martillo sale del encuadre cerca de 1:16. En el segundo ocurre con el báculo cerca de 0:04. La 0.1.84 animaba el brazo del jugador y mantenía el modelo del arma en reposo. En la 0.1.85 cada arma mueve su propio modelo al activar la habilidad. El martillo baja y acompaña la mano al levantarse como en R3. El báculo mantiene la preparación y se planta hacia delante como en R2. Las pruebas comparan la orientación y la posición de contacto en las dos cámaras con el estudio. La sincronía percibida en un cliente real queda por confirmar. El reloj local del gesto usa la duración restante en segundos que expone Bedrock. [Consulta de Molang](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/molangreference/examples/molangconcepts/queryfunctions/query_cooldown_time_remaining?view=minecraft-bedrock-stable).

## Leer los materiales

La mezcla de Geoda muestra terrones verdes con puntas de amatista. La de Quitina muestra escamas separadas con granos de blaze. El refinado directo tiene forma de lasca vitrificada o placa acorazada. El lingote de cada rama mantiene el dibujo aprobado. Los ocho objetos conservan sus identificadores, cantidades y recetas. [Iconos del paquete](../../evidencias/0.1.85/minerales.png).

## Daño reproducido en Bedrock 1.26.70.3

Se ejecutó el mismo ensayo en un mundo aislado sobre arena. El marcador vanilla de domesticación del camello ya está presente al nacer. Ahora se distingue al camello libre del ensillado y se mide el contacto en el cuerpo del objetivo. Los camellos con nombre, silla, jinete o correa conservan la protección, al igual que las mascotas domesticadas.

| Objetivo | Báculo 0.1.84 → 0.1.85 (HP) | Emergencia 0.1.84 → 0.1.85 (HP) |
|---|---:|---:|
| Camello adulto o cría libres | 0 → 6 | 0 → 6 |
| Oveja en el centro | 6 → 6 | 6 → 6 |
| Oveja rozando el alcance | 0 → 6 | 6 → 6 |
| Camello con silla, con nombre, lobo domesticado y oveja fuera | 0 → 0 | 0 → 0 |

El ensayo corregido también completó diez compras, ocho piezas equipadas y cuatro comprobaciones de hornos. [Registro anterior](../../evidencias/0.1.85/quitina_antes.log) · [Registro corregido](../../evidencias/0.1.85/quitina_despues.log).

## Entrega técnica

Pasaron 735 pruebas del addon y 14 del instalador. El paquete contiene 157 JSON y 331 archivos entre BP y RP. [Ensayo completo en Bedrock](../../evidencias/0.1.85/equipo.log) · [Comprobación del paquete instalado](../../evidencias/0.1.85/despliegue.txt).

## Una pasada en cliente

Una persona en supervivencia, fuera del santuario, con un camello libre sin silla en arena. Los kits de operador se obtienen con `/function venue/prueba_geoda` y `/function venue/prueba_quitina`. El PvP regional tiene su propia prueba.

| Qué comprobar | Acción y señal esperada | Resultado del jugador en 0.1.85 |
|---|---|---|
| Piernas de Geoda | Equipar las cuatro piezas y caminar en tercera persona. Mirar las rodillas y espinillas al frente y de costado. | No probado |
| Martillo y báculo | Agacharse y usar en cada cámara. Observar la preparación del martillo, la mano durante la recuperación y la pausa del báculo antes de la descarga. | No probado |
| Daño del báculo | Con el camello a unos tres bloques delante, apuntar hacia él y lanzar las mandíbulas. Debe reaccionar al impacto y recibir Debilidad. | No probado |
| Emergencia de Quitina | Con las cuatro piezas puestas, agacharse y saltar. Emerger junto al camello, a menos de tres bloques. Debe recibir daño y elevación. | No probado |
| Iconos | Comparar los dos fragmentos, las mezclas, los refinados directos y los lingotes en inventario o en el libro de recetas. | No probado |

Si un caso falla, anotar el dispositivo, la cámara, el objetivo y su distancia aproximada.
