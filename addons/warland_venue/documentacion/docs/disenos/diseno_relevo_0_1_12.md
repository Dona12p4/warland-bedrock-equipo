# Venue · corrección de caída, mineral y terreno · 0.1.12

[Inicio](../../README.md) · [Feedback y diagnóstico](../feedback/revision_feedback_0_1_11.md)

2 de diciembre de 2026. **Implementación autorizada, Por validar.** El usuario confirma 24 núcleos con vetas identificables, solicita corregir cámara/relevo y rechazos por madera, arena y vegetación. Confirma **Relevo fluido ON** para el lote. La distancia 128–256 y la forma aprobada se conservan; no se añade equipo ni producción.

## Caída y recuperación

La ruta de 0.1.11 sigue disponible con el interruptor nuevo OFF. ON se guarda por evento como `fluidHandoff`; los eventos ya iniciados conservan su ruta. El esquema 4 y el delta `formation_v3` distinguen los dos pasos, de modo que un lector anterior rechace el registro que no sabe recuperar.

El plan conserva una coordenada y su estado original. Solo los obstáculos del corredor añaden un destino intermedio explícito de aire o líquido. El aire previo no obliga a colocar los 335 sólidos para que avance la caída. El cursor de despeje y su intención se guardan por separado del cursor de construcción. Un prefijo de aire definitivo ya confirmado puede consumir el cursor final; ningún sólido se confirma durante el descenso.

El cuerpo se coloca después del contacto y de la pose asentada del clip, con consulta de ocupantes por tanda. Los sólidos sumergidos se despejan al líquido previsto, no a una burbuja de aire. Daño/empuje se aplica una sola vez al impacto, con intención persistida. No se teletransporta al jugador.

Cada escritura guarda intención, comprueba bloque y seis vecinos, escribe y confirma lectura. Interrupción entre despeje y cuerpo: rollback reconoce el estado intermedio propio. Una roca ajena aparecida antes de la intención de masa no se adopta. Si alguien cambió la celda a otro estado, se conserva el conflicto. La limpieza de un impacto completado sigue siendo destructiva; cancelar antes del compromiso restaura lo registrado.

Presupuesto acotado, sin subir el límite heredado: hasta 96 operaciones lógicas y ocho destinos por tick durante formación; sondeo y limpieza 32. Durante despeje, el apoyo de un ocupante se evalúa contra el estado intermedio previsto, sin contar como suelo una masa que aún no existe. Obstáculos muy densos o una retirada insegura pueden detener un tramo; no se promete una duración fija.

## Cámara y presentación

La escena remota se solicita antes dentro de los mismos 40 ticks iniciales. El fundido cubre parte de esa preparación; no acredita que el cliente haya terminado de dibujar todos los chunks.

Se comparan pocas vistas verificadas dentro de la escena, se comparte el resultado entre observadores y se evita reenviar una pose idéntica. La columna elegida se mantiene durante el descenso. El asentamiento se deriva del clip neutral F42, con margen de dos ticks para aplicar la propiedad. No se añade una espera artificial hasta F80.

El relevo exige masa confirmada y entidad asentada, sin esperar toda la decoración exterior. Para la variante nueva, el retorno normal depende de ese relevo, no de un temporizador fijo después del impacto. Hay una vista final breve y un fundido acotado para devolver la cámara. Cancelación, daño, cambio de dimensión, desconexión y ausencia prolongada de progreso conservan retorno de seguridad.

La entidad R6, forma y animación permanecen intactas. El negro observado antes del fundido es un defecto del vídeo cuya causa de renderizado no está acreditada; separar los sólidos de la caída elimina la superposición prematura verificada. No se afirma que esa medida cure por sí sola todo parpadeo del cliente.

## Mineral legible

`warland_meteor:readable=false` conserva las apariencias anteriores. Los nuevos cuerpos activan `true`; el triple de coordenadas de superficie mantiene el índice 1–335. Lecturas normalizan solo el nuevo default falso para no invalidar diarios anteriores. No cambian UUID, IDs de bloque, cantidad ni botín.

La roca conserva placas/fracturas R6, sin señales lilas de mineral. Los núcleos usan recortes más visibles del mismo atlas aprobado. **24 núcleos totales**; se conserva el reparto anterior, habitualmente tres expuestos y 21 interiores en la parcela plana. Según el entorno pueden quedar menos visibles. No toda la energía decorativa que se ve durante el vuelo corresponde a una veta final: el relevo revela los núcleos reales. La vista previa de estudio no valida el resultado en Minecraft.

La herramienta y el sello siguen vigentes: lila identifica mineral; no significa que pueda romperse antes de abrir el sello. La roca común también se puede picar con la herramienta autorizada, sin entregar el mineral del núcleo.

## Terreno ordinario y contenedores

Se retira la exclusión general de plantas y unidades vanilla recuperables por permutación: enredaderas, hierba alta, troncos, hojas, arena, grava y construcciones ordinarias no rechazan por esa causa. La clasificación se obtiene de componentes reales y se aplica a una copia del sondeo; el estado original permanece en el diario. La misma política se aplica antes de escribir y durante recuperación.

Contenedores y bloques con componente de inventario siguen protegidos, incluido su soporte inmediato. Un error por halo identifica ahora el bloque causante y su posición, en vez de culpar al aire o arena vecinos. El aviso de distancia explica que dejó de cumplirse el intervalo, sin afirmar que el jugador se acercó cuando se alejó.

**Límites explícitos pendientes:** límites de altura/chunks, bloques técnicos como bedrock y datos no representados por una permutación (por ejemplo texto de cartel, datos de otro addon o agua interna de un bloque anegado) todavía requieren preservación o un formato de recuperación específico. No son rechazos por el nombre de un material ordinario. El agua y lava como bloques del terreno están admitidas. La física de vegetación/gravedad fuera de las celdas registradas no tiene restauración exacta garantizada; no se manipulan inventarios para resolverla.

## Entrega y prueba

Primero pruebas de caracterización, diario e interrupciones; después BDS aislado sobre el compilado final. Comprobar bosque, pendientes, arena/grava, líquidos, contenedores, cancelación y reinicios entre los pasos, carga de estados anteriores y limpieza. Solo tras ello publicar el `.mcaddon` nuevo e inmutable y cotejar compilado/paquete/instalación, sin cambiar Sports.

Un guion humano concentra una caída, identificación de vetas y limpieza. El usuario registra dispositivo, entorno y mensajes exactos. FPS móvil, carga visual remota, parpadeo y transición permanecen Por validar hasta esa revisión. No se marca ningún hito Hecho ni se amplían las afirmaciones sobre inventario/PvP.
