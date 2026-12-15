# Agenda 0.1.116 · Encuadernación y paso de hoja

En `evidencias/agenda.mp4`, en 00:53, los tres botones tienen una pestaña verde y un segundo marco rectangular. En el botón bajo el puntero ese marco se vuelve blanco. El vídeo también muestra el cambio de lámina entre Meteorito, Herrero y Colosos. [Detalle de la captura de 0.1.115](../../evidencias/0.1.116/botones_0_1_115.png).

La agenda oculta el borde exterior de la plantilla nativa. La pestaña conserva su contorno dorado y cambia de color con el foco o la pulsación. El texto se asienta en 0,16 s. Al avanzar, un pliegue de papel cruza hacia la izquierda durante 0,22 s. Al retroceder, cruza hacia la derecha. La primera apertura muestra el texto directamente con su entrada suave. El cliente dibuja el movimiento sin temporizador del servidor. [Estudio de ambos sentidos](../../evidencias/0.1.116/pasar_hoja.gif).

El libro en mano usa un modelo de seis cubos preparado en Blockbench, una textura de 32 × 32 y poses de primera y tercera persona. El relieve muestra las dos tapas, el canto de papel, el lomo, el cierre y la cinta. Bedrock lo vincula a la mano mediante un *attachable*. Cada jugador sigue leyendo su propio formulario. [Render de Blockbench](../../evidencias/0.1.116/libro.png) · [Modelo editable](../../models_src/items/agenda/revision_01/agenda.bbmodel) · [Attachables de Bedrock](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/attachablereference/examples/attachabledefinitions/attachable?view=minecraft-bedrock-stable).

## Una pasada [ind]

| Acción | Qué observar | Resultado en cliente |
|---|---|---|
| Sostener la agenda y alternar primera y tercera persona. | El cierre y las hojas se distinguen, el libro está en la mano y permite ver la mira. | No probado |
| Usarla, pasar el puntero por los tres botones o tocarlos en móvil. | Pestañas legibles. El foco cambia el color y no aparece el segundo recuadro. | No probado |
| Pulsar Siguiente, Anterior y Cerrar. | La hoja del herrero entra hacia la izquierda y la del meteorito vuelve hacia la derecha. El pliegue desaparece, se lee todo el texto y se recupera el control al cerrar. | No probado |

Anotar dispositivo, escala de interfaz y resultado Pasa / Falla / Rechazo conservador / No probado. Las vistas de estudio ilustran los recursos de esta revisión. La posición real del libro y el movimiento de la interfaz requieren el cliente.

Pasaron 815 pruebas automáticas. En un mundo desechable con BDS estable 1.26.70.3 se creó el libro y se construyeron los cuatro formularios. [Registro de comprobaciones](../../evidencias/0.1.116/comprobaciones.log).
