#!/usr/bin/env python3
"""Banco local sin jugadores: packs intactos, mundo temporal y BP observador separado.

No mide tiempo por subsistema ni demuestra rendimiento con clientes. Linux:
CPU/RSS proceden de /proc; la cadencia procede de Date.now() entre callbacks.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import queue
import shutil
import signal
import socket
import statistics
import subprocess
import tempfile
import threading
import time
import uuid


PROBE = r"""
import { world, system } from '@minecraft/server';
const TYPE = 'warland:soccer_ball_entity';
const samples = [];
let active, runId;
function emit(kind, data) { console.warn('WSPORT_BENCH ' + JSON.stringify({kind, ...data})); }
function count() { return world.getDimension('overworld').getEntities({type: TYPE}).length; }
function quantile(sorted, p) { return sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)] ?? null; }
system.afterEvents.scriptEventReceive.subscribe(e => {
  if (e.id !== 'warlandbench:prepare') return;
  try {
    const options = JSON.parse(e.message);
    const dimension = world.getDimension('overworld');
    if (world.getAllPlayers().length || count()) throw Error('El mundo no está vacío');
    for (let i = 0; i < options.balls; i++) {
      dimension.spawnEntity(TYPE, {x: (i % 4) * 3 + 0.5, y: 90.1, z: Math.floor(i / 4) * 3 + 0.5});
    }
    active = {options, warmingUntil: Date.now() + options.warmup * 1000, window: 0};
    emit('prepared', {balls: count(), players: world.getAllPlayers().length});
  } catch (error) { emit('error', {message: String(error)}); }
});
runId = system.runInterval(() => {
  if (!active) return;
  try {
    const now = Date.now();
    if (now < active.warmingUntil) return;
    if (active.started === undefined) {
      active.started = now; active.last = now; active.startTick = system.currentTick;
      active.countStart = count(); samples.length = 0;
      emit('window_start', {window: active.window, epoch_ms: now, balls: active.countStart, players: world.getAllPlayers().length});
      return;
    }
    samples.push(now - active.last); active.last = now;
    if (now - active.started < active.options.seconds * 1000) return;
    const sorted = [...samples].sort((a,b) => a-b);
    emit('window', {window: active.window, start_epoch_ms: active.started, end_epoch_ms: now,
      elapsed_ms: now-active.started, callbacks: samples.length, tick_advance: system.currentTick-active.startTick,
      balls_start: active.countStart, balls_end: count(), players: world.getAllPlayers().length,
      interval_ms: {min: sorted[0], median: quantile(sorted,.5), p95: quantile(sorted,.95), max: sorted[sorted.length-1]},
      samples_ms: samples});
    active.window++;
    if (active.window >= active.options.windows) {
      emit('done', {balls: count(), players: world.getAllPlayers().length});
      active = undefined; system.clearRun(runId);
    } else { delete active.started; }
  } catch (error) { emit('error', {message: String(error)}); active = undefined; }
}, 1);
"""


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def pack_hashes(root):
    return {p.relative_to(root).as_posix(): sha(p)
            for folder in ('behavior_packs', 'resource_packs')
            for p in sorted((root / folder).rglob('*')) if p.is_file()}


def reserve_port():
    # The dedicated server binds after these probes; collisions still fail closed.
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as tcp:
        tcp.bind(('127.0.0.1', 0))
        port = tcp.getsockname()[1]
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as udp:
            udp.bind(('127.0.0.1', port))
        return port


def prepare(server, base, destination, balls):
    destination.mkdir()
    for name in ['data', 'definitions', 'resource_packs', 'behavior_packs', 'world_templates', 'treatments', 'config']:
        shutil.copytree(server / name, destination / name,
                        ignore=shutil.ignore_patterns('warland_sports', '*.key', '*.pem', 'secrets.json'))
    for name in ['profanity_filter.wlist', 'packetlimitconfig.json']:
        shutil.copy2(server / name, destination / name)
    world = destination / 'worlds/Benchmark'
    world.mkdir(parents=True)
    behavior_stack = []
    for kind in ['behavior', 'resource']:
        folder = kind + '_packs'
        shutil.copytree(base / folder, destination / folder / 'warland_base')
        header = json.loads((base / folder / 'manifest.json').read_text())['header']
        stack = [{'pack_id': header['uuid'], 'version': header['version']}]
        if kind == 'behavior':
            behavior_stack = stack
        else:
            (world / ('world_' + folder + '.json')).write_text(json.dumps(stack))
    probe = destination / 'behavior_packs/observer'
    (probe / 'scripts').mkdir(parents=True)
    observer_uuid = str(uuid.uuid4())
    manifest = {'format_version': 2, 'header': {'name': 'Warland isolated cadence observer',
        'description': 'Measurement only; temporary world.', 'uuid': observer_uuid, 'version': [1,0,0],
        'min_engine_version': [1,21,80]}, 'modules': [{'type': 'script', 'language': 'javascript',
        'uuid': str(uuid.uuid4()), 'version': [1,0,0], 'entry': 'scripts/probe.js'}],
        'dependencies': [{'module_name':'@minecraft/server','version':'1.18.0'}]}
    (probe / 'manifest.json').write_text(json.dumps(manifest, indent=2))
    (probe / 'scripts/probe.js').write_text(PROBE)
    behavior_stack.append({'pack_id': observer_uuid, 'version': [1,0,0]})
    (world / 'world_behavior_packs.json').write_text(json.dumps(behavior_stack))
    port = reserve_port()
    (destination / 'allowlist.json').write_text('[]\n')
    properties = {
        'server-name': 'Warland isolated benchmark', 'level-name': 'Benchmark', 'level-type': 'FLAT',
        'server-port': port, 'server-portv6': reserve_port(), 'enable-lan-visibility': 'false',
        'allow-list': 'true', 'allow-cheats': 'true', 'online-mode': 'true', 'max-players': 1,
        'content-log-console-output-enabled': 'true', 'pause-when-empty-seconds': 0,
        'view-distance': 4, 'tick-distance': 4, 'gamemode': 'creative', 'difficulty': 'peaceful',
    }
    (destination / 'server.properties').write_text(''.join(f'{k}={v}\n' for k,v in properties.items()))
    return properties


def process_sample(pid):
    # stat fields 14,15=user/system CPU ticks; field 24=resident memory pages.
    tail = Path(f'/proc/{pid}/stat').read_text().rsplit(')', 1)[1].split()
    return {'epoch_ms': time.time() * 1000, 'monotonic_seconds': time.monotonic(),
            'cpu_seconds': (int(tail[11]) + int(tail[12])) / os.sysconf('SC_CLK_TCK'),
            'rss_bytes': int(tail[21]) * os.sysconf('SC_PAGE_SIZE')}


def run(server, base, output, balls, warmup, windows, seconds):
    runtime = output / f'world-{balls}-balls'
    properties = prepare(server, base, runtime, balls)
    result = {'balls_requested': balls, 'runtime': str(runtime), 'properties': properties,
              'warmup_seconds': warmup, 'windows_requested': windows, 'window_seconds': seconds,
              'events': [], 'process_samples': [], 'status': 'incomplete'}
    started = time.monotonic()
    environment = dict(os.environ, LD_LIBRARY_PATH=str(server))
    process = subprocess.Popen([str(server / 'bedrock_server')], cwd=runtime, env=environment,
        stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
        text=True, encoding='utf-8', errors='replace', bufsize=1, start_new_session=True)
    result['pid'] = process.pid
    lines = queue.Queue()
    log_path = output / f'{balls}-balls.log'
    log = log_path.open('w')
    def read_output():
        for line in process.stdout:
            log.write(line); log.flush(); lines.put(line)
    reader = threading.Thread(target=read_output, daemon=True)
    reader.start()
    def command(text):
        process.stdin.write(text + '\n'); process.stdin.flush()
    ready_at = None
    sent = False
    sampled_at = 0
    deadline = started + 80 + warmup + windows * (seconds + 2)
    try:
        while time.monotonic() < deadline:
            if process.poll() is not None:
                raise RuntimeError(f'BDS terminó prematuramente: {process.returncode}')
            now = time.monotonic()
            if now - sampled_at >= 1:
                result['process_samples'].append(process_sample(process.pid)); sampled_at = now
            try:
                line = lines.get(timeout=0.2)
            except queue.Empty:
                line = ''
            if 'Server started.' in line:
                ready_at = time.monotonic()
                command('gamerule doMobSpawning false')
                command('gamerule doWeatherCycle false')
                command('gamerule doDaylightCycle false')
                command('tickingarea add circle 0 90 0 2 warland_benchmark')
            if ready_at and not sent and time.monotonic() - ready_at >= 3:
                command('fill -8 89 -8 16 89 12 minecraft:stone')
                command('scriptevent warlandbench:prepare ' + json.dumps(
                    {'balls': balls, 'warmup': warmup, 'windows': windows, 'seconds': seconds}, separators=(',',':')))
                sent = True
            if 'WSPORT_BENCH ' in line:
                event = json.loads(line.split('WSPORT_BENCH ',1)[1])
                result['events'].append(event)
                if event['kind'] in ('prepared','window','done','error'):
                    print(json.dumps({k:v for k,v in event.items() if k!='samples_ms'}), flush=True)
                if event['kind'] == 'error':
                    raise RuntimeError(event['message'])
                if event['kind'] == 'done':
                    result['process_samples'].append(process_sample(process.pid))
                    result['status'] = 'complete'
                    break
        if result['status'] != 'complete':
            raise TimeoutError('No se completaron las ventanas dentro del plazo')
    except BaseException as error:
        result['error'] = repr(error)
        raise
    finally:
        if process.poll() is None:
            try:
                command('stop')
                process.wait(timeout=20)
                result['shutdown'] = 'stop'
            except (BrokenPipeError, subprocess.TimeoutExpired):
                os.killpg(process.pid, signal.SIGKILL); process.wait(timeout=5)
                result['shutdown'] = 'forced'
        reader.join(timeout=3)
        log.close()
        result['exit_code'] = process.returncode
        result['elapsed_seconds'] = time.monotonic() - started
        (output / f'{balls}-balls.json').write_text(json.dumps(result, indent=2) + '\n')
    samples = result['process_samples']
    result['windows'] = []
    for event in result['events']:
        if event['kind'] != 'window': continue
        first = min(samples, key=lambda x:abs(x['epoch_ms']-event['start_epoch_ms']))
        last = min(samples, key=lambda x:abs(x['epoch_ms']-event['end_epoch_ms']))
        duration = last['monotonic_seconds'] - first['monotonic_seconds']
        memory = [s['rss_bytes'] for s in samples if event['start_epoch_ms'] <= s['epoch_ms'] <= event['end_epoch_ms']]
        if event['balls_start'] != balls or event['balls_end'] != balls or event['players']:
            raise RuntimeError('La carga no se mantuvo o entraron jugadores')
        result['windows'].append({k:v for k,v in event.items() if k not in ('samples_ms','kind')} | {
            'cpu_percent_one_core': 100*(last['cpu_seconds']-first['cpu_seconds'])/duration,
            'cpu_sample_seconds': duration,
            'rss_median_bytes': statistics.median(memory), 'rss_max_bytes': max(memory)})
    (output / f'{balls}-balls.json').write_text(json.dumps(result, indent=2) + '\n')
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--server', type=Path, required=True)
    parser.add_argument('--base', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--warmup', type=int, default=20)
    parser.add_argument('--windows', type=int, default=5)
    parser.add_argument('--seconds', type=int, default=30)
    args = parser.parse_args()
    if min(args.warmup,args.windows,args.seconds) <= 0: parser.error('Los tiempos y ventanas deben ser positivos')
    server,base,output = args.server.resolve(),args.base.resolve(),args.output.resolve()
    if output.is_relative_to(server) or output.is_relative_to(base):
        parser.error('--output debe quedar fuera del servidor y de la base')
    if output.exists(): parser.error('--output debe ser una carpeta nueva')
    output.mkdir(parents=True)
    before = pack_hashes(base)
    (output / 'base-pack-hashes.json').write_text(json.dumps(before,indent=2)+'\n')
    results = [run(server,base,output,balls,args.warmup,args.windows,args.seconds) for balls in [0,8]]
    if pack_hashes(base) != before: raise RuntimeError('La base cambió durante el ensayo')
    for result in results:
        copied = Path(result['runtime'])
        actual = {f'{kind}/{p.relative_to(copied/kind/"warland_base").as_posix()}':sha(p)
                  for kind in ('behavior_packs','resource_packs')
                  for p in (copied/kind/'warland_base').rglob('*') if p.is_file()}
        if actual != before: raise RuntimeError('Los packs copiados no coinciden con la base')
    summary = {'addon_version':json.loads((base/'package.json').read_text())['version'],
        'binary_sha256':sha(server/'bedrock_server'), 'probe_sha256':hashlib.sha256(PROBE.encode()).hexdigest(),
        'limits':['Sin jugadores, sin canchas ni partidos; balones estacionarios sobre plataforma.',
                  'Cadencia del callback, no duración de la lógica deportiva ni FPS de cliente.',
                  'CPU de proceso completo; porcentaje relativo a un núcleo, muestras aproximadas de 1 s.',
                  'Mismo host compartido; no atribuir diferencias a optimizaciones. No hay candidato optimizado.',
                  'El coste del observador está incluido; no se midió una variante con observador apagado.'],
        'scenarios':[{'balls':r['balls_requested'],'shutdown':r['shutdown'],'exit_code':r['exit_code'],
                      'windows':r['windows']} for r in results], 'base_packs_unchanged':True}
    (output/'summary.json').write_text(json.dumps(summary,indent=2)+'\n')
    print('SUMMARY '+str(output/'summary.json'),flush=True)


if __name__ == '__main__':
    main()
