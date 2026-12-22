# Prevención de ciudades del End en el Vacío

Versión 0.8.114 de trabajo. Continúa la revisión de [siluetas y arquitectura](SILUETAS-VACIO-08112.md). La instalación queda pendiente de orden, integración con el resto de entregas aprobadas y respaldo cerrado.

## Por qué se conserva el generador nativo

En una copia cerrada con Bedrock 1.26.70.3, probar la generación vacía directamente en la definición de la dimensión End dejó sin terreno tanto el End como la muestra del Nether. En el control, la misma zona del Nether sí tenía netherrack, basalto o roca madre. El paquete de entrega mantiene las definiciones originales y comprueba también el Overworld.

## Comportamiento

- El recorrido normal revisa primero el chunk del visitante y los tres anillos siguientes aun cuando la cola de construcción esté llena. La inspección habitual sigue cubriendo el resto de chunks procesados.
- Al terminar o adoptar terreno se programa una segunda revisión durante las siguientes observaciones. La marca de inspección caduca. Cuando se vuelve a observar de cerca una zona tras una ausencia, se adelanta la revisión.
- Los chunks con arquitectura confirmada se vuelven a revisar tras 10 a 19 ticks mientras estén en uso. Los demás pasan a 400–479 ticks después de la comprobación inicial y su confirmación. Estos valores indican cuándo se permite volver a revisar. El tiempo efectivo depende de la carga y del turno en la cola.
- Se comparten las peticiones de los visitantes. La cola admite hasta 64 chunks y el trabajo cooperativo limita a cuatro las inspecciones nuevas por turno. No se solicitan tickets de carga ni se recorre la dimensión completa.
- En una columna nativa se retira la arquitectura dejando espacio para la generación. En una ya convertida se sigue la altura del paisaje local. Si el generador toma la columna, la reparación se interrumpe y vuelve a ser elegible.
- Los bloques de la paleta colocados por los jugadores se registran aun si la etiqueta de la ciudad tarda en aparecer. Se mantienen las exclusiones de cofres y bloques anegados. Sigue siendo posible confundir una construcción antigua de materiales idénticos dentro de la misma ciudad. Bedrock puede mostrar brevemente una parte antes de que el script la retire.

## Pruebas reproducibles

Con una copia de laboratorio de la semilla anterior a la visita, activar por separado `WARLAND_CITYGUARD_PROBE=1` y `WARLAND_ENDCITY_PROBE=1` al ejecutar `tools/verify_unified_native.py --menu-probe` con `--closed-world`. La primera prueba usa el punto de entrada de la exploración con ubicación simulada en 129, 70, −1919. Se repone la arquitectura conservando las marcas existentes, se vuelve a introducir el puente con el observador inmóvil y se simula un regreso. La segunda prueba comprueba generación, adopción y conservación de controles en los ocho chunks. El ensayo de servidor no mide la imagen en el cliente ni el rendimiento móvil.

## Resultado en la copia

Se detectaron 3.518 bloques de arquitectura y dos cofres en ocho chunks. En la primera aproximación la comprobación encontró cero restos a los 30 ticks. Al reponer la ciudad después de convertir las columnas, a los 30 ticks permanecía solo el bloque marcado como edición de jugador. Los dos cofres siguieron en su lugar. Al volver a colocar el puente con el visitante quieto, la primera implementación tardó 370 ticks en encontrarlo y la priorizada tardó 10. La prueba de regreso también lo retiró a los 10 ticks. Se muestreó cada 10 ticks. Los plazos son observaciones de la prueba, no garantías de tiempo real.

La retirada de la zona temporal de la prueba produjo un aviso de reintento del chunk vecino 9, −123 tras la última comprobación. El proceso de laboratorio terminó correctamente.
