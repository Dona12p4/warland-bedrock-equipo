"""Render the Bedrock JSON geometry and texture atlas offline, with a depth buffer.
Usage: python tools/review_eclipse.py PATH/TO/WARLAND_RP OUT.png
"""
import json,sys
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFont
R=Path(sys.argv[1])
def load(path):return json.loads((R/path).read_text('utf8'))
def rot(r):
    x,y,z=np.radians(r)*[-1,1,-1];a,b,c=np.cos([x,y,z]);d,e,f=np.sin([x,y,z])
    return np.array([[c,-f,0],[f,c,0],[0,0,1]])@np.array([[b,0,e],[0,1,0],[-e,0,b]])@np.array([[1,0,0],[0,a,-d],[0,d,a]])
I=np.identity(3)
def render(kind,w,h,reels=(4,0,1),sector=1,angle=0,pull=0):
    model=load(f'models/entity/eclipse_{kind}.geo.json')['minecraft:geometry'][0]
    ent=load(f'entity/eclipse_{kind}.entity.json')['minecraft:client_entity']['description']
    tex=np.asarray(Image.open(R/(ent['textures']['default']+'.png')).convert('RGB'))
    depth=np.full((h,w),np.inf)
    pixels=np.zeros((h,w,3),np.uint8)
    for i in range(h):pixels[i]=np.array([19,24,38])+16*(1-abs(.5-i/h))
    def tri(t,uv,light):
        lo=np.maximum(np.floor(t[:,:2].min(0)).astype(int),0)
        hi=np.minimum(np.ceil(t[:,:2].max(0)).astype(int),[w,h])
        if (hi<=lo).any():return
        x,y=lo
        q=np.s_[y:hi[1],x:hi[0]]
        zy,zx=np.mgrid[q]+.5
        inv=t[:,2]**-1
        (u,v),(a,b),(c,d)=t[:,:2]
        a-=u;c-=u;b-=v;d-=v
        area=a*d-b*c
        if abs(area)<.00001:return
        j=((zx-u)*d-(zy-v)*c)/area;k=((zy-v)*a-(zx-u)*b)/area
        good=(j>=-1e-7)&(k>=-1e-7)&(j+k<=1.0000001)
        if not good.any():return
        r=np.stack((1-j-k,j,k),axis=-1)*inv
        z=1/np.maximum(r.sum(2),1e-6)
        good&=z<depth[q]
        xy=(r[good]@uv*z[good,None]).astype(int)
        pixels[q][good]=np.clip(tex[xy[:,1]%len(tex),xy[:,0]%tex.shape[1]]*light,0,255)
        depth[q][good]=z[good]
    scale=float(ent['scripts']['scale'])/16
    tr={}
    for bone in model['bones']:
        n=bone['name'];pivot=np.array(bone['pivot'])
        M,B=tr.get(bone.get('parent'),(I,np.zeros(3)))
        offset=np.zeros(3);S=I
        if n.startswith('cinta'):
            i,j=map(int,n[5:].split('_'))
            delta=(7.5+j-reels[i])%5-2.5
            if abs(delta)>=1:continue
            offset[1]=delta*4.41
            S=np.diag([1,1-abs(delta),1])
        if n=='bola':
            a=np.radians(sector*30)
            offset=[16.45*np.sin(a),0,16.45*(1-np.cos(a))]
        A=rot([65*pull,0,0] if n=='palanca' else bone.get('rotation',[0,0,0]))@S
        N=M@A;T=M@(offset+pivot-A@pivot)+B
        tr[n]=(N,T)
        for cube in bone.get('cubes',[]):
            p=np.array(cube.get('pivot',[0,0,0]))
            G=rot(cube.get('rotation',[0,0,0]))
            verts=np.array([[i&1,(i>>1)&1,(i>>2)&1] for i in range(8)])
            V=(((verts*cube['size']+cube['origin']-p)@G.T+p)@N.T+T)*scale
            V=(V-[0,1.62,0])@rot([0,angle,0]).T+[0,0,4.6 if kind=='ruleta' else 4.05]
            V=V@rot([6.0,0,0]).T
            coords=V.copy()
            coords[:,:2]=coords[:,:2]/V[:,2:]*(h*1.22)*[1,-1]+[w*.5,h*.5]
            for face,indices,normal in [('north',[2,3,1,0],[0,0,-1]),('up',[6,7,3,2],[0,1,0]),('east',[3,7,5,1],[1,0,0]),('west',[6,2,0,4],[-1,0,0]),('down',[0,1,5,4],[0,-1,0]),('south',[7,6,4,5],[0,0,1])]:
                uv=cube['uv'].get(face)
                if not uv:continue
                Nf=rot([6,0,0])@rot([0,angle,0])@N@G@normal
                if Nf@V[indices[0]]>=0:continue
                light=.75+.34*max(0,Nf@[-.32,.57,-.75])
                tx=np.array([[0,0],[1,0],[1,1],[0,1]])*uv['uv_size']+uv['uv']
                for sel in [[0,1,2],[0,2,3]]:tri(coords[indices][sel],tx[sel],light)
    return Image.fromarray(pixels)
