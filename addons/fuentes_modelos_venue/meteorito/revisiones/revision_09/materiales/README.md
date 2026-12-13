# Materiales R 9

Integración autorizada en 0.1.21; aspecto en juego Por validar. [Decisión y límites](../../../../../docs/disenos/materiales_r 9_0_1_21.md).

PNG finales: rock/core/fragment 16×16; meteorito_astral/meteorito_corteza 512×512. El atlas conserva exactamente el alfa y las UV anteriores, con motivo periódico 16. Roca sin señal lila; núcleo 40 texeles lilas de 256 en cada recorte; fragmento 55 texeles opacos en una silueta conectada con margen transparente.

Fuentes imagegen propias en `fuentes/`, procedencia/prompts preservados. Se tomó la dirección de la lámina aprobada; las texturas vanilla se consultaron como referencia, sin copiar sus píxeles. `generar_materiales.mjs` realiza reducción/paleta/export y empaquetadoUV; requiere Node y sharp del caché del renderizador Blockbench. Ejecutar desde cualquier carpeta mediante `node <ruta>/generar_materiales.mjs`. Solo escribe esta revisión y sus tres modelos editables. El build del addon consume los PNG finales, sin regeneración artística ni dependencia de imagegen.

`materiales.json` registra hashes de fuentes y PNG. `png.mjs` escribe RGBA sin pérdida/filtro 0. La reducción por cobertura 25% conserva trazos finos; no inventa recorridos de vetas. El fragmento usa el alfa fuente con corte 128 para evitar halos interpolados.

Los modelos editables conservan geometría/animaciones/UV deR 6 yR 8. No hay cambios de emisión, bloques, cantidad 24, inventario ni mecánicas. Fuente antigua y paquetes anteriores permanecen inmutables.
