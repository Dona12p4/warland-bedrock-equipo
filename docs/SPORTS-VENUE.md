# Sports y Venue en WARLAND 3

El complemento completo se distribuye en un solo archivo `WARLAND.mcaddon`, con un paquete de comportamiento y uno de recursos. Las carpetas Sports y Venue son fuentes internas. Un servidor o una partida que ya use WARLAND necesita actualizar el complemento completo una sola vez.

## Acceso en la beta

| Acción | Comando |
| --- | --- |
| Jugar fútbol o Ultimate | `/warland:deportes` |
| Consultar la agenda | `/warland:agenda` |
| Recibir el bestiario con permisos de comandos | `/give @s warland_venue:bestiario` |
| Abrir los eventos como operador | `/warland:venue` |
| Consultar el estado como operador | `/warland:venue_estado` |

Para practicar fútbol, coloca el balón `warland:soccer_ball`. Sujeta `warland:soccer_boot`, mira el balón de cerca, mantén pulsado usar y suelta. Para lanzar el disco usa `warland:frisbee`. La cancha comprueba el inventario al entrar. Guarda en la taquilla lo que no corresponda al deporte.

Las órdenes de Venue para operadores comparten el prefijo `warland:venue_`. Las partidas nuevas comienzan con la programación automática desactivada. Cuando habilites eventos con cambios de terreno, revisa sus exclusiones y el área de impacto. El paquete conserva los identificadores originales de bloques, objetos y entidades.

## Qué se midió

Se probaron Sports 1.10.50 y Venue 0.1.144 del commit `6978b52`. La versión 0.8.48 resolvió el registro de comandos y la integración de los formularios. La 0.8.49 conserva los mismos scripts de ambos módulos. La 0.8.50 también mantiene la forja de Brasa, Eco y Corona.

Bedrock Dedicated Server 1.26.70.3, un solo mundo normal de laboratorio por ensayo, 100 ticks por muestra, jugadores simulados quietos y sin evento en curso. Se cuentan únicamente llamadas con Sports o Venue en la pila de ejecución.

| Llamadas al motor | 1 jugador antes | 1 jugador después | 6 jugadores antes | 6 jugadores después |
| --- | ---: | ---: | ---: | ---: |
| Lista de jugadores | 1126 | 200 | 1126 | 200 |
| Búsquedas de discos en el suelo | 100 | 1 | 600 | 1 |
| Lecturas de bloques | 400 | 200 | 2400 | 1200 |
| Lecturas de componentes | 630 | 315 | 3780 | 1890 |

La lista de jugadores se comparte por módulo dentro de cada tick. Una entrada o salida la invalida. La cancha determina una sola vez por jugador si debe comprobar la entrada y aplicar resistencia. El seguimiento del disco usa los eventos de creación, carga y retirada, con una reconciliación por dimensión ocupada cada 100 ticks. Los registros pendientes de inventario se vuelven a comprobar cada tick. Solo los registros vacíos o inactivos descansan, con invalidación al iniciar un impacto y al entrar o salir.

La sonda `tools/probes/performance-native-probe.js` se selecciona con `WARLAND_PERFORMANCE_PROBE=1` y `--menu-probe` en el verificador de laboratorio. Las sondas de funcionalidad son `WARLAND_SPORTS_PROBE`, `WARLAND_VENUE_PROBE`, `WARLAND_FORGE_PROBE` y `WARLAND_PVP_PROBE`. Se ejecuta una por arranque. La instrumentación no se incluye en el complemento.

Las cifras describen la actividad de los scripts en reposo. Siguen sin medirse los FPS en móviles, la carga de una partida multitudinaria y el pico de renderizado de un evento completo. El arte mantiene su resolución original. Las dos texturas de mayor tamaño en Venue corresponden a la lanza astral y miden 1254 × 1254 píxeles.
