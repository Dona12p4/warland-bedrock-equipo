"""Guard a closed Minecraft client world without interrupting independent BDS."""
from pathlib import Path
from install_unified_update import processes

def guard_client_world(world, users):
    world=Path(world).resolve(); users=Path(users).resolve()
    if not world.is_relative_to(users) or world.parent.name!='minecraftWorlds' or world.parent.parent.name!='com.mojang':
        raise RuntimeError('Expected a client world under the specified Minecraft Users directory')
    if not (world/'level.dat').is_file() or not (world/'db/CURRENT').is_file():
        raise RuntimeError('Not a complete Bedrock client world')
    state=processes()
    for p in state:
        if p['Name'].lower()=='minecraft.windows.exe':
            raise RuntimeError('Minecraft is open; leave the client world unchanged')
        executable=p.get('ExecutablePath')
        if executable and p['Name'].lower()=='bedrock_server.exe' and world.is_relative_to(Path(executable).parent.resolve()):
            raise RuntimeError('The target belongs to a running dedicated server')
    return state
