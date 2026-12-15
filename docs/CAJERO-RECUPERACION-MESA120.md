# Cajero de WARLAND · revisión de operaciones

Documento del laboratorio 120s. No modifica saldos, objetos ni datos de jugadores.

## Si una operación se interrumpe

1. Cierra la interfaz y vuelve al cajero donde se hizo la operación. Deja espacio en el inventario. El cajero reintenta una entrega sin iniciar, recupera una devolución o comprueba un recibo existente.
2. Si el juego conserva el aviso de revisión, guarda el código de operación. No repitas el pago. Pide a un administrador consultar **/warland:cajerorevision**. El comando solo informa y debe ejecutarse al estar el jugador en línea para detectar diferencias con su último recibo.
3. Si no hay código o el diario no está disponible, guarda el aviso y la hora. No rompas el cajero, no retires su contenido ni borres etiquetas.

## Riesgo de pagar dos veces

**Las monedas de una caja antigua congelada pueden estar ya acreditadas en el saldo. Una devolución manual podría duplicarlas.** Mantén la custodia incluso si queda solo parte de la pila. El comando de administración es de consulta. No desbloquea, paga, extrae ni borra fondos. Para conocer el estado de una sesión, contrasta el código con el asiento y el recibo personal. Conserva la partida completa antes de cualquier comprobación fuera del juego.

## Qué debe comprobar administración

| Señal | Comprobación | Conducta |
| --- | --- | --- |
| Entrega sin iniciar | El débito o conversión tiene recibo auténtico. El jugador aún conserva el billete original si era una conversión. | Dejar espacio y volver. Se recalculan las ranuras libres antes de entregar. |
| Pago en curso | Hay constancia de inicio, pero falta el acuse del jugador. | Conservar el caso. Ver una pila de igual tamaño o una casilla vacía no demuestra nada. |
| Recibo distinto al del mundo | El último pago conocido y el comprobante del jugador divergen. | Aislar la cuenta y comprobar si se restauraron datos de épocas distintas. No copiar la marca a mano. |
| Consignación interrumpida | Comprobar el titular, la custodia privada, el recibo y si los objetos ya se retiraron del contenedor público. | Un abono probado permite finalizar la custodia. Un aborto confirmado permite devolver los objetos. |
| Operación antigua | Comprobar la titularidad y si hay pruebas independientes de la entrega previa. | Conservar los fondos y los objetos mientras falte evidencia. Una consignación antigua completamente vacía conserva el caso y libera el terminal al cerrar. Si quedan objetos en conflicto, mantenerlos bajo custodia. |
| Diario ilegible | Comprobar si hay un resguardo que identifique la cuenta y la caja. | Aislar lo identificado. Si la identidad es desconocida la recuperación automática se detiene. |

## Nuevos avisos de resguardo

- **Resguardo sin cargar.** Una caja de devolución puede estar en un chunk descargado. El aviso conserva el identificador para volver a buscarla. Una devolución ordinaria ausente permite seguir usando el cajero cuando no existe otra retención. No se generan objetos sustitutos. Si el aviso sigue al volver al lugar, informar al administrador.
- **Resguardo en revisión.** Se encontró una caja sin referencia válida o un contenido que podría corresponder a un depósito ya abonado. No se entregan los objetos automáticamente. El administrador debe contrastar el resguardo con los asientos y verificar el titular en una copia cerrada.
- **Registro en revisión.** Una consignación anterior puede carecer de prueba de cobro incluso si la caja ya quedó vacía. Conservar el código para comprobar la cuenta. Los demás usuarios pueden utilizar el terminal liberado.

Una caja que no está cargada y tampoco figura en los registros persistentes no se puede identificar hasta cargar su zona. Una desconexión no acredita destrucción. La restauración deliberada de datos desiguales se simula en laboratorio y no demuestra el orden de guardado de todos los dispositivos.

## Comprobación manual con respaldo

Antes de cualquier intervención futura, guardar y cerrar el mundo, respaldarlo completo y verificar la copia. Ensayar exclusivamente en una copia desechable. Para cada código cotejar el registro de operación, la reserva, el asiento de la cuenta, el último comprobante personal y el inventario de custodia. Evitar copiar al informe público nombres, identificadores o inventarios reales. Si el jugador tiene un recibo posterior al mundo, el código por sí solo podría coincidir con otra operación. Comparar también cuenta, fecha, cantidad, tipo y asiento.

Una operación retenida puede terminar de manera automática si vuelven a coincidir los datos auténticos. Para una restauración confirmada, comprobar en el laboratorio una copia coherente de la misma fecha, el total de saldo más objetos y la ausencia de un segundo pago tras dos reconexiones. Si no hay prueba suficiente, mantener la retención y escalar para conciliación individual. Nunca forzar la entrega o borrar la operación para despejar el aviso. Una restauración o compensación que afecte al progreso requiere una decisión aparte. Este estudio no incluye un comando para generar WC.

## Antes de actualizar un mundo antiguo

Inventariar las operaciones pendientes en una copia cerrada. Contar retiros o conversiones antiguos sin prueba de entrega, consignaciones en cajas públicas y reservas sin identificador. Probar la migración en una copia, con las pruebas del cajero y los dos reingresos. La partida oficial no se abrió para este estudio y su inventario de casos antiguos se desconoce.

## Límites

El contraste de marcas detecta diferencias entre el diario y el último recibo. Una pérdida de inventario con marcas idénticas no es observable con este método. Los ensayos de interrupciones y restauraciones parciales son simulados. No se ha cortado la alimentación de un dispositivo ni probado la interfaz táctil.


## Cómo se identifica una cuenta en 120p

Cada operación nueva conserva su reserva original hasta que se registra el titular del cierre. El índice privado agrupa hasta 64 operaciones por página en las propiedades `warland:cash_closed_*`. Si falla una escritura se conserva la reserva anterior. Si la operación se vuelve ilegible y se puede identificar una cuenta por esas referencias, la retención se limita a esa cuenta. **El índice acredita a quién consultar. Por sí solo nunca autoriza un pago.**

Una operación histórica sin referencias de titular puede requerir detener la recuperación general. Una copia antigua tampoco incluye necesariamente el índice nuevo. Conserva los datos y compara respaldos coherentes antes de elegir una resolución. No inventes un titular ni crees un comprobante nuevo.

Si se cierra el panel y se vuelve a abrir enseguida, la nueva apertura válida cancela el cierre anterior. Cierra otra vez y espera la devolución antes de salir. En caso de interrupción sigue el procedimiento de arriba.

## Si se recargan los scripts al cerrar

Espera a que el juego procese la devolución. Una marca de cierre guardada permite recuperarla aunque se pierda el temporizador. Volver a abrir la caja con una reserva válida cancela esa marca. Si tampoco se pudo guardar el cierre, aléjate más de ocho bloques con el cajero cargado y vuelve. No repitas la operación para intentar liberarlo.

Si al arrancar se encuentra una reserva válida de una operación terminada, se vuelve a intentar guardar el titular sin ejecutar el pago. Cuando hay dos registros dañados y ya no es posible determinar el titular, la recuperación se detiene. El administrador debe conservar los datos y seguir la comprobación con respaldo.
