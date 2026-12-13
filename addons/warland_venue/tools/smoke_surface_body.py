"""0.1.7: cuerpo sobre suelo intacto, exclusivamente en Venue Smoke aislado.

Root compila/copia antes de ejecutar. Importar este módulo NO arranca BDS.
Uso: python tools/smoke_surface_body.py [--cases slope,cliff,water,lava,trees]
Todos los bloques/mobs son fixtures falsas.
No prueba cámara, daño, inventario ni seguridad de caída de Player real.
"""
import argparse
import json
import re
import time

from smoke_terrain import (ROOT, AREA, REF_X, COPY_X, Y0, Y1, SLABS, ABSENT,
                           NO_CLONE, Server, Suite, isolation_guard, require)

CASES = ('slope', 'cliff', 'water', 'lava', 'trees')
DEFAULT_CASES = CASES
MATCH = r'Successfully compared|\d+ blocks compared'
FULL_BODY = 335
# En esta pendiente el filtro de componentes descarta un voxel aislado del perfil.
SLOPE_BODY = 334
TREE_LOGS = tuple((0, y, 0) for y in range(220, 227))
TREE_LEAVES = tuple((x, y, z) for x in range(-2, 3) for y in range(224, 228)
                    for z in range(-2, 3) if (x, y, z) not in TREE_LOGS)
TREE_OUTSIDE_LOG = (8, 222, 8)


