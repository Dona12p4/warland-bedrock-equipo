# 0.1.113 · Subir un encantamiento que ya está en la pieza

Una pieza con Sifón Astral I, Impulso Cinético I o Égida de Contraataque I admite un libro I **del mismo encantamiento** para subir a II. El coste es el ya previsto para una mejora de pieza a II: 10 niveles. El selector sigue admitiendo un libro II para esa pieza. La fusión de dos libros I en la mochila cuesta 6 niveles y produce un libro II.

En la 0.1.112 se reprodujo en BDS que la espada con Sifón I quedaba fuera de la selección al sostener otro Sifón I. El filtro solo ofrecía la espada al sostener un libro II. Ahora el selector calcula el nivel resultante para cada pieza y muestra el coste antes de consumir el libro. Reutiliza el diario de cobro y recuperación.

**Resultado en cliente [ind] · Pasa.** El jugador confirmó la mejora directa con «ya funciona correctamente». No detalló la pieza, el dispositivo, el texto del aviso ni el saldo de XP.

| Prueba breve [ind] | Resultado esperado | Resultado en cliente |
|---|---|---|
| Con 10 niveles, deja en la mochila un arma con Sifón I. Sostén otro Sifón I, agáchate y toca piedra o tierra. | El botón identifica la pieza y debajo dice «Mejorar Sifón Astral I → II · 10 niveles». | Texto del botón sin confirmar |
| Elige esa pieza y vuelve a mirarla. | Un libro consumido y 10 niveles descontados. La pieza conserva nombre, desgaste y demás encantamientos. La descripción de Sifón aparece una sola vez, en nivel II. Otro libro I o II ya no ofrece mejorarla. | Pasa para la subida a II. Desglose de consumo, metadatos y límite sin confirmar en cliente. |

[Reproducción en la 0.1.112](../../evidencias/0.1.113/antes_bds.log) · [Sonda después del ajuste](../../evidencias/0.1.113/libros_bds.log) · [Pruebas automáticas](../../evidencias/0.1.113/pruebas_node.log)
