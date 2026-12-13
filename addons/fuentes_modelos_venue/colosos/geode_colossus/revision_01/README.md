# Coloso de Geoda · revisión artística 01

**Estado: Por validar visualmente por el usuario.** Autorización del 9 de diciembre: modelar primero el Coloso a partir del vídeo/moodboard, animarlo y entregar preview; no integrarlo y no continuar con el Ciempiés hasta aceptación.

## Referencias leídas, en el orden solicitado

1. `venue/referencias/Coloso de geoda.mp4` (10,026667 s): cuadrúpedo pesado, dos cuernos, geoda dorsal, marcha, elevación/apoyo delantero, sacudida, postura final petrificada. Revisión de fotogramas cada segundo; sin transcripción de audio.
2. `venue/referencias/ciempies.mp4` (10,026667 s): comparado el lenguaje de placas oscuras y cristales. No se ha creado su modelo, rig ni animaciones.
3. `venue/referencias/Moodboard criaturas.jpeg`: cuerpo pétreo, ojos turquesa, cuernos oscuros, borde de geoda y cristales cian/violeta.
4. `venue/evento_de_colosos_errantes.md`: identificador reservado `warland_meteor:geode_colossus`, sabana, pisada, sacudida por umbral y petrificación final. Las mecánicas y recompensas no forman parte de esta entrega artística.

## Archivos

- `coloso_geoda.bbmodel`: fuente Blockbench 5, creada y editada mediante MCP. 203 cubos, 24 huesos; atlas original `coloso_geoda.png`, 256×256, muestreo nearest y UV de un texel por unidad del modelo (16 unidades/bloque).
- `coloso_geoda_blockbench4.bbmodel`: copia exportada con la conversión oficial del MCP para Blockbench 4; misma propuesta, no una segunda variante. Abierta en la aplicación mediante herramienta.
- `coloso_geoda.geo.json` / `coloso_geoda.animation.json`: exportaciones de estudio desde el BB, formatos 1.12.0 / 1.8.0 respectivamente. Permanecen aquí, fuera de BP/RP.
- `preparar_modelo.py`, `modelo.ops.json`: autoría determinista del atlas y operaciones de construcción. Aplicar a un modelo vacío creado con MCP; no ejecutar sobre otro modelo publicado.
- `preparar_animaciones.py`, `animaciones.ops.json`: curvas muestreadas a 30 Hz, interpoladas linealmente; operaciones para añadir los cinco clips después de construir la geometría. MCP admite como máximo 500 operaciones por llamada; se usaron lotes de 450.
- `auditoria_modelo.json`, `auditoria_animaciones.json`, `auditoria_recursos.json`: resultados técnicos de esta fuente. No validan Bedrock.

**Escala de estudio, por aprobar:** aproximadamente 3,55 bloques de ancho × 5,62 de alto × 8,40 de largo, incluyendo cuernos/cola. No define aún hitbox, alcance, tamaño final ni ruta del evento.

## Animaciones

Prefijo `animation.warland_venue.geode_colossus.`:

| Clip | Duración | Comportamiento de estudio |
|---|---:|---|
| `idle` | 4 s | Respiración tenue, cabeza y cola; patas compensan el movimiento vertical del torso. Bucle. |
| `walk` | 3,2 s | Cuatro apoyos desfasados, giro de patas ±11°, elevación máxima de paso 3,5 unidades; pie compensa el giro de la extremidad. Bucle en el sitio. |
| `stomp` | 2,6 s | Preparación, elevación de ambas patas delanteras y contacto en 1,30 s; recuperación con vibración breve de cristales. Vuelve al reposo. |
| `shake` | 1,4 s | Sacudida del cuerpo, cabeza, cola y geoda; pequeños movimientos secundarios de cristales. Vuelve al reposo. |
| `petrify` | 4 s | Descenso del torso 7 unidades, flexión de patas y cabeza; mantiene la postura final. No cambia la textura ni genera una montaña. |

Los nombres de huesos permanecen iguales en BB y exportaciones. No hay controladores, propiedades de entidad, partículas de juego, daño ni desplazamiento de servidor en esta revisión. Los cubos oscuros y las placas superpuestas son parte del volumen rocoso; no se exige simetría perfecta a los cristales.

## Verificación y límites

- 1218 caras con textura asignada; 0 UV fuera de 256×256, atlas opaco y JSON legibles.
- MCP: outliner, nodos listados y ausencia de cubos degenerados pasan. No se declara auditoría de todas las interpenetraciones: el solape de placas es deliberado.
- MCP animación: cinco clips, huesos/timing/apoyos/conexiones sin incidencias al muestrear a 30 Hz; tolerancia de hundimiento 0,3 unidades, sin canales Molang omitidos.
- Renderer sin advertencias del modelo. Estudio 3D, no imagen generativa que sustituya el asset. Sin bloom: la luminosidad de cristales viene del color de textura y la iluminación de estudio; no se promete emisión en Minecraft.
- Fuera de alcance: aparición, IA, ruta, drops, PvP, sonido, material de emisión, colisiones, transformación a bloques, rendimiento móvil y empaquetado.

[Preview y vídeo](../../../../previews/coloso_geoda/revision_01/README.md).

## Ítems ambiguos para la futura implementación

El documento dice diez umbrales que sueltan 2–3 fragmentos y a la vez un total garantizado de 24–30: diez sorteos independientes permiten 20–30. Habrá que definir un reparto que garantice el mínimo o aclarar ese mínimo antes de implementar. No se cambia el documento aprobado ni se decide economía en este estudio.
