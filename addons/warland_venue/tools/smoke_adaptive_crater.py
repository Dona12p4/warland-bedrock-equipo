"""0.1.8: cráter adaptable, SOLO fixtures propias en Venue Smoke aislado.

Root compila/copia y ejecuta; este runner no construye ni instala packs.
Importar no arranca BDS. --cases slope,cliff,water,lava,container,cancel,restart
El plan puro del pack aislado aporta la máscara exacta; los límites geométricos,
las transiciones de bloques, los24 núcleos y las comparaciones son controles aparte.
No acredita cámara, Player, inventario de Player ni percepción.
"""
import argparse
from datetime import datetime
import hashlib
import json
import re
import subprocess
import time

from smoke_terrain import (ROOT, SERVER, AREA, REF_X, COPY_X, Y0, Y1, SLABS,
                           ABSENT, NO_FILL, Server, require, isolation_guard)
from smoke_open_terrain import OpenTerrainSuite

CASES = ('slope', 'cliff', 'water', 'lava', 'container', 'cancel', 'restart')
MATCH = r'Successfully compared|\d+ blocks? compared'
AIR = {'type': 'minecraft:air', 'states': {}}


def phase_timings(log):
    rows = re.findall(r'\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}):(\d{3})[^\]]*\]'
                      r'[^\r\n]*\[Venue diagnóstico\] (meteor_\d+): (survey|ready|falling)\b', log)
    if not rows:
        return {'available': False, 'reason': 'Sin marcas de fase reconocibles en el log BDS'}
    event = rows[0][2]
    phases = {}
    for wall, millis, event_id, phase in rows:
        if event_id == event:
            phases.setdefault(phase, datetime.strptime(f'{wall}.{millis}', '%Y-%m-%d %H:%M:%S.%f'))
    result = {'event': event, 'source': 'Reloj del log BDS; observación, no umbral ni medición de TPS'}
    for first, last in (('survey', 'ready'), ('survey', 'falling'), ('ready', 'falling')):
        if first in phases and last in phases:
            result[first + '_to_' + last + '_ms'] = round((phases[last] - phases[first]).total_seconds() * 1000)
    return result


class CraterServer(Server):
    def fill(self, x, y, z, ex, ey, ez, block, suffix=''):
        return self.native(f'fill {x} {y} {z} {ex} {ey} {ez} {block}{suffix}',
                           r'\d+ blocks? filled|' + NO_FILL, (NO_FILL,))


def fixture_floor(kind, x):
    if kind in ('water', 'lava'):
        return 200
    if kind == 'cliff':
        return 220 if x <= 0 else 208
    return 220 + x // 4


def fixture_value(kind, p):
    x, y, z = p
    if Y0 <= y < fixture_floor(kind, x):
        return {'type': 'minecraft:stone', 'states': {}}
    if kind in ('water', 'lava') and 200 <= y <= 230:
        return {'type': 'minecraft:' + kind, 'states': {'liquid_depth': 0}}
    return dict(AIR)


def state_suffix(value):
    states = value.get('states', {})
    return ' [' + ','.join(json.dumps(k) + '=' + json.dumps(v)
                          for k, v in sorted(states.items())) + ']' if states else ''


def cleanup_target(cell):
    if cell['kind'] == 'excavate':
        return cell['after']
    return cell['before'] if cell.get('restoreOnCleanup') else cell.get('cleanupTarget', AIR)


def column_runs(values):
    """Comprimir solo posiciones contiguas con el mismo destino; nunca prismas."""
    rows = sorted(values.items(), key=lambda item: (item[0][0], item[0][2], item[0][1]))
    runs = []
    for (x, y, z), value in rows:
        if runs and runs[-1][0] == x and runs[-1][2] == z and runs[-1][3] + 1 == y and runs[-1][4] == value:
            runs[-1][3] = y
        else:
            runs.append([x, y, z, y, value])
    return runs


