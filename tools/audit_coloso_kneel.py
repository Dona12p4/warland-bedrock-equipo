"""Read-only geometric audit of each 60 Hz rendered pose, including in-between keys."""
import json
import math
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tests'))
from test_coloso_kneel import ColosoKneelTests,add,sub,mv,point,rotation
ColosoKneelTests.setUpClass()
audit=ColosoKneelTests()
corners={}
for name,b in audit.bones.items():
    if name=='r4_orb':continue
    vertices=[]
    for c in b.get('cubes',[]):
        pivot=point(c.get('pivot',b['pivot']));r=rotation(c.get('rotation',[0,0,0]))
        for x in (0,1):
            for y in (0,1):
                for z in (0,1):
                    v=point([c['origin'][i]+c['size'][i]*a for i,a in enumerate((x,y,z))])
                    vertices.append(sub(add(pivot,mv(r,sub(v,pivot))),point(b['pivot'])))
    corners[name]=vertices
baseline=audit.transform(0)
errors=[];frames=[];worst_floor=0;worst_support=0;worst_joint=0
fps=120;count=round(audit.clip['animation_length']*fps)+1
for frame in range(count):
    t=frame/fps;world=audit.transform(t);floor=1e9;lowest=None
    for name,vertices in corners.items():
        r,p=world[name];row=r[1]
        for v in vertices:
            y=p[1]+sum(a*b for a,b in zip(row,v))
            if y<floor:floor=y;lowest=name
    worst_floor=min(worst_floor,floor)
    if floor<-.004:errors.append({'frame':frame,'issue':'ground','bone':lowest,'y':floor})
    for name,end in [('right_hand',audit.timing['supportEnd']),('right_foot',audit.timing['supportEnd']),('left_foot',audit.timing['leftSupportEnd'])]:
        if t<=end:
            drift=math.dist(world[name][1],baseline[name][1]);worst_support=max(worst_support,drift)
            if drift>.003:errors.append({'frame':frame,'issue':'support','bone':name,'drift':drift})
    for side in ('left','right'):
        for joint in ('hand','foot'):
            angles=audit.channel(audit.clip['bones'][side+'_'+joint].get('rotation'),[0,0,0],t)
            worst_joint=max(worst_joint,max(map(abs,angles)))
            if max(map(abs,angles))>=40:errors.append({'frame':frame,'issue':'joint','bone':side+'_'+joint})
    frames.append({'frame':frame,'seconds':round(t,6),'lowestBone':lowest,'floor':round(floor,6)})
report={'passed':not errors,'proposalOnly':True,'installed':False,'fps':fps,'frames':count,'bakedKeys':round(audit.clip['animation_length']*audit.timing['sampleRate'])+1,'duration':audit.clip['animation_length'],'minimumY':worst_floor,'maximumSupportDrift':worst_support,'maximumWristAnkleDegrees':worst_joint,'errors':errors,'samples':frames,'limits':'Geometric audit; visual review is recorded separately. Does not prove all self-collisions, game rendering or mobile performance.'}
destination=ROOT/'.local/kneel-frame-audit.json';destination.write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
print(json.dumps({k:v for k,v in report.items() if k!='samples'}));sys.exit(bool(errors))
