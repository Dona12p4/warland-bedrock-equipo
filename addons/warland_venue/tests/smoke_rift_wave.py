"""Defensa del Núcleo en un mundo BDS temporal y pacífico, sin clientes humanos."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import time
import zipfile

addon = Path(__file__).resolve().parents[1]
runtime = addon.parent / "integracion_servidor/actualizaciones/1.26.70.3/servidor.zip"
with tempfile.TemporaryDirectory(prefix="warland-rift-defense-") as directory:
    stage = Path(directory)
    with zipfile.ZipFile(runtime) as archive:
        archive.extractall(stage)
    (stage / "bedrock_server").chmod(0o755)
    world = stage / "worlds/Prueba"
    world.mkdir(parents=True)
    data = (addon.parent/"servidor_local/worlds/Venue Smoke/level.dat").read_bytes()
    key = b'\x0a\x0b\x00experiments'
    assert data.count(key)==1
    body = data[8:].replace(key,key+b'\x01\x08\x00gametest\x01').replace(b'experiments_ever_used\0',b'experiments_ever_used\1').replace(b'saved_with_toggled_experiments\0',b'saved_with_toggled_experiments\1')
    (world/"level.dat").write_bytes(data[:4]+len(body).to_bytes(4,"little")+body)
    for kind in ("behavior", "resource"):
        target = stage / f"{kind}_packs/venue"
        shutil.copytree(addon / f"{kind}_packs", target)
        manifest = json.loads((target / "manifest.json").read_text())["header"]
        if kind == "behavior":
            pack = json.loads((target / "manifest.json").read_text())
            pack["dependencies"].append({"module_name":"@minecraft/server-gametest","version":"1.0.0-beta"})
            (target / "manifest.json").write_text(json.dumps(pack))
        (world / f"world_{kind}_packs.json").write_text(json.dumps([{
            "pack_id": manifest["uuid"], "version": manifest["version"]
        }]))
    scripts = stage / "behavior_packs/venue/scripts"
    subprocess.run([addon / "node_modules/.bin/tsc", "--target", "ES2022", "--module", "NodeNext",
                    "--moduleResolution", "NodeNext", "--strict", "--skipLibCheck",
                    "--rootDir", addon / "src", "--outDir", scripts, addon / "src/bedrock/RiftWave.ts"], check=True)
    if not (stage / "behavior_packs/venue/entities/ancient_crystal.json").is_file():
        raise RuntimeError("Falta el cristal de producción en el BP")
    (stage / "server.properties").write_text(
        "level-name=Prueba\nserver-port=19476\nserver-portv6=19477\n"
        "server-udp-ports=19476\ntransport=nethernet\nenable-lan-visibility=false\n"
        "online-mode=false\nallow-cheats=true\ndifficulty=peaceful\n"
        "view-distance=4\ntick-distance=4\ncontent-log-console-output-enabled=true\n")
    (scripts / "main.js").write_text("""
