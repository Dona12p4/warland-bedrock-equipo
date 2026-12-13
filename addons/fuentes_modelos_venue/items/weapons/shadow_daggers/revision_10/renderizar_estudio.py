"""Estudio de fase fija sin autoencuadre. Intermediarios fuera del proyecto."""
from pathlib import Path
import json,subprocess,os,hashlib
R=Path(__file__).resolve().parent;cache=Path.home()/'.cache/blockbench-mcp-headless/render';tmp=Path('/tmp/venue65/render');tmp.mkdir(parents=True,exist_ok=True)
link=tmp/'node_modules'
if not link.exists():link.symlink_to(cache/'node_modules',target_is_directory=True)
job={'model':str(R/'dagas.bbmodel'),'samples':[str(R.parent/'revision_09/muestras_ataque.json'),str(R/'muestras_ataque.json')],'output':str(tmp),'report':str(R/'estudio_fijo_metricas.json'),'width':640,'height':360,'cases':[
 {'name':'r9_sincronizado','source':0,'lag':0,'smooth':False,'quantize':False,'compSmooth':False},
 {'name':'r10_gesto_suave','source':1,'lag':0,'smooth':True,'quantize':True,'compSmooth':False},
 {'name':'r10_ambas_suaves_20hz','source':1,'lag':0,'smooth':True,'quantize':True,'compSmooth':True},
 {'name':'r10_ambas_suaves_continuo','source':1,'lag':0,'smooth':True,'quantize':False,'compSmooth':True},
 {'name':'r10_comp_atras','source':1,'lag':-1/7,'smooth':True,'quantize':False,'compSmooth':True},
 {'name':'r10_comp_adelante','source':1,'lag':1/7,'smooth':True,'quantize':False,'compSmooth':True}]}
(R/'estudio_fijo_job.json').write_text(json.dumps(job,indent=2)+'\n');engine=(cache/'cli.mjs').read_text().split('var HELP =',1)[0]
script=tmp/'run.mjs';script.write_text(engine+'\n'+(R/'estudio_fijo.mjs').read_text())
subprocess.run(['node',str(script),str(R/'estudio_fijo_job.json')],check=True)
