# Venue 0.1.149 · revisión de experiencia

13 de diciembre de 2026 · Propuestas para decisión del usuario. Sin cambios en el juego ni en el servidor.

Hydrogen revisó los iconos, las animaciones, el audio y los efectos sobre una copia de los recursos. Codex revisó las cámaras, los controles, la barra de acción y los menús. Contrasté sus observaciones con el código de la 0.1.149 y grabaciones anteriores. Las pruebas de cliente de esta revisión quedan en **No probado**.

## Primero, que el jugador pueda decidir y reaccionar

| Prioridad | Hallazgo y evidencia | Cambio propuesto |
|---|---|---|
| 1 · Recuperar la cámara | El meteorito incluye a jugadores vivos de todo el Overworld. Si falla el retorno, Venue recomienda `/warland_venue:camara`. El comando exige permisos de operador. [Aviso](../../addon/src/config/Messages.ts#L58) · [Registro](../../addon/src/main.ts#L42) · [Permisos](../../addon/src/bedrock/Permissions.ts#L6) | Conservar la entrada automática. Permitir que un miembro abandone únicamente su propia toma de Venue. Si no existe una toma propia, dejar la cámara intacta. Dar acceso desde una opción táctil y mostrar una sola pista breve. |
| 2 · Evitar dos acciones con un gesto | Agacharse con el tótem secundario reserva los 18 s de recarga al empezar. El mismo gesto sirve para reparar el núcleo o volver por la plataforma. Los tres flujos se evalúan por separado. El consumo accidental está por reproducir. [Rugido](../../addon/src/bedrock/PrimordialTotem.ts#L24) · [Gesto](../../addon/src/bedrock/PrimordialTotem.ts#L101) · [Núcleo](../../addon/src/bedrock/RiftWave.ts#L190) · [Salida](../../addon/src/bedrock/VoidRift.ts#L530) | Dar prioridad a la reparación o salida cuando se cumplan sus condiciones. Reservar el Rugido al recibir una nueva pulsación fuera de esa interacción. Conservar «Usar» en la mano principal. |
| 3 · Leer dónde esquivar | El Gorila comprueba el contacto de la Carga a lo largo del recorrido, pero avisa con un círculo al final. El Salto también usa un círculo y ambos comparten rugido. [Daño y avisos](../../addon/src/bedrock/Gorilla.ts#L96) · [Inicio](../../addon/src/bedrock/Gorilla.ts#L228) · [Forma del contacto](../../addon/src/core/Gorilla.ts#L35) | Marcar la Carga con dos rastros de hojas que delimiten el camino, el Salto con un anillo que se cierre y el Manotazo con polvo en arco frontal. Recortar los rastros ante obstáculos. Dar al Gorila una señal grave propia, distinguible del tótem. Conservar daño, tiempos y alcance. |
| 4 · Leer la defensa | El núcleo, el tiempo de regreso, el tótem y el equipo escriben en la misma barra. La pérdida de un mensaje concreto depende del momento. [Oleada](../../addon/src/bedrock/RiftWave.ts#L294) · [Regreso](../../addon/src/bedrock/VoidRift.ts#L542) · [Equipo](../../addon/src/bedrock/ColossusGear.ts#L364) · [Tótem](../../addon/src/bedrock/PrimordialTotem.ts#L112) | Componer una sola línea por jugador. Priorizar evacuación, vida y reparación del núcleo, resultado de habilidad y finalmente recargas. Mostrar «Rugido listo» una vez al recuperarlo. Evitar reescribir mensajes idénticos. |

## Cámaras y accesibilidad

La [costa](../../addon/src/bedrock/CoastalCamera.ts#L14) reconoce otras tres cámaras y deja salir al agacharse. El [meteorito](../../addon/src/bedrock/Presentation.ts#L317) excluye la costa al comenzar. La consulta compartida [hasOwnedCamera](../../addon/src/bedrock/Presentation.ts#L33) omite las marcas del [Heraldo](../../addon/src/bedrock/VoidRift.ts#L146) y de [Quitina](../../addon/src/bedrock/ColossusGear.ts#L167). Hay riesgo de solapamiento si coinciden. Falta reproducirlo.

Propongo registrar por jugador qué escena controla su vista, con vencimiento y reintento al salir. Una devolución tardía solo podría cerrar la escena que la pidió. Como preferencia opcional, «Movimiento reducido» conservaría el anuncio y el sonido del meteorito y evitaría la sacudida. Mantendría la cobertura global aprobada.

En `buho.mp4` (00:03,6–00:07,3) se distingue la ladera durante el planeo. El vídeo es anterior al ajuste de la [0.1.140](../pruebas/vista_cefiros_0_1_140.md). El temblor comunicado sigue pendiente. Si se retoma, comparar el mismo cruce y la misma ráfaga en ambas perspectivas, anotando dispositivo y latencia. Esa grabación no permite atribuir el problema a la animación de las alas.

## Texturas, efectos y animación

- **Tótem.** El [Rugido](../../addon/src/bedrock/PrimordialTotem.ts#L54) programa 3 frentes × 5 distancias × 9 direcciones. Cada [emisor](../../addon/resource_packs/particles/totem_roar.json#L15) pide 3 partículas. Son 135 emisiones y hasta 405 partículas por uso, distribuidas en el tiempo. Probar 2 frentes × 4 distancias × 7 direcciones, con extremos más visibles y alcance final de 8 bloques. Serían 56 emisiones y hasta 168 partículas, un 59 % menos. El ahorro en fotogramas queda por medir. Mantener el icono actual en ambas manos hasta ver la grabación de esta versión.
- **Luz y Oscuridad.** En los [iconos](../../addon/resource_packs/textures/items) las máscaras de los píxeles visibles coinciden entre ramas en casco, botas y lingote cocinado. Probar una muesca lateral en Oscuridad y un remate central en Luz, conservando las paletas y el tamaño. Revisar antes en una barra de inventario a escala real.
- **Heraldo.** Los [tres clips](../../addon/resource_packs/animations/rift_herald.animation.json) ya disparan sonido y partículas a 2,1 / 1,4 / 1,1 s, coincidiendo a 20 ticks/s con los [contactos 42 / 28 / 22](../../addon/src/core/HeraldDuel.ts#L17). Evitar duplicarlos por script. Solo si se percibe un salto al volver a guardia, probar una mezcla de 0,08 s como la [marcha](../../addon/resource_packs/animation_controllers/rift_herald.json).
- **Meteorito.** Mantener el sonido global. La [mezcla](../../addon/src/bedrock/Presentation.ts#L217) ya atenúa por distancia y sitúa el sonido junto a la cámara durante la toma. Si faltara orientación espacial, probar una capa local muy breve al aterrizar para quienes estén cerca.
- **Recursos de animación.** Conté 12 pistas constantes con 1.272 claves repetidas en [Geoda](../../addon/resource_packs/animations/geode_colossus.animation.json) y 10 con 600 en la [capa](../../addon/resource_packs/animations/zephyr_cloak.animation.json). Se contó cada valor posterior al primero en pistas con todas las muestras idénticas. Antes de simplificarlas en el generador hay que comparar poses, duración y transiciones. El recuento indica redundancia de datos, no una caída de rendimiento demostrada.

## Libros y comercio

- En `bestiario.mp4` (01:11,4) la página de Geoda termina en «Obsérvalo en su…». Es una grabación previa. La [etiqueta actual](../../addon/resource_packs/ui/server_form.json#L340) conserva un espacio de 111 × 79 y la [pista](../../addon/src/core/JournalPages.ts#L36) sigue completa en origen. Probar «Míralo actuar de cerca» y reservar una línea para la pista. Si la nota descubierta no cabe, permitir abrirla en la misma hoja. Mantener los dibujos y el descubrimiento sin adelantar ataques.
- En el mismo vídeo (00:42,9) la Agenda dice «Entre asaltos». El [texto actual](../../addon/src/core/JournalPages.ts#L8) coincide. El [periodo de preparación](../../addon/src/bedrock/RiftWave.ts#L242) retorna antes de la reparación manual. Propuesta de texto para la Grieta — «Durante la defensa, agáchate junto al cristal dañado para repararlo».
- En `agenda.mp4` (00:50–01:03) se distingue la estructura de ilustración a la izquierda y objetivo a la derecha. Conservarla. En el [Herrero](../../addon/src/bedrock/Forge.ts#L110), probar nombres largos en móvil y avisar cuando se agoten los reintentos de apertura. Mantener visibles el coste y la diferencia entre dos piezas similares.

## Comprobaciones que se pueden aprovechar en una sesión

| Escena | Qué observar en la versión actual | Estado |
|---|---|---|
| Grieta con tótem secundario listo | Agacharse para reparar y observar si aparece la recarga del Rugido o desaparece la vida del núcleo. | No probado |
| Gorila de noche | Identificar Carga y Salto antes de recibir el impacto, también con el sonido desactivado. | No probado |
| Meteorito con un miembro | Comprobar el retorno de la vista, el aviso y el acceso al comando. Si coincide otra toma, anotar cuál comenzó antes. | No probado |
| Bestiario a escala grande | Leer hasta el final las páginas de Geoda y Gorila, con y sin nota descubierta. | No probado |

Registrar dispositivo, versión, contexto cercano y texto exacto. Resultados posibles — Pasa / Falla / Rechazo conservador / No probado.
