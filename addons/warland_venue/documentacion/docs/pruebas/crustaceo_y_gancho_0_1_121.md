# 0.1.121 · Crustáceo costero y Gancho de muda

**Por validar en cliente [ind] [PC] [móvil].** El jugador aprobó el [crustáceo R3](../../previews/crustaceo_costero/revision_03/README.md) y el [gancho R4](../../previews/crustaceo_costero/revision_04/README.md). Ambas texturas salen de los modelos de Blockbench.

## Acceso y recompensa

En el Overworld, desde una playa o la orilla de un lago, abre `/warland_venue:desarrollo` → **Colosos errantes** → **Crustáceo costero · 1 min**. Para una visita completa, usa el botón de recorrido completo o `/warland_venue:spawn_coastal_crab`. La agenda muestra el recorrido activo. En Programación → Colosos errantes se puede elegir la especie o dejarla según el bioma. El intento automático requiere un jugador en un bioma costero compatible y una salida real del agua en las cercanías. La búsqueda manual también admite orillas fuera de esos biomas.

Al iniciar, la toma lateral entra automáticamente para los jugadores a 32 bloques o menos del crustáceo, con la orilla a la vista y a una altura similar (hasta 12 bloques de diferencia). Dura hasta 5,6 s. Agacharse o recibir daño devuelve la vista antes. Una cámara de otro evento de Venue o un encuadre obstruido dejan al jugador en su vista actual. El garfio usa la cara expuesta de una roca cercana. En una playa de arena sin piedra a su alcance, el evento apoya un bloque temporal de andesita en un espacio vacío. El recorrido retira ese bloque cuando el crustáceo se aleja o al cancelar. La roca natural se conserva.

La criatura usa la pinza grande para barrer, corre de costado tras dos raspados y anuncia el chorro frontal con gotas. El garfio pequeño le sirve para desplazarse. Al perder un 10 % de su salud hace una muda y suelta una pinza por encuentro. Como valores iniciales del lote, los ataques aplican 16, 20 y 12 puntos de daño base respectivamente, con un impacto por jugador y ataque. La reducción de armadura se resuelve en Bedrock.

En la mesa de trabajo combina **una Pinza de muda y dos hilos**, en cualquier disposición. Para probar directamente, un operador puede usar `/give @s warland_venue:molt_hook`. Apunta a la cara de un bloque sólido a 2–16 bloques y usa el gancho. En pantalla táctil busca «Lanzar gancho». Un borde con dos bloques de aire encima permite intentar subir a la cornisa. El ciclo de prueba dura 4,25 s. La punta sigue la cara alcanzada y la cuerda parte de una aproximación de la muñeca. La tracción aplica impulso al jugador.

## Una pasada del jugador

Se puede resolver en una visita completa en supervivencia. La visita corta permite solicitar cada ataque por separado desde **Ensayar ataque**. Anota dispositivo, perspectiva, terreno alrededor y el texto exacto de cualquier aviso.

| Orden | Quién | Caso y resultado esperado | Resultado |
|---|---|---|---|
| 1 | Operador | Invocar desde la orilla a menos de 32 bloques. La cámara encuadra el crustáceo y la roca al salir del agua. Ver la pinza llegar, seguir el tirón y comprobar que la vista vuelve sola al jugador. En la marcha lateral las patas se ajustan a pequeños desniveles. | No probado |
| 2 | Un jugador en supervivencia | Acercarse, esquivar el barrido y la carga; moverse de lado al ver el goteo. Comprobar que los avisos, el contacto y la dirección del daño coinciden. | No probado |
| 3 | El mismo jugador | Bajar un 10 % la vida; esperar la sacudida y recoger la pinza. Seguir atacando y comprobar que no sale otra. | No probado |
| 4 | El mismo jugador | Fabricar el gancho con dos hilos y la pinza. Probar una cornisa despejada en primera y tercera persona. La fibra queda sujeta a la cara, acerca al jugador y regresa al carrete. | No probado |
| 5 | El mismo jugador | Usar mirando al cielo. Aviso «Gancho de muda · apunta a un bloque sólido a 2–16 bloques.». Cambiar de ranura durante otro disparo. Deben cesar la tracción y la cuerda. | No probado |
| 6 | Operador | Retirar desde Colosos errantes o esperar el fin de la visita. Se mantienen la playa y los objetos recogidos. | No probado |

Con un segundo jugador, situarlo a más de 32 bloques antes de invocar y comprobar que conserva su propia vista. En otra entrada, cancelar a mitad y verificar la devolución inmediata de la cámara cercana. Ambos casos siguen «No probado».

Estados del guion: Pasa / Falla / Rechazo conservador / No probado. Si falta una salida apta, el aviso es «[Venue] Acércate a una orilla con agua y una salida despejada para el crustáceo.».

## Evidencia técnica

En el servidor dedicado aislado se comprobó la salida desde el agua hasta la orilla, los tres ataques, una sola pinza de muda después de reiniciar, la retirada de la andesita temporal y la conservación de la arenisca natural al cancelar la segunda entrada. Las pruebas de cámara cubren selección de espectadores y devolución de perspectiva con jugadores simulados en código. La fluidez, el sonido y el encuadre siguen pendientes en cliente. [Ensayo en BDS aislado](../../evidencias/0.1.121/costa_bds.log). Los rayos de bloque y el impulso usan Script API estable. [Dimension.getBlockFromRay](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/dimension?view=minecraft-bedrock-stable#getblockfromray) · [Entity.applyImpulse](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/entity?view=minecraft-bedrock-stable#applyimpulse).
