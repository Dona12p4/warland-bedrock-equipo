# Venue · candidato de materiales R6

2 de diciembre de 2026. **Decisión posterior del usuario:** atlas de la entidad R6 aprobado; mosaico del cuerpo de bloques de esta comparación rechazado. Se autoriza integrar el atlas aprobado y las correcciones de despeje. Esta propuesta se conserva como antecedente; el cuerpo definitivo proyecta el atlas por coordenada en [0.1.11](../../diseno_despeje_0_1_11.md).

## Referencia observada

Archivo real: [referenicas.mp4](../../referencias/referenicas.mp4), 10,026667 s, 1280×720, 24 fps del archivo. [Contacto temporal](../../previews/meteorito/revision_06/referencia/contacto_1s.jpg), [corteza a 1,5 s](../../previews/meteorito/revision_06/referencia/corteza_1_5s.png), [material luminoso a 7,5 s](../../previews/meteorito/revision_06/referencia/detalle_7_5s.png). Es una referencia visual, no evidencia de Bedrock.

Al inicio se ven placas amplias de roca oscura con bordes rotos y fracturas violetas. Después aparece una red luminosa alrededor de islas de roca, con interiores relativamente tranquilos. El brillo ambiental, reflejos, humo, estrellas y cambio de forma/color pertenecen al vídeo; no se trasladan como nuevas mecánicas ni modificaciones de geometría.

## Traducción a nuestra textura

| Rasgo que interesa | Aplicación propuesta |
|---|---|
| Placas grandes e interiores tranquilos | Sustituir el grano pequeño uniforme de R5 por fragmentos mayores y detalle secundario de bajo contraste. |
| Bordes quebrados | Sombras de grieta y luces interrumpidas que sugieren fractura, dibujadas en píxeles. No se añaden salientes al modelo. |
| Red de grietas entre fragmentos | Vetas que rodean islas minerales; violeta principal y cian como acento, sin copiar el dibujo concreto del vídeo. |
| Coherencia a distintas escalas | Atlas con distribución amplia de fracturas y bloques 16×16 con el mismo lenguaje. No repetir el mosaico pequeño uniformemente sobre toda la entidad. |

Se conservan geometría, UV, huesos, animaciones y asignación de materiales del editable. Corteza no emisiva y ventanas de núcleo con la asignación existente. No se añade bloom para aparentar una integración de iluminación que no existe.

## Revisión y límites

[Visor de materiales](../../previews/meteorito/revision_06/index.html), [minivídeo R5/R6](../../previews/meteorito/revision_06/mini_video_r6.mp4). Ambas variantes usan igual cámara y luz de estudio, primero plena y después atenuada. Se comparan entidad y cuerpo de prueba con las mismas 335 celdas/24 núcleos. No representa todos los terrenos ni simula caída, cráter o destrucción. Es una previsualización local, no una captura Bedrock.

El bloque único seguirá repitiéndose sobre masas grandes; una textura 16×16 no crea automáticamente una grieta continua entre todos los bloques. Se revisa mosaico, cuerpo completo y vista cercana antes de presentar. La iluminación/material emisivo final y su lectura móvil quedan por probar en cliente tras aceptar el candidato.

Esta revisión solo trata materiales. El diagnóstico de destrucción y encaje permanece en [R5](diseno_visual_r5.md); no se atribuye una corrección a esta textura. La integración espera la revisión del usuario solicitada en el tramo anterior. No hay nueva versión ni paquete; Sports permanece en solo lectura.
