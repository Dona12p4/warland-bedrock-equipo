# Venue 0.1.150 · experiencia y combate en la costa

**Por validar en cliente** · 13 de diciembre de 2026 · [Paquete](../../paquetes/warland_venue_0.1.150.mcaddon) · [Evidencias](../../evidencias/0.1.150/README.md)

## Qué cambió a partir de Test colosos

La grabación actualizada dura 7 min 20 s. Los tiempos corresponden al muestreo local de la versión anterior.

| Tiempo | Observación y decisión |
|---|---|
| 00:08–00:24 | Se distingue el ídolo y aparece el aviso de Rugido. Se conserva el icono de Bedrock en la mano. |
| 01:04–03:28 | Combates cercanos con Geoda y Ciempiés. Se mantienen daño y comportamiento de ambos. |
| 04:32–04:48 | El arquero dispara desde la arena elevada hacia el Crustáceo. El código limitaba la respuesta inclinada a 4,2 bloques horizontales y 3,2 de subida. Ahora un agresor reciente puede recibir Salmuera hasta 8,5 bloques en horizontal y 4,5 de desnivel si el chorro realmente lo alcanza. Conserva el aviso, la colisión con la pared y el daño. |
| 05:12–06:08 | Combate con el Búho desde la playa. No se cambia su balance. |
| 06:48–07:16 | Se observan impactos de flecha mientras el Gorila permanece en el borde. Si no gana terreno ante un arquero insistente, puede lanzar una roca hasta 16 bloques y 6 de desnivel. El destino queda fijo y marcado con 42 ticks de antelación, unos 2,1 s a 20 TPS. Tiene radio 1,5 y el daño del Manotazo. Solo comprueba al arquero marcado. La roca colisiona durante su recorrido. |

El Gorila avisa de la Carga con dos líneas de hojas, del Salto con un anillo y del Manotazo con un arco de polvo. Cada uno tiene un sonido propio. El lanzamiento reutiliza el gesto y el sonido del Manotazo con el círculo de destino. Los tres ataques existentes conservan sus tiempos y daño.

## Uso y decisiones

- La cámara del meteorito sigue siendo automática y global en el Overworld. En las cuatro tomas de Venue, mantener Saltar durante 12 ticks o escribir `/warland_venue:camara` permite solicitar la salida propia. La orden no da acceso al menú de administración. Una devolución tardía debe respetar al nuevo dueño.
- Usar la Agenda agachado o escribir `/warland_venue:vista` abre «Cámara de Venue». Movimiento reducido es personal y opcional. Conserva la toma y el sonido del meteorito y omite su sacudida y los fundidos decorativos. Agacharse con la Agenda tiene prioridad sobre el Rugido secundario. Saltar durante una toma no activa la capa.
- La barra prioriza regreso, defensa, resultados y recargas. El tótem avisa al estar listo y al equiparlo. La reparación de un núcleo dañado, con presupuesto de curación durante la defensa, y el regreso por la plataforma tienen prioridad sobre el Rugido secundario. Para lanzar el Rugido después hay que soltar y volver a agacharse. «Usar» en mano principal se conserva.
- El Rugido usa dos frentes de cuatro pasos y siete rayos, hasta 168 partículas en vez de 405. El tamaño inicial sube de 0,09 a 0,16. Se mantiene el cono de 8 bloques. El ahorro real de tiempo de renderizado en móvil sigue por medir.
- La Agenda explica cuándo reparar. Las pistas y notas del Bestiario son más cortas. El Herrero resume cada opción y conserva el nombre completo y los encantamientos en la confirmación. Al agotar cuatro intentos de apertura avisa al jugador.
- Los iconos de armadura de Oscuridad muestran el perfil opuesto a Luz. No se modificaron las piezas equipadas ni los lingotes aprobados. Geoda y Céfiro conservan los extremos de 22 pistas constantes. No se ha cambiado la física del vuelo ni se da por resuelto el temblor comunicado.
- Se conserva el sonido global del meteorito y la sincronización de contacto de los tres clips del Heraldo. Las propuestas condicionadas a un problema perceptible de audio o transición siguen pendientes de evidencia.

## Una pasada de cliente

Un jugador puede hacer todos los casos. Si ya hay otro conectado, comprobar que conserva su propia cámara cuando el primero sale. Aprovechar la misma partida en el orden indicado. Pasa / Falla / Rechazo conservador / No probado. Anotar dispositivo, versión, zona, bloques cercanos y mensajes exactos.

| Caso | Acción y resultado esperado | Resultado |
|---|---|---|
| 1 · Orilla | Repetir el arco desde el agua. Si el Gorila no puede llegar, observar el anillo y salir de él. Repetir detrás de cobertura. En suelo accesible sigue persiguiendo. Comparar los tres avisos de noche. | No probado |
| 2 · Terraza | Disparar al Crustáceo desde 4 bloques por encima y 6 en horizontal con visión libre. Esquivar el chorro lateralmente y repetir con una pared. | No probado |
| 3 · Cámara | Como miembro usar la Agenda agachado. Activar «Movimiento reducido». En el meteorito comprobar sonido, ausencia de sacudida y «[Venue] Salir de la toma: mantén pulsado Saltar.». Salir manteniendo Saltar. Sin toma, probar la orden y esperar «[Venue] No tienes una toma activa de Venue.». | No probado |
| 4 · Tótem y Grieta | Con tótem secundario y martillo, reparar el cristal dañado durante una oleada. Deben leerse vida y progreso. Salir por la plataforma sin gastar Rugido. Fuera, volver a agacharse y observar «[Preparando Rugido de la Espesura]» y la onda. | No probado |
| 5 · Lectura | A escala de interfaz grande leer Geoda y Gorila hasta el final. Distinguir Luz y Oscuridad en el inventario. En el Herrero comparar dos piezas, leer el nombre completo al confirmar y cancelar. Si se agotan los reintentos, el aviso es «[Venue] La forja sigue ocupada. Cierra la otra ventana y vuelve a hablar con el Herrero.». | No probado |
