# Cofre nativo en la copia de pruebas

**Piloto suspendido hasta nuevo aviso.** Su servicio está detenido. El servidor habitual sigue usando el cofre de la 0.1.107.

Durante el ensayo, la copia «Warland Cofre Beta» aceptaba la misma lista de jugadores y usa el puerto **19142**. Parte del respaldo de las 22:46 del 10 de diciembre de 2026. El servidor habitual usa 19132. La copia tiene Sports 1.10.50 y un BP de laboratorio construido sobre Venue 0.1.107. El módulo experimental del cofre reemplaza la ventana de botín únicamente en esta copia.

Para probar sin hacer las oleadas, coloca un cofre simple vacío, míralo y ejecuta `/scriptevent warland_venue:cofre_prueba`. A partir de ese momento, tocar el bloque abre 27 casillas personales. El comando requiere operador; los miembros pueden interactuar con ese cofre después. También funciona al tocar los dos cofres ocultos o el cofre de victoria durante la visita. Este último conserva sus 30 segundos. Usa el cofre de práctica para comprobar reconexión y reinicio sin ese plazo.

Los objetos tienen un respaldo en barriles privados de un chunk reservado en esta copia. El ensayo conserva las reservas de las visitas para inspección. La política de devolución de objetos propios que se dejen en un cofre de evento al terminar el plazo queda pendiente para un despliegue permanente.

En BDS 1.26.70.3 dos jugadores de GameTest interactuaron con el mismo bloque y Bedrock aceptó las dos aperturas. Se comprobó la independencia de los inventarios; se ejercitó la escritura del estado final con pilas nativas y, tras reiniciar el proceso, persistieron el hueco retirado y un objeto depositado con nombre. Falta comprobar en dispositivo el gesto de arrastrar, el cursor al cerrar y la reconexión de una misma cuenta. [Registro](prueba_bds.log).

La prueba se reproduce con `python probar_copia.py RUTA_AL_RESPALDO/world`. Crea un servidor temporal. El script de preparación exige un directorio de destino nuevo y un respaldo de la integración. El servicio local de la copia se llama `warland-venue-cofre-beta.service`.
