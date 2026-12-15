# Armas.mp4 · corrección visual 0.1.31

03/12/2026. Vídeo60,117s, 1920×1080. [Contactos revisados](../../evidencias/0.1.31/revision_video/contacto.jpg), muestreo cada4s con rótulos aproximados (hasta2s de diferencia). Audio no evaluado; dispositivo no confirmado.

**Falla estética:** Lanza no reproduce el diseño de previews; Guadaña aparece completa en tercera persona, pero invertida en primera (tramo40–60s). Se observa daño contra animales, pero el foco de esta prueba es visual; no se amplía a PvP regional, custodia ni todas las habilidades.

## Cambios solicitados

1. Lanza: se reutiliza **el PNG aprobado original**, sin imagegen ni reducción. Icono idéntico byte a byte; textura en mano idéntica píxel a píxel tras corregir únicamente la orientación. Geometría, animaciones y mecánicas conservadas.
2. Guadaña: proyecto editable de Blockbench, importación con ejes correctos y dos poses seleccionadas por perspectiva. Primera persona recibe corrección de90°X Bedrock alrededor del agarre; tercera conserva geometría/pose anteriores. Swing heredado, sin cambiar daño ni controles.

[Fuente, vistas y límites](../../models_src/items/weapons/revision_04/README.md). La vista anterior de estudio reproduce el fallo del vídeo; la corregida muestra la cabeza arriba. Sigue siendo estudio, no validación de cliente. La comprobación geométrica deR3 queda superada: omitía transformaciones del codec y de perspectiva.

## Prueba breve única

Con las armas que ya existen, tras descargar RP0.1.31:

- [ ] Lanza: comparar hoja, engaste y remate con la imagen de previews; probar una estocada. **No probado**.
- [ ] Guadaña en primera: mango sujeto, cabeza arriba/delante; reposo, golpe y regreso sin invertirla. **No probado**.
- [ ] Cambiar a tercera: comprobar agarre/movimiento y volver a primera. **No probado**.

No hace falta volver a forjar ni repetir el lote completo. Registrar resultado Pasa/Falla/Rechazo conservador/No probado, dispositivo, versión/modo gráfico, momento del vídeo, objeto encantado o sin encantar y aviso literal si aparece. Ningún hito Hecho.
