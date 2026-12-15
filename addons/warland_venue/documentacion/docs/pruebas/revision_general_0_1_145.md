# Revisión de Warland Venue · 0.1.145

Estado **Por validar** en Bedrock con jugadores de PC y móvil. Los números de trabajo representan llamadas de scripts y pruebas con dobles de la API. No se midió el impacto en TPS ni en tiempo de cuadro.

## Revisión general

| Ruta | Antes → después | Condición |
|---|---:|---|
| Consulta global de jugadores del meteorito | 3 → 1 por tick | Cámara, recuperación de inventario y marca de caída leen los datos en el orden original y sin retener la lista entre ticks. |
| Inventario principal del tótem | 20 → 1 lecturas por jugador en 20 ticks | Jugador sin tótem. La mano secundaria y el inicio de agacharse conservan muestreo cada tick. |
| Salud para el tótem | 20 → 0 lecturas por jugador en 20 ticks | Jugador sin tótem. Quien lo lleva conserva las verificaciones al activarlo. |
| Bloques de Paso del Dosel | 3 → 0 comprobaciones por tick | Jugador inmóvil con el tótem en mano secundaria. En movimiento sin ralentización, dos lecturas cuando la muestra inferior cae en el mismo bloque. |
| Emisión del rugido | 15 → 13 callbacks | Las mismas 135 partículas y sus tiempos de salida. |
| Impulso Cinético | 60 → 0 lecturas de posición, montura y modo en 20 ticks | Jugador de pie y en reposo, sin salto armado o en curso. |
| Selección de la Guadaña y la Lanza | 7 → 1 lectura de posición por candidato durante la selección en el caso de barrido de tres blancos | El impacto conserva las verificaciones de protección y el orden por distancia. Las partículas todavía consultan la posición al emitirse. |
| Inventario de forja al preparar oferta | 74 → 37 lecturas de ranura | Forja de muestra de Guadaña, inventario de 36 ranuras. La comprobación de materiales de ensamblaje también reutiliza la lista. Tras confirmar el menú, la transacción vuelve a leer las ranuras antes de cobrar. |
| Atribución de flechas | Hasta 64 plazas ocupadas por flechas de criaturas → 0 con dueño ya identificado | Arco de Horizonte conserva la ventana para flechas cuyo dueño aún no se conoce. Arco y Sifón conservan la coincidencia única. |

El rugido completa su efecto aunque falle un sonido, una animación o un objetivo. La Guadaña continúa el barrido si se descarga un blanco. El Sifón continúa procesando las flechas restantes si se descarga una durante la atribución. El sonido ambiental del meteorito comparte su lista de oyentes con la estela y aísla errores de desconexión.

Los conteos del tótem, Impulso Cinético, Guadaña y forja se pueden repetir usando los dobles de `primordial_totem_adapter.test.js`, `kinetic_leap_adapter.test.js`, `equipment_adapter.test.js` y `forge_adapter.test.js`. La comparación usa los scripts compilados del 0.1.144 instalado y los del candidato. El conteo de meteorito corresponde a las llamadas de `Venue.tick` y sus tres rutinas de mantenimiento.

## Colosos

| Encuentro | Cambios que comprobar |
|---|---|
| Búho Áureo | Andanada hasta 32 bloques, antes 20. Vórtice a 9 bloques horizontales, 8 por debajo y 3 por encima. Picado contra objetivos a 7–22 bloques con zona de impacto de 4,5 bloques. |
| Coloso de Geoda | Pisada centrada en los pies además de su contacto frontal, hasta 6,06 bloques. El Desplome tiene en cuenta la altura del flanco. Techos y paredes detienen los proyectiles. |
| Ciempiés Astral | Mordida desde la cabeza hacia la punta, entre 5,4 y 6,6 bloques y hasta 2,1 de lado. La cola recorre el arco durante 12 ticks. |
| Crustáceo costero | Barrido hasta 4,1 bloques y Carga de salmuera hasta 8,5 bloques. |
| Gorila de la selva | Rota entre los ataques que pueden alcanzar al objetivo. La Carga comprueba contactos durante su trayectoria hasta el tick 40. |

## Una pasada con jugadores

Usar un sitio de pruebas despejado y comenzar con los eventos programados en el estado en que estaban. Restaurar el modo de juego original al terminar las pruebas de equipo.

| Caso | Acción | Resultado esperado |
|---|---|---|
| Tótem con dos jugadores | Entregar una muestra con `/give @s warland_meteor:primordial_totem`. Accionar Usar en mano principal y, una vez recargado, tocar Agacharse con el tótem en secundaria. Repetir con pared interpuesta. | «Preparando Rugido de la Espesura», rugido a los 15 ticks y recarga de 18 s desde el inicio. Aliado cercano con visión recibe Fuerza I y Velocidad I. Hostil frontal con visión recibe Lentitud IV y empuje. Pared y mascotas quedan excluidas. Mantener Agacharse no repite el gesto. |
| Paso del Dosel e Impulso Cinético | Cruzar telaraña o lodo con el tótem en secundaria. Equipar botas de ensayo de la Grieta, esprintar, saltar y medir una caída ordinaria después. | Se conserva el impulso al cruzar con movimiento. El salto especial conserva recarga y reducción de caída únicamente en la trayectoria del salto. |
| Guadaña y Arco | Golpear un blanco con dos hostiles cercanos en el cono. Disparar el Arco de Horizonte primero de pie y luego agachado, con flechas cercanas de un esqueleto. | Se conserva el orden de los dos impactos secundarios más cercanos. Solo el disparo agachado válido consume el desgaste de Anclaje. |
| Meteorito y forja | En la parcela autorizada, probar cámara y cancelación. Confirmar una oferta de muestra del Herrero, y repetir moviendo un material antes de confirmar. | Vuelve la cámara y la retirada concluye. La primera compra aplica el coste previsto una vez; la segunda detecta el cambio de inventario. |
| Alcance de colosos | Desde Desarrollo, usar el ensayo de ataques de cada coloso, uno a la vez. Un jugador observa el aviso mientras otro cruza el frente, el flanco o el arco. Para búho y geoda repetir con desnivel, techo o pared según el ataque. Limpiar entre encuentros. | El golpe coincide con el volumen de cada ataque de la tabla y se puede esquivar. Un contacto de barrido o andanada afecta una vez al mismo jugador. La retirada deja un único premio cuando corresponde. |
