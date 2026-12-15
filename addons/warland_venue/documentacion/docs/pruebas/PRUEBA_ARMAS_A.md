# Lote A · Lanza y Guadaña — casos de referencia

> Nota vigente0.1.52: HUD y cadencia0.1.51 aceptados [ind]; [prueba breve nueva](../feedback/ataque_general_guadana_0_1_52.md). En A09 la exclusión por etiqueta de equipo quedó sustituida en0.1.51: Venue solo escribe sosteniendo sus armas; partido simultáneo sigue pendiente. Los casos históricos no confirmados conservan su estado.


[Inicio](../../README.md) · [Implementación y límites](../disenos/implementacion_primera_pareja_0_1_28.md) · [Diseño](../../armas_de_luz_y_oscuridad.md)

**Lote vigente0.1.46:** [habilidades, drenaje y controles](PRUEBA_HABILIDADES_0_1_46.md). Seguir ese único guion; no repetir forja/modelado. FP y TP aceptadas [ind]. Los casos siguientes son referencia histórica de la primera pareja.

## Preparación y orden

Un administrador puede grabar el recorrido individual; un segundo jugador solo hace falta para comparar PvP normal y protecciones generales. Registrar PC/móvil reales, versión del cliente y modo gráfico. Estimación: 15–25 min si se agrupan las acciones, no duración garantizada. Un vídeo continuo facilita revisar animaciones, avisos y cantidades.

1. Entrar tras instalar 0.1.29 y descargar el RP. Abrir `/warland_venue:menu` → **Desarrollo → Laboratorio del Herrero**. No debe haber meteorito activo para abrir o recibir muestras.
2. Dejar **cuatro ranuras libres** y pulsar **Recibir muestras para forjar** una sola vez: lanza de netherite, hacha de netherite, 1 lingote de Luz y 3 de Oscuridad. Son muestras marcadas; equipo/lingotes personales no se consumen. No sustituirlas por objetos de `/give` sin marca. Una entrega parcial no se repone automáticamente.
3. Con dos bloques libres delante y suelo firme, pulsar **Abrir Herrero aquí**. El aldeano provisional puede caminar; interactuar a menos de 6 bloques, sosteniendo la pieza base. El auxiliar no necesita ser operador para forjar, y puede probar una conversión si el administrador le transfiere una de sus muestras junto con los lingotes marcados.
4. Para nombre/encantamientos/desgaste, modificar **la muestra antes de convertirla**. No hace falta realizar otra forja después: se comprueba en la misma conversión de A03. Para otro juego, usar «Repetir muestras» y confirmar «Generar otro kit»; no hace falta borrar inventario ni perder las armas anteriores.
5. Consultar dificultad actual: el vídeo muestra cambios manuales, esta entrega no la modifica. Animales permiten probar ataque sin necesitar hostiles; si se cambia dificultad, restituir el valor anterior. Usar objetivos de ensayo y las muestras. Probar coste de vida en Supervivencia; no inferir daño desde Creativo.
6. Orden: menú/negativas → forjar ambas → aspecto y controles → habilidades → recargas/protecciones → cerrar. No necesita lanzar otro meteorito.

## Recorrido con casillas

| Caso | Quién | Acción y esperado | Resultado |
|---|---|---|---|
| A01 · acceso/muestras | Administrador | Entrega con cuatro huecos: cuatro pilas correctas. «Repetir muestras» requiere confirmar y crea otro kit sin retirar lo anterior. Cancelar no entrega. Comprobar repetición después de vaciar las muestras como en el vídeo. Abrir NPC; administración protegida. | [ ] No probado |
| A02 · negativas | Individual | Sostener una pieza personal no marcada: se rechaza sin consumo. Con muestra, abrir confirmación y cancelar/cambiar ranura/alejarse: no cobra ni entrega. Cerrar el Herrero con la confirmación pendiente también la invalida; reabrir para continuar. | [ ] No probado |
| A03 · forja de ambas | Individual | Mejorar las dos muestras, una vez cada una. Lanza consume 1 Luz; Guadaña 3 Oscuridad. Reemplaza la base en su ranura. Comprobar nombre/encantos/desgaste preparados, marca de muestra y cantidades. No deja objetos al suelo. | [ ] No probado |
| A04 · aspecto/animación | PC/móvil disponibles | Inventario, primera/tercera persona, reposo, golpe y uso mantenido. Lanza: silueta/agarre/movimiento nativos, punta alejada de la cámara. Guadaña: agarre de herramienta como hacha y swing normal, sin pose de lanza. Texturas visibles, proporciones y agarre cómodos. | [ ] No probado |
| A05 · Lanza | Individual | Comparar ataque, alcance y daño con lanza de netherite contra animal y hostil. La lanza conserva el mínimo nativo de 2 bloques; no ensayar pegado al objetivo. Máximo nativo ampliado en 1,5. Usar normal conserva ataque cinético. Agacharse+Usar: pulso frontal radio4, no detrás ni a través de pared; empuje/Caída Lenta3s, −12 de durabilidad y recarga12s. Mantener botón más de12s para comprobar que no se repite sin soltar. | [ ] No probado |
| A06 · Guadaña | Individual | Frente a4objetivos, golpe principal y máximo2secundarios; secundarios daño nominal4 antes de mitigación. Usar drena2corazones en4 pasos; golpear en5s después de completar el pago aplica WitherII3s solo al principal. Recarga14s. Comprobar negativa a≤2corazones, sin sacrificio letal; fallar no devuelveHP y carga expira. Comparar golpe ordinario con hacha netherite. | [ ] No probado |
| A07 · recargas/persistencia | Individual | Activar, cambiar ranura y reconectar antes de12/14s si el tiempo de conexión lo permite. La recarga conserva el tiempo restante; otra copia no la reinicia. Salir/entrar mantiene armas/encantos; imbuido no persiste. Si la conexión tarda más que cooldown, anotar «no se pudo comprobar» para ese subcaso. | [ ] No probado |
| A08 · objetivos y reglas generales | Dos jugadores para PvP; individual para animales | Fuera de cámara/ámbito protegido, comparar arma vanilla y custom contra auxiliar en Supervivencia con PvP permitido y contra mascota de ensayo. No hay exclusión por domesticación. En Creativo/Espectador o PvP desactivado no aplica daño/activa sobre el auxiliar. Herrero propio conserva protección general. La región de combate futura no se da por validada. | [ ] No probado |
| A09 · convivencia/cierre | Administrador + auxiliar si disponible | Junto a contenedores: las habilidades no alteran bloques. Comprobar interfaz junto con Sports; Venue cede Action Bar a jugadores etiquetados como equipo. Cerrar Herrero: NPC propio retirado y UI pendiente inválida; armas no desaparecen. Restituir dificultad si se cambió. | [ ] No probado |

