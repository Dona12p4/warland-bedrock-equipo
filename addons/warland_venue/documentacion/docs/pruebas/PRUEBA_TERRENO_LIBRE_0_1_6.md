# Lote único · Venue 0.1.6

Estado: **Por validar**. Este lote agrupa terreno libre y botón aleatorio; no hace falta repetir los guiones anteriores para dar feedback de estas mejoras. Las comprobaciones automáticas no rellenan resultados humanos.

A: operador en el mundo de pruebas. B: opcional, solo para cámara lejana y convivencia con Sports. En `/warland_venue:menu → Desarrollo`, conservar Evento, Excavación y Terreno libre ON; V3 ya es oficial. Duración reducida es opcional (sello 10 s / evento 1 min); no se cambia automáticamente. El botón aleatorio utiliza los ajustes vigentes, no exige autorizar una parcela y no sustituye la parcela fija. La selección toma las posiciones de los jugadores del Overworld al pulsarlo.

## Orden recomendado

| Caso | Quién / preparación | Resultado esperado | Resultado |
|---|---|---|---|
| 1 · botón aleatorio | A en una zona de pruebas con terreno cargado alrededor. Pulsar Desarrollo → **Lanzar meteorito aleatorio (chunks cargados)** y grabar desde el aviso. | Busca y lanza un solo meteorito cerca de las posiciones iniciales; muestra el sitio elegido. La comprobación tarda antes de la caída. No exige parcela fija ni genera impactos sucesivos. Cámara regresa; el terreno se adapta. Si no hay sitio, termina con aviso. | No probado |
| 2 · hojas y construcción | A autoriza una parcela fija con árbol/hojas y relieve, o con ladrillos de prueba. Iniciar desde el menú principal. Aprovechar la misma toma para revisar entidad, transición y apoyo. | Hojas, troncos y ladrillos no provocan rechazo por material. Se conserva el máximo inicial de 24 núcleos; puede colocar el cuerpo sin foso cuando hay bloques especiales que conservar. No promete reconstruir árboles tras un impacto terminado. | No probado |
| 3 · contenedores | A usa cajas de prueba con cantidades anotadas: cofre, barril o shulker dentro de la huella de una parcela fija. Probar uno; los demás son opcionales. Luego colocar un cofre claramente fuera de la huella. | Dentro: rechazo antes de caída/escrituras, contenido intacto. Fuera: permite el impacto si no se afecta el cofre ni su apoyo. Anotar posición, bloques próximos y cantidades antes/después. En búsqueda aleatoria puede elegir otro sitio automáticamente. | No probado |
| 4 · cancelar preparación | A pulsa aleatorio y enseguida vuelve al menú → Cancelar y limpiar, durante búsqueda o comprobación. | Termina sin caída posterior ni otra búsqueda oculta; no espera que el jugador se aleje si no escribió terreno. Se puede iniciar de nuevo. Si ya comenzó a escribir, la retirada espera que se despeje el volumen. | No probado |
| 5 · convivencia opcional | B lejos en Overworld o realizando una actividad de Sports mientras A completa el caso 1. | Registrar cámara y retorno de ambos, menú/partido y cualquier aviso. Nether/End reciben aviso. La carga conjunta de packs no acredita esta interacción. | No probado |

La política libre admite también construcciones y no aplica las exclusiones geográficas antiguas; estas quedan guardadas para el respaldo plano OFF. Protege todos los contenedores. Conserva en su sitio bloques con datos especiales o dependencias que no se puedan restaurar mediante una permutación. Altura, soporte, espacio para el cuerpo y límites de carga pueden impedir una ubicación: copiar el motivo completo. No se activa el calendario de producción.

## Avisos literales

- Búsqueda: `[Venue] Buscando un sitio aleatorio en chunks ya cargados alrededor de jugadores del Overworld. Será un solo meteorito con los ajustes actuales.`
- Sitio elegido (X,Y,Z variables): `[Venue] Sitio aleatorio listo: X,Y,Z. Cámara global automática en Overworld; el daño y el sonido dependen de la distancia real al impacto.`
- Sin sitio: `[Venue] No se encontró un sitio disponible en los chunks cargados. No se inició ningún impacto; puedes volver a intentar.`
- Cancelación de búsqueda: `[Venue] Búsqueda aleatoria cancelada. No se inició ningún impacto.`
- Preparación: `[Venue] Comprobando la parcela. El impacto caerá aunque haya ocupantes; se despejará la construcción antes de colocar bloques.`
- Rechazo: `No se puede crear el cráter: el terreno no es seguro. No se ha modificado ningún bloque.` seguido del motivo y coordenadas; copiar la línea completa.
- Adaptación sin foso: `[Venue] Meteorito adaptado sin excavar un foso en esta ubicación.`
- Cancelación de preparación: `[Venue] Cancelación terminada. Terreno previo recuperado en las celdas propias.`
- Limpieza seca terminada: `Limpieza terminada. El cráter permanece en el terreno.`

## Resultados del usuario

Por caso: **Pasa / Falla / Rechazo conservador / No probado**. Registrar dispositivo/modelo, versión de Minecraft, coordenadas/distancia, modo de juego, qué había cerca, aviso exacto y vídeo si procede. A/B no necesitan repetir todo juntos. Si falta B o móvil, marcar No probado. No se atribuyen etiquetas [ind] [multi] [PC] [móvil] automáticamente.

Pendientes. Daño, muerte/respawn e inventario de Player conservan sus validaciones pendientes del lote anterior; este cambio no las da por superadas.
