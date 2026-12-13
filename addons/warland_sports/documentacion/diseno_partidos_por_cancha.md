# Diseño pendiente: partidos por cancha

Esta propuesta prepara el organizador por cancha y no modifica los marcadores existentes. En 1.10.11 la guía de fútbol permite consultar los centros registrados de la dimensión actual, ordenados por distancia. La lista indica centros no encontrados o no comprobables en zonas descargadas. Desde 1.10.12 se puede abrir una ficha y guardar las coordenadas en el chat. En 1.10.17 cada jugador puede guardar o quitar una referencia personal y consultar indicaciones desde cualquiera de los dos deportes. La referencia persiste en el jugador y sirve para orientarse: no asigna un partido, equipo o marcador. La ficha no verifica toda la cancha ni elimina registros. Desde 1.10.18 existe una sesión mundial simple de Ultimate para activar la regla de desplazamiento en participantes voluntarios; no es un partido aislado por cancha ni cambia los marcadores.

## Estado actual

En 1.10.21 se introdujo el estado versionado por dimensión, centro y deporte, y se conectaron el inicio, finalización y goles de partidos de fútbol. El marcador de práctica anterior se conserva.

En **1.10.33**, el lote A implementa para validar afiliación de fútbol y elección de equipo por partido, con lista de miembros y dos interruptores activados por defecto. Una persona pertenece como máximo a un partido de fútbol a la vez; cambiar de cancha exige unirse al otro. Con ambos interruptores activos, solo una jugada de miembro con autoría verificada puede sumar al marcador. Con solo equipos activos se utiliza la puntuación anterior; con equipos apagados se recupera la lógica de 1.10.32. Estos resultados están **por validar en Bedrock**.

Fútbol registra centros por dimensión en `warland:soccer_centers_*` y conserva los marcadores globales históricos `warland:soccer_red_score` y `warland:soccer_blue_score` sin migrarlos. Ultimate utiliza marcadores, dirección de ataque y saque pendientes globales `warland:ultimate_*`. Las etiquetas `warland_red` y `warland_blue` siguen perteneciendo al jugador: se conservan para Ultimate y el color de práctica, no representan la afiliación de fútbol. La existencia de varios centros todavía no implica aislamiento completo de Ultimate ni resuelve todos los casos de solapamiento.

## Identidad y selección

- Identificar cada cancha por dimensión y coordenadas enteras de su centro; incluir altura para distinguir construcciones superpuestas. Guardar la identidad completa, no solo la ubicación aproximada.
- Mantener un registro versionado de canchas, con límites comprobados y un identificador estable. Cuando haya canchas solapadas, solicitar selección explícita en el organizador en vez de elegir una al azar.
- El jugador seleccionará una cancha y deporte; el menú debe mostrar ubicación y estado antes de unirse. Un jugador no puede pertenecer simultáneamente a dos partidos activos.
- La asignación de equipos de fútbol es por partido con el lote A activo; las etiquetas actuales siguen funcionando en Ultimate y como color de práctica. Con el interruptor principal apagado, fútbol vuelve al uso global de etiquetas de 1.10.32.

## Estado y ciclo de vida

Cada partido necesita deporte, cancha, estado, equipos, marcador y ajustes. Fútbol necesitará duración y tiempo restante; Ultimate, puntos objetivo, direcciones de ataque y equipo que saca. La pausa debe congelar el reloj y las reglas del partido sin inmovilizar arbitrariamente a quienes practiquen fuera de él. El reinicio debe afectar solo a la cancha seleccionada.

Las reglas deportivas deben consultar el partido de la cancha asociada a la entidad, sin introducir un marcador global alternativo ni duplicar la lógica de goles y puntos. Fuera de un partido activo seguirá disponible el comportamiento actual de práctica.

## Migración y pruebas

1. Introducir registro y selector en lectura, sin reescribir los marcadores globales ni asignar automáticamente datos históricos a una cancha.
2. Ofrecer una migración explícita y reversible para vincular los datos globales existentes a una cancha elegida; evitar migraciones automáticas ambiguas.
3. Introducir el estado por partido y adaptar un deporte a la vez, con pruebas de recarga y de coexistencia con mundos antiguos.
4. Probar dos canchas simultáneas en una dimensión, distintas dimensiones, centros eliminados, solapamiento, desconexiones, reinicio y recuperación tras `/reload`.

El aislamiento de miembros y equipos de fútbol del lote A está implementado para prueba. Ultimate y sus saques siguen globales; duración, pausas, migración y aislamiento completo de todos los deportes permanecen pendientes.
