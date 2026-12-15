# Prueba única · Herrero y programación 0.1.74

**Estado: Por validar.** Las compras básicas personales de 0.1.73 ya fueron aceptadas [ind][PC]; aquí se prueban las funciones nuevas. Automatismos inicialmente OFF, «Visitas del herrero» ON por decisión del usuario. No se cambian rango ni modo de juego automáticamente.

## Resultado vigente · segunda grabación de 21:21

**No repetir la última pasada completa.** [Revisión con capturas y tiempos](../../evidencias/0.1.74/revision_prueba_forja_02/README.md). Cancelación 2/2, rechazo de inventario lleno conservando 1/2, conflicto/recuperación del **Arco**, Lanza gastada y respaldo manual ya tienen evidencia [ind][PC]. Las búsquedas terminan en **Rechazo conservador**, sin aparición aleatoria exitosa observada. Usuario confirma su prueba individual; PvP queda aplazado por falta de compañero.

Las casillas inferiores son el guion histórico y su estado inicial, no una petición de repetirlo. Los pendientes específicos y límites de lo observado están enumerados en el informe nuevo. No se cierra A2/Hito 0A ni se extiende esta prueba PC a móvil/simultaneidad. Podemos continuar el diseño del siguiente evento sin declarar validada toda la protección del Herrero.

## Antecedente · primera revisión y última pasada propuesta

**9 de diciembre · Prueba forja, 11:58,77, [ind][PC].** Ya se observan aparición/avisos, dos compras y rechazo del tercer intento, cupo agotado tras reconectar, recuperación del ensayo de Guadaña y revisión del recibo terminado, retirada y configuración conservada tras reconectar. No repetir esos recorridos completos. [Informe con tiempos, alcance y capturas](../../evidencias/0.1.74/revision_prueba_forja/README.md). Las tablas originales inferiores conservan el resultado inicial; este apartado registra el resultado posterior, sin declarar todo el caso Pasa cuando quedan subcasos.

**Preparación para la última pasada:** usa una visita normal delante de ti (35 min) para que no venza mientras comparas inventarios; retírala al acabar, sin esperar los 35 minutos. Guarda las piezas propias aparte y recibe un kit de muestras. Toma una captura del inventario antes/después en los casos de recuperación. Mantén Visitas ON. En la última pantalla del vídeo ambos automatismos quedaron ON (meteorito 24 h, Herrero cada 3 impactos); ponlos OFF si no deseas que sigan programados durante las pruebas.

| ✓ | Orden / quién | Pendiente concreto y esperado | Resultado |
|---|---|---|---|
| [ ] | 1 · Tú | Catálogo 2/2 → abre una confirmación → **Cancelar** → sigue 2/2 y mismos materiales. Con cupo disponible, Dagas con inventario lleno y pilas sobrantes (sin liberar huecos): rechaza sin cobrar. Libera luego un hueco. | No probado |
| [ ] | 2 · Tú, OP, solo muestras | Ensayo armado → compra Guadaña → aviso de pausa. **Mueve el hacha original de muestra a un hueco vacío, sin borrarla**, anota su ranura inicial y reconecta. Debe bloquear; Revisar forjas muestra AJENA, reintentar mientras siga movida no debe escribir. Devuelve la MISMA hacha a su ranura original y reintenta: una Guadaña, total −3 lingotes Oscuridad y −2 blaze respecto al inicio, cupo **1/2**. Esto prueba un conflicto; la recuperación normal sin mover nada ya se vio. | No probado |
| [ ] | 3 · Dos jugadores, supervivencia; mejor uno móvil | Primero confirma daño normal **fuera** del santuario. Después uno dentro y otro en el borde/fuera: espada, flecha, Pulso, Guadaña, Anclaje y pesca, también con menú abierto. Sin daño ni empuje al protegido. Compren simultáneamente; cada uno conserva su propio cupo/cobro. Móvil: abrir, confirmar y leer avisos. | No probado |
| [ ] | 4 · Tú, OP, sin campamento | Programación: intervalo 0 y estancia 3 rechazados, manteniendo valores previos. Buscar visita aleatoria: grabar hasta **anuncio con coordenadas o rechazo final**; si sigue esperando, mostrar el estado del menú. Cancelar una búsqueda y comprobar que cambia a «no» y permite colocar una visita. En el vídeo solo quedó mostrado el inicio. | No probado |
| [ ] | 5 · Tú, OP | Retira la visita. Visitas OFF → coloca campamento manual → retíralo → vuelve a ON. No repetir el calendario/reconexión ya demostrado. | No probado |

