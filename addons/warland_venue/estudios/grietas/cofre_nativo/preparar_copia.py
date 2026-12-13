"""Crea exclusivamente una instancia nueva desde un respaldo detenido del BDS."""
from pathlib import Path
import argparse, json, re, shutil, zipfile
study = Path(__file__).resolve().parent
venue = study.parents[3]
main = venue.parent / 'servidor_pruebas_bedrock'
cli = argparse.ArgumentParser()
cli.add_argument('respaldo', type=Path)
cli.add_argument('destino', type=Path)
cli.add_argument('--puerto', type=int, default=19142)
args = cli.parse_args()
src = args.respaldo.resolve()
if not src.is_relative_to((venue/'integracion_servidor/respaldos').resolve()) or not (src/'db/CURRENT').is_file():
    raise SystemExit('Se requiere un respaldo de mundo de la integración.')
dst=args.destino.resolve()
if dst.is_relative_to(main.resolve()) or dst.exists():
    raise SystemExit('La carpeta destino debe ser nueva y ajena al servidor habitual.')
dst.mkdir(mode=0o700, parents=True)
(dst/'.gitignore').write_text('*\n')
with zipfile.ZipFile(venue/'integracion_servidor/actualizaciones/1.26.70.3/servidor.zip') as z:
    z.extractall(dst)
(dst/'bedrock_server').chmod(0o755)
for config in ['allowlist.json','permissions.json','config']:
    if (main/config).is_dir():shutil.copytree(main/config,dst/config,dirs_exist_ok=True)
    else:shutil.copy2(main/config,dst/config)
name='Warland Cofre Beta'
w=dst/'worlds'/name
shutil.copytree(src,w)
(w/'levelname.txt').write_text(name)
data=(w/'level.dat').read_bytes()
flag=b'\x0a\x0b\x00experiments'
assert data.count(flag)==1 and b'\x08\x00gametest' not in data
body=data[8:].replace(flag,flag+b'\x01\x08\x00gametest\x01')
for key in [b'experiments_ever_used',b'saved_with_toggled_experiments']:
    assert body.count(key+b'\x00')==1
    body=body.replace(key+b'\x00',key+b'\x01')
(w/'level.dat').write_bytes(data[:4]+len(body).to_bytes(4,'little')+body)
for category in ['behavior','resource']:
    kind=category+'_packs'
    packs=json.loads((w/('world_'+kind+'.json')).read_text())
    for addon in ['warland_sports','warland_venue']:
        p=dst/kind/addon
        shutil.copytree((main/kind/addon).resolve(),p)
        m=json.loads((p/'manifest.json').read_text())
        if addon=='warland_venue' and category=='behavior':
            assert m['header']['version']==[0,1,107], 'Revisar el adaptador al cambiar la base'
            m['header']['version']=[0,1,10701]
            m['header']['name']='Warland Venue · Ensayo de cofre nativo'
            for module in m['modules']:module['version']=m['header']['version']
            for dep in m['dependencies']:
                if dep.get('module_name')=='@minecraft/server':dep['version']='2.13.0-beta'
            (p/'manifest.json').write_text(json.dumps(m,indent=2)+'\n')
            shutil.copy2(study/'RiftChest.mjs',p/'scripts/bedrock/RiftChest.js')
        next(i for i in packs if i['pack_id']==m['header']['uuid'])['version']=m['header']['version']
    (w/('world_'+kind+'.json')).write_text(json.dumps(packs,indent=2)+'\n')
props=(main/'server.properties').read_text()
for k,v in {'server-name':name,'level-name':name,'server-port':args.puerto,'server-portv6':args.puerto+1,
            'server-udp-ports':args.puerto,'enable-lan-visibility':'false'}.items():
    props,n=re.subn(r'^'+k+r'=.*$',k+'='+str(v),props,flags=re.MULTILINE)
    assert n==1,k
assert 'allow-list=true' in props and 'online-mode=true' in props
(dst/'server.properties').write_text(props)
print(dst)
