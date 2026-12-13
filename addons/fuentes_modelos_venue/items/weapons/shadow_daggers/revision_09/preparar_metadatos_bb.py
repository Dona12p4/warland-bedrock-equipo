"""Metadatos de animación no expuestos por bbmodel_edit. No toca geometría.
Ejecutar sobre la copia de R8 antes de aplicar operaciones MCP R9.
"""
from pathlib import Path
import json
p=Path(__file__).resolve().parent/'dagas.bbmodel';m=json.loads(p.read_text())
m['animations'][0]['snapping']=64
m['animations'][0]['anim_time_update']='v.venue_daggers_attack'
p.write_text(json.dumps(m,ensure_ascii=False,indent=2)+'\n')
