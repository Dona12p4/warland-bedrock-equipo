# Meteorito · candidato R5

**Propuesta artística sin integrar; Por validar por el usuario.** Revisión solicitada tras considerar R4 demasiado simple. Conserva forma, UV, huesos y animaciones, e incrusta materiales R5 en los dos slots existentes del modelo. No modifica el RP ni activa recursos nuevos en Bedrock.

- [Visor y moodboard aplicado](../../../../previews/meteorito/revision_05/index.html).
- [Minivídeo de 22 segundos](../../../../previews/meteorito/revision_05/mini_video_r5.mp4).
- [Diseño, investigación y diagnóstico](../../../../docs/disenos/diseno_visual_r5.md).
- [Materiales y generador](materiales/README.md).
- [Cotejo técnico reproducible](../../../../evidencias/revision_0_1_11/candidato_verificado.json).

`meteorito_astral.bbmodel`: 106 cubos, siete grupos, tres locators y tres animaciones, solo cambian nombre y PNG frente a R4. `cuerpo_materiales_r5.bbmodel`: las mismas 335 celdas y 24 núcleos del control, con PNG R5. No es una entidad adicional del juego. `exports/` conserva únicamente referencias de efectos previas para resolver los clips del editable; no define una entrega R5 de partículas ni su calendario de runtime.

Los mapas `_emissive` y `_mer` son material de autoría, sin integración PBR. El render de estudio no reproduce completamente el material emisivo por hueso de Bedrock. El servidor conserva 0.1.10 hasta revisar el candidato.
