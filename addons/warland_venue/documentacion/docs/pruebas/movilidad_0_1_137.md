# Gancho de muda y Capa de los Céfiros · 0.1.137

En supervivencia un lanzamiento del gancho con anclaje válido gasta un punto de durabilidad. El gancho tiene un máximo de 2031. Un disparo fallido conserva la pieza y su desgaste. El último lanzamiento puede completar su recorrido. La capa tiene 592 puntos y gasta uno por cada segundo iniciado de planeo. Las ráfagas pertenecen al mismo vuelo. Una pluma repara hasta 148 puntos. El uso en creativo está exento del desgaste de movilidad. Ambos objetos admiten Reparación I e Irrompibilidad I–III junto con sus libros de Warland. El porcentaje de desgaste se consulta al componente de Bedrock. [Componentes de los objetos](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponentlist?view=minecraft-bedrock-stable).

El gancho amortigua una caída sobre la cara superior a la que se enganchó desde el aire. La comprobación admite el contacto durante el despliegue, incluso cuando el jugador ya caía rápido al disparar. Comprueba la cercanía de los pies al bloque original, que la cuerda esté libre y que el lanzamiento siga activo. El beneficio se consume una sola vez y se descarta al cambiar de ranura, perder la cuerda o recogerla. Los golpes de criaturas conservan su daño.

Para reducir el temblor de la vista se estima el movimiento con dos intervalos de posición, de modo que una actualización de red que agrupe dos pasos deje de alternar reposo y doble velocidad. La geometría de la capa se dibuja únicamente en tercera persona. La pose del jugador también queda desactivada si falta la variable de perspectiva. [Perspectiva en los recursos de Mojang](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/entity/player.entity.json).

**Comprobaciones.** Pasaron 874 pruebas automáticas. En una copia aislada de BDS 1.26.70.3 se leyeron los máximos de la espada y la pechera de netherita, se desgastaron y agotaron las dos piezas y se aplicaron Reparación I e Irrompibilidad III junto con un libro Warland II en cada una. Una muestra de élitras antiguas marcada para conversión conservó nombre y los 73 puntos de desgaste al pasar al nuevo máximo. Los objetos actuales conservan sus identificadores. El ensayo de red comprueba el cálculo del movimiento, no la respuesta visual del cliente.

| Una persona en supervivencia, con una cornisa baja y suelo despejado | Resultado en cliente |
|---|---|
| Desde una altura que normalmente quite vida, dispara a la cara superior del bloque donde vas a aterrizar. Observa la salud al tocarlo. | No probado |
| Con salud completa, repite desde poca altura disparando al aire. El daño normal y el aviso de apuntar a un bloque sólido siguen activos. | No probado |
| Planea en primera persona, mira al horizonte y gira. Comprueba la estabilidad visual y vuelve brevemente a tercera persona. | No probado |
| Comprueba el desgaste en las piezas, aplica los libros vanilla en un yunque y recoge experiencia con la pieza dañada equipada. | No probado |

Anotar Pasa / Falla / Rechazo conservador / No probado, dispositivo y aviso exacto. Con el gancho básico, al fallar la puntería se muestra «Gancho de muda · apunta a un bloque sólido a 2–25 bloques.».

En BDS aislado un actor en picado y remontada descendió 64,62 bloques en 220 ticks. Su velocidad horizontal máxima fue 0,89 bloques por tick. El servidor de pruebas cargó la 0.1.137 y sus 538 archivos coinciden por SHA-256 con la entrega.
