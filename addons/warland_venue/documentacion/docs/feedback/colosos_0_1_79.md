# Colosos errantes · pendientes · 0.1.79

En la grabación de 3 min 32 s, la geoda aparece alrededor de 0:41 en la sabana, rumbo oeste. Hacia 2:33 aparece el ciempiés en el desierto, rumbo sur, y después se ve detenido frente al escalón de arena. En la 0.1.78 bastaba una diferencia de más de dos bloques entre la cabeza y la cola para rechazar un paso, aunque todas las columnas intermedias formasen una escalera. [Vídeo del jugador](../../evidencias/Colosos.mp4).

## Movimiento

La geoda calcula una inclinación para todo el cuerpo. El ciempiés calcula dos, de modo que la cabeza pueda bajar mientras la cola sigue subiendo. Se comprueba el suelo conectado bajo la criatura, se admite una depresión lateral con apoyo suficiente y se comprueba la altura libre antes de avanzar. Al mover el centro entre columnas se admiten escalones de hasta dos bloques.

En una invocación manual la criatura anticipa la trayectoria y comprueba que haya sitio tanto para girar como para seguir caminando. Si entra en un paso demasiado estrecho, retrocede para poder orientarse y recuerda el punto bloqueado al elegir la salida. El recorrido automático conserva el corredor recto previsto en el diseño. Una cavidad cerrada puede carecer de salida para un animal de ese tamaño.

## Comprobaciones de servidor

En Bedrock dedicado 1.26.70.3 se preparó una rampa seca de ocho bloques de altura con una cuesta a cada lado. El ensayo comprueba una inclinación positiva durante la subida, negativa en la bajada y el regreso al nivel de salida. En otro escenario se probó el escalón de arena, el muro de cuatro bloques y la pausa durante la pisada. [Rampa](../../evidencias/0.1.79/pendientes.log) · [Obstáculos y pausas](../../evidencias/0.1.79/guardias.log).

En la copia del mundo, cada criatura salió desde las coordenadas y el rumbo anunciados en el vídeo. Se observaron los primeros 48 segundos de simulación de cada recorrido.

| Criatura | Columnas distintas observadas | Distancia máxima al origen (bloques) | Rango de altura Y de la entidad |
|---|---:|---:|---:|
| Ciempiés Astral | 70 | 66,6 | 79,5–92,9 |
| Coloso de Geoda | 56 | 21,4 | 95,0–103,1 |

La prueba en la copia del mundo toma posiciones físicas cada diez ticks. Registra la mayor distancia al origen, las columnas distintas visitadas y el desplazamiento del tramo final. Así, volver cerca del origen después de bajar una cuesta cuenta como movimiento. El aspecto de las patas y los segmentos en pantalla queda por validar en cliente. [Recorridos de la grabación](../../evidencias/0.1.79/invocacion_video.log).

Pasaron 702 pruebas automáticas del addon y 14 del instalador. En el mundo aislado también se observaron entregas de lotes y reanudación después del reinicio. [Resultados de Bedrock](../../evidencias/0.1.79/bds_colosos.log).

## Prueba breve para el jugador

En **/warland_venue:desarrollo → Colosos errantes**, elige las invocaciones de un minuto. Un jugador puede hacer las dos seguidas.

| Caso | Qué observar | Resultado en cliente |
|---|---|---|
| Ciempiés en una duna | Mira de costado cómo sube, cruza la cresta y empieza a bajar. Fíjate en la cabeza y la cola al cambiar de vertiente. | No probado |
| Geoda en sabana con desnivel | Debe seguir la pendiente o tomar un desvío si encuentra un corte demasiado alto, y continuar después de su pisada. | No probado |
| Fundición en alto horno | El jugador confirmó que funciona correctamente. Dispositivo sin indicar. | Pasa [ind] |