**Subcasos aún abiertos del guion original:** confirmar una compra cuando una visita corta acaba de vencer (sin cobro); desgaste proporcional de una pieza gastada; rechazo de pieza incompatible/cambiada durante ventana; fuego/fluidos/pistones/explosiones; retirada con contenedor ocupado. Puedes añadirlos en esta sesión si tienes preparados los materiales; si no, conservar No probado. Nombres y encantamientos de las compras normales ya estaban aceptados: no volver a probar los cuatro tipos solo por esta revisión. El ensayo de conflicto puede usar un hacha de muestra renombrada/encantada para comprobar además su recuperación, sin equipo valioso.

**A cargo del agente/ensayo coordinado:** reinicio real de BDS (ya comprobado en servidor aislado) y disparadores automáticos con reloj/control instrumentado. No te pido esperar 24/48 horas ni cortar el servidor en esta grabación. A2/Hito 0A siguen abiertos hasta resolver los casos restantes; una pasada individual no sustituye la prueba entre dos jugadores.

## Preparación y orden

Operador: `/warland_venue:menu` → Desarrollo → Herrero y campamento · Pruebas → **Visitas, programación y recuperación**. El botón de muestras sigue en Herrero y campamento. Hace falta un claro plano 7×7 con 3 bloques libres, unos 7 bloques delante, sin meteorito activo. Retira primero la preview anterior si la hubiera. Para compras usa un kit de muestras; guarda equipo propio apartado sin eliminarlo. El kit contiene cuatro recetas, pero cada visita admite dos compras.

Haz la ronda A (3 min) y después la ronda B (otra visita). Puedes probar la B solo; para santuario se necesita otra persona. No hace falta esperar 35 min ni 48 horas. Para casos de recuperación conserva las ranuras tal como estaban al pausar. Si aparece AJENA, no fuerces la entrega ni borres objetos: usa la revisión del operador.

| ✓ | Orden / participantes | Acción y resultado esperado | Resultado inicial |
|---|---|---|---|
| [ ] | A1 · 1, OP | Inicia **Visita corta delante de mí · 3 min**. Campamento y un NPC, anuncio con coordenadas exactas, sonido. Al entrar: aviso de santuario. | No probado |
| [ ] | A2 · 1 | Abre forja: X=2. Cancela una confirmación: sigue 2. Compra dos armas: 1 y después 0; un único cobro por compra, sonido/chispas. Tercer intento rechazado sin cobro. | No probado |
| [ ] | A3 · 1 | Sal y vuelve durante la visita: conserva 0/2 y no renueva los minutos. Nueva compra sigue rechazada. Si la visita vence estando fuera, debe retirarse al volver. | No probado |
| [ ] | A4 · 1 | Al quedar 1 min aparece aviso una sola vez. A los 3 min se retiran NPC y bloques propios; terreno recuperado. Una ventana abierta al vencer no cobra. | No probado |
| [ ] | B1 · 1, OP | Inicia otra visita corta: vuelve a 2/2. **Ensayo de recuperación · mis muestras** → Armar. Compra una muestra: se pausa tras un cobro parcial y muestra el aviso de pausa. | No probado |
| [ ] | B2 · 1 | Reconecta sin mover objetos: completa exactamente una compra, una pieza final, un cobro y 1/2 disponible. Nombre/encantamientos de la muestra se conservan si los tenía. | No probado |
| [ ] | B3 · 1, OP | **Revisar forjas pendientes** → tú → reintentar. La compra terminada no se entrega/cobra otra vez; sigue 1/2. | No probado |
| [ ] | B4 · 2, supervivencia | Mientras B está activa, uno dentro y otro fuera/cerca: espada, flecha, pulso de Lanza, golpe/barrido de Guadaña, Anclaje y pesca. Ni daño PvP ni impulso al protegido; observar corazones/posición, también con menú abierto. Repetir fuera ambos para comprobar que combate normal sigue. | No probado |
| [ ] | B5 · 2 | Compren simultáneamente: cupo y cobro de cada jugador independientes. Probar al menos una compra/aviso desde móvil. | No probado |
| [ ] | C1 · 1, OP, sin campamento | Desarrollo → **Programación de eventos**: cambia intervalo de cada evento, guarda y reabre/reconecta; conserva valores. Deja automático OFF al terminar. Estancia 3 o intervalo 0 deben rechazarse sin guardar. | No probado |
| [ ] | C2 · 1, OP | **Buscar visita aleatoria · 200–800 bloques**: anuncio al encontrar claro; sin mover al jugador ni despejar terreno. Revisar coordenadas respecto al spawn. Si no hay claro, rechazo conservador; no contar ese caso como fallo de caída del meteorito. Cancelación libera la búsqueda. | No probado |
| [ ] | C3 · 1, OP | Retirar una visita manualmente; OFF Visitas y colocar el respaldo manual. Después retirar y volver a ON. No debe borrar cupos ni recibos de visitas anteriores. | No probado |

