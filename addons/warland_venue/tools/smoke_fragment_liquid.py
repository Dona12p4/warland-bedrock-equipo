"""Regresión aislada de ladera mojada: solo Venue Smoke, sin Player."""
from pathlib import Path
import sys,json,math,time
from smoke_terrain import Server
r=Path(__file__).resolve().parents[2];ev=r/'evidencias/0.1.49';s=Server(ev,'0.1.49','bds_ladera_agua.log')
s.trace=ev/'bds_ladera_agua_comandos.jsonl'
try:
 s.start_ready();s.custom('warland_venue:estado','Sin evento activo.',15)
 s.native('tickingarea add 944 0 944 1055 0 1055 venue_cleanup_regression true',r'Added ticking area|added.*ticking')
 for x,z in [(984,984),(1016,1016)]:
  deadline=time.monotonic()+20
  while True:
   reply=s.native(f'testforblock {x} 120 {z} air',r'Successfully found|The block at|Cannot test for block', (r'The block at',r'Cannot test for block'))
   if 'outside of the world' not in reply:break
   if time.monotonic()>deadline:raise AssertionError('Fixture sin cargar')
   time.sleep(.1)
 for low in range(48,121,16):s.fill(984,low,984,1016,min(low+15,120),1016,'air')
 s.fill(984,48,984,1016,55,1016,'stone')
 for x in range(-16,17):
  h=80+math.floor(x*1.5)
  if h>56:s.fill(1000+x,56,984,1000+x,h-1,1016,'stone')
  if h<80:s.fill(1000+x,h,984,1000+x,79,1016,'water')
 for key in ['enabled','reduced','diagnostics']:s.custom(f'warland:venue_ajuste {key} true',r'ON',10)
 s.custom('warland:venue_parcela 1000 80 1000',r'Parcela de laboratorio fijada',10)
 start=s.send('warland_venue:iniciar')
 s.wait(': sealed',start,110);s.clean_log()
 s.custom('warland_venue:cancelar',r'Limpieza terminada|Terreno previo recuperado',40)
 s.custom('warland_venue:estado','Sin evento activo.',15);s.no_visual();s.clean_log()
 (ev/'bds_ladera_agua_resultado.json').write_text(json.dumps({'version':'0.1.49','world':'Venue Smoke','fixture':'ladera x*1.5 con agua hasta y79','sealed':True,'cleaned':True,'no_visual':True,'no_new_errors':True,'client_validated':False},indent=2)+'\n')
 print('PASS: ladera acuática, impacto completo, retirada y estado libre',flush=True)
finally:
 try:s.native('tickingarea remove venue_cleanup_regression',r'Removed|removed')
 finally:s.stop()
