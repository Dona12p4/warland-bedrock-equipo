"""Sonda API nativa de habilidades. Solo Venue Smoke; restaura el script al salir."""
from pathlib import Path
import os,json,subprocess,time
ROOT=Path(__file__).resolve().parents[2]
SERVER=ROOT/'servidor_local'
props=(SERVER/'server.properties').read_text()
assert 'level-name=Venue Smoke\n' in props and 'server-ip=127.0.0.1\n' in props
version=json.loads((ROOT/'addon/package.json').read_text())['version']
evidence=ROOT/'evidencias'/version;evidence.mkdir(exist_ok=True)
main=SERVER/'behavior_packs/venue/scripts/main.js';original=main.read_bytes()
probe=main.parent/'abilities_probe.js';assert not probe.exists()
log=evidence/'bds_abilities.log'
if log.exists():log.rename(log.with_name(log.stem+'_'+str(time.time_ns())+log.suffix))
try:
    probe.write_bytes((ROOT/'addon/tools/native_abilities.mjs').read_bytes())
    main.write_bytes(original+b'\nimport "./abilities_probe.js";\n')
    env=os.environ.copy();env['LD_LIBRARY_PATH']=str(SERVER)
    with log.open('w') as out:
        process=subprocess.Popen([str(SERVER/'bedrock_server')],cwd=SERVER,env=env,stdin=subprocess.PIPE,stdout=out,stderr=subprocess.STDOUT,text=True)
        try:
            deadline=time.monotonic()+45
            while time.monotonic()<deadline:
                content=log.read_text()
                assert '[Venue abilities probe] FAIL' not in content,content[-4000:]
                assert process.poll() is None,'BDS terminó'
                marker='[Venue abilities probe] PASS'
                if marker in content:
                    assert not [line for line in content.splitlines() if ' ERROR]' in line or '[error]' in line.lower()],content[-4000:]
                    print(content[content.index(marker):].splitlines()[0],flush=True);break
                time.sleep(.1)
            else:raise AssertionError('Timeout '+content[-4000:])
        finally:
            if process.poll() is None:
                process.stdin.write('stop\n');process.stdin.flush();process.wait(timeout=45)
finally:
    main.write_bytes(original);probe.unlink(missing_ok=True)
