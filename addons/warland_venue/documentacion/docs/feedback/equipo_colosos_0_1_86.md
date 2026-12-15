# 0.1.86 · Cámara de Quitina y fragmentos de los colosos

En «Video armaduras» (6:50), cerca de 0:34 se aprecia la reacción de un animal al golpe y hacia 2:04 se ve la nube de la emboscada en la arena. El jugador confirma que todas las habilidades hacen daño en 0.1.85 y acepta la presentación del equipo. [Vídeo del jugador](<../../evidencias/Video armaduras.mp4>).

**Emboscada Bajo Tierra.** Con el set completo de Quitina, agacharse y saltar sobre suelo natural activa la vista trasera solo en el portador. Sigue disponible el ataque para emerger antes. Tras los cuatro ticks del gesto de salida, el juego devuelve la perspectiva personal. La cámara del meteorito tiene prioridad. [Perspectivas nativas y devolución en Bedrock](https://learn.microsoft.com/en-us/minecraft/creator/documents/camerasystem/cameracommandintroduction?view=minecraft-bedrock-stable).

**Materiales.** En la mesa de trabajo, colocar ocho fragmentos alrededor de una amatista para Geoda o un polvo de blaze para Quitina. Cocinar la mezcla con combustible en el alto horno. Se retiran las recetas de un solo fragmento. Las piezas vitrificadas y placas templadas ya obtenidas conservan sus identificadores.

## Comprobación en servidor dedicado

Bedrock 1.26.70.3 aceptó la cámara trasera y su liberación con un jugador simulado. En ocho hornos con carbón, los dos fragmentos quedaron enteros y conservaron el combustible, tanto en horno normal como en alto horno. Solo los dos altos hornos con mezcla produjeron un lingote. La prueba de equipo mantuvo el daño de emergencia en 6 HP. Pasaron 736 pruebas del addon y 14 del instalador. [Registro de Bedrock](../../evidencias/0.1.86/equipo.log) · [Despliegue](../../evidencias/0.1.86/despliegue.txt).

## Prueba en una pasada

| Qué hacer | Resultado esperado | Resultado del jugador en 0.1.86 |
|---|---|---|
| Desde primera persona, con las cuatro piezas de Quitina sobre arena, agacharse y saltar. | La vista pasa detrás del portador y regresa a primera persona tras la erupción. | No probado |
| Tras la recarga de 16 s, repetir y pulsar atacar antes de emerger. | También se devuelve la perspectiva al salir antes. | No probado |
| Intentar cocinar un fragmento suelto de cada coloso y después probar sus mezclas en alto horno. | El fragmento queda entero. Cada mezcla produce el lingote de su rama. | No probado |
