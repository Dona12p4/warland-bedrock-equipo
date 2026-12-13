import math,json
from pathlib import Path
from PIL import Image
R=Path(__file__).resolve().parent;D=math.pi/180
mul=lambda a,b:[[sum(a[i][k]*b[k][j] for k in range(3)) for j in range(3)] for i in range(3)]
trans=lambda a:list(map(list,zip(*a)))
rx=lambda d:[[1,0,0],[0,math.cos(d*D),-math.sin(d*D)],[0,math.sin(d*D),math.cos(d*D)]]
ry=lambda d:[[math.cos(d*D),0,math.sin(d*D)],[0,1,0],[-math.sin(d*D),0,math.cos(d*D)]]
rz=lambda d:[[math.cos(d*D),-math.sin(d*D),0],[math.sin(d*D),math.cos(d*D),0],[0,0,1]]
mat=lambda a:mul(rz(a[2]),mul(ry(a[1]),rx(a[0])))
norm=lambda a:[x/math.sqrt(sum(v*v for v in a)) for x in a]
cross=lambda a,b:[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
def basis(long,normal):
 l=norm(long);d=sum(x*y for x,y in zip(l,normal));n=norm([x-d*y for x,y in zip(normal,l)]);return trans([n,cross(l,n),l])
def euler(m):return [round(math.atan2(m[2][1],m[2][2])/D,6),round(math.asin(max(-1,min(1,-m[2][0])))/D,6),round(math.atan2(m[1][0],m[0][0])/D,6)]
pre_fp=mul(mat([-95,45,115]),rx(-125));pre_tp=rx(-107);pre_left_tp=rx(-125)
fp_right=basis([.26,.93,-.26],[0,0,1]);fp_left=basis([-.26,.93,-.26],[0,0,1]);tp_right=mul(pre_tp,mat([45,0,180]));tp_left=basis([0,.4694715628,-.8829475929],[1,0,0])
base=[-.66,2.19,.86];shift=[14,0,0];delta=[sum(trans(pre_fp)[i][j]*shift[j] for j in range(3)) for i in range(3)]
poses={
 'first_person':{
  'dagger_right_pose':{'rotation':euler(mul(trans(pre_fp),fp_right)),'position':base,'scale':[.8]*3},
  'dagger_left_fp_pose':{'rotation':euler(mul(trans(pre_fp),fp_left)),'position':[round(base[i]+delta[i],6) for i in range(3)],'scale':[.8]*3},
  'dagger_left_tp_pose':{'scale':[0]*3}},
 'third_person':{
  'dagger_right_pose':{'rotation':[45,0,180],'position':[0,0,0],'scale':[1]*3},
  'dagger_left_tp_pose':{'rotation':euler(mul(trans(pre_left_tp),tp_left)),'position':[0,0,0],'scale':[1]*3},
  'dagger_left_fp_pose':{'scale':[0]*3}}}
cfg={'pixel_size':.45,'thickness':.65,'grip_pixel':[7.5,24.5],'pivot':[0,24,0],'grip_rotation_bb':[-125,0,0],'art_rotation_bb':[45,0,0],'poses_bb':poses,'study':{'native_fp_euler_bb':[-95,45,115],'native_tp_right_euler_bb':[18,0,0],'native_tp_left_euler_bb':[0,0,0],'left_screen_offset_bb':shift,'pre_fp':pre_fp,'target_fp_right':fp_right,'target_fp_left':fp_left,'target_tp_right':tp_right,'target_tp_left':tp_left}}
(R/'presentacion.json').write_text(json.dumps(cfg,indent=2)+'\n')
im=Image.open(R.parent/'revision_01/shadow_daggers.png');runs=[]
for y in range(32):
 x=0
 while x<32:
  if im.getpixel((x,y))[3]<128:x+=1;continue
  left=x
  while x<32 and im.getpixel((x,y))[3]>=128:x+=1
  runs.append([left,x,y])
ops=[{'op':'set_model_properties','model_identifier':'warland_venue.shadow_daggers_pair'}]
for root in ['dagger_right','dagger_left_fp','dagger_left_tp']:
 ops += [{'op':'add_group','name':root,'origin':[0,24,0],'rotation':[-125,0,0]},{'op':'add_group','name':root+'_pose','origin':[0,24,0],'parent':root},{'op':'add_group','name':root+'_art','origin':[0,24,0],'rotation':[45,0,0],'parent':root+'_pose'}]
 for i,(l,r,y) in enumerate(runs):
  coords=[-.325,24+(24.5-y-1)*.45,(l-7.5)*.45];to=[.325,coords[1]+.45,(r-7.5)*.45]
  faces={s:{'uv':[l,y,l+1,y+1],'texture':0} for s in ['north','east','south','west','up','down']};faces['east']['uv']=[r,y,l,y+1];faces['west']['uv']=[l,y,r,y+1];faces['south']['uv']=[r-1,y,r,y+1]
  ops.append({'op':'add_cube','name':root+'_row_'+str(i),'from':coords,'to':to,'origin':[0,24,0],'parent':root+'_art','box_uv':False,'texture':'shadow_daggers','faces':faces})
for view,bones in poses.items():
 name='animation.warland_venue.shadow_daggers.'+view;ops.append({'op':'add_animation','name':name,'length':1,'loop':'loop','snapping':20})
 for bone,channels in bones.items():
  for channel,value in channels.items():ops.append({'op':'set_keyframe','animation':name,'bone':bone,'channel':channel,'time':0,'value':value,'interpolation':'linear'})
Path('/tmp/venue57_dagas_ops.json').write_text(json.dumps(ops))
(R/'filas.json').write_text(json.dumps({'runs':runs,'opaque_texels':sum(r-l for l,r,y in runs),'cubes_per_dagger':len(runs),'cubes_total':len(runs)*3,'visible_cubes_max':len(runs)*2,'triangles_visible_upper_bound':len(runs)*2*12},indent=2)+'\n')
print(json.dumps({'poses':poses,'runs':len(runs),'ops':len(ops)},indent=2))
