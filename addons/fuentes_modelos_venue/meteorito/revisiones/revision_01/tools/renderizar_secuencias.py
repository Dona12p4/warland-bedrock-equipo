"""Reutiliza el motor instalado por Blockbench MCP sin modificarlo.

Produce fotogramas de los recursos reales, sin efectos de juego simulados.
Uso: python tools/renderizar_secuencias.py giro|caida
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
OUT = ROOT.parents[1]/'previews/meteorito/revision_01'
mode = sys.argv[1]
if mode not in ('giro','caida'):
    raise SystemExit('Modo: giro o caida')
job = {'model':str(ROOT/'meteorito_astral.bbmodel'),'output':str(OUT/('frames_'+mode)),
       'width':720 if mode=='giro' else 960,'height':720,'frames':96 if mode=='giro' else 120,
       'fps':16 if mode=='giro' else 20}
if mode=='caida':
    job['clip']='animation.warland_meteor.caida'
job_path=OUT/('render_'+mode+'.json')
job_path.write_text(json.dumps(job,indent=2))
# El archivo temporal vive junto al motor para resolver sus paquetes Node.
engine=(CACHE/'cli.mjs').read_text().split('var HELP =',1)[0]
fd,path=tempfile.mkstemp(prefix='venue-preview-',suffix='.mjs',dir=CACHE)
try:
    with os.fdopen(fd,'w') as f:
        f.write(engine+'\n'+(HERE/'secuencia.mjs').read_text())
    subprocess.run(['node',path,str(job_path)],check=True)
finally:
    Path(path).unlink(missing_ok=True)
