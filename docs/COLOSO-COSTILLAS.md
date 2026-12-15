# Coloso: costillas concentradas en el pecho

Corrección sobre el modelo instalado 0.8.21, sin incorporar el rediseño robusto separado. El usuario señaló que las costillas llegaban hasta el abdomen tanto en Minecraft como en el visor.

Se reduce un 38 % el recorrido vertical de las cuatro filas de costillas, tomando como referencia la parte alta del tórax. Las inferiores se adaptan a la mayor anchura de esa zona para quedar fuera del volumen del cuerpo. Cada segmento conserva su grosor y sus coordenadas de textura. No se añade geometría.

Se modifican únicamente los cubos de `left_ribs` y `right_ribs` en los dos modelos nativos (`pasado_coloso` y `coloso_pasivo`) y la geometría equivalente del visor. Se conservan los pivotes, la jerarquía de huesos, las texturas, los demás cubos y todas las animaciones. La respiración y la incorporación de 50 bloques siguen usando sus canales existentes; no cambia la película.

Comparación interactiva: [antes y después](../catalogo/coloso-costillas/index.html), con detalle del pecho, frente, perfil, tres cuartos, incorporación y respiración. Es un render del visor; no una captura de Minecraft. El material de capa que ya usaba ese estudio se conserva en ambas mitades y no se importa al paquete.

Entrega completa 0.8.22: un BP/RP, mismos UUID, 1.374 archivos. Respecto a 0.8.21 solo cambian los dos JSON de geometría y los dos manifiestos consolidados. Los demás 1.370 recursos, incluidos audios, scripts y animaciones, son idénticos. No aplicar migraciones de propiedades, deltas de terreno ni reinicios por el indicador histórico `requiresWorldMigration` del constructor: el mundo ya está consolidado.

Validación: 119 pruebas de proyecto pasan tras corregir la codificación inicial de dos manifiestos y su dependencia de recurso. 31 módulos/1.461 archivos comprobados. BDS 1.26.70.3: 204 registros y 19 comprobaciones de incorporación, cero errores y cierre correcto. El primer intento nativo rechazó una ruta de respaldo sin marca de preparación; se creó una copia desechable cerrada y se repitió. La entrega conserva 1.372 archivos idénticos al ensayo y dos JSON con los mismos datos, reformateados para reducir el diff. Auditoría de geometría: solo dos huesos por modelo cambian; el visor conserva todos sus clips.

Se revisaron capturas del visor de frente, pecho, perfil, tres cuartos y poses de incorporación. No se controló Minecraft, no se comprobó visualmente el cliente y no se midieron FPS Android. Servidor 19152 fuera de esta actualización.

Informes: `outputs/coloso-costillas-0822-20261211/` en la carpeta principal. Fuente: rama `codex/coloso-costillas`, basada en `1c80aae`; constructor reproducible `tools/adjust_coloso_ribs.mjs` (recibe la ruta del package.json de model-tools).

Estado final: instalado y auditado en WARLAND 3 BETA, Shared y export. Respaldo cerrado `backups/coloso-costillas-0822-20261211`; inventarios, cuentas, temporada, misiones y terreno conservados. Fuente local; main/Pages sin publicar.
