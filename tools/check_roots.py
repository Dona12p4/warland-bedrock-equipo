"""Use the previously verified, closed WARLAND BDS lab. No save or user-world input."""
from pathlib import Path
import argparse, hashlib, json, shutil, importlib.util
root=Path(__file__).resolve().parents[1]
args=argparse.ArgumentParser()
args.add_argument('candidate',type=Path)
args.add_argument('lab',type=Path)
args.add_argument('label')
a=args.parse_args()
lab=a.lab.resolve(strict=True)
base=lab.parents[2]
assert lab.name=='server' and lab.parent.name=='book-menu4' and lab.parents[1].name=='.local'
assert a.label.isalnum() and not (lab/'.native-probe.lock').exists()
assert hashlib.file_digest((lab/'bedrock_server.exe').open('rb'),'sha256').hexdigest()=='d3a63550e2a8c414941cfed0db71460ecf02b5abb62ce63d65eb9a44b6f684dd'
# Use the helper attached to that checkout for the .local confinement and exclusive lock.
helper=base/'tools/verify_unified_native.py'
spec=importlib.util.spec_from_file_location('wl_lab',helper)
mod=importlib.util.module_from_spec(spec)
# The wider cave sample needs more time than the eight-second registry smoke test.
# Delay that test in this process only, keeping its full checks and cleanup.
source=helper.read_text(encoding='utf8')
assert source.count('},160);')==1
exec(compile(source.replace('},160);','},540);'),str(helper),'exec'),mod.__dict__)
assert not any(not v.get('ExecutablePath') or Path(v['ExecutablePath']).parent==lab for v in mod.processes())
out=base/'.local'/('amber-test-'+a.label)
stage=root/'.local'/('root-probe-'+a.label);stage.mkdir(parents=True)
for kind in ('WARLAND_BP','WARLAND_RP'):
 shutil.copytree(a.candidate/kind,stage/kind)
bp=stage/'WARLAND_BP'
with (bp/'scripts/main.js').open('a',encoding='utf8') as f:
 f.write('\n'+(root/'tools/probes/root-native-probe.js').read_text(encoding='utf8'))
manifest=mod.read(bp/'manifest.json')
manifest['dependencies'].append({'module_name':'@minecraft/server-gametest','version':'1.0.0-beta'})
mod.write(bp/'manifest.json',manifest)
try:
 mod.run(stage,lab,out,port=19732,expected_server_version='1.26.70.3',reuse_lab=lab,
         closed_world=base/'.local/server/worlds/WARLAND_LAB')
finally:
 for file in ('native.log','native.json'):
  if (out/file).exists():shutil.copy2(out/file,stage/file)
log=(stage/'native.log').read_text(encoding='utf8')
result=json.loads(next(l.split('[ROOT_RESULT] ',1)[1] for l in log.splitlines() if '[ROOT_RESULT] ' in l))
hashes=mod.read(a.candidate/'consolidation.json')['outputHashes']
compared=0
for file,expected in hashes.items():
 if file in ['WARLAND_BP/manifest.json','WARLAND_BP/scripts/main.js']:continue
 path,rel=file.split('/',1)
 game=out/'server/worlds/WARLAND_LAB'/('behavior_packs' if path=='WARLAND_BP' else 'resource_packs')/file
 assert hashlib.sha256(game.read_bytes()).hexdigest()==expected,file
 compared+=1
result.update(compared=compared,candidateSha256=hashlib.sha256((a.candidate/'WARLAND.mcaddon').read_bytes()).hexdigest())
mod.write(stage/'roots.json',result)
print(result.get('error'),result['errors'],len(result['checks']),result['checks'][-1:])
if not result['passed']:raise RuntimeError('Root checks failed')
