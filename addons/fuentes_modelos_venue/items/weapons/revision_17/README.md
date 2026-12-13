# R17 · horizontal y media vuelta (propuesta)

[Vídeo](../../../../previews/armas/revision_17/revision_guadana_r17.mp4) · [Revisión y cálculo](../../../../docs/feedback/revision_guadana_r17.md).

Tumbar30%, barrer180° en horizontal30%, recuperar40%. Ciclo nominal0,70s; fuente de duración activa sin cambios. Guadaña y reposos originales intactos.

`calcular_barrido.py` genera offsets compensados; `barrido.config.json` configura fases/desplazamiento/grados. `guadana.bbmodel` y copia4 son las fuentes editables; `void_scythe.animation.json` su exportación. `comprobar_estudio.py` ejecuta seis pruebas sin tocar el addon. `preparar_render_estudio.py` prepara el motor temporal; `montar_video_estudio.py` monta las dos vistas ya renderizadas. Estudio_fp.bbmodel de previews suma reposo+ataque para visualizar: no exportar ese auxiliar al juego.

Estado: pendiente de revisión. R16 y versiones publicadas intactas. Generador/servidor permanecen enR15/0.1.41. `propuesta_item.json` conserva la propuesta de bloqueo de bloques en creativo, no instalada.
