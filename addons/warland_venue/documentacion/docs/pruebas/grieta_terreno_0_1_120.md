# La grieta en terreno mixto · 0.1.120

## Vídeo previsualizar de la 0.1.119

A 0:13 el operador ve «[Grieta] Sin parcela cercana. Primer motivo: bloques protegidos bajo tierra · minecraft:gray_wool en 120, -46, 403.» A 0:49 se repite en 100, -46, 392. El diagnóstico mostraba el primer descarte de la búsqueda, no los motivos de las otras quince parcelas. La vista sí marcó una parcela y salida alrededor de 0:33. Al final se lee «desnivel o huecos en la fisura». El herrero se ve colocado y retirado; el jugador informa que lo siente mejor.

## Colocación

La grieta sondea la superficie con una consulta vertical nativa de Bedrock. Tanto el portal como la cámara admiten materiales naturales, fabricados y bloques ordinarios de otros addons. Se comprueban los contenedores para conservar sus objetos, además de la ocupación, las exclusiones y una salida segura. El mismo inspector decide la vista previa, la confirmación, la apertura directa y la programada.

La huella puede acomodar hasta seis bloques de corte o relleno por columna. La cota se elige cerca del centro y se conserva el ajuste anterior para pendientes suaves. El respaldo amplía su altura si la ladera lo requiere. La plantilla sigue anclada a la cota del portal. Las sesiones anteriores usan sus límites de restauración originales.

## Evidencia técnica

En un BDS 1.26.70.3 aislado, con copia del respaldo del servidor de las 01:44, se verificó que las dos coordenadas del vídeo contenían lana gris. Con posición y dirección de operador simuladas, la inspección encontró las siguientes parcelas. Se empleó una mirada horizontal hacia +Z en las tres pruebas; la orientación exacta del cliente no quedó registrada.

| Origen del operador | Centro encontrado |
|---|---|
| 128, 93, 388 | 111, 94, 404 |
| 76, 92, 373 | 76, 92, 397 |
| 82, 99, 402 | 82, 92, 426 |

Se abrió la primera grieta sobre la cámara que incluía la lana del vídeo. Tras cerrar y arrancar el BDS se comprobó su recuperación. En otro mundo desechable se ensayaron una ladera con siete bloques de diferencia, lana morada en la superficie, lana gris bajo tierra y un cofre añadido durante la confirmación. [Registro](../../evidencias/0.1.120/comprobaciones.log).

## Vídeo previsualizar de la 0.1.120 [ind]

A 0:21 aparece «[Venue] Centro: 104, 93, 386 · Salida: 117, 93, 386.» A 0:34 se ven el contorno de la segunda parcela y la columna dorada, con centro en 91, 92, 387 y salida en 104, 93, 387. El jugador indica «ahora si funciona mejor». La grabación termina en el exterior. Dispositivo sin confirmar.

## Última comprobación en cliente [ind]

| Paso | Acción | Qué observar | Resultado en cliente |
|---|---|---|---|
| 1 | Cerca de 128, 93, 388, pulsa **Desarrollo → Grietas del Vacío → Previsualizar aquí**. | Aparece el contorno con el centro y la salida. La lana gris subterránea permite abrir la grieta. | Pasa para las dos vistas grabadas. La ubicación indicada en el guion queda pendiente. |
| 2 | Confirma, entra, regresa y elige **Cerrar y restaurar**. | La salida es transitable y se recupera el relieve. | No probado |

Ante un rechazo, anotar el mensaje literal, coordenadas y dispositivo.
