"""Añade sólo el metadato de binding que add_group MCP no expone.
Ejecutar tras create/add_texture/edit y antes de exportar por MCP.
"""
from pathlib import Path
import json
p=Path(__file__).resolve().parent/'dagas.bbmodel'
m=json.loads(p.read_text())
for g in m['groups']:
 if g['name'] in ['daggers_fp','daggers_tp_right','daggers_tp_left']:
  hand='off_hand' if g['name']=='daggers_tp_left' else 'main_hand'
  g['bedrock_binding']="q.item_slot_to_bone_name('"+hand+"')"
p.write_text(json.dumps(m,ensure_ascii=False,indent=2)+'\n')
