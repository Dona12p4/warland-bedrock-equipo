"""Run both encounters on an isolated BDS and leave only the evidence log."""
from pathlib import Path
import tempfile,zipfile,shutil,json,subprocess,os,time,re,sys
root=Path(__file__).resolve().parents[2]
version=json.loads((root/'addon/package.json').read_text())['version']
gorilla=sys.argv[1:]==['--gorilla']
coast=sys.argv[1:]==['--coast']
hook=sys.argv[1:]==['--hook']
schedule=sys.argv[1:]==['--schedule']
astral_weapons=sys.argv[1:]==['--astral-weapons']
gear=astral_weapons or sys.argv[1:]==['--gear']
balance=sys.argv[1:]==['--balance']
guards=sys.argv[1:]==['--guards']
slopes=sys.argv[1:]==['--slopes']
strikes=sys.argv[1:]==['--strikes']
abilities=sys.argv[1:]==['--abilities']
snapshot=Path(sys.argv[1]) if len(sys.argv)>1 and not (guards or slopes or strikes or abilities or gear or balance or schedule or coast or hook or gorilla) else None
with tempfile.TemporaryDirectory(prefix='venue-colossi-') as tmp:
 stage=Path(tmp)
 with zipfile.ZipFile(root/'integracion_servidor/actualizaciones/1.26.70.3/servidor.zip') as z:z.extractall(stage)
 (stage/'bedrock_server').chmod(0o755)
 world=stage/'worlds/Colosos';world.mkdir(parents=True)
 if snapshot:shutil.copytree(snapshot,world,dirs_exist_ok=True)
 if strikes or abilities or gear or balance or schedule:
  # Beta APIs are needed only for the simulated players, in this disposable world.
  template=(root/'servidor_local/worlds/Venue Smoke/level.dat').read_bytes()
  key=b'\x0a\x0b\x00experiments'
  assert template.count(key)==1 and b'\x01\x08\x00gametest' not in template
  body=template[8:].replace(key,key+b'\x01\x08\x00gametest\x01').replace(b'experiments_ever_used\0',b'experiments_ever_used\1').replace(b'saved_with_toggled_experiments\0',b'saved_with_toggled_experiments\1')
  if schedule:
   # Los paquetes se cargan en un mundo plano de desierto para probar el corredor completo.
   assert body.count(b'"biome_id":1,')==1
   body=body.replace(b'"biome_id":1,',b'"biome_id":2,')
  (world/'level.dat').write_bytes(template[:4]+len(body).to_bytes(4,'little')+body)
 for kind in ['behavior','resource']:
  pack=root/'addon'/f'{kind}_packs';shutil.copytree(pack,stage/f'{kind}_packs/venue')
  h=json.loads((pack/'manifest.json').read_text())['header']
  (world/f'world_{kind}_packs.json').write_text(json.dumps([{'pack_id':h['uuid'],'version':h['version']}]))
 props=('level-name=Colosos\nlevel-seed=731960\nserver-ip=127.0.0.1\nserver-port=19348\nserver-portv6=19349\nserver-udp-ports=19348\ntransport=nethernet\nenable-lan-visibility=false\nonline-mode=false\nallow-list=false\nallow-cheats=true\nmax-players=1\nview-distance=4\ntick-distance=4\ncontent-log-console-output-enabled=true\n')
 if snapshot:props=props.replace('19348','19350').replace('19349','19351')
 if gorilla:props=props.replace('19348','19586').replace('19349','19587')
 if hook:props=props.replace('19348','19578').replace('19349','19579')
 if coast:props=props.replace('19348','19574').replace('19349','19575')
 if slopes:props=props.replace('19348','19354').replace('19349','19355')
 if strikes or abilities or gear or balance or schedule:props=props.replace('19348','19362').replace('19349','19363').replace('max-players=1','max-players=6')+'difficulty=peaceful\n'
 if astral_weapons:props=props.replace('19362','19376').replace('19363','19377')
 if schedule:props=props.replace('19362','19492').replace('19363','19493')
 if balance:props=props.replace('19362','19368').replace('19363','19369')
 if abilities:props=props.replace('19362','19364').replace('19363','19365')
 if guards:props=props.replace('19348','19352').replace('19349','19353')
 (stage/'server.properties').write_text(props)
 scripts=stage/'behavior_packs/venue/scripts'
 if strikes or abilities or gear or balance or schedule:
  manifest=scripts.parent/'manifest.json';data=json.loads(manifest.read_text())
  data['dependencies'].append({'module_name':'@minecraft/server-gametest','version':'1.0.0-beta'})
  manifest.write_text(json.dumps(data))
 if gorilla:
  shutil.copyfile(root/'addon/tools/gorilla_probe.mjs',scripts/'gorilla_probe.js')
  with (scripts/'main.js').open('a') as f:f.write('\nimport "./gorilla_probe.js";\n')
 if hook:
  # Native collision with a standing player's dimensions, without experimental players.
  actor={'description':{'identifier':'venue_probe:walker','is_summonable':True,'is_spawnable':False},
         'components':{'minecraft:collision_box':{'width':0.6,'height':1.8},'minecraft:physics':{},'minecraft:persistent':{}}}
  (scripts.parent/'entities/hook_probe_walker.json').write_text(json.dumps({'format_version':'1.21.0','minecraft:entity':actor}))
  shutil.copyfile(root/'addon/tools/molt_hook_probe.mjs',scripts/'molt_hook_probe.js')
  with (scripts/'main.js').open('a') as f:f.write('\nimport "./molt_hook_probe.js";\n')
 if coast:
  shutil.copyfile(root/'addon/tools/coast_probe.mjs',scripts/'coast_probe.js')
  with (scripts/'bedrock/MoltHook.js').open('a') as f:f.write('\nexport {routeFailure as checkHookRoute};\n')
  with (scripts/'bedrock/Colossi.js').open('a') as f:f.write('\nexport {load as loadCoastFixture}; export function requestCoastTest(kind){coastal.request=kind;}\n')
  with (scripts/'main.js').open('a') as f:f.write('\nimport "./coast_probe.js";\n')
 if schedule:
  shutil.copyfile(root/'addon/tools/colossi_schedule_probe.mjs',scripts/'colossi_schedule_probe.js')
  with (scripts/'main.js').open('a') as f:f.write('\nimport "./colossi_schedule_probe.js";\n')
 if strikes or abilities:
  probe='colossi_abilities_probe.mjs' if abilities else 'colossi_strikes_probe.mjs'
  shutil.copyfile(root/'addon/tools'/probe,scripts/'colossi_strikes_probe.js')
  if abilities:
   # Read-only inspection in the disposable world. All scheduling and damage run through production code.
   with (scripts/'bedrock/Colossi.js').open('a') as f:f.write('\nexport function sampleCast(){return cast;}\n')
  with (scripts/'main.js').open('a') as f:f.write('\nimport "./colossi_strikes_probe.js";\n')
 if balance:
  shutil.copyfile(root/'addon/tools/colossus_pvp_probe.mjs',scripts/'pvp_probe.js')
  with (scripts/'main.js').open('a') as f:f.write('\nimport "./pvp_probe.js";\n')
 if gear:
  # A simulated jump may omit the client input event. Expose only the production handler in this copy.
  with (scripts/'bedrock/ColossusGear.js').open('a') as f:f.write('\nexport {beginDive as probeDive};\n')
  probe='astral_weapons_probe.mjs' if astral_weapons else 'colossus_gear_probe.mjs'
  shutil.copyfile(root/'addon/tools'/probe,scripts/'colossus_gear_probe.js')
  with (scripts/'main.js').open('a') as f:f.write('\nimport "./colossus_gear_probe.js";\n')
 if snapshot:
  # In the disposable clone only, reproduce the end of a journey at the recorded hillside.
  with (scripts/'bedrock/Colossi.js').open('a') as f:
   f.write('\nexport function placeFeedbackFixture(p) { const t=record.trip; const mob=actor(t); mob.teleport(p); t.position=p; save(); mob.getComponent("minecraft:health").setCurrentValue(1); }\n')
 with (scripts/'main.js').open('a') as f:f.write('\nimport "./colossi_probe.js";\n')
 shutil.copyfile(root/'addon/tools/native_colossi.mjs',scripts/'colossi_probe.js')
 log=root/'evidencias'/version/('gorila_bds.log' if gorilla else 'gancho_bds.log' if hook else 'costa_bds.log' if coast else 'programacion_bds.log' if schedule else 'armas.log' if astral_weapons else 'balance.log' if balance else 'equipo.log' if gear else 'habilidades.log' if abilities else 'impactos.log' if strikes else 'invocacion_video.log' if snapshot else 'guardias.log' if guards else 'pendientes.log' if slopes else 'bds_colosos.log')
 log.parent.mkdir(parents=True,exist_ok=True)
 with log.open('w') as output:
  def launch():return subprocess.Popen([str(stage/'bedrock_server')],cwd=stage,env=dict(os.environ,LD_LIBRARY_PATH=str(stage)),stdin=subprocess.PIPE,stdout=output,stderr=subprocess.STDOUT,text=True)
  proc=launch()
  def command(cmd):
   proc.stdin.write(cmd+'\n');proc.stdin.flush()
  def expect(pattern,start=0):
   limit=time.monotonic()+(240 if snapshot else 120)
   while time.monotonic()<limit:
    buf=log.read_text(errors='replace')[start:]
    if '[Colosos] FAIL' in buf or proc.poll() is not None:raise RuntimeError(buf[-2000:])
    found=re.search(pattern,buf)
    if found:return found
    time.sleep(.3)
   raise RuntimeError('Timeout '+pattern+' '+buf[-1500:])
  try:
   expect(r'\[Colosos\] READY')
   if gorilla:
    command('scriptevent probe:gorilla')
    print(expect(r'\[Colosos\] GORILLA_PASS[^\n]*').group(),flush=True)
   elif hook:
    command('scriptevent probe:hook')
    print(expect(r'\[Colosos\] HOOK_PASS[^\n]*').group(),flush=True)
   elif coast:
    command('scriptevent probe:coast')
    print(expect(r'\[Colosos\] COAST_RESTART_READY[^\n]*').group(),flush=True)
    command('stop');proc.wait(timeout=45)
    start=len(log.read_text());proc=launch();expect(r'\[Colosos\] READY',start)
    command('scriptevent probe:coast_resume')
    print(expect(r'\[Colosos\] COAST_PASS[^\n]*',start).group(),flush=True)
   elif schedule:
    start=len(log.read_text());command('scriptevent probe:schedule 320 320')
    print(expect(r'\[Colosos\] SCHEDULE_PASS[^\n]*',start).group(),flush=True)
   elif balance:
    command('scriptevent probe:balance')
    print(expect(r'\[Colosos\] BALANCE_PASS[^\n]*').group(),flush=True)
   elif gear:
    command('scriptevent probe:gear')
    print(expect(r'\[Colosos\] GEAR_PASS[^\n]*').group(),flush=True)
   elif abilities:
    for kind in ['geode_colossus','astral_centipede']:
     start=len(log.read_text());command('scriptevent probe:abilities '+kind)
     print(expect(r'\[Colosos\] ABILITIES_PASS '+kind+r'[^\n]*',start).group(),flush=True)
   elif strikes:
    command('scriptevent probe:strikes')
    print(expect(r'\[Colosos\] STRIKES_PASS[^\n]*').group(),flush=True)
   elif slopes:
    for kind in ['astral_centipede','geode_colossus']:
     start=len(log.read_text());command('scriptevent probe:slopes '+kind)
     print(expect(r'\[Colosos\] SLOPE_PASS '+kind+'[^\n]*',start).group(),flush=True)
   elif guards:
    command('scriptevent probe:guards')
    print(expect(r'\[Colosos\] GUARDS_PASS[^\n]*').group(),flush=True)
   elif snapshot:
    command('scriptevent probe:video')
    print(expect(r'\[Colosos\] VIDEO_PASS[^\n]*').group(),flush=True)
   else:
    for biome,kind in [('desert','astral_centipede'),('savanna','geode_colossus')]:
     start=len(log.read_text());command('locate biome minecraft:'+biome)
     pos=expect(r'(?:at block|at)\s*\[?\(?(-?\d+),\s*(?:~|-?\d+|\(y\?\)),\s*(-?\d+)',start)
     command('scriptevent probe:colosos '+kind+' '+' '.join(pos.groups()))
     print(expect(r'\[Colosos\] PASS '+kind+'[^\n]*',start).group(),flush=True)
    start=len(log.read_text())
    command('scriptevent probe:colosos geode_colossus '+' '.join(pos.groups())+' restart')
    expect(r'\[Colosos\] RESTART_READY',start);command('stop');proc.wait(timeout=45)
    start=len(log.read_text());proc=launch();expect(r'\[Colosos\] READY',start)
    command('scriptevent probe:resume');print(expect(r'\[Colosos\] RESUME_PASS[^\n]*',start).group(),flush=True)
  finally:
   if proc.poll() is None:command('stop');proc.wait(timeout=45)
