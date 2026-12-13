"""Assign the R3 atlas to the original R2 grappling hook."""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent


def build():
    def read(revision):
        return json.loads((HERE.parent / revision / 'gancho.bbmodel').read_text())

    hook = read('revision_02')
    finish = read('revision_03')
    source = {piece['name']: piece for piece in finish['elements']}

    # Pieces unique to R2 use the R3 face islands for the corresponding material.
    donors = {
        'placa_-1': 'caja', 'placa_1': 'caja',
        'guia_-1': 'guia', 'guia_1': 'guia',
        'vuelta_0': 'mango', 'vuelta_1': 'mango', 'vuelta_2': 'mango',
        'fibra_1': 'fibra_0', 'fibra_2': 'fibra_0', 'fibra_3': 'fibra_0', 'fibra_4': 'fibra_0',
        'manivela': 'eje', 'raiz_-1': 'raiz_1', 'contrapua': 'punta',
    }
    for piece in hook['elements']:
        name = piece['name']
        donor = source[donors.get(name, name)]
        for face, values in piece['faces'].items():
            values['uv'] = donor['faces'][face]['uv']

    hook['textures'] = finish['textures']
    hook['resolution'] = finish['resolution']
    hook['name'] = 'Gancho de muda · R4'
    (HERE / 'gancho.bbmodel').write_text(json.dumps(hook, separators=(',', ':')))


if __name__ == '__main__':
    build()
