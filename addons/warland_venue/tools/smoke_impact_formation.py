"""0.1.9: formación durante caída; SOLO mundo propio Venue Smoke aislado.

Root compila/copia/ejecuta. Importar este archivo no inicia BDS ni escribe nada.
Hereda las siete regresiones de cráter sin modificar sus harness; añade árbol alto
y cancelación/reinicio tras observar una escritura real todavía en falling.
No acredita cámara, percepción, Player ni durabilidad ante corte eléctrico.
"""
import argparse
from datetime import datetime
from pathlib import Path
import hashlib
import json
import re
import subprocess
import time

from smoke_terrain import ROOT, SERVER, AREA, REF_X, COPY_X, Y0, Y1, require, isolation_guard
from smoke_open_terrain import OpenTerrainSuite
from smoke_adaptive_crater import (AdaptiveCraterSuite, CraterServer, AIR, fixture_floor,
                                  fixture_value, column_runs, state_suffix, phase_timings)

CASES = ('slope', 'cliff', 'water', 'lava', 'container', 'cancel', 'restart',
         'cancel_falling', 'restart_falling', 'high_tree')
TREE_KIND = 'high_tree'
EXTERNAL_LOG = (8, 222, 8)
LEAF = {'type': 'minecraft:oak_leaves', 'states': {'persistent_bit': False, 'update_bit': False}}
LOG = {'type': 'minecraft:oak_log', 'states': {'pillar_axis': 'y'}}


def fixture_objects(kind):
    if kind != TREE_KIND:
        return {}
    values = {(x, y, z): LEAF for x in range(-1, 2) for y in range(233, 236) for z in range(-1, 2)}
    values.update({(0, y, 0): LOG for y in range(220, 236)})
    values[EXTERNAL_LOG] = LOG
    return values


def formation_cleanup_target(cell):
    if cell['kind'] in ('excavate', 'decoration'):
        return cell['after']
    return cell['before'] if cell.get('restoreOnCleanup') else cell.get('cleanupTarget', AIR)


