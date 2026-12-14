# Experiencia de WARLAND 3 · 0.8.72

Candidato de prueba del 13 de diciembre de 2026. El mundo oficial conserva la versión 0.8.67. No se abrió la base de datos. Para cualquier entrega posterior hay que conservar el trabajo de parcelas, el formato breve del bastón, el catálogo y los enlaces de la Guía. Los informes y los archivos de consulta están en `outputs/experiencia-0872-20261213` de la raíz de trabajo.

## Recorrido

- El recuerdo intacto tiene un horizonte azul y luz de día simulada para cada espectador. El efecto se administra por jugador sin mover el reloj común. Se descuenta el tiempo transcurrido de la visión nocturna que lleve. La tormenta y la oscuridad pertenecen a las ruinas.
- La cámara espera la lectura de 99 columnas de chunks y comprueba el suelo del escenario. Consulta hasta 16 columnas por tick, reintenta las que faltan y abandona la preparación si no responde el terreno en 160 ticks. Bajo el fundido inicial se adelanta la carga de los planos alejados. El motor puede verificar los bloques del servidor, pero no conocer cuándo acaba de dibujarlos cada pantalla.
- En el Umbral se retira la ceguera continua de base. Se conservan la niebla, los efectos de ataques y los dos niveles de Claridad.
- Al entrar y salir de la tienda, los arcos usan la misma corriente dorada en movimiento. Se conservan la espiral y la espera de 40 ticks para viajar.
- La comida normal se permite en el lobby, el mercado, las parcelas protegidas y El Pasado. Se reconoce el alimento aunque no exponga un componente de comida. Si se apunta a un bloque interactivo o se puede plantar el alimento, se conserva la protección. Para comer en ese caso basta con apuntar al aire. La fruta coral sigue restringida por el teletransporte.

## Guía e inventarios

La Guía abre directamente el índice. Warcoins explica el cajero y Tienda explica el seguro de 40 WC para una muerte. La consulta externa incluye 25 fichas de criaturas. Se regeneraron Espectro, Cucaracha Umbral, Aullador, Titán, Sombra, Garganta Abierta y Creeper térmico a partir de los recursos de juego. El rediseño de inventario comprende 32 piezas de ocho conjuntos y el peto del Osario. No se alteraron sus prestaciones ni la geometría equipada. Se pueden reproducir los iconos con `node tools/armor_icons.cjs` y los retratos con `python tools/journal_portraits.py`.

Los dueños y administradores pueden seleccionar una pila de otro jugador y después un hueco libre propio. El formulario nativo comunica una selección por respuesta. El movimiento usa dos pulsaciones y se confirma solo en el destino. Se conserva la consulta mediante Detalles. Ver [Administración](ADMINISTRACION-BITACORA.md) para conocer los límites, las comprobaciones y el registro.

## Primera semana en la tienda

La propuesta interactiva de `Tienda.html` es independiente de la economía del mundo. Con una hora al día y las tres misiones completadas cada día se pueden reunir 56 WC en una semana, suficientes para el seguro al quinto día si se ahorra.

| Venta | WC | Estado |
| --- | ---: | --- |
| Ocho panes | 4 | Vigente |
| Dieciséis antorchas | 3 | Vigente |
| Seguro para una muerte | 40 | Vigente |
| Recuperar un corazón perdido | 100 | Vigente |
| Insignia violeta | 16 | Vigente |
| Estela de ámbar | 24 | Vigente |
| Brújula normal | 6 | Propuesta |
| Cama, fogata y barril | 8 | Propuesta |
| Peluche de gato | 12 | Propuesta |

Durante los días 1 y 2, cuatro panes de bienvenida una vez por cuenta. Durante los días 3 y 4, brújula a mitad de precio tras la misión de exploración. Durante los días 5 a 7, insignia Fundador al completar tres días de misiones. Las tres ventajas son propuestas, también para jugadores en solitario.

## Comprobaciones y límites

- `auditoria-16.json` acredita la entrega vigente 72d. Los 33 iconos de mano e inventario se dibujan en una cuadrícula de 16 × 16, con siete colores opacos como máximo. Pesan en total 5857 bytes frente a los 30656 de la propuesta de 32 × 32. Se verificaron las 33 rutas del atlas y los 33 PNG incrustados en la Guía. Solo cambian estos PNG respecto de 72c. El informe `auditoria-final.json` corresponde a 72c, con 106 comprobaciones de menú sobre esa revisión. Incorpora la X roja de parcelas de 178c82c. Solo cambian los controles action y entry de warland_book.json respecto de 72b. Se regeneró la interfaz y se repitieron las pruebas de límites del libro. El código ejecutable es idéntico. El informe previo `auditoria.json` coteja los 2747 archivos del paquete y los archivos de las pruebas con el candidato. Dos altas, 79 cambios y ninguna eliminación respecto del export 0.8.67. Los scripts que se instrumentaron para los ensayos se enumeran por separado.
- 157 pruebas de proyecto. Control de 37 módulos y 2872 archivos. Casos adicionales de permisos revocados, ranura ocupada, carga en frío y geometría del inspector. Los formularios caben en 306 × 174 unidades lógicas. Se comprobó la posición de las 42 casillas.
- Bedrock 1.26.70.3 con jugadores simulados. 356 registros por ronda. Administración y alimentos 57, recorrido 127, Guía 147, mercado 85, habilidades y visión 57, menú 106. Todas las rondas finales cerraron correctamente. El primer ensayo de menú carecía de terreno. La repetición con el escenario cerrado pasó.
- Cinco ensayos registraron durante la preparación del Umbral el aviso previo de límite de chunk incompleto. El ensayo de menú con la copia cerrada y la repetición de las 57 comprobaciones de habilidades sobre esa copia no lo registraron. La generación del Umbral no se cambió ni se considera resuelta la advertencia.
- El lector `Guia.html` pasó 114 fichas, 332 enlaces y 24 recetas en escritorio y con entrada táctil simulada. `tests/guide_sizes.cjs` comprueba 12 tamaños de pantalla. La cesta se probó en cuatro. Los resultados están en `pantallas.json`, `guide_browser.log`, `diagrams.json` y `tienda-pruebas.json`. No se evaluaron el renderizado de Minecraft ni los FPS de un teléfono físico.
