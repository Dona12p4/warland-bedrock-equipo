"""Regresión V2 en Venue Smoke. Nunca usa el mundo compartido ni clientes."""
from pathlib import Path
import json, os, subprocess, time, sys

ROOT=Path(__file__).resolve().parents[2]
SERVER=ROOT/'servidor_local'
VERSION=json.loads((ROOT/'addon/package.json').read_text())['version']
EVIDENCE=ROOT/'evidencias'/VERSION
EVIDENCE.mkdir(parents=True,exist_ok=True)
assert 'level-name=Venue Smoke\n' in (SERVER/'server.properties').read_text()
assert 'server-ip=127.0.0.1\n' in (SERVER/'server.properties').read_text()
assert not (SERVER/'worlds/Warland Sports Pruebas').exists()
results=json.loads((EVIDENCE/('bds_pre_recarga_resultados.json' if '--restart-only' in sys.argv else 'bds_legacy_resultados.json')).read_text()) if any(x in sys.argv for x in ['--v3-only','--restart-only']) else []

class Server:
    def __init__(self,name):
        self.path=EVIDENCE/name; self.output=self.path.open('w'); self.offset=0
        env=os.environ.copy(); env['LD_LIBRARY_PATH']=str(SERVER)
        self.p=subprocess.Popen([str(SERVER/'bedrock_server')],cwd=SERVER,env=env,stdin=subprocess.PIPE,stdout=self.output,stderr=subprocess.STDOUT,text=True)
        self.wait('[Venue] '+VERSION+' laboratorio cargado',25)
    def command(self,command):
        self.offset=len(self.path.read_text()); self.p.stdin.write(command+'\n'); self.p.stdin.flush()
    def wait(self,text,timeout=30):
        deadline=time.monotonic()+timeout
        while time.monotonic()<deadline:
            if text in self.path.read_text()[self.offset:]: return
            if self.p.poll() is not None: raise AssertionError('BDS terminó')
            time.sleep(.05)
        raise AssertionError('Falta en log: '+text)
    def check(self,command,text): self.command(command); self.wait(text)
    def result(self,case):
        # testfor sin objetivos emite ERROR también cuando demuestra la retirada esperada.
        errors=[line for line in self.path.read_text().splitlines() if ('[error]' in line.lower() or ' ERROR]' in line) and 'No targets matched selector' not in line]
        assert not errors, errors
        results.append({'case':case,'result':'Pasa automático BDS, sin cliente','log':self.path.name}); print(case,flush=True)
    def stop(self):
        if self.p.poll() is None: self.command('stop'); self.p.wait(timeout=45)
        self.output.close()
    def reset_site(self):
        self.check('fill -16 210 -16 15 223 15 air','blocks filled')
        self.check('fill -16 210 -16 15 219 15 dirt','blocks filled')

