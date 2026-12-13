"""Cortes únicamente del PID hijo de BDS aislado; nunca del servidor compartido."""
from pathlib import Path
import os,json,subprocess,time
ROOT=Path(__file__).resolve().parents[2];SERVER=ROOT/'servidor_local'
props=(SERVER/'server.properties').read_text()
assert 'level-name=Venue Smoke\n' in props and 'server-ip=127.0.0.1\n' in props
version=json.loads((ROOT/'addon/package.json').read_text())['version'];evidence=ROOT/'evidencias'/version
main=SERVER/'behavior_packs/venue/scripts/main.js';original=main.read_bytes();probe=main.parent/'forge_purchase_probe.js';control=main.parent/'forge_purchase_control.js'
assert not probe.exists() and not control.exists()
reports=[]
def boot(phase,cut,recipe,kill=False):
 control.write_text('export const PHASE='+json.dumps(phase)+';export const CUT='+json.dumps(cut)+';export const RECIPE='+json.dumps(recipe)+';\n')
 path=evidence/f'purchase_{recipe}_{cut}_{"kill" if kill else "stop"}_{phase}.log'
 if path.exists():path=path.with_name(path.stem+'_'+str(time.time_ns())+'.log')
 env=os.environ.copy();env['LD_LIBRARY_PATH']=str(SERVER)
 with path.open('w') as out:
  proc=subprocess.Popen([str(SERVER/'bedrock_server')],cwd=SERVER,env=env,stdin=subprocess.PIPE,stdout=out,stderr=subprocess.STDOUT,text=True)
  try:
   marker={'setup':'SETUP_PASS','cut':'CUT_READY','check':'CHECK_PASS'}[phase];deadline=time.monotonic()+45
   while time.monotonic()<deadline:
    text=path.read_text();assert '[Venue purchase probe] FAIL' not in text,text[-5000:];assert proc.poll() is None,'BDS terminó antes del punto'
    if '[Venue purchase probe] '+marker in text:
     line=next(x for x in text.splitlines() if '[Venue purchase probe] '+marker in x)
     assert not any(' ERROR]' in x or '[error]' in x.lower() for x in text.splitlines()),text[-5000:]
     print(line,flush=True);reports.append({'phase':phase,'cut':cut,'recipe':recipe,'mode':'SIGKILL' if kill else 'stop','log':path.name,'result':line});break
    time.sleep(.1)
   else:raise AssertionError('Timeout '+str(path))
   if kill:proc.kill();proc.wait(timeout=15)
   else:proc.stdin.write('stop\n');proc.stdin.flush();proc.wait(timeout=35)
  finally:
   if proc.poll() is None:
    proc.stdin.write('stop\n');proc.stdin.flush()
    try:proc.wait(timeout=35)
    except subprocess.TimeoutExpired:proc.kill();proc.wait(timeout=10)
try:
 probe.write_bytes((ROOT/'addon/tools/native_forge_purchase.mjs').read_bytes());main.write_bytes(original+b'\nimport "./forge_purchase_probe.js";\n')
 # Parciais durables (stop) y pérdida abrupta (kill), cada caso parte de un baseline guardado.
 for recipe,cut,kill in [('scythe','1',False),('scythe','2',False),('scythe','3',False),('daggers','1',False),('bow','2',False),('spear','2',False),('scythe','1',True),('scythe','2',True),('scythe','3',True),('scythe','committed',True)]:
  boot('setup',cut,recipe);boot('cut',cut,recipe,kill);boot('check',cut,recipe)
 (evidence/'purchase_crash_matrix.json').write_text(json.dumps(reports,indent=2,ensure_ascii=False))
finally:
 main.write_bytes(original);probe.unlink(missing_ok=True);control.unlink(missing_ok=True)
