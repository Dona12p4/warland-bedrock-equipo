import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

test('Monocraft.ttf conserva la suma de integridad OpenType', () => {
  const fuente = readFileSync('tools/simulador/web/fuente/Monocraft.ttf');
  const datos = Buffer.alloc(Math.ceil(fuente.length / 4) * 4);
  fuente.copy(datos);
  let suma = 0;
  for (let i = 0; i < datos.length; i += 4) {
    suma = (suma + datos.readUInt32BE(i)) >>> 0;
  }
  assert.equal(suma, 0xB1B0AFBA, 'suma OpenType del archivo Monocraft.ttf');
});
