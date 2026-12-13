"""Paquete inmutable: mismo nombre solo se acepta si su contenido es idéntico."""
from pathlib import Path
from io import BytesIO
import hashlib,json,zipfile,os
ROOT=Path(__file__).resolve().parents[1]
version=json.loads((ROOT/'package.json').read_text())['version']
release=json.loads((ROOT/'release_manifest.json').read_text())
def archive(entries):
    data=BytesIO()
    with zipfile.ZipFile(data,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for name,payload in sorted(entries):
            info=zipfile.ZipInfo(name,(2026,11,30,0,0,0));info.compress_type=zipfile.ZIP_DEFLATED
            z.writestr(info,payload)
    return data.getvalue()
packs=[]
for folder,label in [('behavior_packs','BP'),('resource_packs','RP')]:
    entries=[]
    for relative,digest in release['files'].items():
        if not relative.startswith(folder+'/'):continue
        payload=(ROOT/relative).read_bytes()
        assert hashlib.sha256(payload).hexdigest()==digest,relative
        entries.append((relative[len(folder)+1:],payload))
    packs.append((f'warland_venue_{label}_{version}.mcpack',archive(entries)))
payload=archive(packs)
target=ROOT.parent/'paquetes'/f'warland_venue_{version}.mcaddon'
target.parent.mkdir(exist_ok=True)
if target.exists() and target.read_bytes()!=payload:
    raise SystemExit(f'No se sobrescribe una entrega inmutable: {target}. Incrementar versión.')
if not target.exists():
    pending=target.with_suffix('.mcaddon.tmp');pending.write_bytes(payload);os.replace(pending,target)
digest=hashlib.sha256(payload).hexdigest()
sidecar=target.with_suffix('.mcaddon.sha256');pending=sidecar.with_suffix('.sha256.tmp')
pending.write_text(f'{digest}  {target.name}\n');os.replace(pending,sidecar)
print(f'{target}\nSHA-256 {digest}')