def load_plan(kind):
    """Ejecutar SOLO composición pura instalada: segunda sonda explícita, sin build."""
    scripts = SERVER / 'behavior_packs/venue/scripts'
    names = ('ImpactScenePlan', 'AdaptiveCraterPlan', 'RoundedBodyPlan', 'CanopyPlan',
             'CrystalRimPlan', 'ImpactFormation', 'CraterSurvey', 'PresentationPlan')
    modules = {name: scripts / ('events/meteor/' + name + '.js') for name in names}
    require(modules['ImpactScenePlan'].is_file(), 'Falta ImpactScenePlan.js; root debe copiar el candidato0.1.9')
    objects = fixture_objects(kind)
    spec = {'kind': kind, 'originY': 200 if kind in ('water', 'lava') else 220,
            'scene': modules['ImpactScenePlan'].as_uri(), 'survey': modules['CraterSurvey'].as_uri(),
            'formation': modules['ImpactFormation'].as_uri(), 'presentation': modules['PresentationPlan'].as_uri(),
            'objects': {','.join(map(str, p)): v for p, v in objects.items()}}
    script = r'''
const spec=JSON.parse(process.argv[1]);
const {prepareImpactScene,finishImpactScene}=await import(spec.scene);
const {craterSurveyCells}=await import(spec.survey);
const {formationOrder,formationContactTick}=await import(spec.formation);
const {impactTick}=await import(spec.presentation);
const valueAt=p=>{
 const y=p.y+spec.originY,key=`${p.x},${y},${p.z}`;
 if(spec.objects[key])return spec.objects[key];
 const wet=spec.kind==='water'||spec.kind==='lava';
 const floor=wet?200:spec.kind==='cliff'?(p.x<=0?220:208):220+Math.floor(p.x/4);
 return y>=188&&y<floor?{type:'minecraft:stone',states:{}}:
  wet&&y>=200&&y<=230?{type:'minecraft:'+spec.kind,states:{liquid_depth:0}}:{type:'minecraft:air',states:{}};
};
const samples=new Map();for(const p of craterSurveyCells())samples.set(`${p.x},${p.y},${p.z}`,valueAt(p));
const hint=spec.kind==='water'||spec.kind==='lava'?spec.kind:undefined;
const prepared=prepareImpactScene(1,samples,hint);
for(const p of prepared.extra)samples.set(`${p.x},${p.y},${p.z}`,valueAt(p));
const result=finishImpactScene(prepared.terrain,samples);
const center=spec.originY+result.centerOffsetY;
const variant={impactV3:true,sceneWarmupTicks:40,visualOffsetY:6,
 fallHeight:Math.min(Math.max(120,(hint?231:center)-center+80),320-center-12)};
const cells=formationOrder(result.cells,variant).map(c=>({...c,contact_tick:formationContactTick(c,variant)}));
process.stdout.write(JSON.stringify({...result,cells,extra_reads:prepared.extra.length,variant,impact_tick:impactTick(variant)}));
'''
    result = subprocess.run(['node', '--input-type=module', '--eval', script, json.dumps(spec)],
                            cwd=ROOT / 'addon', text=True, capture_output=True, timeout=20)
    require(result.returncode == 0, 'No se obtuvo la composición pura: ' + result.stderr[-2000:])
    plan = json.loads(result.stdout)
    center = spec['originY'] + plan['centerOffsetY']
    cells = []
    for cell in plan['cells']:
        p = cell['p']
        point = (p['x'], center + p['y'], p['z'])
        require(all(isinstance(v, int) for v in point), 'Coordenada no entera')
        require(-17 <= point[0] <= 16 and Y0 <= point[1] <= Y1 and -17 <= point[2] <= 16,
                'La fixture debe ampliar su volumen de comparación antes de probar este plan')
        before = objects.get(point, fixture_value(kind, point))
        cells.append({**cell, 'absolute': point, 'before': before})
    require(len({c['absolute'] for c in cells}) == len(cells), 'Dos destinos para una coordenada')
    require(sum(c['after']['type'] == 'warland_meteor:core' for c in cells) == 24, 'Plan sin24 núcleos')
    ground = [c for c in cells if c['before']['type'] == 'minecraft:stone']
    require(ground, 'No hay suelo real modificado')
    for cell in ground:
        x, y, z = cell['absolute']
        # El borde sustituye la primera superficie que queda tras cortar hasta3.
        limit = 4 if cell['kind'] == 'decoration' else 3
        require(1 <= fixture_floor(kind, x) - y <= limit, 'Profundidad fuera del contrato de cráter/borde')
        require((x + .5) ** 2 + (z + .5) ** 2 < 7 ** 2, 'Suelo alterado fuera de radio7')
    for cell in cells:
        target = formation_cleanup_target(cell)['type']
        if cell['kind'] == 'decoration':
            require(target.startswith('minecraft:') and target not in
                    ('minecraft:air', 'minecraft:lava', 'minecraft:magma', 'minecraft:fire'), 'Borde inseguro/no vanilla')
        else:
            expected = 'minecraft:' + kind if kind in ('water', 'lava') else 'minecraft:air'
            require(target == expected, 'Limpieza reconstruye obstáculo o deja aire dentro del líquido')
    witnesses = [c for c in cells if c['kind'] == 'excavate' and c['before']['type'] == 'minecraft:stone']
    require(witnesses, 'Falta excavación nativa observable fuera del cuerpo')
    return {'cells': cells, 'witnesses': witnesses, 'center_y': center, 'variant': plan['variant'],
            'impact_tick': plan['impact_tick'], 'extra_reads': plan['extra_reads'],
            'module_sha256': {name: hashlib.sha256(p.read_bytes()).hexdigest()
                              for name, p in modules.items() if p.is_file()}}


def all_phase_timings(log):
    result = phase_timings(log)
    phases = {}
    for wall, millis, event, phase in re.findall(
            r'\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}):(\d{3})[^\]]*\]'
            r'[^\r\n]*\[Venue diagnóstico\] (meteor_\d+): (survey|ready|falling|building|sealed)\b', log):
        if event == result.get('event'):
            phases.setdefault(phase, datetime.strptime(f'{wall}.{millis}', '%Y-%m-%d %H:%M:%S.%f'))
    for first, last in (('falling', 'building'), ('building', 'sealed'), ('falling', 'sealed')):
        if first in phases and last in phases:
            result[first + '_to_' + last + '_ms'] = round((phases[last] - phases[first]).total_seconds() * 1000)
    return result


