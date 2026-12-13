"""Regresión 0.1.6: cancelar sin escrituras y comando aleatorio sin Player.

Solo Venue Smoke en localhost19192; reutiliza la guarda de aislamiento. No prepara
packs ni modifica el servidor compartido. Importar este archivo no inicia BDS.
"""
import json
import re
from smoke_terrain import ROOT, AREA, Suite, ERROR, require


def main():
    version = json.loads((ROOT / 'addon/package.json').read_text())['version']
    evidence = ROOT / 'evidencias' / version
    output = evidence / 'bds_prewrite_resultados.json'
    suite = Suite(evidence, version)
    records = []

    def save():
        output.write_text(json.dumps({'version': version, 'world': 'Venue Smoke',
            'scope': 'BDS sin clientes; criatura ocupante, no Player ni selección real aleatoria',
            'cases': records}, ensure_ascii=False, indent=2) + '\n')

    try:
        suite.launch('bds_prewrite.log')
        s = suite.server
        s.trace = evidence / 'bds_prewrite_comandos.jsonl'
        s.trace.write_text('')
        suite.configure()
        for phase in ('survey', 'falling'):
            record = {'case': 'cancel_' + phase + '_occupied', 'result': 'En curso'}
            records.append(record); suite.current = record; save()
            try:
                suite.fixture()
                start = s.send('warland_venue:iniciar')
                s.wait(': ' + phase, start, 100)
                s.native('summon pig 0 220 0', r'Successfully summoned')
                s.native('effect @e[type=pig,x=-5,y=215,z=-5,dx=10,dy=15,dz=10] slowness 60 255 true', r'Gave|effect|Effect')
                s.native('testfor @e[type=pig,x=-5,y=215,z=-5,dx=10,dy=15,dz=10]', 'Found')
                cancelled = s.custom('warland_venue:cancelar', 'Terreno previo recuperado', 10)
                require(': building' not in s.text()[start:], 'No se capturó antes de escribir')
                s.custom('warland_venue:estado', 'Sin evento activo.', 10)
                s.native('testfor @e[type=pig,x=-5,y=215,z=-5,dx=10,dy=15,dz=10]', 'Found')
                s.no_visual(); s.compare_region()
                s.native('kill @e[type=pig,x=-5,y=215,z=-5,dx=10,dy=15,dz=10]', 'Killed')
                record['result'] = 'Pasa automático BDS; sin clientes'
                record['assertions'] = ['Ocupante presente antes y después de cancelar',
                    'Estado sin evento, sin entidad visual, volumen idéntico a referencia']
                s.clean_log()
            except BaseException as error:
                record.update(result='Falla', error=str(error)); raise
            finally:
                save()
        record = {'case': 'random_no_players', 'result': 'En curso'}
        records.append(record); save()
        try:
            text = s.custom('warland_venue:aleatorio', re.escape('[Venue] No hay jugadores en el Overworld para buscar un sitio cercano.'), 10)
            for line in text.splitlines():
                if ERROR.search(line) and '[Venue] No hay jugadores en el Overworld' in line:
                    s.allowed_errors.add(line)
            s.custom('warland_venue:estado', 'Sin evento activo.', 10)
            s.no_visual(); s.clean_log()
            record['result'] = 'Pasa automático BDS; sin clientes'
            record['assertions'] = ['Comando registrado; no inicia búsqueda ni impacto sin Player del Overworld']
        except BaseException as error:
            record.update(result='Falla', error=str(error)); raise
        finally:
            save()
    finally:
        if suite.server:
            try:
                if suite.server.p.poll() is None and suite.owns_area:
                    suite.server.native('tickingarea remove ' + AREA, 'Removed|removed')
            finally:
                suite.server.stop()
        save()
    print('3 casos BDS prewrite pasan; sin clientes.', flush=True)


if __name__ == '__main__':
    main()
