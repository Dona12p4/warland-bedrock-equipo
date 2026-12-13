# Herrero R4 · aprobado e integrado en 0.1.68

Solicitud: revisar `Herrero.mp4` actualizado (77,350066 s), retrasar pared/horno/fogata un bloque, adelantar NPC/afiladora, conservar únicamente el barril de esquina y retirar mesa/loseta. El usuario confirma también adelantar el yunque para mantener el puesto de martillado. Carpa sin cambios.

`campamento.mjs`: plan preparado de **30 bloques**, dentro de 7 × 7, un barril en (-3,0,-3). Frente = Z negativo. Pared Z 2→3; horno/fogata 1→2; afiladora -2→-3; yunque -1→-2; NPC 0→-1. Sin destinos duplicados ni bloque sólido en el nuevo puesto del NPC. Conectado al generador mediante `integracion.mjs`; el adaptador consume `npcOffset`. Los registros anteriores siguen retirando sus posiciones guardadas, no las nuevas.

`herrero.bbmodel`: 33 cubos originales, rig y animaciones exactos de R3. Textura y UV por cara editadas mediante MCP Blockbench; geometría y dimensiones sin cambios. `preparar_textura.py` genera atlas original y operaciones reproducibles `textura.ops.json`, aplicables con `bbmodel_edit` sobre una copia de R3. Mantiene cara vanilla, ropa de turquesa/púrpura y añade costuras, bolsillo, desgaste discreto, pliegues y definición del metal.

Píxeles enteros, sin suavizado ni material luminoso. Atlas 512 × 512 para regiones independientes de caras; densidad aproximada 16 texeles/bloque (redondeo a un mínimo de un texel para piezas fraccionarias). No es una textura HD de 512 por bloque. La cara conserva los texeles oficiales derivados en R3; el resto es autoría de esta revisión. `textura_regiones.json` contiene paletas, UV y hash.

`comprobacion.json`: 198 caras opacas dentro del atlas, rig/animación/volúmenes intactos y 358 archivos protegidos sin cambios. MCP sin errores/avisos en referencias, nodos y cubos degenerados. Son comprobaciones de archivos, no validación en Minecraft.

[Preview comparativa](../../../previews/herrero/revision_04/index.html). **Arte aprobado por el usuario.** `herrero.geo.json` y `herrero.animation.json` exportados del `.bbmodel` mediante MCP Blockbench, sin piezas omitidas. Integración en 0.1.68 Por validar en cliente. El PNG aprobado se copia sin transformaciones. [Prueba breve](../../../docs/feedback/herrero_r4_0_1_68.md).
