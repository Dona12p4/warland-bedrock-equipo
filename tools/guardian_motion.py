"""Reproducir cada gesto desde cero y dar movimiento a las esperas y la persecución."""
import json, math, copy
from pathlib import Path

def apply(rp):
    for name in ('astado','quebramareas','oleaje_guardian'):
        f=rp/f'animations/guardian_{name}.animation.json'
        e=rp/f'entity/{name}.entity.json'
        art=json.loads(f.read_text(encoding='utf8'))
        mob=json.loads(e.read_text(encoding='utf8'))
        d=mob['minecraft:client_entity']['description']
        scripts=d['scripts']
        # El reloj es de la fase, incluso cuando el actor no se desplaza.
        scripts['initialize']=['v.wl_guard_gesto = -1; v.wl_guard_t = 0;']
        scripts['pre_animation']=["v.wl_guard_t = v.wl_guard_gesto == q.property('warland:gesto') ? v.wl_guard_t + q.delta_time : 0; v.wl_guard_gesto = q.property('warland:gesto');"]
        anim=art['animations']
        for k,clip in anim.items():
            if k.endswith(('.sueno','.alerta','.acecho')):continue
            # Nunca dejar estas pistas en hold_on_last_frame tras el primer ataque.
            clip['loop']=True
            clip['anim_time_update']='math.min(v.wl_guard_t, '+str(round(clip['animation_length']-.001,4))+')'
        if name!='oleaje_guardian':
            for idle in ('sueno','alerta'):
                clip=anim[d['animations'][idle]]
                b=clip['bones']
                rest=idle=='sueno'
                length=4 if rest else 1.5
                clip['animation_length']=length
                def track(bone,axis,height,phase=0,n=1,channel='rotation'):
                    t=b[bone][channel]
                    base=t['0'] if isinstance(t,dict) else t
                    frames={}
                    for i in range(25):
                        a=2*math.pi*i/24
                        v=base.copy()
                        v[axis]=round(v[axis]+height*(math.sin(n*a+phase)-math.sin(phase)),5)
                        frames[str(round(length*i/24,5)) if i else '0']=v
                    b[bone][channel]=frames
                if name=='astado':
                    track('torso',1,.44 if rest else .84,-1.57,channel='position')
                    track('cuello',0,2 if rest else 4)
                    track('craneo',1,3.5 if rest else 13,.34)
                    track('oreja_i',2,7,.18,2)
                    track('oreja_d',2,-5,.8,2)
                    track('cola',1,9 if rest else 17)
                else:
                    track('cuerpo',0,2 if rest else 4)
                    for side in 'id':
                        for i in range(1,9):
                            track(f'aleta_{side}_{i}',2,(1.2 if rest else 2.9)*(1 if side=='i' else -1),i*-.41)
        if name=='astado':
            alias='animation.warland_guardian.astado.acecho'
            step=copy.deepcopy(anim[d['animations']['marcha']])
            step.pop('anim_time_update',None)
            step.pop('sound_effects',None)
            step.pop('particle_effects',None)
            step['animation_length']=2.4
            step['bones']['ancla']['position']=[0,0,-14.56]
            for bone in step['bones'].values():
                for key,t in bone.items():
                    if isinstance(t,dict):
                        bone[key]={str(round(float(u)*2/3,6)):v for u,v in sorted(t.items(),key=lambda kv:float(kv[0]))}
            step['anim_time_update']='math.min(v.wl_guard_t, 2.399)'
            anim[alias]=step
            d['animations']['acecho']=alias
            if not any('acecho' in state for state in scripts['animate']):
                scripts['animate'].append({'acecho':"q.property('warland:gesto') == 8"})
        for clip in anim.values():
            for bone in clip['bones'].values():
                for key,t in bone.items():
                    if isinstance(t,dict):bone[key]=dict(sorted(t.items(),key=lambda it:float(it[0])))
        e.write_text(json.dumps(mob,indent=2,ensure_ascii=False)+'\n',encoding='utf8')
        f.write_text(json.dumps(art,separators=(',',':'),ensure_ascii=False)+'\n',encoding='utf8')

if __name__=='__main__':
    apply(Path(__file__).resolve().parents[1]/'packs/resource_packs/WARLAND_Dark_RP')
