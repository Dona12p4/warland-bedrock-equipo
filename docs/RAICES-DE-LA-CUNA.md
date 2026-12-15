# Raíces de La Cuna

Instalada en WARLAND 3 BETA · 0.8.37 · 12/12/2026. La temporada conserva su calendario y los jugadores su progreso.

## La semana del despertar

Durante la primera semana los jugadores pueden reunir netherita como siempre. El día 8 la luz que pierden los árboles enfermos de La Cuna empieza a cristalizar en sus raíces, en lo profundo del mundo normal. La Guía de la Bitácora descubre las fichas de ámbar y armadura para todos, incluidos quienes entren tarde. La vista de administración puede enseñar las fichas antes, sin activar la generación.

En una cueva amplia, mira bajo el techo de pizarra profunda entre Y −52 y −8. Verás una raíz ramificada de roble oscuro con musgo, brotes, trenzas y dos o tres racimos luminosos. Los troncos son sólidos y se pueden talar. Las raíces colgantes y el ámbar se pueden atravesar y seleccionar. Conviene recoger el ámbar antes de romper los soportes. Cada racimo emite luz de nivel 12 y entrega una unidad al picarlo con un pico de netherita. El ámbar se apila hasta 64.

La primera semana no hay bloques ocultos ni sustituciones en la roca. Los huecos siguen siendo aire. Desde el día 8, la primera visita a un sector cargado y apto permite que crezca allí la estructura. Funciona también en cuevas exploradas durante la primera semana. La gruta no se retira si se cambia la fecha después del crecimiento. La extracción es definitiva.

## Transformación

Equipa netherita, lleva ámbar en la mano, agáchate y usa una mesa de herrería en el mundo normal, fuera del santuario y con acceso a la zona. Selecciona la pieza y confirma. La conversión es permanente. Cada pieza se puede combinar con otras armaduras.

| Pieza | Ámbar | Protección | Durabilidad |
| --- | ---: | ---: | ---: |
| Capucha | 1 | 3 | 407 |
| Coraza | 2 | 8 | 592 |
| Grebas | 2 | 6 | 555 |
| Botas | 1 | 3 | 481 |

Conserva el nombre, la descripción, el desgaste proporcional y los encantamientos compatibles. Se comprueba de nuevo la pieza, la distancia, el nivel de acceso y el saldo de ámbar antes de convertir. La transformación descarta adornos y propiedades especiales de la netherita, por ejemplo la resistencia del objeto al fuego. Las botas hacen que el Rastreador perciba la marcha normal sobre suelo como pasos suaves. Correr y romper o colocar bloques siguen delatando al jugador. Los ojos del maniquí y la iluminación cálida de estudio representan la propuesta. En partida el rostro es el de la skin y el motor calcula la luz.

## Generación y rendimiento

El calendario de la temporada usa el día civil de Bogotá. La cronología del lobby conserva sus siete etapas. El día 8, con la partida abierta, hay una cola de hasta cuatro trabajos simultáneos en total, con turnos por jugador a un máximo de una admisión por visitante cada diez ticks. Se recorren primero los chunks cercanos, hasta tres de distancia. La cola solo trabaja en el mundo normal y con chunks cargados. Los que ya se generaron son elegibles al igual que los nuevos.

Una semilla persistente selecciona aproximadamente un tercio de los chunks como candidatos. Cada uno prueba hasta 36 puntos distribuidos en tres bandas, con hasta cuatro intentos de ramificación bajo techo de pizarra profunda. Se requieren al menos cinco celdas verticales de aire en el arranque, dos libres bajo cada tronco antes de colocar los colgantes y una copa conectada de al menos 11 troncos y extensión mínima de 6 × 3 bloques. Solo se usan celdas de aire dentro del chunk y de la banda de profundidad. Ni la piedra ni los líquidos ni los cofres se sustituyen. Si hay entidades en el volumen de los troncos se aplaza el intento.

Se excluyen el santuario, las parcelas y los márgenes de protección. Se registran las columnas donde alguien pone pizarra profunda durante el uso del paquete. La detección se basa en forma, altura y material. Una sala subterránea excavada bajo roca natural o una construcción antigua sin reclamar podría reunir las mismas condiciones. Cada chunk revisado ocupa un bit en una región de 32 × 32. Un chunk descartado tampoco vuelve a sortearse. Las piezas antiguas de pared quedan definidas por compatibilidad, fuera del generador.

## Estudio 3D

El visor muestra la función canopy del juego con una distribución de ejemplo. Se puede girar y acercar la cueva y pulsar Ver día 7 para comparar sin desplazar la cámara. El paisaje, las texturas de los bloques de Minecraft y los halos son una representación de estudio. Las piezas colgantes y la armadura se leen del paquete construido. Ver el visor no cambia el reloj de la partida.

## Comprobaciones y archivos

- Juego 128ca4c. Se integró la sirena de 918c710, con sus sonidos exactos. La propuesta conserva las UUID del complemento completo. Respaldo verificado en backups/gruta-0837-20261212.
- Generador de arte en tools/root-art.mjs y tools/grotto-art.mjs. Visor autónomo con node tools/root-viewer.cjs CARPETA_SALIDA CARPETA_CANDIDATO y NODE_PATH con three 0.180 y esbuild.
- Paquete instalado desde .local/raiz-09/WARLAND.mcaddon, SHA256 0934d268511c2a983a5edb29ba2e097cee375788e1ef04b2d790f80410fb2d01. 1.589 archivos cotejados dentro y fuera del ZIP, 50 añadidos y 11 modificados frente a 0.8.36, ninguno retirado. Los audios coinciden. 1.682 hashes de origen verificados.
- 132 pruebas aprobadas y revisión de 31 módulos con 1.680 archivos. Incluye 512 distribuciones distintas y comprobaciones de soporte, ocupación, persistencia, descarga del terreno, calendario, parcelas y modelos sin caras exteriores solapadas.
- Bedrock Dedicated Server 1.26.70.3 confirmó 222 registros y 39 comprobaciones específicas sin errores y con cierre correcto. Se compararon 1587 archivos exactos fuera del manifiesto y main instrumentados. En la última pasada, 18 de 100 chunks naturales cargados tenían espacio adecuado antes del filtro de rareza. El ensayo fuerza una semilla apta para probar el cambio de día en una gruta natural. La proporción es local.
- Se probó la extracción con loot mine y la transformación con un jugador simulado. Al cortar el soporte se desprendió la raicilla. En un primer intento ampliado la zona de prueba tardó en cargar. Se corrigió la espera en el simulador aislado. Los ensayos están archivados en .local/ensayos-ambar. El cliente de juego, las pantallas táctiles y el rendimiento móvil quedan sin verificar. No se modificó ningún servidor persistente.
