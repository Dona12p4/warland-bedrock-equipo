# Capa de los Céfiros · animación de vuelo R4

En «buho.mp4» el jugador enseña el vuelo de la 0.1.134. Entre 0:25 y 0:29, vistas desde atrás, las alas llegan a formar una franja estrecha y cuesta leer la batida. El jugador comenta que el planeo ya se siente mejor.

La referencia es el animador aviar de Wings 1.12.2, en particular la distinta fase de cada tramo del ala y la transición entre posturas del jugador. La animación de Warland se creó sobre los huesos de su propia capa. [Animador aviar](https://github.com/pau101/Wings/blob/v1.1.6-1.12.2/src/main/java/me/paulf/wings/client/flight/AnimatorAvian.java) · [Postura del jugador](https://github.com/pau101/Wings/blob/v1.1.6-1.12.2/src/main/java/me/paulf/wings/client/ClientEventHandler.java).

En planeo las alas permanecen extendidas con una ondulación leve de las puntas. Al levantar la mirada de 6° a 30° aumenta gradualmente la contribución del aleteo. En cada ciclo de 1,2 s el hombro baja con el ala extendida, luego el carpo dobla y recoge las primarias. La ráfaga tiene un golpe más marcado. En tercera persona el torso se inclina hasta 18° al girar y la cabeza acompaña parcialmente. [Vídeo de estudio, 8 s](../../previews/capa_cefiros/revision_04/vuelo.mp4) · [Modelo de Blockbench R4](../../models_src/items/capa_cefiros/revision_04/capa_cefiros.bbmodel).

El estudio usa un maniquí y aproxima la postura del cliente. Se comprobaron 2.883 poses con la cabeza al frente y girada 65° a ambos lados, sin intersecciones con la capa en ese recorrido. Los tres clips pasaron la comprobación de animaciones a 60 Hz. La comprobación estática sigue señalando plumas separadas en la geometría de reposo, como en R3. Pasaron 871 pruebas automáticas. La comparación por SHA-256 con la entrega 0.1.134 solo detectó diferencias en los manifiestos, el identificador de versión y tres recursos visuales de la capa.

| Una persona en supervivencia · un vuelo de 20–30 s desde una cornisa | Resultado |
|---|---|
| Abre las alas con Saltar en tercera persona, nivela y gira a izquierda y derecha. El torso debe acompañar cada giro y regresar al centro. | No probado |
| Levanta despacio la mirada, sostén un ciclo y vuelve al horizonte. Observa si se distingue la recogida de las puntas y si la cabeza queda libre. | No probado |
| Usa la ráfaga con Saltar, vuelve a nivelar y aterriza. Comprueba que puedes distinguir el impulso y que la postura de pie vuelve al plegar. | No probado |

Anotar Pasa / Falla / Rechazo conservador / No probado, dispositivo, perspectiva y segundo del vídeo si aparece un salto. Esta revisión no introduce avisos de pantalla.
El servidor de pruebas cargó la 0.1.135. Los 537 archivos instalados coinciden por SHA-256 con el compilado.
