# Prueba del Lote A2 · Warland Sports 1.10.37

Carga los paquetes BP y RP 1.10.37 en un mundo de prueba. Para los contactos y la convivencia de deportes, usa dos jugadores reales, uno en PC y otro en móvil. Graba las jugadas de raya y anota el marcador antes y después, el aviso exacto, las entidades cercanas y el dispositivo. Activa el diagnóstico desde Herramientas de prueba.

Minecraft 1.26.62 · Dispositivos PC· Vídeo No hay.

| Caso                                | Qué comprobar                                                                                                                                                                                                                                                                                | Resultado                         |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| Raya y balón detenido               | Con un miembro, haz una patada suave que deje parte del balón sobre la raya. Aún no suma. Si después cruza por completo y se detiene dentro de la portería, debe sumar en ese momento y una sola vez. Repite con un tiro diagonal y en ambos extremos.                                       | [ ] Pasa [x] Falla [] No probado  |
| Rechazo y segundo intento           | Haz que el último toque sea de un jugador ajeno, con cruce completo. Debe avisar y mantener el marcador. Saca el balón hacia el campo sin marcar al salir. Devuélvelo a la portería con un toque válido y comprueba que el segundo cruce cuenta.                                             | [x] Pasa [ ] Falla [ ] No probado |
| Cadena y saque de mano              | Repite el cruce lento tras varios toques de miembros y tras un saque con toque verificable de otra persona. El saque directo a la portería rival se rechaza con aviso. Anota dónde queda el balón.                                                                                           | [x] Pasa [ ] Falla [ ] No probado |
| Roce y caño a 0,60                  | Tira por el lado del cuerpo de un rival sin tocarlo y luego haz un caño válido. Ambos goles deben sumar. Ante un rechazo por contacto incierto, el diagnóstico debe mostrar el margen 0,60, entidad y distancia.                                                                             | [x] Pasa [ ] Falla [ ] No probado |
| Contactos reales                    | En intentos separados, haz que un no miembro y un dummy desvíen el balón antes de entrar. Cada cruce debe emitir un aviso y dejar el marcador intacto. El dummy puede simular contacto, pero no aporta autoría oficial.                                                                      | [] Pasa [x] Falla [ ] No probado  |
| Herramientas                        | Desde un mundo nuevo y, si tienes copia, desde uno que tenía los tres controles apagados, comprueba que el partido ofrece equipo/afiliación y duración y aplica puntuación de miembros. Herramientas muestra dummy y diagnóstico. Los tres controles y el selector de margen ya no aparecen. | [x] Pasa [ ] Falla [ ] No probado |
| Marcador fuera del área y prioridad | Sal del área de tu cancha y comprueba que deja de actualizarse. Consulta la ficha desde fuera. Vuelve, carga una patada y provoca un aviso urgente. Deben tener prioridad y luego volver el marcador.                                                                                        | [x] Pasa [ ] Falla [ ] No probado |
| Coexistencia con Ultimate           | Con fútbol activo, selecciona el disco y prueba el lanzamiento y, con dos participantes de Ultimate, su conteo. Comprueba que la barra de fútbol no interfiere y que cada deporte conserva su propio marcador.                                                                               | [x] Pasa [ ] Falla [ ] No probado |
| Mundo cerrado y recarga             | Inicia un partido de cinco minutos. Anota el tiempo, guarda y cierra por completo el mundo o servidor durante al menos 30 s. Al reabrir debe continuar desde el último punto de guardado. Repite con recarga de scripts desde la consola o con quien tenga permiso.                          | [x] Pasa [ ] Falla [ ] No probado |

Para repetir el caso 5 de A1, lanza el balón hacia la portería y pide a otra persona que ejecute `reload` en la consola del servidor mientras el balón sigue en vuelo. Si hay cruce completo sin toque posterior, debe rechazarse con aviso. Si no hay permisos o el balón no cruza, registra «No probado».

Caso 1: la pelota si se queda en la raya y no suma eso esta bien, pero detecte un problema que cuando esta en la raya y tu te acercas con las otas y esta en posesion, metes la pelota y no cuenta, pasa normla, pero chutandola si funciona bien, pero aun asi esto lo considero una falla 

Cao 2: El jugador chuto primero despues alguien fuera del partido chuto y no conto, eso funciono correcto,.

Caso 3:Funciona correctamente no hay problemas y es agradable meter goles haciendo pases

Caso 4:Al momento de testear el jugador del partido lo chuto y rozo al user, pero hubo un prblema volvio a tirar el error de la colision de 0.63, tenemos que mejorar ese apartado todavia porque es maluco que no cuente el gol, el caño si detecta el gol.

Caso 5: La pelota pasa la raya pero no cuenta el gol, como te dije en el resumen del caso 1, ademas las colidiones estan ocasionando que los goles sean más dicifiles de detectar por lo que hay que revisar

Caso 6: Me encanto que ya todo viniera activado, me gusta solo tener los botones cuando se va a probar una funcionalidad nueva para no dañar el progreso, pero la verdad este fue un gran avance para el addon

Caso 7:Funciona correctamente los dos deportes en la misma cancha con marcadores independientes, cuanbdo coges que no te puedas mover porque se pierde el pivote, pero cuando es cambio de cancha que si se pueda mover en el area como en el juego original de ultimate

Caso 8: Funciona correctamente 
