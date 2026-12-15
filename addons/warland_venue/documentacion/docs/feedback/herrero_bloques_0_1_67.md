# Herrero con campamento de bloques · 0.1.67

**Estado: Por validar.** `Herrero.mp4` (47,916733 s) muestra la maqueta de la 0.1.66. El usuario confirma dimensiones/distribución fieles y rechaza su representación como entidades y el acabado de texturas. Este resultado no aprueba el nuevo campamento R3.

Ahora la carpa, yunque, afiladora, barriles, alto horno y demás piezas son 33 bloques `minecraft:`. Únicamente el herrero es entidad. Lana y estaciones emplean texturas nativas del cliente. El NPC conserva tamaño y detalles astrales, con cara, piel, delantal y piernas derivados del herrero vanilla. Martillo ajustado al yunque de un bloque de alto. R1/R2 y versiones publicadas conservadas.

En esta entrega sigue siendo una preview de Desarrollo: estaciones cerradas, sin forja pública, calendario, santuario ni armaduras. Conserva la exigencia de un claro plano de 7 × 7 con 3 de altura libres; no aplana ni despeja construcciones. La posición elegida queda unos 7 bloques delante del administrador. No modifica inventarios. Colocación y retirada: hasta seis celdas por tick, con registro persistente previo; recuperación tras recarga. Las posiciones cambiadas por terceros se conservan. Un contenedor con objetos permanece hasta vaciarlo y repetir «Retirar preview».

## Comprobaciones técnicas

El primer ensayo BDS detectó que la valla de abeto recalcula conexiones al tocar bloques contiguos; la igualdad absoluta causaba recuperación prematura. Se admite exclusivamente ese cambio automático de cuatro conexiones en vallas de abeto, conservando comparación de material y restantes estados. Prueba de regresión incluida. Un jugador que entre durante la colocación también interrumpe y recupera la construcción, sin teletransporte.

La sonda aislada comprueba resolución de estados vanilla, rechazo de un cofre previo conservando sus tres diamantes, 33 bloques reales/un NPC/cero entidades de carpa, conservación de cuatro diamantes en barril durante retirada, retirada posterior y recuperación tras reinicio. Son comprobaciones técnicas; no validan aspecto, contacto del martillo o percepción del jugador. Logs e integridad en [evidencias](../../evidencias/0.1.67/README.md).

## Una prueba breve · un administrador, 30–45 s

`/warland_venue:menu` → Desarrollo → Herrero y campamento · Preview.

| Orden | Acción / resultado esperado | Resultado |
|---|---|---|
| 1 | Colocar delante de mí en un claro 7 × 7; un herrero y carpa/estaciones con aspecto vanilla. | No probado |
| 2 | Rodear carpa, yunque y afiladora: tienen volumen y colisión de bloque; comprobar tamaño y textura del NPC. | No probado |
| 3 | Observar unos segundos el martillado: contacto razonable con yunque, sin entrar en el cuerpo del herrero. | No probado |
| 4 | Retirar preview: desaparecen campamento y NPC, suelo previo conservado. | No probado |

Avisos exactos:

- `[Venue] Preparando el campamento de bloques vanilla.`
- `[Venue] Campamento vanilla colocado: un herrero y bloques reales. Prueba visual, sin forja ni zona neutral.`
- `[Venue] Campamento retirado. Se recuperaron sus posiciones; los cambios ajenos se conservan.`
- Lugar ocupado: `[Venue] La preview necesita un claro plano de 7 × 7 con 3 bloques de altura libres. No se despeja ni se aplana el terreno.`
- Recuperación de contenido: `[Venue] Retirada pendiente: hay objetos en un contenedor del campamento. Retíralos y pulsa Retirar preview otra vez.`

Registrar **Pasa / Falla / Rechazo conservador / No probado**, dispositivo [PC]/[móvil], versión/modo gráfico, aviso literal y qué había cerca. No hace falta repetir armas ni meteoritos en este lote. Después de la aceptación visual siguen la forja personal segura y el diseño de protección del campamento; no se abren por esta prueba.
