import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,existsSync} from 'node:fs';
import {beamCenters} from '../src/core/ColossusBeacon.js';

const species=['geode_colossus','astral_centipede','coastal_crab','golden_owl','gorilla'];
const beams=species.map(kind=>JSON.parse(readFileSync('resource_packs/particles/beacon_'+kind+'.json','utf8')));

test('Haz · una sola capa RGBA por especie, emisores inmóviles y sectores completos en vuelo',()=>{
  const points=[...beamCenters({x:3.5,y:69,z:-3.5},139,320)];
  const pitch=points[1].y-points[0].y;
  assert.equal(pitch,24);
  for(const [i,particle] of beams.entries()){
    assert.equal(particle.format_version,'1.10.0');
    const {description,components:c}=particle.particle_effect;
    assert.equal(description.identifier,'warland_venue:beacon_'+species[i]);
    assert.deepEqual(description.basic_render_parameters,{material:'particles_blend',texture:'textures/particle/beacon_'+species[i]});
    assert.equal(c['minecraft:emitter_rate_instant'].num_particles,1);
    assert.deepEqual(c['minecraft:emitter_shape_point'],{});
    assert.ok(!Object.keys(c).some(key=>/particle_(initial|motion|appearance_lighting)/.test(key)));
    const billboard=c['minecraft:particle_appearance_billboard'];
    assert.equal(billboard.facing_camera_mode,'lookat_y');
    assert.equal(billboard.size[0],2);
    const seam=billboard.size[1]*2-pitch;
    assert.ok(seam>=0&&seam<.025);
    assert.ok(points.some(p=>Math.abs(p.y-139)<=billboard.size[1]));
  }
});

test('Haz · las estrías vuelven al primer cuadro al renovar sin otro haz completo',()=>{
  for(const {particle_effect:{components:c}} of beams){
    const life=c['minecraft:particle_lifetime_expression'].max_lifetime;
    const [r,g,b,fade]=c['minecraft:particle_appearance_tinting'].color;
    assert.deepEqual([r,g,b],[1,1,1]);
    assert.equal(fade,'math.clamp((0.52 - v.particle_age) * 50, 0, 1)');
    assert.equal(life,.52);
    const uv=c['minecraft:particle_appearance_billboard'].uv;
    const {base_UV,size_UV,step_UV,max_frame,frames_per_second,loop}=uv.flipbook;
    assert.ok(loop);
    assert.equal(max_frame/frames_per_second,10/20);
    assert.deepEqual(base_UV,[0,0]);
    assert.deepEqual(step_UV,[size_UV[0],0]);
    assert.equal(uv.texture_width,size_UV[0]*max_frame);
    assert.equal(uv.texture_height,size_UV[1]);
    assert.deepEqual(size_UV,[32,256]);
  }
});

test('Haz · eje continuo blanco, cinco halos diferentes, márgenes transparentes, filamentos ascendentes',()=>{
  execFileSync('python3',['-c',`
from pathlib import Path
from PIL import Image
import sys
colors=set()
for name in sys.argv[1:]:
    with Image.open(Path('resource_packs/textures/particle')/('beacon_'+name+'.png')) as image:
        assert image.mode=='RGBA' and image.size==(256,256)
        colors.add(image.getpixel((9,0)))
        for frame in range(8):
            strip=image.crop((frame*32,0,frame*32+32,256))
            for y in range(256):
                assert min(strip.getpixel((15,y)))>=250
                assert min(strip.getpixel((16,y)))>=250
                assert strip.getpixel((0,y))[3]==strip.getpixel((31,y))[3]==0
                assert 0<strip.getpixel((9,y))[3]<strip.getpixel((12,y))[3]<255
            assert strip.crop((0,0,32,1)).tobytes()==strip.crop((0,255,32,256)).tobytes()
        assert image.getpixel((4*32+8,47))[3]>image.getpixel((8,47))[3]
assert len(colors)==5
`, ...species]);
});

