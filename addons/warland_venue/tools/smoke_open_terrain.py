"""0.1.6: cuatro casos nativos de terreno abierto, SOLO en Venue Smoke aislado.

Requiere build/copia del coordinador. No compila, instala ni modifica scripts/BDS.
Importa el runner corregido, cuyo main está protegido; importar no arranca nada.
Ejecutar: python tools/smoke_open_terrain.py [--cases trees,construction,containers,outside]

Los cofres y sus objetos son fixtures generadas. Las copias contienen únicamente
datos falsos del ensayo. Se calibra testforblocks antes de atribuirle capacidad de
comparar inventarios: si no detecta un cambio de cantidad, falla el ORÁCULO y no
se declara conservado el contenido. No acredita Player/render/daño/percepción.
"""
import argparse
import json
import re
import time

from smoke_terrain import ROOT, AREA, REF_X, ABSENT, Server, Suite, isolation_guard, require

CASES = ('trees', 'construction', 'containers', 'outside')
MATCH = r'Successfully compared|\d+ blocks compared'
DIFFER = r'not identical|aren.t identical|do not match'
REPLACED = r'Replaced|replaced'


class OpenTerrainSuite(Suite):
    def save(self):
        (self.evidence / 'bds_open_terrain_resultados.json').write_text(json.dumps({
            'version': self.version, 'world': 'Venue Smoke', 'endpoint': '127.0.0.1:19192',
            'scope': 'BDS sin clientes; fixtures propias; no valida percepción ni inventario de Player',
            'cases': self.records,
        }, indent=2, ensure_ascii=False) + '\n')

    def launch(self, name):
        self.server = Server(self.evidence, self.version, name)
        self.server.trace = self.evidence / 'bds_open_terrain_comandos.jsonl'
        self.server.start_ready()

    def fixture(self, material='stone'):
        super().fixture(material)
        # Las copias de un cofre falso pueden dejar drops al preparar el siguiente
        # caso. No se tocan jugadores, entidades compartidas ni otra región.
        for x in (REF_X, 112):
            self.server.native(f'kill @e[type=item,x={x},y=180,z=-17,dx=34,dy=140,dz=34]',
                               r'Killed|' + ABSENT, (ABSENT,))

    def compare_cell(self, position, must_differ=False):
        x, y, z = position
        command = f'testforblocks {x} {y} {z} {x} {y} {z} {x + REF_X + 17} {y} {z} all'
        if must_differ:
            text = self.server.native(command, f'{MATCH}|{DIFFER}', (DIFFER,))
            require(re.search(DIFFER, text, re.I), 'No se detectó la diferencia esperada en la copia de control')
            return text
        return self.server.native(command, MATCH)

    def put_container(self, block, position, amount=7):
        x, y, z = position
        self.server.native(f'setblock {x} {y} {z} {block}', 'Block placed')
        self.set_amount(position, amount)
        self.server.native(f'testforblock {x} {y} {z} {block}', 'Successfully found')

    def set_amount(self, position, amount):
        x, y, z = position
        self.server.native(f'replaceitem block {x} {y} {z} slot.container 0 diamond {amount}', REPLACED)

    def calibrate_inventory(self, block, position):
        """Control negativo/positivo por tipo; nunca asumir que bloques == contenido."""
        self.server.copy_region(REF_X)  # La referencia tiene 7 diamantes en slot 0.
        self.compare_cell(position)
        self.set_amount(position, 8)
        x, y, z = position
        response = self.server.native(
            f'testforblocks {x} {y} {z} {x} {y} {z} {x + REF_X + 17} {y} {z} all',
            f'{MATCH}|{DIFFER}', (DIFFER,))
        detected = bool(re.search(DIFFER, response, re.I))
        # Restaurar la fixture de control incluso si el oráculo no sirve.
        self.set_amount(position, 7)
        self.compare_cell(position)
        require(detected, f'ORACULO_INVENTARIO_NO_DISPONIBLE: testforblocks ignora 7->8 diamantes en {block}; '
                          'no es un fallo del addon ni acredita conservación. Usar observador nativo de inventario antes de continuar.')
        self.current.setdefault('inventory_oracles', []).append({
            'block': block, 'slot': 0, 'item': 'minecraft:diamond', 'amount': 7,
            'control_8_differs': True, 'control_7_matches': True,
        })

    def trees(self):
        self.fixture()
        s = self.server
        s.fill(0, 220, 0, 0, 225, 0, 'oak_log')
        s.fill(-2, 225, -2, 2, 227, 2, 'oak_leaves', ' ["persistent_bit"=false,"update_bit"=false]')
        # Reponer el tronco dentro de la copa evita una fixture distinta a la descrita.
        s.fill(0, 220, 0, 0, 225, 0, 'oak_log')
        s.native('testforblock 0 220 0 oak_log', 'Successfully found')
        s.native('testforblock 0 227 0 oak_leaves ["persistent_bit"=false]', 'Successfully found')
        s.copy_region(REF_X)
        start = self.begin()
        self.sealed(start, 220)
        self.compare_cell((0, 220, 0), must_differ=True)
        self.cleanup()
        s.count_core(expected=0)
        self.current['assertions'] = ['Sonda atraviesa copa/tronco y conserva centro de suelo220',
                                     'Tronco en celda real del cuerpo sustituido', '24 núcleos cerrados',
                                     'Ciclo y retirada sin visual huérfano']
        self.current['limit'] = 'Hojas naturales no persistentes con tronco de soporte en la copa; no acredita decaimiento sin tronco ni restitución del árbol tras el ciclo completado'

    def construction(self):
        self.fixture('brick_block')
        s = self.server
        # Planta doble en la huella amplia; suelo válido para que la propia fixture
        # no desaparezca por ser una flor apoyada sobre ladrillo.
        s.native('setblock 5 220 2 dirt', 'Block placed')
        s.native('setblock 5 221 2 sunflower ["upper_block_bit"=false]', 'Block placed')
        # La colocación inferior crea también la mitad superior; comprobar ambas.
        time.sleep(.2)
        for y, upper in ((221, 'false'), (222, 'true')):
            s.native(f'testforblock 5 {y} 2 sunflower ["upper_block_bit"={upper}]', 'Successfully found')
        s.native('setblock -5 218 2 standing_sign', 'Block placed')
        s.native('testforblock -5 218 2 standing_sign', 'Successfully found')
        preserved = ((5, 220, 2), (5, 221, 2), (5, 222, 2), (-5, 217, 2), (-5, 218, 2))
        s.copy_region(REF_X)
        start = self.begin()
        self.sealed(start, 220)
        for position in preserved:
            self.compare_cell(position)
        self.cleanup()
        for position in preserved:
            self.compare_cell(position)
        s.count_core(expected=0)
        self.current['assertions'] = ['Ladrillos admitidos', '24 núcleos cerrados aunque haya material preservado',
                                     'Dos mitades de girasol y su apoyo conservados antes/después de retirada',
                                     'Señal vacía y su apoyo conservados antes/después de retirada']
        self.current['limit'] = 'Señal sin texto: no acredita contenido escrito por Player'

    def containers(self):
        self.current['protected_blocks'] = []
        for block in ('chest', 'barrel', 'undyed_shulker_box'):
            self.fixture()
            s = self.server
            position = (0, 218, 0)  # Dentro del cuerpo; piedra arriba evita rechazo solo por topmost.
            self.put_container(block, position)
            self.calibrate_inventory(block, position)
            start = s.send('warland_venue:iniciar')
            s.wait('No se puede crear el cráter', start, 100)
            s.custom('warland_venue:estado', 'Sin evento activo.', 10)
            require(not re.search(r': (falling|building|sealed)', s.text()[start:]),
                    f'{block}: el rechazo llegó después de iniciar la caída/escritura')
            s.no_visual()
            s.compare_region()
            self.compare_cell(position)  # Oráculo ya calibrado para este tipo de inventario.
            self.current['protected_blocks'].append({'block': block, 'position': list(position),
                                                     'slot_0': 'minecraft:diamond x7', 'unchanged': True})
        self.current['assertions'] = ['Tres contenedores protegidos antes de escribir',
                                     'Reserva sin cambios', 'Pila conocida conservada según comparación calibrada']

    def outside(self):
        self.fixture()
        s = self.server
        position = (8, 222, 8)  # Dentro del muestreo, lejos del cuerpo, rampas y vecinos de escritura.
        self.put_container('chest', position)
        self.calibrate_inventory('chest', position)
        start = self.begin()
        self.sealed(start, 220)
        self.compare_cell(position)
        self.cleanup()
        self.compare_cell(position)
        s.count_core(expected=0)
        self.current['assertions'] = ['Contenedor exterior a la huella no aborta', '24 núcleos cerrados',
                                     'Cofre exterior y pila de7 diamantes conservados durante todo el ciclo']


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cases', default=','.join(CASES))
    args = parser.parse_args()
    selected = args.cases.split(',')
    require(bool(selected) and len(set(selected)) == len(selected) and all(k in CASES for k in selected), 'Casos inválidos')
    version = json.loads((ROOT / 'addon/package.json').read_text())['version']
    isolation_guard(version)
    evidence = ROOT / 'evidencias' / version
    evidence.mkdir(parents=True, exist_ok=True)
    (evidence / 'bds_open_terrain_comandos.jsonl').write_text('')
    suite = OpenTerrainSuite(evidence, version)
    try:
        suite.launch('bds_open_terrain.log')
        suite.configure()
        for kind in selected:
            suite.run_case(kind)
    finally:
        s = suite.server
        if s:
            try:
                if s.p.poll() is None and suite.owns_area:
                    s.native(f'tickingarea remove {AREA}', r'Removed|removed')
            finally:
                s.stop()
        suite.save()


if __name__ == '__main__':
    main()
