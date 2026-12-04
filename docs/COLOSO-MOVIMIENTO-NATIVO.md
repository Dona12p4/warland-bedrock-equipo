# Coloso: actuación nativa aprobada

## Corrección de reproducción instalada en la entrega conjunta 0.8.9

El usuario comprobó 0.8.6 en el mundo normal y comunicó que la cámara mejoró pero el actor no se animó. Las pruebas BDS anteriores verificaban el servidor; no demostraban que el cliente renderizara el movimiento. No hay registro reciente de errores de cliente: el guardado de ContentLog estaba desactivado. La causa interna exacta no se ha confirmado y no se tomó control visual de Minecraft.

La corrección retira el controlador intermedio y enlaza `performance` directamente desde `scripts.animate`, condicionado por la propiedad sincronizada. `anim_time_update` calcula el avance con `query.anim_time + query.delta_time`, lo acota al reloj del servidor y devuelve explícitamente el resultado. La variable compartida con la visibilidad se actualiza desde ese mismo clip, sin depender de `pre_animation`. `should_update_bones_and_effects_offscreen` mantiene los huesos y efectos activos durante la cámara libre. No se alteran las poses, curvas de dedos, cámara, partículas ni tiempos del TP.

Referencias oficiales: [anim_time_update](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/visualreference/actor_animation.v1.8.0?view=minecraft-bedrock-stable), [scripts y actualización fuera de pantalla](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/visualreference/actor_resource_definition.v1.10.0?view=minecraft-bedrock-stable), [retorno de expresiones Molang](https://learn.microsoft.com/en-us/minecraft/creator/documents/molang/syntax-guide?view=minecraft-bedrock-stable). Las pruebas ejecutan la expresión del clip a24/30/60/120FPS simulados sin ejecutar un script previo; esto tampoco equivale a renderizar en Minecraft.

Se conserva la actualización administrativa 0.8.7. Informes de esta corrección en `outputs/coloso-playback-fix/`. El motor y los recursos deben comprobarse en el cliente antes de afirmar que la inmovilidad observada quedó resuelta. La expresión del clip pasó además una prueba real en el motor Molang de BDS: no activa eventos durante la espera y cruza los eventos de 0,25s y 1s durante la actuación (3/3, cero errores y cierre correcto). Esta sonda evalúa animaciones de comportamiento; tampoco renderiza huesos en un cliente. El prototipo 0.8.8 de este worktree no se instala por separado: el chat coordinado consolida la entrega 0.8.9 en beta-ready-worktree.


El apartado «Movimiento aislado» aprobado por el usuario es la referencia de esta revisión. Se incorpora al complemento completo 0.8.6. Sustituye la toma dibujada con fotogramas del HUD de 0.8.4 por el actor tridimensional; incorpora también la máquina de garra y el audio del corazón de 0.8.5; conserva el recorrido, protección de las orillas, primera aventura, multijugador y textos de esa versión.

## Correspondencia con la película

- Referencia: `bass-cuts-tp-18`, escena 04 desde el fotograma 1337 (44,566667 s). El fragmento dura 568 fotogramas / 18,933333 s.
- Se conserva la geometría de 56 huesos y 1.699 cubos y sus canales aprobados, incluidos los dedos. Los diez localizadores nuevos solo colocan la estela; no cambian el cuerpo.
- El puño cierra en cuatro fotogramas: 14,400000 / 14,433333 / 14,466667 / 14,500000 s. Se conserva el salto de las poses fuente 14,4 / 15,666667 / 16,933333 / 18,2 mediante `pre`/`post`, sin suavizarlo ni extenderlo.
- A 14,533333 s, todas las piezas dejan de renderizarse y salen las partículas desde diez localizadores del cuerpo. El servidor conserva un segundo el actor invisible y después lo retira; esto evita cortarle el último gesto por la entrega de paquetes.
- El sonido existente del TP termina en 59,1 s de la película: coincide con 44,566667 + 14,533333. La mezcla y la música conservan sus recursos.
- Cámara de la toma fuente: desplazamiento local inicial (4,25;7,4;3,4), destino (4;7,3;3), objetivo (0,7;6,6;-4), FOV 55. Conserva las barras de la película.

## Reloj y presentación

La propiedad sincronizada `warland:performance_time` sigue perteneciendo al reloj compartido de la película. `pre_animation` interpola en cada fotograma del cliente y limita la anticipación a un tick (0,05 s). Esperar antes de la toma no consume la animación; reanudar tarde parte del instante recibido. Un bloqueo del servidor no hace avanzar indefinidamente el gesto. El estado de espera vuelve a inicializar el reloj; no mezcla la respiración con la actuación.

El formato de animación y los saltos de fotograma se basan en el [esquema oficial de Bedrock](https://github.com/MicrosoftDocs/minecraft-creator/blob/main/creator/Reference/Content/SchemasReference/Schemas/minecraftSchema_actor_animation_1.8.0.md). La sincronización conserva las [propiedades de entidad](https://learn.microsoft.com/en-us/minecraft/creator/documents/introductiontoentityproperties?view=minecraft-bedrock-stable) existentes. No cambia la Script API ni activa experimentos adicionales.

El efecto de salida tiene hasta 500 partículas de vida corta, distribuidas sobre el cuerpo y desligadas del actor. La luz de la palma conserva su adaptación con bloques de luz del motor clásico. Las luces de color, sombras y partículas del render externo no son idénticas a las de todos los dispositivos Bedrock. El comportamiento visual dentro del cliente y los FPS Android requieren una comprobación real; las pruebas nativas sin cliente no la sustituyen.

## Actualización y uso

La entrega se dirige a **WARLAND 3 BETA**, mundo normal, bajo la excepción vigente. El servidor 19152 permanece en 0.7.8 y no debe detenerse para igualarlo. No declarar paridad con él.

Se actualiza un solo BP/RP y Shared, con respaldo cerrado y comprobación de todos los archivos ajenos a los packs. La migración retira exclusivamente los 379 PNG y el reproductor sustituido, mediante lista exacta de archivos y hashes previos. No abre la DB ni modifica inventarios, terreno, progreso o la primera aventura completada.

Administradores: `/warland:cinematica`. Cancelación: `/warland:cinematica_salir`. La primera aventura mantiene su activación existente, sin reiniciar a ningún jugador.

Fuente de movimiento: `assets/colossus-motion/approved.animation.json`. La comparación del estudio original verificó 884 poses y 49.504 matrices. Los ensayos de esta revisión comprueban igualdad de canales, reloj del cliente a 24/30/60/120 FPS simulados, espera, regreso al inicio, incorporación tardía y paquetes detenidos. Simular esa frecuencia no es medir el rendimiento de un celular.

## Instalación verificada

Instalado el 04/12/2026 en WARLAND 3 BETA y Shared: 1.354 archivos exactos, sin abrir la DB, cambiar archivos ajenos a packs/referencias ni reiniciar jugadores. Se conserva la garra y el audio del corazón de 0.8.5. Servidor19152 intacto en0.7.8. Respaldo `backups/coloso-motion-preinstall-20261204-0040`; informes en `outputs/coloso-motion-native/`. Las74 pruebas de proyecto y la carga nativa final/multijugador/garra pasaron; imagen renderizada en el cliente y FPS Android sin comprobar.

### Auditoría de la instalación conjunta

El 04/12/2026 se instaló 0.8.9 una sola vez desde beta-ready-worktree, con respaldo `backups/intro-glitch-0.8.9-preinstall-20261204T061136Z`. Auditoría independiente posterior: mundo y Shared iguales al candidato (1.355 archivos), cinco recursos del Coloso exactamente iguales a la corrección probada y controlador anterior ausente. DB y archivos ajenos a packs/referencias conservados; servidor19152 sin interrupciones. Evidencia `outputs/coloso-playback-fix/installed-audit.json` y `outputs/intro-glitch/installation-0.8.9.json`.

La película completa se reproduce con `/warland:cinematica` o Administración > El Pasado > Ver Coloso. La introducción automática corta es distinta y no contiene al Coloso. El reloj pasó la sonda Molang; el resultado visual aún requiere comprobarse en el cliente. No presentar este informe como confirmación visual de que desapareció el defecto comunicado.
