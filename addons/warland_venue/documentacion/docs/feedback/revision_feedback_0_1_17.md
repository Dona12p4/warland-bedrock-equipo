# Nocturno de 0.1.17 · aceptación e indicación de fractura

El usuario confirma que el resultado nocturno ya se ve bien y que percibe la limpieza más rápida; pide continuar con la fractura, especialmente por el segundo impacto. **Pasa según el usuario, limitado a la presentación y limpieza mostradas.** Se cierra la condición que impedía integrar la nueva forma. No se atribuye validación universal, móvil, inventario ni una mejora de FPS.

Fuente: `venue/evidencias/feedback nocturno.mp4`, 92,267 s; el menú muestra 0.1.17. Es un archivo nuevo, distinto de `feedback noche.mp4`. [Metadatos y SHA](../../evidencias/revision_feedback_0_1_17/auditoria/fuente_video.json).

- Primer impacto: meteor_108, aleatorio, relevo aproximado 42,733 s.
- Segundo: meteor_109, parcela fija sobre ladera, relevo aproximado 82,850 s. El cuerpo conserva un contorno regular y queda muy expuesto sobre el desnivel; la inspección cercana muestra cara inferior visible. No se infiere apoyo oculto a partir del vídeo.
- En los dos relevos examinados a 60 fps se conserva textura antes/después; no se reproduce la silueta negra uniforme observada en 0.1.16 en esos intervalos. El oscurecimiento posterior afecta también al entorno, coincidiendo con el retorno de cámara.
- Ambos eventos completan sin conflicto en el registro. Los recibos parciales de algunos grupos se concilian después; no implican fallo visual ni permiten afirmar atomicidad.

[Primer relevo](../../evidencias/revision_feedback_0_1_17/auditoria/primer_relevo_60fps.jpg), [segundo relevo](../../evidencias/revision_feedback_0_1_17/auditoria/segundo_relevo_60fps.jpg), [inspección del segundo](../../evidencias/revision_feedback_0_1_17/auditoria/segundo_inspeccion_86.png). Las tasas del contenedor no son FPS medidos del juego. No se deduce una comparación controlada de velocidad de limpieza entre terrenos distintos.

Continúa la [integración R8](../disenos/integracion_fractura_0_1_18.md): cuerpo ancho/quebrado, restos bajos sobre el relieve, 24 núcleos y mismas texturas. El apoyo se comprueba contra el mundo final proyectado, después del corredor. La aceptación de 0.1.17 no valida esa geometría nueva ni declara un hito Hecho.
