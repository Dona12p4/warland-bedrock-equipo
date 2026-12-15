# Test de armas 0.1.29 → ajuste visual 0.1.30

03/12/2026. Evidencia: `evidencias/test.mp4`, 171,917s, 1920×1080. Se revisaron [contactos](../../evidencias/0.1.30/revision_video/contacto.jpg), [secuencia 48–54s](../../evidencias/0.1.30/revision_video/lanza_movimiento_48_54.jpg), [Guadaña110s](../../evidencias/0.1.30/revision_video/guadana_110.jpg) y [secuencia 142–147s](../../evidencias/0.1.30/revision_video/lanza_movimiento_142_147.jpg). El contacto general muestrea cada10s y sus rótulos son aproximados, con hasta5s de diferencia respecto de la selección original. Audio no evaluado.

## Resultado recibido

| Parte | Resultado | Alcance |
|---|---|---|
| Ataques y flujo de muestras/forja | Pasa [ind], en lo mostrado y por reporte del usuario «de resto funciona bien» | Hay daño visible a objetivos antes excluidos, forja de ambas muestras y nueva entrega. No mide daño numérico, todos los cooldowns ni reconexión. |
| Movimiento/agarre de lanza | Pasa [ind], aceptado por usuario | «Casi perfecta», pide mantener estilo de animación. No implica móvil o todos los encuadres. |
| Textura de lanza | Falla estética | No conserva suficientemente el aspecto acordado. |
| Longitud/sentido de Guadaña | Falla estética | Mejor que antes, pero parece herramienta corta y hoja orientada al lado contrario. |

No se hereda dispositivo/modo gráfico de vídeos anteriores. Ningún hito Hecho ni aceptación general de PvP regional/custodia de inventario.

## Corrección de esta entrega

Lanza: R3 recupera la hoja turquesa facetada, filo claro, engaste cian y metal oscuro del diseño aprobado. Entidad/icono32 coherentes; punta en diagonales opuestas según el uso. Conserva geometría y animaciones de 0.1.29. No se vuelve a imponer el alfa vanilla sobre los detalles astrales.

Guadaña: mantener su textura aprobada; corregir el lado de la curva respecto del eje del mango y ampliar la longitud desde la empuñadura. Se conserva el movimiento nativo del brazo. No invertir toda el arma180° ni reutilizar el agarre largo de lanza.

La lanza fija el criterio de animación: gesto breve reconocible, contacto y regreso suave, sin adornos continuos. Guadaña utiliza barrido, no estocada. [Arte y criterio](../../models_src/items/weapons/revision_03/README.md). El acabado final de esta revisión sigue **Por validar**.

## Próxima prueba breve

Usar las armas existentes: no hace falta volver a forjar ni repetir el lote entero. Entrar descargando RP0.1.30; grabar reposo/golpe de cada arma en primera y tercera persona y una activación breve. Comprobar que la mano sujeta el mango, la hoja de Guadaña mira hacia el objetivo y su longitud resulta cómoda, y la lanza conserva el movimiento aceptado con la nueva textura.

- [ ] Textura de Lanza: No probado.
- [ ] Longitud/orientación/agarre de Guadaña: No probado.
- [ ] Gesto y regreso en ambas perspectivas: No probado.

Registrar Pasa/Falla/Rechazo conservador/No probado, dispositivo y cliente, aviso literal si aparece, momento y objetivo cercano. Mecánicas no cambiadas; los ensayos anteriores se conservan como evidencia separada.