if __name__=='__main__':
    img=Image.new('RGB',(1200,800),'#0e101d')
    draw=ImageDraw.Draw(img)
    def font(px,bold=False):
        file='segoeuib.ttf' if bold else 'segoeui.ttf'
        try:return ImageFont.truetype(file,px)
        except OSError:return ImageFont.load_default(px)
    def caption(x,y,text,color='#f5ebd6',size=23):draw.text((x,y),text,font=font(size,True),fill=color)
    caption(28,15,'WARLAND   /   OBSERVATORIO DEL ECLIPSE','#f2bf64',23)
    draw.text((1171,20),'Vista previa de los modelos   ·   0.8.110',anchor='ra',font=font(19),fill='#adbace')
    for k in range(4):
        plaque=Image.open((R if R.name=='WARLAND_RP' else R.parent/'WARLAND_Lobby_RP')/f'textures/entity/puerta_{k}.png')
        img.paste(plaque.resize((256,48),Image.Resampling.NEAREST),(30+294*k,67))
    for i,kind in enumerate(['rodillos','ruleta']):
        x=24+i*582
        img.paste(render(kind,568,462),(x,136))
    for i,(name,line) in enumerate([('Tres joyas','Rodillos 3/3  ◆ ◆ ◆'),('Ruleta de doce luces','Rojo  ·  Rojo 1'),('Suerte de nácar','Estrella   ◇   ◇   ◇'),('Pulso de oro','·  ·  ◆  □  ·  ·  ·   Agáchate')]):
        x,y=78+i%2*582,610+88*(i//2)
        panel=Image.open(R/f'textures/ui/eclipse/juego{i}.png').resize((450,85),Image.Resampling.NEAREST)
        img.paste(panel,(x,y),panel)
        caption(x+85,y+7,name,'#f7c359',22)
        draw.text((x+85,y+41),line,font=ImageFont.truetype('seguisym.ttf',20) if Path('C:/Windows/Fonts/seguisym.ttf').exists() else font(20),fill='#f2f6ff')
    img.save(sys.argv[2])

    if len(sys.argv)>3:
        import subprocess
        proc=subprocess.Popen(['ffmpeg','-loglevel','error','-n','-f','rawvideo','-pix_fmt','rgb24','-s','1056x552','-r','24','-i','-','-an','-vcodec','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',sys.argv[3]],stdin=subprocess.PIPE)
        def slide(t,count,slow,delay,rate):
            stamp=0
            for frame in range(1,count+1):
                if t<stamp+1/rate:return frame-1+min(1,max(0,(t-stamp)*rate))
                stamp+=.1 if frame<=count-slow else delay
                if t<stamp:return frame
            return count
        prev=None
        for frame in range(144):
            t=frame/24-.68
            if prev is not None and (t<0 or t>4.15):proc.stdin.write(prev);continue
            a=Image.new('RGB',(1056,552),'#0e101d')
            ad=ImageDraw.Draw(a)
            ad.text((20,12),'WARLAND    /    SIMULACIÓN DE LOS MODELOS',fill='#f5c767',font=font(20,True))
            ad.text((1036,12),'Observatorio del Eclipse',fill='#bbc9da',font=font(20),anchor='ra')
            reels=[slide(t,m,0 if i<2 else 4,.2,13)%5 for i,m in enumerate([14,20,31])]
            spin=slide(t,21,5,.3,12)
            pull=min(1,max(0,t*16),max(0,(.32-t)*9))
            a.paste(render('rodillos',500,438,reels=reels,pull=pull),(20,54))
            a.paste(render('ruleta',500,438,sector=(4+spin)%12),(536,54))
            ad.text((270,506),'Tres joyas',font=font(23,True),anchor='ma',fill='#f3ddaf')
            ad.text((786,506),'Ruleta de doce luces',font=font(23,True),anchor='ma',fill='#f3ddaf')
            prev=a.tobytes()
            proc.stdin.write(prev)
        proc.stdin.close()
        assert proc.wait()==0
