# 0.1.112 · Elegir la pieza que vas a encantar

Con un libro de Warland del altar o de las muestras, agáchate y toca piedra o tierra. La pieza debe estar desequipada, en la mochila. Cada botón empieza con el nombre de Minecraft y la ranura. Si renombraste la pieza, también aparece tu nombre personalizado. La línea siguiente indica el encantamiento y el coste. Tocar la pieza confirma el trabajo una sola vez. El aviso final identifica el objeto elegido.

Por ejemplo, en español se muestran «Peto de Luz · ranura 4 · “Aurora”» y «Peto del Ciempiés · ranura 7». Égida se aplica a petos, Impulso a botas y Sifón a armas compatibles. Aplicar I cuesta 5 niveles; fusionar dos libros I iguales cuesta 6; aplicar II cuesta 10. Los libros que se consumen deben conservar sus datos originales. La pieza que se encanta sí admite nombre, encantamientos vanilla y desgaste.

## Una prueba breve · un jugador

| Paso | Resultado esperado | Resultado |
|---|---|---|
| Lleva dos petos compatibles a la mochila, uno renombrado. Sostén Égida I, agáchate y toca piedra. | El botón identifica primero cada peto con su nombre en el idioma del cliente y su ranura. El nombre personalizado distingue piezas del mismo tipo. | No probado |
| Cierra el formulario, vuelve a abrirlo y toca solo el peto renombrado. | Cerrar conserva el saldo. El chat identifica la pieza y su ranura tras la aplicación. Solo la pieza elegida recibe Égida I. Se consumen un libro y 5 niveles. | No probado |

**Resultado previo comunicado por el jugador [ind].** En el yunque vanilla pudo renombrar las muestras y combinarlas con otros encantamientos. No especificó dispositivo, piezas ni encantamientos concretos.

**Cofres.** El altar y las dos cámaras ocultas siguen usando la lista personal con iconos, cantidades y retirada por pila o de todo el botín. Se retiró el ensayo de cofres físicos y su botón. La migración solo atiende las asignaciones antiguas registradas. Si una conserva contenido, el dueño puede vaciarla. Los cofres de prueba vacíos sobre su pedestal se retiran al cargar la zona y alejarse los jugadores. Las tablas e interfaz coinciden con la 0.1.109.

**Evidencia técnica.** En BDS estable se aplicaron libros a ocho piezas personales de Luz, Oscuridad, Geoda y Quitina y se comprobó que todas exponen la clave de traducción del pack. Se conservó Protección IV, nombre, desgaste, descripción traducible y una propiedad ajena. La prueba del formulario con dos petos verificó el orden del nombre y la identificación tras el cobro. Queda por ver la legibilidad en el dispositivo del jugador. [Prueba BDS](../../evidencias/0.1.112/libros_bds.log) · [801 pruebas automáticas](../../evidencias/0.1.112/pruebas_node.log)


## Resultado en armadura propia

**Pasa [ind] según el jugador.** «Si funciona correctamente todo con las armaduras, con nombre diferente, con desgaste y otros encantamientosen la armadura». No indicó dispositivo, modelos concretos ni una medición independiente de XP. El resultado corresponde al equipo probado en cliente.

**Petición visual.** El sombreado animado vanilla se denomina *glint*. En la versión estable usada por Venue, `minecraft:glint` es un booleano de la definición del ítem. `ItemStack` permite escribir lore y propiedades dinámicas, pero no sobrescribir ese componente por pieza. En 0.1.112, Sifón, Impulso y Égida se guardan como rangos de Warland. El encantamiento vanilla de una pieza conserva su presentación nativa. [Definición oficial de glint](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_glint?view=minecraft-bedrock-stable) · [API estable de ItemStack](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/itemstack?view=minecraft-bedrock-stable)

**Propuesta de ensayo.** Comparar una pieza de Venue normal y otra con brillo en una copia, viendo el inventario y la armadura vestida. Una variante con otro identificador exige comprobar preservación de datos y reconocimiento por conjuntos, encantamientos y reparación. El usuario descartó este ensayo al corregir las mejoras de nivel en 0.1.113.
