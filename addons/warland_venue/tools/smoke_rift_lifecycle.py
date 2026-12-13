"""Apertura y entrada con participante simulado, reinicio real del BDS y restauración."""
from io import BytesIO
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time
import zipfile

venue = Path(__file__).resolve().parents[2]
anvil_recovery = sys.argv[1:] == ["--anvil-recovery"]
anvil = sys.argv[1:] == ["--anvil"]
enchant_combat = sys.argv[1:] == ["--rift-enchant-combat"]
loot = sys.argv[1:] == ["--loot"]
kinetic = sys.argv[1:] == ["--kinetic"]
wave_motion = sys.argv[1:] == ["--wave-motion"]
resilience = sys.argv[1:] == ["--herald-resilience"]
balance = sys.argv[1:] in (["--herald-balance"], ["--herald-peaceful"])
if sys.argv[1:] and not (anvil_recovery or anvil or enchant_combat or kinetic or balance or wave_motion or loot or resilience):
    raise SystemExit("Opciones: --anvil-recovery, --anvil, --rift-enchant-combat, --kinetic, --herald-balance, --herald-peaceful, --herald-resilience, --wave-motion o --loot")
with tempfile.TemporaryDirectory(prefix="venue-rift-lifecycle-") as tmp:
    stage = Path(tmp)
    with zipfile.ZipFile(venue / "integracion_servidor/actualizaciones/1.26.70.3/servidor.zip") as z:
        z.extractall(stage)
    binary = stage / "bedrock_server"
    binary.chmod(0o755)
    world = stage / "worlds/Prueba"
    world.mkdir(parents=True)
    data = (venue/"servidor_local/worlds/Venue Smoke/level.dat").read_bytes()
    key = b'\x0a\x0b\x00experiments'
    assert data.count(key)==1
    body = data[8:].replace(key,key+b'\x01\x08\x00gametest\x01').replace(b'experiments_ever_used\0',b'experiments_ever_used\1').replace(b'saved_with_toggled_experiments\0',b'saved_with_toggled_experiments\1')
    (world/"level.dat").write_bytes(data[:4]+len(body).to_bytes(4,"little")+body)
    for kind in ("behavior","resource"):
        pack = stage / f"{kind}_packs/venue"
        shutil.copytree(venue/"addon"/f"{kind}_packs",pack)
        manifest = json.loads((pack/"manifest.json").read_text())
        header = manifest["header"]
        (world/f"world_{kind}_packs.json").write_text(json.dumps([{"pack_id":header["uuid"],"version":header["version"]}]))
        if kind=="behavior":
            manifest["dependencies"].append({"module_name":"@minecraft/server-gametest","version":"1.0.0-beta"})
            (pack/"manifest.json").write_text(json.dumps(manifest))
    scripts = stage/"behavior_packs/venue/scripts"
    if anvil_recovery:
        # Start interrupted jobs with the last release that accepted them; resume with today's code.
        with zipfile.ZipFile(venue/"paquetes/warland_venue_0.1.108.mcaddon") as archive:
            with zipfile.ZipFile(BytesIO(archive.read("warland_venue_BP_0.1.108.mcpack"))) as bp:
                (scripts/"bedrock/LegacyRiftAnvil.js").write_bytes(bp.read("scripts/bedrock/RiftAnvilTransaction.js"))
        shutil.copyfile(venue/"addon/tools/rift_anvil_recovery_probe.mjs",scripts/"rift_probe.js")
    elif anvil:
        shutil.copyfile(venue/"addon/tools/rift_anvil_probe.mjs",scripts/"rift_probe.js")
    elif enchant_combat:
        shutil.copyfile(venue/"addon/tools/rift_enchant_combat_probe.mjs",scripts/"rift_probe.js")
    elif resilience:
        # Inject a disposable session provider into the installed participation
        # subscriber. Preserve the production order of all damage listeners.
        participation = scripts/"bedrock/RiftParticipation.js"
        source = participation.read_text()
        entry = "function registerRiftParticipation(fight, save) {"
        assert source.count(entry) == 1
        source = source.replace(entry, entry + """
    const session = fight, persist = save;
    fight = () => probeFight ?? session();
    save = r => { if (r !== probeFight) persist(r); };
""")
        participation.write_text(source + "\nlet probeFight; export function setProbeFight(r) { probeFight = r; }\n")
        shutil.copyfile(venue/"addon/tools/herald_resilience_probe.mjs",scripts/"rift_probe.js")
    elif loot:
        shutil.copyfile(venue/"addon/tools/rift_loot_probe.mjs",scripts/"rift_probe.js")
    elif wave_motion:
        shutil.copyfile(venue/"addon/tools/rift_wave_motion_probe.mjs",scripts/"rift_probe.js")
    elif balance:
        shutil.copyfile(venue/"addon/tools/herald_balance_probe.mjs",scripts/"rift_probe.js")
    elif kinetic:
        shutil.copyfile(venue/"addon/estudios/grietas/salto_bds.mjs",scripts/"rift_probe.js")
    else:
        chest_ui = scripts/"bedrock/RiftChest.js"
        native_show = "await form.show(p)"
        client_ui = chest_ui.read_text()
        assert client_ui.count(native_show) == 1
        chest_ui.write_text(client_ui.replace(native_show, "await globalThis.riftTestAnswer(p,rows)"))
        with (scripts/"bedrock/VoidRift.js").open("a") as f:
            f.write("\nexport const probeSession=()=>active, probeClose=closeRift;\n")
        shutil.copyfile(venue/"addon/tools/rift_lifecycle_probe.mjs",scripts/"rift_probe.js")
    with (scripts/"main.js").open("a") as f:
        f.write('\nimport "./rift_probe.js";\n')
    port = 19578 if anvil_recovery else 19574 if anvil else 19570 if enchant_combat else 19560 if resilience else 19554 if loot else 19546 if wave_motion else 19490 if sys.argv[1:] == ["--herald-peaceful"] else 19486 if balance else 19532 if kinetic else 19482
    difficulty = "normal" if enchant_combat or sys.argv[1:] == ["--herald-balance"] else "peaceful"
    (stage/"server.properties").write_text(f"level-name=Prueba\nserver-port={port}\nserver-portv6={port+1}\nserver-udp-ports={port}\ntransport=nethernet\nenable-lan-visibility=false\nonline-mode=false\nallow-cheats=true\ndifficulty={difficulty}\nview-distance=4\ntick-distance=4\ncontent-log-console-output-enabled=true\n")
    tag = "[RiftAnvil] " if anvil or anvil_recovery else "[RiftEnchantCombat] " if enchant_combat else "[HeraldLife] " if resilience else "[RiftLoot] " if loot else "[WaveMotion] " if wave_motion else "[HeraldoBalance] " if balance else "[Salto] " if kinetic else "[RiftRuntime] "
    for expected in (("SAVED","PASS") if resilience else ("PASS",) if anvil_recovery or anvil or enchant_combat or kinetic or balance or wave_motion or loot else ("REWARD_READY","EXIT_PASS","RESTORE_PASS")):
        log = stage/"smoke.log"
        with log.open("w") as out:
            proc = subprocess.Popen([str(binary)],cwd=stage,env=dict(os.environ,LD_LIBRARY_PATH=str(stage)),stdin=subprocess.PIPE,stdout=out,stderr=subprocess.STDOUT,text=True)
            try:
                for _ in range(400 if balance or expected=="REWARD_READY" else 200):
                    text=log.read_text(errors="replace")
                    if tag+expected in text:
                        print("\n".join(line for line in text.splitlines() if tag in line),flush=True)
                        break
                    if tag+"FAIL" in text or proc.poll() is not None:
                        raise RuntimeError(text[-4000:])
                    time.sleep(.3)
                else:
                    raise RuntimeError(text[-4000:])
            finally:
                if proc.poll() is None:
                    proc.stdin.write("stop\n")
                    proc.stdin.flush()
                    proc.wait(timeout=45)
