# Lote único · Venue 0.1.5

Estado: **Por validar**. Las pruebas automáticas y BDS no completan esta tabla. No hace falta repetir los guiones antiguos. V3 es oficial; no hay botones V2/V3 ni autorización personal de cámara. Terreno adaptable ON por elección del usuario; conserva su respaldo OFF en Desarrollo. Grabar una toma por caso permite revisar imagen, cámara, sonido y empuje juntos.

Participantes: A, administrador/jugador de prueba. B es opcional para confirmar cámara lejana y convivencia; si no participa, anotar No probado. Usar mundo de pruebas y objetos prescindibles para la comprobación de muerte pendiente. Activar Evento y Excavación si estaban apagados; autorizar cada parcela desde Desarrollo. No cambiar dificultad ni keepInventory. Conservar exclusiones de construcciones. Para acortar el lote, Duración reducida sella 10 s y termina al minuto; cancelar/limpiar antes de cambiar parcela.

## Orden recomendado

| Caso | Quién / preparación | Resultado esperado | Estado |
|---|---|---|---|
| 1 · aparición y empuje | A en Supervivencia, salud completa, sin equipo, a 8–10 bloques del centro seco; grabar desde antes de iniciar. B opcional a más de 500 bloques del Overworld. | Primera toma útil ya muestra cuerpo alto; descenso continuo con estela/audio. A recibe daño no letal nominal e impulso físico, **sin TP**. Cámara vuelve. B ve la toma y vuelve aunque no oiga el impacto por distancia. | No probado |
| 2 · centro letal / inventario | A en Supervivencia, salud completa, sin armadura/resistencia/tótem, a 0–2 bloques; cursor vacío. Anotar ranuras y cantidades de objetos de prueba antes. | Muerte real por impacto, una sola vez. Tras reaparecer, mismos objetos/cantidades/metadatos; sin duplicados ni bloqueos/lore de custodia pendientes. No confundir muerte con traslado. Si aparece aviso de inventario, copiarlo exacto. | No probado |
| 3 · ladera / superficie | A autoriza terreno con pendiente moderada y flores, luego observa fuera del volumen central. Repetir con arena si disponible. | Ya no exige parcela plana. Meteorito asentado, cráter ajustado, dos salidas transitables; sin arena suspendida ni partes del cuerpo flotantes. | No probado |
| 4 · agua profunda / lava | A autoriza cada líquido en laboratorio, sin estructuras ni pertenencias cerca; observar desde lugar seguro. Se puede inspeccionar el lecho después de terminar la formación. | Caída desde arriba del líquido; cámara permanece fuera. Cuerpo en el lecho, 24 núcleos iniciales, sin vaciado ni isla creada. Cancelar/limpiar conserva agua/lava; ningún resto de entidad. Bajo lava no se espera ver a través del fluido. | No probado |
| 5 · ocupante y cancelación | A vuelve a un sitio seco. Colocar un objeto de prueba; iniciar y cancelar durante caída o formación. | El objeto conserva su identidad y contenido. A nunca se teletransporta. Si algo bloquea una salida, aviso y espera; no colocar bloques encima. Cancelación recupera terreno previo si la formación no terminó. | No probado |
| 6 · integración opcional | B realiza una actividad de Sports mientras A inicia Venue, sin situar la parcela en una cancha. | Registrar interacción real de menús/cámara y estado del partido. No asumir compatibilidad a partir de que ambos packs carguen. | No probado |

Para cada caso rellenar: **Pasa / Falla / Rechazo conservador / No probado**; dispositivo/modelo, versión de Minecraft, posición/distancia, modo/equipo/efectos, qué jugadores/objetos/bloques había cerca y texto exacto de cualquier aviso. Adjuntar vídeo en `evidencias/` sin sustituir archivos anteriores. Si falta B o un móvil, marcarlo; no es necesario repetir todos los casos para dar feedback visual.

## Avisos literales relevantes

- Inicio: `[Venue] Comprobando la parcela. El impacto caerá aunque haya ocupantes; se despejará la construcción antes de colocar bloques.`
- Anuncio: `El firmamento se fractura…`
- Impacto: `[Venue] Impacto: daño letal según distancia. Inventario protegido solo para el golpe propio; PvP continúa bloqueado.`
- Espera: `[Venue] Impacto completado; construcción en espera: hay ocupantes en el volumen de construcción. No se colocan bloques sobre él.`
- Retorno: `[Venue] Regreso de cámara enviado. Si la vista sigue fija, usa /warland_venue:camara.`
- Rechazo: `No se puede crear el cráter: el terreno no es seguro. No se ha modificado ningún bloque.` seguido del motivo/tipo/posición: copiar la línea completa.
- Cancelación incompleta: `[Venue] Cancelación terminada. Terreno previo recuperado en las celdas propias.`
- Limpieza de evento completado: `Limpieza terminada. El cráter permanece en el terreno.`
- Limpieza acuática: `Limpieza terminada. Lecho y líquido recuperados en las celdas propias.`

## Resultados del usuario

Pendientes. No se atribuyen confirmaciones [ind] [multi] [PC] [móvil] a partir de automatización.
