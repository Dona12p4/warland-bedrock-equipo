# 0.1.84 · Equipo de los colosos

El jugador aprobó las dos armaduras y las dos armas en estudio. En esta entrega, Geoda usa la armadura R2 y el golpe del martillo R3. Quitina usa la armadura R4 y el ataque del báculo R2. Los atlas proceden de los modelos aprobados. [Geoda y báculo](../../previews/equipo_colosos/revision_02/README.md) · [Agarre del martillo](../../previews/equipo_colosos/revision_03/README.md) · [Cierre de quitina](../../previews/equipo_colosos/revision_04/README.md).

## Primera vuelta en el mundo de pruebas

Una persona, cinco ranuras libres por conjunto. Con permisos de operador, ejecuta `/function venue/prueba_geoda` o `/function venue/prueba_quitina`. Cada función entrega las cuatro piezas y el arma al jugador que la ejecuta. Equipa las piezas desde el inventario. Para ensayar las habilidades elige suelo despejado fuera del santuario y de las zonas excluidas.

| Caso | Acción y resultado esperado | Resultado del jugador |
|---|---|---|
| Ajuste | Mirar ambos conjuntos en tercera persona al caminar, saltar y agacharse. Las placas deben seguir piernas y brazos. Revisar la suela de Quitina, la cintura y la nuca. | No probado |
| Martillo | Observar el reposo en ambas cámaras. Agacharse y usar cerca de un objetivo: onda de radio 5, empuje y Lentitud I. La mano acompaña la recuperación. Recarga de 12 s. | No probado |
| Báculo | Agacharse y usar apuntando a un objetivo sobre la misma superficie. Las mandíbulas avanzan hasta 6 bloques, golpean una vez por objetivo y aplican Debilidad I. Recarga de 10 s. | No probado |
| Geoda completa | Dar tres puñetazos con la mano vacía. El tercero produce el remate en cono. Retirar una pieza y repetir para ver el ataque ordinario. | No probado |
| Quitina completa | Agacharse y saltar sobre piedra, arena o tierra. Comprobar el rastro, la salida al atacar o al pasar 2,5 s y la recarga de 16 s. Probar un salto con caída. | No probado |
| Economía | Rodear una amatista con ocho fragmentos de geoda, o un polvo de blaze con ocho fragmentos del ciempiés. Cocer la mezcla en alto horno. Pedir una pieza al herrero y revisar el coste y el resultado antes de confirmar. | No probado |

Anotar cámara, dispositivo, suelo, equipo y texto exacto de cualquier aviso. El PvP en el santuario requiere otra persona y puede probarse aparte.

## Forja y materiales

Cada trabajo usa dos polvos de blaze y un cupo de los dos de la visita. Botas, casco, pantalones y peto cuestan respectivamente 1, 2, 2 y 3 lingotes de su rama, más la correspondiente pieza de netherite del inventario. El martillo usa un hacha de netherite y tres lingotes de Geoda Resonante. El báculo usa dos varas de blaze y dos lingotes de Quitina Templada. Las conversiones comprueban los encantamientos, el nombre y el desgaste antes del cobro. Elegir armadura sin adorno de herrería para esta prueba. El adorno de una plantilla no se transfiere al acabado propio del conjunto.

Las recetas anteriores de placa de quitina y pieza de geoda vitrificada continúan disponibles. El catalizador y los ocho fragmentos se reúnen en mesa porque la receta nativa del alto horno consume una entrada. [Receta de horno en Bedrock](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/recipereference/examples/recipedefinitions/recipe_furnace).

## Límites de esta entrega

Los sets ofrecen 20 puntos de armadura al equipar las cuatro piezas. El componente wearable de esta versión permite definir la protección. La dureza adicional de 3 por pieza que figura en el diseño carece de un campo documentado. La inmersión de Quitina es visual, con la colisión normal del jugador. El rastro adopta el color del suelo. Geoda reduce el nuevo empuje horizontal de los impactos directos. [Diseño](../../equipo_y_armaduras_de_colosos_errantes.md) · [Componente wearable](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_wearable).

## Resultados del servidor de pruebas aislado

En BDS 1.26.70.3, diez operaciones pasaron por el adaptador de compras del herrero y un jugador simulado equipó las ocho piezas. Las nueve mejoras de base conservaron el nombre, los dos encantamientos y un desgaste de 13. Se midieron 9 y 5 HP en ataques normales de martillo y báculo. Las habilidades hicieron 5 y 6 HP, aplicaron Lentitud y Debilidad y gastaron 10 y 8 de durabilidad respectivamente.

El combo de Geoda hizo 6, 6 y 7 HP. Con Quitina completa, una caída de 10 HP quedó en 6,5 HP. El salto agachado del jugador simulado activó la inmersión por el flujo de juego, se bloqueó el golpe durante la inmersión y la salida quitó 6 HP y aplicó Ceguera. Las dos mezclas se cocieron en los altos hornos y quedaron crudas en los hornos normales. Quedan por observar el encuadre, las partículas, las costuras y los controles táctiles en cliente. [Registro nativo](../../evidencias/0.1.84/equipo.log).

Pasaron 731 pruebas del addon y 14 del instalador. Se cotejaron por SHA-256 los 329 archivos del paquete con el compilado y el servidor de pruebas. [Despliegue](../../evidencias/0.1.84/despliegue.txt).
