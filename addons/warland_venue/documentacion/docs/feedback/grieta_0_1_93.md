# Grietas del Vacío · 0.1.93

En «Grieta test», hacia 4:02, el descansillo inferior queda oscuro junto al núcleo. Hacia 4:33 se distinguen bien los niveles horizontales de la sala, pero cuesta identificar adónde conduce cada lado. La galería nueva conecta los descansillos por detrás del ventanal norte. A medio camino se ve de nuevo el altar. Al oeste hay madera, musgo y faroles cálidos. Al este hay basalto, amatista y faroles de almas. Sobre la salida se distingue un remate de cobre. Se puede completar el recorrido sin botas.

## Referencias de diseño

En la imagen *Foundry Entrance* se reconocen las dos escaleras por el color de los peldaños y por los pilares que las enmarcan. La cámara de Venue usa esa idea en los cambios de dirección, donde se decide qué camino tomar. La visita al altar sigue siendo el objetivo de esta sala. [Galería de When Dungeons Arise](https://modrinth.com/mod/when-dungeons-arise/gallery).

Para el recorrido se consultaron el diseño de niveles de Mojang y las mazmorras de YUNG. Para el núcleo se examinó un modelo pequeño de Alex’s Mobs como referencia de economía de geometría. La pieza turquesa de Venue usa un cubo orientado en punta con seis caras texturizadas y conserva sus 500 HP. [Minecraft Dungeons](https://www.minecraft.net/en-us/article/the-road-dungeons) · [YUNG’s Better Dungeons](https://modrinth.com/mod/yungs-better-dungeons) · [Modelo de Alex’s Mobs](https://github.com/AlexModGuy/AlexsMobs/blob/1.20/src/main/java/com/github/alexthe666/alexsmobs/client/model/ModelVoidWormShot.java) · [Vista del núcleo](../../evidencias/0.1.93/nucleo.png).

## Prueba en una sola visita

Un operador en una pradera del Overworld. Entra en `/warland_venue:desarrollo` → **Grietas del Vacío**, recibe las botas del nivel que quieras probar y elige **Abrir grieta cerca de mí**. Las cuatro comprobaciones caben en la misma visita.

| Acción | Qué observar | Resultado |
|---|---|---|
| Entrar y bajar al primer descansillo. | Poder distinguir el cristal, el ventanal del fondo y por dónde bajar al altar. | No probado |
| Entrar a la galería por la capilla de madera y salir por la de amatista. | Se ve el altar desde el mirador y se puede volver por la otra escalera. | No probado |
| Con las botas, esprintar y saltar. Volver a saltar durante los 5 s de recarga. | El primer salto describe un arco continuo. El segundo tiene la altura normal si no llevas otra poción. | No probado |
| Desde el altar, localizar la salida por el remate de cobre o terminar la defensa. | El núcleo se distingue durante el combate y se puede volver al exterior. | No probado |

En BDS 1.26.70.3, las trayectorias de Impulso I y II coincidieron con Salto II y III durante 22 ticks medidos por salto. Las alturas fueron 2,52 y 3,29 bloques. Se comprobó la conservación de una poción externa y la actualización de la descripción de unas botas antiguas. El BDS registró impactos tanto del acechador como del arquero, entrada, salida y restauración de dos respaldos después de reiniciar. La visibilidad y sensación de movimiento requieren cliente. [Salto](../../evidencias/0.1.93/salto_bds.log) · [Cámara y oleada](../../evidencias/0.1.93/grieta_bds.log).
