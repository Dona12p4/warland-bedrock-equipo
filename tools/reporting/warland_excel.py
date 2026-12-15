"""Update the local WARLAND 3 BETA report. Only open LevelDB on a disposable copy."""
from datetime import datetime
import hashlib
import json
import os
from pathlib import Path
import shutil
import struct
import subprocess
import sys
import tempfile

PACK='0c8a75c4-f955-5e24-bacf-72e9b2cb02ec'
TITLE='WARLAND 3 BETA'
# Read Bedrock's little-endian DynamicProperties compound only.
class NBT:
    def __init__(self, data): self.data=data;self.i=0
    def take(self,n):
        if n<0 or self.i+n>len(self.data):raise ValueError('NBT inválido')
        b=self.data[self.i:self.i+n];self.i+=n;return b
    def num(self,f):return struct.unpack('<'+f,self.take(struct.calcsize('<'+f)))[0]
    def string(self):return self.take(self.num('H')).decode('utf8','surrogateescape')
    def tag(self,t):
        if 1<=t<=6:return self.num('bhiqfd'[t-1])
        if t==7:return self.take(self.num('i'))
        if t==8:return self.string()
        if t==9:
            kind=self.num('B')
            return [self.tag(kind) for _ in range(self.num('i'))]
        if t==10:
            obj={}
            while kind:=self.num('B'):
                key=self.string()
                obj[key]=self.tag(kind)
            return obj
        if t in (11,12):return self.take((4 if t==11 else 8)*self.num('i'))
        raise ValueError(t)
    def props(self):
        if self.num('B')!=10:raise ValueError('Raíz NBT inválida')
        self.string()
        return self.tag(10)[PACK]

