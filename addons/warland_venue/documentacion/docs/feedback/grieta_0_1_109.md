# 0.1.109 · Yunque vanilla

Tocar un yunque abre la pantalla de Minecraft, con la pieza a la izquierda, el material o libro a la derecha y el resultado en la tercera ranura. Llevar un libro de Warland o un núcleo en la mochila tampoco abre formularios del addon.

La reparación con núcleo está definida mediante el componente nativo de las 22 armas y piezas de armadura especiales. La cantidad configurada equivale a toda la durabilidad máxima. Bedrock calcula el coste y lo muestra antes de retirar el resultado. Los materiales de reparación anteriores siguen declarados. [Componente de reparación](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_repairable?view=minecraft-bedrock-stable).

Los libros personalizados del altar conservan su identidad. En 1.26.70.3, Sifón, Impulso y Égida carecen de entrada en el catálogo de encantamientos del motor; guardarlos para más adelante evita consumirlos en otra operación. La aplicación y la combinación I + I quedan suspendidas por decisión del jugador. Las piezas previamente encantadas mantienen sus habilidades. Las transacciones ya iniciadas en 0.1.108 siguen su recuperación al conectar. [Registro consultado en BDS](../../evidencias/0.1.109/registro_bds.log).

**Reparación con núcleo [ind] · Pasa.** El jugador comunicó «Ya funciona correctamente lo de reparacion del nucleo» y pidió aprobarla. La prueba confirma la reparación en cliente. El dispositivo, la pieza concreta y el coste en niveles no se especificaron. [Interacciones en BDS](../../evidencias/0.1.109/nativo_bds.log) · [Recuperación de operaciones anteriores](../../evidencias/0.1.109/recuperacion_bds.log).

Pasaron 797 pruebas automáticas. El servidor recibió doce interacciones en las tres variantes de yunque. [Registro de pruebas](../../evidencias/0.1.109/pruebas_node.log).
