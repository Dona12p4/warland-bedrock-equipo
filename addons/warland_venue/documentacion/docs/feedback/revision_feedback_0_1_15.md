# Feedback nocturno e «improves» · 2 de diciembre de 2026

> Nota posterior (02/12): el usuario reemplazó `feedback noche.mp4` por una grabación de 0.1.16. Este informe conserva el análisis del archivo histórico; el [nuevo nocturno](revision_feedback_0_1_16.md) tiene otra huella y duración.

[Inicio](../../README.md) · [Evidencias y sonda](../../evidencias/revision_explosion_2026_12_02/README.md) · [Propuesta siguiente](../disenos/propuesta_impacto_agrupado_y_fractura.md)

**0.1.15 continúa instalada.** Revisión por muestreo de ambos vídeos y detalle de las caídas; audio aceptado por declaración del usuario, no por una escucha independiente de esta revisión. No se genera paquete ni se modifica el addon.

## Identidad de las grabaciones

| Fuente | Alcance comprobado |
|---|---|
| `feedback noche.mp4` · 31,700 s | Meteor_100, antecedente 0.1.14. SHA-256 idéntico al revisado antes: `0ea5f599e5b6302a1c5f98d9d0ba5cf8eda5ea716a7b8cae2170ce4b8fca1fb4`. No se contabiliza como otro ensayo 0.1.15. |
| `Feedback improves.mp4` · 141,727 s | Meteor_101 y meteor_102; corresponden al servidor con 0.1.15 instalada. SHA-256 `4da145913f20223f4371b70f932c4f5be8bed9f8ae4e774244f04c87399055cf`. |

Ambos archivos son 1920×1080; 240/120 fps declarados por el archivo no son mediciones del juego. Confirmación posterior del usuario para «improves»: **[PC] Bedrock 1.26.65, gráficos sofisticados, sin Vibrant Visuals**. Modelo de equipo no aportado. No se extrapola esta confirmación al nocturno ni a móvil/multijugador.

## Observaciones

| Vídeo / tiempo aproximado | Hecho visible / interpretación acotada |
|---|---|
| Noche, 00:08–00:16 | La corteza se distingue poco contra el cielo nocturno. La estela/mineral tienen más contraste. Cámara regresa al recibir el golpe. No demuestra un fallo de iluminación ni justifica cambiar la textura ya aceptada. |
| Noche, 00:20–00:30 | Cuerpo completo sobre un cráter pequeño: conserva volumen de roca entera, sin una rotura principal clara. |
| Improves, 00:30–00:39 | Caída aleatoria entre árboles en una ladera. Tras acercarse al suelo, la entidad permanece mientras terreno/cuerpo se modifican en varios pasos. El polvo no oculta todo el relevo. |
| Improves, 00:39,3–00:40 | La silueta se vuelve casi negra antes de aparecer el cuerpo final. Es anterior al fundido de pantalla de regreso; no se atribuye aún a una causa de shader, opacidad o luz concreta. |
| Improves, 00:40,7–00:41 | Fundido de pantalla y regreso al jugador. En esta caída la cámara sí retorna. |
| Improves, 01:33–01:42 | Segunda caída; vista vuelve muy cerca de la entidad, aparece «¡HAS MUERTO!» y después reaparece el jugador. Cerca de 01:40 se lee «thedarkness6859 ha muerto.». |
| Improves, 02:00 en adelante | Cuerpo final conserva contorno muy redondo/entero. Se aprecia el mineral lateral; no se verifica aquí el conteo ni el minado de los 24 núcleos. |

## Resultados humanos y registro del servidor

- **Pasa, limitado al caso mostrado:** usuario confirma «ya el sonido se escucha» y muerte al estar debajo. No certifica toda la curva de volumen por distancia ni todas las armaduras.
- **Muerte respaldada por registro:** meteor_102 a las 18:15:02,699; daño 38,33 a 0,5 bloques, Survival, Peaceful, salud 20→0, resistencia ninguna, aplicado=true, cancelObservado=false. Causa ambiental `fallingBlock`. La formación continúa hasta sealed a las 18:15:05,644.
- **Falla de presentación:** desaparición escalonada de bloques y forma demasiado intacta, señaladas por el usuario y compatibles con las imágenes. Silueta negra del relevo observada; causa por confirmar.
- **No probado:** conservación completa del inventario/equipo tras muerte, tótem, shulkers, móvil, multijugador/partido simultáneo y calidad de empuje no letal. Que se vea una barra rápida tras reaparecer no cierra 0A.

Meteor_101: falling→building 8,505 s; building→sealed 3,355 s. Meteor_102: 6,045 s y 2,941 s, respectivamente. Son dos planes distintos (992/629 destinos), sin comparación controlada de rendimiento ni medidas de FPS/TPS. El vídeo no prueba que una explosión nativa vaya a mejorar esos tiempos.

Avisos observados, además de la muerte: «El firmamento se fractura…»; «[EVENTO] Un fragmento celeste ha impactado en el Overworld cerca de X: -148, Z: 139. Las coordenadas son aproximadas.» y, en el segundo impacto, X: -3, Z: 317. Las coordenadas son las del anuncio aproximado, no el punto físico de daño.

Ningún hito se declara Hecho. La propuesta siguiente conserva audio, daño, distancia y mineral; requiere resolver el diario por grupos antes de usar la operación masiva en un evento recuperable.
