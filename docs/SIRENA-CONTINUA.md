# Sirena de resonancia

La alarma conserva el bloque `warland:alarma`, su diseño y su receta. Al activarse con redstone suena el contacto de arranque junto al bloque. El motor continúa en un bucle de 36 segundos con tres subidas y bajadas de tono. Al retirar la señal o romper el bloque, solo se desvanece el motor durante 0,26 segundos. Se retiraron el evento de apagado y el archivo `corte.ogg`.

## Alcance

El motor se reproduce para cada jugador dentro de la misma dimensión, incluso si llega después. Tiene volumen pleno hasta 8 bloques y desciende hasta quedar en silencio a 192 bloques de distancia, equivalentes a 12 chunks. La distancia se calcula desde la sirena, aunque el sonido continuo se reproduce sin dirección estéreo. El contacto de arranque es espacial. El volumen de bloques del cliente sigue controlando la mezcla.

Cada cinco ticks se actualizan los oyentes próximos mediante una cuadrícula. Para que el alcance supere la distancia de simulación, el mundo recuerda las coordenadas de las alarmas activas, sin mantener chunks cargados. Si la zona sale de la simulación, se conserva el último estado conocido hasta que vuelva a cargarse. Los oyentes que cambian de dimensión, se desconectan o reaparecen liberan el sonido anterior.

## Audio

La onda sigue el movimiento de tono de [Civil-defense-siren-waver.ogg](https://commons.wikimedia.org/wiki/File:Civil-defense-siren-waver.ogg) de Techtonic, de dominio público. La versión grave reconstruye el motor siguiendo sus armónicos y elimina el ambiente de la grabación. La demostración dura 45 segundos, incluye la unión del bucle a los 36 segundos y termina con el desvanecimiento. La pista del juego reproduce el motor con la opción de bucle de [PlayerSoundOptions](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/playersoundoptions?view=minecraft-bedrock-stable) y conserva la referencia [SoundInstance](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/soundinstance?view=minecraft-bedrock-experimental) por sirena y oyente.

## Comprobación

- `python tools/build_siren_audio.py --download --preview .local/sirena/ejemplo.mp3` valida la huella de la fuente, prepara los dos OGG y comprueba la unión. La opción `--natural` guarda una variante de estudio aparte.
- `node --test tests/siren.test.mjs` prueba una hora simulada, altas y bajas de jugadores, dos alarmas independientes, un reinicio rápido, el radio y la recuperación de un bloque descargado.
- La prueba de menú en Bedrock comprueba el encendido, el mismo identificador del motor al acercarse y tras un ciclo completo, el límite de alcance, la retirada de redstone y la destrucción del bloque. El servidor permite verificar esos eventos. La escucha en un cliente requiere una comprobación aparte.

La revisión parte de la Bitácora 0.8.35. Para actualizar desde ese paquete, retirar el único archivo obsoleto mediante la lista de huellas `retired.json` validada por el instalador. Conservar los datos del mundo y del jugador.
