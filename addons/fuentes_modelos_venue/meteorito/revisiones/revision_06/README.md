# Meteorito · materiales R6

**Atlas de entidad aprobado e integrado en 0.1.11; cuerpo de bloques del minivídeo rechazado.** Se basa en el lenguaje de texturas del vídeo `referenicas.mp4`, conservando la forma del meteorito propio. R5 y el paquete histórico 0.1.10 se conservan. El cuerpo vigente usa [proyección del atlas](../../../../evidencias/0.1.11/materiales/criterio.md); no usa los tiles rechazados. Percepción en cliente Por validar.

- [Visor, referencia y minivídeo](../../../../previews/meteorito/revision_06/index.html).
- [Diseño y alcance](../../../../docs/disenos/diseno_visual_r6.md).
- [Análisis de la referencia](materiales/analisis_referencia.md).
- [Materiales, generador y muestras](materiales/README.md).
- [Cotejo técnico](../../../../evidencias/revision_visual_r6/candidato_verificado.json).

`meteorito_astral.bbmodel` conserva 106 cubos, siete grupos, tres locators y tres animaciones. `cuerpo_materiales_r6.bbmodel` representa las mismas 335 celdas y 24 núcleos del control. Los cambios del editable se limitan al nombre y a las imágenes incrustadas en los slots existentes; se cotejan geometría, UV y clips.

`exports/` mantiene referencias de efectos anteriores para resolver los clips del editable; esta revisión no entrega partículas nuevas. Los mapas `_emissive` y `_mer` son recursos de autoría, sin integrar PBR en Bedrock. La iluminación del minivídeo es de estudio y no demuestra el material final del cliente.

La primera muestra R6 se revisó por contornos demasiado continuos, repetición del bloque y caras grandes lisas. Sus recursos quedan en `materiales/iteracion_01`; `primer_render.png` y `primer_cuerpo.png` en previews documentan esa muestra. La segunda abrió los contornos y corrigió el mosaico; queda en `materiales/iteracion_02`. La tercera añade planos astillados en el interior del atlas conservando bloques/núcleo de la segunda. El minivídeo final usa esa tercera muestra. Solo el usuario aprueba la dirección visual.
