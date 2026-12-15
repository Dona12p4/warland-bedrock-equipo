# Feedback 0.1.14 · caída, ocupantes y audio

> Nota posterior (02/12): el usuario reemplazó `feedback noche.mp4` por una grabación de 0.1.16. Este informe conserva el análisis del archivo histórico; el [nuevo nocturno](revision_feedback_0_1_16.md) tiene otra huella y duración.

Revisado el 02/12/2026. [Fuentes y SHA-256](../../evidencias/0.1.15/feedback/fuentes.json), [vista general](../../evidencias/0.1.15/feedback/general.jpg), [noche](../../evidencias/0.1.15/feedback/noche.jpg), [registros](../../evidencias/0.1.15/servidor_previo.log).

`Feedback.mp4` dura 158,467 s; `feedback noche.mp4`, 31,700 s. Muestreo completo y detalle a 1 fotograma/s en 01:31–01:48 y 02:15–02:32 del primero. Los tiempos impresos en las dos láminas detalladas son relativos a esos inicios. Las tasas 120/240 del archivo no acreditan FPS del juego. Dispositivo/modelo y cliente exactos no aportados; no se asignan etiquetas humanas.

## Hechos observados

- La primera caída aleatoria tiene espera durante descenso y relevo; el jugador permanece lejos y la cámara vuelve. El usuario informa silencio lejano; no se acredita escucha directa a partir de las láminas.
- En 01:43 aproximadamente, meteor_98 desaparece durante descenso y vuelve la vista del jugador. Aviso literal: «[Venue] Excavación detenida: el terreno cambió. Recuperación pendiente.»
- En 02:25 aproximadamente, meteor_99 llega al jugador y baja su salud; después aparece el mismo aviso. No se ve muerte. La proximidad coincide con el fallo, pero no demuestra que lo cause.
- El vídeo nocturno muestra meteor_100: la caída completa, hay daño, la cámara vuelve y quedan bloques. No permite concluir que toda combinación de armadura/inventario sea segura.

## Correlación con servidor

| Evento | Evidencia literal / tiempos | Conclusión |
|---|---|---|
| meteor_97 | falling 17:06:16.367; building 17:06:24.548; relevo 17:06:28.008; sealed 17:06:30.525 | 8,181 s de caída y 3,460 s adicionales hasta relevo. Medida de log, no cámara/FPS. |
| meteor_98 | 17:07:20.899: `Celda modificada antes del despeje: 66,91,381 (minecraft:grass_block)` | Conflicto de permutación del terreno; no registro de rechazo por jugador. |
| meteor_99 | Golpe 17,33 a 8,2 bloques, Survival/Peaceful, salud 20→2,6700000762939453, aplicado=true. Después: `Celda modificada: 68,91,389` | El daño sí ocurrió; la formación quedó interrumpida por conciliación. El material actual de esta segunda celda no se registraba. |
| meteor_100 | Golpe 8,87 a 12,7 bloques, salud 20→11,130000114440918. sealed 17:13:40.386 | Impacto y formación completados en este ejemplo. |

## Diagnóstico y límites

El código cortaba el audio exactamente a 160 bloques y detenía los impulsos de retirada después de tres intentos por jugador. Ambos son hechos de código. La conversión natural entre tierra y césped es una causa compatible con el primer conflicto; faltan la permutación anterior y el motivo exacto del segundo para atribuir todos los errores a ella. La corrección admite únicamente ese cambio sin datos, incluyendo `dirt_type=normal` observado en la sonda nativa, con registro previo, y añade tipo esperado/actual al aviso diagnóstico futuro.

También se identificó una espera potencial por retirar apoyo inseguro antes de aplicar el golpe final. Se conserva el apoyo mientras un jugador lo ocupa, pero se lo impulsa físicamente y la espera de ocupación ya no provoca cancelación automática. No se anticipa daño global ni se sustituye el empuje por teletransporte.

**Estado de las correcciones: Por validar.** «De resto todo bien» se conserva como apreciación general del usuario; no se convierte en aprobación del ensayo de muerte/inventario, móvil o convivencia durante un partido.
