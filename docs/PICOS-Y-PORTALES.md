# Picos y portales · WARLAND 0.8.106

## Cómo avanzar

Desde el día 8, abre **Guía → Objetos → Picos**. En la mesa de trabajo coloca tres unidades del material en la fila superior y dos palos en el centro, uno bajo el otro. El pico anterior sirve para extraer el material y se conserva.

| Pico | Material para fabricarlo | Nuevo recurso | Extracción doble | Velocidad base | Durabilidad |
| --- | --- | --- | --- | --- | --- |
| Netherita | Mejora habitual del juego | Ámbar ancestral | — | — | — |
| Raíz | Ámbar ancestral | Brasa en bruto | Ámbar | 10 | 2.200 |
| Brasa | Lingote de Brasa | Geoda de Eco | Ámbar y Brasa | 12 | 2.450 |
| Eco | Prisma de Eco | Ópalo de Corona | Ámbar, Brasa y Eco | 14 | 2.750 |
| Corona | Sello de Corona | Último nivel | Los cuatro minerales | 16 | 3.100 |

- Busca ámbar en las raíces del mundo normal. Puedes picar tanto el ámbar colgante como el incrustado.
- Funde la Brasa del Nether. En el Umbral, combina cada geoda de Eco de la Hondonada Silente con un fragmento de amatista. Para el sello, combina un ópalo de la Bóveda de Nácar con dos lingotes de oro.
- Si la herramienta es insuficiente, la veta permanece y se muestra el pico necesario. La bonificación se limita a las vetas de la forja. Las cantidades se resuelven en las tablas de botín, sin una segunda entrega por script.

## Cómo orientarse en La Cuna

| Dirección desde el faro | Portal | Destino |
| --- | --- | --- |
| Norte | Dorado | Tienda |
| Este | Violeta | Deportes |
| Sur | Verde | Mundo normal, punto aleatorio |
| Oeste | Azul | Observatorio y casino |

Permanece dos segundos dentro del verde. El radio máximo es de 1.000 bloques desde el centro del lobby. Se excluyen los primeros 160 bloques para evitar que aparezcas junto al santuario. El viaje busca un área natural plana de 3 × 3, con dos bloques libres de altura, fuera de parcelas y márgenes. Si sales antes de viajar se cancela. Si no encuentra destino tras seis intentos, puedes volver a entrar.

La piedra, el cuarzo y las lámparas de los cuatro marcos envejecen con el calendario. Las 47 celdas de paso de cada portal se mantienen libres. Los arcos conservan el mismo patrón si restauras un día anterior. Se respetan los bloques ajenos y las ediciones registradas.

El vidrio de **1240, 71, −1368** cambia a diario en la primera semana y después por semana. La primera carga recupera el vidrio teñido antiguo sobre el faro. Una edición manual posterior se conserva.

## Integración y pruebas

La 0.8.106 incluye la 0.8.105 y se instaló con respaldo sobre la 0.8.104. Conserva el progreso y la fecha de la partida. El laboratorio usa la base pública con los 37 módulos del equipo.

- Regenera los objetos y el botín con `python tools/build_mining_picks.py`. Actualiza los diagramas con `python tools/build_guide_recipes.py`.
- En la prueba de Bedrock usa un escenario de preparación cerrado del día 8 o posterior para minería. Para comprobar la migración del faro se usó una copia del día 30 con vidrio negro heredado.
- En `tools/verify_unified_native.py`, las variables `WARLAND_MINING_PROBE`, `WARLAND_GREEN_PROBE` y `WARLAND_GUIDE_PROBE` se usan de una en una con valor 1 y `--menu-probe`. Sin esas variables se ejecuta el recorrido general del menú.
- Los formularios se prueban con jugadores simulados. La colocación en pantalla de los rótulos, los iconos y el rendimiento en teléfonos se comprueban por separado en el cliente.

## Resultado del 14 de diciembre de 2026

La compilación de juego conserva los 5.791 archivos de la 0.8.105. Se modificaron 21 de ellos y se sumaron 19. Los identificadores del paquete de juego y del de recursos siguen iguales.

| Prueba | Resultado |
| --- | --- |
| Proyecto | 176 pruebas y validación de 37 módulos |
| Node | 217 pruebas, incluidas las de restauración del calendario y cola de viajes simultáneos |
| Bedrock 1.26.70.3 | 750 registros por ronda y cuatro cierres limpios |
| Minería | 229 verificaciones de niveles, botín y desgaste |
| Portales y cristal | 19 verificaciones en la partida de prueba del día 30 |
| Guía | 329 verificaciones de vínculos, materiales y diagramas |
| Bitácora general | 120 verificaciones, incluido el viaje al mercado y la vuelta con inventario intacto |

En la prueba del portal verde el jugador llegó a (1208,5 · 68 · −2321,5) y siguió en suelo firme tras liberar el área. El vidrio antiguo negro encima del faro volvió al amarillo del calendario del día 30. En cada marco se validaron 113 bloques decorativos y 47 celdas de portal. El ensayo no adelantó la fecha de la partida oficial.
