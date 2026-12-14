"""Bake the reviewed rise and its continuous handoff into native Bedrock tracks."""
from pathlib import Path
import copy,json

ROOT=Path(__file__).resolve().parents[1]
RESOURCE=ROOT/'packs/resource_packs/WARLAND_UmbralLoading_RP'
PREFIX='animation.warland.pasado.'

def sample(track,t,default):
    if track is None:return default
    if isinstance(track,list):return track
    keys=sorted((float(k),v) for k,v in track.items())
    if t<=keys[0][0]:return keys[0][1]
    for (a,x),(b,y) in zip(keys,keys[1:]):
        if t<=b:
            f=(t-a)/(b-a)
            return [u+(v-u)*f for u,v in zip(x,y)]
    return keys[-1][1]

def build():
    source=json.loads((ROOT/'assets/colossus-rest/kneel-rise.animation.json').read_text())['animations'][PREFIX+'kneel_proposal']
    film=json.loads((RESOURCE/'animations/pasado_coloso.animation.json').read_text())['animations']
    idle=film[PREFIX+'idle']
    hold=copy.deepcopy(source)
    hold.update(loop=True,animation_length=1,override_previous_animation=True)
    for channels in hold['bones'].values():
        for channel,track in channels.items():channels[channel]=sample(track,0,[1,1,1] if channel=='scale' else [0,0,0])
    rise=copy.deepcopy(source)
    rise.update(animation_length=9.2,override_previous_animation=True,anim_time_update='variable.warland_rise_time')
    # Match the preview's 1.2-second blend while its breathing clock advances.
    for name in sorted(set(source['bones'])|set(idle['bones'])):
        for channel in set(source['bones'].get(name,{}))|set(idle['bones'].get(name,{})):
            default=[1,1,1] if channel=='scale' else [0,0,0]
            original=source['bones'].get(name,{}).get(channel)
            tr=copy.deepcopy(original) if isinstance(original,dict) else {'0.000000':original or default,'8.000000':original or default}
            last=sample(original,8,default)
            for frame in range(1,73):
                t=frame/60;u=t/1.2;f=u*u*u*(u*(u*6-15)+10)
                target=sample(idle['bones'].get(name,{}).get(channel),t,default)
                tr[f'{8+t:.6f}']=[round(a+(b-a)*f,6) for a,b in zip(last,target)]
            values=list(tr.values())
            rise['bones'].setdefault(name,{})[channel]=values[0] if all(v==values[0] for v in values) else tr
    rest=copy.deepcopy(idle)
    rest['anim_time_update']='variable.warland_rest_time'
    # orb_hidden remains the last native layer, including through the blend.
    for clip in (hold,rise,rest):clip['bones'].pop('r4_orb',None)
    # The orb has its own visibility layer. All other channels are keyed to
    # the exact approved opening frame, including both thumbs and fingertips.
    target={name:{key:sample(track,0,None) for key,track in channels.items()}
            for name,channels in film[PREFIX+'performance_v2']['bones'].items() if name!='r4_orb'}
    join=dict(loop=True,animation_length=1.0,blend_weight='variable.warland_mix',
              override_previous_animation=False,bones=target)
    path=RESOURCE/'animations/pasado_coloso_handoff.animation.json'
    path.write_text(json.dumps({'format_version':'1.8.0','animations':{PREFIX+'handoff':join}},indent=2)+'\n',encoding='utf8')
    rise={'blend_weight':'1.0 - variable.warland_mix',**rise}
    rest={'blend_weight':'1.0 - variable.warland_mix',**rest}
    data={'format_version':'1.8.0','animations':{PREFIX+'kneel_hold':hold,PREFIX+'rise':rise,PREFIX+'bridge_idle':rest}}
    path=RESOURCE/'animations/pasado_coloso_rise.animation.json'
    path.write_text(json.dumps(data,separators=(',',':'))+'\n',encoding='utf8')
    print(json.dumps({'file':str(path),'bytes':path.stat().st_size,'duration':9.2}))
    return data

if __name__=='__main__':build()
