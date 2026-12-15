# «caida feedback» · revisión de 0.1.19

Revisión del agente solicitada por el usuario. **No constituye aprobación visual ni hito Hecho.** No cambia código, recursos, versión, paquete ni configuración del servidor.

Fuente: `venue/evidencias/caida feedback.mp4`, 90,667 s, 1920×1080. [Metadatos y SHA-256](../../evidencias/revision_feedback_0_1_19/fuente_video.json). Muestreo general y fotogramas originales, detalle del relevo a 20 fps; sin modificar exposición/color. Los fps del archivo no miden el rendimiento del juego. Audio no evaluado. Dispositivo y modo gráfico de esta grabación no reconfirmados.

El menú muestra 0.1.19 y el chat identifica `meteor_113`, 258 destinos; el [registro del servidor](../../evidencias/revision_feedback_0_1_19/registro_servidor.log) coincide. Parcela81,131,468, distinta de la anterior21,112,315: no es una comparación del mismo terreno. Se observa vuelo del jugador y ausencia de barras de salud/hambre, consistente con creativo; esta muestra no prueba supervivencia, daño o custodia.

## Observaciones

| Tiempo aproximado | Hecho observado | Evaluación y límite |
|---|---|---|
| 28–44 s | Comprobación del terreno antes de iniciar la caída. | El servidor mide15,120 s desde survey a falling. La espera sigue siendo perceptible; no es congelación demostrada del cliente. |
| 45–50 s | Descenso y estela visibles, cámara sigue el cuerpo hasta el contacto. | No se observa corte anticipado por tiempo en este caso. No acredita FPS. |
| 50 s | Fogonazo lila alrededor del cuerpo; se distinguen grandes planos rectangulares de partículas. | Detalle visual a pulir: las láminas resultan más evidentes que una nube de polvo. No se atribuye a una partícula concreta sin aislar los emisores. |
| 51,60–51,65 s | El cuerpo alto/voluminoso da paso a una masa más baja y recortada. | **Falla visual observada por el agente:** el polvo no oculta el salto de contorno. No es una ausencia total de partículas. |
| 52–54 s | Fundido y retorno a primera persona, seguido de desplazamiento libre. | Cámara devuelta en esta muestra. El fundido de pantalla no es la incidencia anterior de entidad negra. |
| 59–68 s | Inspección de corteza, vetas y base contra el relieve. | Mejor asentamiento en la pendiente mostrada; no aparece la repisa larga anterior ni pilares de relleno. La cara lateral sigue siendo abrupta/plana, pero no demuestra un cuerpo sin apoyo. No permite contar24núcleos. |
| 69–80 s | Intentos con mano y pico; avisos de herramienta y sello todavía activo. | **Rechazo conservador esperado** antes de abrir. Extracción/entrega de fragmento: **No probado**. ReducidoOFF deja sello de3min, por eso no se abre durante este clip. |
| 83–90 s | Solicita cancelar; retirada progresiva de abajo hacia arriba y mensaje final. | Hay roca temporalmente suspendida durante la limpieza; desaparece antes de terminar. No se observa cuerpo residual en la vista final. Permanece el cráter aprobado. Volumen completo e inventario no se acreditan mediante esa vista. |

Capturas: [contacto50s](../../evidencias/revision_feedback_0_1_19/frame_50.png), [relevo20fps](../../evidencias/revision_feedback_0_1_19/relevo_20fps.jpg), [base66s](../../evidencias/revision_feedback_0_1_19/frame_66.png), [retirada87s](../../evidencias/revision_feedback_0_1_19/frame_87.png), [final89,5s](../../evidencias/revision_feedback_0_1_19/frame_89_5.png). No se identifica la silueta negra uniforme anterior en los fotogramas inspeccionados; no se cierra universalmente iluminación/materiales.

## Tiempos del servidor

- Preparación:15,120s; caída hasta building:5,051s.
- Building→inicio del relevo:1,508s; relevo→sealed:0,346s.
- Tres grupos de despeje:13,22y16ms; llamadas fill:8,2y1ms. En estos tres no aparece el pico de1,253s del ensayo anterior; eso no descarta intermitencia.
- Cancelación21:57:48,666→limpieza terminada21:57:52,218: **3,552s**.

Estos tiempos son registros de servidor, no latencia de red ni medidas de FPS. El clip no demuestra pérdida de inventario, extracción de mineral ni validación regional dePvP.

Avisos legibles:

- «[EVENTO] Necesitas un pico de diamante o netherite.»
- «[EVENTO] El núcleo sigue sellado. Se estabilizará en 161 s.» El contador varía en intentos sucesivos.
- «[Venue] Cancelación solicitada. La retirada continúa aunque haya jugadores cerca.»
- «[Venue] Limpieza terminada. Se retiró el meteorito; el cráter y la destrucción del impacto permanecen.»

## Recomendación

Conservar por ahora el asentamiento y concentrar el ajuste visual en **cubrir el contorno justo al ocultar la entidad**, revisando posición/distribución/opacidad del polvo y los planos lilas del contacto antes de aumentar duración o cantidad. No prolongar la cámara ni rediseñar otra vez la masa como primera medida. Es una recomendación, no una nueva implementación.

El requisito de minado queda pendiente: en el siguiente recorrido, Duración reducidaON antes de iniciar permite abrir a los10s; el clip actual no demuestra fallo de minado. Tras la decisión visual del usuario y la extracción real, continúa custodia/inventario yPvPregional(Hito0A). No se exige repetir aquí todos los lotes anteriores.
