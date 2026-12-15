# «Nuevo sistema» · revisión de 0.1.18

Revisión técnica y visual del agente, **sin aprobación nueva del usuario ni hito Hecho**. Fuente: `venue/evidencias/Nuevo sistema.mp4`, 47,800 s, 1920×1080; [metadatos y SHA](../../evidencias/revision_feedback_0_1_18/lectura_root/fuente_video.json). Los 240 fps declarados en el contenedor no son una medida del juego. Se examinan fotogramas originales y secuencias a 5/10/60 fps, sin modificar exposición ni color. Audio no evaluado en esta revisión.

El chat identifica `meteor_112`, 502 destinos. El registro del mismo evento y la instalación lo vinculan a 0.1.18; no se deduce la versión solo del nombre del vídeo. Una caída nocturna en pared/ladera pronunciada, inspección de cerca y desde abajo. No hay secuencia de limpieza en este archivo. No se reconfirma dispositivo ni modo gráfico a partir de esta grabación.

## Observaciones

| Tramo aproximado | Observación | Alcance |
|---|---|---|
| Inicio–19 s | Espera de comprobación antes de la toma de caída. | El log mide 14,579 s desde survey a falling. No atribuir toda la duración inicial del clip al algoritmo. |
| 21–25 s | Descenso y estela visibles; se distingue el impacto sobre la ladera. | No mide fluidez/FPS ni audio. |
| 25,8–26,4 s | Se percibe cambio de contorno entre cuerpo de vuelo y masa final; el polvo no oculta completamente el relevo. | Defecto de continuidad visual identificado por el agente; no es una aprobación/rechazo aportado por el usuario. |
| 27–28 s | Fundido de pantalla completa y retorno a la vista del jugador; después se desplaza hacia el cuerpo. | No se queda retenida la cámara en esta muestra. El fundido completo es distinto de una entidad negra aislada. |
| 33–47 s | Corteza con textura, veta lila localizable y masa más irregular. Vista inferior: la roca sobresale de la pared como una repisa, con parte de la base expuesta. | Adaptación visual insuficiente para esta pendiente. No demuestra que toda la masa carezca de apoyo ni permite contar todos los fragmentos o los 24 núcleos. |

[Secuencia de caída](../../evidencias/revision_feedback_0_1_18/lectura_root/caida_5fps.jpg), [relevo y regreso](../../evidencias/revision_feedback_0_1_18/lectura_root/relevo_10fps.jpg), [detalle del relevo](../../evidencias/revision_feedback_0_1_18/lectura_root/relevo_60fps.jpg), [vista inferior a 47 s](../../evidencias/revision_feedback_0_1_18/lectura_root/inspeccion_47.png).

No se reproduce en los fotogramas inspeccionados una silueta negra uniforme independiente del entorno como la anterior incidencia. Esto no acredita cada fotograma del vídeo, todos los materiales o todos los clientes. La aceptación nocturna anterior conserva su alcance.

Avisos legibles:

- «[EVENTO] Un fragmento celeste ha impactado en el Overworld cerca de X: -153, Z: 290. Las coordenadas son aproximadas.»
- «[EVENTO] El núcleo sigue sellado. Se estabilizará en 167 s.»
- «[EVENTO] Necesitas un pico de diamante o netherite.»

Se observa respuesta al intentar interactuar/minar; no acredita extracción, recompensas ni inventario.

## Causa comprobable y límite

`addon/src/events/meteor/FracturedScenePlan.ts` conserva las 270 celdas de la masa fuente. Solo puede prolongar su base una celda y exige al menos un apoyo real de la masa, incluso después del corredor. Los fragmentos laterales tienen una condición más estricta: todas sus columnas basales deben apoyarse. Por tanto, un voladizo de la masa principal puede cumplir las comprobaciones automáticas actuales y seguir pareciendo mal asentado. No es evidencia de corrupción del plan.

Los recursos de vuelo se conservaron deliberadamente en 0.1.18, mientras cambió la masa final: la diferencia de contorno tiene una causa de diseño conocida. La duración y visibilidad exactas del salto dependen del cliente; no se atribuyen a red sin medición.

## Recomendación

Priorizar el asentamiento de la masa principal en pendientes fuertes: ajustar su ubicación/forma al terreno observado conservando 24 núcleos y materiales, sin construir pilares ni aplanar el paisaje. Después, sincronizar la presentación de la fractura con el contacto y el relevo, con polvo breve que oculte el cambio real. Son propuestas de corrección; esta revisión no cambia geometría, código, versión ni paquete.

Limpieza de este evento, minado completo, daño/inventario y móvil: **No probado en el vídeo**. Los eventos anteriores que aparecen en el log son evidencia independiente y no se adjudican a este clip. [Registro del servidor](../../evidencias/revision_feedback_0_1_18/auditoria/registro_servidor_2033_2045.log).

## Decisión posterior del usuario

Aprobada la recomendación: ajustar ubicación/recorte de la masa en pendientes, conservar 24 núcleos sin pilares y sincronizar polvo breve en contacto/relevo. Implementación prevista en [0.1.19](../disenos/correcciones_asentamiento_0_1_19.md). Esta aprobación autoriza el cambio; no valida la forma anterior ni declara cerrado el apartado visual. Tras instalar se hará una sola prueba de caída en pendiente, minado de núcleo y limpieza.
