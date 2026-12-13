# Prueba de protección de cancha y objetos deportivos

El guion histórico recoge la validación de acceso por inventario y porterías. Para probar rotura y colocación en los dos estadios instalados desde la 1.10.43, usa la matriz del recinto. [Pruebas de edición del estadio](REVISION_ESTADIO_1.10.43.md#pruebas-antes-de-publicar)

Usa **Warland Sports 1.10.31** con ambos paquetes activos en un mundo de prueba, con una cancha construida y registrada. Registra dispositivo, versión de Minecraft y resultado. Haz las pruebas con TNT en un mundo de ensayo: las explosiones pueden afectar al terreno exterior.

1. Pon TNT fuera de la cancha, cerca del césped y después de una portería; aléjate y enciéndela. Comprueba que las baldosas y los bloques de la portería permanecen. Observa también que una explosión suficientemente lejos de la cancha sigue funcionando normalmente.
2. Con el inventario vacío o solo con botas, guantes, balón, disco y los menús de Warland, entra y prueba ambos deportes. Con un objeto ajeno —por ejemplo piedra o caña— en la barra, otra ranura, la mano secundaria o una pieza de armadura, intenta entrar. Debes aparecer fuera con todos tus objetos intactos y recibir un aviso. Repite desde distintos lados y comprueba que no te lleva a una pared o un vacío.
3. Entra con objetos permitidos. Haz que otro jugador, o un dispensador preparado fuera, deje caer un objeto no permitido dentro y recógelo: deberías salir conservando todo. Prueba también guardar y volver a entrar o aparecer dentro llevando el objeto. Si no se encuentra una salida segura, anota si aparece el aviso y si conserva el inventario.
4. Con arco y flechas, dispara desde fuera hacia un balón quieto y otro en movimiento, y hacia el disco en vuelo y caído. Comprueba si conservan una trayectoria normal y si aparecen errores. Repite con un disparo que tenga empuje. Prueba también un lanzamiento normal sin flechas para comparar.
5. Desde fuera, usa una caña cerca del balón y del disco, tanto en vuelo como caído; repite al recoger la caña. El anzuelo cercano puede desaparecer, pero la caña debe permanecer en tu inventario. Comprueba si el disco deja de subir indefinidamente y si después puede recogerse.
6. Comprueba en una zona alejada de la cancha que tus objetos se pueden usar normalmente. Anota cualquier efecto en el rendimiento, las reglas deportivas o las herramientas de prueba. Si tienes dos canchas cercanas, comprueba que ninguna salida te mete en la otra.

El teletransporte depende de que el inventario esté disponible y haya una salida cargada y segura; de lo contrario reintenta sin tocar los objetos. La defensa ante proyectiles depende de los eventos y consultas del motor y necesita estas pruebas reales. El vestidor todavía no está implementado.

Resultado: [x] Pasa [ ] Falla · Minecraft: 1.26.62 · dispositivo: pc y movil · observaciones por paso: En la cancha el cristal de la porteria se puede romper con la mano y con la tnt · vídeo: ____

**Feedback del usuario:** La tnt ya no explota la cancha, solo el cristal de las porterias, no se puede entrar si tienes items no permitidos, esa seguridad esta super buena, probamos tirando items desde arriba, y entrando, pero nos hacia tp, probe a subir al cielo, salirme del server volver a entrar para caer adentro con objetos y tambien me saco. La pelota y el frisbee quedaron super bien, ya no le afectan ni las cañas ni los frisbee, todo funciona correctamente

## Revisión del cristal en 1.10.32

Usa la versión actualizada en un mundo de prueba, con las dos porterías completas y la cancha registrada. Si ya falta cristal, reconstruye la cancha de prueba antes de comenzar.

1. Sin la etiqueta de editor `warland_field_editor`, intenta romper con la mano los cristales de la parte trasera de **ambas porterías**, incluyendo extremos y partes altas. Comprueba también los marcos. Deben permanecer intactos.
2. Desde fuera de la cancha, coloca y enciende TNT junto a la parte trasera de cada portería. Comprueba cristal, marcos y césped; revisa que el acceso con objetos prohibidos continúe expulsando sin quitar nada.
3. Si en la prueba anterior no probaste flechas, dispara desde fuera al balón y al disco y anota qué ocurre. Comprueba el caso de flecha con empuje si está disponible.

Resultado de la revisión 1.10.32: [x] Pasa [ ] Falla · Minecraft: 1.26.62 · dispositivo: movil y pc · observaciones: ____ · vídeo: ____

**Feedback del usuario:** Ya no se rompe el crista y funciona correctamente, lo de las flechas y la caña ya esta bien no le afectan y es entretenido


## TNT junto al estadio · regresión observada en 1.10.44

El usuario informó que una TNT encendida en una posición permitida junto a la valla destruía el estadio. El filtro de rotura manual reconocía todo el recinto; el de explosiones solo consultaba las baldosas deportivas y el volumen de la cancha y las porterías.

Se reprodujo en Bedrock 1.26.62.1 con el addon publicado y una copia aislada del mundo de pruebas. En el estadio de centro (218, 139, 420), la TNT a un bloque de la valla este rompió 28 bloques dentro del recinto, incluidas barras. Una segunda TNT junto al foco sureste rompió seis bloques dentro, entre ellos linternas marinas y andesita pulida. En ambas detonaciones desapareció también una lana de control situada por fuera.

Para comparar versiones, preparar dos copias del mismo mundo. Colocar la primera TNT en (255, 140, 420) y la segunda en (255, 147, 442), sobre un soporte temporal exterior a la altura del foco. Registrar los bloques y sus estados antes de encenderlas y después de detonar. Comprobar la valla, la base, los focos y un bloque frágil exterior que reciba el mismo impacto. La prueba exige observar la detonación y verificar el terreno después de ella. Repetir desde debajo y por encima del recinto, tras reiniciar y en la segunda instalación. Realizar los ensayos destructivos en copias.

**Resultado de la 1.10.45.** Repetidas las detonaciones en las mismas coordenadas sobre otra copia del mismo mundo. El motor notificó las tres explosiones. Ningún bloque medido cambió junto a la valla ni al foco, incluida la lana exterior. En (265, 149, 393), fuera del alcance del recinto, desaparecieron los dos bloques de control. En un ensayo adicional con ambos centros también pasaron la detonación lateral, superior, inferior y con valla ausente. En una dimensión sin estadio el control lejano rompió bloques normalmente.
