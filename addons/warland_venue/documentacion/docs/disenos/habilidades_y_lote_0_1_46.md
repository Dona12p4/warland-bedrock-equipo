# Habilidades, drenaje y lote funcional · 0.1.46

3 de diciembre de2026. El usuario acepta TP0.1.45 [ind] y autoriza los dos siguientes puntos: mejorar lectura de habilidades y comprobar controles/costes/recargas/objetivos. Después pide que Marchitamiento drene la vida progresivamente. **Implementación y comprobación técnica completas; lote de cliente Por validar.** FP/TP aceptadas permanecen exactamente iguales.

## Drenaje solicitado

Usar Guadaña reserva su cooldown de14s y comienza **cuatro pagos de1HP (medio corazón)** separados por4ticks:16ticks, aproximadamente **0,8s a20TPS**. No se cobra todo al pulsar. Cada paso lee la salud actual, conserva curación/daño ajenos y confirma el pago; muestra avance y6 partículas rojo-violetas. Se mantiene el requisito inicial de salud **mayor que4HP**.

Solo después de los4 pagos (total4HP) empieza la carga de **5s completos**. Antes, un golpe es normal y no aplica Wither por esta activación. El objetivo principal recibe WitherII durante60ticks únicamente tras un impacto principal permitido con daño; no hay daño extra sobre el principal. Los hasta2 secundarios conservan4 de daño y la selección anterior.

Si la salud queda en1HP o menos antes de un paso, no se cobra ese paso ni se concede carga. Cambiar de ranura/copia, entrar en cámara, salir, morir o recargar el script interrumpe el drenaje; no se completará sobre otra arma o una nueva instancia de Player. **Se conserva la recarga y la vida ya consumida, sin reembolso automático.** Si falta vida, el drenaje nunca da el golpe final al portador; daño externo puede matarlo. Un fallo de escritura no concede carga. El intervalo se mide en ticks: bajo TPS puede durar más de0,8s; no se promete tiempo de pared exacto. La recarga se sigue midiendo desde la activación con DP, sin nueva forma de saltarla.

Es un cambio solicitado de la temporalidad del coste; el total4HP y la recarga14s no cambian. No se han añadido armaduras, armas, forja personal ni PvP regional.

## Señales y HUD

| Estado | Señal |
|---|---|
| Pulso | Onda turquesa frontal de40 partículas, 0,42s y hasta3,99bloques; misma dirección horizontal/cone90° del código. Caduca al contactar terreno. No es un proyectil de daño ni un indicador exacto de impacto. |
| Caída Lenta aplicada | Anillo turquesa de12 motas ascendentes en cada objetivo confirmado; vida0,7s. |
| Drenaje | 6 motas rojo-violetas por pago, vida0,22s; HUD indica0/2,0,5/2,1/2,1,5/2 corazones. |
| Carga completada | Contracción violeta de18 partículas/0,35s y sonido; comienza el contador5s. |
| Carga disponible | 4 motas discretas cada0,5s mientras se sostiene la pieza y sigue cargada. |
| Marchitamiento aplicado | 16 trazos violetas descendentes/0,6s en el principal, más aviso de éxito. |
| Secundario dañado | 8 chispas breves/0,22s por secundario efectivamente dañado. |

La señal de carga va delante, abajo y a la derecha de la mirada; es una aproximación de mano, no un locator leído del modelo del cliente. No ocupa la mira tanto como el emisor anterior. Texturas existentes y6 IDs previos conservados; nuevo ID propio `warland_venue:void_drain`. Sin entidades auxiliares ni consultas extra de objetivos.

HUD: control de activación cuando está listo, resultado del Pulso, cuenta atrás de carga, consumo/agotamiento y recarga. Todos los caminos ceden a cámara y equipos `warland_red`/`warland_blue`, también al activar. Fallos de HUD/partículas no alteran pagos, recargas ni daño. Los mensajes exactos están en [el guion](../pruebas/PRUEBA_HABILIDADES_0_1_46.md).

## Evidencia técnica

**522 pruebas automáticas pasan**, incluidas11 nuevas de drenaje, controles mantenidos, bordes de coste, nueva instancia Player con DP, obstáculos/objetivos, HUD Sports y errores cosméticos/escrituras. El test de caducidad contempla el intervalo de refresco del HUD; una primera expectativa a4s exactos se corrigió a4,25s para observar la actualización ya programada, sin alterar la duración del juego.

[BDS1.26.62.1 aislado](../../evidencias/0.1.46/bds_abilities.log): Caída Lenta0/Wither1 durante60ticks, devolución real de `addEffect` como objeto, coste de durabilidad12, daño nativo4 sobre entidad sin armadura y lectura de componentes. La Guadaña registra categoría propia y14ticks de cooldown de ataque; la lanza vanilla devuelve23ticks en este motor. Las siete llamadas de partículas no lanzan error. La sonda no tiene Player: **no acredita interfaz, ritmo visual del drenaje, móvil, render, inmunidades ni reconexión real de jugador**. Los cuatro pagos nativos de salud de esa sonda son inmediatos sobre una vaca aislada; la secuencia temporal real del adaptador se comprueba con dobles y sigue pendiente de cliente.

[Comparación](../../evidencias/0.1.46/cambios_paquete.json):13 archivos añadidos/modificados,144 idénticos. Solo adapter/config de habilidades, partículas y tres archivos de versión. Ítems BP, modelos, texturas, animaciones, attachables, lanza, forja y meteorito conservados. Respaldo de fuentes anteriores en `evidencias/0.1.46/respaldo_fuentes/`; paquete0.1.45 inmutable.

## Fuentes y límites

La [API System](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/system?view=minecraft-bedrock-stable) define temporizadores por ticks; la documentación de partículas admite [velocidad vectorial](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/particlesreference/particlecomponents/minecraftparticle_initial_speed?view=minecraft-bedrock-stable), [colisión/expiración](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/particlesreference/particlecomponents/minecraftparticle_motion_collision?view=minecraft-bedrock-stable) y [emisión en anillo](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/particlesreference/examples/particlecomponents/emitter_shape_disc?view=minecraft-bedrock-stable). Se conservan los format_version existentes. Se usa movimiento dinámico; no se depende de motion_parametric para partículas invocadas manualmente.

Máximo de partículas custom por Pulso con8 afectados:40+8×12=136 repartidas en menos de0,7s, además de partículas nativas de poción. El rendimiento con varios jugadores y móvil es **por confirmar**. La colisión visual del cliente no sustituye al raycast de selección del servidor; la onda es una señal del lanzamiento. Regeneración ajena puede compensar parte de la bajada visible de corazones, sin reducir lo realmente cobrado por los pasos.

## Validación pendiente

[Un solo lote funcional](../pruebas/PRUEBA_HABILIDADES_0_1_46.md), recomendado individual primero y auxiliar después. No repetir forja ni meteorito. Los casos técnicos pasan; todos los casos de cliente nuevos empiezan **No probado**. Nada se marca Hecho. Forja personal/Hito0A y Arco/Dagas siguen fuera de este tramo.
