# Aparición de Colosos · revisión de 0.1.165

Estado **Propuesta**. Revisión del 13 de diciembre de 2026. Sin cambios de comportamiento. Neon revisó por separado los extractos de aparición, agenda y movimiento.

## Qué falla

En [Colossi.ts](../../addon/src/bedrock/Colossi.ts), el Gorila usa manualSite tanto en prueba como en el recorrido programado. [summonSites](../../addon/src/core/ColossusSummon.ts) prueba ocho direcciones a 12, 24 y 40 bloques. Girar el cuerpo no cambia el centro. En la orientación cardinal, la comprobación del Gorila abarca 25 columnas. Basta que una falle para descartar el sitio.

Prueba en memoria de manualGround compilado con columnas sintéticas de tierra, aire y el bloque indicado. Alturas relativas a la tierra. No reproduce un mundo concreto.

| Bloque superior | Resultado |
|---|---|
| Hojas a 5 | Obstáculo |
| Hojas a 7 o 23 | Acepta |
| Hojas a 24 o 30 | Suelo no apto |
| Liana, bambú o tronco a 1, por separado | Suelo no apto |
| Cofre a 1 | Protección |

El límite de 24 lecturas incluye el bloque superior. Las hojas se ignoran al bajar pero bloquean cualquiera de los seis bloques de despeje. La altura declarada para el cuerpo es 3,8. La marcha vuelve a usar bodyProbe. La [agenda](../../addon/src/core/EventSchedule.ts) y el inicio automático exigen el identificador exacto de selva. En la simulación jungle selecciona Gorila y bamboo_jungle no. La entrada manual omite el filtro de bioma.

Geoda y Ciempiés comparten el muestreo manual. En automático exigen además un claro de 9 × 9 y comprueban un corredor recto de 900 bloques. El Búho busca cornisas en los 24 puntos. El Crustáceo ya usa una cuadrícula cada tres bloques con varios ángulos y verifica el desembarco.

## Lote recomendado

1. Conservar los puntos rápidos. Cuando fallen, buscar centros intermedios en los chunks disponibles, ordenar por distancia y salida útil, limitar lecturas por tick y reutilizar columnas dentro del mismo sondeo. Revalidar tras cargar.
2. Compartir la lectura entre aparición y movimiento. Ampliar el descenso bajo copas con presupuesto acotado. Distinguir lianas de troncos y bambú sólido. Comprobar el volumen de la postura y reservar la altura extra para el salto. No aceptar hojas sólidas dentro del cuerpo. No cortar árboles ni tocar inventarios.
3. Comprobar el primer tramo y al menos una salida con la misma geometría de marcha. Para la agenda, verificar los identificadores de variantes selváticas del servidor y el bioma del lugar final. Conservar exclusiones, líquidos, jugadores, contenedores y cancelación.
4. Medir candidatos, motivo de rechazo, tiempo y avance inicial. Probar copas a 23, 24 y 30, claro entre radios, lianas, troncos, cofres, lindero de bioma y suelo sin salida. Comparar latencia y llamadas antes y después. Todo pendiente de cliente.

## Después

Propuesta de Neon y coordinación para recorridos programados. Tras confirmar el lugar, indicar la dirección con señales temporales propias de cada especie antes de su entrada. Sin rastros si la búsqueda falla. Sin cambiar recompensas, coordenadas ni daño. Probar primero el Gorila. Después valorar una expedición cooperativa de exploración usando el bestiario.

Referencias de diseño y API — [Dimension en Bedrock](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/dimension?view=minecraft-bedrock-stable), [familias de biomas](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/entityreference/examples/definitions/nestedtables/biome_filter?view=minecraft-bedrock-stable) y [rastreo en Monster Hunter Stories 2](https://game.capcom.com/manual/MHST2/en/switch/page/3/6).
