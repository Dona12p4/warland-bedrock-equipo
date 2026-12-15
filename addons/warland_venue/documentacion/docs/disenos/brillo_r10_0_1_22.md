# Aclarado R10 ·0.1.22

Autorización: el usuario acepta el funcionamiento de «Diseño.mp4» y solicita que los bloques se vean más brillantes. Se ajusta únicamente la paleta del cuerpo y bloques; el fragmento permanece idéntico.

Cuatro PNG cambian: roca16, núcleo16 y los dos atlas512. Se conserva cada píxel de la distribución, máscaras lilas, alfa y UV. La guía de color se editó con imagegen; se extrae una paleta discreta y se aplica al PNG nativo mediante el generador existente. Lila claro conserva saturación para distinguir mineral de roca. Sin bloom ni cambios de material, luz emitida8, geometría, cámara, partículas, sonido, daño o menú.

La luma sRGB ponderada del tile de roca sube de62,39 a87,65, aproximadamente40%; es una medición del PNG, no una promesa de brillo en el motor. Todos los ocho recortes mantienen40texeles lilas y roca cero. [Comprobación](../../evidencias/0.1.22/materiales_verificados.json). La distribución de los24núcleos no cambia.

[Comparación con iluminación idéntica](../../previews/meteorito/revision_10/comparativa_r9_r10.png): R10 a la izquierda, R9 a la derecha. [Noche de estudio](../../previews/meteorito/revision_10/candidato_noche_estudio.png). Estos renders no sustituyen Bedrock. Sólo se solicita una inspección nocturna de roca y núcleo; no repetir mecánicas ya aceptadas. Estado: Por validar en cliente.
