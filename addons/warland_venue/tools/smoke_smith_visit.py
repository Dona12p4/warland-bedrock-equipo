"""Cuatro arranques de BDS temporal aislado; nunca toca el servicio compartido."""
from pathlib import Path
import tempfile,zipfile,shutil,json,subprocess,os,time
root=Path(__file__).resolve().parents[2];e=root/'evidencias/0.1.74';stage=Path(tempfile.mkdtemp(prefix='venue-smith-074-'))
with zipfile.ZipFile(root/'integracion_servidor/actualizaciones/1.26.70.3/servidor.zip') as z:z.extractall(stage)
(stage/'bedrock_server').chmod(0o755)
for kind in ['behavior','resource']:
 shutil.copytree(root/'addon'/f'{kind}_packs',stage/f'{kind}_packs/venue')
 h=json.loads((root/'addon'/f'{kind}_packs/manifest.json').read_text())['header'];w=stage/'worlds/Smith isolated';w.mkdir(parents=True,exist_ok=True)
 (w/f'world_{kind}_packs.json').write_text(json.dumps([{'pack_id':h['uuid'],'version':h['version']}]))
(stage/'server.properties').write_text('''server-name=Venue Smith isolated
level-name=Smith isolated
level-seed=731960
level-type=FLAT
server-ip=127.0.0.1
server-port=19242
server-portv6=19243
server-udp-ports=19242
transport=nethernet
enable-lan-visibility=false
online-mode=false
allow-list=false
allow-cheats=true
max-players=1
view-distance=4
tick-distance=4
content-log-console-output-enabled=true
''')
scripts=stage/'behavior_packs/venue/scripts';main=scripts/'main.js';main.write_text(main.read_text()+'\nimport "./smith_probe.js";\n');shutil.copy2(root/'addon/tools/native_smith_visit.mjs',scripts/'smith_probe.js')
(e/'isolated_path.txt').write_text(str(stage)+'\n');env=os.environ.copy();env['LD_LIBRARY_PATH']=str(stage)
for phase,marker in [('setup','SETUP_PASS'),('resume','RESUME_PASS'),('expire','EXPIRE_PASS'),('search','SEARCH_PASS')]:
 (scripts/'smith_probe_control.js').write_text('export const PHASE='+json.dumps(phase)+';\n');log=e/f'smith_{phase}.log'
 with log.open('w') as f:
  proc=subprocess.Popen([str(stage/'bedrock_server')],cwd=stage,env=env,stdin=subprocess.PIPE,stdout=f,stderr=subprocess.STDOUT,text=True)
  try:
   deadline=time.monotonic()+(180 if phase=='search' else 85)
   while time.monotonic()<deadline:
    text=log.read_text();assert '[Venue smith probe] FAIL' not in text,text[-5500:];assert proc.poll() is None,text[-4500:]
    if '[Venue smith probe] '+marker in text:
     print(next(l for l in text.splitlines() if '[Venue smith probe] '+marker in l),flush=True);break
    time.sleep(.2)
   else:raise AssertionError('Timeout '+str(log))
  finally:
   if proc.poll() is None:
    proc.stdin.write('stop\n');proc.stdin.flush()
    try:proc.wait(timeout=35)
    except subprocess.TimeoutExpired:proc.kill();proc.wait(timeout=10)
print('ISOLATED_PASS '+str(stage),flush=True)
