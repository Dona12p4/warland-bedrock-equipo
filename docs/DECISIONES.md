## Mapa del equipo · Beta 0.8.127 · 22 de diciembre de 2026

La [descarga del día 1](https://github.com/Dona12p4/warland-bedrock-equipo/releases/tag/world-20261222-083110) corresponde a los [37 módulos de la beta](https://github.com/Dona12p4/warland-bedrock-equipo/tree/6eeda99b3f759a1a7cbeabb926fa6b213e73f6ce/packs). El ZIP contiene 3.794 archivos de los paquetes, dos referencias de carga y los seis archivos originales del mundo de laboratorio. Conserva el lobby y El Pasado sin incluir perfiles, inventarios ni progreso personal.

Se conserva la base pública de la 0.8.106 y se actualizan los módulos y el orden de carga. El identificador de la descarga y su SHA-256 quedan en [world-release.json](../world-release.json). El historial y las aportaciones se detallan en [la revisión de la beta](APORTES-DONA12P4-08127.md).

## Integración de la beta 0.8.124 · 15 de diciembre de 2026

Se conserva el [flujo de equipo](FLUJO-EQUIPO.md) y se compara la versión instalada con los módulos de Dark por ruta y contenido. Sports y Venue se cargan una vez desde packs. Se mantienen el instalador para Linux, la caché verificable de estructuras y las sondas en tools/probes. El [inventario de la entrega](BETA-08124.md) identifica los aportes y el alcance de las pruebas.

## Picos y portales · 0.8.106 · 14 de diciembre de 2026

La [progresión minera y los portales](PICOS-Y-PORTALES.md) se integraron con la Guía, el Observatorio, los deportes y la fauna de la 0.8.105. Se verificaron los 5.810 archivos de la entrega unificada en WARLAND 3 BETA, Shared y el complemento exportado. El cambio desde la 0.8.104 conservó los 46 archivos externos a paquetes y referencias, incluidos los 38 de la base de datos. El servidor independiente conserva su versión anterior.

El equipo trabaja con 37 módulos públicos y el mapa de laboratorio sin perfiles personales. La preparación del laboratorio aplica los paquetes del código seleccionado. El mundo jugable y sus respaldos se conservan fuera de GitHub.

## Mapa de laboratorio · 0.8.106

La [descarga de equipo](https://github.com/Dona12p4/warland-bedrock-equipo/releases/tag/world-20261214-223016) contiene los 37 módulos públicos de la 0.8.106. Se conservaron byte por byte los seis archivos de terreno y configuración de la base pública anterior. El mapa empieza en el día 1 con el lobby y El Pasado. No contiene perfiles ni progreso de la partida privada. Ejecuta PREPARAR-EQUIPO en un clon aparte para preparar el audio local. El preparador comprueba la huella de los 3.446 archivos empaquetados mediante el SHA256 del ZIP en `world-release.json`.

## Mapa de equipo actualizado · 14 de diciembre de 2026

La [descarga del laboratorio](https://github.com/Dona12p4/warland-bedrock-equipo/releases/tag/world-20261214-204314) incluye la base de la partida nueva de ese día y los 37 módulos públicos de la 0.8.104. Conserva 137 chunks de la zona del lobby y 11.282 de El Pasado. El día inicial es el 1. Se excluyen perfiles, inventarios personales, textos privados, órdenes almacenadas y progreso de jugadores. El mapa anterior del 8 de noviembre sigue en el historial de versiones.

Usa la referencia de `world-release.json` con la preparación del equipo. El paquete público omite las grabaciones privadas y las colecciones externas. Para comprobar la generación de las colecciones completas se necesitan las fuentes locales verificadas.

## Desarrollo desde un clon limpio · 0.8.104

El laboratorio nuevo usa la misma versión del motor que la prueba de integración. Una instalación previa conserva su registro y su mundo. Las cinco fuentes de exploración se preparan por separado, con descarga voluntaria y verificación SHA-256. Se conservan los identificadores y el orden de los 37 módulos. Las sondas de Bedrock están en `tools/probes/`.

## WARLAND 0.8.82 · Organización de la fuente · 14/12/2026

Conservar las rutas de los 37 módulos y sus identificadores. Agrupar las sondas nativas en `tools/probes/` y documentar los puntos de entrada. Usar referencias de prueba reproducibles en clones nuevos y Bedrock 1.26.70.3 solo para el ensayo aislado en Linux. Las copias persistentes conservan su configuración. Excluir exportaciones, cachés, mundos y materiales de audio restringidos del código público.

## El Pasado y movilidad en el Umbral · 0.8.81 preparada · 13/12/2026

Sin instalación. WARLAND 3 BETA, Shared y el export oficial continúan con la base 0.8.80. Mantener el servidor 19152 aparte. Se requiere una orden para instalar, comprobar de nuevo la versión y hacer el respaldo de la partida cerrada. No hay migración de terreno ni reinicio de jugadores. Sin publicación en GitHub ni Pages.

El mensaje privado «[Dios]: Sigue la luz» aparece con una sola nota al recuperar el control en la cueva. El aviso inferior «Busca la luz» se renueva sin sonido cada segundo mientras se camina. Vuelve al reconectar y tras la escena del Titán. La salida lo retira para ese jugador. Los avisos de equipo ceden la barra durante el recorrido.

En el Umbral se bloquean el Gancho de muda, el planeo y las ráfagas de la Capa de los Céfiros, Paso Umbrío de las dagas, Impulso Cinético de las botas y el impulso del Tótem del Rugido Primordial en terreno difícil. Se mantienen el ataque de las dagas, la protección del peto y el rugido. No se elimina equipo ni se cancelan las pociones de otros sistemas.

El paquete único está en outputs/luz-movilidad-0881-20261213/WARLAND.mcaddon de la raíz. SHA256 65cbb3e4a14a9042098fb01553efd5597c8aa069eea96e1468958c2cf438f824. Fuente local codex/pista-el-pasado-0881 en ~/.codex/worktrees/administracion-inventarios/WARLAND. Juego de8c079, candidato .local/luz-81c, 2770 archivos con las mismas UUID y 15 rutas actualizadas o nuevas. Informes en la misma carpeta de outputs.

Pasaron 164 pruebas del proyecto, 11 pruebas de Node y la revisión de 37 módulos. BDS 1.26.70.3 con 356 registros por ensayo, 142 comprobaciones de recorrido y 28 de población y movilidad, sin errores y con cierre correcto en las rondas finales independientes. La prueba nativa de movilidad comprueba el uso del gancho y las dagas y la conservación de la capa y las botas. Se probó la lógica del planeo, salto cinético, terreno difícil y prioridad del aviso con eventos simulados en Node. Sin verificación visual en el cliente ni prueba en dispositivo móvil.

En la ejecución concurrente previa, la tormenta provocada por la propia prueba en el mundo normal produjo un rayo que la sonda del puente contabilizó durante la película. El otro ensayo completó las 28 comprobaciones pero detectó el cierre del primer laboratorio. Se repitieron los dos por separado con el mismo complemento y las mismas comprobaciones.

## El Pasado, Guía, armaduras y administración · 0.8.72 preparada · 13/12/2026

Candidato local sin instalar, sobre la 0.8.67. Incluye la Guía de 0.8.69, el reparto de parcelas, su X de eliminación y el campo de equipos de 0.8.70 y el nombre breve de 0.8.71. Para una futura instalación única, comprobar de nuevo la base oficial, recibir la orden del usuario y respaldar con Minecraft cerrado. No superponer las versiones de prueba. WARLAND 3 BETA, Shared, el export y el servidor 19152 no se modificaron. Sin paridad con el servidor. Sin publicación en main ni Pages.

Fuente local codex/experiencia-0872, juego e74e403 con las siluetas clásicas de 16 × 16 para las 33 piezas. Las armaduras equipadas conservan su aspecto. Candidato ~/.codex/worktrees/bitacora-jugador/WARLAND/.local/experiencia-72d con 2747 archivos. SHA256 5309725c3339ba41464244e8b050e44cf6f37947f572dd2bafde05fc23e2cf1f. Ver docs/EXPERIENCIA-0872.md y outputs/experiencia-0872-20261213 de la raíz. La propuesta de ventas y ventajas de la primera semana se mantiene fuera del juego.

Pasaron 157 pruebas de proyecto y seis rondas principales en Bedrock 1.26.70.3, con 356 registros por ronda y 579 comprobaciones específicas. Durante la preparación de El Umbral se repitió en cinco ensayos el aviso previo de límite de chunk incompleto. Al repetir las 57 comprobaciones de habilidades en la copia cerrada del laboratorio no apareció. El recorrido de El Pasado confirmó su precarga de 99 columnas. La Guía HTML se verificó en 12 tamaños de pantalla. Tras incorporar la X se repitió el menú con 106 comprobaciones. Desde entonces solo cambiaron los 33 PNG del inventario, idénticos a los de Guia.html. Ver auditoria-16.json. No instalar las variantes 72a, 72b o 72c. Sin prueba visual de Minecraft ni en dispositivos Android físicos.

## Guía subrayada · 0.8.69 preparada · 13/12/2026

La descripción se lee como un párrafo con referencias subrayadas. Solo los contenidos propios de WARLAND tienen destino. Los nombres de Minecraft quedan en texto normal. En la mesa y los hornos se conservan los iconos de todos los ingredientes necesarios, pero solo los del paquete reciben selección. Se respetan la comprobación de descubrimiento y el historial de cada sesión. La vista web y la Bitácora comparten el índice de referencias.

## Enlace del Titán en el puente · 0.8.61 instalada · 13/12/2026

Instalación solicitada y verificada en WARLAND 3 BETA, Shared y exports/WARLAND.mcaddon, con el cliente cerrado. El respaldo en backups/coloso-enlace-0861-20261213 de la raíz conserva el mundo completo, Shared y el export anterior 0.8.58. Los 2694 archivos coinciden, con 2 altas, 8 cambios y ninguna retirada. Los 15 archivos de la partida fuera de los paquetes y sus referencias permanecieron idénticos, incluidos los 7 de la DB. Sin abrir LevelDB ni reiniciar jugadores o terreno. Servidor 19152 aparte y sin cambios. Sin publicación en main o Pages. Informes de cierre en outputs/coloso-enlace-0861-20261213/installation.json, installed-packs.json y final-audit.json. El archivo preparation.json documenta la preparación anterior.

Se instaló únicamente el enlace del Titán sobre la versión oficial 0.8.58. Las propuestas independientes de mercado, minería, guía y rutas quedan separadas. Para la siguiente entrega usar la nueva base instalada y conservar los commits 01aa756 y f5e15a9 de codex/coloso-enlace-0861. No repetir el reinicio ni ejecutar instaladores preparados para la 0.8.58.

El mismo Titán del puente conserva su postura de subida o de respiración. Durante 40 ticks afloja los puños y gira la cabeza hasta coincidir con los 37 huesos del inicio del gesto. La cámara viaja desde la vista de cada jugador sin teletransportar el cuerpo al punto de rodaje. La ceniza acompaña el encuadre y espera al terreno al reconectar. Permanecen los radios de 35 y 26 bloques, la mirada de 1,5 s para el encuentro tardío, la cámara de la actuación, las partículas, los audios y el TP original. La prueba del enlace requiere el puente en el recorrido de El Pasado. La opción de solo cinemática reproduce la actuación aislada.

Fuente local codex/coloso-enlace-0861 en ~/.codex/worktrees/bitacora-jugador/WARLAND, commits 01aa756 y f5e15a9. Paquete instalado .local/enlace-61b, SHA256 9e0f0ff694e6c18854f7cc90f828fa78202ea209d2b7d30ae3f681a7113c668b. Informes y visor de comparación Coloso.html en outputs/coloso-enlace-0861-20261213 de la raíz. Verificación visual del modelo en el visor local, pendiente dentro del cliente y en Android.

Pasaron 151 pruebas del proyecto y 17 pruebas de Node. Se verificaron 37 módulos y 2819 archivos. Se compararon 288 trayectorias y las posturas a diferentes frecuencias de fotogramas. En Bedrock 1.26.70.3 pasaron 354 controles de registro por prueba, 125 de recorrido y 34 de subida y encuentro tardío. Los dos cierres finales fueron correctos y sin errores. Se comprobó el ZIP de 2694 archivos con 2684 idénticos a la base. Los dos ensayos tienen 2692 archivos idénticos al candidato salvo el arranque y manifiesto de pruebas.
## Raíces, ámbar y minería con netherita · 0.8.60 preparada · 13/12/2026

Candidato local sobre la 0.8.58. No se ha instalado en WARLAND 3 BETA, Shared ni el export. Servidor 19152 sin cambios. La decoración de estudio 0.8.59 queda aparte. Si el estado instalado cambia, integrar primero sobre la última base verificada y repetir pruebas. No repetir el reinicio del mapa. Se requiere respaldo del mundo cerrado antes de instalar.

El ámbar colgante, el antiguo ámbar en raíz y las vetas de Brasa, Eco y Corona exigen pico de netherita. Se cancela la rotura con otra herramienta y se comprueba el pico en las cuatro tablas de botín. El calendario sigue controlando la disponibilidad de la forja. La Guía y el catálogo indican el pico necesario. Se mantiene la minería original de los bloques normales y los eventos.

Se corrigieron las caras superpuestas de siete modelos de raíces y ámbar en el generador y los recursos. Las texturas 16 × 16 y las UV se conservan. En 96 ángulos por modelo se pasó de 3.555 muestras de profundidad coincidentes a cero. Esta prueba de geometría no evalúa el cliente gráfico. Bedrock 1.26.70.3 en una partida desechable con un jugador simulado registró 354 controles de registro y 114 de minería. Las cinco variantes permanecen con diamante y se rompen con netherita. Se probaron por separado las tablas de botín con siete tipos de pico. Pasaron 150 pruebas locales, 21 de Node y revisión de 37 módulos y 2.817 archivos.

Rama codex/mineria-netherita-0860 en ~/.codex/worktrees/administracion-inventarios/WARLAND. Juego f10df99, candidato .local/mineria-60a. El complemento único conserva las UUID y 2.692 archivos, con 17 cambios. SHA256 c7ecec59e21dee60f4301fd67d108788d5f7ba85d041813624859ef5f0edd5e2. Informes y Guia.html en outputs/mineria-0860-20261213 de la raíz. Sin publicación ni control del cliente.

## WARLAND 3 BETA · 0.8.58 instalada y terreno reiniciado el 13/12/2026

La orden de reiniciar el mapa salvo el Nether e instalar lo listo se completó en una sola actualización de la beta, Shared y exports/WARLAND.mcaddon. Esta entrega reúne las preparaciones 0.8.55, 0.8.56 y 0.8.57 sobre la 0.8.54. Incluye los avisos blancos, la luz de La Cuna durante siete días, el Mercado Suspendido de bloques con los vendedores de brazos bajos y la sirena doble orientable. No repetir el reinicio ni aplicar esos candidatos de estudio sobre la 0.8.58.

El respaldo completo verificado está en backups/reinicio-terreno-20261213 de la carpeta principal. world contiene la partida anterior, packs/shared los paquetes anteriores compartidos y WARLAND.mcaddon el export anterior. Se trabajó con el cliente cerrado y se revisó LevelDB en copias aisladas. Se restableció el terreno conservando la semilla, la cronología en día 30, las cuentas, inventarios, modos de juego, equipos y parcelas. Dos jugadores vuelven a La Cuna. De 1.120 chunks del mundo normal se reservaron 89 del lobby. Los 1.021 del Umbral se regenerarán al visitarlos. Se restauraron los 1.147 chunks de las dos versiones del pueblo de El Pasado y se liberaron los nueve de la isla con sus marcas de construcción para que el mercado nuevo se genere en la primera visita. El Nether se conservó sin explorar, con sus datos idénticos. Este cambio intencionado de terreno es excepcional y no se debe incluir en otras instalaciones.

Fuente local codex/reinicio-terreno-0857, compilación 288a5f5 en ~/.codex/worktrees/administracion-inventarios/WARLAND, candidato .local/unificado-58c. Un BP y un RP, mismas UUID, 2.692 archivos comprobados, SHA256 39251f5048a5fd2a81d0905bf2d3f067c58c885e3adbbdf532aeab941da398b4. Informes y Guia.html en outputs/reinicio-terreno-20261213. El servidor 19152 permanece separado y sin cambios. Sin publicación en main ni Pages.

Pasaron 150 pruebas de proyecto y 21 de Node. El catálogo cubre 2.817 archivos de 37 módulos. En Bedrock 1.26.70.3 se verificaron 354 registros por ronda y 80 comprobaciones del mercado y la sirena, 9 de avisos y 10 de iluminación. En copias de la partida reiniciada se comprobó el circuito del Vacío en 96 puntos, el ámbar natural desde espectador y la aparición de las dos vetas de Corona al acercarse el jugador. Sin control del cliente ni mediciones de Android.

## Avisos importantes en blanco · 0.8.55 preparada · 13/12/2026

WARLAND 3 BETA, Shared y el export oficial siguen en 0.8.54. Hace falta una orden separada para instalar con Minecraft cerrado y respaldo verificado. Sin cambios en el servidor 19152, sin paridad con él y sin publicación. No se abrió ni copió la DB de la partida.

Al devolver el control tras la introducción o su repetición, «Sigue la luz» aparece en blanco con la nota nativa note.pling, volumen 0,7 y tono 1. La misma señal acompaña los avisos para repetir el cruce, la orientación del Umbral, el espacio para la brújula, la reaparición bloqueada, las misiones pagadas, invitaciones, pérdida de vida máxima, consumo de seguro y anuncios de eventos. La llegada del herrero conserva su yunque. Cada destinatario recibe todos los textos y como máximo una nota por cada 20 ticks. El chat normal, los comandos de consulta y los avisos rutinarios conservan su comportamiento.

Rama local codex/avisos-bitacora-0855, juego 3d8c8c6 sobre 6b3201b. Candidato ~/.codex/worktrees/bitacora-jugador/WARLAND/.local/avisos-55a, SHA256 1266a61aae3055221812dc8cc20d2056823a6a9c16b68be4a7cbcc816045be85. Un BP y un RP, 2690 archivos, 2670 idénticos, 17 actualizados, tres nuevos y ninguno retirado. Informes en outputs/avisos-0855-20261213 de la raíz.

Pasaron 147 pruebas del proyecto, control de 37 módulos y 2815 archivos, tests/chat_notices.mjs y tests/past_runtime.mjs. Bedrock 1.26.70.3 con dos jugadores simulados aprobó 354 registros y nueve comprobaciones de avisos, sin errores y con cierre correcto. Coinciden 2688 archivos con la prueba fuera de dos instrumentados. No se evaluó la escucha ni la presentación visual en el cliente.

## Poderes de la forja, equilibrio y guía ilustrada · 0.8.54 instalada · 13/12/2026

WARLAND 3 BETA, Shared y exports/WARLAND.mcaddon se actualizaron desde la 0.8.53 en una instalación con Minecraft cerrado. Se mantienen los modelos del Estudio 03, las vetas y las cuevas de la 0.8.51. La guía de 0.8.52 se integra aquí con las 82 fichas y los cambios de combate. No instalar las versiones anteriores ni repetir la actualización. Respaldo verificado de mundo, Shared y export anterior en backups/poderes-guia-0854-20261213. Un solo BP y RP con las mismas UUID. Coinciden los 2687 archivos del complemento, 2612 idénticos a la versión anterior, 24 modificados, 51 nuevos y cero retirados. Se conservaron los 18 archivos ajenos a paquetes y referencias. Sin abrir LevelDB, reiniciar jugadores o cambiar el calendario. Servidor 19152 sin cambios, aparte y sin paridad. Sin publicación en main ni Pages.

Los poderes requieren las cuatro piezas en Supervivencia o Aventura fuera del santuario. Raíz absorbe 25 % de caída y atrapa a los hostiles a cuatro bloques tras tres impactos en menos de cinco segundos. Sin sigilo ni curación. Brasa reduce fuego 60 % y lava 30 %. El sexto golpe cargado empuja e incendia sin alterar bloques. Eco despeja la niebla ambiental del Umbral, amortigua vibraciones y dificulta la detección acústica. El chillador puede sonar por contacto directo. Su permiso de invocación se suspende al pisarlo con Eco y se restaura al salir. Un jugador sin Eco en la misma placa tiene prioridad. Corona reduce 10 % el daño de criaturas contra compañeros a ocho bloques. Agacharse dos veces repele monstruos y acelera a esos aliados cinco segundos. Las recargas son 45, 25 y 60 s para Raíz, Brasa y Corona. Se adaptaron al combate de Java las cinco armas de contacto existentes de Venue. Ver docs/FORJA-SEMANA-DOS.md.

Rama local codex/poderes-forja-0854 en ~/.codex/worktrees/administracion-inventarios/WARLAND. Juego 192a208, incluye 38d1685 y 4d5cb5d. Candidato .local/powers53-f, SHA256 e3d7cc84e05f17866ca5192d19f90667cd269118d7b228f1228ece95fb7882b3. Informes, auditoría y Guia.html en outputs/poderes-guia-0854-20261213 de la raíz. El Atlas separa los PNG codificados de más de 16 KiB para conservar el límite de 5 MB sin reducir su resolución.

Pasaron 147 pruebas de proyecto, 21 de Node y una repetición de 9 del catálogo. Se comprobaron 37 módulos y 2812 archivos. Bedrock 1.26.70.3 validó 354 registros por ronda, 57 comprobaciones de poderes, 23 de PvP y 101 de menú, con cierre correcto. Solo la prueba de menús usó la copia de laboratorio marcada de El Pasado. Sin control visual del cliente ni mediciones de Android. La prueba de Eco comprobó el sensor y el estado de invocación del chillador por separado, con y sin armadura. El caso simultáneo se comprobó en simulación.

## Guía ilustrada · 0.8.52 preparada · 13/12/2026

La guía de consulta está en outputs/guia-20261213/Guia.html de la raíz. Se actualizaron la Bitácora y el Atlas local con Sports y Venue de addons-Dark. La entrega para el juego está preparada sobre la 0.8.51 instalada. Requiere orden separada, coordinación con las demás ramas, respaldo y Minecraft cerrado antes de instalar. WARLAND 3 BETA, Shared y exports/WARLAND.mcaddon conservan 0.8.51. Sin abrir el cliente ni la base de datos de la partida, cambiar 19152 o publicar main o Pages. No hay paridad con el servidor.

Rama local codex/guia-venue-sports-0852, juego f59d8c6 y visor con pruebas finales 874dacb. Candidato ~/.codex/worktrees/bitacora-jugador/WARLAND/.local/guia-52a, Base 0.6.65 y Cajero RP 1.2.7. SHA256 fd0448a2b99c536bd5a1bae5b8b2c8221def3ea7b118479f47387f6923de02c2. Un BP y RP con 2667 archivos, 2624 idénticos a 0.8.51, 37 nuevos, 6 cambiados y ninguno retirado. Conservar ambos commits en una futura integración.

82 fichas, 25 criaturas animadas, 19 cuadrículas y cinco procesos de horno. Los colosos se revelan con la nota personal del Bestiario y los atacantes durante la apertura o el reparto de la grieta. Se respetan el calendario anterior y la vista de administrador. 147 pruebas de proyecto, 57 de Node y Bedrock 1.26.70.3 con 354 registros y 101 comprobaciones de menú. El ensayo final cerró sin errores. Se recorrieron 82 fichas y 25 modelos 3D en Edge y se comprobó el diseño a 390 px. Sin revisión visual en el cliente o un Android físico. Informes en outputs/guia-20261213 y explicación en docs/GUIA-ILUSTRADA.md.

## Vetas de semana 2 y cuevas del Vacío · 0.8.51 preparada · 12/12/2026

Pendiente de orden separada para instalar con respaldo y Minecraft cerrado. WARLAND 3 BETA, Shared y el export oficial conservan la 0.8.50. Sin control del cliente, copia de su base de datos ni cambios en el servidor 19152. No hay paridad con ese servidor. No publicar esta entrega en main ni Pages sin autorización.

Brasa en netherrack del Nether entre Y 15 y 96. Eco en el suelo de la Hondonada Silente del Umbral. Corona en la Bóveda de Nácar, conectada al Jardín de Esporas por un circuito bajo la superficie. Los dos hábitats nuevos se generan en regiones del Vacío sin chunks explorados. Los administradores dentro del Umbral pueden entrar por /warland:umbral → Explorar biomas → Cuevas del Vacío. Se conserva el ámbar de Raíz. El día 8 efectivo revela las vetas cercanas y adelantar o retroceder no repone las minadas. El terreno distante se actualiza al visitarlo. Las antiguas vetas del mundo normal se retiran en los chunks registrados por el generador anterior. No existe un historial completo de roca colocada antes de esta entrega.

Candidato único en ~/.codex/worktrees/bitacora-jugador/WARLAND/.local/vetas-51final. Rama local codex/vetas-cavernas-0851, juego da8c716. Base 0.6.64 y Dark 0.15.9. Mismas UUID del BP y RP, 2630 archivos, 2618 sin cambios. SHA256 77bbed44dc3d3c7a6ed3fe64ee620cbd5f04aa2439dd8c6a907cac1632c53465. Informes, visor de armaduras y plano de ejemplo en outputs/vetas-cavernas-0851-20261212 de la raíz. Ver docs/FORJA-SEMANA-DOS.md.

Pasaron 146 pruebas de proyecto y 57 pruebas de Node, validación de 37 módulos y 2755 archivos. Se comprobaron 193 regiones de cuevas con el relieve de producción en cuatro orientaciones y 106 con terreno plano. BDS 1.26.70.3 en laboratorio cerrado y desechable, 354 comprobaciones de registro y 136 de forja, terreno y calendario. La primera espera de 50 segundos no alcanzó para el cambio de lobby. La sonda final confirmó el cambio real 7 → 8 → 7 con jugador simulado inmóvil en el Nether y 95 posiciones del circuito del Vacío, sin errores y cierre correcto. Coinciden 2628 archivos fuera de los dos instrumentados. No hubo verificación visual de Minecraft ni mediciones Android.

## Brasa, Eco y Corona · 0.8.49 instalada · 12/12/2026

Actualización de WARLAND 3 BETA, Shared y exports/WARLAND.mcaddon sobre la 0.8.48 de Sports y Venue. Se conservan ambos módulos y todas las rutas de los 2549 archivos anteriores. El paquete único añade 77 archivos y actualiza 11, con las mismas UUID del BP y RP. Respaldo cerrado y verificado en backups/forja-0849-20261212. Los 18 archivos de la partida ajenos a paquetes y referencias permanecen idénticos. No se abrió LevelDB ni se reiniciaron jugadores, inventarios, calendario o terreno. El servidor 19152 y su pausa no se modificaron. No hay paridad con ese servidor.

Las tres armaduras se desbloquean junto a Raíz desde semana 2, día 1. Eco lleva el yelmo sin audífonos. Los materiales se extraen de vetas de pizarra profunda y se refinan antes de transformar la netherita equipada en la mesa de herrería. Coste por conjunto de seis materiales repartidos entre cuatro piezas. Ver docs/FORJA-SEMANA-DOS.md del checkout.

Rama codex/brasa-eco-corona, juego 697c20f, catálogo y guías f9c173d, con el historial de instalación de Sports y Venue incorporado en b3ab665. Candidato ~/.codex/worktrees/bitacora-jugador/WARLAND/.local/forja-49a. SHA256 del complemento 1fae3254c617565bd1848b58b107512ce5b824827d3dd9b21243888980980fdd. Validación de 37 módulos y 2751 archivos, 146 pruebas de proyecto. Laboratorio Bedrock 1.26.70.3 con 354 registros y 115 comprobaciones, sin errores y con cierre correcto. Se probó la forja y el alto horno con el motor y se comprobaron las recetas de mesa por datos. Visor de los modelos del RP revisado. Sin comprobación visual en el cliente de Minecraft ni medición en Android.

Informes en outputs/forja-0846-20261212 de la carpeta principal. preparation.json y package-audit.json corresponden a la preparación histórica. installation.json y final-audit.json acreditan la instalación de 2626 archivos y el estado final. No repetir la instalación ni migraciones. Conservar esta base en futuras optimizaciones. Sin publicación en main o Pages.

## Fundido de WARLAND 3 en la llegada · 0.8.40 instalada · 12/12/2026

Instalación exclusiva del fundido sobre 0.8.38 en WARLAND 3 BETA, Shared y exports/WARLAND.mcaddon con el cliente cerrado. Excel 0.8.39 queda aparte. Para la próxima entrega tomar como base 0.8.40. Sin abrir la DB ni modificar progreso. Respaldo comprobado en backups/fundido-0840-20261212 con el export anterior. Los 1.589 archivos de paquetes coincidieron, con 18 archivos ajenos a los paquetes y referencias intactos. Mismos UUID y un solo BP y RP. Cinco archivos cambiaron en el complemento, los dos manifiestos, HUD, política y ejecución de la llegada. Ningún cambio en 19152, GitHub o Pages.

El emblema se crea con cada título y hereda su opacidad. El fondo negro de Drama sigue separado. En el aterrizaje de ambas variantes entra en 16 ticks, permanece 20 y sale en 18, antes del destello del tick 216. El prólogo de Drama funde durante 16 y 20 ticks con pausa de 86. Recorrido, tiempos de cámara, música, efectos y arte original conservados. El HUD convencional mantiene los filtros de paquetes privados.

Validación de 31 módulos y 1.680 archivos, 136 pruebas de proyecto y reloj de llegada en ambas paridades. BDS 1.26.70.3 con 222 registros y 95 comprobaciones de la llegada, sin errores y cierre correcto. La sonda no comprueba el renderizado del cliente. En outputs/fundido-0840-20261212 se guardaron informes, la referencia del laboratorio archivado y Fundido.html, una vista previa aislada. Sin control de Minecraft ni prueba en Android.

Juego 032dc36, rama local codex/bitacora-multijugador. Candidato ~/.codex/worktrees/administracion-inventarios/WARLAND/.local/fundido-0840. SHA256 f4260a2fc59bb6003ab01d14fba465e98e4a40a166ab613d82147c4188f83df3.

## Guía, hábitats y combate en parcelas · 0.8.38 instalada · 12/12/2026

WARLAND 3 BETA actualizada sobre 0.8.37 con el cliente cerrado. Se conservan Raíz, la sirena y todos los audios. Respaldo en `backups/guia-0838-20261212`, incluido el export previo. Un BP y un RP con las mismas UUID en el mundo, Shared y `exports/WARLAND.mcaddon`. Los 1.589 archivos del complemento coinciden. Cambiaron 67 sin retirar ninguno. Los 18 archivos ajenos a paquetes y referencias permanecieron idénticos, incluida la DB de la beta. No abrir ni migrar esa DB. Servidor 19152 aparte y sin cambios. Sin publicación en main ni Pages.

Guía con 14 vistas de 96 × 96, animaciones de 20 cuadros de 102 px y materiales vanilla localizados. Textos propios en español. Espectro con torso gris. Nuevos nombres visibles Cucaracha Umbral, Espectro, Aullador y Titán. Se conservan comandos, IDs y calendarios. Portada sin espectro. Cuatro ataques de Sombra con codos y muñecas articulados. La espada espectral sigue el rayo y elige el objetivo más próximo entre Espectro, Creeper Fantasma y phantom. El daño ordinario contra esos tres se cancela. Las parcelas preservan el combate hostil y protegen terreno y mascotas. Sin modificar las restricciones del lobby, El Pasado o PvP.

Siguen el térmico y las variantes Fantasma, Magma y Sculk en el Umbral. Magma también en los páramos del Nether y Ender con teletransporte en el bosque distorsionado. Momia en desiertos y Esqueleto de noche quedan pendientes para la futura dificultad del mundo normal. La etiqueta de bioma warland_overworld_difficulty mantiene suspendidas sus apariciones naturales. Al habilitarlos revisar también la hora nocturna. No se retiran invocaciones manuales o nombradas.

WARLAND I cuenta con dos copias independientes en creativo, con vuelo y coordenadas visibles. En el selector son 01 - WARLAND I - RECONSTRUIDO - CREATIVO y 02 - WARLAND I - RUINAS - CREATIVO. Corresponden a los 571 chunks de cada estado de la película, con los 6.966 registros de terreno por mapa cotejados tras las transformaciones de exportación. Para trasladar coordenadas del mapa 01 a la capa intacta de El Pasado se suman 1.024 a X. La capa en ruinas conserva X. Diez estudios de cine archivados en `D:/WARLAND-Respaldos/warland1-cine-20261212` con hashes en archivo.json. Al terminar futuras animaciones, retirar de la lista los estudios temporales propios o devolverles controles, coordenadas y modo jugable. Conservar estas dos copias y los originales.

Pruebas locales 136, validación de 31 módulos y 1.680 archivos. BDS 1.26.70.3 en copias aisladas con 222 registros por ronda y 41 comprobaciones de administración y combate y 86 de menú. La sonda de combate apuntaba primero por encima del creeper, se corrigió el ángulo y se repitió. Cierre correcto sin errores en las dos rondas finales. Sin revisión visual o de controles en Minecraft ni pruebas Android. Las cuatro pruebas temporales se archivaron en `backups/guia-0838-laboratorio-20261212`. Informes, rutas de archivo y vista previa en `outputs/guia-0838-20261212`.

Fuente local codex/bitacora-multijugador, juego a3a7c5a y catálogo y sonda fa8dda9, en `~/.codex/worktrees/administracion-inventarios/WARLAND`. Candidato `.local/guia-0838b`, SHA256 e5c52e0e120aadb40cebd9cff0eafca229dbaa6ee052bf3d3361bc93166c3487.

## Armadura de Raíz y grutas de ámbar · 0.8.37 instalada · 12/12/2026

El usuario confirmó WARLAND 3 BETA, las cuatro piezas, la forja y las raíces con ámbar desde el día 8. Se actualizó el mundo normal cerrado desde 0.8.36, Shared y exports/WARLAND.mcaddon, con los mismos UUID y un solo BP/RP. Se conservaron la sirena y todos los audios. Los 1.589 archivos del complemento coinciden. No se retiró ningún archivo de paquetes. Los 18 archivos ajenos a paquetes y referencias son idénticos al respaldo verificado en backups/gruta-0837-20261212, incluido el progreso. El respaldo contiene también el export anterior. Sin abrir LevelDB, tocar el calendario, regenerar chunks ni reiniciar jugadores. No repetir la instalación. Servidor 19152 sin cambios ni paridad.

El día 8 de la temporada, en el mundo normal, al acercarse a chunks nuevos o ya explorados se buscan huecos en cuevas bajo techos de pizarra profunda entre Y −52 y −8. Antes conservan su aire. Troncos de roble oscuro, musgo, raíces atravesables y dos o tres racimos por gruta apta. Las zonas reclamadas y el santuario están excluidos. Una sala artificial antigua sin reclamar puede parecer una cueva natural. El ámbar se obtiene con pico de hierro, diamante o netherita. Con netherita equipada, agacharse y usar una mesa de herrería con ámbar en la mano. Capucha y botas cuestan uno cada una, coraza y grebas dos cada una. La conversión permanente conserva nombre, desgaste proporcional y encantamientos compatibles. Se pierden adornos y propiedades especiales de netherita. Caminar con las botas amortigua los pasos ante el Rastreador.

Juego 128ca4c, rama local codex/raiz-ambar, ~/.codex/worktrees/raiz-ambar/WARLAND. Candidato .local/raiz-09 y SHA256 0934d268511c2a983a5edb29ba2e097cee375788e1ef04b2d790f80410fb2d01. Informes de instalación, auditoría y visor en outputs/gruta-0837-20261212 de la raíz. Pasaron 132 pruebas de proyecto y la validación de 31 módulos con 1.680 archivos. BDS 1.26.70.3 en laboratorio aislado, 222 registros y 39 comprobaciones específicas, cierre correcto sin errores. El ensayo de una cueva natural conservó el día 7 y añadió 50 piezas en el día 8. Visor de estudio validado en escritorio y formato vertical. Sin abrir el cliente oficial ni probar Android. La autorización actual abarca solo la partida, sin publicación en GitHub, main ni Pages.

## Sirena de redstone · 0.8.36 instalada · 12/12/2026

Con Minecraft cerrado se actualizó WARLAND 3 BETA desde 0.8.35. Se conservaron la Bitácora, los UUID y un único BP/RP. Los 1.539 archivos del paquete coinciden en el mundo y Shared. Se retiró solo el antiguo sonido de apagado `corte.ogg`. Los 18 archivos ajenos a los paquetes y sus referencias coinciden con el respaldo verificado en `backups/sirena-0836-20261212`. Incluye el export anterior. Se preservaron el progreso y el terreno sin abrir LevelDB. Sin actualización ni paridad con 19152. Raíz se mantiene aparte. No repetir esta instalación ni la retirada.

El motor grave de 36 segundos se repite mientras la alarma reciba redstone. El volumen baja con la distancia hasta alcanzar el silencio a 192 bloques en la misma dimensión. La señal conserva su último estado conocido fuera de simulación hasta que el bloque vuelva a cargarse. Al apagar o romper la sirena, el motor se desvanece en 0,26 segundos sin clic final. Se conserva el contacto de arranque.

Fuente jugable en `~/.codex/worktrees/bitacora-jugador/WARLAND`, rama `codex/sirena-alcance`, commit `918c710`, candidato `.local/book-gates-36a`. SHA256 de `exports/WARLAND.mcaddon` y del candidato db20557f9764d74d961b92ba5b8ccb65d0ada94ce022b1e46f531c259891cca2. Informes y muestras en `outputs/sirena-0836-20261212`. Guía en `docs/SIRENA-CONTINUA.md`. Sin integración en main ni publicación en Pages.

Pasaron 130 pruebas del proyecto y cinco simulaciones de sirena. BDS 1.26.70.3 verificó 209 registros y 86 comprobaciones, con cierre correcto y sin errores. Coincidieron 1.537 archivos con el ensayo salvo el manifiesto y el arranque instrumentados. Se verificó el audio decodificado y se comprobó que el motor conserva los mismos bytes de la versión grave aprobada. Sin escucha en el cliente ni medición en Android.

## Bitácora multijugador · 0.8.35 instalada · 12/12/2026

WARLAND 3 BETA, Shared y exports/WARLAND.mcaddon actualizados únicamente con los cambios de este chat sobre la 0.8.32. Respaldo cerrado y verificado en backups/bitacora-0835-20261212. Los 1.540 archivos de paquetes coinciden en ambos destinos, con los mismos UUID. Se conservaron los 18 archivos ajenos a los paquetes y sus referencias, sin abrir LevelDB ni reiniciar la partida. Sin cambios ni paridad en 19152. El usuario delegó las próximas entregas de Raíz y sirena en sus chats. No instalar el ensayo combinado ni duplicar la actualización.

Fuente jugable en ~/.codex/worktrees/administracion-inventarios/WARLAND, rama codex/bitacora-multijugador, commit 75f65fb, candidato .local/completo-bitacora-0835b. SHA256 16d64e936d6cbb868e6321f283bcfb53b03a928b7e0771cf89b5a8c6c04a1371. Informes y vista previa Criaturas.html en outputs/bitacora-0835-20261212. Guía en docs/ADMINISTRACION-BITACORA.md. Catálogo local actualizado. Sin integrar en main ni publicar en Pages.

La Bitácora crea botones nativos para cada casilla de la mochila, equipo, barra y Ender. Volver, Actualizar y Ender o Mochila quedan a la izquierda. Listas con desplazamiento, editor de equipo en el libro, clic original y recetas con nombres. Catorce tiras de animación para fichas de criaturas, ocho nuevos eventos de daño y seis anteriores conservados. El perímetro de la parcela se mantiene unos cinco segundos al confirmar. La distancia entre equipos se sigue aplicando aunque no se dibuja. La máquina de garra permanece en el mundo.

Pasaron 130 pruebas, 16 de parcelas y el control de 31 módulos y 1.630 archivos. BDS 1.26.70.3 con 209 registros por ronda, 28 comprobaciones de administración, incluido el inventario propio, y 74 de menú. Dos cierres correctos sin errores en la compilación final. Coincidencia de 1.538 archivos por ronda fuera de los dos instrumentados. Sin control del cliente, revisión visual ni escucha dentro del juego. No se midió el rendimiento en móvil.

## Gruta de Raíz · propuesta 0.8.37 · 12/12/2026

Preparada en codex/raiz-ambar, juego 128ca4c. Se conserva Bitácora 0.8.35 y la sirena de 918c710. Un único BP y RP. Candidato .local/raiz-09, SHA256 0934d268511c2a983a5edb29ba2e097cee375788e1ef04b2d790f80410fb2d01. Los 1.589 archivos del complemento y 1.682 hashes de origen están comprobados. Sin instalación ni publicación. No se ha modificado la partida, Shared, el export oficial, el cliente ni el servidor 19152. Si avanza la base, fusionar y verificar los cambios antes de una entrega autorizada.

La primera semana conserva el aire original. A partir del día 8 las raíces de roble oscuro crecen en el espacio disponible bajo techos de pizarra profunda. Los brotes, tallos y racimos son atravesables. Se conservan la infusión de netherita y la protección de parcelas. 132 pruebas y 222 + 39 comprobaciones BDS aprobadas. Visor en outputs/gruta-0837-20261212/Raices.html de la carpeta principal. Detalles en [Raíces de La Cuna](RAICES-DE-LA-CUNA.md).

## Propuesta local · Raíces de La Cuna · 0.8.33 preparada el 12/12/2026

Sin instalación, cambios de DB, publicación ni paridad de servidor. Fuente sobre c6c3e5a en codex/raiz-ambar, commits de juego 9e84aba y 5bf3682. Candidato .local/raiz-04, SHA256 cffca45b17b97724ccf72cedeaae111e1c8f351570f930e406d3bb71b8647898. Una sola pareja BP y RP. Incorporar por fusión con cambios concurrentes de la Bitácora antes de cualquier futura entrega autorizada.

Desde el día 8 de temporada aparecen raíces en pizarra profunda expuesta en el mundo normal. Se conservan las siete etapas del lobby y se excluyen parcelas y santuario. Forja voluntaria con netherita y seis ámbares en total. 129 pruebas y 218 + 38 comprobaciones BDS aprobadas. Revisión del modelo en visor independiente. Falta cliente de juego y móvil. Detalles en [Raíces de La Cuna](RAICES-DE-LA-CUNA.md).
## Administración e inventarios · 0.8.32 instalada · 12/12/2026

Una única actualización de WARLAND 3 BETA con el cliente cerrado, Shared y el archivo de entrega exports/WARLAND.mcaddon. Dos paquetes unificados con los mismos UUID, 1.524 archivos exactos y 17 archivos fuera de paquetes y referencias idénticos al respaldo. No se abrió LevelDB. No repetir instalación ni migraciones. Respaldo completo en backups/administracion-0832-20261212. El servidor 19152 continúa aparte, sin cambios ni paridad.

Fuente de juego en ~/.codex/worktrees/administracion-inventarios/WARLAND, rama codex/administracion-inventarios, commit f187aa3, candidato .local/completo-admin-0832final. Integra 86b3cf0 y f328417 del chat de Bitácora. Conserva editor, parcelas, misiones, recetas, alarma, graves y el recorrido por El Pasado. Se mantiene warland_cash.dispatch para la entrada nativa de texto. SHA256 de la entrega 206ed971f60b03dec1dac051eb848440f96ac8d7d7b3705742fe172983bdb23b. Informes en outputs/administracion-0832-20261212 de la carpeta principal. Catálogo local actualizado. Sin publicar en main ni Pages.

Solo DanielGamerSC y Hatsudemiku pueden dar y retirar OP de WARLAND. El rol usa el ID de Bedrock y concede GameDirectors, con control de permisos en el servidor. No dar Admin nativo a los delegados. Administración ofrece imágenes, cuadrícula de inventario, equipo, cursor y 27 casillas de Ender de jugadores conectados. Solo lectura, actualización manual. No abrir contenedores de un ItemStack separado. Dos sondas preliminares terminaron de forma inesperada al explorar esa operación con shulkers. No se incluye en el juego. Guía docs/ADMINISTRACION-BITACORA.md.

Pasaron 127 pruebas y la revisión de 31 módulos y 1.611 archivos. Bedrock Dedicated Server 1.26.70.3 verificó 209 registros en cada ronda, 23 comprobaciones de administración, 74 de menú, 122 de recorrido y 573 de regresión. Las cuatro cerraron correctamente sin errores. La prueba de la salida comprueba la fase de transferencia en el segundo tick y el cambio de dimensión al sexto, respetando el fundido blanco. Coincidieron los 1.522 archivos de cada ensayo fuera de main y el manifiesto instrumentados. No se tomó control del cliente ni se comprobó la presentación en pantalla o el rendimiento móvil.

## Truenos sin descargas y sonido único del Coloso · 0.8.27 instalada · 12/12/2026

En El Pasado se conserva el trueno de la cueva. El primer trueno del paseo se escucha de 8 a 11 s después de recuperar el control y los siguientes cada 12 a 21 s, redondeados al siguiente intervalo de medio segundo. Se usa ambient.weather.thunder a tono 1, verificado en los recursos de Minecraft para Windows 1.26.7003.0. Cada visitante escucha su propia pista y los temporizadores se retiran al entrar en otra escena o salir. No se generan entidades de rayo ni se inspeccionan techos. En Reverse y Drama se retiraron los dos destellos de las nubes. Suena un trueno nativo en el tick 26 del plano de la espiral. Se conserva el despeje de 1.200 ticks en el mundo normal.

Solo se cortan portal.travel, portal.trigger y portal.portal con stopsound @s al cambiar de dimensión o preparar la escena. No se prolonga el fundido. Se mantienen la cámara, la duración, el recorrido, la música de fondo y las distancias de 35 y 26 bloques. El OGG del Coloso usa el original de 804b3d9 para la mano y retira por completo su golpe antiguo antes de la desaparición. Se sustituye el doble pulso por un único impacto de aire y graves a los 14,533 s con caída continua. Correlación de los primeros 14 s de 0,99985 y pico sobremuestreado de 0,777. Constructor en tools/build_coloso_impact.py.

## Rayos en las ruinas y encuentro del puente · 0.8.26 instalada · 12/12/2026

El Pasado conserva la ceniza, el viento, la música privada y el trueno de la cueva. La introducción abre con un único fundido de carga de 2 s. La primera toma queda fija otros 0,6 s antes de avanzar. La cámara se desplaza medio bloque hacia el paso entre los postes de la puerta. El recorrido recibe rayos nativos de Minecraft en el cielo entre 18 y 30 bloques por delante, con un reloj compartido de 7 a 11 s y comprobaciones de altura, espacio y entidades. Al habilitarse la salida se adelanta el despeje del mundo normal. Al iniciar el descenso del lobby se aplica WeatherType.Clear durante 1.200 ticks. El cambio afecta a los demás jugadores del mundo normal y respeta el ciclo posterior.

El Coloso se levanta a 35 bloques. El jugador que lo ve a 26 bloques o menos cuando alcanza la postura erguida pasa a la toma de la mano en el segundo ocho, sin esperar el enlace de 1,2 segundos al reposo. Quien llega después del enlace conserva la condición de mirada continua de 1,5 s. Se conserva la actuación desde la primera mirada y el regreso a la posición del visitante. La pista estéreo del Coloso incorpora dos impactos a los 14,533 y 14,993 s. En los 2,2 s posteriores a la desaparición, la banda de 35 a 135 Hz subió 10,19 dB. El pico sobremuestreado fue 0,783. Reproducción local con tools/build_coloso_impact.py y el OGG de 804b3d9.

## Música de El Pasado y tormenta normal · 0.8.25 instalada · 12/12/2026

La primera toma de «Introducción y recorrido» inicia una pista privada limpia después de precargar la escena. Reaparecer en la misma dimensión renueva la pista. Se conserva el bucle durante el paseo, la mano y la llegada al lobby. El primer cambio a ruinas ejecuta /weather thunder una sola vez por película compartida. En el laboratorio el comando afectó al mundo normal y El Pasado siguió despejado. El usuario confirmó este alcance. Se conservan ceniza, viento, trueno de la cueva y llegadas. Sin rayos ni partículas nuevos.
## Coloso desde la primera mirada · 0.8.24 instalada · 12/12/2026

El puente pasa directamente a la toma de tres cuartos sin el negro renovable de la introducción. En /warland:cinematica, el fundido de la vista previa termina por sí solo durante la precarga de tres segundos. En ambos casos la cámara se estabiliza 12 ticks con la mano abajo y la esfera oculta. El gesto y su sonido arrancan juntos desde cero. Mira a ambos lados durante los primeros cuatro segundos, levanta el brazo y emite las primeras partículas a los 7,5 segundos. La actuación, la cámara, el audio, las costillas y los umbrales de 35 y 23 bloques se conservan.

## Puente de El Pasado e incorporación a 35 bloques · 0.8.23 instalada · 12/12/2026

El Coloso espera arrodillado hasta que un visitante con el encuentro pendiente se sitúa a 35 bloques o menos. Se mantiene el inicio por distancia, sin exigir mirada para levantarse. Sigue la incorporación compartida de 8 s y el enlace de 1,2 s. La película de la mano requiere 23 bloques o menos, línea de visión y 1,5 s de mirada después de levantarse.

En Administración > El Pasado y llegadas, «Entrar a El Pasado · introducción y recorrido» reproduce la introducción. «Sigue la luz» sale una sola vez al recuperar el control. «Desde la cueva · repetir el puente» y /warland:pasado_cenizas vuelven a habilitar el encuentro en un paseo voluntario aunque ya se hubiera completado. Solo afecta al solicitante. La reconexión, la introducción cancelada y «Solo cinemática del Coloso» conservan los puntos de control.

## Instalado: incorporación del Coloso a 50 bloques, completo 0.8.21 — 11/12/2026

Autorización expresa «Sí, instálala ahora». WARLAND 3 BETA y Shared actualizados con Minecraft cerrado y respaldo completo verificado `backups/coloso-rise-0821-20261211`, incluido export 0.8.20 anterior. Un BP/RP, mismas UUID, 1.374 archivos exactos. SHA256 de `exports/WARLAND.mcaddon`: 3dac8f303eb8607fdcece37ad54d6538e4bf82d9023b9acd6a4f4c589451517c. DB sin abrir, 17 archivos ajenos a packs/referencias idénticos, sin reset de inventarios, saldos, misiones, parcelas, temporada ni terreno. No repetir esta instalación ni migraciones históricas.

El propio mob espera arrodillado y se levanta al entrar un visitante pendiente en un radio esférico de 50 bloques. Movimiento de 8 s y enlace de 1,2 s al reposo respirando/mirando, sin cámara, TP ni bloqueo del jugador. Un ciclo por entidad: otros jugadores o salir del radio no reinician. La película aprobada a 23 bloques y 30 ticks de mirada empieza únicamente después de terminar la incorporación. Conserva su cámara, actuación, TP y partículas. Incluye el logo final de Drama previamente preparado. Mantiene el ajuste de población 0.8.20; 1.365 recursos del completo anterior son idénticos, incluidos todos los audios, geometría y atlas. El material carbón y el rediseño robusto de los visores NO se incorporan por inferencia.

119 pruebas completas; check 31 módulos/1.461 archivos. BDS 1.26.70.3: 204 registros+19 incorporación, 204+93 recorrido/multijugador y 204+95 llegada. Cero errores finales y Quit correctly. Correspondencia de 4.122 archivos: main/manifest instrumentados; cuatro contenedores OGG de las dos primeras sondas se restituyeron a los bytes instalados 0.8.20, señal decodificada idéntica y RP final exacto en la última sonda. Se corrigió un default float 0.0 detectado en el primer ensayo; otro ensayo esperó al inicio de reproducción antes de comprobar el reset del layer, sin relajar aserciones. Sin control visual de Minecraft ni medición Android.

Fuente `~/.codex/worktrees/coloso-reposo/WARLAND`, rama local `codex/coloso-reposo`, implementación 3391446. Base 0.6.45/Lobby 1.2.11/HUD 1.1.39; candidato `.local/complete-coloso-rise-0.8.21-final`. Informes `outputs/coloso-rise-50-20261211/` (installation, final-audit, installed-packs, candidate, native-correspondence y tres sondas). Guía docs/COLOSO-INCORPORACION-50.md. Servidor 19152 ya pausado, hold=true/0.7.8 intactos; no se inició/detuvo/actualizó, sin paridad. Rama local; main/Pages no integrados ni publicados en esta ronda. No quedan instalaciones pendientes de este cambio.

## Preparado: incorporación del Coloso a 50 bloques — 11/12/2026

Por orden del usuario, la incorporación de ocho segundos se integra en la entidad, sin cámara ni controles del jugador. Radio esférico de 50 bloques, un ciclo compartido por actor y enlace de 1,2 s al reposo respirando/mirando. Película anterior a 23 bloques y mirada de 30 ticks conservada; espera al final del movimiento. Sin marcar progreso solo por levantarse. Fuente `codex/coloso-reposo`, conserva la actualización del Vacío 0.8.20 (7ffcd46 incorporado como 6f5e0ca). Completo candidato 0.8.21, Base 0.6.45, Lobby 1.2.11, HUD 1.1.39. El material carbón del visor no modifica el atlas nativo. Ver docs/COLOSO-INCORPORACION-50.md. NO instalado: oficial/Shared/export permanecen 0.8.20; servidor pausado 19152 intacto en 0.7.8. No abrir DB oficial ni instalar sobre la base anterior. Pruebas y hash finales en el informe de esta entrega.

## 08/12/2026 - Compatibilidad del menu con Minecraft 26.70

El usuario comunica que el palito no abre y `/warland:menu` resulta desconocido en WARLAND 3 BETA. Se comprueba Windows 1.26.7003.0; el BDS oficial 1.26.70.3 reproduce que 0.8.17 solicita la API beta retirada 2.12.0-beta y no puede crear contexto. La correccion 0.8.18 adapta la excepcion Beta existente de Base a 2.13.0-beta, con minimo 1.26.70. No activa otros experimentos ni actualiza el servidor persistente. Pruebas de carga y comando deben usar el motor que realmente tiene el cliente.

Se conserva el palito no comestible y se atiende BEFORE sin quitar cancelaciones de zonas protegidas. Se prueba el comando real y el uso como visitante de El Pasado; las pruebas anteriores solo atendian uso simulado en un Overworld libre. Ver docs/MENU-MINECRAFT-2670.md. La instalacion requiere respaldo cerrado y conserva datos; no hay control visual autorizado ni medicion Android.

## 06/12/2026: audio de llegada y variante de logo breve

El usuario confirmó Reverse durante la bajada y Movie impact al suelo. La segunda variante usa un logo breve sobre negro y conserva el descenso; no se extiende la cinemática para reproducir todo el Drama riser. Deep wind se guarda sin mezclar. Los recursos individuales se mantienen fuera de Git/Pages según la licencia de Mixkit. Entrega0.8.14 instalada solo en mundo normal y Shared, conservando0.8.13 y sin modificar19152. Ver LLEGADA-AUDIO-MIXKIT.md.

## 06/12/2026: encuentro en el puente, candidato en segundo plano

El usuario pide continuar sin controlar Minecraft mientras juega. La toma final intacta y su glitch se trasladan sobre la cueva; la aparición sigue dentro. Un Coloso en 298.5/64/-782.5 mira alrededor y requiere visión real durante 1.5 s antes de la toma de su desaparición. Solo completar esa toma habilita la salida. El recorrido se verifica en una copia cerrada; las ruinas conservan la cueva y los pasos secos. Preparación 0.8.13 en curso, NO instalada ni revisión visual del cliente. Coordinar textos y luz móvil con codex/textos-guia-pixel antes de preparar la entrega conjunta. No cerrar cliente ni servidor, no tocar DB oficial abierta ni volver a reiniciar progreso.

## 04/12/2026: entrada breve, contacto con agua y entrega coordinada

El usuario elige aparecer y tomar el control después del glitch del último plano intacto al destruido, sin incluir por ahora el Coloso. Pide más ceniza y radio, y que el agua devuelva al jugador solo al caer dentro. La espera de15 minutos solicitada se cumplió antes de coordinar la instalación conjunta0.8.9; se preservaron las actualizaciones simultáneas de creativo y reproducción del Coloso. El archivo completo queda accesible para administradores. No reiniciar progreso ni detener19152.

## Vigente: Coloso nativo de la referencia 0.8.6 (04/12/2026)

Instalado con respaldo cerrado en el mundo normal **WARLAND 3 BETA** y Shared. Un BP/RP, mismas UUID y 1.354 archivos exactos. Incorpora y conserva la máquina de garra, sus seis peluches y el audio del corazón de 0.8.5, además de primera aventura, orillas protegidas, ceniza y textos anteriores. El servidor19152 permanece encendido en0.7.8; no se modificó ni reinició. No afirmar paridad con él ni reiniciar jugadores.

El plano final usa el actor 3D aprobado en Movimiento-Coloso: 56 huesos, 1.699 cubos y canales de movimiento/dedos de la referencia. Cierre brusco de la mano en cuatro fotogramas desde14,4s de la toma y desaparición a14,533333s; inicio del plano44,566667s y TP global59,1s. Cámara fuente y reloj compartido con interpolación del cliente. Se oculta al actor al emitir500 partículas desligadas de diez partes del cuerpo, conservándolo un segundo invisible antes de retirarlo. Se retiran379 PNG superpuestos y el reproductor del HUD, unos44,8MiB. Iluminación/partículas adaptadas al motor de Bedrock, no prometer identidad visual universal con el render externo.

Validación:74 pruebas de proyecto. BDS1.26.60.6: regresión184 registros+304 comprobaciones de recorrido/cámara/reloj/retirada; los archivos de esa prueba son idénticos en el final. Paquete final con garra:204 registros+25 comprobaciones de la máquina y204+30 de primera aventura/multijugador/recuperación. Cero errores y Quit correctly. Simulación del reloj a24/30/60/120FPS; no es una medición Android. Sin revisión visual de Minecraft, respetando la orden del usuario.

DB sin abrir y TODOS los archivos ajenos a packs/referencias idénticos al respaldo `backups/coloso-motion-preinstall-20261204-0040`. Informe `outputs/coloso-motion-native/installation.json`, recursos y comprobación de preservación en `resource-validation.json`, pruebas nativas junto a ellos. Comando administrador `/warland:cinematica`; salir `/warland:cinematica_salir`. No reejecutar la migración ni el instalador sobre esta versión.

Fuente `.runtime/coloso-motion-native`, rama `codex/coloso-movimiento-nativo`, Base0.6.32/UmbralLoading1.1.27/Lobby1.2.5/Garra1.1.0. Guía `docs/COLOSO-MOVIMIENTO-NATIVO.md`. Completo en `outputs/coloso-motion-native/WARLAND.mcaddon` y `exports/WARLAND.mcaddon`, SHA256 50f3db8734a38376567d487aea5b13b9e74c104611f0b5ee7ef5ee9559164e88. Publicar la rama no equivale a integrar main/Pages.

## Vigente: Coloso grabado y ceniza inclinada 0.8.4 (04/12/2026)

Instalado en el mundo normal **WARLAND 3 BETA** y Shared: un BP/RP, mismas UUID y1.667 archivos exactos. El servidor19152 sigue encendido con0.7.8 por la excepción vigente de esta beta; no se modificó ni reinició. No afirmar paridad entre ambos destinos ni repetir el reinicio de jugadores.

La primera parte de WARLAND antiguo conserva la cámara del juego. Solo el plano final del Coloso, desde44,633s durante18,93s, usa379 imágenes del video aprobado a768×326 y20FPS. Un único control del HUD, fondo negro y proporción conservada; reloj compartido con el audio, salto de imágenes atrasadas sin acumular demora y limpieza al terminar/interrumpir. Es una secuencia grabada de imágenes, no un decodificador MP4. Añade44,80MiB dePNG y podría ocupar362MiB si todas las imágenes residieran enRGBA: memoria real y fluidez móvil sin medir. No prometer1080p ni apariencia/calidad universal comprobada.

Ceniza del mundo con eje largoY alineado a velocidad de caída y viento, conservando presupuesto/colisión. Durante exploración, detección de agua bajo los pies y el siguiente paso, retorno al último suelo seco y puentes permitidos. Excluye película, llegada y muerte; no edita terreno. La ceniza ya incluida en los fotogramas del video conserva su aspecto grabado.

Validación:71 pruebas de proyecto. BDS1.26.60.6 con184 registros+302 comprobaciones de recorrido/agua/puentes/cámara/reloj,184+30 de primera aventura/multijugador/desconexión y184 de carga final. Cero errores nativos o auditados y Quit correctly. El final0.8.4 solo corrige codificación de textos y versiones respecto al candidato0.8.3 probado: lógica e imágenes idénticas, comprobadas en final-text-verification.json. Sin revisión visual de Minecraft ni prueba Android, respetando la orden de no controlar el cliente.

Actualización de packs solamente, DB sin abrir y TODOS los archivos ajenos a packs/referencias idénticos. Respaldo inicial backups/cinema-screen-preinstall-20261204-0013; corrección final respaldada en backups/cinema-screen-text-preinstall-20261204. Informes outputs/cinema-screen/final-installation.json, native-regression.json, native-journey.json, native-final-loading.json y final-text-verification.json. Completo final outputs/cinema-screen/WARLAND.mcaddon y exports/WARLAND.mcaddon; SHA256 f89b2e1009c8d835f3504bef98dcd83a8d525555d4396ae70fe9d04568078c2a. Fuente Base0.6.30/Lobby1.2.5/UmbralLoading1.1.25, rama codex/beta-jugable. Main/Pages requieren integración separada; publicar la rama no los actualiza.

## Vigente: primera aventura y llegada 0.8.2 (03/12/2026)

Instalado únicamente en el mundo normal **WARLAND 3 BETA** y Shared, por la excepción vigente de esta beta. Un BP/RP, mismas UUID y1.286 archivos exactos. El servidor19152 continúa encendido con0.7.8; no se modificó ni reinició. No afirmar paridad entre destinos.

La primera entrada reproduce WARLAND antiguo, deja explorar las ruinas y buscar la guía blanca; cruzarla inicia la llegada del lobby. Guarda etapas por jugador, admite espectadores simultáneos con un actor compartido y conserva la película de los demás si alguien sale. Reconectar durante la búsqueda no repite la película; después de completar no repite la introducción. Las entradas durante una película en curso esperan la siguiente. No volver a ejecutar el reinicio de jugadores de0.8.1.

Rayos reforzados en el borde superior de las nubes, truenos individuales, espiral con fase continua y ráfagas cortas; sonido de absorción del creeper durante el descenso. Emblema gráfico transparente WARLAND 3 BETA dentro de la fábrica de títulos del HUD, con aparición y desvanecimiento. No equivale a un título vanilla visible. Detalles: docs/PRIMER-INICIO-BETA.md.

67 pruebas de proyecto aprobadas. BDS1.26.60.6:184 registros+29 comprobaciones de primera aventura/multijugador/recuperación, y184+294 de regresión del recorrido, cámara, Coloso y retorno. Cero errores y Quit correctly. Entre el candidato de primera aventura y el final solo cambió el orden de un registro JSON de sonido: semántica idéntica y BP idéntico. Sin revisión visual de Minecraft ni medición Android, respetando la orden del usuario.

Instalación de packs solamente: DB y TODOS los archivos ajenos a packs/referencias son idénticos; inventarios, progreso, temporada y terreno conservados. Respaldo cerrado verificado backups/first-journey-preinstall-20261203-2344. Informes outputs/first-journey/installation.json, native-journey.json, native-regression.json y resource-validation.json. Completo en outputs/first-journey/WARLAND.mcaddon y exports/WARLAND.mcaddon; SHA256 170617dff8d9680c85f1ed3cd9cce48cfb1eadb3a2675ed4cfb3b93d99b216ef. Fuente Base0.6.28/Lobby1.2.5, rama codex/beta-jugable. Publicación de la rama no equivale a integración en main/Pages.

## Vigente: WARLAND 3 BETA, mundo normal 0.8.1 (03/12/2026)

Por orden actual «no es el server es el mundo normal» y «el mundo como si no se hubiera abierto nunca», se instaló el completo 0.8.1 únicamente en el oficial cliente Móvil 3–4 GB, ahora llamado **WARLAND 3 BETA**. Conserva la misma carpeta e identidad del mundo. El servidor19152 quedó encendido, intacto en0.7.8: no afirmar paridad actual ni detenerlo para completarla por rutina. Esta excepción expresa sustituye el despliegue emparejado solo para esta entrega.

Respaldo cerrado verificado. Se reiniciaron13 registros de jugadores,6 cuentas,4 equipos, sus parcelas y el historial de pruebas; se retiraron monedas/controles antiguos de cajero y un registro de gateway del End. El mapa, construcciones, lobby y registros de generación se conservaron;40.198 registros de DB ajenos a la delta son idénticos. El reloj del mundo vuelve al inicio; la temporada queda sin iniciar, sin Primer Mandato ni tienda gratuita de pruebas. Primera llegada habilitada también para los nombres antiguos; administradores empiezan en supervivencia, conservando sus permisos.

Menú WARLAND con Misiones/Asegurar zona, contador sobre Warcoins y título WARLAND 3 BETA durante la llegada. Un BP/RP con1.284 archivos exactos en mundo y Shared.65 pruebas de proyecto; BDS1.26.60.6 con184 registros y23 comprobaciones de beta/inicio, cero errores y Quit correctly. Se verificaron saldo0, salud20, primera llegada y ausencia de repetición al reconectar. Las pruebas usaron una copia: el mundo oficial no se abrió en el cliente, no se importó una DB de laboratorio y no hay revisión visual ni FPS Android.

Informes locales outputs/beta-ready/client-installation.json, fresh-stage.json y native-fresh-0.8.1.json; respaldo backups/beta-normal-preinstall-20261203-230133. Artefacto completo en outputs/beta-ready/WARLAND.mcaddon y exports/WARLAND.mcaddon; SHA25636a46ed2119c9d7dd46e360f57873d91ec93a0b8b69a2a04ef61e417ba940687. Fuente Base0.6.27/LobbyBP1.2.4. No repetir el reinicio: la marca warland:beta_fresh_start_v1 impide borrar progreso nuevo. Publicar la rama actualiza la fuente disponible; main/Pages requieren integración y no equivalen a este despliegue local.

## Beta nueva en el mundo normal — 03/12/2026

La aclaración actual del usuario es «no es el server es el mundo normal» y «el mundo como si no se hubiera abierto nunca». Sustituye para esta entrega la instalación emparejada que requería cerrar 19152: preparar/instalar únicamente el mundo cliente, conservar el BDS encendido y sin cambios, y reportar la diferencia temporal de versiones.

Candidato completo 0.8.1: menú simplificado, título WARLAND 3 BETA y retirada de portales del End; añade primera llegada también para los nombres de pruebas y supervivencia inicial de los administradores en un mundo marcado como nuevo. El reinicio autorizado abarca jugadores, inventarios, saldos, misiones, equipos, parcelas y reloj de temporada; conserva el mapa construido, sus correcciones y registros de generación. No iniciar automáticamente la temporada. El mundo se identificará como WARLAND 3 BETA.

Preparación y respaldo cerrados en outputs/beta-ready/client-backup.json. No copiar ninguna DB de laboratorio al oficial: aplicar y comprobar la delta exacta sobre su propia DB cerrada. Las cuentas de otros mundos y el servidor quedan intactos. Una vez instalado, registrar las pruebas y la instalación; esta sección por sí sola no acredita instalación.


## Preparado 0.8.0: WARLAND 3 BETA (03/12/2026)

Candidato sobre el instalado 0.7.8, todavía no instalado ni publicado. Se conserva el objeto WARLAND por elección del usuario; Misiones y Asegurar zona abren el menú simplificado. Misiones completadas aparece sobre Warcoins, como indicador sin clic de HUD. La llegada muestra WARLAND 3 BETA y se retiran títulos de entrada redundantes. Limpieza específica de portales, marcos y gateways del End, conservando grietas propias, Nether, terreno e inventarios ajenos a esos bloques.

61 pruebas del proyecto y 19 de parcelas aprobadas; BDS 1.26.60.6: 184 registros + 12 comprobaciones de beta y otra ejecución con 184 registros + 294 de llegada/El Pasado. Cero errores y cierre correcto de ambos laboratorios. Sin revisión visual del cliente ni FPS Android. El servidor vigente sigue encendido. El mundo normal ya tiene multijugador habilitado; el límite de dos del BDS de estudio no se traslada a él.

Ver [BETA-JUGABLE.md](BETA-JUGABLE.md) para el alcance y las limitaciones. Instalación pendiente de nueva autorización expresa para interrumpir 19152, con Minecraft cerrado, respaldo por destino y paridad final. No iniciar temporada ni presentar el catálogo vacío de regalos como terminado. Artefactos e informes locales: outputs/beta-ready del proyecto principal. No reimportar DB de laboratorio.

## Instalado 0.7.8: espiral del lobby, Coloso y tormenta (27/11/2026)

Nueva autorización expresa del usuario: «Sí, ya guardé y cerré; instala y reinicia». Se detuvo solo el servidor 19152 con stop y Quit correctly, se respaldaron los dos mundos cerrados y Shared, y se instaló el completo 0.7.8. Un BP/RP, mismas UUID, 1.283 archivos iguales en oficial Movil 3-4 GB y servidor; DB, inventarios y progreso intactos. Servidor reabierto en 127.0.0.1:19152; los laboratorios anteriores no se tocaron. La autorización no habilita futuros reinicios por rutina.

La llegada original del lobby conserva la entrada por el centro de la espiral y añade un plano distante a mitad del descenso. El Pasado entra a pie en 380.5/63/-800.5, a 136 bloques de la salida: el jugador busca una guía blanca independiente, excluida de la película. El recuerdo intacto conserva su entrada anterior. Cruzar la guía devuelve al lobby con la llegada existente.

Coloso: reloj sincronizado warland:performance_time y controlador de espera/actuación; conserva las poses de la referencia, gesto de la mano y desaparición. Cámara lateral de tres cuartos para mostrar capa y mano. Tormenta: 104 trazos y 20 copos cercanos por ráfaga, cuatro ráfagas/s, caída de 6.5–9.5 bloques/s más viento lateral, vida corta y colisión. Máximo cuatro zonas compartidas y 2.768 partículas de tormenta vivas. No es una medición de FPS Android.

Validación: 58 pruebas de proyecto y BDS 1.26.60.6 con 184 comprobaciones de registros y 294 de recorrido/cámara/reloj/retorno; cero errores y Quit correctly. Cámara libre de bloques, línea de visión permite el vidrio de la abertura original. Sin revisión visual del cliente por orden del usuario: se comprobó el reloj y los recursos, no la imagen renderizada en Minecraft.

Informes locales outputs/past-feedback/preparation.json, installation.json y final-parity-0.7.8.json; respaldo backups/past-feedback-0.7.8-preinstall. Completo en outputs/past-feedback/WARLAND.mcaddon y exports/WARLAND.mcaddon, SHA256 01049a3a26c71a261dff424ca0806a59b2aee3282081aeeb7a4d0ee8ab81c54a. Fuente Base 0.6.25 / Lobby BP 1.2.2 / recursos 1.1.21. Publicación en rama/PR8; integración de main/Pages pendiente de revisión.

# Decision vigente 27/11/2026

El propietario exige trabajar en el mundo oficial Movil 3-4 GB; autoriza integrar El Pasado para revisarlo alli. Conservar todas las mejoras ya instaladas, incluida Particulas de biomas 0.7.3, y respaldar antes de actualizar. No requiere otra aprobacion estetica en laboratorio antes de esta instalacion.

# Decisiones compartidas

- 2026-11-27, corrección posterior de El Pasado: el usuario elige primero todo intacto y después destruido. Sustituye los destellos breves. Siete tomas, cortes también sobre bajos suaves; actor de espaldas, cuerpo legible y luz en la mano. Añadir salidas físicas del río en las dos copias y comprobarlas en BDS. Completo 0.7.3 candidato, sin instalar en los dos destinos hasta revisión final.

- 2026-11-27, El Pasado: sustituir la película pixelada por una cinemática nativa sobre una copia acotada de WARLAND I. Ruinas recorribles ahora; intacto como vista administrativa para una futura apertura. Conservar perspectiva/cortes, tres destellos de 0,3 s, ceniza solo en ruinas y TP a 59,1 s. Música de fondo hasta salir, con sonoridad similar al Umbral; luz guía pendiente. Añadir recuperación conservadora de atascos sin modificar partidas originales.
- 2026-11-27, revisión de esta rama: «los dos mundos» se refiere al servidor vigente y al oficial Movil 3–4 GB, no a las variantes intacta/destruida. Verificar ambos y el Impostor. La entrega vigente exige un addon completo BP/RP y paridad por hashes; no volver a instalar módulos independientes. El código preparado en esta rama no acredita instalación ni revisión visual en esos destinos.

- 2026-11-27: por orden de instalar del propietario, incorporar El Impostor 0.3.2 en el oficial de 3-4 GB. Conservar los 25 paquetes previos, UUID, orden, datos e inventarios; agregar BP/RP independientes (27 paquetes). No incluir propuestas del lobby ni la fusion experimental de paquetes de otras ramas. Pasivo y sin aparicion natural; Steve/Alex como alternativa autorizada a las skins personales. Publicar la fuente y ficha del atlas con las limitaciones reales.

- 2026-11-26: llegada de luz en el lobby, únicamente en la primera entrada al mundo y al morir cuando Bedrock devuelve al jugador al lobby por no tener otro spawn válido. No repetirla al reconectar ni trasladar a jugadores desde camas válidas. El usuario confirmó «Solo la primera entrada».
- Propuesta Lobby BP/RP 1.2.0: secuencia de 110 ticks, luz descendente y revelado del jugador real. La cámara empieza después del flujo del corazón; no modifica modo, inventario ni punto de reaparición. Mantener API estable 2.10.0 y las protecciones existentes. El comando de revisión /warland:llegada es solo para los administradores dentro de la luz.
- 2026-11-26, corrección visual: el jugador no debe verse antes de que baje la luz. Ocultar cuerpo, cabeza y objetos durante los primeros 76 ticks y restaurarlos con el revelado o al interrumpir. La cámara inicial mira por la abertura central del techo. Conservar el jugador real, su equipo y su inventario; no sustituirlo por un actor.
- 2026-11-26, ajuste posterior solicitado: empezar desde lejos y mostrar/escuchar truenos antes del descenso. La secuencia pasa a 158 ticks (7,9 s), con plano general a 26 bloques, dos relámpagos cosméticos y sonidos vanilla de trueno. El descenso empieza en el tick 48 y el jugador se revela en el 124. Un destello breve enlaza con el encuadre de la abertura; no atravesar el techo con la cámara. Sin entidades de rayo, lluvia global, fuego ni daño. Presupuesto: 96 partículas por secuencia completa.
- 2026-11-26, aclaración vigente: «DESDE LA CAPA DE LAS NUBES». El vórtice y los relámpagos horizontales se sitúan en Y194, dentro de la capa vanilla Y192–196 (nota oficial Bedrock 1.17.40: https://feedback.minecraft.net/hc/en-us/articles/4411311573133-Minecraft-1-17-40-Bedrock). Altura absoluta, independiente del spawn. La cámara empieza en Y216, gira hacia el ojo y acompaña la luz desde las nubes hasta el lobby, pasando por su abertura central. Se retira el corte y destello del prólogo anterior. Dos capas de nube giratorias, dos rayos dentro de ellas y sonido posicional desde arriba; emisores dirigidos al jugador para la cámara distante. Duración 222 ticks (11,1 s), descenso 60–160, revelado 188. Presupuesto finito de 132 partículas; conserva recuperación y equipo.
- La instalación y publicación de esta propuesta no están hechas. La prueba se limita al laboratorio local; no modifica el servidor del compañero. GameTest solo se usa en una sonda temporal retirada al cerrar BDS, nunca en la dependencia del pack entregable.


- 2026-11-08: preparar colaboracion con otra persona/cuenta. Cada tarea se prueba aparte. El propietario decide que pasa a oficial.
- Version oficial: WARLAND - Movil 3-4 GB - COPIA. Partida y progreso publicados como snapshots separados del codigo. Nunca sincronizar carpetas LevelDB en uso ni fusionar dos partidas.
- Los paquetes instalados son la base inicial: Base 0.6.20 (incluye lobby posterior), Dark BP 0.15.1, HUD 1.1.18. El inventario exacto esta en baseline.json.
- Mantener el servidor BDS 1.26.60.6 existente y las API actuales. Cliente observado 1.26.63.1; no actualizar BDS automaticamente. Prueba visual en el PC del colaborador pendiente.
- Bootstrap instala herramientas faltantes mediante winget solo cuando se ejecuta voluntariamente; no copia autenticaciones. GitHub y ChatGPT se autentican por persona.
- 2026-11-08, decision posterior: el propietario solicita hacer publico el repositorio al fallar la invitacion. Quedan publicos el codigo, los recursos existentes y las Releases; la invitacion sigue siendo necesaria para conceder escritura. Esto no altera la titularidad/licencias de recursos de terceros.
- Atlas generado desde los paquetes completos, con categorias, buscador, modelos 3D, clips numericos, texturas, audio y archivos originales. La cobertura se verifica automaticamente; el visor no emula la IA ni todo Molang de Bedrock. GitHub Pages se reconstruye con main; el lanzador local sincroniza y genera al abrir.
- Despues de instalar una incorporacion oficial autorizada, capturar/publicar sus packs y actualizar las descripciones afectadas; el catalogo queda como parte de la entrega. No copiar mundos abiertos ni confundir una captura publicada con observacion en vivo.
- 2026-11-08, aclaracion: el colaborador usa Linux instalado directamente y Codex desde terminal; tiene arranque dual Windows. Preparadores .sh, BDS Linux x86_64 fijado en 1.26.60.6 con SHA256 propio y mismas API/paquetes. Codex se inicia en la raiz del clon para leer el contexto. Clones/laboratorios independientes por sistema; Windows se conserva para pruebas visuales del cliente Bedrock.
- 2026-11-08, preparacion de la segunda cuenta en el mismo PC: conservar el contexto portable en GitHub y comprobar por separado la cuenta ChatGPT, la identidad GitHub y el equipo de ejecucion. No copiar autenticaciones ni modificar las credenciales del propietario. TheDarkness6859 ya tiene escritura; guia de inicio en docs/INICIO-OTRA-CUENTA.md.

- 2026-11-26, corrección posterior: el vórtice será DE LUZ en la capa de nubes, no de masas grises. Dos espirales blancas/doradas y 32 chispas giratorias sustituyen las nubes anteriores (130 partículas totales). Viento grave original de 5,8 s, con crescendo y máximo coincidente con el descenso al segundo 3; una reproducción por llegada, solo para ese jugador, cancelada al recuperar la escena. No se cambia el volumen del equipo. Conserva Y194, rayos arriba y recorrido de cámara.

- 2026-11-26, giro del vórtice: corregida la rotación anulada al combinar particle_initial_spin con particle_motion_parametric. Ahora rotation depende de particle_age en el propio movimiento paramétrico, con velocidad inicial de 72–84 grados/s y aceleración suave. Altura Y194, luz, viento, partículas y duración conservados. Referencia: https://learn.microsoft.com/en-us/minecraft/creator/reference/content/particlesreference/particlecomponents/minecraftparticle_motion_parametric .
# 27/11/2026: complemento unico y paridad obligatoria

El propietario exige integrar cada cambio en el pack completo, reinstalar el completo cuando haga falta y aplicar la misma version al servidor vigente y al mundo Movil 3-4 GB. No volver a instalar mods sueltos. La referencia obligatoria es [PACK-COMPLETO-Y-PARIDAD.md](PACK-COMPLETO-Y-PARIDAD.md). La igualdad se verifica por UUID/version, hashes y configuracion; no autoriza sustituir DB ni progreso de una partida por otra. Los antiguos mundos de estudio conservan sus datos y funciones; revisar dependencias antes de retirar registros de Minecraft. Se respeta la orden de no cerrar el servidor local.

El constructor completo 0.7.1 conserva las fuentes de la rama actual, incluido Lobby 1.2.0 e Impostor 0.3.2. Se rechaza usar el viejo candidato unificado 0.7.0 como fuente porque omitiria la llegada de luz. La paridad se audita con `tools/audit_pack_parity.py`; una prueba o un paquete generado no equivalen a instalacion en ambos destinos.


- 27/11/2026: incorporar Biomes-Particles al oficial, integrado en el pack completo, con prioridad en optimizar las particulas. Se entregan Overworld/Nether con recursos de MrsTrader, limites por jugador y sin alterar el Umbral. Unico WARLAND.mcaddon 0.7.3, mismo BP/RP en servidor y oficial. No detener servidores abiertos.


## 27/11/2026: luz fuerte, ceniza y viento en El Pasado

El usuario pide una luz muy potente en la entrada de WARLAND que guíe el regreso, ceniza como tormenta de arena y sonido de viento. Se conserva intacto y limpio el primer acto de la cinemática. El retorno usa el origen individual guardado y no se activa durante cámaras ni sobre la llegada. Orden adicional: no hacer confirmaciones visuales ni tomar el cliente; el usuario sigue jugando. Preparar y probar automáticamente sin modificar la DB abierta. Instalación oficial y paridad quedan pendientes del cierre.


27/11/2026, orden posterior «instalalo»: completado el despliegue0.7.4 en ambos destinos con Minecraft cerrado. Paridad, respaldos y conservación de registros verificados. Sin revisión visual; los procesos de laboratorios abiertos se mantienen. El servidor vigente es19152, entrada guardada «WARLAND - Luz - LAB»; no confundirlo con19160/19178.


## 27/11/2026: llegada por las esquinas, sin luces guia en la pelicula

- La luz de llegada recorre El Pasado de esquina a esquina y termina en la entrada. Plano lateral distante a mitad del descenso. No modifica la ruta de la pelicula del Coloso.
- La luz de llegada y la columna de regreso no se muestran durante la cinematica. Emision individual para preservar esa exclusion en multijugador.
- El propietario pide continuar sin confirmaciones visuales ni tomar el control de Minecraft. No cerrar partidas o servidores; dejar la instalacion preparada si estan abiertos.

## 27/11/2026: cruzar la salida reproduce la llegada al lobby

- El usuario aclaró «que se reproduzca la animacion y aparezca en el libby»: es el comportamiento solicitado, no un error que deba eliminarse. La luz de salida de El Pasado lleva al lobby y reproduce su llegada existente. Sustituye el retorno al origen por proximidad de la revisión anterior.
- /warland:pasado_salir y el menú Volver conservan el regreso original como alternativa. La cama, inventario y modo previo se preservan. Se limpian el ambiente y el registro de viaje al aceptar el traslado.
- Completo candidato 0.7.6. Sigue pendiente de instalación por orden «Sigo jugando; dejarla preparada». Servidor 19152 siempre en línea: no detenerlo ni reiniciarlo, ni tomar el cliente para revisión visual.

## 27/11: controles de Administración y plano trasero del Coloso

Candidato completo 0.7.7, Base0.6.24. Administración muestra «El Pasado y llegadas» para los administradores autorizados; también aparece en Pruebas de la beta. Permite llegada diagonal, ruinas sin llegada, película, recuerdo intacto, retorno por la entrada, salida al lobby con animación y regreso al origen. Fuera de El Pasado permite visitar el lobby y probar su llegada dentro de la luz. La acción cierra el formulario; la primera entrada no duplica la llegada y la prueba permite repetirla desde las ruinas. Los jugadores sin permiso no reciben estos controles.

El Coloso ya usaba yaw180, pero el plano anterior estaba a unos 51 grados del eje trasero. Se alinea la cámara a menos de 8 grados detrás de la capa, más apartada para encuadrar el cuerpo. No se gira el modelo, no se cambia el gesto ni su luz en la mano. La prueba nativa revisa el espacio de cámara y la visibilidad del torso entre los bloques; no equivale a una revisión visual del cliente.

El usuario ordenó instalar el conjunto. La interrupción de instalación y reapertura de19152 quedan autorizadas para esta entrega; no cambia la orden de mantenerlo encendido después. No controlar Minecraft para una revisión estética.

- Instalación0.7.7 completada con respaldo cerrado y paridad en ambos destinos. Servidor19152 reabierto; no reactivar revisión visual ni detener los estudios19160/19178.


## 08/12/2026: continuidad cinematográfica y nivel del corazón

El usuario pide la misma música desde El Pasado hasta acabar la llegada, con salida gradual; suprime saltos involuntarios, incluido el inicio, pero conserva el glitch deliberado. Cuatro golpes cortos de glitch y trueno al aparecer dentro de la cueva. El Coloso espera respirando y con puños cerrados; no se cambia su actuación aprobada. Añade igualar la intensidad del corazón al tótem vanilla. Implementación en docs/CONTINUIDAD-EL-PASADO.md. Trabajo sin controlar el cliente, sin DB abierta ni servidor. Entrega completa 0.8.19, instalación solo con cierre y respaldo.

- Instalacion0.8.19 completada con respaldo cerrado:1.371archivos exactos,23no-pack identicos,DB sin abrir,servidor sin tocar. Export y auditoria final coinciden.


## Propuesta de reposo y logo final — 11/12/2026

Preparada en `codex/coloso-reposo`, base instalada0.8.19. No instalada: el usuario pidió verla primero. Se reemplaza solo el idle que mezclaba fotogramas incompatibles por tres respiraciones lentas en24s, pies fijos, puños cerrados y miradas con pausas. Actuación/TP/modelo intactos. Se restaura logo final también en Drama, sin cambiar tiempos/audio. Estudio3D en `catalogo/coloso-reposo/`, URL local8797.108pruebas +check31/1458; BDS1.26.70.3:204registros+95llegadas, ambos logos a160ticks, cero errores y cierre correcto. Sin control de Minecraft ni DB oficial;19152 intacto. Detalles y límites en `docs/COLOSO-REPOSO-PROPUESTA.md`; informes en outputs/coloso-reposo-20261211 del workspace principal. Coordinar con la corrección de población del Vacío antes de cualquier entrega conjunta.


## Corrección del visor de manos — 11/12/2026

El usuario señaló que los puños estaban invertidos y pidió compararlos con la animación aprobada. La pose nativa ya coincidía con el último cierre del gesto: el fallo estaba en el visor nuevo, que interpretaba coordenadas y ángulos Bedrock directamente como Three.js. Se recupera exactamente la conversión de `scripts/ruins4-open-final.js`: punto `[-x,y,z]`, Euler `[-rx,-ry,rz]`, orden ZYX y caras UV oeste/este correspondientes. Se aplica a pivotes, cubos y traslaciones animadas. Se revisaron también las imágenes originales `review/hand-20-0.png` y `hand-20-1.png`.

Se conserva byte por byte toda la propuesta nativa anterior (respiración y logo incluidos); no se invierten los signos del pack para compensar un fallo del visor. Se añade «Detalle del puño». Prueba geométrica: ocho dedos se acercan al punto de contacto de la palma, las puntas se recogen por encima de los nudillos y el pulgar se opone hacia los dedos; ambos cierres conservan simetría y la pose de referencia. Revisión visual en navegador del puño y espalda. No instalación ni control de Minecraft.

## Incorporación desde una rodilla — 11/12/2026

Nueva propuesta solicitada por el usuario: el Coloso espera arrodillado, mira al suelo y apoya un puño; después se levanta lentamente. Secuencia única de20s, con respiración discreta al principio y al terminar, apoyo del puño hasta6,5s y pasos de recuperación separados (derecho7,5–11s; izquierdo11,5–15,5s). Termina de pie y mantiene el último fotograma; «Repetir» permite volver a verla. No retorna de golpe a la rodilla como un bucle.

Los brazos usan cinemática inversa sobre las longitudes reales, y las piernas conservan sus longitudes y apoyos. Se comprueban las esquinas de la geometría para situar la armadura de la rodilla y los nudillos junto al suelo, sin hundirlos. Cierre de dedos y pulgar de la película conservado. Capucha y capa siguen el tronco, con respuesta suave al incorporarse. La cámara del estudio encuadra todas las posturas y la interfaz estrecha pone controles bajo el visor.

Recurso de propuesta: `assets/colossus-rest/kneel-rise.animation.json`; constructor reproducible `tools/build_coloso_kneel.mjs`, pasando como argumento el package.json de model-tools con Three0.180.0 ya disponible. La misma pista está en `catalogo/coloso-reposo/model.json`. Pruebas independientes de transformaciones verifican suelo, apoyo del puño, pies sin deslizar, pasos con despeje, elevación continua y ausencia de saltos angulares. No se ha añadido esta secuencia a los packs ni conectado al encuentro del juego; hay que aprobar la propuesta antes de esa integración. La corrección del logo permanece preparada. Mundo, DB, export oficial y servidor sin tocar.

## Revisión de apoyos, manos y reposo continuo — 11/12/2026

Propuesta del estudio8797, todavía sin instalar: al terminar la incorporación pasa durante2s al reposo respirando y mirando alrededor, sin congelarse ni volver a la rodilla. Pie trasero sobre los dedos al arrodillarse, muñeca izquierda alineada con antebrazo, dedos que aflojan al despegar el puño y recuperan el cierre. Capa/capucha negras mediante material del visor, mangas separadas. Revisión geométrica de1.201poses a60Hz, incluidas interpolaciones: tobillos/muñecas por debajo de39°, deriva de apoyos menor a0,0011unidades y mínima penetración numérica0,0015unidades. Revisión visual de poses desde frente, espalda, ambos perfiles y tres cuartos, con detalles de pie/puño. No equivale a verificar cada imagen en Minecraft ni todas las colisiones internas. La última entrega oficial0.8.20 fue instalada por el chat del Vacío durante esta ronda; no la sobreescribir con la base0.8.19 de esta propuesta.


## Propuesta corregida: carbón del cuerpo y subida continua — 11/12/2026

Aclaración del usuario: la capa debe usar el negro del Coloso, no negro puro. El visor toma la paleta corporal original RGB42/44/46 y conserva el grano del atlas, sin emisión ni el multiplicador oscuro que anulaba el detalle; mangas sin cambios. La secuencia pasa de20a8s. Curvas cúbicas con pendiente continua mantienen el impulso en las poses intermedias y respetan las pausas/apoyos reales; después sigue respirando y mirando alrededor. Reloj de reproducción a tiempo real sin el recorte que alargaba la secuencia al caer la tasa de fotogramas. Solo propuesta del estudio8797; sin modificar packs/cliente/DB/export/servidores. La base oficial0.8.20 del otro chat se conserva para cualquier integración futura autorizada.


## 2026-12-11 — Reposición inicial de El Vacío

El usuario confirmó que los mobs sí aparecían, pero demasiado tarde. Se acelera solo la formación del grupo tras detectar población vacía, con un mob por segundo hasta el cupo existente. Se conserva la cadencia normal de reposición, las distancias y la generación. Fuente aislada desde d78b327; candidato 0.8.20 pendiente de instalación. No integrar la propuesta independiente de reposo/logo sin aceptación. Véase POBLACION-INICIAL-VACIO.md.
