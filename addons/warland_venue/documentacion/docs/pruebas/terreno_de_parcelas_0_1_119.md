# Parcelas del herrero y la grieta · 0.1.119

## Lo que se ve en la 0.1.118

En `evidencias/previsualizar.mp4` el herrero muestra «Bloque ocupado en 113, 94, 408 (minecraft:grass_block)» a 0:30. La grieta rechaza el desnivel a 0:50. A 1:18 indica pizarra en superficie, a 1:54 mineral de hierro y a 2:10 ladrillos de pizarra profunda bajo tierra. A 2:34 aparece también la variante agrietada. El diagnóstico anterior consideraba protegido cualquier material ausente de la lista de esa zona. El claro del herrero exigía la misma altura en sus 49 columnas. La vista previa solo probaba el primer centro.

## Qué cambia

Ambas estructuras comparten con el meteorito el catálogo de terreno superficial y vegetación de una celda. La pizarra profunda, sus ladrillos enteros o agrietados y el mineral de hierro se admiten tanto en la superficie como en la inspección de la cámara. Bedrock no distingue quién colocó un ladrillo de pizarra. Una construcción de esos materiales dentro del volumen aceptado puede quedar cubierta durante la visita. La grieta conserva los dos respaldos para la retirada; los inventarios y las zonas excluidas siguen impidiendo usar la parcela afectada.

El herrero puede rebajar o rellenar un bloque por columna en su claro de 7 × 7 si hay apoyo firme. Guarda las posiciones ajustadas en el mismo diario que el mobiliario, incluidas las flores de una celda que deba retirar. Una depresión profunda, el agua o un contenedor pueden requerir otro centro. La grieta mantiene el límite de dos bloques de ajuste por columna y comprueba la salida.

**Previsualizar aquí** prueba primero el lugar hacia el que miras. Si falla, el herrero prueba hasta nueve centros en el sector delantero y la grieta hasta dieciséis a 24 y 40 bloques, alrededor del operador. Las marcas y las coordenadas corresponden a la parcela elegida. Si aparece un cofre dentro de esa parcela entre la vista y la confirmación, se cancela la colocación. Para elegir otra, vuelve a previsualizar.

## Recorrido único en cliente [ind]

| Paso | Acción de un operador en el Overworld | Resultado esperado | Resultado |
|---|---|---|---|
| 1 | En Desarrollo → Herrero y campamento, previsualizar junto a un escalón de césped con una flor. Confirmar y retirar. | Se marca el claro y aparece el herrero. Al retirar, vuelven el escalón y la flor si se ajustaron. | No probado |
| 2 | En Grietas del Vacío, previsualizar desde la zona de pizarra del vídeo. Confirmar y cerrar. | Se marca la parcela con su salida. La pizarra y el hierro admiten la apertura y se recuperan al cerrar. | No probado |
| 3 | Poner un cofre con un objeto en la primera parcela y repetir la vista. | Si hay otra parcela apta, las marcas se trasladan allí. El cofre conserva su contenido. | No probado |

Registrar Pasa / Falla / Rechazo conservador / No probado y, si falla, aviso literal, coordenadas y dispositivo. [Comprobaciones técnicas](../../evidencias/0.1.119/comprobaciones.log).
