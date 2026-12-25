# WARLAND 3 · Aportes de la 0.8.129

Tres correcciones sobre la [beta 0.8.127](APORTES-DONA12P4-08127.md). Esta rama conserva el mapa de equipo del día uno en su versión publicada.

## Revisión en Minecraft para Windows

| Sistema | Cómo reproducirlo | Resultado observado |
| --- | --- | --- |
| Equipos | Escribir dos palabras, elegir B, editar el nombre, quitar el color, elegir 6, aplicar B a la primera palabra y guardar. | Los 16 tonos y las cuatro acciones se distinguen. El teclado se abre por separado. La ficha del equipo conserva el cian y el dorado. |
| Guía | Abrir Criaturas en la vista de administrador, bajar a Creeper Fantasma y volver desde su ficha. Probar también Impostor → Equipos y volver dos veces. | La fila queda resaltada entre sus vecinas. La lista sigue siendo continua y gira alrededor de la selección. Se guarda la identidad de la ficha durante la consulta, sin depender del nombre visible ni de la posición en píxeles. |
| El Pasado | Reanudar el recorrido desde fuera de la dimensión. Repetir mirando a −90° y −180°. | La cámara queda a 90° frente a la salida de la cueva. El cambio de orientación se prepara durante el fundido y no se aplica de nuevo al caminar. Entrar al pueblo intacto conserva su orientación original. |

## Comprobaciones

En la copia de Windows 26.71 a 1920 × 1080 se usaron ratón y teclado. Para la cámara se preparó el estado de pausa y se midió la rotación en una copia desechable. El paquete entregado está libre de esa instrumentación.

- Las pruebas de regresión de [visuales432.test.mjs](../tests/visuales432.test.mjs) recorren las fichas, incluidas las bloqueadas, y comprueban los controles y la orientación de entrada.
- 56 pruebas de Node y 7 de Python superadas en el ámbito revisado. Se validaron los 37 módulos. Bedrock 1.26.70.3 superó 774 comprobaciones comunes y 26 de menú con jugadores simulados.
- El cambio se limita a siete archivos del paquete unificado. Se conservan los identificadores de los paquetes, el mapeo de propiedades y el contenido de Sports y Venue. Esta entrega no reinicia el mundo ni modifica el progreso.
- La revisión de escritorio no cubre los controles táctiles de un teléfono ni una sesión entre dos cuentas reales.
