"""0.1.7: inventarios, cancelación, reinicio y carga distante, solo Venue Smoke.

No prepara packs, no cambia configuración ni arranca al importar. Comparte las
guardas del runner existente. No acredita Player, cámara ni selección aleatoria.
"""
import argparse
import json
import re
import time
from smoke_terrain import ROOT, AREA, REF_X, Server, require, isolation_guard
from smoke_open_terrain import OpenTerrainSuite


class RecoverySuite(OpenTerrainSuite):
    def fixture(self, material='stone'):
        super().fixture(material)
        if self.current['case'] in ('cancel', 'restart'):
            self.server.fill(-2, 220, -2, 2, 227, 2, 'brick_block')
            self.server.copy_region(REF_X)
            self.current['obstacles'] = 'Masa de ladrillo dentro del futuro cuerpo; debe recuperarse antes de confirmar el impacto'

    def save(self):
        (self.evidence / 'bds_surface_recovery_resultados.json').write_text(json.dumps({
            'version': self.version, 'world': 'Venue Smoke', 'endpoint': '127.0.0.1:19192',
            'scope': 'BDS sin clientes; recuperación/inventario de bloque/carga fija distante, no Player',
            'cases': self.records}, indent=2, ensure_ascii=False) + '\n')

    def launch(self, name):
        if name == 'bds_terrain_reinicio.log':
            name = 'bds_surface_recovery_reinicio.log'
        self.server = Server(self.evidence, self.version, name)
        self.server.trace = self.evidence / 'bds_surface_recovery_comandos.jsonl'
        self.server.start_ready()

    def containers(self):
        for block in ('chest', 'barrel', 'undyed_shulker_box'):
            self.fixture()
            s = self.server
            position = (2, 220, 2)  # En la masa sobre suelo; fuera de la sonda central.
            self.put_container(block, position)
            self.calibrate_inventory(block, position)
            started = s.send('warland_venue:iniciar')
            s.wait('No se puede crear el cráter', started, 100)
            s.custom('warland_venue:estado', 'Sin evento activo.', 10)
            require(not re.search(r': (falling|building|sealed)', s.text()[started:]), 'Avanzó pese al contenedor')
            self.compare_cell(position); s.compare_region(); s.no_visual()
        self.current['assertions'] = ['Cofre, barril y shulker llenos rechazados antes de caída/escrituras',
                                     'Siete diamantes preservados con control negativo 7→8→7']

    def remote(self):
        s = self.server
        s.custom('warland_venue:estado', 'Sin evento activo.', 10)
        # Parcela de altura conocida: el mundo aislado puede tener suelo demasiado bajo.
        # Retirar esta carga antes de pedir el impacto; solo el addon cargará la escena.
        area = 'venue_remote_fixture'
        listing = s.native('tickingarea list', r'Ticking|ticking|areas', (r'No ticking areas',))
        require(area not in listing, 'Carga remota anterior pendiente: revisar antes de reutilizar')
        s.native(f'tickingarea add 8160 0 8160 8223 0 8223 {area} true', r'Added ticking area|added.*ticking')
        try:
            # El acuse de add no significa que los chunks ya estén disponibles.
            unavailable = r'Cannot (?:test for|place) blocks? outside of the world'
            mismatch = r'The block at .+ \(expected: .+\)\.'
            for x, z in ((8175, 8175), (8208, 8208)):
                deadline = time.monotonic() + 20
                while True:
                    reply = s.native(f'testforblock {x} 219 {z} air',
                                     f'Successfully found|{mismatch}|{unavailable}', (mismatch, unavailable))
                    if not re.search(unavailable, reply, re.I):
                        break
                    require(time.monotonic() < deadline, 'La fixture remota no terminó de cargar')
                    time.sleep(.25)
            s.fill(8175, 205, 8175, 8208, 219, 8208, 'stone')
            s.fill(8175, 220, 8175, 8208, 235, 8208, 'air')
        finally:
            s.native('tickingarea remove ' + area, r'Removed|removed')
        # Fuera de la región que mantiene el harness, sin Player conectado.
        s.custom('warland:venue_parcela 8192 80 8192', 'Parcela de laboratorio fijada: 8192, 80, 8192', 10)
        start = s.send('warland_venue:iniciar')
        s.wait(': falling', start, 100)
        s.custom('warland_venue:cancelar', 'Terreno previo recuperado', 20)
        s.custom('warland_venue:estado', 'Sin evento activo.', 10)
        s.no_visual()
        require(': building' not in s.text()[start:], 'No se canceló antes de escribir')
        self.current['assertions'] = ['Sonda y entidad en escena fija a más de8.000 bloques de la fixture sin clientes',
                                     'Carga por addon; cancelación anterior a escrituras y sin visual restante']
        self.current['limit'] = 'No prueba elección aleatoria ni recepción/render de un cliente remoto'
        s.custom('warland:venue_parcela 0 220 0', 'Parcela de laboratorio fijada: 0, 220, 0', 10)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cases', default='containers,cancel,restart,remote')
    selected = parser.parse_args().cases.split(',')
    require(bool(selected) and len(set(selected)) == len(selected) and all(c in ('containers', 'cancel', 'restart', 'remote') for c in selected), 'Casos inválidos')
    version = json.loads((ROOT / 'addon/package.json').read_text())['version']
    isolation_guard(version)
    evidence = ROOT / 'evidencias' / version
    (evidence / 'bds_surface_recovery_comandos.jsonl').write_text('')
    suite = RecoverySuite(evidence, version)
    try:
        suite.launch('bds_surface_recovery.log'); suite.configure()
        for case in selected:
            suite.run_case(case)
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
