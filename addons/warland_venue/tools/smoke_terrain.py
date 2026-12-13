"""Terreno 0.1.5: ensayo destructivo SOLO en Venue Smoke, 127.0.0.1:19192.

El coordinador debe compilar/copiar el candidato antes de ejecutar este archivo.
No importa otros harness, prepara packs, cambia server.properties ni toca Sports.
Importarlo no arranca BDS. Ejecutar: python tools/smoke_terrain.py
Selección opcional: --cases stone,sand,water,lava,chest,cancel,restart

Las fixtures y copias de comparación pertenecen al mundo aislado. No hay Player
de prueba: estos casos NO acreditan cámara, daño, inventario, muerte ni percepción.
Comandos nativos usados: clone (filtered), fill y testforblocks (all), documentados
en learn.microsoft.com/en-us/minecraft/creator/commands/commands/.
"""
from pathlib import Path
import argparse
import datetime
import json
import os
import re
import socket
import subprocess
import time

ROOT = Path(__file__).resolve().parents[2]
SERVER = ROOT / 'servidor_local'
AREA = 'venue_terrain_fixture'
KINDS = ('stone', 'sand', 'water', 'lava', 'chest', 'cancel', 'restart')
Y0, Y1 = 188, 235
# 34*16*34=18496: cada comando queda por debajo de 32768 bloques.
SLABS = [(y, min(y + 15, Y1)) for y in range(Y0, Y1 + 1, 16)]
REF_X, COPY_X = 64, 112
ABSENT = r'No targets matched selector'
NO_FILL = r'No blocks (?:were )?filled|0 blocks filled'
NO_CLONE = r'No blocks (?:were )?cloned|0 blocks cloned'
ERROR = re.compile(r'\bERROR\]|\[error\]', re.I)


def require(condition, message):
    if not condition:
        raise AssertionError(message)


def properties():
    return dict(line.strip().split('=', 1) for line in
                (SERVER / 'server.properties').read_text().splitlines()
                if '=' in line and not line.lstrip().startswith('#'))


def isolation_guard(version):
    """Solo lectura. Rechaza otro mundo, enlaces externos y BDS ya iniciado."""
    require(SERVER.resolve() == SERVER, 'servidor_local no puede apuntar a otro directorio')
    p = properties()
    for key, value in {'level-name': 'Venue Smoke', 'server-ip': '127.0.0.1',
                       'server-port': '19192', 'server-portv6': '19193',
                       'enable-lan-visibility': 'false', 'allow-cheats': 'true'}.items():
        require(p.get(key) == value, f'Aislamiento incorrecto: {key}')
    require(not (SERVER / 'worlds/Warland Sports Pruebas').exists(), 'Mundo compartido presente')
    require((SERVER / 'worlds/Venue Smoke').resolve().is_relative_to(SERVER), 'Mundo enlazado fuera del aislamiento')
    for kind in ('behavior_packs', 'resource_packs'):
        pack = SERVER / kind / 'venue'
        require(pack.resolve().is_relative_to(SERVER), f'{kind} enlazado fuera del aislamiento')
        header = json.loads((pack / 'manifest.json').read_text())['header']
        require('.'.join(map(str, header['version'])) == version, f'{kind} no corresponde al candidato {version}')
    # No disputar el lock del mundo con smoke_run.py u otro harness.
    for proc in Path('/proc').glob('[0-9]*'):
        try:
            argv = (proc / 'cmdline').read_bytes().split(b'\0')
            if argv and Path(os.fsdecode(argv[0])).name == 'bedrock_server':
                require((proc / 'cwd').resolve() != SERVER, 'Ya hay un BDS usando servidor_local')
        except (FileNotFoundError, PermissionError, ProcessLookupError):
            continue
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as probe:
        probe.bind(('127.0.0.1', 19192))


