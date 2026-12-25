"""One installable WARLAND BP/RP pair. Modular source files are not installers.

Never edits a Minecraft installation. Existing worlds require a separate saved
property migration before their old component-pack references can be removed.
"""
from pathlib import Path
import argparse, collections, hashlib, json, shutil, uuid, zipfile, struct, zlib, subprocess

ROOT=Path(__file__).resolve().parents[1]
VERSION=[0,8,129]
BP_ID='0c8a75c4-f955-5e24-bacf-72e9b2cb02ec'
RP_ID='3493724d-c395-54d4-929c-a229b0398abf'
def read(p): return json.loads(p.read_text(encoding='utf-8-sig'))
def write(p,v):
    p.parent.mkdir(parents=True,exist_ok=True)
    p.write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
def digest(p): return hashlib.sha256(p.read_bytes()).hexdigest()

def pack_icon():
    # Original code-drawn pixel W; both halves of the addon use the same icon.
    rows=[]
    glyph=['1000001','1000001','1000001','1001001','1010101','1100011','1000001']
    for y in range(128):
        row=bytearray()
        for x in range(128):
            color=(16,22,27,255)
            if 6<=x<122 and 6<=y<122 and (x<10 or x>=118 or y<10 or y>=118):color=(172,135,65,255)
            gx,gy=(x-22)//12,(y-22)//12
            if 0<=gx<7 and 0<=gy<7 and glyph[gy][gx]=='1':color=(237,213,151,255)
            row.extend(color)
        rows.append(b'\0'+row)
    def chunk(kind,data):return struct.pack('>I',len(data))+kind+data+struct.pack('>I',zlib.crc32(kind+data)&0xffffffff)
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',128,128,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(b''.join(rows)))+chunk(b'IEND',b'')
def merge(a,b,path=''):
    if a==b:return a
    if isinstance(a,dict) and isinstance(b,dict):
        result=dict(a)
        for k,v in b.items():result[k]=merge(result[k],v,path+'/'+k) if k in result else v
        return result
    if path=='/resource_pack_name':return 'WARLAND'
    if path=='/format_version':return max([a,b],key=lambda v:tuple(v) if isinstance(v,list) else tuple(int(n) for n in str(v).split('.')))
    # No silent priority loss in geometry, UI, sounds, items or terrain indexes.
    raise ValueError('Conflicting content at '+path+': '+repr(a)[:100]+' / '+repr(b)[:100])
def combine_flipbooks(current,incoming):
    tiles={row['atlas_tile']:row for row in current}
    for row in incoming:
        tile=row['atlas_tile']
        if tile in tiles and tiles[tile]!=row:raise ValueError('Different flipbooks for '+tile)
        tiles[tile]=row
    return list(tiles.values())

def add_team_ui(dst):
    team=ROOT/'tools/warland_api/integrado/equipos'
    ui='ui/warland_team_palette.json'
    defs=dst/'ui/_ui_defs.json'
    data=read(defs)
    if ui in data['ui_defs'] or (dst/ui).exists():
        raise ValueError('Paleta duplicada')
    shutil.copy2(team/ui,dst/ui)
    data['ui_defs'].append(ui)
    write(defs,data)

