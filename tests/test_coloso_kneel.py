"""Check real contact positions, independently of the offline IK authoring code."""
import json
import math
import unittest
from bisect import bisect_left
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
IDENTITY=[[1,0,0],[0,1,0],[0,0,1]]
def add(a,b): return [x+y for x,y in zip(a,b)]
def sub(a,b): return [x-y for x,y in zip(a,b)]
def mv(m,v): return [sum(a*b for a,b in zip(row,v)) for row in m]
def mm(a,b): return [[sum(a[i][k]*b[k][j] for k in range(3)) for j in range(3)] for i in range(3)]
def point(v): return [-v[0],v[1],v[2]]
def rotation(v):
    x,y,z=map(math.radians,[-v[0],-v[1],v[2]])
    cx,sx,cy,sy,cz,sz=math.cos(x),math.sin(x),math.cos(y),math.sin(y),math.cos(z),math.sin(z)
    return mm([[cz,-sz,0],[sz,cz,0],[0,0,1]],mm([[cy,0,sy],[0,1,0],[-sy,0,cy]],[[1,0,0],[0,cx,-sx],[0,sx,cx]]))

class ColosoKneelTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.geometry=json.loads((ROOT/'packs/resource_packs/WARLAND_UmbralLoading_RP/models/entity/pasado_coloso.geo.json').read_text())['minecraft:geometry'][0]
        cls.bones={b['name']:b for b in cls.geometry['bones']}
        cls.clip=json.loads((ROOT/'assets/colossus-rest/kneel-rise.animation.json').read_text())['animations']['animation.warland.pasado.kneel_proposal']
        cls.timing=json.loads((ROOT/'catalogo/coloso-reposo/model.json').read_text())['riseTiming']
        cls.track_keys={id(tr):sorted((float(t),v) for t,v in tr.items()) for b in cls.clip['bones'].values() for tr in b.values() if isinstance(tr,dict)}

    def channel(self,track,default,t):
        if track is None:return default
        if isinstance(track,list):return track
        keys=self.track_keys[id(track)];i=bisect_left(keys,(t,))
        if i==0:return keys[0][1]
        if i>=len(keys):return keys[-1][1]
        a,va=keys[i-1];b,vb=keys[i];f=(t-a)/(b-a)
        return [x+(y-x)*f for x,y in zip(va,vb)]

    def transform(self,t):
        result={}
        for name,b in self.bones.items():
            ch=self.clip['bones'].get(name,{})
            value=lambda c,default:self.channel(ch.get(c),default,t)
            r=rotation(value('rotation',b.get('rotation',[0,0,0])))
            parent=self.bones.get(b.get('parent'))
            p=add(sub(point(b['pivot']),point(parent['pivot']) if parent else [0,0,0]),point(value('position',[0,0,0])))
            if parent:
                pr,pp=result[parent['name']];p=add(pp,mv(pr,p));r=mm(pr,r)
            result[name]=(r,p)
        return result

    def min_y(self,world,names):
        values=[]
        for name in names:
            b=self.bones[name];r,p=world[name]
            for c in b.get('cubes',[]):
                cp=point(c.get('pivot',b['pivot']));cr=rotation(c.get('rotation',[0,0,0]))
                for x in (0,1):
                    for y in (0,1):
                        for z in (0,1):
                            vertex=point([c['origin'][i]+c['size'][i]*a for i,a in enumerate([x,y,z])])
                            local=sub(add(cp,mv(cr,sub(vertex,cp))),point(b['pivot']))
                            values.append(add(p,mv(r,local))[1])
        return min(values)

    def test_supported_fist_and_feet_do_not_slide(self):
        initial=self.transform(0)
        for i in range(481):
            t=i/60;w=self.transform(t)
            if t<=self.timing['supportEnd']:self.assertLess(math.dist(initial['right_hand'][1],w['right_hand'][1]),.002)
            if t<=self.timing['supportEnd']:self.assertLess(math.dist(initial['right_foot'][1],w['right_foot'][1]),.002)
            if t<=self.timing['leftSupportEnd']:self.assertLess(math.dist(initial['left_foot'][1],w['left_foot'][1]),.002)

    def test_ground_contacts_and_step_clearance(self):
        hand=[n for n in self.bones if n.startswith(('right_hand','right_finger','right_thumb'))]
        for t in (0,1.2,2.4):
            w=self.transform(t);self.assertAlmostEqual(self.min_y(w,hand),.08,delta=.003)
        self.assertAlmostEqual(self.min_y(self.transform(0),['right_thigh','right_calf']),.08,delta=.003)
        names=[n for n in self.bones if n!='r4_orb']
        for t in (0,1.2,1.8,2.4,3,3.6,4.2,4.8,5.7,6.7,8):
            self.assertGreater(self.min_y(self.transform(t),names),-.003,f'floor penetration at {t}')
        self.assertGreater(self.min_y(self.transform(self.timing['rightStepPeak']),['right_foot']),5)
        self.assertGreater(self.min_y(self.transform(self.timing['leftStepPeak']),['left_foot']),3)
        for side in ('left','right'):
            self.assertAlmostEqual(self.min_y(self.transform(8),[side+'_foot']),0,delta=.003)

    def test_one_shot_smooth_rise_and_preview_match(self):
        self.assertEqual(self.clip['loop'],'hold_on_last_frame')
        self.assertEqual(self.clip['animation_length'],8)
        values=list(self.clip['bones']['root']['position'].values())
        self.assertTrue(all(a[1]<=b[1]+1e-6 for a,b in zip(values,values[1:])))
        self.assertEqual(values[-1],[0,0,0])
        lift_rates=[60*(b[1]-a[1]) for i,(a,b) in enumerate(zip(values,values[1:])) if 2.5<=i/60<=6.5]
        self.assertGreater(min(lift_rates),1,'The impulse must not stop at each authored pose')
        self.assertLess(max(lift_rates),16,'Keep a heavy rise, not an abrupt upward snap')
        for name,b in self.clip['bones'].items():
            if isinstance(b.get('rotation'),dict):
                v=list(b['rotation'].values())
                self.assertLess(max(abs(a-b) for first,last in zip(v,v[1:]) for a,b in zip(first,last)),5,name)
        preview=json.loads((ROOT/'catalogo/coloso-reposo/model.json').read_text())
        self.assertEqual(preview['clips']['kneel']['data'],self.clip)
        self.assertEqual(preview['geometry'],self.geometry)

    def test_ankles_wrists_and_finger_release(self):
        for side in ('left','right'):
            for joint in ('foot','hand'):
                track=self.clip['bones'][side+'_'+joint]['rotation']
                frames=track.values() if isinstance(track,dict) else [track]
                self.assertLess(max(abs(a) for frame in frames for a in frame),40,(side,joint))
        for finger in range(4):
            name=f'right_finger{finger}'
            track=self.clip['bones'][name]['rotation']
            sample=lambda t:self.channel(track,[0,0,0],t)
            self.assertEqual(sample(0),sample(2.4))
            self.assertGreater(abs(sample(2.4)[2])-abs(sample(4.2)[2]),30)
            self.assertEqual(sample(0),sample(8))
        initial=self.transform(0)
        self.assertGreater(self.min_y(initial,['right_thumb','right_thumb_tip']),3)
        self.assertLess(self.min_y(initial,['right_finger0','right_finger3']),.09)
        preview=json.loads((ROOT/'catalogo/coloso-reposo/model.json').read_text())
        self.assertEqual(preview['clips']['kneel']['nextClip'],'proposal')
        self.assertEqual(preview['clothMaterial'],'colossus-body-charcoal')
        self.assertEqual(preview['clothBaseColor'],0x2a2c2e)
        self.assertNotIn('blackClothBones',preview)
