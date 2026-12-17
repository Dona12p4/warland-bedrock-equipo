# Fuente del simulador

- Nombre: Monocraft (peso regular, un solo archivo `Monocraft.ttf`, 210 KB).
- Versión: v4.2.1 (publicada el 2025-12-06), de Idrees Hassan.
- Descarga: https://github.com/IdreesInc/Monocraft/releases/download/v4.2.1/Monocraft-ttf.zip (archivo `Monocraft-ttf/Monocraft.ttf`).
- Licencia: SIL Open Font License 1.1, texto en `OFL.txt` (copia de https://github.com/IdreesInc/Monocraft/blob/main/LICENSE, que declara "licensed under the SIL Open Font License, Version 1.1").
- Comprobada: 2026-12-15, leyendo la licencia en el repositorio original antes de copiar nada.
- Métricas: fuente monoespaciada de 1080 unidades por em y avance de 720 (0,6667 em). Con el alto de línea base de 10 unidades de UI el avance es 6,6667; es lo que lleva `metricas.json`.
- No es la fuente de Minecraft (material de Mojang): solo se le parece. Las anchuras de texto del simulador son una aproximación.

## Integridad del TTF

Para un TTF independiente, la prueba `tests/sim_studio_fuente.test.js` comprueba la suma del archivo completo como palabras `uint32` big endian, módulo 2³², con ceros de relleno hasta completar la última palabra. El resultado debe ser `0xB1B0AFBA`: esta constante procede de la especificación OpenType, que define el campo [`head.checksumAdjustment`](https://learn.microsoft.com/en-us/typography/opentype/spec/head) como esa constante menos la suma calculada con el propio campo puesto a cero. La regla no se aplica directamente a una fuente incluida en una colección.
