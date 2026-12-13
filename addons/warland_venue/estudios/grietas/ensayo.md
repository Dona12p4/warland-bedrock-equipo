# Impulso Cinético · salto nativo

Las botas preparan Salto mejorado mientras el jugador esprinta en suelo firme. El nivel I de las botas usa el nivel II del efecto y el nivel II usa el III. Bedrock calcula la trayectoria desde el primer tick. La recarga de 5 segundos se guarda en el jugador al despegar. Una poción externa de salto tiene prioridad. La entrada agachada queda disponible para Quitina.

En la prueba se registró la altura de los pies durante 22 ticks por salto en BDS 1.26.70.3. El mismo jugador simulado repitió cada salto con el efecto vanilla. Los 22 valores coincidieron, tanto en la subida como en el descenso. La segunda altura pasa de los 3,50 bloques del prototipo a los 3,29 propios del efecto. La primera pasa de 2,50 a 2,52. [Registro nativo](../../../evidencias/0.1.93/salto_bds.log).

| Caso | Máximo sobre el punto de salida |
|---|---:|
| Botas I · Salto mejorado II | 2,5168 bloques |
| Botas II · Salto mejorado III | 3,2905 bloques |
| Salto durante la recarga | 1,2522 bloques |
| Poción externa de Salto mejorado I con botas II | 1,8361 bloques |

Para repetir el ensayo con el BP compilado, ejecutar `python3 venue/addon/tools/smoke_rift_lifecycle.py --kinetic`. Para probar lógica de entrada, coste, caída y compatibilidad con otras pociones, ejecutar `node venue/addon/estudios/grietas/prueba.mjs`.

Pendiente en cliente: sensación del salto con teclado y táctil, latencia de red y paso entre las pasarelas. La equivalencia medida en servidor cubre movimiento; la predicción y la imagen interpolada dependen del cliente. [Amplificador y duración de los efectos en la API de Bedrock](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/effect?view=minecraft-bedrock-stable).
