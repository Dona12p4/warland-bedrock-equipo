# Capa del búho · control de vuelo y aleteo

En el vídeo «buho.mp4» el indicador de coordenadas pasa de Y=106 a 0:34 a Y=197 a 0:37 y Y=226 a 0:40. Se aprecia el cambio de cámara y una postura casi rígida del personaje. La grabación no identifica cada pulsación. El código anterior añadía sustentación según la velocidad horizontal, incluso al levantar la mirada de manera sostenida.

La corrección reduce el límite horizontal de asistencia de 2,25 a 1,05 bloques por tick. Cuenta también el desplazamiento entre posiciones. Durante el planeo, la altura recuperable tras un picado tiene un margen de tres bloques, que disminuye con el tiempo. La ráfaga concede margen adicional al usar una carga. El límite regula los impulsos gradualmente. La distancia real depende del cliente.

El modelo R3 conserva la sujeción de la capa y añade un ciclo de aleteo de 1,2 s. El hombro inicia cada batida y las plumas llevan un retraso progresivo. Se entra al levantar la mirada unos 12° y se vuelve a planeo al bajar de 6°. La postura del jugador sigue la mirada en tercera persona. [Vídeo de estudio, 6 s](../../previews/capa_cefiros/revision_03/planeo_y_aleteo.mp4) · [Modelo de Blockbench](../../models_src/items/capa_cefiros/revision_03/capa_cefiros.bbmodel).

Blockbench muestreó el nuevo ciclo a 60 Hz sin avisos de temporización ni separación durante la animación. La comprobación estática sigue señalando plumas separadas de la masa principal en la geometría de reposo. Las pruebas del planeo incluyen 600 ticks con mirada fija y cambios repetidos de picado a remontada, con la capa base y ambos rangos de Corriente sostenida.

| Un jugador · supervivencia · cornisa alta · tercera persona | Resultado |
|---|---|
| Abre con Saltar. Mira al horizonte y luego pica dos segundos. El torso acompaña la inclinación y las alas quedan extendidas. | No probado |
| Levanta la vista sin tocar Saltar. Observa una remontada corta con aleteo. Repite las maniobras: la trayectoria debe perder altura en conjunto. | No probado |
| Nivela la vista y pulsa Saltar con una carga disponible. Debes notar un ascenso mayor que en la remontada anterior, la estela y el aviso de recarga. | No probado |

Anota Pasa / Falla / Rechazo conservador / No probado, dispositivo, rango del libro y aviso exacto. Ejemplo del HUD: «Segunda ráfaga disponible».

En BDS 1.26.70.3 aislado, un actor sin IA con Corriente sostenida II alternó picado y remontada durante 220 ticks. Perdió 64,50 bloques de altura y su velocidad horizontal máxima medida fue de 0,89 bloques por tick. Falta la medición con jugador.

Pasaron 871 pruebas automáticas. El servidor de pruebas cargó la 0.1.134 y sus 537 archivos coinciden con el compilado por SHA-256.
