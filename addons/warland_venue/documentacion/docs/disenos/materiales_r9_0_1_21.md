# Materiales R 9 · 0.1.21

El usuario aprueba la lámina y autoriza integrarla: «Me parecen buenas puedes añadirlas para verlas en el juego». Estado: **Por validar en cliente**. Sin cambios de forma ni mecánicas.

Se sustituyen cinco PNG: corteza 16, núcleo 16, atlas de entidad 512, atlas de corteza legible 512 y Fragmento astral 16. El atlas mantiene UV y alfa históricos; cada cara conserva 16 texeles por bloque. El cambio es la escala del motivo, la paleta y la silueta del ítem; no se reduce todo el atlas a 16.

Corteza gris violácea de seis tonos, sin señal lila de mineral. Núcleo sobre la misma base, con 40/256 texeles lilas y acentos turquesa: los ocho recortes cumplen el criterio 37–55 vigente. Fragmento estrecho, quebrado y transparente, inspirado en la silueta de eco; diseño propio. Continúan 24 núcleos, mismos estados, herramienta, sello, loot y luz 8.

Fuentes artísticas realizadas con imagegen integrado; [prompts y fuentes](../../models_src/meteorito/revisiones/revision_09/materiales/fuentes/). Exportación técnica reproducible con Node: paleta discreta, reducción de vetas por cobertura 25% para conservar líneas finas, ítem con recorte alfa y nearest, empaquetado en máscaraUV previa. No hay copia de píxeles de recursos vanilla. El generador depende de sharp instalado por el renderizador Blockbench; no es dependencia del addon en Bedrock.

[Modelo de estudio de día](../../previews/meteorito/revision_09/candidato_dia.png), [noche](../../previews/meteorito/revision_09/candidato_noche_estudio.png) y [fragmento ampliado](../../previews/meteorito/revision_09/fragment_ampliado.png). Son renders de estudio, sin reproducir exactamente la iluminación de Bedrock.

No se cambia geometría, animaciones, partículas, audio, cámara, terreno, tiempos, daño, empuje, persistencia, controles o identificadores. Los paquetes anteriores siguen inmutables. No se añade interruptor por un reemplazo de materiales compatible.

Comprobación:419 pruebas automáticas; auditorías de igualdad mecánica, alfa, parches, UV y 24 núcleos. Carga BDS focal separada; no se repite matriz de terrenos sin cambios. La prueba humana se limita al nuevo aspecto y legibilidad. Hito 0 A en espera por prioridad del usuario, sin declarar Hecho.
