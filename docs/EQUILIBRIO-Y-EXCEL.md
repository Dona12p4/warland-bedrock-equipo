# Equilibrio de combate de WARLAND 3

## Uso en Windows

El complemento conjunto 0.8.44 empieza a guardar los impactos nuevos en la propia partida cuando se carga. No reconstruye los combates anteriores. Las conversaciones del chat no se recogen para este informe.

1. Guarda el mundo local **WARLAND 3 BETA** y cierra Minecraft y el libro de Excel.
2. Abre `Actualizar Excel de WARLAND.cmd` en la carpeta de WARLAND.
3. Consulta `outputs/warland/WARLAND-3-BETA.xlsx`. La fecha en Jugadores es la del guardado de la base. Los tiempos se muestran en hora de Colombia. Repetir la actualización conserva los eventos ya archivados sin duplicarlos.

El informe del servidor se mantiene separado. El modificador `/servidor` conserva la regeneración desde los archivos de servidor ya recogidos. Un informe nuevo requiere registros nuevos. El actualizador no controla ni arranca servidores.

## Lectura del libro

- **Jugadores, Registro diario, Seguridad, Economía y Movimientos** reúnen las estadísticas del mundo, la actividad registrada y los saldos. Los indicadores económicos excluyen administración. Los incidentes sirven como indicios para revisar.
- **Comparar** calcula la variación del daño medio por impacto frente al promedio ponderado de las demás opciones compatibles. Para conjuntos de armadura la referencia es recibir el mismo ataque sin armadura. Un valor negativo indica menos daño. Las filas sin referencia se omiten.
- **Armas** distingue encantamientos, oponente, armadura contraria, tipo de ataque, modo, dimensión, efectos y versión. La duración de una baja va del primer golpe del jugador al último en enfrentamientos con la misma arma y condiciones. El barrido se puede consultar en el detalle. Una baja de un golpe requiere vida inicial completa confirmada.
- **Armaduras** muestra el conjunto que llevaba la víctima, los golpes recibidos y el porcentaje de vida perdido. Una parada completa sin daño no genera impacto. Escudo equipado no implica bloqueo.
- **Criaturas** presenta ataques causados y recibidos, bajas en cada sentido y duración. El porcentaje de victoria solo usa duelos con baja. Una criatura herida por varias personas puede formar parte de varios duelos. La baja se atribuye al golpe final confirmado.
- **Impactos** muestra los últimos 2.500. Los totales incluyen el historial completo exportado. Cada corazón equivale a dos puntos de vida (PV). El daño informado por el motor puede superar los PV que le quedaban al objetivo. Las mediciones de pérdida de vida usan el cambio de salud del mismo tick cuando se puede vincular al impacto. Un dato ausente se deja vacío. La distancia se mide al impactar. Si se desconoce el arma que lanzó un proyectil, se indica su origen sin confirmar.

Cada par de participantes inicia un duelo independiente. Una baja, un cambio de sesión o más de 300 ticks sin impacto inician otro. A 20 ticks por segundo son 15 segundos de juego. Los promedios de daño ponderan impactos. La carga se separa en alta, media y baja, con cortes en 90 % y 50 %. Se distinguen críticos y efectos conocidos. La hoja señala diferencias de al menos un 25 % en armas y criaturas a partir de diez combates en cada grupo. Es una señal para investigar. Evalúa también jugadores distintos, dificultad, distancia y condiciones de prueba antes de ajustar. No se cambian estadísticas de juego automáticamente.

## Conservación y límites

La captura de combates e incidencias es automática. El Excel se actualiza bajo demanda en el PC. Cada partida guarda hasta 512 páginas de combate y 128 de seguridad, con hasta 16 entradas por página y un límite adicional de tamaño. Actualiza al final de cada sesión y más a menudo en pruebas intensivas. La rotación puede sustituir registros antiguos sin exportar. El informe advierte de posibles huecos cuando la rotación alcanza el tamaño de la memoria entre cortes.

El lector comprueba que el cliente está cerrado y que coinciden el nombre y el identificador del paquete. Verifica la copia temporal por SHA-256 y abre LevelDB únicamente en ella. Extrae las propiedades de WARLAND. El archivo local acumulado queda en `data/local-3-beta/data/audit.jsonl`. No compartas ese archivo públicamente, contiene identificadores y eventos de seguridad. La clave de cada entrada combina sesión y secuencia. Conserva la carpeta de datos al renovar los scripts. Si cambias de partida, archiva esa carpeta antes de crear otra.

## Mantenimiento

La fuente del lector se encuentra en `tools/reporting`. En la carpeta principal, el CMD va en la raíz, `statistics-store.mjs` y `warland_excel.py` van en `scripts` y los tres módulos restantes en `scripts/reporting`. Reutilizan `report.mjs`, `security-report.mjs`, el entorno de datos de `.runtime/world-tools` y el motor de Excel instalados en este equipo. Los registros del servidor mantienen sus prefijos de auditoría. El lector tolera el byte nulo que puede preceder a la línea del motor.

Pruebas de comparación y rotación con `node --test tests/balance.test.mjs`. La prueba nativa del menú incluye un golpe con peto de hierro y un remate contra una criatura con un PV. El libro de la partida no contiene resultados del laboratorio.
