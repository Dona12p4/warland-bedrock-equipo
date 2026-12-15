# Pareja de Dagas aprobada · integración0.1.60

**Resultado posterior:** el nuevo vídeo Arma confirma invisibilidad FP/TP en 0.1.60: **Falla [ind][PC]**. [Corrección y prueba vigente](dagas_visibilidad_0_1_61.md). Las verificaciones técnicas inferiores no validaron la presentación.

**Diseño aprobado por el usuario el04/12/2026; integración instalada en 0.1.60; cliente Por validar.** Confirmación: «Las vistas de las dagas me gustó mucho puedes incluirlas pero las dos». Aprueba las vistas R4 de la pareja y pide una reproducción fiel en Blockbench. R4 se conserva como fuente histórica sin sobrescribir; su etiqueta original de propuesta precede a esta aprobación.

## Alcance

La revisión R5 adapta el modelo editable R4 al ítem existente `warland_meteor:shadow_daggers`. Conserva forma,28cubos por daga, caras/UV y PNG aprobado. Incluye **dos dagas visuales**; no crea otro ítem, no equipa la mano secundaria ni duplica daño. Se preservan las mecánicas de0.1.59, incluida la recarga de Paso Umbrío de5s.

El usuario confirmó que enR3 la mano secundaria estaba vacía pese a verse una sola daga: **Falla [ind]**. La revisión anterior combinaba una condición de visibilidad compleja y un desplazamiento FP calculado con un anclaje de estudio no comprobado en cliente. No se afirma una causa exacta demostrada.

## Rig y visibilidad integrados

- FP: una raíz ligada a la mano principal, marco de pose común y ambas dagas como hijas; separación lateral dentro de ese mismo espacio.
- TP: una raíz por mano, conservando el agarre en el mango.
- Cuatro copias de la pieza (dos FP y dos TP),112cubos de recurso y56visibles como máximo cuando la secundaria está libre. La cámara elige la pareja correspondiente.
- Consulta de offhand en una sentencia independiente, con un único cambio de contexto `owning_entity->`; después se compara el resultado con0. Se elimina la comprobación redundante de nombre/slot.
- Un objeto real en la mano secundaria conserva prioridad; solo se oculta la daga visual izquierda, sin manipular inventario.

La [consulta oficial de offhand](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/molangreference/examples/molangconcepts/queryfunctions/query_is_item_equipped?view=minecraft-bedrock-stable) admite `'off_hand'`: no era un argumento incorrecto. La [guía comunitaria de Molang avanzado](https://wiki.bedrock.dev/documentation/advanced-molang.html#operators) advierte sobre varias referencias `->` en una sentencia; simplificarla elimina ese riesgo, pero no demuestra por sí solo la causa en el vídeo. [Mojang documenta](https://mojang.github.io/bedrock-samples/Animations.html) que las reglas de visibilidad posteriores sobrescriben anteriores cuando coinciden.

[Fuente aprobada R4](../../models_src/items/weapons/shadow_daggers/revision_04/README.md) · [Fuente de integración R5](../../models_src/items/weapons/shadow_daggers/revision_05/README.md).

## Comprobación y límite

Se comprobaron exportaciones MCP, correspondencia de cada copia con los cubos/UV aprobados, referencias BP/RP, selección FP/TP, hashes de recursos ajenos y carga aislada/compartida. Las pruebas booleanas no ejecutan el parser Molang del cliente; un servidor sin Player no valida visibilidad, FOV, skins ni agarre. **Todo el nuevo encuadre queda Por validar.**

## Una prueba visual, un jugador

Usar las Dagas existentes; no requiere forjarlas otra vez. Registrar dispositivo, cliente y si se sostiene algo en secundaria. No hace falta volver a probar todas las mecánicas por un cambio visual.

| Caso | Esperado | Resultado |
|---|---|---|
| FP, secundaria vacía | Dos dagas del diseño aprobado, una a cada lado y centro libre | No probado |
| FP caminar y un golpe | Mangos coherentes con la postura; ninguna daga desaparece ni cruza la cámara | No probado |
| TP frontal/lateral | Una daga por mano, sin atravesar el cuerpo | No probado |
| Equipar escudo/mapa real y retirarlo | Se conserva el objeto; izquierda visual se oculta y vuelve al dejar la secundaria vacía | No probado |
| Cambiar de ítem y volver, alternar FP/TP | Aparece solo la pareja de la vista activa, sin copias superpuestas | No probado |
| Un Paso Umbrío | Conserva partículas, movimiento y HUD de recarga5s; no modifica ataque | No probado |

Avisos de la habilidad conservados: `Paso Umbrío · 5 s`, `Paso Umbrío · Listo · Usar`, y ante bloqueo `Paso Umbrío: camino bloqueado.`. Pasiva de escudo, forja personal, recarga completa de la primera pareja al reconectar y Hito0A mantienen sus pendientes. Ningún hito Hecho.

## Entrega técnica

**618 pruebas pasan**; MCP sin errores ni advertencias; fidelidad de cuatro copias comparada independientemente. 76 JSON/182 archivos: 7 cambian y 175 quedan idénticos. Carga BDS aislada y compartida sin errores nuevos; Sports 1.10.50 cargado, TCP 19132 abierto. 182 archivos idénticos entre compilado, paquete y servidores; 1805 protegidos intactos. Respaldo `venue/integracion_servidor/respaldos/20261204_183853_996438186`. SHA `c482cba58e3ec49b37b943ebe9c99b8dfbaf968971a5bbb732c686e1942c85d1`.

[Guion único](dagas_pareja_aprobada_0_1_60.md) · [Evidencia](../../evidencias/0.1.60/README.md). Diseño aprobado; visibilidad, agarre y encuadre **Por validar en cliente**. Pruebas automáticas y estudios sin jugador no los validan. Pasiva de escudo, forja personal, recarga completa al reconectar de la primera pareja e Hito 0A pendientes. Ningún hito Hecho.

