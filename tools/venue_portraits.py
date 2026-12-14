"""Render the player's journal directly from the installed Venue geometry and its own clips."""
import sys
from journal_portraits import R, OUT, load, paint, project, silhouettes, Image, np

VENUE = R/'WARLAND_Venue_RP'
CLIPS = {
    'geode_colossus': ('walk', -36, 14),
    'astral_centipede': ('marcha', -49, 26),
    'gorilla': ('marcha', -23, 9),
    'golden_owl': ('planeo', -16, 12),
    'coastal_crab': ('marcha', -23, 22),
    'rift_stalker': ('strike', -21, 8),
    'rift_archer': ('release', -32, 8),
    'rift_invoker': ('cast', -25, 8),
    'rift_brute': ('strike', -20, 8),
    'rift_ravager': ('strike', -38, 14),
    'rift_herald': ('guardia', -24, 9),
}

def bake(name, clips):
    if name not in CLIPS:
        paint(*project(name, name, -35, 14)).resize((96,96),Image.Resampling.LANCZOS).save(OUT/f'event_{name}.png')
        return
    action, yaw, pitch = CLIPS[name]
    entity = load(VENUE/f'entity/{name}.entity.json')['minecraft:client_entity']['description']
    animation = clips[entity['animations'][action]]
    # Six knee translations in the source walk jump to 100000+ instead
    # of fractions of a pixel. Interpolate adjacent keys only for this bake.
    if name == 'astral_centipede':
        for bone in animation['bones'].values():
            channel = bone.get('position', {})
            if isinstance(channel, dict):
                for t, v in list(channel.items()):
                    if max(map(abs,map(float,v))) > 512:
                        del channel[t]
    duration = animation['animation_length']
    size, count = 102, 20
    def frame(i):
        phase = i/count
        if action in ('strike','cast','release'):
            # One gesture, with a short blend from the neutral end pose on the loop.
            phase = min(1, phase*1.2) if i else 1
        return project(name, name, yaw, pitch, animation['bones'], duration*phase)
    poses = [frame(i) for i in range(count)]
    bounds = np.concatenate([bounds for _,bounds in poses])
    strip = Image.new('RGBA',(count*size,size))
    for i,(faces,_) in enumerate(poses):
        picture = paint(faces,bounds)
        if i==3:
            card = OUT/f'mob_{name}.png'
            picture.resize((96,96),Image.Resampling.LANCZOS).save(card)
            silhouettes([card])
        strip.paste(picture.resize((size,size),Image.Resampling.LANCZOS),(i*size,0))
    assert all(strip.crop((i*size,0,(i+1)*size,size)).getbbox() for i in range(count)), name
    strip.save(OUT/f'motion_{name}.png')

if __name__=='__main__':
    clips = {k:a for p in (VENUE/'animations').glob('*.json') for k,a in load(p)['animations'].items()}
    for key in sys.argv[1:] or [*CLIPS, 'ancient_crystal','smith_preview_npc','falling_meteor_v2']:
        print(key,flush=True)
        bake(key,clips)
