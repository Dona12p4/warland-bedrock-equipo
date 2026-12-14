# Cráteres del Umbral y fauna · 0.8.88

## Acceso y generación

Dentro del Umbral, el operador puede ir a **Administración → El Umbral → Explorar biomas → Cuevas del Vacío**. Allí puede elegir Jardín de Esporas, Bóveda de Nácar o Pozas de Fulgor. Hay cuevas desde la primera semana. El calendario afecta al desbloqueo de la veta de Corona.

Cada región ocupa 144 × 144 bloques, incluidos los bordes y el acceso. Los centros posibles distan al menos 432 bloques. Hay una sola familia de recursos por región. La entrada, el borde y la depresión central se enlazan con pasos y descansos. La forma del borde, las cornisas, las raíces y las agujas cambian con el terreno. La Bóveda reserva la percha de la Regente y deja libre el vuelo sobre el lecho de la veta. El Jardín guarda tres puntos de madera maciza para los Pescadores. Las Pozas usan canales curvos, basalto y fulgor. La bajada por debajo de Y 22 se permite con la generación confirmada y roca madre debajo.

El generador reserva una región nueva solo si no pisa terreno marcado como explorado. En mapas que conserven cuevas de 48 bloques se reconocen los circuitos previos. Si se visita la beta reiniciada, la generación se realiza al explorar. La instalación del complemento por sí sola no reinicia chunks.

## Encuentros

En Aventura y Supervivencia, el Pescador detecta a alguien cerca, lo mira y ruge durante 20 ticks. Salta en nueve ticks hacia la posición que tenía la cabeza al despegar. Hay margen para esquivarlo antes del contacto. Si se engancha, sigue la cabeza y aplica dos puntos de daño base por segundo. La barra de acción cuenta los ataques válidos. Hay que golpear 20 veces, con medio punto de daño por golpe al Pescador y un mínimo de uno de salud mientras está sujeto. El jugador afectado puede atacar al aire. Un aliado debe golpear directamente al Pescador. La señal de balanceo y el daño directo comparten un filtro de tres ticks para evitar duplicados. La minería y el uso de objetos no son acciones de liberación.

El Mordebrote oculta ojos y dos hileras de dientes. La flor conserva el tallo, la corola, los labios, seis pétalos y las raíces. En la Bóveda, la Regente tiene 180 de salud, muestra una barra al despertar y enlaza ataques mientras el combate permanezca activo. El Cascajo es neutral y la Voltaica requiere contacto con agua. Las demás especies y las correcciones de la Bitácora se describen en ESTUDIO-0883.md. Las dimensiones y la conducta del Pescador y del Mordebrote de este documento sustituyen las cifras y poses anteriores.

## Comprobaciones

- El muestreo determinista de 179 regiones comprobó 183 perchas, las cuatro orientaciones y 271.152 posiciones de paso. El desnivel medio del suelo fue de 34 bloques. La altura libre máxima estimada de cada sala antes de decorar osciló entre 42 y 53 bloques.
- El ensayo de cuevas sobre una réplica cerrada del reinicio ejecutó las acciones con un jugador simulado. El ensayo de golpes dejó al Pescador con 30,5 de salud tras el ataque 19 y con 30 tras el 20. La prueba de golpes al aire, ayuda de otro jugador y desconexión usa eventos simulados de Node. Queda pendiente observar los controles de un cliente físico.
- El generador se comprueba con node tools/cavern-check.mjs y la forja con node tests/forge.mjs. Las pruebas de lógica se ejecutan con node --test tests/*.test.mjs tests/visitas_visual.mjs tests/radiant_shower.mjs y python -m unittest discover -s tests. Se comprueba el inventario de módulos con python tools/team.py check.
- La revisión gráfica de los visores es una representación fuera de Minecraft. El estudio se encuentra en outputs/crateres-085/Estudio.html de la raíz de trabajo. Contiene los vídeos, ambos visores y proyectos de Blockbench. Los dos salones y las cuatro máquinas siguen como propuestas externas al mundo. Los modelos tienen un ciclo de exhibición de 4,6 segundos. Los puntos de la demostración no afectan a los saldos.
- La base instalada anterior era la 0.8.86. La propuesta independiente de estrellas 0.8.87 queda aparte. La información del reinicio y las pruebas de la entrega está en outputs/umbral-crateres-0888-20261214. Nunca repetir un reinicio histórico sobre partidas posteriores.