test('Emblemas · cinco glifos fieles, radio personal y un solo ciclo de 10 ticks sin perder opacidad',()=>{
  for(const kind of species){
    const name='beacon_emblem_'+kind;
    const {particle_effect:{description,components:c}}=JSON.parse(readFileSync('resource_packs/particles/'+name+'.json','utf8'));
    assert.equal(description.identifier,'warland_venue:'+name);
    assert.deepEqual(description.basic_render_parameters,{material:'particles_blend',texture:'textures/particle/'+name});
    assert.equal(c['minecraft:particle_lifetime_expression'].max_lifetime,10/20);
    assert.deepEqual(c['minecraft:particle_appearance_tinting'].color,[1,1,1,1]);
    assert.equal(c['minecraft:emitter_rate_instant'].num_particles,1);
    const bb=c['minecraft:particle_appearance_billboard'];
    assert.deepEqual(bb.size,['v.icon_radius','v.icon_radius']);
    assert.equal(bb.facing_camera_mode,'lookat_xyz');
    assert.deepEqual(bb.uv,{texture_width:48,texture_height:48,uv:[0,0],uv_size:[48,48]});
  }
  execFileSync('python3',['-c',`
from pathlib import Path
from PIL import Image,ImageDraw
from hashlib import sha256
import sys
digests=[
 '9783eeba2e9695edc32ae13a4fd4197d6ef27bf750282cb53e6d1829bd6cdb6d',
 '9b2d70b5ce3bd7e77dd1ae38ee9015e113adc6b449e0b96f00dbf4064572eec9',
 '9ccececb1ceef6a5cc91fdd83f3bca5caa007c2b631e8befd6afea27a0140151',
 '46fbfa4c499fa4932badb1b6bf82373f69248719714eb39f5bb9c93eed5d7b74',
 'a27132f5ee0d34a10c5e35a754e233aff07f8ee550b0a457d5697dec410b55bf',
]
for name, digest in zip(sys.argv[1:],digests,strict=True):
    src=Path('assets/particles/beacon_emblems')/('beacon_'+name+'.png')
    assert sha256(src.read_bytes()).hexdigest()==digest
    dst=Path('resource_packs/textures/particle')/('beacon_emblem_'+name+'.png')
    with Image.open(src) as icon, Image.open(dst) as image:
        background=Image.new('RGBA',(48,48))
        ImageDraw.Draw(background).ellipse((4,4,43,43),(10,18,31,229))
        assert image.tobytes()==Image.alpha_composite(background,icon).tobytes()
`,...species]);
});

test('Guía de colosos · la entidad event_star dibuja el emblema de cada especie con las cifras del atlas del equipo',async()=>{
  const {creatures}=await import('../src/core/Colossi.js');
  assert.deepEqual([...species].sort(),Object.keys(creatures).sort());
  const textures=JSON.parse(readFileSync('resource_packs/entity/event_star.entity.json','utf8'))['minecraft:client_entity'].description.textures;
  for(const kind of species)assert.equal(textures[kind],'textures/particle/beacon_emblem_'+kind,'mismo arte que el emblema anterior');
  assert.equal(textures.default,'textures/warland_venue/event_star');
  assert.ok(existsSync('resource_packs/textures/warland_venue/event_star.png'));
});

test('Emblemas de eventos · meteorito, herrero y grieta: fuente 48x48, textura con disco de la entidad y generador determinista',()=>{
  const events=['meteor','smith','rift'];
  for(const slug of events){
    const textures=JSON.parse(readFileSync('resource_packs/entity/event_star.entity.json','utf8'))['minecraft:client_entity'].description.textures;
    assert.equal(textures[slug],'textures/particle/beacon_emblem_'+slug);
    assert.ok(existsSync('resource_packs/textures/particle/beacon_emblem_'+slug+'.png'));
  }
  execFileSync('python3',['-c',`
from pathlib import Path
from PIL import Image,ImageDraw
import subprocess,sys
src=Path('assets/particles/beacon_emblems')
before={n:(src/('beacon_'+n+'.png')).read_bytes() for n in sys.argv[1:]}
subprocess.run(['python3','tools/event_emblems.py'],check=True)
for name in sys.argv[1:]:
    assert (src/('beacon_'+name+'.png')).read_bytes()==before[name],'generador determinista'
    with Image.open(src/('beacon_'+name+'.png')) as icon, Image.open(Path('resource_packs/textures/particle')/('beacon_emblem_'+name+'.png')) as image:
        assert icon.mode=='RGBA' and icon.size==(48,48) and icon.getpixel((0,0))[3]==0
        background=Image.new('RGBA',(48,48))
        ImageDraw.Draw(background).ellipse((4,4,43,43),(10,18,31,229))
        assert image.tobytes()==Image.alpha_composite(background,icon).tobytes()
        assert len({p[:3] for p in icon.getdata() if p[3]==255})<=5,'rampa de cinco tonos'
`,...events]);
});