class ImpactFormationSuite(AdaptiveCraterSuite):
    def save(self):
        (self.evidence / 'bds_impact_formation_resultados.json').write_text(json.dumps({
            'version': self.version, 'world': 'Venue Smoke', 'endpoint': '127.0.0.1:19192',
            'scope': 'BDS sin clientes; fixtures propias. Reinicio controlado, no corte eléctrico. No acredita cámara ni Player.',
            'harness_sha256': getattr(self, 'harness_hash', hashlib.sha256(Path(__file__).read_bytes()).hexdigest()),
            'cases': self.records}, indent=2, ensure_ascii=False) + '\n')

    def launch(self, name):
        self.server = CraterServer(self.evidence, self.version, name)
        self.server.trace = self.evidence / 'bds_impact_formation_comandos.jsonl'
        self.server.start_ready()

    def configure(self):
        super().configure()
        self.server.custom('warland:venue_ajuste formationV2 true', 'Ajuste formationV2: ON.', 10)

    def fixture(self, material='slope'):
        OpenTerrainSuite.fixture(self, material if material in ('water', 'lava') else 'stone')
        s = self.server
        if material == 'cliff':
            for low in range(200, Y1 + 1, 16):
                s.fill(-17, low, -17, 16, min(low + 15, Y1), 16, 'air')
            s.fill(-17, 200, -17, 0, 219, 16, 'stone')
            s.fill(1, 200, -17, 16, 207, 16, 'stone')
        if material == TREE_KIND:
            s.fill(-1, 233, -1, 1, 235, 1, 'oak_leaves', state_suffix(LEAF))
            s.fill(0, 220, 0, 0, 235, 0, 'oak_log', state_suffix(LOG))
            s.native('setblock 8 222 8 oak_log ["pillar_axis"="y"]', 'Block placed')
            self.block((0, 235, 0), 'oak_log')
            self.block((-1, 235, 0), 'oak_leaves ["persistent_bit"=false]')
        s.copy_region(REF_X)
        self.plan = load_plan(material)
        self.current['fixture_kind'] = material
        self.current['plan'] = {k: v for k, v in self.plan.items() if k not in ('cells', 'witnesses')}
        self.current['plan']['cells'] = len(self.plan['cells'])
        self.current['plan']['kinds'] = {k: sum(c['kind'] == k for c in self.plan['cells'])
                                         for k in ('excavate', 'meteor', 'decoration')}
        (self.evidence / f'bds_impact_formation_plan_{self.current["case"]}.json').write_text(
            json.dumps(self.plan['cells'], indent=2, ensure_ascii=False) + '\n')
        self.witness = self.plan['witnesses'][0]['absolute']
        self.block(self.witness, 'stone')
        if material == TREE_KIND:
            by_pos = {c['absolute']: c for c in self.plan['cells']}
            objects = fixture_objects(material)
            require(EXTERNAL_LOG not in by_pos, 'El plan alcanza el tronco exterior de control')
            require(all(p in by_pos and formation_cleanup_target(by_pos[p])['type'] == 'minecraft:air'
                        for p in objects if p != EXTERNAL_LOG), 'Copa de fixture fuera de la extensión final: revisar contrato')
            self.early_cell = by_pos[(0, 235, 0)]
            require(self.early_cell['after']['type'] == 'minecraft:air' and
                    self.early_cell['contact_tick'] < self.plan['impact_tick'], 'Tronco alto sin contacto previo al impacto')

    def begin(self):
        start = super().begin()
        self.event_start = start
        return start

    def sealed(self, start):
        super().sealed(start)
        self.current['phase_timings'] = all_phase_timings(self.server.text()[start:])
        # Comprobar borde real ya escrito, además de la comparación postlimpieza.
        rim = [c for c in self.plan['cells'] if c['kind'] == 'decoration']
        for cell in rim:
            self.block(cell['absolute'], cell['after']['type'] + state_suffix(cell['after']))
        self.current['native_rim_cells_checked'] = len(rim)

    def compare_final(self, fluid=None, rollback=False):
        s = self.server
        s.copy_region(COPY_X)
        if not rollback:
            targets = {c['absolute']: formation_cleanup_target(c) for c in self.plan['cells']}
            for x, y, z, ey, target in column_runs(targets):
                q = x + REF_X + 17
                s.fill(q, y, z, q, ey, z, target['type'], state_suffix(target))
            self.current['expected_cleanup_runs'] = len(column_runs(targets))
        elif self.current['fixture_kind'] == TREE_KIND:
            # Únicamente update_bit de hojas NATURALES originales en las dos copias.
            # Aire, especie ajena y persistent=true siguen provocando diferencia.
            for p, value in fixture_objects(TREE_KIND).items():
                if value['type'] != LEAF['type']:
                    continue
                for dest in (REF_X, COPY_X):
                    x, y, z = p
                    q = x + dest + 17
                    s.fill(q, y, z, q, y, z, 'oak_leaves', state_suffix(LEAF) +
                           ' replace oak_leaves ["persistent_bit"=false]')
            self.current['leaf_comparison'] = 'Solo update_bit normalizado en posiciones de hojas naturales originales, en copias; no normaliza ausencia'
        if fluid:
            s.normalize_copy_liquid(REF_X, fluid)
            s.normalize_copy_liquid(COPY_X, fluid)
        s.compare_region(REF_X, COPY_X)
        self.current['whole_volume_matches'] = 'Original tras rollback' if rollback else 'Original más destinos finales exactos; borde/cráter permanentes'
        self.current['fluid_comparison'] = 'Estados del mismo líquido, solo copias' if fluid else 'Sin normalización de líquidos'

    def falling_write(self):
        self.fixture(TREE_KIND)
        start = self.begin()
        s = self.server
        point = self.early_cell['absolute']
        deadline = time.monotonic() + 15
        while not self.matches_block(point, 'air'):
            require(not re.search(r': (building|sealed)', s.text()[start:]), 'No se observó el tronco retirado antes del impacto')
            require(time.monotonic() < deadline, 'No se observó una escritura real durante falling')
            time.sleep(.01)
        status = s.custom('warland_venue:estado', r'Construcción: \d+/\d+', 10)
        done, total = map(int, re.search(r'Construcción: (\d+)/(\d+)', status).groups())
        require(0 < done < total and ': falling' in status, 'Se perdió la ventana de falling con escritura confirmada')
        require(not re.search(r': (building|sealed)', s.text()[start:]), 'Se alcanzó impacto antes de pedir recuperación')
        self.current['native_falling_write'] = {'position': list(point), 'before': 'minecraft:oak_log',
            'after': 'minecraft:air', 'cursor': [done, total], 'status': status,
            'planned_contact_tick': self.early_cell['contact_tick'], 'planned_impact_tick': self.plan['impact_tick']}
        return start

    def cancel_falling(self):
        start = self.falling_write()
        self.cleanup(rollback=True)
        require(not re.search(r': (building|sealed)', self.server.text()[start:]), 'Hubo impacto antes de cancelar; no acreditar antes del impacto')
        self.server.count_core(expected=0)
        self.block((0, 235, 0), 'oak_log')
        self.compare_final(rollback=True)
        self.current['recovery_window'] = 'Estado falling observado después de escritura real; sin diagnóstico building/sealed antes de rollback'

    def restart_from(self, start, fluid=None, falling=False):
        previous = self.server
        previous.stop()
        previous.clean_log()
        forbidden = r': (building|sealed)' if falling else r': sealed'
        require(not re.search(forbidden, previous.text()[start:]), 'La parada perdió la ventana requerida')
        self.launch('bds_impact_formation_reinicio_' + self.current['case'] + '.log')
        s = self.server
        self.current['logs'].append(s.path.name)
        s.wait('Terreno previo recuperado', timeout=100)
        s.custom('warland_venue:estado', 'Sin evento activo.', 10)
        s.no_visual()
        s.count_core(expected=0)
        require(not re.search(r': (falling|building|sealed)', s.text()), 'La recarga repitió la presentación/construcción')
        self.block((0, 235, 0) if falling else self.witness, 'oak_log' if falling else 'stone')
        self.compare_final(fluid, rollback=True)
        self.current['restart_kind'] = 'Stop limpio del BDS; no prueba corte abrupto'

    def restart(self):
        self.restart_from(self.partial('water'), 'water')

    def restart_falling(self):
        self.restart_from(self.falling_write(), falling=True)

    def high_tree(self):
        start = self.falling_write()
        self.sealed(start)
        self.block((0, 235, 0), 'air')
        self.block(EXTERNAL_LOG, 'oak_log')
        self.excavated_witness()
        self.cleanup()
        self.server.count_core(expected=0)
        self.block((0, 235, 0), 'air')
        self.block(EXTERNAL_LOG, 'oak_log')
        self.compare_final()
        self.current['high_tree'] = 'Tronco220..235; copa natural233..235 conectada; retirada permanente; control exterior conservado'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cases', default=','.join(CASES))
    selected = parser.parse_args().cases.split(',')
    require(selected and len(set(selected)) == len(selected) and all(k in CASES for k in selected), 'Casos inválidos')
    version = json.loads((ROOT / 'addon/package.json').read_text())['version']
    isolation_guard(version)
    require((SERVER / 'behavior_packs/venue/scripts/events/meteor/ImpactScenePlan.js').is_file(), 'Falta candidato ScenePlan; no iniciar BDS')
    evidence = ROOT / 'evidencias' / version
    evidence.mkdir(parents=True, exist_ok=True)
    (evidence / 'bds_impact_formation_comandos.jsonl').write_text('')
    suite = ImpactFormationSuite(evidence, version)
    suite.harness_hash = hashlib.sha256(Path(__file__).read_bytes()).hexdigest()
    try:
        suite.launch('bds_impact_formation.log')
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
