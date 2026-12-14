# Observatorio del Eclipse y Bitácora

## Alcance

Candidato local 0.8.103. Se conserva la entrega 0.8.100 del Taller 03, incluida la precarga en espectador y el aviso del agua. La partida oficial y el complemento de exportación quedan aparte.

## Salón

Hay tres unidades de cada juego. Las cuatro máquinas de la rosa central se mantienen y las otras ocho forman dos grupos laterales. Cuando se visita un salón de cuatro máquinas se añaden los controles nuevos solo sobre aire. El jugador debe confirmar antes del cobro. La reserva es exclusiva por ubicación física y jugador, con liberación al desconectarse o a los 90 segundos. El aviso de proximidad muestra si el puesto está libre.

| Juego | Coste | Premio bruto |
| --- | ---: | --- |
| Tres joyas | 2 WC | Pareja 3 WC. Trío 10 WC. Tres diamantes incluyen un tótem de inmortalidad. |
| Ruleta de doce luces | 2 WC | Acierto en rojo o negro 4 WC. Acierto en verde 16 WC. |
| Memoria de nácar | 2 WC | Repetir la secuencia completa entrega 4 WC y una manzana dorada la primera vez del día. Después 2 WC por acierto perfecto. |
| Pulso de oro | 2 WC | Frenar en el centro entrega 4 WC y una manzana dorada la primera vez del día. Después 2 WC por acierto perfecto. |

Los bonos de habilidad son independientes y usan el día real de Bogotá. Los rodillos tienen 125 combinaciones equiprobables, 60 parejas, cinco tríos y un único trío de diamantes. La rueda tiene seis posiciones rojas, cinco negras y una verde. El cobro es en el saldo de la cuenta, incluso si la tienda está en modo gratuito de beta.

En juegos de azar se guarda el resultado junto al coste antes de animar. Las partidas de habilidad cobran la entrada al comenzar y abonan el resultado al completarlas. Cancelar antes de iniciar deja intacto el saldo. El inventario lleno conserva el premio en la cuenta hasta volver a tocar cualquier máquina con un hueco libre. La entrega respeta el seguro. El registro de operaciones usa arcade_round y arcade_result, con premio y entrada separados del importe neto. No se equiparan los puntos de la Agenda a Warcoins.

## Bitácora

Perfil abre primero. Siguen Misiones, Guía, Equipos, Parcelas e Ir al lobby. El comando /warland:misiones abre las diarias. En Misiones → Globales cada jugador puede cobrar una vez por objetivo. La Agenda y los pagos diarios se mantienen independientes.

| Objetivo | Premio |
| --- | ---: |
| Observar cinco especies de WARLAND | 5 WC |
| Completar las 30 especies activas del bestiario | 40 WC |
| Derrotar 100 criaturas | 10 WC |
| Colocar 500 bloques | 8 WC |
| Romper 1.000 bloques | 8 WC |
| Acumular diez horas de juego | 12 WC |

El registro recoge observaciones en supervivencia y aventura, ataques y derrotas. Reconoce los descubrimientos de evento personales. Abrir la Guía o tener una grieta activa no añade criaturas al contador. Los creepers Momia y Esqueleto quedan reservados hasta que se habiliten sus apariciones. Se usan las estadísticas guardadas de tiempo, bajas de criaturas y bloques. Los encuentros históricos sin registro se cuentan desde la actualización.

## Administración

- **Línea del tiempo** usa el estilo de la Bitácora, con semana, día, Guía, ventajas y preparación o inicio de temporada.
- **Dimensiones** agrupa El Pasado y llegadas con El Umbral.
- **Eventos** incluye la agenda, activación de eventos y lluvia de meteoritos.
- **Salud y seguro** reúne la tienda de salud, el Mandato y las pruebas de vida y muerte.
- **Poderes de admin** reúne inventarios, OP solo para dueños, equipos, modos y saldo de prueba o estadísticas.

## Rendimiento y comprobaciones

Solo se guarda en caché la pertenencia estática a cada sección. Los desbloqueos se calculan para el lector actual. Hay hasta ocho fichas por página, retorno a la página anterior y plantillas separadas para texto y recetas. En la comparación de Node con 0.8.100, la primera página de Criaturas pasó de 33 controles a 10 y Armaduras de 34 a 10. La mediana por llamada al preparar Criaturas pasó de 0,1231 a 0,0340 ms. Se midió la preparación del formulario, sin contar el renderizado de Bedrock o el hardware móvil.

El visor Observatorio.html muestra los modelos del paquete en tres ángulos con iluminación aproximada. Los informes se encuentran en outputs/salon-bitacora-20261214 de la carpeta principal. Los Warcoins usados en las verificaciones pertenecen a jugadores de prueba.
