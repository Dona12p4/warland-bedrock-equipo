"""Corta las tomas aprobadas de R2 por muestra. El cliente reproduce una sola toma por cámara."""
from pathlib import Path
import json
import subprocess
import sys
import wave

SPECIES = ('geode_colossus', 'astral_centipede', 'coastal_crab', 'golden_owl', 'gorilla')
RATE = 48000
DURATION = 4
SOURCE = Path(__file__).resolve().parents[2] / 'previews/entradas_colosos/revision_02/sonido.wav'


def generate(root):
    rp = root / 'resource_packs'
    index = rp / 'sounds/sound_definitions.json'
    data = json.loads(index.read_text(encoding='utf-8'))
    (rp / 'sounds/warland_venue').mkdir(parents=True, exist_ok=True)
    with wave.open(str(SOURCE), 'rb') as wav:
        if (wav.getframerate(),wav.getnchannels(),wav.getsampwidth(),wav.getnframes()) != (
                RATE, 2, 2, len(SPECIES)*2*DURATION*RATE):
            raise ValueError('R2 requiere diez escenas de 4 s en PCM estéreo a 48 kHz y 16 bits')
        for action in ('entry', 'exit'):
            for kind in SPECIES:
                name = action+'_'+kind
                rel = 'sounds/warland_venue/'+name
                pcm = wav.readframes(RATE*DURATION)
                subprocess.run([
                    'ffmpeg', '-nostdin', '-loglevel', 'error', '-y',
                    '-f', 's16le', '-ar', str(RATE), '-ac', '2', '-i', 'pipe:0',
                    '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact',
                    '-c:a', 'libvorbis', '-q:a', '5', str(rp / (rel+'.ogg')),
                ], input=pcm, check=True)
                data['sound_definitions']['warland_venue.'+name] = {
                    'category': 'ambient', 'sounds': [{'name':rel, 'is3D':False}]
                }
    index.write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')


if __name__ == '__main__':
    generate(Path(sys.argv[1]))
