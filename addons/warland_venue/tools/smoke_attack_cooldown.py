"""Cadencia/cancelación API nativa; solo Venue Smoke ya instalado. Sin Player/HUD."""
from pathlib import Path
import json,time
from smoke_terrain import Server,isolation_guard
ROOT=Path(__file__).resolve().parents[2]
version=json.loads((ROOT/'addon/package.json').read_text())['version']
isolation_guard(version)
evidence=ROOT/'evidencias'/version;evidence.mkdir(exist_ok=True)
main=ROOT/'servidor_local/behavior_packs/venue/scripts/main.js'
original=main.read_bytes();probe=main.parent/'attack_probe.js';assert not probe.exists()
log=evidence/'bds_cadencia.log'
if log.exists():log.rename(log.with_name(log.stem+'_'+str(time.time_ns())+log.suffix))
server=None
try:
    probe.write_bytes((ROOT/'addon/tools/native_attack_cooldown.mjs').read_bytes())
    main.write_bytes(original+b'\nimport "./attack_probe.js";\n')
    server=Server(evidence,version,log.name);server.start_ready()
    output=server.wait(r'\[Venue attack probe\] (PASS|FAIL)',timeout=30)
    server.clean_log();assert '[Venue attack probe] PASS' in output,output[-3000:]
    print(output[output.index('[Venue attack probe] PASS'):].splitlines()[0])
finally:
    try:
        if server:server.stop()
    finally:
        main.write_bytes(original);probe.unlink(missing_ok=True)
