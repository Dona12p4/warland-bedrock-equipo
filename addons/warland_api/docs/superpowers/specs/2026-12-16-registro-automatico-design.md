# Registro automático de interfaces: diseño

**Fecha:** 2026-12-16 · **Estado:** propuesto, pendiente de aprobación del usuario

## Para qué

Que crear o mantener un menú con Warland API no exija editar `registro/consumidores.json` a mano y que un error
como el del Catálogo de carpintería (una pantalla nueva dentro del archivo de otra interfaz, con la misma marca)
salga como error antes de llegar al juego. Sirve para cualquier addon con interfaz que use la librería, también los
del equipo, sin tocar nunca sus archivos.

## Objetivos

1. Un comando que deduce las entradas del registro a partir de los archivos de UI del RP de cada addon, enseña qué
   añadiría o cambiaría y solo escribe con `--escribir`.
2. Una comprobación, dentro de `npm test` y `npm run build`, que falla con un mensaje claro cuando:
   - un archivo de UI contiene marcas de dos o más interfaces;
   - un archivo de UI de una interfaz contiene el prefijo de título de otra pantalla que no es suyo (el caso del
     catálogo: `'Hogar · Catálogo de muebles'` dentro del archivo del cuaderno);
   - una marca `[WLUI1|addon|id]` del RP no está en el registro;
   - una entrada del registro apunta a un control o archivo que ya no existe (esto ya lo hace el generador; la
     comprobación lo reutiliza).

## No objetivos

- No leer ni ejecutar los scripts de los addons (se declaran en tiempo de ejecución con constantes y los packs del
  equipo van compilados; es frágil).
- No pedir a ningún addon un archivo nuevo de declaración.
- No migrar las entradas `inline` (Venue/agenda) ni tocar la fábrica heredada del Cajero: se saltan con su aviso
  de siempre.
- No escribir nunca en el RP ni en el BP de otro addon.

## Enfoques considerados

1. **Deducirlo del RP (elegido por el usuario).** Las marcas están escritas literalmente en los bindings de los
   archivos de UI, junto con los prefijos de título que restan. Cero trabajo para los autores de addons.
2. Un archivo de declaración por addon (`warland_api.json`): explícito, pero obliga a Codex y al equipo a mantener
   otro archivo en sus packs.
3. Ejecutar los scripts en el simulador y capturar `register()`: ids exactos, pero no da el control ni los prefijos y
   es más pesado.

## Cómo funciona

**Entrada:** las entradas `rpPath` que ya tiene el registro para cada addon, más `--rp <addon>=<ruta>` para un addon
nuevo.

**Deducción por archivo `RP/ui/*.json`** (sin `_ui_defs.json` ni `server_form.json`):
- marcas: todos los literales `[WLUI1|<addon>|<interfaz>]` del archivo;
- control: el control raíz del archivo cuyo nombre coincide con el `namespace`; si no existe, el único control
  raíz que usa la marca; si hay varios, se pide elegir con un aviso y no se propone nada;
- prefijos heredados: los literales restados a `#title_text` que terminan en `' · '` y no son marcas.
  Se proponen marcados como "propuestos"; nunca se borra un prefijo que ya esté en el registro.

**Salida del comando (`npm run registrar`):**
- sin opciones: tabla por addon con las interfaces encontradas y, para cada una, "igual", "nueva" o "cambia" con el
  detalle; código 0 si no hay errores, 1 si los hay;
- `--escribir`: añade las nuevas y aplica los cambios en `registro/consumidores.json` (conservando orden y
  formato del resto), después regenera el enrutador como hace `npm run router`;
- nunca escribe si hay errores de la comprobación.

**Comprobación (`npm run registrar -- --comprobar`, llamada por `npm test` y `npm run build`):** los cuatro errores de
los objetivos. Sin `WARLAND_EXTERNAL_ROOT` usa las fixtures de `tests/fixtures/rps`; con él, los RP reales.

**Mensajes:** en español, con el archivo y el literal que delata el problema, y la acción ("separa la pantalla en su
propio archivo, ver GUIA_CREADORES.md §5 bis").

## Restricciones

- Sin dependencias nuevas; Node y el mismo estilo que `tools/router/`.
- Rutas relativas en mensajes y salidas; nada personal.
- `npm test` de siempre debe seguir pasando; las fixtures actuales (cuaderno, catálogo, Venue, Cajero) son los casos
  de prueba, más una fixture nueva que reproduce el error del catálogo.
- La guía (§5 bis) pasa a recomendar el comando en su lista de pasos.

## Lo que queda a quien lo construya

Nombres de funciones y archivos dentro de `tools/`, el formato exacto de la tabla y cómo se conserva el formato del
JSON al escribir.
