# Arco de Horizonte · R1

Nueva fuente independiente; no sobrescribe revisiones de Lanza/Guadaña. Arte aprobado en `previews/armas/revision_01/fuentes/arco_de_horizonte.png`.

`exportar.py` reduce a32px con muestreo nearest y alfa binario. Conserva palas/engastes y paleta; reconstituye continuidad de la cuerda, tres tensiones y flecha de carga. `procedencia.json` fija hashes. `fuentes.json` fija las cinco referencias de Mojang por commit/hash. `addon/tools/horizon_bow_assets.mjs` produce IDs propios, cuatro meshes/posturas vanilla y selector de carga propio. UV16unidades y PNG32; `use_pixel_depth:false` evita el modo de profundidad diseñado para PNG16. Escala/agarre finales Por validar en cliente.

[Vista2D](../../../../../evidencias/0.1.53/arco_carga.png) · [Implementación y prueba](../../../../../docs/feedback/arco_horizonte_0_1_53.md).