def route_venue(dst,server,venue,*,register=False):
    from tempfile import TemporaryDirectory
    folder=ROOT/'tools/warland_api'
    rp=ROOT/'packs/resource_packs'
    cash=rp/'WARLAND_Cajero_RP'
    output=dst/'ui/server_form.json'
    # El paquete unificado aloja la demo de la API junto al Cajero.
    # Para el registro cada interfaz tiene que verse solo en su RP de origen.
    with TemporaryDirectory(prefix='warland-api-') as tmp:
        views=Path(tmp)
        demo='ui/warland_ui_demo.json'
        defs='ui/_ui_defs.json'
        if read(cash/demo)!=read(folder/'addon/resource_packs'/demo):
            raise ValueError('La demo local difiere de la API')
        shutil.copytree(cash/'ui',views/'cajero/ui',ignore=shutil.ignore_patterns('warland_ui_demo.json'))
        cashdefs=read(cash/defs)
        cashdefs['ui_defs'].remove(demo)
        write(views/'cajero'/defs,cashdefs)
        write(views/'api'/defs,{'ui_defs':[demo]})
        shutil.copy2(cash/demo,views/'api'/demo)
        args=['--registry','registro/integrado.json','--rp','venue='+str(rp/'WARLAND_Venue_RP'),
              '--rp','cajero='+str(views/'cajero'),'--rp','warland_ui='+str(views/'api')]
        args+=['--rp','equipos=integrado/equipos']
        if register:
            subprocess.run(['node','tools/registro/cli.mjs','--escribir','--out',str(output),*args],cwd=folder,check=True)
        subprocess.run(['node','tools/registro/cli.mjs','--comprobar',*args],cwd=folder,check=True)
        subprocess.run(['node','tools/router/cli.mjs',*args,'--out',str(output)],cwd=folder,check=True,stdout=subprocess.PIPE)
    add_team_ui(dst)
    resolved=read(output)
    if not {'warland_venue_agenda','warland_ui_router'} <= resolved.keys():
        raise ValueError('Falta la agenda o el enrutador común')
    if str(resolved['warland_ui_router']).count('@warland_team_palette.warland_team_palette')!=1:
        raise ValueError('Ruta de paleta ausente o ambigua')
    return resolved

