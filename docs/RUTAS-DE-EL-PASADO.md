# El Pasado y su red de hielo

Propuesta local 0.8.63 para WARLAND 3 BETA. El terreno de esta entrega se incorpora a una copia de la dimensión existente. No hay que reiniciar el mapa. El complemento por sí solo no contiene los chunks.

## Recorrido

La boca violeta se encuentra en X 212, Y 63, Z −782 en las ruinas y en X 1236 en el recuerdo intacto. El jugador conserva su origen al cruzar. Sigue el camino de hielo hacia X negativa desde 28, 115, −96 y llega al cartel de El Reino en −135, 115, −96.

| Destino | Camino desde el cruce | Llegada y regreso |
| --- | --- | --- |
| D | Norte hasta Z −222 | El túnel desemboca en −1055, −45, −1771. Las trampillas originales se conservan. Acércate al umbral desde el suelo de hierba para volver a −134, 115, −221. |
| Antiguo End | Ramal de la derecha en Z −125 | Los dos paños morados tienen luz y animación. Cruzarlos no lleva a ninguna dimensión. |
| B, cartel | Sur hasta Z −31 y luego oeste hasta X −260 | Llegas a la estación del portal de X −2007. Regresas junto al cartel. |
| B, fondo | Rodea el portal del cartel por el pasillo lateral y sigue al oeste hasta X −350 | Llegas al portal de la orilla en X −2805. Al volver, apareces junto al acceso del fondo. |

Los dos accesos de B llevan a la misma región, que se puede recorrer libremente. Para volver a la ciudad sigue el túnel hacia X positiva y cruza el portal de X 30. El bloqueo de bloques y de inventarios de la visita sigue activo. La luz blanca del recorrido anterior conserva su destino.

## Alcance del terreno

Se usó el último guardado cerrado de «02 - WARLAND I - RUINAS - CREATIVO». La copia conserva los carteles, el cierre en el giro y la retirada del portal intermedio en Z −66. Se terminó el tramo sur y oeste con hielo azul y compacto alternos, madera, escaleras de ladrillos de piedra y puntos de luz. Los accesos sin viaje y los portales de granjas se conservan como escenografía. El atlas del cliente contiene la textura y el flipbook vanilla «portal». No se ha revisado el resultado gráfico en el cliente.

| Zona | Centro horizontal | Radio jugable | Chunks originales | Completados con la semilla |
| --- | --- | ---: | ---: | ---: |
| B | −2007, −263 | 828 | 2739 | 6128 |
| D | −1055, −1771 | 291 | 909 | 291 |
| Túnel | Huella original | Por tramos | 68 | 0 |

El centro de B se tomó del portal de superficie más próximo a la proyección del cartel del Nether. El radio llega a los dos puntos proporcionados. En D se añadieron los dos chunks solicitados al radio de 259 bloques. Los bordes del terreno se prolongan por fuera del límite transitable. El control conserva el último punto dentro de cada zona y devuelve al jugador si intenta salir. La semilla permite generar terreno natural en huecos. No permite reconstruir modificaciones de jugadores que faltaban en el archivo original.

## Preparación y prueba

- Rama local `codex/rutas-pasado-0863`. Juego `cce7dab`. Incluye el enlace del Titán instalado en 0.8.61 y la propuesta anterior de raíces y extracción con netherita. Mercado decorativo y consulta enlazada de la guía quedan independientes.
- Fuentes en `~/.codex/worktrees/administracion-inventarios/WARLAND`. Candidato `.local/rutas-63b`. El archivo de terreno es `.local/routes63/rutas.zip`, separado de los dos packs unificados. El delta no contiene jugadores ni registros globales.
- Informes, plano y matriz de verificación en `outputs/rutas-pasado-20261213` de la raíz principal de WARLAND. Fuente cerrada en `backups/rutas-ruinas-fuente-20261213/world`. La copia de ensayo aislada no se instala.
- Para probar otro respaldo cerrado se crea una copia de trabajo bajo `.local` con `level.dat`, `db` y el marcador `.warland-past-stage`. El respaldo debe tener la dimensión registrada con ID 1000 y la puerta original de obsidiana. Ejecutar `python tools/past_routes_terrain.py apply --project <raiz-con-runtime> --stage <copia> --delta .local/routes63/rutas.zip` únicamente sobre esa copia. El proceso rechaza solapamientos en los sectores nuevos. Verificar la conservación íntegra de los registros previos salvo las cuatro secciones de las dos bocas de la ciudad.
- Las pruebas utilizan `WARLAND_ROUTES_PROBE=1` y `--menu-probe` en el laboratorio con `--closed-world`. La selección de minería y el primer recorrido se ejecutan por separado. Usar `node --test tests/past_routes.test.mjs` para los límites y el paso lateral.
- Queda pendiente cualquier instalación. Se debe conservar el estado más reciente, preparar cada partida por separado sobre un respaldo nuevo y coordinar el turno. No restaurar datos de laboratorio ni reusar el instalador del reinicio de la temporada.
