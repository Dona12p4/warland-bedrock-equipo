"""Load the complete addon in a NEW temporary BDS; never stop an existing BDS.

Uses the already-approved settings of a closed lab, not an official world's DB.
This verifies native loading and registries, not client visuals or world migration.
"""
from pathlib import Path
import argparse, hashlib, json, queue, re, shutil, subprocess, threading, time

def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def write(p,v):p.write_text(json.dumps(v,indent=2),encoding='utf-8')

def processes():
    raw=subprocess.check_output(['powershell','-NoProfile','-Command',
        "@(Get-CimInstance Win32_Process -Filter \"Name = 'bedrock_server.exe'\" | Select-Object ProcessId,ExecutablePath) | ConvertTo-Json -Compress"],text=True).strip()
    value=json.loads(raw or '[]');return value if isinstance(value,list) else [value]

def run(candidate,source,out,biomes_probe=False,past_world=None,beta_probe=False,closed_world=None,journey_probe=False,claw_probe=False,port=19172,arrival_audio_probe=False,crystal_probe=False,menu_probe=False,expected_server_version='1.26.60.6',continuity_probe=False):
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
        elif src.is_file():shutil.copy2(src,server/name)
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
        shutil.copy2(Path(__file__).with_name('biomes-native-probe.js'),bp/'scripts/biomes-probe.js')
        with (bp/'scripts/main.js').open('a',encoding='utf-8') as f:f.write("\nimport './biomes-probe.js';\n")
        manifest=read(bp/'manifest.json')
        manifest['dependencies'].append({'module_name':'@minecraft/server-gametest','version':'1.0.0-beta'})
        write(bp/'manifest.json',manifest)
    if past_world:
        shutil.copy2(Path(__file__).with_name('past-arrival-native-probe.js'),bp/'scripts/past-arrival-probe.js')
        with (bp/'scripts/main.js').open('a',encoding='utf-8')as f:f.write("\nimport './past-arrival-probe.js';\n")
        manifest=read(bp/'manifest.json')
        if not any(d.get('module_name')=='@minecraft/server-gametest' for d in manifest['dependencies']):manifest['dependencies'].append({'module_name':'@minecraft/server-gametest','version':'1.0.0-beta'})
        write(bp/'manifest.json',manifest)
    if beta_probe:
        shutil.copy2(Path(__file__).with_name('beta-native-probe.js'),bp/'scripts/beta-probe.js')
        with (bp/'scripts/main.js').open('a',encoding='utf-8') as f:f.write("\nimport './beta-probe.js';\n")
        manifest=read(bp/'manifest.json')
        if not any(d.get('module_name')=='@minecraft/server-gametest' for d in manifest['dependencies']):manifest['dependencies'].append({'module_name':'@minecraft/server-gametest','version':'1.0.0-beta'})
        write(bp/'manifest.json',manifest)
    if journey_probe:
        shutil.copy2(Path(__file__).with_name('first-journey-native-probe.js'),bp/'scripts/first-journey-probe.js')
        with (bp/'scripts/main.js').open('a',encoding='utf-8') as f:f.write("\nimport './first-journey-probe.js';\n")
        manifest=read(bp/'manifest.json')
        if not any(d.get('module_name')=='@minecraft/server-gametest' for d in manifest['dependencies']):manifest['dependencies'].append({'module_name':'@minecraft/server-gametest','version':'1.0.0-beta'})
        write(bp/'manifest.json',manifest)
    if claw_probe:
        shutil.copy2(Path(__file__).with_name('claw-native-probe.js'),bp/'scripts/claw-probe.js')
        with (bp/'scripts/main.js').open('a',encoding='utf-8') as f:f.write("\nimport './claw-probe.js';\n")
        manifest=read(bp/'manifest.json')
        if not any(d.get('module_name')=='@minecraft/server-gametest' for d in manifest['dependencies']):manifest['dependencies'].append({'module_name':'@minecraft/server-gametest','version':'1.0.0-beta'})
        write(bp/'manifest.json',manifest)
    if arrival_audio_probe:
        shutil.copy2(Path(__file__).with_name('arrival-audio-native-probe.js'),bp/'scripts/arrival-audio-probe.js')
        with (bp/'scripts/main.js').open('a',encoding='utf-8') as f:f.write("\nimport './arrival-audio-probe.js';\n")
        manifest=read(bp/'manifest.json')
        if not any(d.get('module_name')=='@minecraft/server-gametest' for d in manifest['dependencies']):manifest['dependencies'].append({'module_name':'@minecraft/server-gametest','version':'1.0.0-beta'})
        write(bp/'manifest.json',manifest)
    if crystal_probe:
        shutil.copy2(Path(__file__).with_name('lobby-crystal-native-probe.js'),bp/'scripts/lobby-crystal-probe.js')
        with (bp/'scripts/main.js').open('a',encoding='utf-8') as f:f.write("\nimport './lobby-crystal-probe.js';\n")
    if menu_probe:
        shutil.copy2(Path(__file__).with_name('menu-native-probe.js'),bp/'scripts/menu-probe.js')
        with (bp/'scripts/main.js').open('a',encoding='utf-8') as f:f.write("\nimport './menu-probe.js';\n")
        manifest=read(bp/'manifest.json')
        if not any(d.get('module_name')=='@minecraft/server-gametest' for d in manifest['dependencies']):manifest['dependencies'].append({'module_name':'@minecraft/server-gametest','version':'1.0.0-beta'})
        write(bp/'manifest.json',manifest)
    if continuity_probe:
        shutil.copy2(Path(__file__).with_name('past-continuity-native-probe.js'),bp/'scripts/past-continuity-probe.js')
        with (bp/'scripts/main.js').open('a',encoding='utf-8') as f:f.write("\nimport './past-continuity-probe.js';\n")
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
    proc=subprocess.Popen([str(server/'bedrock_server.exe')],cwd=server,stdin=subprocess.PIPE,stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,text=True,encoding='utf-8',errors='replace',creationflags=subprocess.CREATE_NO_WINDOW)
    q=queue.Queue();lines=[];result=None;continuity_result=None;menu_result=None;crystal_result=None;arrival_audio_result=None;claw_result=None;biomes_result=None;past_result=None;beta_result=None;journey_result=None;stopping=False;deadline=time.monotonic()+(700 if crystal_probe else 200)
    def reader():
        for line in proc.stdout:q.put(line)
    threading.Thread(target=reader,daemon=True).start()
    while proc.poll() is None or not q.empty():
        try:line=q.get(timeout=.2)
        except queue.Empty:line=''
        if line:
            lines.append(line)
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
        if proc.poll() is None and not stopping and ((result is not None and (not continuity_probe or continuity_result is not None) and (not menu_probe or menu_result is not None) and (not crystal_probe or crystal_result is not None) and (not arrival_audio_probe or arrival_audio_result is not None) and (not claw_probe or claw_result is not None) and (not biomes_probe or biomes_result is not None) and (not past_world or past_result is not None) and (not beta_probe or beta_result is not None) and (not journey_probe or journey_result is not None)) or time.monotonic()>deadline):
            # Only the process created above receives stop. Existing servers are untouched.
            proc.stdin.write('stop\n');proc.stdin.flush();stopping=True
        if stopping and time.monotonic()>deadline+40:raise RuntimeError('Test BDS did not confirm exit; do not force or copy PID '+str(proc.pid))
    log=''.join(lines);errors=[l for l in log.splitlines() if (re.search(r'\bERROR\]',l,re.I) or 'storm_error' in l)]
    after=processes();preserved=all(p in after for p in before)
    report={'passed':bool(result and result.get('passed') and (not continuity_probe or continuity_result and continuity_result.get('passed')) and (not menu_probe or menu_result and menu_result.get('passed')) and (not crystal_probe or crystal_result and crystal_result.get('passed')) and (not arrival_audio_probe or arrival_audio_result and arrival_audio_result.get('passed')) and (not claw_probe or claw_result and claw_result.get('passed')) and (not biomes_probe or biomes_result and biomes_result.get('passed')) and (not past_world or past_result and past_result.get('passed')) and (not beta_probe or beta_result and beta_result.get('passed')) and (not journey_probe or journey_result and journey_result.get('passed')) and not errors and proc.returncode==0 and 'Quit correctly' in log and preserved),
        'continuityResult':continuity_result,'menuResult':menu_result,'crystalResult':crystal_result,'arrivalAudioResult':arrival_audio_result,'clawResult':claw_result,'journeyResult':journey_result,'betaResult':beta_result, 'biomesResult':biomes_result,
        'pastArrivalResult':past_result,
        'result':result,'errors':errors,'exitCode':proc.returncode,'quitCorrectly':'Quit correctly' in log,
        'existingServersPreserved':preserved,'existingServers':before,'serverVersion':version,
        'settingsTemplateSha256':hashlib.sha256(template.read_bytes()).hexdigest(),
        'worldDatabaseCopied':bool(stage_world),'closedPastStage':str(stage_world) if stage_world else None,'officialModified':False,'clientVisualVerified':False,'realWorldMigrationVerified':False}
    (out/'native.log').write_text(log,encoding='utf-8');write(out/'native.json',report)
    print(json.dumps({'passed':report['passed'],'checks':len((result or {}).get('checks',[])), 'journeyResult':journey_result,'betaResult':beta_result, 'biomesResult':biomes_result,'pastArrivalChecks':len((past_result or {}).get('checks',[])),'pastArrivalError':(past_result or {}).get('error'),'errors':errors,'resultError':(result or {}).get('error'),'existingServersPreserved':preserved,'report':str(out/'native.json')}))
    if not report['passed']:raise RuntimeError('Native complete-addon check failed')

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--candidate',type=Path,required=True);p.add_argument('--source-server',type=Path,required=True);p.add_argument('--out',type=Path,required=True)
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
    a=p.parse_args();run(a.candidate,a.source_server,a.out,a.biomes_probe,a.past_world,a.beta_probe,a.closed_world,a.journey_probe,a.claw_probe,a.port,a.arrival_audio_probe,a.crystal_probe,a.menu_probe,a.expected_server_version,a.continuity_probe)
