# Propuesta · impacto por grupos y cuerpo fracturado

[Inicio](../../README.md) · [Feedback que la motiva](../feedback/revision_feedback_0_1_15.md) · [Sonda real](../../evidencias/revision_explosion_2026_12_02/README.md)

**Estado: aprobado por el usuario el 02/12/2026; MVP técnico 0.1.16 publicado e instalado, Por validar en cliente.** El usuario aprobó destrucción por grupos y dirección fracturada; conserva el equilibrio ya aceptado. La forma nueva está preparada como estudio y su integración depende de cerrar la silueta negra en cliente.

## Recomendación técnica

Retirar grupos de posiciones exactas mediante `Dimension.fillBlocks(new ListBlockVolume(posiciones), 'minecraft:air', opciones)`, al contacto, sincronizados con polvo y el sonido actual. La lista puede ser discontinua: no obliga a abrir una caja ni a aplanar la ladera. El corredor se despejaría por grupos de contacto durante el descenso; el cráter tendría una tanda coordinada al impacto. El tamaño final debe medirse con el diario, guardias y clientes presentes.

| Opción | Hecho / resultado | Decisión propuesta |
|---|---|---|
| Explosión nativa `createExplosion` | Disponible en API 2.6. El evento previo permite cambiar la lista de bloques. En la sonda, lista vacía conservó los bloques pero mató al animal y destruyó el ítem suelto. La variante filtrada retiró 5 de 9 posiciones candidatas, no las nueve. | No usarla como sustitución directa del despeje. Añade semántica de daño/drops que no está cubierta por la custodia actual. |
| Borrado por posiciones `fillBlocks` | Sonda: 41 posiciones retiradas en una llamada y el mismo tick; cero posiciones fuera de la lista; barril con siete diamantes, animal e ítem conservados. | Recomendada para conseguir un golpe visual conjunto manteniendo nuestro daño/empuje. No demuestra aún el rendimiento del evento completo. |
| Aumentar únicamente el límite por tick | La 0.1.15 ya lo amplió conservando el diario por celda. El usuario sigue viendo pasos. | No basta como solución visual. |

La sonda usa piedra y un barril en una plataforma aislada, sin clientes, agua, lava, otros addons ni recuperación interrumpida. `Date.now()` registró 0–2 ms en llamadas pequeñas; no sirve para prometer latencia/FPS ni una excavación completa de un tick. La API devuelve posiciones modificadas y puede lanzar errores; no se asume atomicidad ante descarga o reinicio.

**Integración necesaria, esfuerzo alto:** preparar un grupo acotado de destinos, revalidar permutación/protección/ocupación, persistir la intención completa antes de la llamada, reconciliar cada resultado y confirmar. El diario actual solo admite un destino incierto (`pendingEnd <= cursor+1`, también para despeje); cambiarlo exige un formato nuevo y lector de registros anteriores. Guardar una lista no habilita omitir guardias, adoptar bloques ajenos ni ignorar una escritura parcial. Cámara se libera por relevo confirmado, con la salida existente si falta progreso.

Daño máximo 40 por distancia, custodia de inventario, empuje obligatorio, sonido atenuado, selección 128–256, 24 núcleos y protección de contenedores siguen siendo los aprobados. La destrucción confirmada permanece; cancelación previa revierte solo escrituras propias. No se introduce TNT encadenable, fuego ni drops nuevos del terreno.

## Dirección visual propuesta

Una masa principal ancha y asimétrica, con una cara de impacto quebrada y base integrada en la depresión existente. Romper el arco superior/lateral mediante una fractura irregular visible de 1–2 bloques; evitar un corte plano uniforme o un cono de montaña. Repartir parte de la corteza desprendida en **dos o tres fragmentos bajos**, dentro de la huella ya inspeccionada, apoyados sobre el relieve y sin construir pedestales. Si no hay apoyo o se invade protección, omitir/reubicar el fragmento dentro de la zona segura.

Conservar texturas aceptadas y exactamente 24 núcleos; señal lila solo en bloques de mineral. Los fragmentos propuestos serían corteza, sin ampliar la recompensa. La cantidad final de roca y posiciones se definirán en una vista de estudio antes de integrarlas; todavía no existe modelo nuevo aprobado. El contacto debe mostrar el cambio de roca en vuelo a masa rota bajo el polvo, sin dejar primero la esfera intacta y luego sustituirla a la vista. Revisar también la silueta negra observada, cuya causa sigue abierta.

Referencias consultadas:

