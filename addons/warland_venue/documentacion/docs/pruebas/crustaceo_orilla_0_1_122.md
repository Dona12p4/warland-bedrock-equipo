# 0.1.122 · Desembarco y apoyo del crustáceo

**Por validar en cliente [ind] [PC] [móvil].**

## Lo observado en 0.1.121

| Tiempo aproximado | Observación |
|---|---|
| 0:14–0:15 | La fibra se extiende hacia el borde, desplazada con respecto al bloque de andesita. |
| 0:29–0:34 | Falta una hilera de patas. El caparazón queda horizontal sobre varias alturas de arena. |
| 1:21–1:29 | La segunda entrada deja la vista fija. El personaje puede caminar delante de la cámara. |
| 2:58–3:23 | La misma vista continúa tras la retirada del crustáceo. |

[Vídeo original del jugador](../../evidencias/crustaceo.mp4).

## Cambios del lote

- Los lados del esqueleto y todas sus pistas de animación usan nombres distintos de letras, como los del ciempiés. El modelo se exporta de la revisión R3 aprobada.
- La orilla, el garfio y las ocho patas comparten la orientación del modelo al pasar a Bedrock. En la patrulla, la pinza se dispara cuando tiene una cara de piedra a la vista y al alcance. En arena, la roca temporal del desembarco puede tener hasta cuatro bloques, con dos alturas si hay espacio. El registro permite retirar cada bloque propio y recuperar la roca individual de la 0.1.121.
- El cuerpo toma la inclinación de los ocho apoyos. Cada pata compensa la altura que queda bajo su articulación. Se usa el muestreo de bordes de los otros colosos al subir, bajar y detenerse. El nado en agua abierta mantiene su propia postura.
- Al acabar la toma se interrumpe el seguimiento y se devuelve la cámara en dos envíos separados. La marca de recuperación persiste mientras haya un intento pendiente. El tiempo exacto que tarda el cliente en aplicar la devolución anterior no se deduce del vídeo.

## Comprobación técnica

Las 850 pruebas automáticas pasaron. En Bedrock dedicado aislado, el caparazón alcanzó una inclinación de −12,3° al subir de lado y +12,3° al bajar en la orientación de ensayo. La entidad pasó de Y=64 a Y=65 y regresó a Y=64. El ajuste máximo en una actualización fue de 0,245 bloques. En la patrulla de prueba, la criatura cruzó arena sin lanzar la pinza. Al colocar piedra se verificó que el punto de contacto transmitido caía dentro de las caras de ese bloque. La suite de cámara ensayó dos entradas consecutivas con pérdida simulada de la primera orden de devolución. [Registro en Bedrock dedicado](../../evidencias/0.1.122/costa_bds.log).

## Una pasada de prueba

Desde una playa con uno o dos escalones de arena, usa `/warland_venue:desarrollo` → **Colosos errantes** → **Crustáceo costero · 1 min**. Un jugador puede realizar todos los pasos.

| Orden | Acción | Qué observar | Resultado |
|---|---|---|---|
| 1 | Mirar la salida del agua. | La punta prende en la cara visible de la roca y la fibra se mantiene sujeta durante el tirón. | No probado |
| 2 | Caminar alrededor de la criatura junto a un escalón. | Ocho patas, dos ojos y dos pinzas. El caparazón acompaña la pendiente y baja al salir del escalón. | No probado |
| 3 | Retirar al crustáceo y repetir la entrada. Al terminar, girar la vista y caminar. | La cámara sigue al jugador en ambas ocasiones. La retirada limpia la roca temporal. | No probado |

Si una vista de la versión anterior sigue fija, el operador puede usar `/warland_venue:camara`. Ante un fallo anota el dispositivo, el segundo del vídeo, el terreno y el texto exacto del aviso, si aparece.
