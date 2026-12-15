# Colosos errantes · Fluidez de la marcha · 0.1.81

**Por validar en cliente.** En la grabación de 2 min 56 s de la 0.1.80 se aprecia el costado de la geoda hacia 1:17 y el cambio de apoyo del ciempiés en la duna hacia 2:23. La cámara también se desplaza en esos tramos. El jugador considera satisfactorio el apoyo y pide suavizar el temblor. [Grabación del jugador](../../evidencias/Colosos.mp4)

El servidor entrega nuevas posiciones y alturas cada dos ticks de simulación. En la 0.1.80 el cliente aplicaba las alturas recibidas directamente. Ahora interpola por fotograma el avance, la altura del cuerpo, el apoyo de cada pata y la inclinación de la geoda. La mitad de la diferencia se recorre en 50 ms, y aproximadamente quince dieciseisavos en 200 ms. El primer fotograma toma la pose recibida. Un desplazamiento de dos bloques en un eje o una pausa de renderizado de al menos 250 ms descarta la pose anterior. El servidor sigue determinando por dónde cabe la criatura y cuándo se detiene. [Generador del RP](../../addon/tools/colossi_assets.mjs) · [Preanimación de entidades en Bedrock](https://learn.microsoft.com/en-us/minecraft/creator/documents/molang/practical-molang?view=minecraft-bedrock-stable)

Las pruebas ejercitan las expresiones del paquete en un escalón a 30, 60 y 120 fotogramas simulados por segundo. Comprueban que el pie converge a la misma altura sin rebasarla, el avance se asienta en los cuatro rumbos y una recolocación grande parte del apoyo nuevo. La comprobación del aspecto y del rendimiento en un dispositivo queda pendiente. [Pruebas](../../addon/tests/colossi.test.js) · [Prueba de pendiente del servidor](../../evidencias/0.1.81/pendientes.log)

En Bedrock dedicado 1.26.70.3, ambas criaturas recorrieron 54,56 bloques en una rampa de ocho bloques de desnivel y completaron tanto la subida como la bajada. Se comprobaron 3128 apoyos del ciempiés y 542 de la geoda. Pasaron 709 pruebas del addon y 14 del instalador. [Resultado en el servidor de pruebas](../../evidencias/0.1.81/despliegue.txt)

## Pasada breve

Un operador puede utilizar las dos invocaciones de un minuto en **Desarrollo → Colosos errantes**. Basta con observar unos segundos de costado, con la cámara quieta y sin golpear.

| Criatura | Qué observar | Resultado |
|---|---|---|
| Geoda al subir y bajar un bloque | El cuerpo pasa por la pendiente con suavidad y los cascos vuelven a apoyarse al llegar al llano. | No probado |
| Ciempiés cruzando una cresta | La curva recorre la espalda de delante hacia atrás y los apoyos se suceden sin saltos visibles. | No probado |

Después de la pasada visual, el caso pendiente con dos jugadores es el aura PvP móvil de 100 bloques. Revisar la aplicación de la regla regional antes de la prueba conjunta. En la versión actual el aviso de entrada consulta el valor global de PvP del mundo. El guion comprueba un golpe vanilla y uno astral dentro, fuera y al retirarse la criatura. [Diseño de la zona](../../evento_de_colosos_errantes.md#5-zona-pvp-dinámica-radio-de-100-bloques)
