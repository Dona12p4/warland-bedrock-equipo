# Reparación en equipo · 0.1.100

El equipo dispone de 100 PV de reparación en cada oleada. Cada defensor agachado a 3,5 bloques o menos del cristal aporta hasta 20 PV tras sus propios 4 segundos de canalización. Si cuatro empiezan juntos, el primer pulso puede curar 80 y el siguiente los 20 restantes. Un único defensor también puede usar los 100 PV si completa cinco pulsos. Solo se gasta la vida realmente recuperada, hasta 500 PV de integridad.

Un impacto que quite vida al núcleo reinicia todas las canalizaciones activas. Levantarse, alejarse o salir interrumpe únicamente al jugador que lo hace. Entrar tarde exige completar los cuatro segundos propios. El cupo común se renueva en la siguiente oleada.

## Una pasada en cliente

| Jugadores | Acción y resultado esperado | Resultado |
|---|---|---|
| 4 [multi] | Durante una pausa con al menos 100 PV de daño, agacharse juntos junto al núcleo. Tras 4 s se esperan «+80 PV». Tras otros 4 s, «+20 PV · Reparación agotada». | No probado |
| 1 [ind] | Si se prueba en solitario, cinco pulsos completos recuperan hasta 100 PV por oleada. | No probado |

BDS aislado con cuatro jugadores simulados y el gesto real de agacharse. El registro muestra un pulso de 80 y otro de 20 después de interrumpir la canalización por pérdida de vida. Las pruebas automáticas cubren incorporaciones escalonadas, salidas, cupo, vida máxima y cambio de oleada. [Registro BDS](../../evidencias/0.1.100/cooperativa_bds.log).