s=None
try:
    s=Server('bds_presentacion.log');time.sleep(2.5)
    # Recuperar únicamente el estado de un intento anterior del mundo aislado.
    s.command('kill @e[type=cow,x=0,y=220,z=0,r=50]');time.sleep(.15)
    s.command('kill @e[type=item,x=0,y=220,z=0,r=50]');time.sleep(.15)
    s.command('warland_venue:cancelar');time.sleep(.15)
    s.command('warland_venue:recuperar')
    for _ in range(40):
        s.command('warland_venue:estado');time.sleep(.15)
        if 'Sin evento activo.' in s.path.read_text()[s.offset:]:break
        time.sleep(.35)
    else:raise AssertionError('La recuperación inicial no terminó en el mundo aislado')
    s.check('warland_venue:ajuste impactV3 false','Ajuste impactV3: OFF.')
    for flag in ['enabled','crater','reduced','diagnostics','presentationV2']:
        s.check('warland_venue:ajuste '+flag+' true','Ajuste '+flag+': ON.')
    s.check('warland_venue:parcela 0 220 0','Parcela de laboratorio fijada: 0, 220, 0.')
    if '--v3-only' not in sys.argv and '--restart-only' not in sys.argv:
        s.reset_site()
        s.command('warland_venue:iniciar'); time.sleep(3)
        for kind in ['cow','item','xp_orb']:
            s.command(f'kill @e[type={kind},x=0,y=220,z=0,r=50]');time.sleep(.15)
        s.wait(': falling')
        s.check('testfor @e[type=warland_meteor:falling_meteor_v2,x=-32,y=230,z=-32,dx=64,dy=50,dz=64]','Found')
        s.wait(': building'); time.sleep(.4)
        s.check('testfor @e[type=warland_meteor:falling_meteor_v2,x=-2,y=213,z=-2,dx=4,dy=3,dz=4]','Found')
        s.result('Entidad física V2 arriba al aparecer y abajo al asentarse; sin autoocupación')
        s.command('warland_venue:cancelar'); s.wait('Terreno previo recuperado')
        s.check('testforblock 0 219 0 dirt','Successfully found')
        s.check('testfor @e[type=warland_meteor:falling_meteor_v2]','No targets matched selector')
        s.result('Cancelación durante construcción V2 restaura terreno y retira entidad')
        s.command('warland_venue:iniciar'); s.wait(': sealed')
        s.check('testfor @e[type=warland_meteor:falling_meteor_v2]','No targets matched selector')
        s.check('testforblock 0 219 0 warland_meteor:core','Successfully found')
        s.wait(': open')
        s.command('warland_venue:cancelar'); s.wait('Limpieza terminada')
        s.check('warland_venue:estado','Sin evento activo.')
        s.result('Ciclo V2 construye, abre núcleo y limpia; Sports 1.10.48 cargado en aislamiento')
        s.reset_site()
        s.command('warland_venue:iniciar'); s.wait(': relevo visual;')
        s.command('warland_venue:cancelar'); s.wait('Terreno previo recuperado')
        s.check('testfor @e[type=warland_meteor:falling_meteor_v2]','No targets matched selector')
        s.check('testforblock 0 219 0 dirt','Successfully found')
        s.result('Cancelar durante disolución con todas las celdas escritas recupera terreno')
        s.check('setblock 0 219 0 chest','Block placed')
        s.command('warland_venue:iniciar'); s.wait('No se puede crear el cráter')
        s.check('testforblock 0 219 0 chest','Successfully found')
        s.result('Restricciones previas de terreno y contenedores se mantienen')
        s.check('setblock 0 219 0 dirt','Block placed')
        s.check('warland_venue:ajuste presentationV2 false','Ajuste presentationV2: OFF.')
        s.command('warland_venue:iniciar'); s.wait(': falling')
        s.check('testfor @e[type=warland_meteor:falling_meteor,x=-2,y=220,z=-2,dx=4,dy=2,dz=4]','Found')
        s.command('warland_venue:cancelar'); s.wait('Terreno previo recuperado')
        s.result('Interruptor OFF conserva entidad anterior y permite cancelar')
        s.check('warland_venue:ajuste presentationV2 true','Ajuste presentationV2: ON.')
        s.command('warland_venue:iniciar'); s.wait(': relevo visual;')
        s.stop(); s=None
        s=Server('bds_recarga_v2.log'); s.wait('Terreno previo recuperado')
        s.check('testfor @e[type=warland_meteor:falling_meteor_v2]','No targets matched selector')
        s.check('testforblock 0 219 0 dirt','Successfully found')
        s.result('Reinicio durante relevo V2 recupera terreno sin repetir caída')
    # Ruta V3 nueva: ocupación no cancela el vuelo. Se conserva la batería V2 anterior arriba.
    s.check('warland_venue:ajuste impactV3 true','Ajuste impactV3: ON.')
    if '--restart-only' not in sys.argv:
        s.reset_site()
        s.command('warland_venue:iniciar'); s.wait(': falling')
        s.check('testfor @e[type=warland_meteor:falling_meteor_v2,x=-32,y=300,z=-32,dx=64,dy=100,dz=64]','Found')
        s.command('warland_venue:cancelar'); s.wait('Terreno previo recuperado')
        s.check('testfor @e[type=warland_meteor:falling_meteor_v2]','No targets matched selector')
        s.result('V3 nace más alto y cancelar retira visual alto sin huérfanos')
        s.command('warland_venue:iniciar'); s.wait(': falling')
        s.check('summon cow 0 220 0','Object successfully summoned')
        s.check('tag @e[type=cow,x=0,y=220,z=0,r=4] add venue_smoke_v3','Added tag')
        s.check('loot spawn 0 220 0 loot "rock"','items were dropped.')
        s.wait(': sealed')
        s.check('testfor @e[tag=venue_smoke_v3,x=11,y=219,z=-3,dx=5,dy=6,dz=6]','Found')
        s.check('testfor @e[type=item,x=11,y=219,z=-3,dx=5,dy=6,dz=6]','Found')
        s.check('testforblock 0 219 0 warland_meteor:core','Successfully found')
        s.result('V3 impacta con criatura y objeto debajo; traslada entidades y completa estructura')
        s.command('tp @e[tag=venue_smoke_v3] 14 220 14');time.sleep(.2)
        s.command('warland_venue:cancelar'); s.wait('Limpieza terminada')
        s.command('kill @e[tag=venue_smoke_v3]'); time.sleep(.2)
        s.reset_site()
        for x,z in [(13,0),(-13,0),(0,13),(0,-13)]:
            s.check(f'fill {x-1} 220 {z-1} {x+1} 223 {z+1} stone','blocks filled')
        s.command('warland_venue:iniciar'); s.wait(': falling')
        s.check('summon cow 0 220 0','Object successfully summoned')
        s.check('tag @e[type=cow,x=0,y=220,z=0,r=4] add venue_smoke_v3','Added tag')
        s.wait('construcción en espera: un ocupante no tiene salida segura')
        s.check('warland_venue:estado','Construcción: 0/558')
        s.check('testforblock 0 219 0 dirt','Successfully found')
        s.result('V3 con salida bloqueada deja caer visual y espera sin construir sobre el ocupante')
        for x,z in [(13,0),(-13,0),(0,13),(0,-13)]:
            s.check(f'fill {x-1} 220 {z-1} {x+1} 223 {z+1} air','blocks filled')
        s.wait(': sealed')
        s.result('V3 reanuda construcción tras despejar salida sin repetir caída ni impacto')
        s.command('tp @e[tag=venue_smoke_v3] 14 220 14');time.sleep(.2)
        s.command('warland_venue:cancelar'); s.wait('Limpieza terminada')
        s.command('kill @e[tag=venue_smoke_v3]'); time.sleep(.2)
    s.reset_site()
    s.command('warland_venue:iniciar'); s.wait(': relevo visual;')
    s.stop(); s=None
    s=Server('bds_recarga_v3.log'); s.wait('Terreno previo recuperado')
    s.check('testfor @e[type=warland_meteor:falling_meteor_v2]','No targets matched selector')
    s.check('testforblock 0 219 0 dirt','Successfully found')
    s.result('Reinicio durante relevo V3 recupera terreno sin repetir el golpe')

finally:
    if s: s.stop()
    (EVIDENCE/'bds_resultados.json').write_text(json.dumps(results,indent=2,ensure_ascii=False)+'\n')
