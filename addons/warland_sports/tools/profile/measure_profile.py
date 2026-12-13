#!/usr/bin/env python3
"""BDS aislado con JS instrumentado y banco de balones sin jugadores."""
import argparse
import json
import os
from pathlib import Path
import queue
import signal
import statistics
import subprocess
import threading
import time
import bds_base


def run_scenario(server, base, output, label, balls, enabled, dummy, mode_c, windows):
    runtime=output/label
    properties=bds_base.prepare(server,base,runtime,balls)
    with (runtime/'server.properties').open('a') as handle:handle.write('level-seed=3434\n')
    properties['level-seed']=3434
    result={'label':label,'balls':balls,'enabled':enabled,'dummy':dummy,'modeC':mode_c,
            'dummy_entities':0,'warmup_seconds':20,'window_seconds':30,'windows_requested':windows,
            'events':[],'profile':[],'process_samples':[],'properties':properties,'status':'incomplete'}
    process=subprocess.Popen([str(server/'bedrock_server')],cwd=runtime,
        env=dict(os.environ,LD_LIBRARY_PATH=str(server)),stdin=subprocess.PIPE,stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,text=True,encoding='utf-8',errors='replace',bufsize=1,start_new_session=True)
    log=(output/(label+'.log')).open('w');lines=queue.Queue()
    def read_output():
        for line in process.stdout:log.write(line);log.flush();lines.put(line)
    reader=threading.Thread(target=read_output,daemon=True);reader.start()
    def command(text):process.stdin.write(text+'\n');process.stdin.flush()
    ready=None;sent=False;sampled=0;deadline=time.monotonic()+90+20+windows*32;done=False;dump_ids=set()
    try:
        while time.monotonic()<deadline:
            if process.poll() is not None:raise RuntimeError('BDS terminó antes de completar medición')
            now=time.monotonic()
            if now-sampled>=1:
                result['process_samples'].append(bds_base.process_sample(process.pid));sampled=now
            try:line=lines.get(timeout=.2)
            except queue.Empty:line=''
            if 'Server started.' in line:
                ready=time.monotonic()
                for text in ['gamerule doMobSpawning false','gamerule doWeatherCycle false','gamerule doDaylightCycle false','tickingarea add circle 0 90 0 2 warland_profile']:
                    command(text)
            if ready and not sent and now-ready>=3:
                command('fill -8 89 -8 16 89 12 minecraft:stone')
                command(f'scriptevent warlandprofile:control flags {int(dummy)} {int(mode_c)}')
                command('scriptevent warlandprofile:control '+('on' if enabled else 'off'))
                command('scriptevent warlandbench:prepare '+json.dumps({'balls':balls,'warmup':20,'windows':windows,'seconds':30},separators=(',',':')))
                sent=True
            if 'WSPORT_BENCH ' in line:
                event=json.loads(line.split('WSPORT_BENCH ',1)[1]);result['events'].append(event)
                if event['kind']=='error':raise RuntimeError(event['message'])
                if event['kind']=='window_start':command('scriptevent warlandprofile:control reset')
                if event['kind']=='window':
                    command('scriptevent warlandprofile:control dump '+str(event['window']))
                    print(label+' '+json.dumps({k:v for k,v in event.items() if k!='samples_ms'}),flush=True)
                if event['kind']=='done':done=True
            if 'WSPORT_PROFILE ' in line:
                event=json.loads(line.split('WSPORT_PROFILE ',1)[1]);result['profile'].append(event)
                if event['kind']=='observer_error':raise RuntimeError(event['message'])
                if event['kind']=='end':dump_ids.add(event['dumpId'])
            if done and len(dump_ids)==windows:
                result['process_samples'].append(bds_base.process_sample(process.pid));result['status']='complete';break
        if result['status']!='complete':raise TimeoutError('Faltan ventanas o volcados del profiler')
    except BaseException as error:
        result['error']=repr(error);raise
    finally:
        if process.poll() is None:
            try:command('stop');process.wait(timeout=20);result['shutdown']='stop'
            except (BrokenPipeError,subprocess.TimeoutExpired):
                os.killpg(process.pid,signal.SIGKILL);process.wait(timeout=5);result['shutdown']='forced'
        reader.join(timeout=3);log.close();result['exit_code']=process.returncode
        (output/(label+'.json')).write_text(json.dumps(result,indent=2)+'\n')
    flags=[event for event in result['profile'] if event['kind']=='flags']
    if len(flags)!=1 or flags[0]['dummy']!=dummy or flags[0]['modeC']!=mode_c:raise RuntimeError('Flags no confirmados')
    rows=[event for event in result['profile'] if event['kind']=='row']
    if enabled and not rows:raise RuntimeError('Contadores vacíos pese al diagnóstico activo')
    if not enabled and rows:raise RuntimeError('El diagnóstico apagado produjo contadores')
    result['windows']=[]
    for event in result['events']:
        if event['kind']!='window':continue
        if event['balls_start']!=balls or event['balls_end']!=balls or event['players']:
            raise RuntimeError('Carga distinta a la solicitada o jugador inesperado')
        samples=result['process_samples'];first=min(samples,key=lambda x:abs(x['epoch_ms']-event['start_epoch_ms']));last=min(samples,key=lambda x:abs(x['epoch_ms']-event['end_epoch_ms']))
        duration=last['monotonic_seconds']-first['monotonic_seconds'];memory=[s['rss_bytes'] for s in samples if event['start_epoch_ms']<=s['epoch_ms']<=event['end_epoch_ms']]
        result['windows'].append({k:v for k,v in event.items() if k not in ('kind','samples_ms')}|{
            'cpu_percent_one_core':100*(last['cpu_seconds']-first['cpu_seconds'])/duration,
            'cpu_sample_seconds':duration,'rss_median_bytes':statistics.median(memory),'rss_max_bytes':max(memory)})
    (output/(label+'.json')).write_text(json.dumps(result,indent=2)+'\n')
    return result


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--server',type=Path,required=True);parser.add_argument('--base',type=Path,required=True);parser.add_argument('--output',type=Path,required=True)
    args=parser.parse_args();server=args.server.resolve();base=args.base.resolve();output=args.output.resolve()
    if output.exists() or output.is_relative_to(server) or output.is_relative_to(base):parser.error('Salida nueva fuera de servidor/base requerida')
    output.mkdir(parents=True);hashes=bds_base.pack_hashes(base)
    (output/'instrumented-pack-hashes.json').write_text(json.dumps(hashes,indent=2)+'\n')
    scenarios=[('balls0-on',0,True,False,False,1),('balls1-on',1,True,False,False,1),('balls4-on',4,True,False,False,1),
               ('balls8-off',8,False,False,False,5),('balls8-on',8,True,False,False,5),('balls8-dummy-C-on',8,True,True,True,1)]
    summaries=[]
    for scenario in scenarios:
        print('START '+scenario[0],flush=True)
        result=run_scenario(server,base,output,*scenario)
        summaries.append({k:v for k,v in result.items() if k not in ('events','process_samples','profile')})
        print('DONE '+scenario[0],flush=True)
    if bds_base.pack_hashes(base)!=hashes:raise RuntimeError('La copia instrumentada cambió durante el banco')
    (output/'summary.json').write_text(json.dumps({'scenarios':summaries,'instrumented_base_unchanged':True,
        'limits':['Sin jugadores, canchas ni partidos; no ejercita membresía, inventario ni UI.',
                  'Dummy/C combinados en un escenario: no separa ambos efectos; no hay entidades dummy.',
                  '0/1/4 y dummy/C usan 1 ventana; 8 off/on usan 5 ventanas. Date.now: resolución nominal 1 ms, efectiva no calibrada.',
                  'Los reset/dump llegan por consola: usar ticks de ack/end para duración de conteos, no asumir600 exactos.',
                  'Off conserva wrappers; comparación mide coste marginal on, no coste total de instrumentación.',
                  'Duración callback inclusiva contiene llamadas hijas; no sumar ambas como CPU total.']},indent=2)+'\n')
    print('SUMMARY '+str(output/'summary.json'),flush=True)


if __name__=='__main__':main()