- [Meteorito Lebanon fotografiado por Curiosity, NASA](https://science.nasa.gov/resource/curiosity-finds-iron-meteorite-on-mars/): silueta irregular, cavidades angulares y una pieza menor. Inspira la asimetría y fragmentos; la fuente no atribuye todas las cavidades al impacto, por lo que no se presenta esa explicación como hecho.
- [Nuevos cráteres de Marte, NASA](https://science.nasa.gov/photojournal/new-impact-craters-on-mars/): agrupaciones y marcas radiales. Inspira una distribución desigual de restos; no propone escalar literalmente un cráter real al juego.
- [Moodboard del proyecto](../../referencias/moodboard.jpeg): corteza oscura estratificada y lectura distinta del núcleo. No se sustituyen sus materiales por metal fotográfico ni se añade el fuego de otras imágenes conceptuales.

## Verificación propuesta y decisión

1. **MVP técnico:** grupos de despeje con recuperación, conservando la forma instalada. Medir planes idénticos en ladera, copa, agua/lava, contenedor vecino y reinicio antes/después de llamada; confirmar cero daño/drops adicionales. No medir la llamada vacía como si fuese el evento completo.
2. **Aspecto, esfuerzo medio:** vista de estudio del cuerpo fracturado con las texturas actuales y presupuesto de 24 núcleos; comparar vista de día, de noche y sobre pendiente. Solo tras aceptación visual, integrar el relevo y su transición.
3. **Un recorrido humano:** aleatorio entre árboles + fijo sobre pendiente; revisar golpe conjunto, forma y cámara. Reutilizar el guion existente; no repetir el lote completo ni declarar inventario validado por esta grabación.

Decisión aprobada: borrado por grupos con `Dimension.fillBlocks`; se descarta `createExplosion`. Respaldo/lectura de registros antiguos obligatorio, menú simple sin interruptores de variante innecesarios. Dirección visual aprobada: cuerpo ancho/fracturado, 2–3 fragmentos bajos de corteza, 24 núcleos y texturas actuales. Condición expresa: revisar día, noche y pendiente y cerrar la silueta negra antes de integrar el modelo. La aprobación de dirección no acredita el resultado del cliente. Si la comprobación visual no puede cerrarse, se entrega primero el MVP técnico coherente y las vistas quedan fuera del paquete.

Fuentes de API, contrastadas con tipos instalados 2.6: [Dimension.fillBlocks/createExplosion](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/dimension?view=minecraft-bedrock-stable), [ListBlockVolume](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/listblockvolume?view=minecraft-bedrock-stable), [ExplosionBeforeEvent](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/explosionbeforeevent?view=minecraft-bedrock-stable), [ExplosionOptions](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/explosionoptions?view=minecraft-bedrock-stable). Las opciones de explosión no incluyen un campo para desactivar solo el daño a entidades o los drops.

## Implementación técnica 0.1.16

- Nuevos eventos: listas exactas de hasta 64 posiciones con destino homogéneo (aire o líquido), como máximo una llamada nativa por evento/tick. Revalidación de material, vecinos y apoyo antes de llamar; hasta 640 unidades lógicas durante el despeje agrupado. El presupuesto cuenta trabajo acotado, no mide CPU ni FPS.
- Esquema 5 y progreso `formation_v4`: intención completa antes de la llamada, recibo por coordenada y lectura de confirmación. Un resultado parcial conserva la ventana pendiente completa; avanza solo el prefijo confirmado. No se interpreta una cantidad como un prefijo ni se asume una operación atómica. El diario de colocación sólida sigue anunciando una celda por escritura.
- Límite de recuperación: si se pierde la confirmación durable tras el efecto, un cambio ajeno/físico idéntico al aire o líquido esperado no puede distinguirse de una escritura propia solo con la intención. La recuperación puede restaurar ese original. No sobrescribe un bloque distinto o contenedor; tampoco demuestra atomicidad del mundo y sus propiedades ante un corte eléctrico.
- Lectura de esquemas 1–4 y rutas antiguas conservadas. No se reordenan ni convierten las celdas de un evento guardado. El respaldo es compatibilidad persistente y paquetes inmutables; no se añade un selector de versiones al menú.
- El corredor se retira al contacto; la excavación exterior elegible se incorpora al grupo del impacto. Los sólidos mantienen su colocación confirmada posterior al asentamiento. No se promete todo el cráter en un tick ni ausencia total de escalones perceptibles.
- Al confirmar el cuerpo nuevo, la entidad pasa de `handoff=0` a `10` bajo polvo, manteniendo dos ticks de sincronización. Se evita el intervalo visible 1–9 que seleccionaba `entity_alphablend` también para los núcleos. El RP y las texturas no cambian. Esto corrige el estado enviado; no demuestra todavía que desaparezca el negro en RenderDragon.

Entorno confirmado por el usuario para «Feedback improves»: **PC, Bedrock 1.26.65, gráficos sofisticados, sin Vibrant Visuals**. [Diagnóstico y condición visual](../../evidencias/0.1.16/auditoria/silueta_negra.md).

## Paso 2 · estudio R8 preparado, fuera del paquete

[Comparación y vistas de día, noche y pendiente](../../previews/meteorito/revision_08/index.html). Candidato de 281 celdas: masa principal de 270 y tres fragmentos de corteza de 5/3/3. Conserva 24 núcleos, tres expuestos y 21 interiores; ambos atlas son idénticos por SHA-256 a los actuales. La versión de pendiente tiene 289 celdas por prolongación de corteza hasta el apoyo, sin rellenar terreno. Es un estudio, no el algoritmo de adaptación ya instalado.

La noche de estudio usa exposición fija y luces reducidas al 20 %, sin brillo añadido. Sigue siendo una masa muy oscura; permite revisar contorno/textura, pero no reproduce la iluminación ni el cambio de material de Bedrock. **No se considera cerrada la condición de silueta negra.** No integrar R8 solo porque pase la geometría o una captura de estudio sea aceptable. [Modelo, comprobaciones y límites](../../models_src/meteorito/revisiones/revision_08/README.md).


## Actualización posterior: nocturno0.1.17 aceptado

El usuario acepta `feedback nocturno.mp4` y pide avanzar la fractura, especialmente el segundo impacto. Cierre limitado de la condición del negro para esa muestra; no valida la nueva forma. Continúa la [integración0.1.18](integracion_fractura_0_1_18.md). La omisión/reubicación por falta de apoyo ya estaba permitida por esta propuesta; no es una autorización nueva inferida.