def build(out):
    from prepare_arrival_audio import ensure
    ensure()
    from prepare_past_glitch import ensure as ensure_glitch
    ensure_glitch()
    out=out.resolve()
    if out.exists():raise RuntimeError('Use a fresh stage, not an existing output: '+str(out))
    report={'version':VERSION,'modules':[],'files':[],'merged':[],'propertyMigration':{},'requiresWorldMigration':True,'installed':False}
    report['sourceHashes']={p.relative_to(ROOT).as_posix():digest(p) for base in [ROOT/'packs',ROOT/'pack-order'] for p in sorted(base.rglob('*')) if p.is_file()}
    report['sourceCommit']=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip() if (ROOT/'.git').exists() else 'local'
    stages={}
    for kind,name,ident in [('behavior_packs','WARLAND_BP',BP_ID),('resource_packs','WARLAND_RP',RP_ID)]:
        dst=out/name;dst.mkdir(parents=True);stages[kind]=dst
        entries=[];manifests={read(m)['header']['uuid']:m for m in (ROOT/'packs'/kind).glob('*/manifest.json')}
        refs=read(ROOT/'pack-order'/('world_'+kind+'.json'))
        if len(manifests)!=len(list((ROOT/'packs'/kind).glob('*/manifest.json'))):raise ValueError('Duplicate source pack UUID')
        if len(refs)!=len({r['pack_id'] for r in refs}) or {r['pack_id'] for r in refs}!=set(manifests):raise ValueError('Unreferenced or duplicate source pack; refusing omission')
        for ref in refs:
            manifest=manifests[ref['pack_id']];m=read(manifest);folder=manifest.parent;slug=folder.name.lower()
            if ref['version']!=m['header']['version']:raise ValueError('Activation version mismatch: '+str(folder))
            report['modules'].append({'folder':folder.name,'uuid':ref['pack_id'],'version':m['header']['version']})
            if kind=='behavior_packs':report['propertyMigration'][ref['pack_id']]=BP_ID
            for mod in m['modules']:
                if mod['type']=='script':entries.append('./components/'+slug+'/'+mod['entry'].removeprefix('scripts/'))
            for src in sorted(folder.rglob('*')):
                if not src.is_file():continue
                rel=src.relative_to(folder)
                if rel.name in ['manifest.json','pack_icon.png','asset-sources.json']:continue
                target=dst/rel
                if rel.parts[0]=='scripts':target=dst/'scripts/components'/slug/Path(*rel.parts[1:])
                target.parent.mkdir(parents=True,exist_ok=True)
                if target.exists() and src.read_bytes()!=target.read_bytes():
                    if src.suffix=='.lang':
                        def lang(p):return dict(line.split('=',1) for line in p.read_text(encoding='utf-8-sig').splitlines() if '=' in line and not line.startswith('##'))
                        vals=merge(lang(target),lang(src));target.write_text('\n'.join(k+'='+v for k,v in vals.items())+'\n',encoding='utf-8')
                    elif rel.as_posix()=='texts/languages.json':write(target,sorted(set(read(target)+read(src))))
                    elif rel.as_posix()=='textures/flipbook_textures.json':write(target,combine_flipbooks(read(target),read(src)))
                    elif rel.as_posix()=='ui/server_form.json' and slug=='warland_venue_rp':write(target,route_venue(dst,read(target),read(src)))
                    elif src.suffix=='.json':write(target,merge(read(target),read(src)))
                    else:raise RuntimeError('Binary collision: '+str(src))
                    report['merged'].append(rel.as_posix())
                else:shutil.copy2(src,target)
                if slug=='warland_bp' and rel.as_posix()=='scripts/combat-report.js':
                    target.write_text(src.read_text(encoding='utf8').replace('__WARLAND_BUILD__','.'.join(map(str,VERSION))),encoding='utf8',newline='\n')
                report['files'].append({'source':src.relative_to(ROOT).as_posix(),'sourceSha256':digest(src),'output':target.relative_to(out).as_posix()})
        manifest={'format_version':2,'header':{'name':'WARLAND · '+('Juego' if kind=='behavior_packs' else 'Recursos'),'description':'Todo WARLAND en un solo complemento. Incluye criaturas, Umbral, lobby, economia y HUD.','uuid':ident,'version':VERSION,'min_engine_version':[1,26,70]},'modules':[{'type':'data' if kind=='behavior_packs' else 'resources','uuid':str(uuid.uuid5(uuid.NAMESPACE_URL,'warland/unified/'+kind)),'version':VERSION}]}
        if kind=='behavior_packs':
            manifest['modules'].append({'type':'script','language':'javascript','entry':'scripts/main.js','uuid':str(uuid.uuid5(uuid.NAMESPACE_URL,'warland/unified/script')),'version':VERSION})
            manifest['dependencies']=[{'uuid':RP_ID,'version':VERSION},{'module_name':'@minecraft/server','version':'2.13.0-beta'},{'module_name':'@minecraft/server-ui','version':'2.0.0'}]
            entry='// Unified entry point; original module-relative imports are preserved.\n'+'\n'.join("import '"+e+"';" for e in entries)+'\n'
            if (dst/'scripts/components/warland_lobby_bp/past-return.js').is_file():
                if not (dst/'scripts/components/warland_bp/past.js').is_file():raise ValueError('Past return needs the complete Base component')
                entry+="import {registerPastLobbyTransfer} from './components/warland_bp/past.js';\nimport {returnFromPast} from './components/warland_lobby_bp/past-return.js';\nregisterPastLobbyTransfer(returnFromPast);\n"
                entry+="import {pastArrivalMusic} from './components/warland_bp/past.js';\nimport {registerArrivalMusic} from './components/warland_lobby_bp/arrival-runtime.js';\nregisterArrivalMusic(pastArrivalMusic);\n"
            if (dst/'scripts/components/warland_bp/market.js').is_file():
                entry+="import {registerMarketGate,atGate} from './components/warland_lobby_bp/lobby-gates.js';\nimport {registerMarket} from './components/warland_bp/market.js';\nregisterMarket(registerMarketGate,atGate(0,0,36,80));\nimport {registerGames} from './components/warland_lobby_bp/lobby-gates.js';\nimport {registerRecreation} from './components/warland_bp/recreation.js';\nimport {createCompleteStadium} from './components/warland_sports_bp/bedrock/CreateStadium.js';\nimport {openSportsMenu} from './components/warland_sports_bp/bedrock/SportsMenu.js';\nimport {setUltimateByField} from './components/warland_sports_bp/ultimate/UltimateMode.js';\nregisterRecreation(registerGames,atGate,createCompleteStadium,openSportsMenu,setUltimateByField);\n"
            if (dst/'scripts/components/warland_bp/first-journey.js').is_file():
                entry+="import {requestFirstJourney} from './components/warland_bp/first-journey.js';\nimport {registerFirstJourney} from './components/warland_lobby_bp/main.js';\nregisterFirstJourney(requestFirstJourney);\n"
                entry+="import {syncJourneyJournal} from './components/warland_bp/main.js';\nimport {registerJourneyJournal} from './components/warland_bp/first-journey.js';\nimport {registerLandingJournal} from './components/warland_lobby_bp/arrival-runtime.js';\nregisterJourneyJournal(syncJourneyJournal);\nregisterLandingJournal(syncJourneyJournal);\n"
            if (dst/'scripts/components/warland_clawmachine_bp/index.js').is_file():
                entry+="import {registerClawAccess} from './components/warland_clawmachine_bp/index.js';\nimport {ADMIN_NAMES as clawAdmins} from './components/warland_bp/core.js';\nregisterClawAccess(p=>clawAdmins.includes(p.name.toLowerCase()));\n"
            if (dst/'scripts/components/warland_fireworks_bp/main.js').is_file():
                entry+="import {operator as festivalOperator} from './components/warland_bp/operators.js';\nimport {registerFestivalAccess} from './components/warland_fireworks_bp/main.js';\nregisterFestivalAccess(festivalOperator);\n"
            entry+="import {registerJournal} from './components/warland_bp/bitacora.js';\nimport {visitLobby} from './components/warland_lobby_bp/player-visit.js';\nimport {currentDay as journalDay,manualDay,showTimeline} from './components/warland_lobby_bp/lobby-timeline-runtime.js';\nimport {registerWeekControl} from './components/warland_bp/warland3/runtime.js';\nregisterWeekControl({manualDay,showTimeline});\nimport {operator as journalOperator} from './components/warland_bp/operators.js';\nregisterJournal(p=>visitLobby(p,journalOperator),journalDay);\n"
            if (dst/'scripts/components/warland_venue_bp/bedrock/TrialSignals.js').is_file():
                entry+="import {registerPhaseTitle} from './components/warland_venue_bp/bedrock/TrialSignals.js';\nimport {showBossPhase} from './components/warland_bp/hud-timing.js';\nregisterPhaseTitle(showBossPhase);\n"
            if (dst/'scripts/components/warland_venue_bp/bedrock/ColossusObservation.js').is_file():
                entry+="import {registerDiscoveryListener} from './components/warland_venue_bp/bedrock/ColossusObservation.js';\nimport {notifyEventDiscovery} from './components/warland_bp/global-goals.js';\nregisterDiscoveryListener(notifyEventDiscovery);\n"
            if (dst/'scripts/components/warland_venue_bp/bedrock/Equipment.js').is_file():
                entry+="import {setVenueSecondary} from './components/warland_bp/java-combat.js';\nimport {isScytheSecondary} from './components/warland_venue_bp/bedrock/Equipment.js';\nsetVenueSecondary(isScytheSecondary);\n"
            if (dst/'scripts/components/warland_dark_bp/terrain.js').is_file():
                entry+="import {registerVeins} from './components/warland_bp/forge-runtime.js';\nimport {rootDay} from './components/warland_bp/main.js';\nimport {oreTerrain} from './components/warland_dark_bp/terrain.js';\nregisterVeins(oreTerrain,rootDay);\nimport {registerSeason,giftsMenu} from './components/warland_bp/season.js';\nimport {registerAdvantages} from './components/warland_lobby_bp/lobby-timeline-runtime.js';\nregisterAdvantages(giftsMenu);\nimport {registerAgenda} from './components/warland_venue_bp/bedrock/PlayerJournal.js';\nimport {onGameComplete} from './components/warland_bp/recreation.js';\nregisterSeason(rootDay,registerAgenda,onGameComplete);\n"
            entry+="import {notifyPlayer,notifyEvent} from './components/warland_bp/chat-notice.js';\n"
            if (dst/'scripts/components/warland_dark_bp/route-notice.js').is_file():
                entry+="import {registerRouteNotice} from './components/warland_dark_bp/route-notice.js';\nregisterRouteNotice(notifyPlayer);\n"
            if (dst/'scripts/components/warland_venue_bp/bedrock/EventNotice.js').is_file():
                entry+="import {registerEventNotice} from './components/warland_venue_bp/bedrock/EventNotice.js';\nregisterEventNotice(notifyEvent);\n"
            if (dst/'scripts/components/warland_venue_bp/events/meteor/RadiantShower.js').is_file():
                entry+="import {registerAction as registerMeteorAction} from './components/warland_bp/actions.js';\nimport {requireAccess as checkMeteorAdmin,operator as meteorAdmin} from './components/warland_bp/operators.js';\nimport {previewShower} from './components/warland_venue_bp/bedrock/Presentation.js';\nregisterMeteorAction('lluvia_astral',p=>{checkMeteorAdmin(p);previewShower(p,meteorAdmin)});\n"
            if (dst/'scripts/components/warland_bp/biome-visits.js').is_file():
                entry+="""import {registerBiomeVisits} from './components/warland_bp/biome-visits.js';
import {adminBiomeTrip,menu as openUmbral} from './components/warland_dark_bp/main.js';
import {cfg as darkGuideCfg} from './components/warland_dark_bp/void-config.js';
import {caveHabitats as guideCaves} from './components/warland_dark_bp/umbral-caverns.js';
registerBiomeVisits(darkGuideCfg.biomes.catalog,guideCaves,adminBiomeTrip,openUmbral);
import {registerRegionDiscoveries} from './components/warland_bp/region-discovery.js';
import {isGenerated as regionReady,generatedBiomeAt as regionSaved,biomeAt as regionAt,caverns as regionCaves} from './components/warland_dark_bp/terrain.js';
import {habitatForSpawn as regionHabitat} from './components/warland_dark_bp/umbral-habitat-population.js';
registerRegionDiscoveries({ready:regionReady,caves:regionCaves,habitat:(x,z)=>regionHabitat(x,z,regionSaved,regionAt)});

"""
            entry="import './components/warland_cajero_bp/warland_ui/src/main.js';\n"+entry
            (dst/'scripts/main.js').write_text(entry,encoding='utf-8')
        write(dst/'manifest.json',manifest)
        (dst/'pack_icon.png').write_bytes(pack_icon())
    from build_landscapes import build_structures
    build_structures(out/'WARLAND_BP')
    from build_discoveries import build_discoveries
    report['discoveries']=build_discoveries(out/'WARLAND_BP',out/'WARLAND_RP')
    from cash_inventory_icons import icon_map
    report['cashInventoryIcons']=icon_map(out)
    from prepare_journey_audio import include as include_journey
    include_journey(stages,report)
    report['merged']=sorted(set(report['merged']))
    report['outputHashes']={p.relative_to(out).as_posix():digest(p) for d in stages.values() for p in d.rglob('*') if p.is_file()}
    write(out/'consolidation.json',report)
    addon=out/'WARLAND.mcaddon'
    with zipfile.ZipFile(addon,'w',zipfile.ZIP_DEFLATED) as z:
        for rel in sorted(report['outputHashes']):
            info=zipfile.ZipInfo(rel,(2026,1,1,0,0,0));info.compress_type=zipfile.ZIP_DEFLATED
            z.writestr(info,(out/rel).read_bytes())
    with zipfile.ZipFile(addon) as z:
        assert {n:hashlib.sha256(z.read(n)).hexdigest() for n in z.namelist()}==report['outputHashes']
        assert len([n for n in z.namelist() if n.endswith('/manifest.json')])==2
    print(json.dumps({'addon':str(addon),'sha256':digest(addon),'sourceFiles':len(report['files']),'outputFiles':len(report['outputHashes']),'packs':2,'requiresWorldMigration':True}))
    return report
if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--out',required=True,type=Path);args=parser.parse_args();build(args.out)