class Server:
    def __init__(self, evidence, version, name):
        isolation_guard(version)
        self.path = evidence / name
        self.trace = evidence / 'bds_terrain_comandos.jsonl'
        self.version = version
        self.serial = 0
        self.allowed_errors = set()
        self.output = self.path.open('w')
        env = os.environ.copy()
        env['LD_LIBRARY_PATH'] = str(SERVER)
        try:
            self.p = subprocess.Popen([str(SERVER / 'bedrock_server')], cwd=SERVER,
                                      env=env, stdin=subprocess.PIPE, stdout=self.output,
                                      stderr=subprocess.STDOUT, text=True)
        except BaseException:
            self.output.close()
            raise

    def text(self):
        return self.path.read_text(errors='replace')

    def send(self, command):
        require(self.p.poll() is None, 'BDS terminó antes del comando')
        start = len(self.text())
        with self.trace.open('a') as trace:
            trace.write(json.dumps({'at': datetime.datetime.now().astimezone().isoformat(),
                                    'log': self.path.name, 'command': command}, ensure_ascii=False) + '\n')
        self.p.stdin.write(command + '\n')
        self.p.stdin.flush()
        return start

    def wait(self, pattern, since=0, timeout=90):
        deadline = time.monotonic() + timeout
        rx = re.compile(pattern, re.I)
        while time.monotonic() < deadline:
            text = self.text()[since:]
            if rx.search(text):
                return text
            require(self.p.poll() is None, f'BDS terminó esperando {pattern}')
            if ': conflict' in text or 'Recuperación requerida' in text:
                raise AssertionError('Evento en conflicto: ' + text[-1800:])
            time.sleep(.02)
        raise AssertionError(f'Falta en log: {pattern}\n{self.text()[since:][-2400:]}')

    def native(self, command, expected, allowed=()):
        """Un único comando nativo pendiente; esperar su respuesta desde el offset propio."""
        self.serial += 1
        start = self.send(command)
        text = self.wait(expected, start, 20)
        require(re.search(expected, text, re.I), f'{command}: respuesta inesperada\n{text}')
        for line in text.splitlines():
            if ERROR.search(line) and any(re.search(p, line, re.I) for p in allowed):
                self.allowed_errors.add(line)
        self.clean_log()
        return text

    def custom(self, command, expected, timeout=90):
        start = self.send(command)
        return self.wait(expected, start, timeout)

    def clean_log(self):
        errors = [line for line in self.text().splitlines()
                  if ERROR.search(line) and line not in self.allowed_errors]
        require(not errors, '\n'.join(errors[-12:]))

    def start_ready(self):
        self.wait(re.escape('[Venue] ' + self.version + ' laboratorio cargado'), timeout=30)
        self.native('testfor @a', ABSENT, (ABSENT,))

    def stop(self):
        try:
            if self.p.poll() is None:
                self.send('stop')
                self.p.wait(timeout=45)
        finally:
            self.output.close()

    def fill(self, x0, y0, z0, x1, y1, z1, block, suffix=''):
        return self.native(f'fill {x0} {y0} {z0} {x1} {y1} {z1} {block}{suffix}',
                           r'\d+ blocks filled|' + NO_FILL, (NO_FILL,))

    def no_visual(self):
        for kind in ('falling_meteor', 'falling_meteor_v2'):
            self.native(f'testfor @e[type=warland_meteor:{kind}]', ABSENT, (ABSENT,))

    def copy_region(self, dest_x):
        # Orden ascendente: la arena copiada dispone ya de su soporte.
        for low, high in SLABS:
            self.native(f'clone -17 {low} -17 16 {high} 16 {dest_x} {low} -17 replace normal',
                        r'\d+ blocks cloned|cloned \d+ blocks')

    def compare_region(self, src_x=-17, dest_x=REF_X):
        for low, high in SLABS:
            self.native(f'testforblocks {src_x} {low} -17 {src_x + 33} {high} 16 {dest_x} {low} -17 all',
                        r'Successfully compared|\d+ blocks compared')

    def normalize_copy_liquid(self, dest_x, liquid):
        # SOLO copias de comparación: tolerar profundidad/flowing del mismo líquido,
        # como sameLiquid, sin normalizar ni escribir el terreno vivo bajo prueba.
        require(dest_x in (REF_X, COPY_X), 'Normalización fuera de las copias de prueba')
        for low, high in SLABS:
            for kind in (liquid, 'flowing_' + liquid):
                self.fill(dest_x, low, -17, dest_x + 33, high, 16,
                          liquid, f' [] replace minecraft:{kind}')

    def count_core(self, expected=24, closed=False):
        # Clonar SOLO núcleos evita que fluidos/arena del escenario se simulen
        # en una copia sin paredes. Nunca se mina ni modifica el núcleo real.
        self.fill(COPY_X, Y0, -9, COPY_X + 17, Y1, 8, 'air')
        states = ' ["warland_meteor:open"=false]' if closed else ''
        command = f'clone -9 {Y0} -9 8 {Y1} 8 {COPY_X} {Y0} -9 filtered normal warland_meteor:core{states}'
        text = self.native(command, r'\d+ blocks cloned|cloned \d+ blocks|' + NO_CLONE, (NO_CLONE,))
        match = re.search(r'(\d+) blocks cloned|cloned (\d+) blocks', text, re.I)
        count = int(next(group for group in match.groups() if group is not None)) if match else 0
        require(count == expected, f'Núcleos {"cerrados" if closed else "totales"}: {count}, esperado {expected}')
        self.fill(COPY_X, Y0, -9, COPY_X + 17, Y1, 8, 'air')
        return count


