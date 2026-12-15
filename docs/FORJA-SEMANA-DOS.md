# Brasa, Eco y Corona

## Cómo fabricar los conjuntos

Desde el día 8 de la temporada (semana 2, día 1), la Guía muestra tres materiales y tres conjuntos junto a Raíz. Se usa el mismo día efectivo de juego que para el ámbar, incluida la selección manual. Cada material tiene un hábitat distinto. El ámbar de Raíz sigue en el mundo normal. Un pico de netherita da una unidad de mineral por bloque.

| Conjunto | Ubicación | Mineral | Refinado por unidad |
| --- | --- | --- | --- |
| Eco | Suelo de la Hondonada Silente del Umbral | Geoda de Eco | Combina una geoda con un fragmento de amatista y obtendrás un prisma. |
| Brasa | Netherrack del Nether, Y 15 a 96 | Hierro de Brasa en bruto | Funde una unidad en un horno o alto horno para obtener un lingote. |
| Corona | Bóveda de Nácar en las cuevas del Vacío | Ópalo de Corona | Combina un ópalo y dos lingotes de oro para obtener un sello. |

Las combinaciones de Eco y Corona admiten cualquier orden. Equipa la pieza de netherita, toma el material refinado en la mano, agáchate y usa una mesa de herrería fuera del santuario y en un lugar donde tengas permisos. Elige la pieza y confirma. Se consume una pieza equipada por cada transformación. El casco, yelmo o diadema cuesta una unidad. La coraza y las grebas cuestan dos cada una. Las botas cuestan una. El conjunto completo cuesta seis unidades.

Se conservan el nombre, el texto, el desgaste proporcional y los encantamientos compatibles. Se pierde el adorno y las características especiales de la netherita. Cada pieza usa la misma protección y durabilidad que su equivalente de Raíz. Los poderes se activan al llevar las cuatro piezas del mismo conjunto en Supervivencia o Aventura fuera del santuario. Quitar una pieza corta la carga de Brasa y el recuento de golpes de Raíz. Cambiarse de equipo no adelanta las recargas.

## Poderes de los cuatro conjuntos

| Conjunto | Efecto | Recarga |
| --- | --- | --- |
| Raíz | Reduce el daño por caída un 25 %. Tres impactos recibidos en menos de cinco segundos atrapan a los hostiles a cuatro bloques durante dos segundos. Los jefes reciben una ralentización menor. | 45 s |
| Brasa | Reduce fuego un 60 % y lava un 30 %. Cinco impactos cuerpo a cuerpo cargados encienden las grietas. El sexto completo empuja e incendia tres segundos a los enemigos cercanos al blanco sin alterar el terreno. | 25 s |
| Eco | Despeja la niebla ambiental del Umbral y amortigua las vibraciones. La Cucaracha Umbral y el Aullador necesitan acercarse más. El calor y las corrientes de aire siguen delatando al portador. | Continua |
| Corona | Los demás miembros del equipo a ocho bloques reciben un 10 % menos de daño de criaturas. Dos pulsaciones de agacharse en medio segundo repelen a los monstruos y dan Velocidad I a esos aliados durante cinco segundos. | 60 s |

Raíz no otorga sigilo ni curación. Corona no revive y su aura no se acumula. Eco no revela objetivos ni impide que un Warden existente ataque. La caída directa sobre un chillador puede hacer que se oiga. Mientras el portador pisa la placa se suspende su capacidad de invocar. Si otra persona sin Eco pisa la misma placa, prevalece el aviso normal. El registro de restauración persiste si el chunk se descarga.

## Combate de la forja astral

| Arma | Daño base a plena carga | Recarga |
| --- | ---: | ---: |
| Dagas de Sombra | 6 | 0,35 s |
| Báculo de Quitina | 8 | 0,70 s |
| Guadaña del Vacío | 11 | 0,70 s |
| Martillo Telúrico | 11 | 1,05 s |
| Lanza Astral | 9 | 1,15 s |

El indicador usa la misma recarga que el daño. El barrido secundario de la guadaña no genera calor adicional. El arco y la espada espectral conservan su función original.

## Generación y límites

El Vacío y el Umbral comparten terreno. En regiones nuevas de 48 × 48 bloques con espacio suficiente, una bajada transitable lleva al Jardín de Esporas. Sus galerías de hongos y raíces forman un circuito con la Bóveda de Nácar, de piedra oscura y calcita. La cámara de nácar tiene dos grupos de tres posiciones de Corona. El recorrido vuelve a la entrada. Para visitar una región nueva como administrador dentro del Umbral, abre `/warland:umbral` y elige **Explorar biomas → Cuevas del Vacío**.

Cada región registra su orientación y altura. Se excluyen las regiones con chunks explorados antes de esta versión. El terreno previo queda disponible para Eco en columnas de la Hondonada Silente con suelo apto y espacio libre por encima. Brasa prioriza las paredes expuestas del Nether. El generador de vetas solo revisa chunks ya cargados hasta tres chunks del jugador. Admite hasta dos tareas por dimensión y comparte el trabajo entre jugadores.

Hasta el día 8, las posiciones de los minerales conservan su roca sin luz ni botín especial. Al cambiar el calendario se actualizan las vetas cercanas al jugador. Las lejanas esperan a que se vuelva a cargar y visitar la zona. Se ocultan al retroceder y una posición minada no se repone. El historial de columnas editadas empieza con esta versión. El juego no distingue todos los bloques de roca colocados antes de tener ese historial. La limpieza de vetas antiguas en el mundo normal se limita a los chunks de la forja anterior y sus alturas de generación. El inventario, el equipo existente y el refinado de materiales ya obtenidos se conservan.

## Reproducción técnica

- `node tools/forge-art.mjs` genera los modelos, atlas, iconos, bloques, botín y recetas a partir de las mismas plantillas de equipamiento de Raíz.
- `python -m unittest discover -s tests -p test_forge.py` comprueba los enlaces del paquete, la geometría de Eco, las recetas y la persistencia con una prueba de terreno simulada.
- `WARLAND_FORGE_PROBE=1` con `--menu-probe` en el verificador nativo activa la prueba de minería y forja en BDS desechable. La prueba crea terreno de ensayo y un jugador simulado en su propia copia.
- `node tools/forge-viewer.cjs <carpeta-de-salida> <carpeta-del-completo>` lee los archivos entregables del RP. El visor se compila con Three.js r180 y esbuild. `node tools/forge-capture.cjs <carpeta-de-salida>` revisa las vistas con Playwright. La luz de estudio y la pose son del visor y el renderizado del cliente puede variar.
- `node tools/cavern-check.mjs <carpeta>/cueva.json` recorre las galerías con el relieve de producción y guarda un ejemplo. Con Playwright y Edge, `node tools/cavern-capture.cjs <carpeta>` prepara el atlas interactivo de las dos semanas. Es un plano de los bloques generados, no una captura del juego.
