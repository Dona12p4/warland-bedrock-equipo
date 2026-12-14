# Música en «Antes de empezar»

El 14 de diciembre de 2026 se revisó la 0.8.98 en WARLAND 3 BETA. Los hashes de los 5.744 archivos coincidían en el mundo y Shared con el complemento exportado. El audio de Circle of Life, de Whitesand, se decodificó completo en estéreo a 44,1 kHz. La referencia usa la categoría ambiental. Se mantuvieron los ajustes personales del cliente.

## Observación y alcance

Al abrir la sala, la versión instalada enviaba la petición de sonido una sola vez, ocho ticks después del traslado. Un intento fallido o un sonido inválido dejaba el aviso sin música. La simulación de esos fallos reprodujo el silencio persistente. La presencia de una pista en el motor no permite confirmar qué oyó el jugador. La opción administrativa de repetir la película salta la pantalla de ajustes por diseño. El usuario confirmó que sí vio el aviso.

## Revisión 0.8.99 preparada

En el código de juego 65c4495 se espera a que transcurran al menos 30 ticks y 1,3 segundos en la sala antes de presentar el aviso. Cada jugador conserva una única pista. Si el formulario se rechaza por cliente ocupado, se vuelve a intentar al reaparecer. Durante la lectura se comprueba la pista desde el intervalo existente. Un fallo de reproducción, una respuesta vacía o un sonido inválido permiten reintentar en 20 ticks. «Ajustar primero» mantiene la reproducción. «Empezar» activa el fundido de cuatro segundos sin emitir pistas adicionales. La pantalla negra se renueva aun cuando la pulsación cae justo antes de la siguiente actualización.

El candidato privado es .local/bienvenida99b, SHA-256 2d422feefeb9636924abc65da08125bb97d472b7fe1d93f7ece5eca5e3faf851. La copia bienvenida99 queda descartada. Respecto a la 0.8.98 solo cambian los dos manifiestos, el registro de versión de combate y los dos scripts de entrada. Para reconstruir la versión privada se requiere WARLAND_CIRCLE_OGG, como en tools/prepare_journey_audio.py. El audio no se guarda en Git.

Pasaron 154 pruebas de Node, incluidas las diez posiciones de pulsación dentro del intervalo. Antes del último ajuste de cobertura pasaron 176 de Python. En Bedrock 1.26.70.3 se verificaron 741 registros por prueba junto con 31 comprobaciones de bienvenida y 26 de dos jugadores. La prueba con un rechazo deliberado recuperó la segunda pista en 20 ticks sin repetir la primera. Los formularios fueron simulados. No se grabó ni se confirmó la salida de audio del cliente. Informes en outputs/diagnostico-musica-0898-20261214 de la raíz. La preparación no modifica la partida, el export oficial ni 19152.
