# WARLAND 3 · Paisajes del mundo normal

Estos diez biomas se generan al explorar terreno nuevo. Si tienes permisos de operador, copia el comando de la última columna en el chat. Bedrock busca la zona más próxima desde tu posición en el mundo normal. Puede que tengas que repetir la búsqueda desde otra región. Los resultados señalan un bioma, no garantizan un espacio seguro para teletransportarse.

| Paisaje | Qué buscar | Localizar |
| --- | --- | --- |
| Bosque de amatista | Abedules de copa violeta, alliums y tulipanes rosados. | `/locate biome warland:bosque_amatista` |
| Oasis de desierto | Manantiales con arena, arenisca y palmeras inclinadas. | `/locate biome warland:oasis_desierto` |
| Costa tropical | Arboledas cálidas y agua turquesa en zonas de selva. | `/locate biome warland:costa_tropical` |
| Bosque de zafiros | Troncos de abeto, hojas azuladas y acianos entre helechos. | `/locate biome warland:bosque_zafiro` |
| Selva de manglares | Mangles entre barro, árboles de mayor altura y sotobosque. | `/locate biome warland:selva_manglares` |
| Playa de palmeras | Arena y palmeras de copa abierta junto al agua. | `/locate biome warland:playa_palmeras` |
| Caverna pálida | Busca bajo tierra. Hay calcita y toba entre las formaciones naturales. | `/locate biome warland:caverna_palida` |
| Océano de musgo | Fondo cubierto de musgo bajo aguas verdosas. | `/locate biome warland:oceano_musgo` |
| Bosque de otoño | Robles, tulipanes rojos y naranjas, claros y copas anaranjadas. | `/locate biome warland:bosque_otono` |
| Orilla de los cerezos | Cerezos, pétalos y tulipanes en orillas, praderas y arboledas. | `/locate biome warland:ribera_cerezos` |

Las vistas de claros, flores, luz entre árboles y dosel son variantes de paisaje dentro de los dos últimos bosques. La luz depende de la hora y del modo gráfico. Los nombres amatista y zafiros describen los colores de las copas. La distribución de terreno, árboles y agua depende de la semilla. Se mantienen las criaturas que ya existían en el mundo.

Las referencias visuales proceden de las galerías de [Simple Biomes Expansion](https://www.curseforge.com/minecraft-bedrock/addons/simple-biomes-expansion/gallery) y [Beyond Biomes](https://www.curseforge.com/minecraft-bedrock/addons/beyondbiomes/gallery). WARLAND usa terreno y estructuras propios, generados con bloques de Bedrock. El complemento único incluye todo lo necesario para generar estos paisajes sin activar Vibrant Visuals.

## Viajes desde la Bitácora en la versión 0.8.102

Abre **Administración → Biomas**. Elige **WARLAND** para visitar cualquiera de los diez paisajes de la tabla, **Umbral** para los cinco biomas de la dimensión oscura o **Cuevas del Umbral** para las tres entradas subterráneas. Este menú no incluye destinos de Minecraft original. El permiso se comprueba al abrir el menú y antes de viajar.

Para encontrar un paisaje de WARLAND, la búsqueda usa [la semilla del mundo](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/dimension?view=minecraft-bedrock-experimental#calculateclosestbiomefromseed) como primera referencia y comprueba el terreno cargado. Si la zona ya estaba generada con otra distribución, prueba en otra región. Si no encuentra un espacio libre, cancela el viaje sin excavar ni colocar bloques. En Océano de musgo se llega a la superficie del agua. Las cuevas tienen un acceso transitable desde la boca de la caverna.

La versión 0.8.102 agrupa las zonas de vegetación en terreno nuevo. En el área de prueba del bosque de amatista, los cambios de bioma en 47 líneas de 47 puntos bajaron de 164 a 46. Es una medición local. Las formas y la extensión de los bosques dependen del terreno y de la semilla.

## Para quien mantiene la beta

El generador está en `tools/build_landscapes.py`. Actualiza las definiciones de generación con `python tools/build_landscapes.py`. Al compilar el paquete unificado se crean la palmera y el manantial, ambos sin entidades. Los filtros de sustitución parcial se limitan al mundo normal y cada regla de distribución requiere su propia etiqueta. La generación la hace Bedrock al crear el terreno, sin escanear continuamente los chunks de los jugadores.

Las pruebas de `tests/test_landscapes.py` comprueban que coincidan los biomas del cliente y del mundo, las referencias a vegetación y las estructuras generadas. La prueba nativa `WARLAND_LANDSCAPES_PROBE=1` con `--menu-probe` requiere una copia aislada con la semilla de la beta. Comprueba el registro, el bioma natural y sus materiales en diez áreas de muestreo. El reinicio selectivo del terreno es una operación de la partida, independiente de importar el complemento.
