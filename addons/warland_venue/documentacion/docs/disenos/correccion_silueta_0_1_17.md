# 0.1.17 · corrección del destello negro y coste de los grupos

Implementación dentro de la corrección visual y técnica ya aprobada; no añade mecánicas ni modifica texturas. El usuario pide revisar «Feedback update» y continuar; confirma que también reemplazó «feedback noche». La condición de cerrar el negro antes de integrar R8 se mantiene.

## Evidencia y alcance

Los vídeos nuevos de 0.1.16 muestran negro durante unos 50–83 ms en ambos relevos diurnos y unos 67 ms en el nocturno. Son fotogramas anteriores al fundido de pantalla o capturados desde la vista normal tras recibir daño. La sonda anterior registró la raíz dentro de roca con luz 0 antes del relevo. Hay dos causas posibles, todavía sin atribución exclusiva: iluminación en el origen y cambio de material al emitir handoff 10. El controlador anterior seleccionaba `Material.fade` en cualquier valor mayor que 0, incluido 10 aunque ya ocultaba las partes.

En el servidor compartido, un grupo de meteor_103 registra 59 ms totales y 2 ms dentro de fillBlocks. La corrección de coste reduce consultas repetidas; no atribuye todo el tiempo a ellas ni promete FPS.

## Corrección concreta

1. Separar posición del cuerpo y origen físico de render. Solo los nuevos actores de la ruta agrupada colocan su origen diez bloques por encima; la raíz de animación compensa −160 unidades, fuera de la rotación/escala corporal. Cámara, partículas, corredor, daño y posiciones finales usan la trayectoria corporal anterior.
2. Propiedad `warland_venue:light_anchor_y`, entero 0–10, sincronizada al cliente y con valor inicial 0. Rutas anteriores conservan 0; los nuevos actores agrupados usan 10. El bloque del origen queda fuera de la masa actual, que ocupa Y0–9. El margen de altura existente de 12 deja el origen bajo el límite superior. Verificar también corredor, limpieza y bounds de render; no añadir brillo completo ni cambiar PNG.
3. Seleccionar el material translúcido únicamente para 0 < handoff < 10. Las rutas antiguas conservan sus estados intermedios; el salto nuevo 0→10 no cambia a ese material ni siquiera en el estado oculto.
4. Caché exclusivamente durante la preparación síncrona de un grupo, descartada antes del diario y de toda escritura. Lecturas de confirmación siempre frescas. Cada consulta sigue consumiendo su operación lógica; se mantienen 640 unidades, máximo 64 destinos, una llamada por evento/tick y todas las guardias. No conservar caché entre grupos/ticks ni permitir escrituras dentro de ella.

No se cambia esquema 5, formato de diario, orden del plan, menú ni paquete anterior. La optimización del preflight también sirve a un evento agrupado guardado; su significado y recuperación no cambian. Los cambios de presentación solo afectan actores creados por esta entrega; una recarga de formación pendiente conserva la recuperación existente.

## Comprobaciones necesarias

- Pruebas de caracterización previas, invalidación de caché al terminar/fallar/retornar, cofre vecino y confirmación posterior a escritura.
- Trayectoria visible equivalente al compensar el anclaje, legacy, cargas tardías, pose asentada, margen de mundo y retirada del actor elevado. Contrato BP/RP y envolvente visual comprobados.
- BDS aislado: comparar las mismas escenas de ladera, bosque y agua; conservar contenedores y recuperación. Sonda de origen durante toda la construcción, de día/noche, y revisión de techo/líquidos: estar fuera de la masa no garantiza luz ambiente alta en todos los entornos.
- Cliente: verificar que desaparece el destello y que no aparece un salto inicial de posición. El warmup es margen, no acuse de recepción del cliente. No declarar negro resuelto por la suma algebraica ni por una sonda del servidor.

**R8 permanece fuera del paquete hasta cerrar la condición visual del usuario.** La forma y los 24 núcleos del estudio están preparados; no se sustituye su validación por esta corrección.

Fuentes oficiales: [controladores de render](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/visualreference/render_controller.v1.8.0?view=minecraft-bedrock-stable), [materiales](https://learn.microsoft.com/en-us/minecraft/creator/documents/material-files?view=minecraft-bedrock-stable). Los campos de iluminación por sí solos no documentan qué punto de la entidad muestrea RenderDragon; esa causalidad sigue por confirmar en cliente.
