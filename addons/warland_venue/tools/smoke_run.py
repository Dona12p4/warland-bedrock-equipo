"""Consola de ensayo local; nunca conecta al mundo compartido."""
from pathlib import Path
import os,signal,subprocess,time
root=Path(__file__).resolve().parents[2]/'servidor_local'
commands=root/'commands.txt'
commands.write_text('')
stopping=False
def stop(*_):
    global stopping
    stopping=True
signal.signal(signal.SIGTERM,stop)
env=os.environ.copy();env['LD_LIBRARY_PATH']=str(root)
with (root/'smoke.log').open('w') as output:
    process=subprocess.Popen([str(root/'bedrock_server')],cwd=root,env=env,stdin=subprocess.PIPE,stdout=output,stderr=subprocess.STDOUT,text=True)
    offset=0
    try:
        while process.poll() is None and not stopping:
            with commands.open() as stream:
                stream.seek(offset)
                for line in stream:
                    process.stdin.write(line);process.stdin.flush()
                offset=stream.tell()
            time.sleep(.2)
    finally:
        if process.poll() is None:
            process.stdin.write('stop\n');process.stdin.flush();process.wait(timeout=60)
