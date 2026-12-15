# Centelleo del terreno al volar en primera persona

En «buho.mp4» (9,99 s, 1920 × 1080, 60 fotogramas/s), el tramo de 0:05 a 0:06 muestra la ladera y la cascada avanzando por los laterales de la pantalla. El detalle fino de tierra, piedra y vegetación centellea. La barra de objetos permanece fija y las alas no cruzan la cámara en ese tramo. [Fragmento de la 0.1.137 a un cuarto de velocidad, con recorte lateral a resolución original](../../evidencias/0.1.138/parpadeo_antes.mp4).

El seguimiento de puntos de la escena entre 4,53 y 6,00 s encontró 18 de 88 pares consecutivos con movimiento global prácticamente nulo. Se observan pausas cortas también al principio del recorrido. La grabación por sí sola no distingue el ritmo del renderizado del ritmo de captura.

El atlas de Venue omitía los parámetros de filtrado a distancia. El archivo del cliente Bedrock 1.26.70.3 especifica cuatro niveles de detalle y ocho píxeles de margen. La 0.1.138 adopta esos dos valores. Es un ajuste para reducir el parpadeo de las texturas durante el desplazamiento. El vídeo no permite saber qué niveles aplicó el cliente a la combinación anterior de paquetes. [Atlas de terreno de Mojang](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/textures/terrain_texture.json).

La comparación de los dos compilados por SHA-256 encontró cuatro diferencias: el atlas, los dos manifiestos y el número de versión del script. Las cinco entradas de texturas del atlas coinciden con las de la 0.1.137. La física, el gancho, las imágenes y la pose conservan los mismos archivos.

| Una persona · primera persona · mismo ajuste gráfico que en «buho» | Resultado en cliente |
|---|---|
| Tras recibir el nuevo paquete de recursos, repite el vuelo del lago hacia la cascada, mirando recto. Observa la hierba de la ladera izquierda, los bordes de piedra y el HUD durante el cruce. | No probado |
| Al aterrizar, gira hacia esa misma ladera. Si aún parpadea, anota si centellea la textura dentro de los bloques o si se desplaza también el contorno entero de la montaña. | No probado |

Registrar Pasa / Falla / Rechazo conservador / No probado y dispositivo. Este cambio no introduce avisos.

Pasaron 874 pruebas automáticas. BDS cargó Venue 0.1.138 y los 538 archivos instalados coinciden por SHA-256 con el compilado.
