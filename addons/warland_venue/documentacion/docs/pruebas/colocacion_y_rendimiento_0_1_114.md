# 0.1.114 · Colocar el herrero y la grieta

**Por validar en cliente [ind].** En Desarrollo, el herrero manual busca primero donde miras, a siete bloques. Si falla, ensaya hasta ocho claros cercanos en la misma dirección. Corrige la altura hasta cuatro bloques hacia arriba o abajo. El puesto necesita un suelo firme y plano de 7 × 7 y tres bloques de altura libre. Las flores compatibles se registran para restaurarlas al retirar el puesto. La búsqueda programada sigue a 200–800 bloques del spawn y admite relieve y vegetación natural en el margen de 33 × 33.

La grieta prueba ocho parcelas a 24 bloques y, si hace falta, otras ocho a 40. Mide las 106 columnas de la fisura y elige una cota que permita recortar o rellenar hasta dos bloques por columna. Busca salida al este, oeste, sur o norte. Un contenedor en el volumen que se respaldaría, en superficie o bajo tierra, descarta esa parcela. Un rechazo total muestra las causas y su frecuencia.

## Qué se midió

| Operación | Resultado y alcance |
|---|---|
| Confirmar un libro con XP insuficiente | En BDS 1.26.70.3, 36 ranuras distintas en 0.1.113 y 2 en 0.1.114. El selector inicial recorre la mochila; al confirmar se cotejan de nuevo el libro, la pieza y sus firmas. También se ensayó recuperación tras interrumpir un cobro. |
| Inspeccionar el margen del herrero automático | Para un margen válido completo, 4 consultas nativas por franjas cubren las 6.534 posiciones. Antes se leían los bloques individualmente desde script. Es una reducción de llamadas entre script y motor. |
| Mantener el HUD de la lanza o guadaña | La prueba del adaptador cuenta una lectura de la ranura y una del reloj de recarga por jugador y actualización ordinaria. |
| Eventos inactivos | El santuario evita enumerar jugadores cuando no hay visita. El aura del coloso deja de enumerarlos cuando termina el recorrido y se han procesado las salidas pendientes. |

En un mundo BDS desechable se colocó un cofre con tres diamantes en el primer claro y se solicitó el puesto desde dos bloques por debajo. Se generó un único herrero en otro claro, se retiró y el cofre conservó los tres diamantes. La prueba de la grieta puso cofres en ambos volúmenes, comprobó su rechazo y abrió una parcela con relieve y la salida este bloqueada. Tras reiniciar, se recuperaron las cotas originales, el contenido del cofre exterior y el cupo de carga. Para la apertura se simuló la orden del operador. Pasaron 811 pruebas automáticas. La generación, los bloques, los inventarios y el reinicio usaron el motor estable. Quedan por medir los tiempos y TPS con jugadores conectados.

[Registro de colocación](../../evidencias/0.1.114/colocacion_bds.log) · [Antes y después de las lecturas](../../evidencias/0.1.114/libros_bds.log) · [Suite automática](../../evidencias/0.1.114/pruebas_node.log) · [Arranque y cotejo de los 438 archivos instalados](../../evidencias/0.1.114/servidor.log)

## Una sola pasada

Un operador en el Overworld. Abre `/warland_venue:menu` → Desarrollo. Usa el mismo sitio para los dos primeros pasos y retira el herrero antes de abrir la grieta.

| Orden | Acción | Qué observar | Resultado en cliente |
|---|---|---|---|
| 1 | En «Herrero y campamento», invoca el puesto mirando a un claro con flores desde un pequeño desnivel. Deja un cofre con un objeto a siete bloques delante y otro claro libre a un lado. | Llega «[Venue] Campamento colocado. Habla con el herrero para ver intercambios. Todos pueden usar sus materiales propios.» Comprueba que hay un solo aldeano y abre el cofre. | No probado |
| 2 | Pulsa «Retirar preview». | «[Venue] Campamento retirado. Se recuperaron sus posiciones; los cambios ajenos se conservan.» Vuelven las flores reemplazadas y conservas el objeto del cofre. | No probado |
| 3 | En «Grietas del Vacío», pulsa «Abrir grieta cerca de mí» mirando a una pendiente suave. Entra, vuelve a la plataforma y agáchate para salir. Pulsa «Cerrar y restaurar». | «[Grieta] Buscando una superficie despejada cerca de ti…», después «[Grieta] Abierta en X, Y, Z. Baja al centro de la fisura para entrar.» y «[Grieta] Grieta cerrada. Terreno restaurado.» Comprueba la salida y el relieve original. | No probado |

Si se agotan las alternativas de la grieta, el mensaje lleva la forma «Sin parcela despejada. Motivos: {motivos}. Prueba desde otra zona.» El campo entre llaves contiene motivos y recuentos. Para el herrero, el rechazo por terreno dice «[Venue] Hace falta un claro plano de 7 × 7 con 3 bloques de altura libres, fuera de zonas reservadas. Prueba mirando hacia otro claro.» Anota Pasa / Falla / Rechazo conservador / No probado, dispositivo, coordenadas, aviso literal y qué había cerca.
