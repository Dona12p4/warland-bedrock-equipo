# Material legible — candidato R7

Derivación de la fuente procedural editable R6. Conserva placas, fracturas, escala y alfa. `generar_corteza.mjs` produce únicamente `meteorito_corteza.png` y su ficha; no sobrescribe R6 ni los recursos del addon.

Decisión aplicada: la entidad durante la caída mantiene el atlas R6 aprobado. Los bloques con `warland_meteor:readable=true` usan corteza sin líneas lilas y reservan las vetas claras a `warland_meteor:core`. El relevo revela esas vetas reales: no existe coincidencia exacta entre sus posiciones y las ventanas decorativas de la entidad. No se cambiaron forma, 24 núcleos, reparto del plan, herramienta, sello, luz 8 ni botín.

La textura de núcleo sigue siendo el atlas R6 original. Se eligen ocho recortes de 16×16 con 37–55 píxeles violetas vivos por muestra, frente a 5–10 en algunas muestras anteriores. No se reutiliza el tile R6 rechazado ni se introduce otro mineral. Sellado y abierto comparten aspecto; su mecánica permanece intacta.

Respaldo: `readable=false` conserva las geometrías/UV/condiciones de 0.1.11. La correspondencia persistente `surface` 1–335 no cambia. El nuevo material añade ocho geometrías de núcleo y nueve reglas en total; 351 geometrías compartidas y 4.032 combinaciones de estados de Venue. La propiedad de entidad propuesta inicialmente se descartó: el actor mantiene su textura y materiales previos.

Comprobación local: cuatro pruebas en `addon/tests/readable_material.test.js` verifican hashes, alfa, señal violeta, recortes opacos, las 335 posiciones y equivalencia de la ruta antigua. No valida Bedrock. El PNG de corteza tiene SHA `7c311cd9994787169c8deec81c8e678b0be3d3599a9023fd9111be76844af723`; el PNG de entidad permanece `74d532cfc9108f16c50ce7f91cb5bf9e8d5c61d5020c50645b9a9bbe335071ed`.

`generar_preview.mjs` prepara la maqueta de 335 bloques usando el plan compilado existente y una parcela plana, sin recompilar el addon. En esa parcela conserva 3 núcleos expuestos y 21 interiores. Sus vistas laterales muestran la señal con más claridad; desde arriba puede quedar oculta por los salientes de la forma. La selección actual puede exponer menos de tres si el terreno no ofrece caras laterales libres: no se alteró ese algoritmo en este tramo.

Comparaciones de estudio en `venue/previews/meteorito/revision_07/`: `cuerpo_material_legible.png`, `cuerpo_lateral.png`, `cuerpo_posterior.png`. Falta la comprobación nativa del estado nuevo y la revisión del cliente. No se atribuye a este material ninguna corrección del actor negro observado antes del fundido.
