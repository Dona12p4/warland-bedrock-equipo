# Colosos · invocación manual 0.1.76

En «Colosos», en torno a 0:11 y 1:15, vuelve a aparecer «[Venue] No encontré un claro de sabana delante de ti.» después de despejar terreno. En la 0.1.75 el mismo texto cubría tres rechazos posibles: bioma, claro de 9 × 9 y corredor completo. La grabación no distingue cuál falló. [Vídeo del operador](../../evidencias/Colosos.mp4).

## Cómo invocar

En **/warland_venue:desarrollo → Colosos errantes**, elige la especie y la duración. La búsqueda prueba primero delante, después a los lados y detrás, en anillos de aproximadamente 12, 24 y 40 bloques. Acepta vegetación baja, árboles con suficiente altura libre y un desnivel de hasta dos bloques respecto al centro de la huella. Comprueba agua, lava, obstáculos, jugadores próximos y zonas excluidas. Si agota los sitios indica los motivos más frecuentes. Las apariciones naturales conservan sus biomas y su configuración previa.

## Comprobado en servidor dedicado 1.26.70.3

- En una copia del mundo, cerca de X −1528, Z −1762, las cuatro combinaciones de criatura y duración aparecieron a 11,5–12,5 bloques y comenzaron a caminar. Se usaron cuatro orientaciones sin modificar la sabana. La sonda ejercitó la operación del menú desde posiciones simuladas. [Registro de la copia](../../evidencias/0.1.76/invocacion_video.log).
- En una escena aislada sin sitio apto, la invocación informó «[Venue] Sin sitio seguro a 40 bloques. Motivos más frecuentes: agua o lava.» Al habilitar terreno detrás, la criatura apareció allí y el cofre conservó sus tres esmeraldas. [Ensayo de protección](../../evidencias/0.1.76/guardias.log).
- Se comprobaron lotes, horno, retirada, reanudación y cancelación tras reiniciar. [Registro](../../evidencias/0.1.76/bds_colosos.log).

| Prueba en cliente | Quién | Resultado esperado | Resultado |
|---|---|---|---|
| Volver al lugar del vídeo, sin nivelar ni cambiar de bioma, y elegir «Ciempiés Astral · 1 min» | Un operador | Aparece el aviso de búsqueda y luego un anuncio con coordenadas. El ciempiés comienza a caminar en la sabana. | No probado |
