# Interacción del herrero · 0.1.70

`interaccion.mjs` amplía exclusivamente el BP generado del NPC: volumen seleccionable y acción táctil «Ver intercambios». El arte aceptado sigue en `../revision_05`, intacto. Se integra mediante `addon/tools/herrero_assets.mjs`.

La interfaz vive en `addon/src/config/ForgeCatalog.ts`; las ventanas y transacciones en `addon/src/bedrock/Forge.ts`. No sustituye la interfaz global de servidor. No usa comercio nativo que genere una pieza independiente de la original.

Respaldo íntegro publicado: 0.1.69. Respaldo de fuentes modificadas al iniciar: `evidencias/0.1.70/respaldo_fuentes`. El laboratorio anterior queda accesible desde Desarrollo. No editar revisiones artísticas ni paquetes publicados para volver atrás.
