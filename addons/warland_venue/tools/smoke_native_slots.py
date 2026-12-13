"""Sonda nativa temporal en Venue Smoke; restaura los scripts del candidato al salir."""
from pathlib import Path
import os,subprocess,time,json
ROOT=Path(__file__).resolve().parents[2]
SERVER=ROOT/'servidor_local'
VERSION=json.loads((ROOT/'addon/package.json').read_text())['version']
EVIDENCE=ROOT/'evidencias'/VERSION
assert 'level-name=Venue Smoke\n' in (SERVER/'server.properties').read_text()
assert 'server-ip=127.0.0.1\n' in (SERVER/'server.properties').read_text()
main=SERVER/'behavior_packs/venue/scripts/main.js';original=main.read_bytes()
probe=main.parent/'native_slots_probe.js';assert not probe.exists()
log=EVIDENCE/'bds_native_slots.log';p=None
try:
    probe.write_bytes((ROOT/'addon/tools/native_inventory_slots.mjs').read_bytes())
    main.write_bytes(original+b'\nimport "./native_slots_probe.js";\n')
    env=os.environ.copy();env['LD_LIBRARY_PATH']=str(SERVER)
    with log.open('w') as out:
        p=subprocess.Popen([str(SERVER/'bedrock_server')],cwd=SERVER,env=env,stdin=subprocess.PIPE,stdout=out,stderr=subprocess.STDOUT,text=True)
        deadline=time.monotonic()+35
        while time.monotonic()<deadline:
            text=log.read_text()
            if '[Venue native probe] FAIL' in text:raise AssertionError(text[text.index('[Venue native probe] FAIL'):])
            if '[Venue native probe] PASS' in text:
                errors=[l for l in text.splitlines() if ' ERROR]' in l or '[error]' in l.lower()]
                assert not errors,errors
                print(text[text.index('[Venue native probe] PASS'):].splitlines()[0],flush=True);break
            if p.poll() is not None:raise AssertionError('BDS terminó')
            time.sleep(.1)
        else:raise AssertionError('No terminó la sonda nativa')
        p.stdin.write('stop\n');p.stdin.flush();p.wait(timeout=45)
finally:
    if p and p.poll() is None:p.stdin.write('stop\n');p.stdin.flush();p.wait(timeout=45)
    main.write_bytes(original);probe.unlink()