import {world,system,BlockVolume,GameMode,EquipmentSlot,ItemStack,EnchantmentTypes,EntityDamageCause} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {
  registerRiftWave,createRiftWave,enterRiftWave,startRiftWave,tickRiftWave,clearRiftWave,recordHeraldDeath,RIFT_WAVE
} from './bedrock/RiftWave.js';
const wait=n=>new Promise(resolve=>system.runTimeout(resolve,n));
const must=(condition,why)=>{if(!condition)throw Error(why);};
async function run(){
 const d=world.getDimension('overworld'),c={x:0,y:-45,z:0},id='prueba';
 await world.tickingAreaManager.createTickingArea('rift_wave_probe',{dimension:d,from:{x:-24,y:-45,z:-24},to:{x:24,y:-45,z:24}});
 await wait(5);
 // Reproduce la cámara real, incluidas las pendientes que deben subir los atacantes.
 world.structureManager.place('warland_venue:void_rift_chamber',d,{x:-16,y:-46,z:-21});
 await wait(8);
 const s=createRiftWave(), hits={}, peak={};
 registerRiftWave();
 world.afterEvents.entityHurt.subscribe(e=>{
   if(e.hurtEntity.typeId===RIFT_WAVE.core){
     const projectile=e.damageSource.damagingProjectile;
     const who=e.damageSource.damagingEntity??(projectile?.isValid?projectile.getComponent('minecraft:projectile')?.owner:undefined);
     const type=who?.typeId??'otro';hits[type]=(hits[type]??0)+1;peak[type]=Math.max(peak[type]??0,e.damage);
   }
 });
 // Presence is supplied to the adapter. There is no entity to distract the attackers.
 const audience=[{isValid:true,location:{x:100,y:0,z:0},sendMessage(){},onScreenDisplay:{setActionBar(){}}}];
 const step=()=>tickRiftWave(s,d,c,id,audience);
 must(!step(),'primer tick');const core=world.getEntity(s.coreId);
 must(core?.getComponent('minecraft:health')?.currentValue===500,'500 HP iniciales');
 core.applyDamage(50);await wait(2);
 must(core.getComponent('minecraft:health').currentValue===500,'daño exterior al cristal');
 enterRiftWave(s);startRiftWave(s);step();await wait(3);
 must(d.getEntities({tags:['warland_venue.rift.prueba']}).length===4,'core y tres atacantes');
 const restored=JSON.parse(JSON.stringify(s));tickRiftWave(restored,d,c,id,audience);
 must(d.getEntities({tags:['warland_venue.rift.prueba']}).length===4,'recarga sin duplicados');
 // Dos impactos consecutivos de melee pueden ocultar las flechas durante el
 // intervalo de invulnerabilidad. Aísla al arquero tras comprobar el primer contacto.
 for(let n=0;n<48&&!hits[RIFT_WAVE.stalker];n++){await wait(5);step();}
 for(const actor of d.getEntities({type:RIFT_WAVE.stalker,tags:['warland_venue.rift.prueba']}))actor.remove();
 for(let n=0;n<60&&!hits[RIFT_WAVE.archer];n++){await wait(5);step();}
 const actors=d.getEntities({tags:['warland_venue.rift.prueba']}).map(a=>[a.typeId,a.location]);
 console.warn('[RIFT WAVE] COMBATE '+JSON.stringify({difficulty:world.getDifficulty(),hp:core.getComponent('minecraft:health').currentValue,hits,actors}));
 must(hits[RIFT_WAVE.stalker]>0&&hits[RIFT_WAVE.archer]>0,'ambas IA deben herir el núcleo sin un jugador cerca');
 const checkpoint=JSON.parse(JSON.stringify(s));checkpoint.elapsedMs=75000;
 const hpBefore=core.getComponent('minecraft:health').currentValue;
 must(!tickRiftWave(checkpoint,d,c,id,audience)&&checkpoint.round===2,'transición a oleada 2');
 must(core.id===checkpoint.coreId&&core.getComponent('minecraft:health').currentValue===Math.min(500,hpBefore+30),'integridad recuperada al pasar a la segunda');
 const perched=d.getEntities({type:RIFT_WAVE.archer,tags:['warland_venue.rift.prueba']});
 must(perched.length===2&&perched.every(e=>e.location.y>c.y+5),'tiradores en ambos flancos');
 const casters=d.getEntities({type:RIFT_WAVE.invoker,tags:['warland_venue.rift.prueba']});
 must(casters.length===1,'primer invocador');
 for(const invoker of casters)invoker.remove();
 const oldHits=hits[RIFT_WAVE.archer];
 for(let n=0;n<60&&hits[RIFT_WAVE.archer]===oldHits;n++){await wait(5);tickRiftWave(checkpoint,d,c,id,audience);}
 must(hits[RIFT_WAVE.archer]>oldHits&&perched.every(e=>e.location.y>c.y+5),'flecha de la plataforma al núcleo');
 console.warn('[RIFT WAVE] ROUND2_PASS núcleo '+hpBefore+'; dos plataformas y flecha al núcleo');
 checkpoint.elapsedMs=90000;tickRiftWave(checkpoint,d,c,id,audience);
 must(checkpoint.round===3,'tercera oleada');
 const heavy=d.getEntities({type:RIFT_WAVE.ravager,tags:['warland_venue.rift.prueba']})[0];
 const brute=d.getEntities({type:RIFT_WAVE.brute,tags:['warland_venue.rift.prueba']})[0];
 must(heavy?.isValid&&brute?.isValid,'ambos rompedores');
 for(let n=0;n<75&&peak[RIFT_WAVE.ravager]!==15;n++){await wait(4);tickRiftWave(checkpoint,d,c,id,audience);}
 must(hits[RIFT_WAVE.ravager]>0,'devastador llega al núcleo '+JSON.stringify(heavy.location));
 heavy.remove();
 for(let n=0;n<65&&peak[RIFT_WAVE.brute]!==11;n++){await wait(4);tickRiftWave(checkpoint,d,c,id,audience);}
 must(hits[RIFT_WAVE.brute]>0,'bruto llega al núcleo');
 must(peak[RIFT_WAVE.ravager]===15&&peak[RIFT_WAVE.brute]===11,'daños registrados '+JSON.stringify(peak));
 console.warn('[RIFT WAVE] ROUND3_PASS daño observado por golpe '+JSON.stringify(peak));
 checkpoint.elapsedMs=90000;must(!tickRiftWave(checkpoint,d,c,id,audience)&&checkpoint.round===4,'transición al Heraldo');
 must(core.getComponent('minecraft:health').currentValue===500,'integridad completa');
 const herald=d.getEntities({type:'warland_venue:rift_herald',tags:['warland_venue.rift.prueba']})[0];
 must(herald?.isValid,'Heraldo presente');
 // Isolate his attack to measure damage to the live crystal without allied crowding.
 for(const ally of d.getEntities({type:RIFT_WAVE.stalker,tags:['warland_venue.rift.prueba']}))ally.remove();
 for(let n=0;n<125&&!hits[herald.typeId];n++){await wait(4);tickRiftWave(checkpoint,d,c,id,audience);}
 must(hits[herald.typeId]>0,'Heraldo no alcanza el núcleo desde '+JSON.stringify(herald.location));
 must(peak[herald.typeId]===20,'daño del tajo al núcleo '+peak[herald.typeId]);
 console.warn('[RIFT WAVE] ROUND4_HIT_PASS daño de tajo observado '+peak[herald.typeId]+' al núcleo');
 // Observe the real properties and physical displacement with an unarmoured
 // survival defender. A second tajo is dodged after its telegraph begins.
 d.runCommand('difficulty normal');
 const arenaSpot={x:0,y:-45,z:-6.5},safe={x:0,y:-45,z:-10};
 const fighter=spawnSimulatedPlayer({...arenaSpot,dimension:d},'DefensorDuelo',GameMode.Survival);
 const damage={},postX=[],signal='warland_venue:duel_attack';
 let evasive=false,dodged=false,last=herald.getProperty(signal),missCount=0;
 world.afterEvents.entityHurt.subscribe(e=>{
   if(e.hurtEntity.id!==fighter.id||e.damageSource.damagingEntity?.id!==herald.id)return;
   const kind=herald.getProperty(signal);
   if(evasive)missCount++;else damage[kind]=e.damage;
 });
 for(let n=0;n<1100 && !(damage[1]&&damage[2]&&damage[3]&&dodged);n++){
   if(n%5===0){
     tickRiftWave(checkpoint,d,c,id,[fighter]);
     for(const a of d.getEntities({type:RIFT_WAVE.stalker,tags:['warland_venue.rift.prueba']}))a.remove();
     fighter.getComponent('minecraft:health').setCurrentValue(20);
   }
   await wait(1);
   const value=herald.getProperty(signal);
   if(value===last)continue;
   last=value;
   if(value){
     postX.push(+herald.location.x.toFixed(2));
     if(value===1&&damage[1]&&!dodged){evasive=true;fighter.teleport(safe);}
   }else{
     if(evasive){evasive=false;dodged=true;}
     fighter.teleport(arenaSpot);
   }
 }
 must([1,2,3].every(k=>Math.abs(damage[k]-16.8)<.02)&&dodged&&!missCount,'impactos o esquiva '+JSON.stringify({damage,dodged,missCount,postX}));
 must(Math.max(...postX)-Math.min(...postX)>3,'flancos '+JSON.stringify(postX));
 console.warn('[RIFT WAVE] HERALD_DUEL_PASS daño sin armadura en normal '+JSON.stringify(damage)+'; esquiva sin contacto; posiciones X '+JSON.stringify(postX));
 fighter.disconnect();
 world.afterEvents.entityDie.subscribe(e=>recordHeraldDeath(checkpoint,e.deadEntity.id));
 must(herald.kill(),'muerte efectiva del Heraldo');await wait(3);
 must(tickRiftWave(checkpoint,d,c,id,audience)==='victory','muerte del Heraldo concede victoria temprana');
 clearRiftWave(d,c,id);must(d.getEntities({tags:['warland_venue.rift.prueba']}).length===0,'limpieza de actores');
 must(step()==='defeat','desaparición de núcleo provoca derrota');
 // The live opponent remains in the chamber while the test clock crosses 105 s.
 const direct=createRiftWave('fourth'),testClock=Date.now();
 enterRiftWave(direct,testClock);startRiftWave(direct,testClock);
 tickRiftWave(direct,d,c,id,audience,testClock);
 const survivor=world.getEntity(direct.heraldId);
 direct.elapsedMs=104000;
 must(!tickRiftWave(direct,d,c,id,audience,testClock+999),'purificación prematura');
 must(tickRiftWave(direct,d,c,id,audience,testClock+1000)==='victory' && survivor.isValid,'victoria al tiempo con Heraldo vivo');
 console.warn('[RIFT WAVE] PURIFICATION_PASS 105 s simulados con núcleo y Heraldo vivos');
 clearRiftWave(d,c,id);
 console.warn('[RIFT WAVE] PASS');
}
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(()=>run().catch(e=>console.error('[RIFT WAVE] FAIL '+e+' '+e.stack)),10));
""")
    logfile = stage / "test.log"
    with logfile.open("w") as output:
        proc = subprocess.Popen([str(stage / "bedrock_server")], cwd=stage,
                                env=dict(os.environ, LD_LIBRARY_PATH=str(stage)),
                                stdin=subprocess.PIPE, stdout=output, stderr=subprocess.STDOUT, text=True)
        try:
            deadline = time.monotonic() + 140
            while time.monotonic() < deadline:
                text = logfile.read_text(errors="replace")
                if "[RIFT WAVE] PASS" in text:
                    print('\n'.join(line for line in text.splitlines() if '[RIFT WAVE]' in line))
                    break
                if "[RIFT WAVE] FAIL" in text or proc.poll() is not None:
                    raise RuntimeError(text[-6500:])
                time.sleep(.4)
            else:
                raise RuntimeError(text[-6500:])
        finally:
            if proc.poll() is None:
                proc.stdin.write("stop\n")
                proc.stdin.flush()
                proc.wait(timeout=45)
