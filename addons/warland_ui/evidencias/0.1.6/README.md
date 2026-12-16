# Warland UI 0.1.6: evidencias

**Estado: empaquetado, sin instalar. Falta la prueba en juego (checklist abajo).** Incluye todo lo de 0.1.5.

## Causa (informe de Codex, 2026-12-15)

Experiencias migra el cuaderno al SDK, así que sus títulos llevan la marca `[WLUI1|exp|journal]` por delante
(`makeTitle`, `sdk/protocol.ts`). El enrutador reconocía la marca, pero los controles del cuaderno que Warland UI
copia en línea tienen bindings que derivan contenido de `#title_text` restando el prefijo heredado
(`'Cuaderno de pesca · '`): `#texture` (rutas `textures/...`) y `#text` (por ejemplo "Acuario"). Con la marca puesta,
el resultado conservaba `[WLUI1|exp|journal]` delante y rompía texturas y textos.

## Qué cambia

Solo `tools/router/generate.mjs` y, por regeneración, `ui/server_form.json`:

- Al copiar los controles de un consumidor inline, en cada binding cuyo `source_property_name` usa `#title_text` y
  cuyo destino NO es `#visible`, cada `#title_text` pasa a `(#title_text - '<marca de esa interfaz>')`. La marca sale
  de `makeMark` (fuente única, F10). Se envuelven todas las apariciones de la expresión.
- Los filtros `#visible` no se tocan: la selección de ruta sigue funcionando con marca y con prefijo heredado.
- Idempotente: una expresión que ya contiene `(#title_text - '<marca>')` no se vuelve a envolver.
- Bindings reescritos: cuaderno (exp/journal) 5; agenda/bestiario de Venue (venue/agenda) 0 (solo usa `#title_text` en
  filtros `#visible`).

Ejemplo (`#texture`), antes y después:

```
(#title_text - 'Cuaderno de pesca · ' - 'Ficha' - 'Confirmar cebo' - ... - '[seca]')
((#title_text - '[WLUI1|exp|journal]') - 'Cuaderno de pesca · ' - 'Ficha' - 'Confirmar cebo' - ... - '[seca]')
```

## Verificación (2026-12-15)

Pruebas nuevas en `tests/generate.test.js` (0.1.6): el `#texture` copiado, evaluado con un evaluador de resta de
cadenas, da la misma ruta con título marcado y con título heredado (y sin la corrección la marca quedaría delante);
todas las apariciones se envuelven; los `#visible` y los bindings sin `#title_text` quedan intactos; cada consumidor
usa su propia marca; regenerar da los mismos bytes y no re-envuelve. `tests/equivalence.test.js` (4) deshace la
envoltura para comparar con el origen. `npm test`, `typecheck`, `build`, `drift`, `test:package`, `npm run package`.

## Entrega

- Paquete: `paquetes/warland_ui_0.1.6.mcaddon`
- SHA-256 del paquete: `1ce686e6a3e81ac77f7589e9813facd8390bbe55775f46479aa8e2440f0695a7`
 Los paquetes 0.1.0 a 0.1.5 quedan intactos.

## Checklist en juego

Cuaderno de pesca:
- [ ] Con el Experiencias migrado instalado (títulos marcados): cada página (Bitácora, Capturas, Mapa, Cebo,
      Controles, Ficha) muestra sus texturas y textos correctos, sin marca visible ni imágenes vacías.
- [ ] Con el Experiencias actual (títulos heredados), antes de migrar: el cuaderno se ve igual que con 0.1.4/0.1.5.

Filtros "once" de 0.1.5:
- [ ] Bastón del personal: el libro WARLAND abre; pasar 10 páginas, sin vacío ni ActionForm vanilla.
- [ ] Bestiario de Venue: abre (I-IV) y Anterior/Siguiente/Cerrar funcionan; Agenda y Maestría si se puede.
- [ ] `/scriptevent warland_ui:diag` se ve vanilla y dice "Warland UI 0.1.6".
- [ ] Cajero ATM (Consignar/Retirar) sin cambios.
- [ ] Si alguna ruta sale vacía o cae en el libro de Cajero, volver a 0.1.4 y avisar.
