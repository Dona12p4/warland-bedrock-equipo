# Corazón de Cristal y HUD — Bedrock 0.8.15

La propuesta elegida es una construcción de vidrio blanco vanilla colocada en el centro del lobby. Sus perfiles inclinados se forman escalonando bloques enteros; no se añade un mineral ni un bloque de escalera de vidrio. Tres prismas principales y una esquirla baja rodean la luz central. El interior hueco contiene linternas marinas, con texturas normales del juego.

Se conservan el suelo de aparición, el patio de 7 × 7, la columna vertical de descenso y cuatro accesos. La intervención está limitada al antiguo pabellón central; no mueve el resto del lobby. La luz del centro permanece encendida también al final de la semana.

| Día | Construcción |
|---|---|
| 1 | Vidrio blanco, base clara y luz interior. |
| 2 | Primeras manchas gris claro. |
| 3 | Fisuras oscuras entre las caras blancas. |
| 4 | Desgaste más extendido, luz central conservada. |
| 5 | Bases oscurecidas y más fisuras. |
| 6 | Pequeños huecos y bordes rotos. |
| 7 | Cristal deteriorado, todavía con blanco y núcleo luminoso. |

La cronología existente sigue siendo manual y global, desde `/warland:linea_del_tiempo`. No se inicia ni se reinicia la temporada; solo están diseñados los siete días existentes. Las semanas posteriores permanecen pendientes.

## Incorporación segura

El addon construye el nuevo centro cuando se cargan los chunks del lobby. Compara cada celda con la versión anterior correspondiente al día guardado y conserva bloques distintos, contenedores y modificaciones registradas de jugadores. Avanza como máximo 48 celdas y 3 ms por tick, guarda el cursor y puede continuar tras reconectar. Al terminar no sigue reescribiendo bloques. La cronología conserva todos sus índices, el día, historial y registros de ediciones; las futuras fases delegan únicamente el centro al constructor de cristal.

No se copia una DB de pruebas al mundo. El servidor 19152 permanece sin modificar: esta entrega se instala únicamente en WARLAND 3 BETA y Shared cuando el cliente está cerrado, según la excepción vigente.

## Panel personal

Solo Warcoins arriba a la derecha. No muestra Misiones ni Keep; los beneficios y misiones siguen funcionando en sus menús. Se oculta el panel entero, incluido su borde, durante El Pasado, llegadas, devorar y la animación de muerte. Recupera el saldo real al finalizar sin interpretar códigos de cámara como monedas. La barra lateral antigua se retira sin borrar sus objetivos ni saldos.

## Verificación

Las pruebas automáticas comprueban las siete fases, bloques vanilla, patio y accesos, persistencia, contenedores, cambios de jugadores, luz central y retirada/restauración del HUD. Las pruebas nativas se ejecutan en copias desechables con BDS 1.26.60.6. No equivalen a revisión visual del cliente ni a medir FPS móvil. Los informes privados y el estado de instalación están en `outputs/hud-crystal-20261206/` del equipo propietario.
