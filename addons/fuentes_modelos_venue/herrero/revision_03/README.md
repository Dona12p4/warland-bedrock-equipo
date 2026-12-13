# Herrero y campamento R3 · 0.1.67

Usuario acepta dimensiones y distribución, pero rechaza la maqueta de entidades y su acabado en `Herrero.mp4` (47,916733 s). Pide bloques Minecraft y únicamente el herrero como entidad. Implementación **Por validar** en cliente; R1/R2 quedan intactas.

`campamento.mjs` define 33 bloques vanilla en 7 × 7 y hasta 3 de alto: carpa de lana, soportes de abeto, yunque, afiladora, mesa de trabajo, barriles, alto horno, fogata de almas y piedra negra. Los bloques reciben sus texturas del juego/pack del cliente; no se imitan mediante modelos. No hay suelo artificial. Frente hacia norte; distribución fija del estudio.

`integracion.mjs` conserva el NPC original con origen local, ajusta 9° el contacto del martillo al yunque real y retira los recursos RP de la antigua entidad de campamento. Su ID BP permanece únicamente para eliminación automática de ejemplares antiguos. El generador `addon/tools/herrero_assets.mjs` compila esta revisión, incluido el plan TypeScript.

`preparar_textura.py` reproduce el atlas y el `.bbmodel` editable: texeles del [herrero oficial de Mojang](https://raw.githubusercontent.com/Mojang/bedrock-samples/main/resource_pack/textures/entity/villager/smith.png), sin suavizado, sobre las UV R1. Conserva geometría, proporciones y detalles astrales. El atlas sigue siendo 512 × 512: su tamaño incluye varias regiones, no supone 512 píxeles por bloque. Densidad original: 16 por bloque. Procedencia, recortes y hashes en `textura_procedencia.json`.

La preview usa un registro independiente persistente; guarda cada posición antes de colocar. Retirada inversa y al reiniciar; no elimina inventarios ni bloques cambiados por terceros. Las conexiones automáticas de vallas se comparan por material y estados estables. Estaciones cerradas durante la prueba visual; un contenedor con objetos detiene su retirada y permite recuperarlos antes de reintentar.

Ejecutar desde raíz:

```sh
python venue/models_src/herrero/revision_03/preparar_textura.py
npm --prefix venue/addon run build
npm --prefix venue/addon test
```

[Estudio del NPC](../../../evidencias/0.1.67/herrero_textura.png) es una aproximación, no una captura de Bedrock. [Guion de cliente](../../../docs/feedback/herrero_bloques_0_1_67.md).
