# Warland UI 0.1.5: evidencias

**Estado: empaquetado, sin instalar. Falta la prueba en juego (checklist abajo).**

## Qué cambia

Análisis completo en `docs/OPTIMIZACION_UI.md`. Lo único que cambia en el RP es `ui/server_form.json`:

- Los filtros `#visible` que genera el enrutador (cuaderno, agenda/bestiario y respaldo de Cajero) llevan
  `binding_condition: "once"`: el título no cambia mientras el formulario está abierto, así que se evalúan una vez
  y no en cada fotograma.
- El envoltorio propio del respaldo (`cajero`) también lee `#title_text` con `"once"`.
- En los paneles copiados de Experiencias y Venue solo cambia el filtro `#visible`, que ya era del enrutador. Su
  binding `#title_text` y todo lo demás quedan intactos. El generador exige ahora que `#title_text` vaya antes del
  filtro (si no, "once" podría leer un título vacío) y falla si no es así.
- La semántica del enrutado no cambia: las mismas condiciones, y el respaldo sigue siendo el complemento exacto
  (la batería de títulos y la equivalencia con el puente 1.0.3 pasan sin cambios).

## Antes / después (RP real, `WARLAND_EXTERNAL_ROOT=/var/home/TheDarkness6859/Documentos/warland_3`)

| Medida | 0.1.4 | 0.1.5 |
|---|---|---|
| `server_form.json`: bytes | 185 619 | 185 779 |
| `server_form.json`: controles anidados / definiciones de primer nivel | 232 / 34 | 232 / 34 |
| `server_form.json`: bindings (sin `binding_condition`) | 267 (267) | 267 (263) |
| Árbol instanciado por cada long_form: controles | 999 | 999 |
| Árbol instanciado: bindings sin condición (se evalúan cada fotograma) | 364 | **360** |
| Árbol instanciado: cadenas de resta sobre `#title_text` evaluadas cada fotograma | 134 | **131** |

El árbol instanciado incluye el respaldo de Cajero y las plantillas vanilla resueltas. No cuenta los controles que
crean las rejillas por botón. La ganancia es pequeña (alrededor del 1 % de los bindings por fotograma) porque solo
6 bindings eran de Warland UI. El grueso está en el diseño de Cajero, sobre todo en `warland_book.notice`: tiene
158 animaciones que corren ocultas en cada formulario (15 de ellas en bucle) y unos 59 MB de texturas. Ver la
causa 1 del análisis; ese cambio le toca a Cajero.

## Verificación (2026-12-15)

`npm test` (373 pasan, 0 fallan; 4 pruebas nuevas de 0.1.5 en `tests/generate.test.js`), `npm run typecheck`,
`npm run build`, `npm run drift` (las rutas inline coinciden con los packs instalados), `npm run test:package`
(7 OK) y `npm run package`: todo correcto.

## Entrega

- Paquete: `paquetes/warland_ui_0.1.5.mcaddon` (+ `.sha256`)
- SHA-256 del paquete: `011f214e49ea3c56ffa814dbd04bc070d0525da98ff9ade3610e5a887f547df4`
- SHA-256 de `ui/server_form.json`: `ae25e5113154cc18e045cda035c6760abede58b5db3402b008f795d19dc8f4d0`
- Los paquetes 0.1.0 a 0.1.4 quedan intactos. Para volver atrás, reinstalar 0.1.4.

## Checklist en juego (A/B contra 0.1.4)

Rutas: cada una tiene que seguir mostrando su diseño (es el riesgo de "once").
- [ ] Bastón del personal: el libro WARLAND abre; pasar 10 páginas (Criaturas, Biomas, Volver). No debe salir vacío
      ni como ActionForm vanilla.
- [ ] Cuaderno de pesca: abre con su portada y transiciones; navegar Bitácora, Capturas, Mapa, Cebo y Controles.
- [ ] Bestiario de Venue: abre su libro (I–IV) y Anterior/Siguiente/Cerrar funcionan. Si se puede, también Agenda y
      Maestría.
- [ ] Un ActionForm vanilla cualquiera (por ejemplo `/scriptevent warland_ui:diag`) se ve vanilla y dice "Warland UI 0.1.5".
- [ ] Si se puede provocar, el aviso de Cajero "WARLAND · Antes de empezar" sigue saliendo.
- [ ] Cajero ATM (Consignar/Retirar) sin cambios. No pasa por el enrutador.

Tirones:
- [ ] Abrir y cerrar 20 veces seguidas el libro del bastón, el cuaderno y el bestiario con 0.1.4 y luego con 0.1.5.
      Anotar cuántos tirones hay en cada caso. Lo esperado es una diferencia pequeña o ninguna.
- [ ] Abrir el ATM 20 veces. Si el ATM nunca da tirón y los libros sí, se confirma que el coste está en el árbol del
      enrutador, con el aviso de Cajero como principal sospechoso.

Si alguna ruta sale vacía o cae en el libro de Cajero en vez del suyo, "once" se evalúa antes de tener el título.
En ese caso hay que volver a 0.1.4 y avisar.