def closed():
    status=subprocess.run(['powershell.exe','-NoProfile','-NonInteractive','-Command',
        "if(Get-Process -Name Minecraft.Windows -ErrorAction SilentlyContinue){exit 9};exit 0"],
        creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
    if status.returncode:raise RuntimeError('Guarda y cierra Minecraft para leer la última partida. El Excel anterior sigue intacto.')

def world_path():
    closed()
    users=Path(os.environ['APPDATA'])/'Minecraft Bedrock/Users'
    worlds=[f.parent for f in users.glob('*/games/com.mojang/minecraftWorlds/*/levelname.txt')
            if f.read_text(encoding='utf-8-sig').strip()==TITLE]
    if len(worlds)!=1:raise ValueError('Se necesita exactamente un mundo local llamado '+TITLE)
    w=worlds[0]
    if not w.resolve().is_relative_to(users.resolve()):raise ValueError('Ruta de partida no válida')
    refs=json.loads((w/'world_behavior_packs.json').read_text(encoding='utf-8-sig'))
    if len(refs)!=1 or refs[0]['pack_id']!=PACK:raise ValueError('El complemento activo no coincide')
    return w

def digest(folder):
    def sha(path):
        if path.is_symlink() or path.is_junction():raise RuntimeError('Enlace inesperado')
        with path.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
    return {p.name:sha(p) for p in folder.iterdir() if p.is_file()}

def snapshot(w,project,guard=closed):
    guard()
    src=w/'db'
    if src.is_symlink() or src.is_junction() or not (src/'CURRENT').is_file():raise ValueError('DB inválida')
    if any(not p.is_file() for p in src.iterdir()):raise ValueError('Estructura DB desconocida')
    sys.path.insert(0,str(project/'.runtime/world-tools'))
    from amulet.leveldb import LevelDB
    with tempfile.TemporaryDirectory(prefix='warland-excel-') as temp:
        before=digest(src)
        guard()
        copy=shutil.copytree(src,Path(temp)/'db')
        guard()
        if before!=digest(copy) or before!=digest(src):raise RuntimeError('El mundo cambió durante la copia')
        stamp=int(max(p.stat().st_mtime for p in src.iterdir())*1000)
        db=LevelDB(str(copy))
        try:props=NBT(db[b'DynamicProperties']).props()
        finally:db.close()
    return props,stamp

def atomic(path,text):
    temp=path.with_suffix(path.suffix+'.partial')
    temp.write_text(text,encoding='utf8')
    temp.replace(path)
def emit(data,props,stamp):
    data.mkdir(parents=True,exist_ok=True)
    def rows(prefix):
        return [json.loads(v) for k,v in props.items() if k.startswith(prefix)]
    def by_id(prefix):
        return {a['id']:a for a in rows(prefix)}
    teams=[team for team in rows('warland:t_') if team.get('members')]
    players=by_id('warland:p_')
    start=props.get('warland:activated_at')
    if not start or not players:raise ValueError('No se encontró la partida activa. Se conserva el informe anterior.')
    accounts=by_id('warland3:account_')
    for key,account in accounts.items():
        account['teamId']=next((t['id'] for t in teams if key in t['members']),None)
        if key in players:players[key]['coins']=account['balance']
    season=props.get('warland:beta_season' if props.get('warland:beta') else 'warland3:season','{}')
    # Older worlds have no rate snapshot. Never infer a historical rate
    # from totals, free beta purchases, or the reader's installation.
    rates={}
    try:
        raw=json.loads(props.get('warland3:shop_prices_v1','{}'))
        if isinstance(raw,dict):
            rates={k:raw[k] for k in ('insurance','heart','halfHeart') if type(raw.get(k)) is int and raw[k]>=0}
    except (TypeError,ValueError):
        pass
    economy=dict(schema=1,at=stamp,season=json.loads(season),prices=rates,
                 accounts=accounts,transactions=by_id('warland3:transaction_'))
    audit=data/'audit.jsonl'
    history={}
    if audit.exists():
        for line in audit.read_text(encoding='utf8').splitlines():
            if line:
                r=json.loads(line)
                history[r['run'],r['seq']]=r
    counts={'combat':0,'security':0}
    page_watermarks={}
    for kind in counts:
        prefix='warland:report_v1_'+kind+'_'
        page_watermarks[kind]=int(props.get(prefix+'cursor',0))
        for name,raw in props.items():
            if not name.startswith(prefix) or not name[len(prefix):].isdigit():continue
            for r in json.loads(raw):
                if r['category']!=kind:raise ValueError('Página inválida')
                key=(r['run'],r['seq'])
                if key in history:
                    if history[key]!=r:raise RuntimeError('Colisión de identificadores')
                else:
                    counts[kind]+=1
                    history[key]=r
    stat=dict(schema=1,at=stamp,activatedAt=start,teams=teams,players=players,localWorld=TITLE,
              pages=page_watermarks)
    prior=data/'statistics.json'
    if prior.exists():
        old=json.loads(prior.read_text(encoding='utf8'))
        if old.get('activatedAt')!=start:raise ValueError('La partida cambió. Archiva el informe antes de iniciar otra temporada.')
        if old['at']>stamp:raise ValueError('La copia es anterior al último informe.')
        for k,cap in [('combat',512),('security',128)]:
            if page_watermarks[k]-old.get('pages',{}).get(k,0)>=cap:
                stat['possibleGap']=True
        if old.get('possibleGap'):stat['possibleGap']=True
    elif any(page_watermarks[k]>=cap for k,cap in [('combat',512),('security',128)]):
        stat['possibleGap']=True
    if counts['combat'] or counts['security'] or not audit.exists():
        atomic(audit,''.join(json.dumps(r,separators=(',',':'))+'\n' for r in sorted(history.values(),key=lambda r:(r['at'],r['seq']))))
    atomic(data/'economy.json',json.dumps(economy))
    atomic(prior,json.dumps(stat))
    return {'players':len(players),'new':counts,'journal':len(history),'possibleGap':stat.get('possibleGap',False),
            'snapshot':datetime.fromtimestamp(stamp/1000).isoformat()}

def main():
    project=Path(__file__).resolve().parents[1]
    if not (project/'scripts/report.mjs').is_file():raise ValueError('Instala el lector en scripts de WARLAND')
    src=world_path()
    props,at=snapshot(src,project)
    publish(project,props,at)

def publish(project,props,at):
    local=project/'data/local-3-beta'
    result=emit(local/'data',props,at)
    print(json.dumps(result,ensure_ascii=False))
    if result['possibleGap']:print('Aviso: la memoria circular pudo sobrescribir eventos antes del último corte.')
    env={**os.environ,'WARLAND_REPORT_ROOT':str(local)}
    subprocess.run(['node',str(project/'scripts/report.mjs')],env=env,cwd=project,check=True)
    book=local/'outputs/warland/WARLAND-estadisticas.xlsx'
    destination=project/'outputs/warland/WARLAND-3-BETA.xlsx'
    destination.parent.mkdir(parents=True,exist_ok=True)
    try:os.replace(book,destination)
    except PermissionError:raise RuntimeError('Cierra la hoja WARLAND-3-BETA y vuelve a actualizar. Los datos ya están guardados.')
    print(destination)
if __name__=='__main__':
    try:main()
    except Exception as e:print('WARLAND:',str(e),file=sys.stderr);sys.exit(1)
