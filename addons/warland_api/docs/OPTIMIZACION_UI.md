# Optimización de las interfaces: de dónde viene el tirón al abrir formularios

Fecha: 2026-12-15 · Base: Warland API 0.1.4 instalada, Cajero RP 1.2.17, Experiencias 0.13.6, Venue 0.1.186.
Síntoma: "a veces se laguea un momento" al abrir el libro del bastón, el cuaderno o el bestiario. El log de BDS
de hoy no tiene avisos de watchdog ni de ticks lentos, así que el coste se busca en el cliente (JSON UI).

## Método

- Árbol instanciado: script de expansión que resuelve `nombre@ns.control` contra el `server_form.json` generado,
  `warland_book.json`/`warland_cash.json` de Cajero y la UI vanilla 1.26.70.3 extraída del `ui.brarchive` del
  cliente instalado (`.var/app/io.github.wyze3306.BedrockOnLinux/.../1.26.70.3/data/resource_packs/vanilla`).
  Cuenta controles, bindings por `binding_condition`, propiedades animadas (`alpha|size|offset|uv: "@ns.anim"`)
  y pasos de cada cadena `next`. No incluye los controles que crean en tiempo real las rejillas/fábricas por
  colección (uno por botón del formulario y por cada diseño que las tenga: 18 rejillas/fábricas en el árbol).
- Patrones vanilla citados: buscados en esa misma extracción (182 archivos UI).

## Lo que cuesta cada `long_form` (ActionForm)

Todo ActionForm pasa por `warland_ui_router`. JSON UI no tiene instanciación condicional por `#title_text`
(los factories vanilla se alimentan de colecciones o eventos, nunca de un binding de vista; `ignored` solo
acepta `$variables` resueltas al cargar), así que **cada apertura crea las tres rutas enteras** y oculta dos.

| Subárbol (instanciado en CADA long_form) | Controles | Bindings (sin condición) | Vista con resta de título | Prop. animadas / pasos | Texturas (MB RGBA) |
|---|---|---|---|---|---|
| Cuaderno de Experiencias (copia inline) | 349 | 99 (91) | 33 | 11 / 28 (4 `size`) | 43 tex · 14,8 |
| Agenda/Bestiario de Venue (copia inline) | 25 | 48 (48) | 23 | 7 / 7 (2 `size`) | 22 tex · 16,1 |
| Respaldo Cajero `warland_book.route` | 623 | 231 (223) | 77 | 158 / 1081 | 94 tex · 63,5 |
| ↳ de ellos `warland_book.notice` ("WARLAND · Antes de empezar") | 119 | 6 | 0 | **158 / 1081** (23 `size`, **15 cadenas en bucle infinito**) | **39 tex · 58,9** |
| **Total del enrutador** | **999** | **380 (364)** | **134** | 176 / 1116 | ≈ 95 |

Las cifras de texturas son ancho×alto×4 de los PNG referenciados (la mayor: `bitacora/aviso/dawn` 1984×1736).

## Causas, de mayor a menor (estimado)

1. **El aviso de Cajero (`warland_book.notice`) vive oculto dentro de cada formulario.** Sus 158 propiedades
   animadas arrancan al crear el control (no usan `wait_until_rendered_to_play` ni `play_event`), así que
   mientras el jugador ve el libro del bastón, el cuaderno o el bestiario, el aviso invisible sigue animando:
   a los 3 s quedan 126 animaciones vivas (20 de tamaño, que obligan a recalcular el layout de su subárbol en cada
   fotograma), a los 30 s quedan 15, y 15 cadenas son bucles sin fin. Además arrastra 39 texturas (~59 MB
   decodificadas); si la caché de texturas las ha soltado, reabrir cualquier formulario las vuelve a pedir:
   encaja con un tirón que ocurre "a veces". Es diseño de Cajero; ocurría igual antes de Warland API.
2. **Todas las rutas se instancian siempre** (≈1000 controles + una copia de los botones por cada rejilla de
   cada diseño oculto + ~95 MB de texturas referenciadas). Coste por apertura, inherente al enrutado por título;
   cada página de un libro es un formulario nuevo, así que se paga en cada clic.
3. **Bindings por fotograma**: 364 sin `binding_condition` en el árbol (más los de los botones), 134 de ellos
   cadenas de resta de texto sobre `#title_text`. Por defecto se reevalúan cada fotograma aunque el control esté
   oculto (que exista la condición `visible`/`always_when_visible` en 151 bindings vanilla implica que el
   defecto no filtra por visibilidad). De estos, **solo 6 son de Warland API** (2 por ruta); el resto son diseño
   de Cajero, Experiencias y Venue.