def load_plan(kind):
    """Leer y ejecutar SOLO el planner puro ya instalado por root, sin compilar."""
    scripts = SERVER / 'behavior_packs/venue/scripts'
    module = scripts / 'events/meteor/AdaptiveCraterPlan.js'
    require(module.is_file(), 'Falta AdaptiveCraterPlan.js en el pack aislado; root debe compilar/copiar')
    spec = {'kind': kind, 'originY': 200 if kind in ('water', 'lava') else 220,
            'planner': module.as_uri(), 'survey': (scripts / 'events/meteor/CraterSurvey.js').as_uri()}
    script = r'''
const spec=JSON.parse(process.argv[1]);
const {adaptiveCraterPlan}=await import(spec.planner);
const {craterSurveyCells}=await import(spec.survey);
if(typeof adaptiveCraterPlan!=='function')throw Error('Contrato exportado de AdaptiveCraterPlan distinto');
const samples=new Map();
for(const p of craterSurveyCells()){
 const y=p.y+spec.originY;
 const floor=spec.kind==='water'||spec.kind==='lava'?200:spec.kind==='cliff'?(p.x<=0?220:208):220+Math.floor(p.x/4);
 const value=y>=188&&y<floor?{type:'minecraft:stone',states:{}}:
   (spec.kind==='water'||spec.kind==='lava')&&y>=200&&y<=230?
    {type:'minecraft:'+spec.kind,states:{liquid_depth:0}}:{type:'minecraft:air',states:{}};
 samples.set(`${p.x},${p.y},${p.z}`,value);
}
const hint=spec.kind==='water'||spec.kind==='lava'?spec.kind:undefined;
const result=adaptiveCraterPlan(1,samples,hint);
process.stdout.write(JSON.stringify(result));
'''
    result = subprocess.run(['node', '--input-type=module', '--eval', script, json.dumps(spec)],
                            cwd=ROOT / 'addon', text=True, capture_output=True, timeout=20)
    require(result.returncode == 0, 'No se obtuvo el plan puro del candidato: ' + result.stderr[-2000:])
    plan = json.loads(result.stdout)
    center = spec['originY'] + plan.get('centerOffsetY', 0)
    cells = []
    for cell in plan['cells']:
        p = cell['p']
        point = (p['x'], center + p['y'], p['z'])
        require(all(isinstance(v, int) for v in point), 'Coordenada no entera en plan')
        require(-17 <= point[0] <= 16 and Y0 <= point[1] <= Y1 and -17 <= point[2] <= 16,
                'Plan fuera del volumen comparado')
        cells.append({**cell, 'absolute': point, 'before': fixture_value(kind, point)})
    require(len({c['absolute'] for c in cells}) == len(cells), 'Dos escrituras planificadas en la misma celda')
    require(sum(c['after']['type'] == 'warland_meteor:core' for c in cells) == 24, 'Plan sin24 núcleos')
    for cell in cells:
        target = cleanup_target(cell)['type']
        expected = 'minecraft:' + kind if kind in ('water', 'lava') else 'minecraft:air'
        require(target == expected, 'Destino de limpieza reconstruye suelo o deja una burbuja/otro material')
    ground = [c for c in cells if c['before']['type'] == 'minecraft:stone']
    require(ground, 'El plan no modifica suelo real de esta fixture')
    for cell in ground:
        x, y, z = cell['absolute']
        require(1 <= fixture_floor(kind, x) - y <= 3, 'Excavación supera3 bloques bajo la altura local')
        require((x + .5) ** 2 + (z + .5) ** 2 < 7 ** 2, 'Excavación fuera de radio7')
    witnesses = [c for c in cells if c['kind'] == 'excavate' and c['before']['type'] == 'minecraft:stone']
    require(witnesses, 'Falta una celda de excavación observable fuera del cuerpo')
    return {'cells': cells, 'witnesses': witnesses, 'center_y': center,
            'sha256': hashlib.sha256(module.read_bytes()).hexdigest()}


