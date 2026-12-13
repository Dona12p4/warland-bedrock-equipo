from pathlib import Path
import tempfile,subprocess,shutil,json,os,time,sys
study=Path(__file__).resolve().parent
if len(sys.argv)!=2: raise SystemExit('Uso: python probar_copia.py RUTA_AL_RESPALDO/world')
backup=Path(sys.argv[1]).resolve()
with tempfile.TemporaryDirectory(prefix='venue-prueba-nativa-') as tmp:
 s=Path(tmp)/'bds'
 subprocess.run(['python',str(study/'preparar_copia.py'),str(backup),str(s),'--puerto','19630'],check=True)
 p=s/'behavior_packs/warland_venue';m=json.loads((p/'manifest.json').read_text());m['dependencies'].append({'module_name':'@minecraft/server-gametest','version':'1.0.0-beta'});(p/'manifest.json').write_text(json.dumps(m))
 with (p/'scripts/bedrock/RiftChest.js').open('a') as f:f.write('\nexport {loadVault,storage,bag,active,finish};\n')
 shutil.copy(study/'prueba.mjs',p/'scripts/prueba.js')
 with (p/'scripts/main.js').open('a') as f:f.write('\nimport "./prueba.js";\n')
 for expected in ['GUARDADO','REINICIO_OK']:
  log=s/'prueba.log'
  with log.open('w') as f:
   proc=subprocess.Popen([str(s/'bedrock_server')],cwd=s,env=dict(os.environ,LD_LIBRARY_PATH=str(s)),stdin=subprocess.PIPE,stdout=f,stderr=subprocess.STDOUT,text=True)
   try:
    for _ in range(200):
     t=log.read_text(errors='replace')
     if '[PruebaCofre] '+expected in t:break
     if '[PruebaCofre] ERROR' in t or proc.poll() is not None:raise RuntimeError(t[-4300:])
     time.sleep(.20)
    else:raise RuntimeError(t[-4300:])
    print('\n'.join(l for l in t.splitlines() if '[PruebaCofre]' in l or '[Venue/CofreNativo]' in l or '[Scripting] [Venue]' in l),flush=True)
   finally:
    if proc.poll() is None:proc.stdin.write('stop\n');proc.stdin.flush();proc.wait(timeout=30)
