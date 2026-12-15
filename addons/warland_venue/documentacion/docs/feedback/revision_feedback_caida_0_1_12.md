# Feedback caída · revisión de 0.1.12

[Inicio](../../README.md) · Vídeo original (`Feedback caida.mp4`, original no disponible en la carpeta actual) · [Fuente y huella](../../evidencias/0.1.12/feedback_caida/fuente.json)

Revisado el 02/12/2026 tras oficializar la ruta en 0.1.13. Duración 212,217 s; 1920×1080, tasa de archivo cercana a 60 fps. **No mide FPS del juego.** Muestreo completo cada 10 s y cada 0,5 s en 00:36–00:57 y 02:56–03:17. No se atribuyen escucha/transcripción de audio ni dispositivo/modelo concreto. El menú muestra Venue 0.1.12 y los eventos coinciden con meteor_95/96 del registro compartido.

## Qué confirma y qué falla

| Momento aproximado | Observación | Alcance |
|---|---|---|
| 00:24–00:39 | Primer inicio aleatorio y comprobación de un bosque/ladera; no aparecen los antiguos rechazos por madera/arena. | Esta ubicación concreta fue aceptada. No demuestra todos los materiales. |
| 00:39–00:43 | Fundido inicial, entidad presente al descubrir la cámara; el paisaje lejano se completa durante el descenso. | No hay confirmación de render del cliente por parte del servidor. |
| 00:44–00:49 | Se perciben pausas cerca de la copa y del suelo. | No es solo una espera final de cámara. |
| 00:49–00:55 | Impacto, formación progresiva y oscurecimiento parcial/transitorio de la entidad. | No se acredita la causa de render ni se da por resuelta. |
| Alrededor de 00:56 | Fundido de regreso y recuperación de la vista original. | La cámara sí vuelve. El tiempo mirando el cuerpo sigue siendo mejorable. |
| 01:24–02:08 | Acercamiento, vetas visibles y avisos de sello/herramienta. | No se acredita extracción de fragmentos: los núcleos todavía están sellados. Texturas pendientes del siguiente comentario del usuario. |
| 02:09–02:17 | Cancelación y retirada del primer meteorito. | El log confirma limpieza completa; cráter y destrucción permanecen. |
| 02:58–03:07 | Segundo impacto fijo, jugador en supervivencia, cámara de caída y golpe. | El usuario considera correcto el daño mostrado. |
| Alrededor de 03:07 | Salud baja y regreso inmediato al cuerpo del jugador. | Coincide con la salida de cámara por daño; no se interpreta como regreso normal anticipado. No se observa muerte. |

[Secuencia de la primera caída](../../evidencias/0.1.12/feedback_caida/caida_1.jpg) · [Segunda caída y daño](../../evidencias/0.1.12/feedback_caida/caida_2.jpg).

Avisos observados: «[EVENTO] Necesitas un pico de diamante o netherite.» y «[EVENTO] El núcleo sigue sellado. Se estabilizará en 145 s.», seguido de otros tiempos. Aviso de cancelación y limpieza en [registro literal](../../evidencias/0.1.12/feedback_caida/fases.log).

## Daño: aceptación delimitada

**Pasa según el usuario para el golpe mostrado.** El registro de meteor_96 indica supervivencia, dificultad Peaceful, distancia 8,3 bloques, daño 17,01 y salud `20 -> 2.989999771118164`; resistencia ninguna, aplicado=true, causa `fallingBlock`. La pantalla muestra la reducción de salud. No se extiende esta aceptación a todas las distancias, armaduras, letalidad, muerte/respawn, inventario ni PvP regional. No se asignan etiquetas de dispositivo no aportadas.

## Tiempos del servidor

| Evento | Sondeo → listo | Caída → impacto | Impacto → retirar entidad | Impacto → núcleo sellado |
|---|---:|---:|---:|---:|
| meteor_95, aleatorio | 12,801 s | 10,327 s | 5,853 s | 6,656 s |
| meteor_96, fijo | 12,341 s | 8,332 s | 4,905 s | 7,116 s |

Son diferencias entre marcas del log, no FPS/TPS ni duración exacta de la cámara del cliente. La fase caída incluye la preparación visual. El primer plan tiene 1.120 destinos; el segundo 1.114.

## Causa acotada y optimización

Hecho del código: la caída espera el despeje confirmado de obstáculos; esa espera explica detenciones deliberadas del reloj, pero no permite atribuirles todo tirón de cliente. Después del contacto, la cola vuelve a comprobar aire/líquido ya despejado en tandas de ocho, igual que si cada celda requiriera una escritura. El prefijo inicial se consumía durante el despeje; los grupos que aparecen después de una roca todavía ocupaban esas tandas.

La mejora 0.1.14 acelera solo esa confirmación repetida: relee hasta 32 celdas ya terminadas, sin escribir, usando el presupuesto compartido de 96. Mantiene ocho destinos de escritura como máximo, guardias de ocupantes/contenedores, orden persistido y conflicto ante cambios ajenos. No cambia daño, texturas, trayectoria ni tiempos de animación; no promete eliminar las pausas del descenso ni el oscurecimiento.

La [estimación previa](../../evidencias/0.1.12/feedback_caida/estimacion_cola.json) apuntó a 15–27 ticks nominales menos de cola en fixtures anteriores, excluyendo caída/asentamiento/fundido. Se contrasta con BDS del candidato, sin presentar la estimación como resultado. [Diseño de la optimización](../disenos/optimizacion_confirmacion_0_1_14.md).
