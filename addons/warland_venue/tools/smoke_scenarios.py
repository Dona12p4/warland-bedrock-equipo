"""Ensayo automatizado destructivo EXCLUSIVAMENTE del mundo local Venue Smoke.
Preparar antes con smoke_prepare.py. No es validación visual/de jugadores.
"""
from pathlib import Path
import json,os,subprocess,time
ROOT=Path(__file__).resolve().parents[2]
SERVER=ROOT/'servidor_local'
EVIDENCE=ROOT/'evidencias/0.1.0';EVIDENCE.mkdir(parents=True,exist_ok=True)
assert 'level-name=Venue Smoke\n' in (SERVER/'server.properties').read_text()
assert 'server-ip=127.0.0.1\n' in (SERVER/'server.properties').read_text()
results=[]
class Server:
    def __init__(self,name):
        self.path=EVIDENCE/name;self.output=self.path.open('w');self.offset=0
        env=os.environ.copy();env['LD_LIBRARY_PATH']=str(SERVER)
        self.p=subprocess.Popen([str(SERVER/'bedrock_server')],cwd=SERVER,env=env,stdin=subprocess.PIPE,stdout=self.output,stderr=subprocess.STDOUT,text=True)
        self.wait('laboratorio cargado',20)
    def command(self,text):
        self.offset=len(self.path.read_text());self.p.stdin.write(text+'\n');self.p.stdin.flush()
    def wait(self,text,timeout=20):
        deadline=time.monotonic()+timeout
        while time.monotonic()<deadline:
            log=self.path.read_text()[self.offset:]
            if text in log:return
            if self.p.poll() is not None:raise AssertionError('BDS terminó')
            time.sleep(.1)
        raise AssertionError('Falta en log: '+text)
    def stop(self):
        if self.p.poll() is None:self.command('stop');self.p.wait(timeout=45)
        self.output.close()
    def check(self,command,text):self.command(command);self.wait(text)
    def result(self,case):
        errors=[line for line in self.path.read_text().splitlines() if ' ERROR]' in line or '[Scripting][error]' in line]
        if errors:raise AssertionError(errors)
        results.append({'case':case,'result':'Pasa (automático BDS; sin clientes)','log':self.path.name});print(case,flush=True)

s=None
try:
    s=Server('bds_coexistencia_recuperacion.log')
    s.check('fill -16 210 -16 15 223 15 air','blocks filled')
    s.check('fill -16 210 -16 15 219 15 dirt','blocks filled')
    s.check('setblock 0 219 0 chest','Block placed')
    s.command('warland_venue:iniciar');s.wait('No se puede crear el cráter',20)
    s.check('testforblock 0 219 0 chest','Successfully found');s.result('Rechazar contenedor sin modificarlo')
    s.check('setblock 0 219 0 dirt','Block placed')
    s.command('warland_venue:iniciar');s.wait(': building',20)
    s.command('warland_venue:cancelar');s.wait('Terreno previo recuperado',20)
    s.check('testforblock 0 219 0 dirt','Successfully found');s.result('Cancelar tras iniciar excavación y recuperar terreno')
    s.command('warland_venue:iniciar');s.wait(': sealed',25)
    start=time.time();s.result('Cargar Sports y Venue y construir sin errores de contenido/script')
    s.stop();s=None
    # La espera reproduce tiempo de servidor apagado; el reloj del evento no se pausa.
    while time.time()-start<62:time.sleep(.5)
    s=Server('bds_recarga_vencido.log')
    s.wait('Limpieza terminada',20)
    s.check('warland_venue:estado','Sin evento activo.')
    s.check('testforblock 0 214 0 air','Successfully found')
    assert ': falling' not in s.path.read_text() and ': open' not in s.path.read_text()
    s.result('Recarga tras vencimiento: limpiar sin repetir caída ni reabrir núcleo')
finally:
    if s:s.stop()
    (EVIDENCE/'bds_resultados.json').write_text(json.dumps(results,indent=2,ensure_ascii=False)+'\n')
