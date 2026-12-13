# Meteorito · revisión visual R4

2 de diciembre de 2026. **Por validar visualmente.** Materiales derivados del moodboard y vídeo Gemini nuevos, con geometría, UV y animaciones de R3 conservadas. R3 permanece en su ubicación original. [Alcance](../../../../docs/disenos/diseno_visual_r4_0_1_10.md), [comparativa interactiva](../../../../previews/meteorito/revision_04/index.html), [editor web](../../../../previews/meteorito/revision_04/abrir_en_blockbench.html).

`meteorito_astral.bbmodel` incrusta el atlas R4 en ambos slots, conservando la asignación emisiva previa. `materiales/` contiene PNG 16×16 y atlas 512×512, generador y muestras congeladas de control 0.1.9. `particulas/` contiene las cuatro definiciones nuevas, sus cantidades y límites. `exports/particles` y `exports/textures/particle` conservan las pistas de referencia R3 para que el editable pueda resolver sus archivos; **el runtime V3 usa las emisiones del servidor y las cuatro definiciones derivadas**, no el calendario de esas pistas.

Los modelos `cuerpo_control_0_1_9.bbmodel` y `cuerpo_materiales_r4.bbmodel` son vistas de las mismas 335 celdas y 24 núcleos del ensayo de pendiente 0.1.9, con texturas anterior/nueva. No se exportan como entidades ni cambian el plan del evento.

MCP comprueba árbol, nodos incluidos, cubos degenerados y piezas flotantes sin errores/advertencias; las cuatro comprobaciones detectan sus defectos de control. El cotejo semántico con R3 conserva elementos, UV, huesos, locators, pivotes y animaciones. Esto no valida emisión, filtros ni FPS en Bedrock. [Auditoría](../../../../evidencias/0.1.10/auditoria_diferencias.json).

La primera propuesta de placas se descartó por repetición excesiva y queda archivada en `materiales/iteracion_01`. La segunda reduce contraste y ruido. La grieta continua de una entidad no equivale a una grieta única sobre bloques 16×16 repetidos; se mantiene esa limitación documentada.
