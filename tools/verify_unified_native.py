"""Load the complete addon in a NEW temporary BDS; never stop an existing BDS.

Uses the already-approved settings of a closed lab, not an official world's DB.
This verifies native loading and registries, not client visuals or world migration.
"""
from pathlib import Path
from contextlib import contextmanager
import uuid, os
import argparse, hashlib, json, queue, re, shutil, subprocess, threading, time

PROBES = Path(__file__).resolve().parent / "probes"

def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def write(p,v):p.write_text(json.dumps(v,indent=2),encoding='utf-8')

def processes():
    raw=subprocess.check_output(['powershell','-NoProfile','-Command',
        "@(Get-CimInstance Win32_Process -Filter \"Name = 'bedrock_server.exe'\" | Select-Object ProcessId,ExecutablePath) | ConvertTo-Json -Compress"],text=True).strip()
    value=json.loads(raw or '[]');return value if isinstance(value,list) else [value]

@contextmanager
def test_runtime(prepared, reuse_lab, version):
    """Keep a previously tested, closed BDS at its original path. Only the test level changes."""
    if not reuse_lab:
        yield prepared
        return
    root=(Path(__file__).resolve().parents[1]/'.local').resolve()
    home=reuse_lab.resolve(strict=True)
    # One fixed, previously verified cross-checkout lab. Same lock, hashes,
    # proof of clean shutdown, port, private disposable world and restore guard.
    shared=Path.home()/'.codex/worktrees/bitacora-jugador/WARLAND/.local/book-menu4/server'
    if home.name!='server' or not (home.is_relative_to(root) or home==shared) or home==prepared or not prepared.is_relative_to(root):
        raise RuntimeError('Only an isolated local test runtime can be reused')
    proof=read(home.parent/'native.json')
    if not (proof['passed'] and proof['quitCorrectly'] and proof['serverVersion']==version and not proof['officialModified']):
        raise RuntimeError('Prior clean lab report required')
    config=home/'server.properties'
    original=config.read_bytes()
    def digest(path):
        with path.open('rb') as stream:return hashlib.file_digest(stream,'sha256').digest()
    for name in ['server.properties','permissions.json','allowlist.json','bedrock_server.exe',*[p.name for p in prepared.glob('*.dll')]]:
        if (home/name).resolve().parent!=home or digest(home/name)!=digest(prepared/name):
            raise RuntimeError('Lab runtime or settings mismatch: '+name)
    token='WL_TEST_'+uuid.uuid4().hex
    level=prepared/'worlds'/'WARLAND_LAB'
    target=home/'worlds'/token
    if level.resolve()!=level or target.resolve()!=target or target.exists() or not level.is_dir():
        raise RuntimeError('Expected a fresh local disposable world')
    def occupied():
        return any(not p.get('ExecutablePath') or Path(p['ExecutablePath']).resolve().parent==home for p in processes())
    lock=home/'.native-probe.lock'
    with lock.open('x') as f:
        f.write(token)
    try:
        if occupied() or config.read_bytes()!=original:raise RuntimeError('Lab is in use')
        current=original.replace(b'level-name=WARLAND_LAB',b'level-name='+token.encode())
        if current==original:raise RuntimeError('Unexpected lab settings')
        level.rename(target)
        try:
            config.write_bytes(current)
            yield home
        finally:
            if occupied() or config.read_bytes()!=current:raise RuntimeError('Preserve active lab or changed settings for review')
            config.write_bytes(original)
            if target.resolve()!=target or level.resolve()!=level or level.exists():raise RuntimeError('Unexpected output')
            target.rename(level)
    finally:
        lock.unlink()