class SurfaceBodySuite(Suite):
    def save(self):
        (self.evidence / 'bds_surface_body_resultados.json').write_text(json.dumps({
            'version': self.version, 'world': 'Venue Smoke', 'endpoint': '127.0.0.1:19192',
            'scope': 'BDS sin clientes; terreno/cuerpo/retirada; no acredita Player ni percepción',
            'cases': self.records,
        }, indent=2, ensure_ascii=False) + '\n')

    def launch(self, name):
        self.server = Server(self.evidence, self.version, name)
        self.server.trace = self.evidence / 'bds_surface_body_comandos.jsonl'
        self.server.start_ready()

    def compare_box(self, begin, end, masked=False):
        """Referencia -> fixture. masked ignora SOLO aire anterior, no terreno."""
        x, y, z = begin
        ex, ey, ez = end
        shift = REF_X + 17
        require((ex - x + 1) * (ey - y + 1) * (ez - z + 1) <= 32768,
                'Comparación demasiado grande')
        self.server.native(
            f'testforblocks {x + shift} {y} {z} {ex + shift} {ey} {ez} {x} {y} {z} '
            + ('masked' if masked else 'all'), MATCH)

    def ground_unchanged(self):
        # Fixtures secas: todo no-air de la instantánea es suelo original.
        for low, high in SLABS:
            self.compare_box((-17, low, -17), (16, high, 16), masked=True)
        self.current['original_ground_unchanged_while_sealed'] = True

    def count_block(self, block, low=Y0, high=Y1):
        s = self.server
        s.fill(COPY_X, Y0, -9, COPY_X + 17, Y1, 8, 'air')
        text = s.native(
            f'clone -9 {low} -9 8 {high} 8 {COPY_X} {low} -9 filtered normal {block}',
            r'\d+ blocks cloned|cloned \d+ blocks|' + NO_CLONE, (NO_CLONE,))
        match = re.search(r'(\d+) blocks cloned|cloned (\d+) blocks', text, re.I)
        count = int(next(v for v in match.groups() if v is not None)) if match else 0
        s.fill(COPY_X, Y0, -9, COPY_X + 17, Y1, 8, 'air')
        return count

    def sealed(self, start, center_y=None):
        # El centro es suelo. No reutilizar la antigua aserción core(0,center-1,0).
        s = self.server
        s.wait(r': sealed', start, 70)
        s.no_visual()
        self.current['cores'] = s.count_core()
        self.current['closed_cores'] = s.count_core(closed=True)
        rocks = self.count_block('warland_meteor:rock')
        self.current['rocks'] = rocks
        self.current['body_blocks'] = rocks + self.current['cores']

    def cleanup(self, rollback=False):
        s = self.server
        started = time.monotonic()
        s.custom('warland_venue:cancelar',
                 'Terreno previo recuperado' if rollback else 'Limpieza terminada', 30)
        s.custom('warland_venue:estado', 'Sin evento activo.', 10)
        s.no_visual()
        self.current['cleanup_seconds'] = round(time.monotonic() - started, 2)

    def slope(self):
        self.fixture('stone')
        s = self.server
        start = self.begin()
        self.sealed(start)
        require(self.current['body_blocks'] == SLOPE_BODY, 'Masa inesperada en la pendiente conocida')
        self.ground_unchanged()
        # (8,222,8) está dentro de la antigua caja20x29x20, fuera del cuerpo real.
        # Slowness deja una vaca de ensayo cerca del punto para que no «resuelva»
        # el antiguo bloqueo caminando fuera de la reserva por azar.
        tag = f'venue_surface_cow_{time.monotonic_ns()}'
        s.native('summon cow 8.5 222 8.5', 'Object successfully summoned')
        s.native(f'tag @e[type=cow,x=8.5,y=222,z=8.5,r=1] add {tag}', 'Added tag')
        s.native(f'effect @e[tag={tag}] slowness 600 255 true', 'Slowness')
        selector = f'@e[tag={tag},x=8.5,y=222,z=8.5,r=1.25]'
        s.native(f'testfor {selector}', 'Found')
        self.cleanup()
        s.native(f'testfor {selector}', 'Found')
        s.compare_region()  # Volumen completo, incluido el aire que recibió la masa.
        s.count_core(expected=0)
        self.current['nearby_cow_preserved'] = True
        self.current['cow_scope'] = 'Tag presente a menos de1.25 bloques del punto inicial, sin exigir salida de la caja antigua'
        self.current['restoration'] = 'Todo el volumen idéntico a la instantánea inicial, pese a criatura cercana'
        # Retirar únicamente el animal falso después de comprobar la limpieza.
        s.native(f'kill @e[tag={tag}]', 'Killed')

    def cliff(self):
        self.fixture('stone')
        s = self.server
        # Plataforma x<=0: superficie220. Lado x>=1: superficie208; caída12.
        # Se conserva la cimentación188..199 de la fixture del runner.
        for low in range(200, Y1 + 1, 16):
            s.fill(-17, low, -17, 16, min(low + 15, Y1), 16, 'air')
        s.fill(-17, 200, -17, 0, 219, 16, 'stone')
        s.fill(1, 200, -17, 16, 207, 16, 'stone')
        s.copy_region(REF_X)
        self.current['fixture'] = {'material': 'stone', 'high_surface': 220,
                                   'low_surface': 208, 'edge_x': 1, 'drop': 12}
        start = self.begin()
        self.sealed(start)
        require(24 <= self.current['body_blocks'] < FULL_BODY,
                'El acantilado no recortó la masa a un componente apoyado')
        self.ground_unchanged()
        # La franja baja debía seguir siendo aire: sin segundo cuerpo, escaleras
        # ni columnas que unan la masa superior al otro lado del precipicio.
        self.compare_box((1, 208, -9), (8, 219, 8))
        self.current['lower_gap_unchanged'] = True
        self.cleanup()
        s.compare_region()
        s.count_core(expected=0)
        self.current['restoration'] = 'Plataforma, hueco y suelo bajo idénticos al volumen anterior'

    def cycle(self, liquid):
        """Suite.run_case delega aquí los casos water/lava."""
        require(liquid in ('water', 'lava'), 'Líquido inválido')
        self.fixture(liquid)
        s = self.server
        start = self.begin()
        self.sealed(start)
        require(self.current['body_blocks'] == FULL_BODY, 'Cuerpo acuático incompleto o con bloques añadidos')
        # Lecho superior199; cuerpo completo en200..208, nunca bajo el suelo.
        self.compare_box((-17, Y0, -17), (16, 199, 16))
        require(self.count_block('warland_meteor:core', 200, 208) == 24, 'Núcleos fuera de la franja sobre el lecho')
        require(self.count_block('warland_meteor:rock', 200, 208) == self.current['rocks'],
                'Roca fuera de la franja sobre el lecho')
        for y in (209, 220, 230):
            s.native(f'testforblock 0 {y} 0 {liquid}', 'Successfully found')
        self.current['bed_unchanged_while_sealed'] = True
        self.current['body_y_bounds'] = [200, 208]
        self.cleanup()
        s.count_core(expected=0)
        # La equivalencia de líquido permite profundidad/flowing. Normalizar SOLO
        # las copias nunca rellena la fixture viva ni oculta una cubeta de aire.
        s.copy_region(COPY_X)
        s.normalize_copy_liquid(REF_X, liquid)
        s.normalize_copy_liquid(COPY_X, liquid)
        s.compare_region(REF_X, COPY_X)
        self.current['restoration'] = 'Volumen completo de lecho y líquido previo; normalización de estados SOLO en copias'

    def capture_tree_obstacles(self):
        """Máscara nativa de obstáculos originales sustituidos por este cuerpo."""
        s = self.server
        owned = set()
        for p in TREE_LOGS + TREE_LEAVES:
            x, y, z = p
            # Una diferencia de tipo es la respuesta negativa esperada del sondeo.
            # Errores de sintaxis, carga, estados o addon siguen siendo fallos.
            mismatch = rf'The block at {x},\s*{y},\s*{z} is .+ \(expected: .+\)\.'
            for kind in ('warland_meteor:rock', 'warland_meteor:core'):
                text = s.native(f'testforblock {x} {y} {z} {kind}',
                                'Successfully found|' + mismatch, (mismatch,))
                if re.search('Successfully found', text, re.I):
                    s.native(f'testforblock {x} {y} {z} {kind} ["warland_meteor:slot"=1]',
                             'Successfully found')
                    owned.add(p)
                    break
        require(owned.intersection(TREE_LOGS), 'Ningún tronco original fue sustituido por el cuerpo')
        self.current['replaced_tree_obstacles'] = [list(p) for p in sorted(owned)]
        return owned

    def compare_tree_restoration(self, owned):
        """Obstáculos propios a aire; resto exacto salvo física de hojas externas."""
        s = self.server
        require(owned and owned.issubset(set(TREE_LOGS + TREE_LEAVES)), 'Máscara vegetal inválida')
        s.copy_region(COPY_X)
        # Solo en la referencia: el objetivo de cada obstáculo cuya sustitución
        # se observó nativamente es aire. No borrar un prisma ni normalizar la
        # copia actual aquí: reconstruir cualquier obstáculo debe hacer fallar.
        for x, y, z in sorted(owned):
            q = x + REF_X + 17
            s.fill(q, y, z, q, y, z, 'air')
        for dest in (REF_X, COPY_X):
            shift = dest + 17
            for x, y, z in TREE_LEAVES:
                if (x, y, z) in owned:
                    continue
                # Fuera de las celdas propias puede haber decay/update nativo.
                # Otra especie, persistent=true o cualquier otro bloque no se
                # normalizan y deben aparecer como diferencias en compare all.
                s.fill(x + shift, y, z, x + shift, y, z, 'air',
                       ' [] replace minecraft:oak_leaves ["persistent_bit"=false]')
        s.compare_region(REF_X, COPY_X)
        self.current['tree_restoration_scope'] = {
            'exact': 'Suelo y resto del volumen; aire en cada obstáculo observado dentro del cuerpo; troncos externos intactos',
            'allowed': 'Solo hojas naturales originales FUERA de la máscara propia pueden desaparecer o variar update_bit',
            'excluded': 'No acredita causa de cada hoja perdida, drops ni ausencia de duplicación de objetos',
        }

    def trees(self):
        self.fixture('stone')
        s = self.server
        s.fill(0, 220, 0, 0, 226, 0, 'oak_log')
        s.fill(-2, 224, -2, 2, 227, 2, 'oak_leaves', ' ["persistent_bit"=false,"update_bit"=false]')
        s.fill(0, 220, 0, 0, 226, 0, 'oak_log')
        x, y, z = TREE_OUTSIDE_LOG
        s.fill(x, y, z, x, y, z, 'oak_log')
        s.native('testforblock 0 220 0 oak_log', 'Successfully found')
        s.native(f'testforblock {x} {y} {z} oak_log', 'Successfully found')
        s.native('testforblock 1 225 0 oak_leaves ["persistent_bit"=false]', 'Successfully found')
        s.copy_region(REF_X)
        self.current['fixture']['tree'] = {'trunk_y': [220, 226], 'canopy_y': [224, 227],
                                           'persistent_bit': False, 'update_bit': False,
                                           'outside_log': list(TREE_OUTSIDE_LOG)}
        start = self.begin()
        self.sealed(start)
        require(self.current['body_blocks'] == SLOPE_BODY, 'El árbol impidió completar la masa sobre la pendiente conocida')
        # La instantánea contiene madera/hojas sustituibles. Comparar únicamente
        # debajo de cada superficie exige suelo intacto sin exigir árbol intacto
        # mientras el cuerpo ocupa sus celdas.
        for x in range(-17, 17):
            self.compare_box((x, Y0, -17), (x, 219 + x // 4, 16))
        self.current['original_ground_unchanged_while_sealed'] = True
        owned = self.capture_tree_obstacles()
        removed_log = sorted(owned.intersection(TREE_LOGS))[0]
        x, y, z = TREE_OUTSIDE_LOG
        s.native(f'testforblock {x} {y} {z} oak_log', 'Successfully found')
        self.cleanup()
        s.count_core(expected=0)
        x, y, z = removed_log
        s.native(f'testforblock {x} {y} {z} air', 'Successfully found')
        self.current['replaced_log_is_air'] = list(removed_log)
        x, y, z = TREE_OUTSIDE_LOG
        s.native(f'testforblock {x} {y} {z} oak_log', 'Successfully found')
        self.current['outside_log_preserved'] = list(TREE_OUTSIDE_LOG)
        self.compare_tree_restoration(owned)
        self.current['restoration'] = 'Suelo intacto; obstáculos ocupados no reconstruidos; tronco exterior conservado'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cases', default=','.join(DEFAULT_CASES))
    args = parser.parse_args()
    selected = args.cases.split(',')
    require(bool(selected) and len(set(selected)) == len(selected) and all(k in CASES for k in selected), 'Casos inválidos')
    version = json.loads((ROOT / 'addon/package.json').read_text())['version']
    isolation_guard(version)
    evidence = ROOT / 'evidencias' / version
    evidence.mkdir(parents=True, exist_ok=True)
    (evidence / 'bds_surface_body_comandos.jsonl').write_text('')
    suite = SurfaceBodySuite(evidence, version)
    try:
        suite.launch('bds_surface_body.log')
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
