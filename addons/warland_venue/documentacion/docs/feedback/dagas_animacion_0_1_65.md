# Dagas · animación 0.1.65

**R9 / 0.1.64: Falla visual [ind][PC]. R10 instalada en 0.1.65; cliente No probado.** El usuario pide centrarse en animaciones. Se conservan tamaño, agarre y poses de reposo; la revisión afecta al ataque.

## Qué se observa

El nuevo `Arma.mp4` dura 63,700074 s y se actualizó el 4/12/2026 a las 20:01:12. Contra el burro, 2–4 s, y al aire, 61,75–62,35 s, una daga queda de canto, la pareja se desplaza y baja fuera del encuadre antes de regresar. No es exclusivo de acertar a un mob. [Registro](../../evidencias/0.1.65/feedback.json).

La caché descargada contiene exactamente los tres recursos R9 de la 0.1.64. El cliente instalado 1.26.65.1 define el factor vanilla como `sin((1−attack_time)×180)`, equivalente al usado en R9. Esto corrige la incertidumbre documental anterior sobre esa fórmula; **no demuestra sincronización entre la fase pública y el render**. No hay medición de su frecuencia en el cliente. El ContentLog estaba desactivado y el log disponible es anterior al vídeo; no permite descartar errores Molang.

## Corrección R10

- Separa la compensación del padre FP y el gesto propio en dos clips con canales distintos. Los dos usan **la misma fase visual por fotograma**, iniciada/cancelada por el ataque nativo, siguiendo el mecanismo ya empleado por la guadaña. No hay otro reloj de combate.
- La duración del gesto se recibe de `DAGGERS_ATTACK_SECONDS`; no se repite una constante de 0,35 s en la fuente del reloj. Daño, cadencia, dash y sus scripts no cambian.
- Corte doble corto hacia dentro; preparación 20 %, corte 30 %, recuperación 50 %, izquierda retrasada el 6 % del ciclo. Se eleva la trayectoria del corte para que transcurra delante de la cámara, conservando el reposo exacto R9.
- TP añade un gesto de muñeca más reconocible en ambas dagas. Mantiene la posición de agarre y no sustituye el movimiento nativo de los brazos del jugador.
- Geometría, textura, UV, identificadores, formatos, tamaño, visibilidad y prioridad de la secundaria real conservados.

## Estudio y límites

La cámara del estudio es fija durante el ciclo, calibrada una sola vez contra el reposo del vídeo. Se incluyen el padre nativo y su traslación. El estudio anterior con autoencuadre servía para inspeccionar la forma, pero ocultaba las salidas de pantalla.

Se compararon fase continua y un escenario hipotético de siete actualizaciones públicas por ciclo (equivalentes a 20 Hz si el ciclo dura 0,35 s), frente a un padre continuo muestreado 60 veces por ciclo. En ese escenario, suavizar ambos clips reduce el recorrido espurio acumulado de las guardas de 1,86 a 0,83 / 0,69 unidades normalizadas de pantalla. El salto inicial máximo entre muestras **no mejora** en esa simulación; un desfase fijo de un tick continúa siendo un riesgo. El preview reproduce lentamente esas 60 muestras; no son 60 fps físicos del ciclo de 0,35 s. Estas cifras **no miden el cliente ni demuestran que su fase se publique a 20 Hz**. Se conserva la ganancia de compensación 0,70; no se cambia la fórmula del factor vanilla.

[Fuente y estudio R10](../../models_src/items/weapons/shadow_daggers/revision_10/README.md). El preview aproxima cámara/FOV; no reemplaza la siguiente prueba en Bedrock. R9 y la 0.1.64 permanecen inmutables como respaldo.

## Prueba única de animación

Reconectar y usar las dagas existentes, secundaria vacía. No hace falta repetir forja ni dash.

| Caso | Esperado | Resultado |
|---|---|---|
| FP reposo | Misma postura, tamaño y separación R9 | No probado |
| FP tres golpes al aire, uno por vez | Preparación, corte delante y regreso; sin perder ambas dagas por abajo ni oscilar de canto | No probado |
| FP golpes seguidos contra un mob | Gesto legible, misma cadencia; ninguna pose colgada | No probado |
| TP frontal y lateral | Ambas dagas participan sin mover sus puntos de agarre | No probado |
| Cambiar ítem o cámara a mitad | Recupera pose y visibilidad al volver | No probado |
| Secundaria ocupada / vacía | Respeta el objeto real y restaura la daga cosmética al vaciar | No probado |

Registrar Pasa / Falla / Rechazo conservador / No probado, dispositivo, cámara y FOV si se conoce. Sin declarar ningún hito Hecho. Pasiva de escudo, forja personal, recarga al reconectar de la primera pareja e Hito 0A siguen pendientes.

## Entrega técnica

629 pruebas pasan; 5 archivos cambiados y 177 idénticos a 0.1.64. 1939 protegidos intactos. Carga aislada y compartida sin errores nuevos. [Verificación](../../evidencias/0.1.65/entrega_verificada.json), [auditoría](../../evidencias/0.1.65/auditoria.md), [vídeo de estudio](../../evidencias/0.1.65/animacion_dagas_estudio.mp4). Animación en cliente No probado.
