# Venue · propuesta visual R5 y diagnóstico de encaje

2 de diciembre de 2026. **Candidato artístico Por validar por el usuario, sin integrar.** Versión instalada 0.1.10. No existe una entrega 0.1.11 en este tramo; el nombre de la carpeta de evidencia identifica el trabajo siguiente, no un paquete publicado.

## Petición y evidencia

El usuario considera R4 «muy simple y poco llamativo», mantiene que «la forma del meteorito esta bien», pide investigar texturas, aprovechar el moodboard y mostrar un minivídeo antes de aplicar el diseño. También reporta que no destruye todo lo atravesado y queda superpuesto. Tres ayudantes separan materiales, previsualización y diagnóstico; el coordinador coteja y documenta. Inventario, PvP y compatibilidad de partido siguen en espera.

El vídeo correcto es Video apariencia.mp4 (`Video apariencia.mp4`, original no disponible en la carpeta actual), 116,433403 s. La primera carga de 3,4465 s fue sustituida; no se usa como evidencia del meteorito. El chat del nuevo vídeo identifica meteor_82, 771 destinos y sitio −35,104,−93. En torno a 45–48 s se observa la caída; las copas tapan el final. Aproximadamente 87–116 s muestra tierra y hojas junto a los bloques minables. Los avisos de núcleo sellado indican que el cuerpo ya está formado: **no demuestra una entidad huérfana**. [Tiempos, avisos y capturas](../../evidencias/revision_0_1_11/diagnostico/video_actual.md).

## Dirección de materiales

Se conserva geometría, UV, huesos, clips y silueta R3/R4. El cambio se limita al atlas y a las texturas de corteza/núcleo del candidato.

| Referencia / problema | Traducción propuesta R5 |
|---|---|
| Pizarra fracturada del moodboard; planos R4 demasiado lisos | Grano agrupado, fracturas cortas y aristas fragmentadas. Ocho colores de corteza; sin brillo uniforme. |
| Raya diagonal reiterada en R4 | Variación de orientación por regiones del atlas. El bloque de 16×16 aún se repite y debe juzgarse sobre masa completa. |
| Núcleo como trazo limpio sobre fondo plano | Matriz mineral, cauce oscuro y bordes violeta con ramas cian. Catorce colores. |
| Continuidad de material entidad/bloques | Paleta y grano comunes; la grieta grande no equivale a una veta continua sobre todos los bloques. |

La investigación usa la [guía de estilo de Blockbench](https://blockbench.net/wiki/guides/minecraft-style-guide/): paleta restringida, rampas con cambios de tono, píxeles deliberados y comprobación de repetición en mosaico 3×3. El tutorial de [SLYNYRD sobre texturas](https://www.slynyrd.com/blog/2018/2/15/pixelblog-2-texture) orienta la distribución variable de grupos simples y el contraste selectivo. Los recursos son propios; se aplican criterios, no se copian sus imágenes. [Generador, fuentes y muestras](../../models_src/meteorito/revisiones/revision_05/materiales/README.md).

## Entregable para revisar antes de migrar

[Moodboard aplicado y visor](../../previews/meteorito/revision_05/index.html), [minivídeo](../../previews/meteorito/revision_05/mini_video_r5.mp4) de 22 s, 1600×900 y 20 fps del archivo. Dos columnas R4/R5, igual luz y cámara; entidad durante 8 s y cuerpo durante 3 s, repetidos con luz atenuada. Se muestra el modelo editable real y las 335 celdas/24 núcleos del plan de prueba, sin humo que esconda materiales.

Es una **previsualización local**, no una captura Bedrock. No reproduce iluminación nocturna, emisión por hueso del RP, render del cliente, destrucción ni FPS móvil. La geometría del cuerpo de muestra no representa todos los recortes posibles de terreno. [Procedencia y límites](../../previews/meteorito/revision_05/README.md).

Cotejo técnico: solo nombre e imágenes incrustadas cambian en ambos editables; atlas 512×512 con alfa igual, bloques 16×16 opacos. MCP no encuentra errores ni advertencias en árbol, inclusión de nodos y cubos degenerados; las tres comprobaciones detectan sus defectos de control. El límite de geometría de bloque no aplica a esta entidad y se omite. No se infiere validación de juego. [Cotejo reproducible](../../evidencias/revision_0_1_11/candidato_verificado.json).

## Superposición: causa y corrección pendiente

**Hechos:** el plan de cuerpo recorta su masa donde encuentra suelo conservado; la entidad completa no tiene ese recorte. El orden de formación calcula contacto solo para destinos ya incluidos, sin buscar todos los sólidos atravesados a gran altura. El visual avanza aunque esa cola siga pendiente y solo inicia su retirada al terminar todos los destinos. En meteor_82, el registro mide 12,664 s entre construcción y relevo. Eso es tiempo de servidor, no una medición de FPS.

**Reproducción aislada:** una pared de piedra en X≥2/Y8 deja 45 posiciones del volumen de muestra ocupadas por terreno. Confirma un caso posible del algoritmo; no reconstruye las celdas de meteor_82. El vídeo final sí muestra encaje con tierra/vegetación, pero no permite atribuir cada bloque al plan exacto. [Auditoría y datos](../../evidencias/revision_0_1_11/diagnostico/auditoria_forma.md).

**Corrección propuesta, todavía no aplicada:** preparar y registrar los obstáculos de todo el volumen que realmente cruza el cuerpo, incluidos los altos, protegiendo contenedores y datos. Coordinar el avance visible con ese despeje confirmado. Priorizar el cierre exterior del cuerpo para retirarlo cuando tenga sustituto, sin esperar el borde y las copas exteriores. Eliminar superposición no se resuelve con más partículas ni solo ocultando la entidad antes.

Esfuerzo **alto** por persistencia, orden y recuperación. Deben caracterizarse la ruta actual, cancelación durante el primer despeje, reinicio durante caída/relevo, barril/cofre en corredor, pared densa, árbol alto, agua/lava y cambios ajenos. La variante previa se conserva; no se cambian por adelantado los interruptores ni sus valores. Se necesita medir el coste real antes de prometer caída y borrado instantáneos.

## Revisión solicitada y dudas reales

Para esta entrega basta mirar el minivídeo: detalle de roca, fuerza del núcleo y repetición sobre el cuerpo. Resultado R5 **No probado por el usuario**. La integración del material espera esa revisión, como pidió el usuario. No hace falta subir un paquete para evaluar este candidato.

**Ítem ambiguo:** la profundidad máxima local de cráter de 3 bloques aprobada antes puede entrar en conflicto con despejar todo el volumen de una entidad que cruza una ladera alta. El próximo diseño debe hacer explícito el límite entre volumen atravesado y excavación bajo el impacto; no se amplía silenciosamente la profundidad. Esto no bloquea la revisión de texturas.

La corrección de destrucción sigue pendiente, no se presenta como reparada por este minivídeo. La instalación, compilado y paquete 0.1.10 conservan sus 97 archivos; Sports permanece intacto. Ningún hito Hecho ni validación humana añadida.
