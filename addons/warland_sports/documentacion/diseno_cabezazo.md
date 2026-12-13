# Diseño preliminar del cabezazo

El usuario indica que actualmente es difícil dirigir el cabezazo en situaciones de partido. El código usa la dirección de vista. Estas alternativas requieren diseño detallado y prueba en PC y móvil.

1. **Cámara.** Dirigir el balón hacia donde mira el jugador al contacto. Es el comportamiento actual y obliga a cambiar rápidamente la vista cuando llega un centro.
2. **Movimiento.** Usar el movimiento horizontal del jugador para dirigir el cabezazo y conservar la cámara como alternativa cuando está quieto. Funciona con teclado y joystick, pero puede confundir si el jugador corre para alcanzar el balón.
3. **Preparación explícita.** Mantener una acción para preparar el cabezazo y fijar dirección con cámara o movimiento. Permite apuntar con intención, aunque añade un control en móvil.
4. **Reflexión.** Usar la mirada horizontal del jugador como normal de una superficie virtual y reflejar en ella la velocidad horizontal entrante. Con una normal unitaria `n` y velocidad `v`, la salida es `v - 2(v·n)n`. Esto permite redirigir un pase oblicuo orientando la cabeza. Un contacto rasante conserva parte del rumbo y es más difícil de apuntar que una salida directa. Probar el caso de mirada casi vertical, balón casi inmóvil y centros de ambos lados. Altura y potencia quedan como ajustes por decidir.


Recomiendo probar primero la opción 2 con una zona muerta del joystick y un indicador breve de dirección. Con movimiento deliberado se orientaría el tiro y, en reposo, se usaría la cámara. Antes de implementarla hay que acordar sensibilidad, asistencia, altura y modo de activación, y probar centros desde ambos lados en móvil y PC. Este documento no cambia el cabezazo existente.