4. **Animaciones de las copias inline ocultas**: cuaderno 11 propiedades (≤0,7 s, 4 de tamaño) y Venue 7
   (≤0,22 s) se reproducen en cada apertura aunque su ruta esté oculta. Breve y pequeño.

## Opciones evaluadas

| # | Opción | Ganancia esperada | Riesgo | ¿Hecho en 0.1.5? |
|---|---|---|---|---|
| A | `binding_condition: "once"` en los bindings que genera el enrutador (filtro `#visible` de cada ruta y `#title_text` de los envoltorios propios) | Pequeña: 3 cadenas de resta + 1 lectura global menos por fotograma (364 → 360 sin condición; 134 → 131 restas de título) | Bajo-medio: no hay precedente vanilla de `view`+`once`; si "once" se evaluara antes de tener el título, las rutas marcadas quedarían ocultas y todo caería en Cajero. Mitigado: el título es constante en la vida del formulario, vanilla usa `once` para `#visible` (progress_screen `mobile_data_icon`, manifest_validation `refresh`, pdp `csb_expiration`) y para `#title_text` (add_external_server_screen), y el generador exige que `#title_text` vaya antes del filtro | **Sí** |
| B | Un booleano por ruta calculado en el enrutador y leído por los hijos con `source_control_name` | Nula frente a A (solo hay 3 rutas; las 131 restas restantes son internas de los diseños) | Medio (búsqueda por nombre cada fotograma) | No |
| C | `ignored` en vez de `#visible` para las rutas ocultas | Sería la grande (no instanciar) | **Imposible**: `ignored` no es enlazable, solo `$variables` de carga | No |
| D | `binding_condition: "visible"`/`"always_when_visible"` en los bindings internos de las copias inline | Media para el cuaderno (91 bindings) | Medio-alto: no está documentado si "visible" mira el control o sus ancestros; cambia la lógica de diseños ajenos | No (propuesta para Experiencias/Venue en su fuente; la copia lo heredaría sola) |
| E | `wait_until_rendered_to_play: true` en las animaciones copiadas del cuaderno/Venue | Pequeña (18 propiedades, <1 s) | Medio: único precedente vanilla es un `flip_book` (play_screen `anim_realms_stories_icon`); toca diseño ajeno | No (propuesta a los dueños) |
| F | Quitar los tamaños 100% del enrutador/respaldo | Nula: el padre no cambia de tamaño, el layout se calcula una vez | Alto: el libro de Cajero ≥1.2.17 quedaría 0×0 | No |
| G | Referenciar los paneles inline en vez de copiarlos | Nula en ejecución (mismo árbol); solo tamaño del archivo, que se parsea al cargar el pack, no al abrir | Medio (fusión de arrays `bindings` en controles derivados no garantizada) | No |
| H | Sacar el aviso de Cajero de la ruta con `modifications` | Nula: habría que seguir instanciándolo para conservar la ruta "Antes de empezar" | Medio | No |

## Lo que solo pueden arreglar los dueños (mayor ganancia)

- **Cajero** (`warland_book.json`, `notice`): añadir `"wait_until_rendered_to_play": true` al primer paso de cada
  cadena de animación del aviso (o dispararlas con `play_event`), para que no animen mientras está oculto;
  revisar los 15 bucles; reducir las texturas del aviso (p. ej. ≤1024 px de lado; hoy 1984×1736, 2040×660,
  1830×620, 1824×610×2, 1280×720). Ganancia esperada: la mayor de todas (por fotograma y por apertura).
- **Experiencias / Venue**: si quieren, `wait_until_rendered_to_play` en sus animaciones de apertura y
  `binding_condition` en bindings que no cambian durante la vida del formulario. Warland API los recoge al
  regenerar el enrutador (la deriva lo comprueba).

## Cómo verificar en juego

1. **Separar causas sin tocar nada**: abrir el Cajero ATM (custom_form: no pasa por el enrutador ni crea el aviso)
   varias veces seguidas y comparar con abrir el libro del bastón / cuaderno / bestiario. Si el ATM nunca da tirón
   y los long_form sí, el coste está en el árbol del enrutador (causas 1–2).
2. **A/B 0.1.4 → 0.1.5**: abrir y pasar páginas 20 veces en el libro del bastón, el cuaderno y el bestiario con cada
   versión; anotar tirones. Esperado: diferencia pequeña o imperceptible (0.1.5 solo quita la parte de Warland API).
3. **Regresión de A**: cada formulario debe mostrar su diseño, no el de otro ni vacío (ver checklist de
   `evidencias/0.1.5/README.md`). Si alguna ruta marcada o heredada sale vacía o cae en el libro de Cajero,
   "once" se evalúa antes de tener el título: volver a 0.1.4.
