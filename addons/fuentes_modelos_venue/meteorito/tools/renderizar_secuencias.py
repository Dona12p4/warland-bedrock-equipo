"""Reutiliza el motor instalado por Blockbench MCP sin modificarlo.

Produce fotogramas del modelo real y, opcionalmente, una aproximación de partículas.
Uso: python tools/renderizar_secuencias.py giro|caida|impacto|caida_efectos
"""
from pathlib import Path
import json
import os
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
CACHE = Path(os.environ.get('XDG_CACHE_HOME', Path.home()/'.cache'))/'blockbench-mcp-headless/render'
OUT = ROOT.parents[1]/'previews/meteorito/revision_03'
mode = sys.argv[1]
if mode not in ('giro','caida','impacto','caida_efectos','impacto_efectos'):
    raise SystemExit('Modo: giro, caida, impacto, caida_efectos o impacto_efectos')
job = {'model':str(ROOT/'meteorito_astral.bbmodel'),'output':str(OUT/('frames_'+mode)),
       'width':800 if mode in ('giro','impacto') else 1280,'height':800 if mode in ('giro','impacto') else 900,
       'frames':96 if mode=='giro' else (25 if mode=='impacto' else (61 if mode=='impacto_efectos' else 81)),
       'fps':16 if mode=='giro' else 20,'effects':mode.endswith('_efectos'),
       'start':1.3 if mode=='impacto_efectos' else 0,'crater':mode.endswith('_efectos')}
if mode.startswith('caida'):
    job['clip']='animation.warland_meteor.caida'
elif mode=='impacto':job['clip']='animation.warland_meteor.impacto'
elif mode=='impacto_efectos':job['clip']='animation.warland_meteor.caida';job['closeup']=True
job_path=OUT/('render_'+mode+'.json')
job_path.write_text(json.dumps(job,indent=2))
# El archivo temporal vive junto al motor para resolver sus paquetes Node.
engine=(CACHE/'cli.mjs').read_text().split('var HELP =',1)[0]
fd,path=tempfile.mkstemp(prefix='venue-preview-',suffix='.mjs',dir=CACHE)
try:
    with os.fdopen(fd,'w') as f:
        f.write(engine+'\n'+(HERE/'particulas_preview.mjs').read_text()+'\n'+(HERE/'crater_preview.mjs').read_text()+'\n'+(HERE/'secuencia.mjs').read_text())
    subprocess.run(['node',path,str(job_path)],check=True)
finally:
    Path(path).unlink(missing_ok=True)