class AdaptiveCraterSuite(OpenTerrainSuite):
    def save(self):
        (self.evidence / 'bds_adaptive_crater_resultados.json').write_text(json.dumps({
            'version': self.version, 'world': 'Venue Smoke', 'endpoint': '127.0.0.1:19192',
            'scope': 'BDS sin clientes; fixtures propias; no acredita Player ni percepción',
            'cases': self.records}, indent=2, ensure_ascii=False) + '\n')

    def launch(self, name):
        self.server = CraterServer(self.evidence, self.version, name)
        self.server.trace = self.evidence / 'bds_adaptive_crater_comandos.jsonl'
        self.server.start_ready()

    def configure(self):
        super().configure()
        self.server.custom('warland_venue:ajuste adaptiveCrater true', 'Ajuste adaptiveCrater: ON.', 10)

    def begin(self):
        start = super().begin()
        self.current['phase_timings'] = phase_timings(self.server.text()[start:])
        return start

    def fixture(self, material='slope'):
        super().fixture(material if material in ('water', 'lava') else 'stone')
        s = self.server
        if material == 'cliff':
            for low in range(200, Y1 + 1, 16):
                s.fill(-17, low, -17, 16, min(low + 15, Y1), 16, 'air')
            s.fill(-17, 200, -17, 0, 219, 16, 'stone')
            s.fill(1, 200, -17, 16, 207, 16, 'stone')
            s.copy_region(REF_X)
        self.plan = load_plan(material)
        self.current['fixture_kind'] = material
        self.current['plan'] = {'cells': len(self.plan['cells']), 'ground_cells': sum(
            c['before']['type'] == 'minecraft:stone' for c in self.plan['cells']),
            'center_y': self.plan['center_y'], 'planner_sha256': self.plan['sha256']}
        # Metadatos concretos para revisar la máscara usada por el oráculo.
        (self.evidence / f'bds_adaptive_crater_plan_{self.current["case"]}.json').write_text(
            json.dumps(self.plan['cells'], indent=2, ensure_ascii=False) + '\n')
        self.witness = self.plan['witnesses'][0]['absolute']
        self.block(self.witness, 'stone')

    def block(self, point, kind):
        x, y, z = point
        return self.server.native(f'testforblock {x} {y} {z} {kind}', 'Successfully found')

    def matches_block(self, point, kind):
        x, y, z = point
        mismatch = rf'The block at {x},\s*{y},\s*{z} is .+ \(expected: .+\)\.'
        text = self.server.native(f'testforblock {x} {y} {z} {kind}',
                                  'Successfully found|' + mismatch, (mismatch,))
        return bool(re.search('Successfully found', text, re.I))

    def excavated_witness(self, fluid=None):
        if fluid:
            require(self.matches_block(self.witness, fluid) or self.matches_block(self.witness, 'flowing_' + fluid),
                    'La celda de lecho excavada no contiene el líquido del entorno')
        else:
            self.block(self.witness, 'air')
        self.current['native_excavation_witness'] = {'position': list(self.witness),
                                                    'before': 'stone', 'after': fluid or 'air'}

    def sealed(self, start):
        s = self.server
        s.wait(': sealed', start, 100)
        s.no_visual()
        self.current['cores'] = s.count_core()
        self.current['closed_cores'] = s.count_core(closed=True)

    def compare_final(self, fluid=None, rollback=False):
        s = self.server
        s.copy_region(COPY_X)
        if not rollback:
            targets = {c['absolute']: cleanup_target(c) for c in self.plan['cells']}
            for x, y, z, ey, target in column_runs(targets):
                q = x + REF_X + 17
                s.fill(q, y, z, q, ey, z, target['type'], state_suffix(target))
            self.current['expected_cleanup_runs'] = len(column_runs(targets))
        if fluid:
            s.normalize_copy_liquid(REF_X, fluid)
            s.normalize_copy_liquid(COPY_X, fluid)
        # Todo el volumen: fuera de las celdas exactas del plan la referencia
        # conserva el terreno original. No normaliza aire ni piedra como líquido.
        s.compare_region(REF_X, COPY_X)
        self.current['whole_volume_matches'] = 'Original' if rollback else 'Original más destinos exactos de limpieza del plan'
        self.current['fluid_comparison'] = 'Solo estados del mismo líquido normalizados en copias' if fluid else 'Exacta, sin normalización'

    def completed(self, kind):
        self.fixture(kind)
        fluid = kind if kind in ('water', 'lava') else None
        start = self.begin()
        self.sealed(start)
        self.excavated_witness(fluid)
        self.cleanup()
        self.server.count_core(expected=0)
        self.excavated_witness(fluid)
        self.compare_final(fluid)
        self.current['crater_remains_after_cleanup'] = True

    def slope(self):
        self.completed('slope')

    def cliff(self):
        self.completed('cliff')

    def cycle(self, kind):
        self.completed(kind)

    def container(self):
        self.fixture('slope')
        # Candidato en excavación nueva y apartado del cuerpo y su halo.
        body = [c['absolute'] for c in self.plan['cells'] if c['kind'] == 'meteor']
        options = [c['absolute'] for c in self.plan['witnesses'] if
                   all(sum(abs(a - b) for a, b in zip(c['absolute'], p)) > 1 for p in body)]
        require(options, 'El planner no deja una celda excavable separada del cuerpo para el cofre')
        position = options[len(options) // 2]
        self.put_container('chest', position)
        self.calibrate_inventory('chest', position)
        s = self.server
        start = s.send('warland_venue:iniciar')
        s.wait('No se puede crear el cráter', start, 100)
        s.custom('warland_venue:estado', 'Sin evento activo.', 10)
        require(not re.search(r': (falling|building|sealed)', s.text()[start:]), 'Contenedor rechazado después de empezar')
        self.compare_cell(position)
        s.compare_region()
        s.no_visual()
        self.current['protected_container'] = {'position': list(position), 'item': 'diamond', 'amount': 7,
                                                'outside_body_and_halo': True, 'no_writes': True}

    def partial(self, kind):
        self.fixture(kind)
        s = self.server
        start = self.begin()
        s.wait(': building', start, 100)
        deadline = time.monotonic() + 20
        while True:
            changed = (self.matches_block(self.witness, kind) or self.matches_block(self.witness, 'flowing_' + kind)) if kind in ('water', 'lava') else self.matches_block(self.witness, 'air')
            if changed:
                break
            require(': sealed' not in s.text()[start:], 'No se observó excavación antes de sealed')
            require(time.monotonic() < deadline, 'No se observó una escritura real de excavación')
            time.sleep(.05)
        status = s.custom('warland_venue:estado', r'Construcción: \d+/\d+', 10)
        done, total = map(int, re.search(r'Construcción: (\d+)/(\d+)', status).groups())
        require(0 < done < total and ': building' in status, 'Se perdió la ventana de construcción parcial')
        self.current['cursor_before_recovery'] = [done, total]
        self.current['excavation_before_recovery'] = list(self.witness)
        return start

    def cancel(self):
        self.partial('slope')
        self.cleanup(rollback=True)
        self.server.count_core(expected=0)
        self.compare_final(rollback=True)

    def restart(self):
        # Lecho ya excavado e inundado: la recarga debe recuperar también piedra.
        start = self.partial('water')
        s = self.server
        s.stop()
        s.clean_log()
        require(': sealed' not in s.text()[start:], 'El servidor selló antes de detenerse; no acreditar rollback')
        self.launch('bds_adaptive_crater_reinicio.log')
        s = self.server
        self.current['logs'].append(s.path.name)
        s.wait('Terreno previo recuperado', timeout=100)
        s.custom('warland_venue:estado', 'Sin evento activo.', 10)
        s.no_visual()
        s.count_core(expected=0)
        require(not re.search(r': (falling|building|sealed)', s.text()), 'Recarga repitió construcción/impacto')
        self.block(self.witness, 'stone')
        self.compare_final('water', rollback=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cases', default=','.join(CASES))
    selected = parser.parse_args().cases.split(',')
    require(selected and len(set(selected)) == len(selected) and all(k in CASES for k in selected), 'Casos inválidos')
    version = json.loads((ROOT / 'addon/package.json').read_text())['version']
    isolation_guard(version)
    evidence = ROOT / 'evidencias' / version
    evidence.mkdir(parents=True, exist_ok=True)
    (evidence / 'bds_adaptive_crater_comandos.jsonl').write_text('')
    suite = AdaptiveCraterSuite(evidence, version)
    try:
        suite.launch('bds_adaptive_crater.log')
        suite.configure()
        for kind in selected:
            suite.run_case(kind)
    finally:
        s = suite.server
        if s:
            try:
                if s.p.poll() is None and suite.owns_area:
                    s.native('tickingarea remove ' + AREA, 'Removed|removed')
            finally:
                s.stop()
        suite.save()


if __name__ == '__main__':
    main()
