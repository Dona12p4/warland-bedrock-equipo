# Qué falta para cerrar el Herrero · revisión 0.1.73

## Base aceptada

Aspecto del NPC/campamento aceptado previamente. Interfaz de oferta y confirmación única; cuatro armas con materiales propios, coste de 2 polvos y preservación de nombre/encantamientos aceptados con operador. Cuatro compras como miembro Pasa [ind][PC] en el vídeo nuevo de 37,9065 s. No hace falta repetir el diseño ni las compras básicas.

## Orden recomendado

1. **Cerrar forja segura A2.** Recuperación con Player real ante interrupciones y manejo del tercer estado sin perder/duplicar objetos. `ForgePurchase.ts` y `Forge.ts` ya reanudan mezclas conocidas; ante conflicto bloquean la forja. Las diez sondas nativas previas usaron vagoneta con inventario, no Player. Falta vía verificable de resolución de conflictos y prueba instrumentada aislada antes de solicitar otra ronda humana. Completar negativos no confirmados: inventario lleno, incompatibilidad, desgaste, cambio de pieza durante ventana; concurrencia con dos personas y móvil.
2. **Visitas persistentes y cupo.** El diseño fija 2 forjas por jugador/visita. No hay `visitId` ni contador en la compra actual. Asociar el consumo de cupo al recibo de éxito, sin gastarlo al cancelar/fallar ni reiniciarlo al reconectar. Mostrar X/2 en la interfaz.
3. **Santuario de 15 bloques.** Falta neutralizar PvP y empujes entre jugadores, incluidas habilidades. Ya hay protección de NPC, bloqueo de rotura/interacción del volumen y filtrado de explosiones (`SmithPreview.ts`); no equivale al santuario completo. Comprobar también fuego/fluidos/pistones y conservación de objetos al retirar.
4. **Ciclo del evento.** Hoy se coloca/retira desde Desarrollo. La especificación propone 48–72 h o 2–3 impactos, búsqueda a 200–800 bloques del spawn, coordenadas exactas/sonido, estancia 35 min y aviso a 5 min. Falta implementar el ciclo y fijar el disparador concreto. La recarga actual retira la preview: una visita real necesitará recuperar su identidad, tiempo restante y cupos. El diario de construcción/limpieza existente se puede reutilizar.
5. **Acabado de interacción.** El documento pide sonido/partículas al completar cada forja; `Forge.ts` hoy notifica por texto. Las chispas del martillo son ambientales. Hay además avisos antiguos de `SmithPreviewMessages.ts` que todavía dicen «otros jugadores: muestras»; corregirlos en la siguiente entrega. No reintroducir confirmaciones ni jerarquías de menú que el usuario ya simplificó.

**Fuera de alcance vigente:** armaduras. No son requisito para cerrar este tramo de cuatro armas. Crónicas/guía del documento inicial pueden retomarse al cerrar el evento sin inventar lore.

**Ítems ambiguos:** concretar si la programación será temporal, ligada a impactos o combinada; la especificación ofrece alternativas. ID actual del NPC `warland_venue:smith_preview_npc`, diferente del nombre inicial del diseño: preservar identidad actual al migrar, no renombrarla sin estrategia. No se implementó nada de esta lista en esta revisión.

Recomendación inmediata: recuperación A2, después visitas/cupo y santuario, finalmente automatización. Hitos sin declaración de Hecho.