## Casos complementarios para cerrar A2/santuario

Solo si se dispone de tiempo en esta misma ronda, sin repetir compras básicas ya aprobadas. Siguen pendientes hasta obtener resultado explícito:

| ✓ | Caso | Resultado esperado | Resultado inicial |
|---|---|---|---|
| [ ] | Inventario lleno para Dagas, sin pilas exactas que liberen hueco | Rechazo sin cobrar. Conversiones de pieza reutilizan su propia ranura y no requieren hueco extra. | No probado |
| [ ] | Pieza gastada, renombrada y encantada | Conserva nombre/encantamientos y desgaste proporcional; no hace falta repetir los cuatro tipos. | No probado |
| [ ] | Pieza incompatible o modificada mientras la ventana está abierta | Rechazo sin cobro; si no puedes preparar la condición, marcar No probado. | No probado |
| [ ] | Tercer estado controlado, SOLO muestras y una visita con cupo | Pausar ensayo, mover la pieza base intacta a un hueco y reconectar: bloquea, no borra/reemplaza. Revisión muestra AJENA en origen. Devolver esa misma pieza a su ranura y reintentar completa una vez. | No probado |
| [ ] | NPC/bloques: ataques, fuego, cubos, pistón y explosión | NPC/estructura conservados. Probar también fuente desde fuera de la zona y anotar daño/impulso al jugador: límites todavía abiertos. | No probado |
| [ ] | Contenedor de campamento ocupado por prueba administrativa | Retirada espera y conserva objetos; vaciar y pulsar Retirar preview completa la limpieza. No usar objetos valiosos. | No probado |
| [ ] | Reinicio real del servidor durante visita | Mismo ID/plazo/cupo y un NPC. Ya comprobado en BDS aislado; cliente pendiente. Coordinarlo, no es necesario parar el servidor para A/B. | No probado |

## Textos exactos relevantes

- `[Venue] Visita de prueba: 3 minutos, 2 forjas por jugador y aviso al quedar 1 minuto.`
- `[Venue] El Herrero ha llegado a X, Y, Z. Estancia: 3 minutos. Santuario: 15 bloques.` (X/Y/Z son las coordenadas reales).
- `[Venue] Santuario del Herrero: sin PvP ni empujes entre jugadores.`
- `Forjas disponibles en esta visita: X/2` (X es 2, 1 o 0).
- `[Venue] Ya usaste tus 2 forjas de esta visita. Espera a la próxima visita del Herrero.`
- `[Venue] Prueba: el Herrero recoge su campamento en 1 minuto.`
- `[Venue] La visita del Herrero ha terminado. Se está retirando el campamento.`
- `[Venue] Ensayo pausado: reconecta para recuperar, o pide al operador Revisar forjas. No muevas los objetos implicados.`
- `[Venue] Tu forja pendiente se ha completado. Se conserva el cobro único de materiales y combustible.`
- `[Venue] La forja necesita revisión del administrador. No muevas los objetos implicados.`
- `[Venue] Programación guardada. Los cambios de duración se aplican a la próxima visita.`
- `[Venue] Retira el campamento o termina la búsqueda del Herrero antes de iniciar otro evento.`
- `[Venue] No encontré un claro seguro para el Herrero. No se ha modificado el terreno; reintentaré más tarde.` (reintento automático solo si está habilitado).
- `[Venue] Retirada pendiente: hay objetos en un contenedor del campamento. Retíralos y pulsa Retirar preview otra vez.`

## Resultados del usuario

Por cada caso: **Pasa / Falla / Rechazo conservador / No probado**, etiqueta [ind]/[multi] y [PC]/[móvil], texto exacto del aviso y qué había cerca (jugadores, bloques, contenedores, otros eventos). Resultados posteriores revisados en el apartado superior; los casos no observados conservan No probado. [Diseño y límites](../disenos/visitas_herrero_programacion_0_1_74.md) · [Evidencia técnica](../../evidencias/0.1.74/README.md).
