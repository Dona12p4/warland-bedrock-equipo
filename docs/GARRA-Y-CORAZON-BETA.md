# Máquina de garra y graves del corazón

Integración solicitada para el mundo normal **WARLAND 3 BETA**. El servidor permanente 19152 conserva su versión anterior y no se reinicia. La entrega utiliza el complemento completo con un BP y un RP; los módulos de este repositorio no se instalan individualmente.

## Máquina de TheDarkness6859

Origen: rama `codex/migrate-claw-machine`, revisión `e5ca7adf01a42eb8f3d84a9393ab8431893ca7d9`. Se conservan los modelos, texturas, animaciones y seis peluches de su versión 1.0.11. La adaptación de integración es 1.1.0 y usa Script API estable 2.10.0, sin añadir experimentos al mundo.

Comando de administración: `/give @s warland:claw_machine 1`. Colocar sobre un suelo despejado, con espacio para una máquina de tres bloques de ancho y cuatro de alto. También admite `/summon warland:claw_machine`.

- Interactuar con la máquina para entrar; WASD, cruceta o joystick mueven la garra.
- Interactuar nuevamente para bajar el gancho. Golpear la máquina también sirve mientras se juega.
- Agacharse para salir. Una máquina admite una persona a la vez.
- Se conserva el intento gratuito y el 45 % de premio del prototipo. No se cobra Warcoins ni se cambia la economía.
- Los premios son conejo, gato, perro, hámster, caballo y rata; pueden colocarse como decoración.
- Solo administración puede recoger la máquina golpeándola cuando no está en uso. Las protecciones de terrenos siguen aplicándose; el lobby permite usarla como su cajero público.

La adaptación corrige `Entity.isValid` para API 2, separa los recursos de cliente de la entidad de servidor y evita desactivar permisos globales de movimiento/cámara. Una muerte, cambio de dimensión, teletransporte fuera del puesto, desconexión, retirada de máquina o dos minutos de uso cierran la sesión. La recuperación no pisa la cámara de una muerte o llegada. No se usa cualquier objeto del inventario como botón, para evitar activar a la vez menús ajenos.

Referencia oficial de la migración: https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/changelog?view=minecraft-bedrock-stable

## Corazón

El sonido `warland.player.heart_break` mantiene su duración exacta de 3 segundos, estéreo a 48 kHz, categoría `ui` independiente de Música y ausencia de audio de glitch. Se realzan los graves con una curva de +6 dB a 120 Hz y un limitador con compensación de latencia. La medición final aumenta 4,66 dB la banda de 30–150 Hz, sin muestras saturadas y con pico interpolado de −1,35 dBFS. No se modifican los tiempos de animación, espectador ni reaparición.

Reproducción del procesamiento: `python tools/boost_heart_bass.py --out .local/heart-audio`. Lee el audio original por su revisión Git; nunca vuelve a amplificar una versión ya amplificada.

## Verificación y alcance

Las pruebas de la máquina se realizan en un BDS desechable con entidades y jugadores simulados; no equivalen a una revisión visual del cliente ni una medición de rendimiento móvil. Los informes locales se guardan en `outputs/claw-heart/`. El instalador exige una base instalada exacta, Minecraft cerrado y respaldo completo; comprueba que todos los archivos ajenos a los packs permanezcan idénticos.

No sobrescribir versiones más recientes con un candidato anterior. La copia fuente de esta tarea es `.runtime/garra-audio-worktree`, rama `codex/garra-audio-beta`.

Validación preparada: 71 pruebas de proyecto; sonda nativa BDS 1.26.60.6 con registros y sesiones multijugador, acierto/fallo, premios únicos, controles, lobby y salida. Las cifras definitivas y la instalación se registran en el informe local antes de declarar el despliegue.

Instalación completada: **0.8.5**, 1.733 archivos idénticos en mundo y Shared. La sonda final pasó **204 comprobaciones de registros + 25 de la máquina** sin errores y cerró correctamente. DB y todos los archivos ajenos a packs/referencias idénticos al respaldo; temporada y progreso conservados. Servidor permanente sin cambios.
