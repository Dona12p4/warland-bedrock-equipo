"""Prepara un BDS de ensayo aislado. No modifica el servidor de Sports ni copia sus mundos/identidad."""
from pathlib import Path
import json,shutil
ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT.parents[1]/'servidor_pruebas_bedrock'
TARGET=ROOT.parent/'servidor_local'
TARGET.mkdir(exist_ok=True)
for name in ['definitions','config','data','treatments']:
    if (SOURCE/name).is_dir() and not (TARGET/name).exists():
        shutil.copytree(SOURCE/name,TARGET/name)
for pack in ['behavior_packs','resource_packs']:
    (TARGET/pack).mkdir(exist_ok=True)
    for source in (SOURCE/pack).iterdir():
        if (source.name.startswith('vanilla') or source.name in ['server_library','server_ui_library','server_editor_library']) and source.is_dir() and not (TARGET/pack/source.name).exists():
            shutil.copytree(source,TARGET/pack/source.name)
    # Solo el pack Venue aislado: quitar recursos retirados, sin tocar el mundo.
    destination=TARGET/pack/'venue'
    assert not destination.is_symlink(), 'El pack aislado no puede apuntar fuera'
    if destination.exists():shutil.rmtree(destination)
    shutil.copytree(ROOT/pack,destination)
if not (TARGET/'bedrock_server').exists():
    shutil.copy2(SOURCE/'bedrock_server',TARGET/'bedrock_server')
for name in ['profanity_filter.wlist','packetlimitconfig.json']:
    shutil.copy2(SOURCE/name,TARGET/name)
(TARGET/'server.properties').write_text('''server-name=Venue isolated smoke
gamemode=creative
difficulty=peaceful
allow-cheats=true
online-mode=false
allow-list=false
server-port=19192
server-portv6=19193
transport=nethernet
server-ip=127.0.0.1
enable-lan-visibility=false
max-players=1
view-distance=4
tick-distance=4
level-name=Venue Smoke
level-seed=731960
level-type=FLAT
default-player-permission-level=operator
texturepack-required=true
content-log-file-enabled=true
content-log-console-output-enabled=true
script-watchdog-enable=true
''')
world=TARGET/'worlds/Venue Smoke';world.mkdir(parents=True,exist_ok=True)
for pack,name in [('behavior_packs','world_behavior_packs.json'),('resource_packs','world_resource_packs.json')]:
    m=json.loads((ROOT/pack/'manifest.json').read_text())['header']
    (world/name).write_text(json.dumps([{'pack_id':m['uuid'],'version':m['version']}]))
print(TARGET)
