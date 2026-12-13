# R16 · propuesta de corte continuo (no integrada)

[Revisión y límites](../../../../docs/feedback/revision_guadana_r16.md) · [Vídeo](../../../../previews/armas/revision_16/revision_guadana_r16.mp4).

Fuente editable: `guadana.bbmodel` / `guadana_blockbench4.bbmodel`; configuración `barrido.config.json`; cálculo `calcular_barrido.py`; claves `barrido.json`; exportación `void_scythe.animation.json`; hashes `exportacion.json`. Geometría idéntica aR15.

`propuesta_item.json` solo añade can_destroy_in_creative=false; no instalado. Regla de supervivencia pendiente de precisar. `comprobar_estudio.py` ejecuta seis pruebas sin compilar/publicar addon. `preparar_render_estudio.py` reutiliza el motor MCP instalado para crear un renderer temporal de cámara fija: ejecutar desde la raíz del workspace y después usar el estudio_fp.bbmodel de previews. El estudio suma reposo+ataque para el renderer y **no debe exportarse al juego**.

No cambiar el generador activo hasta aprobación del vídeo.0.1.41/R15 sigue instalada. No se crea0.1.42 todavía.
