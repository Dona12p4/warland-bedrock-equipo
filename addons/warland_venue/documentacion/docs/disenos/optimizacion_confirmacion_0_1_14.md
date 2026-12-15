# Venue · confirmación de despeje · 0.1.14

[Feedback que lo motiva](../feedback/revision_feedback_caida_0_1_12.md) · [Ruta oficial](oficializacion_0_1_13.md)

El usuario solicita optimizar más la caída después de oficializar el meteorito. Cambio interno acotado, sin introducir otro selector de versiones: se conserva el contrato de la ruta oficial y su formato de diario.

Durante building y tras asentarse la entidad, `advanceConfirmedClear` confirma un prefijo de hasta 32 celdas por tick que ya tienen despeje confirmado y cuyo destino definitivo es ese mismo aire/líquido. Cada celda se relee; si cambió, se detiene y la conciliación normal resuelve el conflicto. No adopta ni escribe sobre bloques ajenos. Si hay una intención de escritura pendiente, deja actuar primero al recorrido normal.

Se mantiene el presupuesto compartido 96 y el máximo de ocho escrituras por tick. No se cambia orden de celdas, límite de cráter, mineral, guardias de apoyo/ocupantes, daño ni arte. El cursor adelantado y las marcas touched se confirman en el mismo diario incremental; no hay esquema nuevo. La ruta antigua y la fase falling no usan este avance.

Pruebas: límites y persistencia; barril aparecido después del despeje; ocupantes impidiendo sólidos; no adelantar caída/legacy/intención pendiente. Se reutilizan fixtures nativas de pendiente, copa amplia, agua y reinicio durante construcción, comparando volúmenes y registros con 0.1.12. El menor tiempo de cola no se presenta como mejor FPS ni como eliminación de las detenciones durante descenso. Percepción final Por validar.
