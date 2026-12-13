"""Carga y reinicio limpio de armas/forja, exclusivamente en Venue Smoke."""
from pathlib import Path
import os,json,subprocess,time
ROOT=Path(__file__).resolve().parents[2]
SERVER=ROOT/'servidor_local'
props=(SERVER/'server.properties').read_text()
assert 'level-name=Venue Smoke\n' in props and 'server-ip=127.0.0.1\n' in props
version=json.loads((ROOT/'addon/package.json').read_text())['version']
evidence=ROOT/'evidencias'/version;evidence.mkdir(exist_ok=True)
main=SERVER/'behavior_packs/venue/scripts/main.js';original=main.read_bytes()
probe=main.parent/'equipment_probe.js';assert not probe.exists()
try:
    probe.write_bytes((ROOT/'addon/tools/native_equipment.mjs').read_bytes())
    main.write_bytes(original+b'\nimport "./equipment_probe.js";\n')
    for stage in ['PREPARE_PASS','RELOAD_PASS']:
        log=evidence/f'bds_equipment_{stage.lower()}.log'
        if log.exists():log.rename(log.with_name(log.stem+'_'+str(time.time_ns())+log.suffix))
        env=os.environ.copy();env['LD_LIBRARY_PATH']=str(SERVER)
        with log.open('w') as out:
            process=subprocess.Popen([str(SERVER/'bedrock_server')],cwd=SERVER,env=env,stdin=subprocess.PIPE,stdout=out,stderr=subprocess.STDOUT,text=True)
            try:
                deadline=time.monotonic()+45
                while time.monotonic()<deadline:
                    text=log.read_text()
                    assert '[Venue equipment probe] FAIL' not in text,text
                    assert process.poll() is None,'BDS terminó'
                    marker='[Venue equipment probe] '+stage
                    if marker in text:
                        errors=[line for line in text.splitlines() if ' ERROR]' in line or '[error]' in line.lower()]
                        assert not errors,errors
                        print(text[text.index(marker):].splitlines()[0],flush=True)
                        break
                    time.sleep(.1)
                else:raise AssertionError('Timeout '+stage+'\n'+text[-4000:])
            finally:
                if process.poll() is None:
                    process.stdin.write('stop\n');process.stdin.flush();process.wait(timeout=45)
finally:
    main.write_bytes(original);probe.unlink(missing_ok=True)
