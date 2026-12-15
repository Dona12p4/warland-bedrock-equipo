# Venue 0.1.153 · Fase II y vuelo creativo

**Por validar** · 13 de diciembre de 2026 · [Paquete](../../paquetes/warland_venue_0.1.153.mcaddon) · [Evidencias](../../evidencias/0.1.153/README.md)

En `/warland_venue:menu` abre **Colosos errantes**, elige Geoda y pulsa **Prueba de 1 minuto · 2.0**. Si queda una formación de prueba registrada, aparece «La prueba corta limpiará la formación anterior.» al elegir la duración. Se ejecuta la limpieza previa al elegir cualquiera de los dos ensayos cortos. El recorrido completo conserva la formación anterior. Los recorridos completos, los eventos programados y el ensayo clásico conservan el combate anterior.

- La primera vez que la vida cruza el 50 % aparece «FASE II» con el nombre y el porcentaje. Se repiten motas doradas. Fuera de la ventana verde, la fase II reduce el daño recibido por el coloso un 45 % adicional. En verde vuelve el multiplicador de 1,25 durante un segundo. La guardia y las flechas desde más de 32 bloques mantienen sus restricciones.
- En fase II el círculo rojo se fija en la posición de un atacante visible. Radio de 2,6 bloques, margen de 30 ticks y al menos 100 ticks entre marcas. Se alterna entre atacantes elegibles. Solo puede recibir daño el señalado si continúa dentro, sigue siendo elegible y el coloso aún tiene línea de visión. Daño de contacto limitado a 12 puntos antes de considerar la vida restante. La cadencia real depende del servidor.
- En 2.0 Geoda y Ciempiés agrupan hasta tres lotes ya ganados por sacudida. El total de mineral se conserva. Tienen tiempo entre sacudidas para reaccionar.
- La toma de retirada dura hasta 26 ticks. Requiere Supervivencia o Aventura, estar a 16 bloques o menos, en tierra, quieto, mirando al coloso y con al menos seis corazones. Evita agacharte, esprintar, recibir daño o pelear con otros durante los 2,5 s previos. El último golpe al coloso está permitido. Cinemáticas debe estar activo y Movimiento reducido desactivado en `/warland_venue:vista`. Si el encuadre está bloqueado o hay otra cámara, se omite. Mantén Saltar para salir o usa `/warland_venue:camara`.
- En creativo el salto y el ascenso son de Minecraft. Para planear con Céfiro, deja de volar y toca dos veces Agacharse en medio segundo durante una caída libre. Saltar pliega la capa. La ráfaga se reserva para Supervivencia y Aventura.

## Guion único

Registra Pasa / Falla / Rechazo conservador / No probado con dispositivo, modo, texto literal y entorno. Para ver la retirada deja acabar el ensayo, sin pulsar Retirar coloso.

| Orden | Qué observar | Resultado |
|---|---|---|
| 1 [ind] | Creativo con capa. Activa el vuelo, mantén Salto cinco segundos y cambia de altura dos veces. Sin ráfaga automática. Prueba el gesto de caída y vuelve al vuelo. | No probado |
| 2 [ind] | En Supervivencia inicia Geoda 2.0, cruza el 50 % y comprueba «FASE II». Al ver «¡Sal del círculo!» desplázate tres bloques. Espera «Fuera del círculo». | No probado |
| 3 [ind] | Comprueba «Contraataca ahora · +25 %» después de un ataque natural. Mira la retirada desde terreno despejado y comprueba el retorno de la cámara. | No probado |
| 4 [ind] | Reabre Geoda con la piedra todavía presente. Comprueba que se ven las dos opciones de un minuto y que el ensayo corto limpia y vuelve a iniciar. | No probado |
| 5 [ind] | Repite con Crustáceo desde la orilla y con Búho. Compara resistencia normal y verde. Prueba salir con Saltar. | No probado |
| 6 [multi] | Alternar dos atacantes, salir del círculo y comprobar que el acompañante no recibe su daño. | No probado |
