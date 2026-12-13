"""Cocción y reinicio en Venue Smoke. Nunca apunta al servidor compartido."""
from pathlib import Path
import json,os,subprocess,time
ROOT=Path(__file__).resolve().parents[2]
SERVER=ROOT/'servidor_local'
VERSION=json.loads((ROOT/'addon/package.json').read_text())['version']
EVIDENCE=ROOT/'evidencias'/VERSION
props=(SERVER/'server.properties').read_text()
assert 'level-name=Venue Smoke\n' in props and 'server-ip=127.0.0.1\n' in props
main=SERVER/'behavior_packs/venue/scripts/main.js';original=main.read_bytes()
probe=main.parent/'astral_probe.js';assert not probe.exists()
try:
    probe.write_bytes((ROOT/'addon/tools/native_astral.mjs').read_bytes())
    main.write_bytes(original+b'\nimport "./astral_probe.js";\n')
    for phase in ['SMELT_PASS','RELOAD_PASS']:
        log=EVIDENCE/f'bds_astral_{phase.lower()}.log'
        env=os.environ.copy();env['LD_LIBRARY_PATH']=str(SERVER)
        with log.open('w') as out:
            p=subprocess.Popen([str(SERVER/'bedrock_server')],cwd=SERVER,env=env,stdin=subprocess.PIPE,stdout=out,stderr=subprocess.STDOUT,text=True)
            try:
                deadline=time.monotonic()+50
                while time.monotonic()<deadline:
                    text=log.read_text()
                    assert '[Venue astral probe] FAIL' not in text,text
                    assert p.poll() is None,'BDS terminó'
                    marker='[Venue astral probe] '+phase
                    if marker in text:
                        errors=[line for line in text.splitlines() if ' ERROR]' in line or '[error]' in line.lower()]
                        assert not errors,errors
                        print(text[text.index(marker):].splitlines()[0],flush=True);break
                    time.sleep(.1)
                else:raise AssertionError('Timeout '+phase)
            finally:
                if p.poll() is None:p.stdin.write('stop\n');p.stdin.flush();p.wait(timeout=45)
finally:
    main.write_bytes(original);probe.unlink(missing_ok=True)
