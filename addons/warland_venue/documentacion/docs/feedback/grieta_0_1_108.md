# 0.1.108 · Encantamientos de Warland en el yunque

**Por validar [ind] [multi].** La copia experimental del cofre está suspendida por decisión del jugador. La entrega pública usa la API estable y conserva la lista de botín personal de la 0.1.107. Los libros Warland de nivel I que ya salieron del altar sirven para esta versión.

## Usar el yunque

Lleva el libro y la pieza en la mochila. Si llevas puesta la armadura, desequípala. Usa un yunque vanilla de pie. El botón de cada trabajo identifica la pieza y el precio en niveles; tocarlo realiza el trabajo. Con la mano vacía y agachado puedes seguir usando la ventana habitual de Minecraft. El jugador puede cancelar antes de elegir.

| Trabajo | Material | Coste |
|---|---|---:|
| Aplicar nivel I | Libro I y pieza compatible | 5 niveles |
| Fusionar dos libros iguales | Dos copias del mismo libro I | 6 niveles |
| Aplicar nivel II a una pieza nueva o con nivel I | Libro II y pieza compatible | 10 niveles |
| Reparar al 100 % | Una pieza dañada de la forja de Venue y un Núcleo de Reparación Astral | 1 núcleo, 0 niveles |

La aplicación conserva el nombre de la pieza, el desgaste, el texto previo y los encantamientos vanilla. La reserva vuelve a comprobar las ranuras y la experiencia antes de cobrar. Los libros con datos adicionales que se perderían en la fusión quedan fuera de las ofertas.

| Encantamiento | Equipo | Efecto |
|---|---|---|
| Sifón Astral I / II | Espadas, hachas y arcos vanilla; las seis armas de la forja de Venue | Al conseguir una baja válida, recuperas 1 / 2 PV. Recarga de 4 s. |
| Impulso Cinético I / II | Botas vanilla y de Venue | Esprinta desde el suelo y salta. Usa el impulso vanilla calibrado para 2,5 / 3,5 bloques y amortigua la altura ganada. Recarga de 5 s. |
| Égida de Contraataque I / II | Pecheras vanilla y de Venue | Cuatro impactos cargan la pieza. El quinto libera una onda de 3 bloques que empuja, causa 2 / 3 PV de retorno y otorga Absorción I durante 4 / 6 s. Recarga de 10 s. |

## Una pasada individual

Un operador puede usar `/warland_venue:libros_prueba` con siete ranuras libres para recibir dos libros I de cada tipo y un núcleo. Para probar las tres habilidades y una fusión en supervivencia bastan **26 niveles iniciales**, una espada o un arco, unas botas y una pechera. Se puede usar `/xp 26L @s` en el servidor de pruebas.

| Orden | Acción | Qué observar | Resultado del jugador |
|---:|---|---|---|
| 1 | Fusiona los dos Sifón I y aplica Sifón II a una espada con nombre y un encantamiento vanilla. | Cobra 6 y luego 10 niveles. La pieza conserva su nombre y encantamiento. | No probado |
| 2 | Con salud reducida, remata a un zombi con la espada. | Recuperas un corazón con nivel II. Una baja inmediata durante la recarga no vuelve a curar. | No probado |
| 3 | Aplica Impulso I a las botas y Égida I a la pechera. Equípalas, esprinta y salta; después recibe cinco impactos de un enemigo. | 5 niveles por aplicación. Salto potenciado. En el cuarto impacto suena la carga; en el quinto llega la onda y aparece absorción. | No probado |
| 4 | Toca el yunque con el núcleo y una pieza dañada de Venue en la mochila. | Retira un núcleo; la durabilidad queda completa y la experiencia se conserva. | No probado |

Para informar del resultado, indica dispositivo, armadura/arma usada y el aviso exacto si un trabajo queda pendiente.

## Comprobaciones técnicas

BDS 1.26.70.3 registró la interacción con el yunque y los pagos de 5, 6 y 10 niveles. La elección visual del botón se simuló. La espada de ensayo conservó «Sol de prueba», Filo IV, 55 puntos de desgaste, su propiedad personalizada y su línea de descripción. Agacharse permitió la interacción ordinaria. Siete interrupciones controladas del yunque se recuperaron con un solo cobro y una sola entrega. [Yunque](../../evidencias/0.1.108/yunque_bds.log) · [Recuperación](../../evidencias/0.1.108/yunque_recuperacion_bds.log).

Las pruebas incluyen bajas con arma, intercambio del arco antes del impacto, carga por pechera, retorno a un atacante y salto vanilla con las botas. El diseño sigue pendiente de confirmación visual con una cuenta real. [Combate](../../evidencias/0.1.108/combate_bds.log) · [Salto](../../evidencias/0.1.108/salto_bds.log).

Pasaron 796 pruebas automáticas. El paquete estable conserva el mismo script de la ventana de cofres que el 0.1.107. [Pruebas](../../evidencias/0.1.108/pruebas_node.log) · [Botín](../../evidencias/0.1.108/cofre_bds.log).
