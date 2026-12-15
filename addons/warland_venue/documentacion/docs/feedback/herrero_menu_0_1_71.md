# Herrero: flujo breve y menú único · 0.1.71

## Resultado recibido de 0.1.70

Usuario: «Ya hice todas las pruebas y todas pasan». Los seis casos individuales del guion se registran Pasa [ind], por reporte; se observa cliente PC en `Herrero.mp4` actualizado (151,5865 s). No se infiere móvil ni la prueba opcional de un segundo operador.

Revisión visual por fotogramas distribuidos por el vídeo: catálogo con iconos, pantalla de selección con un único hacha, Guadaña entregada (~88 s), aviso de materiales insuficientes (~112 s), confirmación y entrega de Dagas (~120–125 s), menú general al final. Las hojas de contacto están en `evidencias/0.1.71/`. No se atribuyen a la imagen comprobaciones invisibles de cantidades o persistencia; esas aceptaciones proceden del reporte.

## Cambio solicitado

- Una sola pieza válida: oferta → **una confirmación**. Sin ventana intermedia para seleccionar lo único que tienes.
- Varias piezas: oferta → elegir pieza → **una confirmación**. No se decide automáticamente qué arma gastar.
- Confirmación compacta: entregas, resultado, pieza/ranura, encantamientos y desgaste final. Dagas conserva una confirmación y no necesita pieza base.
- Desarrollo tiene un solo acceso **Herrero y campamento · Pruebas**: colocar, retirar, obtener/repetir muestras y volver. Retirado el botón del laboratorio; repetir un kit conserva su confirmación y comprobación de recibo.
- Arte, recetas, costes, selección de múltiples piezas y protección contra inventario cambiado permanecen. No se habilita aún equipo personal.

## Prueba del cambio, 30–60 segundos

Un jugador; no hace falta repetir el lote anterior.

| Orden | Acción y esperado | Resultado |
|---|---|---|
| 1 | Desarrollo: un solo menú de Herrero, con muestras y campamento juntos. Generar kit desde allí | No probado |
| 2 | Con una sola hacha de muestra, elegir Guadaña: abre directamente el resumen; cancelar conserva todo | No probado |
| 3 | Repetir y confirmar una vez: entrega Guadaña y cobra 3 Oscuridad | No probado |
| 4, solo si ya tienes varias piezas | Dos hachas: permite elegir cuál, luego una única confirmación | No probado |

Éxito literal: `[Venue] Forja completada: Guadaña del Vacío.`
Sin materiales: `[Venue] Faltan materiales de muestra para esta forja. No se ha cobrado nada.`
Si cambian: `[Venue] La pieza o los materiales cambiaron. Vuelve a revisar la forja. No se ha cobrado nada.`

Anotar dispositivo, objetos cercanos y Pasa/Falla/Rechazo conservador/No probado. La aceptación de 0.1.70 se conserva; esta modificación queda Por validar, no Hecho.

Para usar equipo personal: [trabajo pendiente y siguiente lote](../disenos/salida_forja_personal_A2.md).

## Vídeo posterior

Herrero.mp4 actualizado (133,650066 s): se observan menú único con muestras y entrega de Guadaña [ind][PC]. Sin afirmar los subcasos no visibles. Combustible/equipo sin marca se prueban a partir de [0.1.72](forja_personal_combustible_0_1_72.md); no se deducen de este vídeo.
