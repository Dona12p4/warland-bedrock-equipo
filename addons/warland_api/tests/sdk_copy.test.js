import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const {compareSdkCopy, SDK_FILES} = await import(pathToFileURL(path.resolve('tools/verify.mjs')).href);

// Los tests corren con cwd = raíz del proyecto (como verify.test.js).
const ROOT = path.resolve('.');
const SDK = path.join(ROOT, 'sdk');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'wlui-sdk-'));
const copyOf = () => { const d = tmp(); fs.cpSync(SDK, d, {recursive: true}); return d; };

test('la SDK solo importa de ./ y de @minecraft/server y @minecraft/server-ui', () => {
  const files = fs.readdirSync(SDK).filter((f) => f.endsWith('.ts'));
  assert.ok(files.includes('bedrock.ts'), 'existe sdk/bedrock.ts');
  const allowed = /^(\.\/[A-Za-z0-9_]+\.js|@minecraft\/server|@minecraft\/server-ui)$/;
  for (const f of files) {
    const text = fs.readFileSync(path.join(SDK, f), 'utf8');
    for (const m of text.matchAll(/(?:^|\n)\s*(?:import|export)\b[^;]*?\bfrom\s*['"]([^'"]+)['"]/g)) {
      assert.match(m[1], allowed, `${f} importa ${m[1]}`);
    }
    assert.equal(/\bimport\s*\(|\brequire\s*\(/.test(text), false, `${f}: sin import dinámico`);
  }
});

test('la copia fiel de sdk/ no diverge', () => {
  assert.deepEqual(SDK_FILES, ['protocol.ts', 'runtime.ts', 'bedrock.ts', 'tokens.ts', 'VERSION']);
  assert.deepEqual(compareSdkCopy(SDK, copyOf()), []);
});

test('una copia alterada o incompleta se detecta por archivo', () => {
  const d = copyOf();
  fs.appendFileSync(path.join(d, 'runtime.ts'), '\n// manipulado\n');
  fs.rmSync(path.join(d, 'VERSION'));
  assert.deepEqual(compareSdkCopy(SDK, d).sort(), ['VERSION', 'runtime.ts']);
});

test('sdk/VERSION coincide con package.json', () => {
  assert.equal(fs.readFileSync(path.join(SDK, 'VERSION'), 'utf8').trim(), JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version);
});

test('el enlace Bedrock marca trusted solo con ScriptEventSource.Server y cierra en playerLeave', () => {
  const text = fs.readFileSync(path.join(SDK, 'bedrock.ts'), 'utf8');
  assert.match(text, /sourceType\s*===\s*ScriptEventSource\.Server/);
  assert.match(text, /playerLeave/);
  assert.match(text, /forgetPlayer/);
  assert.match(text, /EVENT_PREFIX\s*=\s*'warland_ui:'/);
  assert.match(text, /startsWith\(EVENT_PREFIX\)/);
});
