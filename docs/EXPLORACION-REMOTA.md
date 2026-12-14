# Exploración remota · 0.8.98 instalada

El 14 de diciembre de 2026 las cuatro colecciones se integraron en WARLAND 3 BETA junto con la precarga musical de El Pasado. La 0.8.96 que se cita abajo fue el ensayo previo. El paquete instalado y la auditoría de la partida nueva se describen en docs/ESTADO.md. Las 46 rutas acortadas conservan los identificadores y el contenido original. No volver a importar el ensayo.

## Qué aparece

| Origen | Plantillas | Contenido |
| --- | ---: | --- |
| [Medieval Structures 1.4](https://mcpedl.com/medieval-structures/) de Trotamundos872 | 55 | Castillos, campamentos, refugios, almacenes y barcos, con el mobiliario que emplean de Feudal Furniture WE 9.1 |
| [Dan’s Sky Town 1.6](https://mcpedl.com/sky-town/) de Daniel | 23 | Un pueblo en el cielo con casas, pasarelas y plaza |
| [RPG World Ambience](https://mcpedl.com/rpg-world-ambience/) de TheLegendsStudius | 347 | Ruinas, torres, tesoros, oasis, islas y conjuntos naturales |
| [Villages Re-Imagined](https://mcpedl.com/villages-re-imagined/) de Voxen | 992 | Pueblos y ciudades con plazas, granjas, calles y viviendas por bioma |

Las cifras cuentan piezas de construcción. Una ciudad ensambla muchas piezas en un mismo lugar. Los 1.417 archivos de estructura participan en las tablas de generación. Las variantes de Nether de Medieval y Villages se mantienen en el Nether. Los otros sitios aparecen en el mundo normal. El Umbral y El Pasado quedan fuera.

## Rareza compartida

Una sola [cuadrícula nativa de Bedrock](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/worldgenreference/examples/jigsawstructuresets) regula las cuatro colecciones. Cada dimensión genera su propio terreno. En cada celda de 63 × 63 chunks (1.008 × 1.008 bloques) hay un máximo de un intento para el conjunto. La separación configurada es de 24 chunks (384 bloques). Los filtros de bioma y las condiciones del terreno pueden dejar celdas vacías. Las distancias exactas dependen de la semilla. El margen se aplica al inicio de cada conjunto, sin imponer distancias entre casas de una ciudad, a aldeas vanilla ni a estructuras de otras fuentes.

Solo se aplica a terreno que se genere después de activar el complemento. No hay barridos de jugadores, procesos de repoblación ni teletransportes. No se agregan los eventos hostiles ni los scripts, música, comandos, menús, recetas de mobiliario o cambios de comercio externos. Se conserva la fauna de las construcciones y se mantiene el comportamiento normal de las criaturas de WARLAND. No hay un modo pacífico forzado.

El generador traduce las reglas de superficie, islas y subsuelo a estructuras nativas y adapta las etiquetas de clima de RPG a las existentes. Da preferencia a puntos de interés frente a decoraciones aisladas. El almacén de piedra comparte las probabilidades de los refugios subterráneos. Se corrigieron dos conectores del pueblo flotante, un dispensador sin botín y una textura de cesta ausente. Se incluyen 353 bloques decorativos que utiliza el mobiliario medieval. Los objetos de asiento y ensamblaje que exigían scripts externos quedan fuera.

## Prueba de la versión 0.8.96

La lista de orígenes y sus SHA-256 está en `tools/discoveries.sources.json`. Para preparar las copias locales con autorización de uso, ejecuta en la raíz del clon los siguientes comandos. Necesitas FFmpeg y una carpeta de salida nueva.

```sh
python tools/prepare_discoveries.py --download
python tools/prepare_discoveries.py
python tools/build_unified.py --out .local/equipo-104
```

El primer comando obtiene únicamente los cinco archivos que faltan. El segundo los verifica sin conexión. Se usa `.local/discoveries` o la ruta indicada por `WARLAND_DISCOVERY_CACHE`. Si los preparas manualmente, cada archivo lleva su SHA-256 y la extensión `.zip`. El conversor admite también la caché privada anterior. Un archivo distinto se rechaza antes de incorporarlo al complemento. Conserva los originales y el paquete resultante fuera de Git.


- Compilar con `python tools/build_unified.py --out .local/expedicion96` en un destino nuevo.
- Ejecutar `python tools/check_discoveries.py .local/expedicion96 RUTA_BASE_095` contra el directorio de la 0.8.95. Verifica el ZIP, los materiales, las referencias de botín, las conexiones, la cobertura de las plantillas y el contenido anterior.
- Para el ensayo BDS establecer `WARLAND_DISCOVERIES_PROBE=1` y usar `tools/verify_unified_native.py --menu-probe` con un laboratorio desechable. El ensayo visita primero lugares indicados por el localizador en la semilla de laboratorio. Después prueba el ensamblaje controlado lejos de esos lugares. Un cambio de semilla, pesos o distribución exige medir de nuevo las coordenadas.


## Medición en terreno de laboratorio

En la versión final se lanzaron 36 búsquedas en el mundo normal desde nueve puntos de partida y dos búsquedas en el Nether. Se consultaron cuatro tipos representativos del mundo normal, uno de cada colección. Hubo 30 ubicaciones distintas en 30 celdas distintas y seis coincidencias al consultar desde lugares diferentes. El par más cercano de la muestra quedó a 1.784,7 bloques. Son resultados de una muestra por semilla, no un mínimo universal. Las coordenadas exactas están separadas en `distancias.json` para evitar revelar los lugares por accidente.

| Ejemplo consultado desde el origen | Distancia observada en bloques |
| --- | ---: |
| Pueblo de llanura de Villages Re-Imagined | 3.951 |
| Dan’s Sky Town | 12.761 |
| Ruinas y construcciones RPG de llanura del grupo consultado | 14.045 |
| Edificios medievales de llanura | 21.152 |

La distancia al primer hallazgo de cualquier tipo puede ser menor. Los 170 tipos de generación se reparten entre 158 del mundo normal y 12 del Nether.

## Archivos históricos de prueba

El candidato de prueba de la 0.8.96 está en `.local/expedicion96`. El informe y la copia privada para revisión están en `outputs/estructuras-0896-20261214` del directorio principal. El archivo de esa carpeta fue reemplazado en la entrega conjunta. Abrir un .mcaddon directamente en Windows puede iniciar una importación. El ensayo aislado se conserva fuera de los paquetes activos.

La compilación sobre a4f7fd4 conserva las 3.249 rutas de la base, añade 2.492 y cambia los dos manifiestos, el identificador de versión del registro de combate y el atlas de texturas. Se comprobaron los 2.455 conectores, las 37 tablas de botín referenciadas y las claves originales del atlas. El archivo final pesa 52.238.996 bytes, con SHA-256 `c5cbb88e1d764f1c402b1ff56b31401beb0bca8f0bbebb9a44cdce275af7bdd7`.


## Control del resultado

En la muestra de seis ubicaciones naturales de Bedrock se encontraron una estructura medieval, dos robles gigantes y un conjunto de heno de RPG, el pueblo flotante y una aldea de llanura. Los dos robles coincidieron exactamente con los recuentos de sus plantillas, uno de 255 troncos y 2.019 hojas y otro de 225 troncos y 1.575 hojas. El pueblo flotante dio materiales de construcción entre Y 222 e Y 236 en el área muestreada.

Las comprobaciones se realizaron en Bedrock Dedicated Server 1.26.70.3. El ensayo de localización utilizó los 5.741 archivos del complemento. En el ensayo de bloques y ensamblaje se instrumentaron únicamente el manifiesto y el inicio del paquete de comportamiento y se añadió una sonda de prueba. Queda pendiente una revisión gráfica en el cliente y el rendimiento en teléfonos físicos.
