# Blancos en movimiento · 0.1.147

La revisión de vídeo usa «Test general.mp4», grabado con 0.1.145. El diagnóstico del código compara las rutas instaladas en 0.1.146 con el candidato. La prueba jugable del dúo atacante/coloso queda por validar en PC y móvil.

## Vídeo

| Secuencia | Observación |
|---|---|
| Crustáceo, 13:07–13:08 | El jugador se mantiene en la misma celda durante las muestras previas. La pérdida de corazones coincide con el aumento brusco de la distancia al crustáceo. |
| Búho, 14:24.5–14:26.2 | El jugador cambia varias veces de coordenadas horizontales con Y=63 y la barra de vida llena. Pierde vida tras el descenso del búho. La subida a Y=64 y Y=65 ya coincide con el contacto, por lo que se excluye como evidencia de movimiento voluntario previo. |
| Gorila, 15:42–15:44 | Durante la preparación se mantiene la misma celda. El cambio de celda coincide con el destello y la pérdida de corazones. |

Los fotogramas solo muestran coordenadas enteras, cámara y HUD. Permanecer en una celda no demuestra ausencia de movimiento dentro del bloque. Regeneración, caída y empuje posterior no se contaron como ataques sobre un jugador en movimiento.

## Comparación automática de Salmuera

Se ejecutó el adaptador del Crustáceo con el mismo terreno plano simulado, alerta inicial y recorrido lateral en ambas versiones. El jugador empieza a 6,55 bloques del coloso. Los recorridos parten en `x=-3,4`, `z=5,6`, con avance lateral de 0,20 bloques por tick. Para la segunda trayectoria el jugador invierte la marcha en el tick 16.

| Trayectoria | 0.1.146 | 0.1.147 |
|---|---|---|
| Control inmóvil | 12 PV al tick 38 | 12 PV al tick 38 |
| Cruce lateral continuo | Sin contacto | 12 PV al tick 38, al pasar por `x=4,2`, `z=5,6` |
| Inversión después del aviso | Sin contacto | Sin contacto |

La nueva dirección se fija al avisar. La inversión de marcha sigue permitiendo salir del chorro. Los PV son el daño entregado por el adaptador a un doble de jugador sin armadura. [Guion reproducible y resultados](../../evidencias/0.1.147/README.md).

## Prueba jugable

Desde Desarrollo, invocar un coloso a la vez con «Prueba de 1 minuto» para observar la selección natural de ataques. En los encuentros con «Ensayar ataque», ese botón conserva el ataque de referencia a la posición inicial. Usar terreno plano y repetir cada caso con el mismo equipo y punto de partida. Primero mantener una trayectoria constante. En la repetición, cambiar de dirección al ver el aviso del ataque. Dejar recuperación entre intentos.

| Encuentro | Qué repetir | Qué observar | Resultado |
|---|---|---|---|
| Crustáceo costero | Buscar el aviso de Salmuera a media distancia y cruzar lateralmente. Repetir invirtiendo la marcha tras el aviso y después usando una pared. | Comparar la dirección señalada con la trayectoria del chorro, el contacto en marcha y el margen para salir cuando cambia la dirección. La pared detiene el chorro. | No probado |
| Búho Áureo | Caminar de lado mientras empieza el Picado. Repetir y esquivar al ver la marca de aterrizaje. | La posición anunciada permite esquivar. Registrar si la trayectoria constante entra en el área de aterrizaje y si un cambio de dirección sale de ella. | No probado |
| Gorila de la selva | Caminar lateralmente dentro del alcance de la Carga y repetir cambiando de dirección durante el aviso. | La Carga puede elegir un rumbo que cruce el desplazamiento constante. Una trayectoria que sale del rumbo anunciado conserva la esquiva. | No probado |
| Ciempiés Astral | Alternar frente y flanco en terreno llano. Al ver el Latigazo, salir de su arco. | Se distingue un contacto durante el arco de un empuje posterior. Anotar la posición en el aviso y justo antes de la pérdida de vida. | No probado |
| Coloso de Geoda | Avanzar lateralmente junto a sus pies. Repetir desde lejos con proyectiles y esquivar la marca del Mortero. | Comparar si logra alcanzar al jugador que mantiene el rumbo y si cambiar de dirección tras el aviso permite salir del punto señalado. | No probado |