Para fallo, anotar el **texto literal**, momento del vídeo, objeto sostenido, salud/durabilidad, dispositivo y qué había cerca. Cada subcaso puede tener resultado distinto; no marcar toda una fila Pasa si algo no se ensayó.

## Avisos reales de referencia

- `[Venue] Muestras de forja entregadas: lanza, hacha y lingotes marcados.`
- `[Venue] Ya recibiste muestras. Para generar otro kit, confirma «Repetir muestras» en Desarrollo.`
- `[Venue] La entrega de muestras necesita revisión del administrador. No se repetirá automáticamente.`
- `[Venue] La entrega de muestras cambió. Vuelve a abrir la confirmación; no se ha generado otro kit.`
- `[Venue] Este laboratorio solo acepta muestras de forja. El equipo personal no se consume.`
- `[Venue] Forja completada: Lanza Astral.` / `[Venue] Forja completada: Guadaña del Vacío.`
- `[Venue] Faltan lingotes de muestra para esta mejora. No se ha cobrado nada.`
- `[Venue] La pieza o los materiales cambiaron. Vuelve a revisar la forja. No se ha cobrado nada.`
- `[Venue] Cierra la otra ventana para abrir la forja.`
- `[Venue] La forja necesita revisión del administrador. No muevas los objetos implicados.`
- `[Venue] Necesitas más de 2 corazones para activar Corte de Marchitamiento.`
- `[Venue] El arma no tiene durabilidad suficiente para esta habilidad.`
- `[Venue] No puedes activar el arma durante la cámara del meteorito.`
- Action Bar: `§b[Pulso Gravitatorio: {segundos}s]`, `§5[Corte de Marchitamiento: {segundos}s]` y `§d[Corte imbuido: 5s · golpea un objetivo]`.

El texto definitivo está centralizado en `addon/src/config/ForgeMessages.ts` y `Equipment.ts`; este guion se coteja antes de entregar. Un rechazo antes de mutar puede decir «no se ha cobrado»; un conflicto posterior no lo promete.

## Comprobaciones técnicas separadas

Lógica pura, adaptador con dobles, recursos/animaciones enlazadas, cortes entre escrituras y no duplicación se ejecutan antes de empaquetar. BDS aislado comprueba compatibilidad real de encantamientos, metadatos/desgaste, conversión sobre Container, reinicio limpio y rechazo conservador de operación parcial. [Evidencia](../../evidencias/0.1.29/README.md).

No se pide al jugador forzar cierres del servidor. Cierre abrupto con inventario de Player sigue pendiente; equipo personal cerrado a forja. Golpe bloqueado por escudo y preservación de efectos ajenos no quedan acreditados por esta entrega. La prueba del HUD no acredita por sí sola partido+evento.

## Resultado a completar

- Paquete/SHA, fecha y cliente:
- Dispositivo/modo gráfico/participantes: [ind] [multi] [PC] [móvil], solo los confirmados.
- Caso y subcaso → **Pasa / Falla / Rechazo conservador / No probado**:
- Marca del vídeo, aviso literal, cantidades/vida/durabilidad antes y después:
- Lugar, objetivos y elementos cercanos:
- Pendientes y recuperación observada:

Hecho solo por declaración del usuario y sin validaciones pendientes.
