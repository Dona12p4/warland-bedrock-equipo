# 0.1.18 · integración de la fractura sobre el relieve

Implementación de la dirección aprobada en [impacto agrupado y fractura](propuesta_impacto_agrupado_y_fractura.md). El usuario aporta `feedback nocturno.mp4` y acepta el resultado visual de 0.1.17 y la limpieza observada: «ya lo veo bien», «ya también se limpia más rápido el terreno». Pide continuar con la fractura, especialmente por el segundo impacto. Se cierra la condición del negro para el caso aceptado; no equivale a validación de todos los dispositivos o líquidos.

## Alcance

- Cuerpo ancho/fracturado R8 y fragmentos de corteza apoyados sobre el relieve; conserva texturas, 24 núcleos y estados de material por posición fuente. La entidad en vuelo conserva su trayectoria y corredor reales; cambia la masa que revela al terminar el impacto.
- Base adaptable de una celda y reubicación acotada de fragmentos dentro de la zona inspeccionada. La propuesta aprobada permite omitir/reubicar cuando no haya apoyo: en acantilados extremos puede haber menos fragmentos; no se cancela por ello ni se fabrican pilares.
- Cráter exterior mantiene radio 7/profundidad máxima 3 y protecciones. El apoyo de los fragmentos se comprueba tras proyectar el corredor; recolocar no añade excavación fuera de la aprobada.
- Planificación incremental: generadores puros con unidades acotadas y consumidor de hasta 256 pasos / 8 ms cooperativos por tick. Una unidad no se puede interrumpir a mitad; medir sus costes reales. No trasladar las 24.033 muestras exhaustivas de los ensayos al adaptador.
- R8 solo se calcula para nuevos planes. Registros existentes conservan sus celdas, orden, materiales y recuperación 1–5. Las tareas de planificación viven en memoria; la recarga en survey mantiene el rollback anterior. Sin menú de variantes ni esquemas nuevos.

## Comprobaciones

Caracterización de wrappers anteriores, 24 núcleos/material, apoyo posterior al corredor, líquidos, contenedores, cancelación de trabajos en curso, recuperación, presupuestos y salidas. Servidor aislado con candidato exacto antes de publicar. La revisión visual de fractura será un recorrido único nocturno/pendiente, aprovechando el guion existente. No repetir inventario/daño por esta forma.

Estado: **Por validar: publicada e instalada**. El estudio está en [integración R8](../../models_src/meteorito/revisiones/revision_08/integracion/README.md). La maqueta histórica se conserva como antecedente; la implementación activa está en el addon y sus resultados en la evidencia 0.1.18. Solo el usuario declara Hecho.