def run(candidate,source,out,biomes_probe=False,past_world=None,beta_probe=False,closed_world=None,journey_probe=False,claw_probe=False,port=19172,arrival_audio_probe=False,crystal_probe=False,menu_probe=False,expected_server_version='1.26.60.6',continuity_probe=False,umbral_population_probe=False,coloso_rise_probe=False,reuse_lab=None,admin_probe=False):
    if admin_probe and continuity_probe:raise ValueError('Run the admin and continuity scenarios separately')
    candidate=candidate.resolve();source=source.resolve();out=out.resolve()
    if out.exists():raise RuntimeError('Use a fresh isolated output')
    before=processes()
    if any(str(p.get('ExecutablePath','')).lower()==str(source/'bedrock_server.exe').lower() for p in before):raise RuntimeError('Source lab is open')
    version=subprocess.check_output(['powershell','-NoProfile','-Command',f"(Get-Item -LiteralPath '{source / 'bedrock_server.exe'}').VersionInfo.FileVersion"],text=True).strip()
    if version!=expected_server_version:raise RuntimeError(f'Expected BDS {expected_server_version}; found {version}')
    ports=subprocess.run(['powershell','-NoProfile','-Command',
        f"if ((Get-NetUDPEndpoint -LocalPort {port},{port+1} -ErrorAction SilentlyContinue) -or (Get-NetTCPConnection -LocalPort {port},{port+1} -State Listen -ErrorAction SilentlyContinue)) {{ exit 1 }}"],capture_output=True)
    if ports.returncode:raise RuntimeError('Test ports are occupied')
    server=out/'server';server.mkdir(parents=True)
    for name in ['bedrock_server.exe','config','data','definitions','resource_packs','behavior_packs','profanity_filter.wlist']:
        src=source/name
        if src.is_dir():shutil.copytree(src,server/name)
        elif src.is_file():
            # Reuse is read-only for the binary. The runtime still checks the complete hash.
            if name=='bedrock_server.exe' and reuse_lab and source.resolve()==reuse_lab.resolve():
                try:
                    os.link(src,server/name)
                    continue
                except OSError:pass
            shutil.copy2(src,server/name)
    for dll in source.glob('*.dll'):shutil.copy2(dll,server/dll.name)
    world=server/'worlds/WARLAND_LAB';world.mkdir(parents=True)
    template=source/'worlds/WARLAND_LAB/level.dat'
    shutil.copy2(template,world/'level.dat')
    stage_world=past_world or closed_world
    if stage_world:
        stage_world=stage_world.resolve()
        # Only a disposable preparation stage, never an active client world.
        if not (stage_world/'.warland-past-stage').is_file():raise RuntimeError('Input must be a closed preparation stage')
        if any(str(stage_world).lower().startswith(str(Path(p.get('ExecutablePath') or '').parent).lower()) for p in before):raise RuntimeError('Stage is in a running server')
        shutil.copytree(stage_world/'db',world/'db')
        shutil.copy2(stage_world/'level.dat',world/'level.dat')
    (world/'levelname.txt').write_text('WARLAND complete smoke - disposable')
    for kind,name in [('behavior','WARLAND_BP'),('resource','WARLAND_RP')]:
        shutil.copytree(candidate/name,world/f'{kind}_packs'/name)
        h=read(candidate/name/'manifest.json')['header'];write(world/f'world_{kind}_packs.json',[{'pack_id':h['uuid'],'version':h['version']}])
    bp=world/'behavior_packs/WARLAND_BP'
    ids={category:[] for category in ['entities','items','blocks']}
    for category,tag in [('entities','minecraft:entity'),('items','minecraft:item'),('blocks','minecraft:block')]:
        for f in (bp/category).rglob('*.json'):
            value=read(f).get(tag,{}).get('description',{}).get('identifier')
            if value:ids[category].append(value)
    probe="""import {world,system,EntityTypes,ItemTypes,BlockTypes} from '@minecraft/server';
const expected=EXPECTED;
system.runTimeout(()=>{
 const checks=[];
 try {
  for(const [kind,registry] of [['entities',EntityTypes],['items',ItemTypes],['blocks',BlockTypes]])
   for(const id of expected[kind])checks.push({name:kind+':'+id,passed:!!registry.get(id)});
  world.setDynamicProperty('warland:unified_probe','complete');
  checks.push({name:'unified properties readable',passed:world.getDynamicProperty('warland:unified_probe')==='complete'});
  world.setDynamicProperty('warland:unified_probe',undefined);
  console.warn('[UNIFIED_RESULT] '+JSON.stringify({passed:checks.every(c=>c.passed),checks}));
 }catch(e){console.warn('[UNIFIED_RESULT] '+JSON.stringify({passed:false,error:String(e),checks}));}
},160);
""".replace('EXPECTED',json.dumps(ids))
    (bp/'scripts/unified-probe.js').write_text(probe,encoding='utf-8')
    with (bp/'scripts/main.js').open('a',encoding='utf-8') as f:f.write("\nimport './unified-probe.js';\n")
    if biomes_probe:
        shutil.copy2((PROBES / 'biomes-native-probe.js'),bp/'scripts/biomes-probe.js')
        with (bp/'scripts/main.js').open('a',encoding='utf-8') as f:f.write("\nimport './biomes-probe.js';\n")
        manifest=read(bp/'manifest.json')
        manifest['dependencies'].append({'module_name':'@minecraft/server-gametest','version':'1.0.0-beta'})
        write(bp/'manifest.json',manifest)
    if past_world:
        shutil.copy2((PROBES / 'past-arrival-native-probe.js'),bp/'scripts/past-arrival-probe.js')
        with (bp/'scripts/main.js').open('a',encoding='utf-8')as f:f.write("\nimport './past-arrival-probe.js';\n")
        manifest=read(bp/'manifest.json')
        if not any(d.get('module_name')=='@minecraft/server-gametest' for d in manifest['dependencies']):manifest['dependencies'].append({'module_name':'@minecraft/server-gametest','version':'1.0.0-beta'})
        write(bp/'manifest.json',manifest)
    if beta_probe:
        shutil.copy2((PROBES / 'beta-native-probe.js'),bp/'scripts/beta-probe.js')
        with (bp/'scripts/main.js').open('a',encoding='utf-8') as f:f.write("\nimport './beta-probe.js';\n")
        manifest=read(bp/'manifest.json')
        if not any(d.get('module_name')=='@minecraft/server-gametest' for d in manifest['dependencies']):manifest['dependencies'].append({'module_name':'@minecraft/server-gametest','version':'1.0.0-beta'})
        write(bp/'manifest.json',manifest)
    if journey_probe:
        shutil.copy2((PROBES / 'first-journey-native-probe.js'),bp/'scripts/first-journey-probe.js')
        with (bp/'scripts/main.js').open('a',encoding='utf-8') as f:f.write("\nimport './first-journey-probe.js';\n")
        manifest=read(bp/'manifest.json')
        if not any(d.get('module_name')=='@minecraft/server-gametest' for d in manifest['dependencies']):manifest['dependencies'].append({'module_name':'@minecraft/server-gametest','version':'1.0.0-beta'})
        write(bp/'manifest.json',manifest)
    if claw_probe:
        shutil.copy2((PROBES / 'claw-native-probe.js'),bp/'scripts/claw-probe.js')
        with (bp/'scripts/main.js').open('a',encoding='utf-8') as f:f.write("\nimport './claw-probe.js';\n")
        manifest=read(bp/'manifest.json')
        if not any(d.get('module_name')=='@minecraft/server-gametest' for d in manifest['dependencies']):manifest['dependencies'].append({'module_name':'@minecraft/server-gametest','version':'1.0.0-beta'})
        write(bp/'manifest.json',manifest)
    if arrival_audio_probe:
        shutil.copy2((PROBES / 'arrival-audio-native-probe.js'),bp/'scripts/arrival-audio-probe.js')
        with (bp/'scripts/main.js').open('a',encoding='utf-8') as f:f.write("\nimport './arrival-audio-probe.js';\n")
        manifest=read(bp/'manifest.json')
        if not any(d.get('module_name')=='@minecraft/server-gametest' for d in manifest['dependencies']):manifest['dependencies'].append({'module_name':'@minecraft/server-gametest','version':'1.0.0-beta'})
        write(bp/'manifest.json',manifest)
    if crystal_probe:
        module='weeks-native-probe.js' if os.getenv('WARLAND_WEEKS_PROBE')=='1' else 'lobby-crystal-native-probe.js'
        if os.getenv('WARLAND_LIGHT_PROBE')=='1':module='lobby-light-native-probe.js'
        if os.getenv('WARLAND_BEAM_PROBE')=='1':module='weekly-beam-native-probe.js'
        shutil.copy2((PROBES / module),bp/'scripts/lobby-crystal-probe.js')
        with (bp/'scripts/main.js').open('a',encoding='utf-8') as f:f.write("\nimport './lobby-crystal-probe.js';\n")
    if menu_probe:
        chosen=[name for name in ('hudforms','pvp','market','fireworks','sports','venue','forge','powers','performance','notices','reset','mining','green','routes','guide','plots','replay','pastcleanup','arrivalcheck','duobridge','caves','fauna','aullador','devour','heartfilm','impostor','eggs','calibrate','grutaforge','insureforge','cashrecovery','healthshop','guardianes','arcade','landscapes','welcome','discoveries','atlasloc','biomevisit','darkatlas','regions','endcity','cityguard') if os.getenv('WARLAND_'+name.upper()+'_PROBE')=='1']
        if chosen==['cashrecovery']:
            # Only the disposable lab exposes its live terminal for fault injection.
            with (bp/'scripts/components/warland_bp/main.js').open('a',encoding='utf-8') as f:f.write('\nexport {cajeroBank as labATM};\n')
        if len(chosen)>1:raise ValueError('Run only one specialized menu probe at a time')
        module=(chosen[0] if chosen else 'menu')+'-native-probe.js'
        if chosen==['powers']:
            # Only the disposable test world exposes a temporary team fixture.
            with (bp/'scripts/components/warland_bp/main.js').open('a',encoding='utf-8') as f:f.write('\nexport {teams as labTeams};\n')
        if chosen==['pastcleanup']:
            survey=read(Path(os.environ['WARLAND_PAST_SURVEY']))
            snippet=(PROBES / module).read_text(encoding='utf8')
            (bp/'scripts/menu-probe.js').write_text(snippet.replace('__PAST_CHECK__',json.dumps(survey,ensure_ascii=True)),encoding='utf8')
        else:shutil.copy2((PROBES / module),bp/'scripts/menu-probe.js')
        with (bp/'scripts/main.js').open('a',encoding='utf-8') as f:f.write("\nimport './menu-probe.js';\n")
        manifest=read(bp/'manifest.json')
        if not any(d.get('module_name')=='@minecraft/server-gametest' for d in manifest['dependencies']):manifest['dependencies'].append({'module_name':'@minecraft/server-gametest','version':'1.0.0-beta'})
        write(bp/'manifest.json',manifest)
    if admin_probe:
        shutil.copy2((PROBES / 'admin-native-probe.js'),bp/'scripts/admin-probe.js')
        # Seed a plot in the disposable stage before the production team's worldLoad.
        entry=bp/'scripts/main.js'
        shutil.copy2((PROBES / 'admin-test-plot.js'),bp/'scripts/admin-test-plot.js')
        entry.write_text("import './admin-test-plot.js';\n"+entry.read_text(encoding='utf8')+"\nimport './admin-probe.js';\n",encoding='utf8')
        manifest=read(bp/'manifest.json')
        if not any(d.get('module_name')=='@minecraft/server-gametest' for d in manifest['dependencies']):manifest['dependencies'].append({'module_name':'@minecraft/server-gametest','version':'1.0.0-beta'})
        write(bp/'manifest.json',manifest)
    if continuity_probe:
        shutil.copy2((PROBES / 'past-continuity-native-probe.js'),bp/'scripts/past-continuity-probe.js')
        with (bp/'scripts/main.js').open('a',encoding='utf-8') as f:f.write("\nimport './past-continuity-probe.js';\n")
        manifest=read(bp/'manifest.json')
        if not any(d.get('module_name')=='@minecraft/server-gametest' for d in manifest['dependencies']):manifest['dependencies'].append({'module_name':'@minecraft/server-gametest','version':'1.0.0-beta'})
        write(bp/'manifest.json',manifest)
    if umbral_population_probe:
        shutil.copy2((PROBES / 'umbral-population-native-probe.js'),bp/'scripts/umbral-population-probe.js')
        with (bp/'scripts/main.js').open('a',encoding='utf-8') as f:f.write("\nimport './umbral-population-probe.js';\n")
        manifest=read(bp/'manifest.json')
        if not any(d.get('module_name')=='@minecraft/server-gametest' for d in manifest['dependencies']):manifest['dependencies'].append({'module_name':'@minecraft/server-gametest','version':'1.0.0-beta'})
        write(bp/'manifest.json',manifest)
    if coloso_rise_probe:
        shutil.copy2((PROBES / 'coloso-rise-native-probe.js'),bp/'scripts/coloso-rise-probe.js')
        with (bp/'scripts/main.js').open('a',encoding='utf-8') as f:f.write("\nimport './coloso-rise-probe.js';\n")
        manifest=read(bp/'manifest.json')
        if not any(d.get('module_name')=='@minecraft/server-gametest' for d in manifest['dependencies']):manifest['dependencies'].append({'module_name':'@minecraft/server-gametest','version':'1.0.0-beta'})
        write(bp/'manifest.json',manifest)
    (server/'server.properties').write_text('\n'.join([
        'server-name=WARLAND unified disposable check','level-name=WARLAND_LAB','server-ip=127.0.0.1',
        f'server-port={port}',f'server-portv6={port+1}',f'server-udp-ports={port}','transport=nethernet',
        'enable-lan-visibility=false','online-mode=true','allow-list=true','allow-cheats=true',
        'gamemode=creative','difficulty=peaceful','view-distance=4','tick-distance=4',
        'content-log-console-output-enabled=true','texturepack-required=true'])+'\n')
    write(server/'allowlist.json',[]);write(server/'permissions.json',[])
    with test_runtime(server,reuse_lab,version) as runtime:
        proc=subprocess.Popen([str(runtime/'bedrock_server.exe')],cwd=runtime,stdin=subprocess.PIPE,stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,text=True,encoding='utf-8',errors='replace',creationflags=subprocess.CREATE_NO_WINDOW)
        q=queue.Queue();lines=[];result=None;admin_result=None;coloso_rise_result=None;umbral_population_result=None;continuity_result=None;menu_result=None;crystal_result=None;arrival_audio_result=None;claw_result=None;biomes_result=None;past_result=None;beta_result=None;journey_result=None;stopping=False;deadline=time.monotonic()+(1100 if menu_probe and os.getenv('WARLAND_FORGE_PROBE')=='1' else 700 if crystal_probe else 300 if menu_probe else 200)
        def reader():
            for line in proc.stdout:q.put(line)
        threading.Thread(target=reader,daemon=True).start()
        while proc.poll() is None or not q.empty():
            try:line=q.get(timeout=.2)
            except queue.Empty:line=''
            if line:
                lines.append(line)
                if menu_probe and ('[MENU_STEP]' in line or ' ERROR]' in line):
                    print(line.strip()[:320],flush=True)
                if '[COLOSO_RISE_RESULT] ' in line:coloso_rise_result=json.loads(line.split('[COLOSO_RISE_RESULT] ',1)[1])
                if '[UMBRAL_POPULATION_RESULT] ' in line:umbral_population_result=json.loads(line.split('[UMBRAL_POPULATION_RESULT] ',1)[1])
                if '[ADMIN_RESULT] ' in line:admin_result=json.loads(line.split('[ADMIN_RESULT] ',1)[1])
                if '[CONTINUITY_RESULT] ' in line:continuity_result=json.loads(line.split('[CONTINUITY_RESULT] ',1)[1])
                if '[MENU_RESULT] ' in line:menu_result=json.loads(line.split('[MENU_RESULT] ',1)[1])
                if '[CRYSTAL_RESULT] ' in line:crystal_result=json.loads(line.split('[CRYSTAL_RESULT] ',1)[1])
                if '[ARRIVAL_AUDIO_RESULT] ' in line:arrival_audio_result=json.loads(line.split('[ARRIVAL_AUDIO_RESULT] ',1)[1])
                if '[CLAW_RESULT] ' in line:claw_result=json.loads(line.split('[CLAW_RESULT] ',1)[1])
                if '[UNIFIED_RESULT] ' in line:result=json.loads(line.split('[UNIFIED_RESULT] ',1)[1])
                if '[JOURNEY_RESULT] ' in line:journey_result=json.loads(line.split('[JOURNEY_RESULT] ',1)[1])
                if '[BETA_RESULT] ' in line:beta_result=json.loads(line.split('[BETA_RESULT] ',1)[1])
                if '[BIOMES_RESULT] ' in line:biomes_result=json.loads(line.split('[BIOMES_RESULT] ',1)[1])
                if '[PAST_ARRIVAL_RESULT] ' in line:past_result=json.loads(line.split('[PAST_ARRIVAL_RESULT] ',1)[1])
            if proc.poll() is None and not stopping and ((result is not None and (not coloso_rise_probe or coloso_rise_result is not None) and (not umbral_population_probe or umbral_population_result is not None) and (not admin_probe or admin_result is not None) and (not continuity_probe or continuity_result is not None) and (not menu_probe or menu_result is not None) and (not crystal_probe or crystal_result is not None) and (not arrival_audio_probe or arrival_audio_result is not None) and (not claw_probe or claw_result is not None) and (not biomes_probe or biomes_result is not None) and (not past_world or past_result is not None) and (not beta_probe or beta_result is not None) and (not journey_probe or journey_result is not None)) or time.monotonic()>deadline):
                # Only the process created above receives stop. Existing servers are untouched.
                proc.stdin.write('stop\n');proc.stdin.flush();stopping=True
            if stopping and time.monotonic()>deadline+40:raise RuntimeError('Test BDS did not confirm exit; do not force or copy PID '+str(proc.pid))
    log=''.join(lines);errors=[l for l in log.splitlines() if (re.search(r'\bERROR\]',l,re.I) or 'storm_error' in l)]
    after=processes();preserved=all(p in after for p in before)
    report={'passed':bool(result and result.get('passed') and (not coloso_rise_probe or coloso_rise_result and coloso_rise_result.get('passed')) and (not umbral_population_probe or umbral_population_result and umbral_population_result.get('passed')) and (not admin_probe or admin_result and admin_result.get('passed')) and (not continuity_probe or continuity_result and continuity_result.get('passed')) and (not menu_probe or menu_result and menu_result.get('passed')) and (not crystal_probe or crystal_result and crystal_result.get('passed')) and (not arrival_audio_probe or arrival_audio_result and arrival_audio_result.get('passed')) and (not claw_probe or claw_result and claw_result.get('passed')) and (not biomes_probe or biomes_result and biomes_result.get('passed')) and (not past_world or past_result and past_result.get('passed')) and (not beta_probe or beta_result and beta_result.get('passed')) and (not journey_probe or journey_result and journey_result.get('passed')) and not errors and proc.returncode==0 and 'Quit correctly' in log and preserved),
        'colosoRiseResult':coloso_rise_result,'umbralPopulationResult':umbral_population_result,'continuityResult':continuity_result,'menuResult':menu_result,'crystalResult':crystal_result,'arrivalAudioResult':arrival_audio_result,'clawResult':claw_result,'journeyResult':journey_result,'betaResult':beta_result, 'biomesResult':biomes_result,
        'adminResult':admin_result,'pastArrivalResult':past_result,
        'result':result,'errors':errors,'exitCode':proc.returncode,'quitCorrectly':'Quit correctly' in log,
        'runtimePath':str(runtime),'existingServersPreserved':preserved,'existingServers':before,'serverVersion':version,
        'settingsTemplateSha256':hashlib.sha256(template.read_bytes()).hexdigest(),
        'worldDatabaseCopied':bool(stage_world),'closedPastStage':str(stage_world) if stage_world else None,'officialModified':False,'clientVisualVerified':False,'realWorldMigrationVerified':False}
    (out/'native.log').write_text(log,encoding='utf-8');write(out/'native.json',report)
    print(json.dumps({'passed':report['passed'],'checks':len((result or {}).get('checks',[])), 'journeyResult':journey_result,'betaResult':beta_result, 'biomesResult':biomes_result,'pastArrivalChecks':len((past_result or {}).get('checks',[])),'pastArrivalError':(past_result or {}).get('error'),'errors':errors,'resultError':(result or {}).get('error'),'existingServersPreserved':preserved,'report':str(out/'native.json')}))
    if not report['passed']:raise RuntimeError('Native complete-addon check failed')

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--candidate',type=Path,required=True);p.add_argument('--source-server',type=Path,required=True);p.add_argument('--out',type=Path,required=True)
    p.add_argument('--reuse-lab',type=Path,help='Closed, previously verified test server under .local on the same port')
    p.add_argument('--coloso-rise-probe',action='store_true')
    p.add_argument('--umbral-population-probe',action='store_true')
    p.add_argument('--admin-probe',action='store_true')
    p.add_argument('--continuity-probe',action='store_true')
    p.add_argument('--menu-probe',action='store_true')
    p.add_argument('--expected-server-version',choices=['1.26.60.6','1.26.70.3'],default='1.26.60.6')
    p.add_argument('--crystal-probe',action='store_true')
    p.add_argument('--arrival-audio-probe',action='store_true')
    p.add_argument('--biomes-probe',action='store_true')
    p.add_argument('--past-world',type=Path)
    p.add_argument('--beta-probe',action='store_true')
    p.add_argument('--closed-world',type=Path)
    p.add_argument('--journey-probe',action='store_true')
    p.add_argument('--claw-probe',action='store_true');p.add_argument('--port',type=int,default=19172)
    a=p.parse_args();run(a.candidate,a.source_server,a.out,a.biomes_probe,a.past_world,a.beta_probe,a.closed_world,a.journey_probe,a.claw_probe,a.port,a.arrival_audio_probe,a.crystal_probe,a.menu_probe,a.expected_server_version,a.continuity_probe,a.umbral_population_probe,a.coloso_rise_probe,a.reuse_lab,a.admin_probe)
