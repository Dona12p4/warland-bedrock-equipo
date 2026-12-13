# R19 · avance visual por fotograma

Modelo, curvas, configuración, texturas y reposos copiados intactos de R18. La novedad es `reloj.mjs`, que genera initialize/pre_animation del attachable y la referencia anim_time_update; recibe la única duración del generador. No se modifica el .bbmodel porque no cambia ninguna pose. [Informe y prueba](../../../../docs/disenos/fluidez_vanilla_0_1_44.md).

Se conservan 121 claves por canal, Catmull-Rom, 180° y fases 30/30/40 %. Runtime y hashes sincronizados por equipment_assets.mjs. Estado 0.1.44: Por validar en cliente. R18 y paquetes anteriores inmutables.
