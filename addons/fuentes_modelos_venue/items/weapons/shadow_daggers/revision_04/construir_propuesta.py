"""Propuesta de geometría; produce operaciones para MCP, no escribe addon ni textura."""
from pathlib import Path
import json,math
R=Path(__file__).resolve().parent
PALETTE={
 'corteza':[21,4,23,6], 'nucleo':[18,11,21,14], 'filo':[21,6,24,7],
 'destello':[26,4,28,6], 'acero':[11,20,14,21], 'mango':[4,24,7,25],
 'banda':[6,21,9,22], 'sombra':[8,18,10,19],
}
FACE_DETAIL={'hoja_0':[13,13,18,18],'hoja_1':[18,9,23,14],'hoja_2':[22,5,26,9],
 'cuero':[4,24,7,27],'guardia_facet':[10,18,14,21]}
ops=[{'op':'set_model_properties','model_identifier':'warland_venue.shadow_daggers_proposal_r4'}]
parts=[]
def cube(name,center,size,material='corteza',rotation=0,faces=None):
 parts.append({'name':name,'center':center,'size':size,'material':material,'rotation':rotation,'faces':faces})
# Mango de sección firme; cuatro bandas, collar y pomo compacto.
cube('alma_mango',[0,-2,0],[.86,3.7,.82],'sombra')
cube('cuero',[0,-2,-.025],[1.03,3.15,.86],'mango')
for i,y in enumerate([-.85,-1.6,-2.35,-3.1]):cube('venda_'+str(i),[0,y,0],[1.12,.28,.95],'banda')
cube('collar',[0,-.38,0],[1.16,.35,1.0],'corteza')
cube('pomo',[0,-3.82,0],[1.18,.48,1.0],'corteza')
cube('pomo_centro',[0,-3.82,-.525],[.32,.32,.09],'filo',45)
# Guardia pequeña; los extremos se levantan apenas y no esconden el mango.
cube('guardia',[0,.02,0],[2.75,.42,.76],'corteza')
cube('guardia_facet',[0,.08,-.40],[2.35,.20,.10],'acero')
cube('guardia_punta_izq',[-1.31,.12,0],[.38,.55,.74],'corteza',-15)
cube('guardia_punta_der',[1.31,.12,0],[.38,.55,.74],'corteza',15)
cube('sello_frontal',[0,.06,-.48],[.38,.38,.14],'destello',45)
cube('sello_posterior',[0,.06,.48],[.38,.38,.14],'filo',45)
# Tres cuerpos largos. Curva medida por centros; no se deriva la silueta del raster.
points=[(0,.35),(.04,2.95),(.28,5.35),(.73,7.0)]
widths=[1.75,1.5,1.25]
for i,((ax,ay),(bx,by),width) in enumerate(zip(points,points[1:],widths)):
 dx,dy=bx-ax,by-ay;length=math.hypot(dx,dy)+.12;angle=-math.degrees(math.atan2(dx,dy));cx,cy=(ax+bx)/2,(ay+by)/2
 cube('hoja_'+str(i),[cx,cy,0],[width,length,.38],'nucleo',angle)
 # Bisel fino a cada lado; la línea violeta es el filo, no todo el cuerpo.
 radians=math.radians(angle);side=(math.cos(radians),math.sin(radians))
 edge=-(width/2+.06)
 trim=.4 if i==2 else 0; tx=dx/math.hypot(dx,dy)*trim/2;ty=dy/math.hypot(dx,dy)*trim/2
 cube('filo_'+str(i),[cx+side[0]*edge-tx,cy+side[1]*edge-ty,0],[.23,length-trim,.20],'filo',angle)
 spine=width/2-.035
 cube('lomo_'+str(i),[cx+side[0]*spine-tx,cy+side[1]*spine-ty,0],[.18,length-trim,.46],'corteza',angle)
 if i==1:
  cube('reflejo_filo',[cx+side[0]*edge,cy+.40+side[1]*edge,-.115],[.10,.78,.05],'destello',angle)
# Punta romboidal: el último vértice forma un ápice, sin plano romo arriba.
cube('punta_filo',[.75,7.13,0],[1.0,1.0,.24],'filo',39)
cube('punta_nucleo',[.77,7.10,-.01],[.78,.82,.29],'nucleo',39)
cube('incrustacion',[.035,1.05,-.246],[.15,.52,.055],'filo',-1)
for root,offset,mirror in [('daga_derecha',-3.5,1),('daga_izquierda',3.5,-1)]:
 ops.append({'op':'add_group','name':root,'origin':[offset,-2,0]})
 for p in parts:
  x,y,z=p['center'];sx,sy,sz=p['size'];x=offset+x*mirror;center=[x,y,z]
  uv=PALETTE[p['material']]
  face_uv={f:{'uv':uv,'texture':0} for f in ['north','east','south','west','up','down']}
  if p['name'] in FACE_DETAIL:
   detail=FACE_DETAIL[p['name']]
   face_uv['north']={'uv':detail,'texture':0}
   face_uv['south']={'uv':[detail[2],detail[1],detail[0],detail[3]],'texture':0}
  ops.append({'op':'add_cube','name':root+'_'+p['name'],'parent':root,
   'from':[x-sx/2,y-sy/2,z-sz/2],'to':[x+sx/2,y+sy/2,z+sz/2],
   'origin':center,'rotation':[0,0,p['rotation']*mirror],
   'box_uv':False,'texture':'atlas_aprobado_R1','faces':face_uv})
# Esta pose es de estudio: no constituye la animación de attachable del cliente.
ops.append({'op':'add_animation','name':'estudio_fp_conceptual','length':1,'loop':'loop','snapping':20})
for root,sign in [('daga_derecha',1),('daga_izquierda',-1)]:
 for channel,value in [('rotation',[-8,sign*10,sign*-14]),('position',[-sign*2.0,-2.0,0])]:
  ops.append({'op':'set_keyframe','animation':'estudio_fp_conceptual','bone':root,'channel':channel,'time':0,'value':value,'interpolation':'linear'})
(R/'operaciones_mcp.json').write_text(json.dumps(ops,indent=2)+'\n')
(R/'diseno.json').write_text(json.dumps({'status':'PROPUESTA · NO APROBADA · NO INTEGRADA','texture':'../revision_01/shadow_daggers.png','palette_uv':PALETTE,'pieces_per_dagger':len(parts),'cubes_pair':2*len(parts),'blade_centerline':points,'blade_widths':widths,'grip_pivot_local':[0,-2,0],'blade_thickness':.38,'maximum_spine_thickness':.46,'handle_length':3.7,'hand_inventory':'Sin recursos ni scripts de integración en esta propuesta.'},ensure_ascii=False,indent=2)+'\n')
print(json.dumps({'pieces_per_dagger':len(parts),'cubes_pair':2*len(parts),'operations':len(ops)}))