class Suite:
    def __init__(self, evidence, version):
        self.evidence, self.version = evidence, version
        self.server = None
        self.records = []
        self.current = None
        self.owns_area = False

    def save(self):
        (self.evidence / 'bds_terrain_resultados.json').write_text(json.dumps({
            'version': self.version, 'world': 'Venue Smoke', 'endpoint': '127.0.0.1:19192',
            'scope': 'Automático BDS sin clientes; no valida percepción, Player ni inventario',
            'cases': self.records,
        }, indent=2, ensure_ascii=False) + '\n')

    def launch(self, name):
        self.server = Server(self.evidence, self.version, name)
        self.server.start_ready()

    def configure(self):
        s = self.server
        # No borrar ni recuperar ciegamente una ejecución anterior fallida.
        s.custom('warland_venue:estado', 'Sin evento activo.', 15)
        for flag in ('enabled', 'crater', 'reduced', 'diagnostics', 'adaptiveTerrain'):
            s.custom(f'warland_venue:ajuste {flag} true', re.escape(f'Ajuste {flag}: ON.'), 10)
        s.custom('warland_venue:parcela 0 220 0', 'Parcela de laboratorio fijada: 0, 220, 0', 10)
        listing = s.native('tickingarea list', r'Ticking|ticking|areas', (r'No ticking areas',))
        require(AREA not in listing, f'Existe {AREA}: revisar ejecución previa antes de reutilizarla')
        s.native(f'tickingarea add -32 0 -32 159 0 31 {AREA} true', r'Added ticking area|added.*ticking', ())
        self.owns_area = True
        time.sleep(.5)

    def fixture(self, material='stone'):
        s = self.server
        s.custom('warland_venue:estado', 'Sin evento activo.', 10)
        s.native('testfor @a', ABSENT, (ABSENT,))
        s.no_visual()
        # Quitar las fixtures anteriores, siempre en el mundo falso y sin evento.
        for x in (-17, REF_X, COPY_X):
            for y in range(Y0, 320, 16):
                s.fill(x, y, -17, x + 33, min(y + 15, 319), 16, 'air')
        for kind in ('item', 'xp_orb', 'falling_block'):
            s.native(f'kill @e[type={kind},x=-17,y=180,z=-17,dx=34,dy=140,dz=34]',
                     r'Killed|' + ABSENT, (ABSENT,))
        s.fill(-17, Y0, -17, 16, 199, 16, 'stone')
        if material in ('water', 'lava'):
            for x in (-17, 16):
                s.fill(x, 200, -17, x, 232, 16, 'stone')
            for z in (-17, 16):
                s.fill(-16, 200, z, 15, 232, z, 'stone')
            s.fill(-16, 200, -16, 15, 230, 15, material)
        else:
            for x in range(-17, 17):
                s.fill(x, 200, -17, x, 219 + x // 4, 16, material)
        time.sleep(.5)
        s.native('testforblock 0 199 0 stone', 'Successfully found')
        if material in ('water', 'lava'):
            for y in (200, 220, 230):
                s.native(f'testforblock 0 {y} 0 {material}', 'Successfully found')
        else:
            for x in (-9, 0, 8):
                surface = 220 + x // 4
                s.native(f'testforblock {x} {surface - 1} 0 {material}', 'Successfully found')
                s.native(f'testforblock {x} {surface} 0 air', 'Successfully found')
        s.copy_region(REF_X)
        self.current['fixture'] = {'material': material, 'surface': '220+floor(x/4)' if material not in ('water', 'lava') else 231,
                                   'bed_top': 199 if material in ('water', 'lava') else None,
                                   'liquid_depth': 31 if material in ('water', 'lava') else 0}

    def begin(self):
        s = self.server
        start = s.send('warland_venue:iniciar')
        s.wait(r': falling', start, 100)
        s.native('testfor @e[type=warland_meteor:falling_meteor_v2,x=-32,y=260,z=-32,dx=64,dy=59,dz=64]', 'Found')
        self.current['visual_above_260'] = True
        return start

    def sealed(self, start, center_y):
        s = self.server
        s.wait(r': sealed', start, 60)
        s.no_visual()
        self.current['cores'] = s.count_core()
        self.current['closed_cores'] = s.count_core(closed=True)
        s.native(f'testforblock 0 {center_y - 1} 0 warland_meteor:core ["warland_meteor:open"=false]', 'Successfully found')

    def cleanup(self, rollback=False):
        s = self.server
        s.custom('warland_venue:cancelar', 'Terreno previo recuperado' if rollback else 'Limpieza terminada', 60)
        s.custom('warland_venue:estado', 'Sin evento activo.', 10)
        s.no_visual()

    def cycle(self, material):
        self.fixture(material)
        fluid = material in ('water', 'lava')
        start = self.begin()
        self.sealed(start, 200 if fluid else 220)
        if fluid:
            # Columna líquida sobre el cuerpo: no construir una isla ni vaciar agua.
            self.server.native(f'testforblock 0 220 0 {material}', 'Successfully found')
            self.server.native(f'testforblock 0 230 0 {material}', 'Successfully found')
        if material == 'sand':
            self.server.native('testfor @e[type=falling_block,x=-17,y=180,z=-17,dx=34,dy=70,dz=34]', ABSENT, (ABSENT,))
        self.cleanup()
        self.server.count_core(expected=0)
        if fluid:
            self.server.copy_region(COPY_X)
            self.server.normalize_copy_liquid(REF_X, material)
            self.server.normalize_copy_liquid(COPY_X, material)
            self.server.compare_region(REF_X, COPY_X)
            self.current['restoration'] = 'Volumen completo: lecho y líquido originales; estados flowing/profundidad normalizados SOLO en copias'
        else:
            # Limpieza normal deja el cráter seco. Rollback exacto se comprueba aparte.
            self.server.native('testforblock 0 219 0 air', 'Successfully found')
            self.server.native('testforblock 0 199 0 stone', 'Successfully found')
            self.current['restoration'] = 'Núcleos retirados, cráter conservado y base fuera de excavación intacta'

    def chest(self):
        self.fixture()
        s = self.server
        s.native('setblock 2 219 2 chest', 'Block placed')
        s.copy_region(REF_X)
        start = s.send('warland_venue:iniciar')
        s.wait('No se puede crear el cráter', start, 100)
        s.custom('warland_venue:estado', 'Sin evento activo.', 10)
        require(not re.search(r': (falling|building|sealed)', s.text()[start:]), 'El rechazo avanzó a caída/escritura')
        s.compare_region()
        s.native('testforblock 2 219 2 chest', 'Successfully found')
        s.no_visual()
        self.current['restoration'] = 'Reserva completa idéntica; cofre rechazado antes de caída y construcción'

    def cancel(self):
        self.fixture()
        s = self.server
        start = self.begin()
        s.wait(r': building', start, 60)
        time.sleep(.2)
        status = s.custom('warland_venue:estado', r'Construcción: \d+/\d+', 10)
        progress = re.search(r'Construcción: (\d+)/(\d+)', status)
        done, total = map(int, progress.groups())
        require(0 < done < total and ': building' in status, 'Cancelación no capturada durante escrituras parciales')
        self.current['cursor_at_cancel'] = [done, total]
        self.cleanup(rollback=True)
        s.compare_region()
        self.current['restoration'] = 'Todo el volumen coincide con la instantánea anterior a la construcción parcial'

    def restart(self):
        self.fixture()
        s = self.server
        start = self.begin()
        s.wait(r': relevo visual; celdas confirmadas', start, 70)
        s.stop()
        s.clean_log()
        require(': sealed' not in s.text()[start:], 'Se perdió la ventana de handoff antes del stop; no acreditar esta prueba')
        self.launch('bds_terrain_reinicio.log')
        self.server.wait('Terreno previo recuperado', timeout=60)
        self.server.custom('warland_venue:estado', 'Sin evento activo.', 10)
        self.server.no_visual()
        self.server.compare_region()
        require(not re.search(r': (falling|building|sealed)', self.server.text()), 'La recarga repitió caída o construcción')
        self.current['logs'].append(self.server.path.name)
        self.current['restoration'] = 'Reinicio durante handoff: rollback íntegro sin repetir caída, escritura ni sellado'

    def run_case(self, kind):
        record = {'case': kind, 'result': 'En curso', 'logs': [self.server.path.name]}
        self.records.append(record)
        self.current = record
        started = time.monotonic()
        self.save()
        try:
            if kind in ('stone', 'sand', 'water', 'lava'):
                self.cycle(kind)
            else:
                getattr(self, kind)()
            self.server.clean_log()
            record['result'] = 'Pasa automático BDS; sin clientes'
        except BaseException as error:
            record['result'] = 'Falla'
            record['error'] = str(error)
            raise
        finally:
            record['seconds'] = round(time.monotonic() - started, 2)
            self.save()
            print(f'{kind}: {record["result"]}', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cases', default=','.join(KINDS), help='Casos separados por coma; se detiene al primer fallo')
    args = parser.parse_args()
    selected = args.cases.split(',')
    require(bool(selected) and len(set(selected)) == len(selected) and all(k in KINDS for k in selected), 'Selección de casos inválida')
    version = json.loads((ROOT / 'addon/package.json').read_text())['version']
    isolation_guard(version)
    evidence = ROOT / 'evidencias' / version
    evidence.mkdir(parents=True, exist_ok=True)
    (evidence / 'bds_terrain_comandos.jsonl').write_text('')
    suite = Suite(evidence, version)
    try:
        suite.launch('bds_terrain.log')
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
