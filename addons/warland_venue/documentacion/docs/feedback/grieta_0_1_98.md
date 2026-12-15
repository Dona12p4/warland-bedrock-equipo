# Reparación del Núcleo Astral · 0.1.98

En el vídeo de la 0.1.97 el núcleo marca 118/500 a 1:50 y de nuevo a 2:05. La tercera oleada empieza con 54/500 y cuatro segundos después marca 2/500. Los respiros entre grupos dan al defensor una oportunidad de recuperar parte de ese daño. [Fotogramas del HUD](../../evidencias/0.1.98/vida_del_nucleo.jpg).

## Mecánica del lote

Durante la defensa, un jugador puede agacharse a 3,5 bloques o menos del núcleo dañado. Cada 4 segundos seguidos de canalización recupera hasta 12 PV. El cupo de 48 PV por oleada es compartido por todo el equipo. Se descuenta únicamente la vida recuperada. El cristal tiene un máximo de 500 PV. El gesto sirve también en móvil y se explica al entrar en la galería.

Un golpe que reduzca la vida del núcleo reinicia el progreso del pulso. Levantarse, alejarse o cambiar de sanador también obliga a empezar el pulso de nuevo. Se puede aprovechar un descanso aunque aún queden atacantes en la sala. Al pasar de oleada se renueva el cupo compartido y la vida del núcleo se conserva. Los valores de balance se proponen para probar en cliente.

## Una pasada de prueba

| Paso | Qué observar | Resultado en cliente |
|---|---|---|
| Durante una oleada, dejar que dañen el núcleo y despejar su entorno. Agacharse en la plataforma junto al cristal durante 4 s. | La barra muestra «Reparando…», después la cuenta atrás y finalmente «+12 PV», o la cantidad que faltaba hasta 500. | No probado |
| Seguir agachado y dejar llegar un golpe al cristal antes del próximo pulso. | Debe aparecer «Reparación interrumpida»; hacen falta otros 4 s para curarlo. | No probado |
| Si queda suficiente vida por recuperar, continuar hasta cuatro pulsos completos en esa oleada. | Aparece «Reparación agotada». Entre todos los jugadores el total recuperado es de hasta 48 PV. | No probado |

Anotar Pasa / Falla / Rechazo conservador / No probado, dispositivo, vida antes y después, enemigos cercanos y texto exacto si difiere. Prueba técnica en BDS aislado con jugador simulado y pérdida de salud inducida durante la canalización, de 240 a 252 PV después de reiniciarla. [Registro BDS](../../evidencias/0.1.98/reparacion_bds.log).
