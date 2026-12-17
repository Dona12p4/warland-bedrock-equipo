# Calidad "juego": imagen, vídeo y comparación con grabaciones · diseño

16 de diciembre de 2026 · base `warland-api` 575d649. Enfoque y diseño aprobados en conversación; revisado por un constructor (§12). Pendiente de que el usuario lea el documento.

## 1. Intención y por qué

Lo que más desgasta al usuario es entrar al juego para comprobar que modelos, texturas y animaciones de mobs, jugador y objetos se ven bien y que el sonido va sincronizado. El reproductor de animaciones (planes 1 a 3) ya calcula poses, controladores, latencias y scripts reales, pero dibuja con una luz fija por cara, sobre fondo vacío y solo en PNG sueltos: no se parece a lo que se ve en el juego y no hay vídeo con sonido.

Este proyecto hace que la imagen se parezca a los **gráficos clásicos** de Bedrock (el usuario no usa Vibrant Visuals), saca **vídeo con sonido** y permite **comparar lado a lado** con una grabación real del juego. Es para desarrolladores y el equipo, y sirve para cualquier addon: Warland, del equipo o de terceros.

## 2. Estado actual medido

- **Rasterizador** (`tools/simulador/dibujo/rasterizador.js`):
  - Tamaño hasta 4096 px (`MAX_LADO`). Por defecto 256.
  - Sombreado fijo por cara: arriba 1,0, norte/sur 0,8, este/oeste 0,6, abajo 0,5. Lo declara como supuesto.
  - Materiales: opaco, recorte (`alphatest`), mezcla (`alphablend`), emisivo y brillo de encantamiento. El encantamiento es una mezcla fija al porcentaje `ALFA_GLINT` y no se mueve.
  - Fondo: un RGBA plano.
- **CLI y página:** `npm run animar` saca PNG por fotograma. La página reproduce el audio OGG en el navegador con la línea de tiempo.
- **Partículas:** no se dibujan.
- **Grabaciones del usuario:** van a `warland_api/evidencias/`, una carpeta ignorada por git.
- **Herramientas del sistema:** el equipo del usuario tiene `ffmpeg` y `ffprobe` en `/usr/bin`, y 8 GB de RAM.

## 3. Objetivos, no objetivos y antiobjetivos

**Objetivos**
- Perfil de dibujo **"juego"**, elegible, que se acerque a los gráficos clásicos:
  - resolución alta;
  - luz direccional de entidad más luz ambiente;
  - nivel de luz del sitio (día, noche, cueva o un número de 0 a 15);
  - niebla por distancia;
  - fondo de cielo con suelo;
  - brillo de encantamiento animado.
- **Vídeo** MP4 (H.264 + AAC) de una animación o escenario: fotogramas al fps elegido y los sonidos del addon mezclados en su tiempo, con las latencias del escenario.
- **Comparación** lado a lado con una grabación del juego, alineada por el primer sonido (con corrección manual), en vídeo y en una lámina de fotogramas emparejados.
- **Partículas básicas** de los packs: emisores sencillos dibujados como cuadros orientados a la cámara. Lo que no se sepa dibujar sale como aviso.
- Todo desde la CLI y para agentes. El botón de la página llega cuando se una Warland Studio.

**No objetivos**
- Vibrant Visuals (PBR, reflejos, sombras proyectadas).
- Iluminación del mundo bloque a bloque.
- Sombras que la entidad proyecta en el suelo, salvo la mancha redonda clásica, que sí entra.
- Dibujar bloques del mundo más allá del suelo plano.
- Molang completo de partículas, colisiones de partículas y eventos de partículas.

**Antiobjetivos**
- **Parecer validación de Bedrock.** El resultado siempre dice que es una aproximación.
- **Aproximar sin decirlo.** Cada aproximación sale como supuesto o aviso en la traza, en `DIFERENCIAS.md` y en la página.
- **Copiar material de Mojang al repositorio.** Las texturas vanilla (cielo, hierba, partículas) solo se leen en memoria desde el cliente instalado. Sin el cliente se usan colores planos y sale un aviso.
- **Reventar la memoria.** El vídeo se compone en flujo: los fotogramas van a `ffmpeg` uno a uno, sin guardar todos en memoria.

## 4. Restricciones

- Los archivos isomórficos (`dibujo/*.js`, `animacion/*.js`, `mc/*.js`) no usan `node:*`. El vídeo, la comparación y `ffmpeg` van en `.mjs`.
- Se invoca el binario `ffmpeg` del sistema, sin dependencia npm. Si no está, la CLI da un error claro y los PNG siguen saliendo.
- Rutas:
  - las grabaciones se leen en solo lectura;
  - las salidas van solo a `--salida` o a una carpeta de trabajo;
  - nunca se escribe en `evidencias/` sin que se pida.
- Sin nombres de addons en el código del producto. Los addons reales solo aparecen en pruebas condicionadas, que se omiten con `AVISO` si falta `WARLAND_EXTERNAL_ROOT`.
- Determinista:
  - la misma entrada da los mismos fotogramas byte a byte;
  - el vídeo se comprueba por los fotogramas y la pista de audio decodificada, no por el hash del MP4.
- **El perfil por defecto no cambia.** Las trazas y los PNG del Plan 2 y del Plan 3 siguen idénticos sin `--calidad juego`; las pruebas fijadas lo vigilan.
- Mientras Codex trabaja en Warland Studio (`codex/warland-studio`), este proyecto no toca `tools/simulador/web/`. La parte de página queda en una tarea final que empieza cuando Studio esté en master.

## 5. Enfoques

1. **Mejorar el rasterizador por software actual** con un perfil "juego" (elegido).
   - Reutiliza malla, poses, materiales y supuestos.
   - Sigue siendo isomórfico: la página y la CLI dibujan igual.
   - Coste: CPU. A 1024 px y 20 a 30 fps hay que medirlo; se limita con un presupuesto.
2. **Pasar a WebGL en la página y a un navegador sin ventana para la CLI.**
   - Daría luz y niebla por GPU.
   - Pero necesita el navegador para cada vídeo, se duplica el dibujo entre CLI y página, y pesa más en 8 GB.
   - Descartado.
3. **Capturar el juego real automáticamente.**
   - Sería exacto, pero necesita el cliente abierto: justo lo que se quiere evitar.
   - Descartado. La comparación con grabaciones del usuario cubre la verificación.

## 6. Diseño

### 6.1 Perfil de dibujo

`calidad: 'basica' | 'juego'`, en el escenario, en el CLI (`--calidad`) y en la página. `'basica'` es el comportamiento actual, sin cambios. `'juego'` activa:

- **Tamaño:** 1024 px por defecto; `--tam` sigue mandando.
- **Luz de entidad clásica:**
  - dos luces direccionales fijas más luz ambiente, con el modelo `ambiente + difusa × Σ max(0, n·lᵢ)`, recortado a 1;
  - multiplicada por el brillo del **nivel de luz** (`luz: 'dia' | 'noche' | 'cueva' | 0..15`, por defecto `'dia'`) según la curva de brillo clásica.
  - Los materiales emisivos ignoran la luz.
  - Las constantes viven en un único módulo y salen en el supuesto. Se calibran con capturas reales del usuario (§8). Hasta entonces, la traza las marca como **sin calibrar**.
- **Niebla** lineal por distancia a la cámara, con el color del cielo y distancias en el supuesto.
- **Fondo:**
  - degradado de cielo (horizonte a cénit) según `luz`;
  - suelo plano de hierba con la textura vanilla leída en memoria; sin cliente, color plano y aviso;
  - mancha de sombra redonda bajo la entidad;
  - `fondo: 'cielo' | 'transparente' | [r,g,b,a]`.
- **Brillo de encantamiento animado:** la textura de brillo se desplaza en el tiempo. La velocidad es un supuesto.
- **Muestreo:** vecino más cercano, sin suavizado, como en el juego.

### 6.2 Partículas básicas

- Se leen los `particles/*.json` del RP del addon y del vanilla en memoria.
- Se soportan:
  - emisores `instant`, `steady` y `once`;
  - forma punto, esfera o caja;
  - vida;
  - velocidad inicial;
  - aceleración constante;
  - tamaño y color, constantes o con curva lineal;
  - textura con UV fija o flipbook simple;
  - cuadro orientado a la cámara.
- Molang en partículas: solo constantes y `variable.particle_random_*` con la semilla del escenario.
- Lo no soportado (colisión, eventos, curvas complejas, Molang con estado, materiales de partícula raros) sale como aviso con nombre de campo y la partícula se dibuja como pueda o se omite, diciéndolo.
- Disparadores:
  - los efectos de partícula de las animaciones (`particle_effects` en fotogramas clave);
  - los comandos `particle` y `spawnParticle` de los scripts, que hoy son marcas.

**Ampliación decidida por el usuario (2026-12-17).** Un inventario de humo sobre los addons del servidor de pruebas (332 partículas definidas en 12 RP; 118 referenciadas y definidas) mostró que el alcance anterior cubre muy poco: `math.*` aparece en 238 efectos, `variable.particle_age` en 262, `particle_lifetime` en 184, `particle_random_*` en 150, el ternario en 40 y `emitter_*` en 26; hay 75 efectos con `particles_add`, 82 con `particles_alpha` y 175 con `particles_blend`; 20 usan forma disco, 34 emisor `steady` y 59 `particle_motion_parametric`; 74 llevan giro. Por eso el alcance de §6.2 se amplía a:
  - Molang con el evaluador existente (`animacion/molang.js`): `math.*`, ternario, `variable.particle_age`, `particle_lifetime`, `particle_random_1..4`, `emitter_age`, `emitter_lifetime` y `emitter_random_1..4`, con la misma semilla;
  - emisores `instant` y `steady` con `emitter_lifetime_once` (`looping` y `manual` salen como aviso); formas punto, caja, esfera y disco;
  - velocidad inicial, `particle_motion_dynamic`, `particle_motion_parametric` y giro inicial y dinámico;
  - cuadro `lookat_xyz`, `lookat_y` o `rotate_xyz` (los otros modos avisan), flipbook, tinte constante o en gradiente de N paradas y materiales `particles_alpha`, `particles_blend` y `particles_add`.

  Siguen fuera, con aviso por campo: curvas (26 efectos definidos, ninguno referenciado), colisión (18; 8), eventos (2), `emitter_shape_custom` (5, todos referenciados), `entity_aabb`, `query.*` y variables propias de un addon (valen 0 y un aviso nombra la variable). Ningún script usa el comando `/particle`, así que el disparador es solo `spawnParticle` y los `particle_effects` de las animaciones. Con este alcance 267 de las 332 definidas (80 %) y 93 de las 118 referenciadas (79 %) se dibujan sin aviso; con variables ajenas y `query.*` a 0, 89 % y 92 %. El orden de mezcla, el ancla y la semilla de §12.9 no cambian.

### 6.3 Vídeo

- `npm run animar -- <entrada> --video [archivo.mp4] [--fps 30]`.
- Los fotogramas se dibujan en flujo hacia `ffmpeg` (`rawvideo` por stdin).
- **Audio:**
  - cada evento de sonido ya calculado por la línea de tiempo (con su latencia) se coloca con `adelay`;
  - se mezcla con `amix`;
  - el volumen y el tono de `sound_definitions` se aplican cuando el formato lo permite; si no, sale un aviso.
- **Salida:** MP4 H.264 `yuv420p` + AAC, más un JSON compañero con la traza, los supuestos y los avisos.
- **Presupuesto** de tiempo y memoria por vídeo, con un límite de duración y de tamaño configurables. Al superarlo, se corta con aviso.

### 6.4 Comparación con grabación

`npm run animar -- <entrada> --comparar <grabacion.mp4> [--desfase s] [--recorte x,y,w,h]`.

- **Alineación automática:** detecta el inicio del primer sonido en la grabación (energía de audio con `ffmpeg`) y lo alinea con el primer sonido de la simulación. Si no hay sonido, o el usuario pasa `--desfase`, usa eso. El desfase usado sale siempre en el resultado.
- **Salida:**
  - un vídeo lado a lado (simulación | grabación, misma altura, rótulo de tiempo);
  - una lámina PNG con N fotogramas emparejados.
- **El recorte y el escalado** de la grabación son manuales y se apuntan en la salida. Nunca se finge que el encuadre es el mismo.
- No mide parecido con un número. La comparación es para que el usuario y los agentes vean.

### 6.5 Página (tras Warland Studio)

Cuando Studio esté en master, la página tendrá:
- un selector de calidad;
- un botón "Exportar vídeo" que llama a un endpoint local nuevo, con las mismas reglas de seguridad que el de scripts:
  - origen por id de lista fija;
  - Origin/Host, tipo de contenido y tamaño comprobados;
  - una ejecución a la vez;
  - salida a la carpeta de trabajo.

La comparación con grabación queda en la CLI.

## 7. Uso por agentes

Un agente puede generar el vídeo de cualquier mob del equipo con calidad "juego", revisar sus fotogramas y su traza, y compararlo con un vídeo de `evidencias` sin abrir el juego. README "Para agentes" y `DIFERENCIAS.md` explican flags, presupuestos y lo que no se aproxima.

## 8. Escenarios que definen "hecho"

1. **Sin `--calidad juego`, nada cambia:** las trazas y los PNG fijados del Plan 2 y del Plan 3 son idénticos byte a byte.
2. **Mob de fixture sintético con calidad "juego":**
   - un cubo iluminado ve más clara la cara superior que las laterales, y la inferior es la más oscura;
   - con `luz:'noche'`, todo es más oscuro salvo lo emisivo;
   - la niebla oscurece hacia el color del cielo con la distancia;
   - el suelo y la mancha están presentes.
3. **Vídeo de un escenario de fixture con dos sonidos en tiempos conocidos:**
   - `ffprobe` da la duración y los fps esperados;
   - el inicio de cada sonido en la pista decodificada cae a ±1 fotograma de su tiempo con latencia;
   - los fotogramas extraídos coinciden con los PNG del mismo escenario.
4. **Comparación con una grabación sintética** (vídeo generado en la prueba con un pitido en 1,25 s): el desfase detectado da 1,25 s ± 1 fotograma, y la salida lado a lado tiene la duración y el tamaño esperados.
5. **Partículas:**
   - un emisor de fixture `steady` produce la cantidad de cuadros esperada por tick;
   - un campo no soportado produce su aviso con nombre.
6. **Condicionado (addons reales):**
   - vídeo de la salida del coloso con su sonido;
   - comparación con un vídeo del usuario en `evidencias` si existe; si no existe, `AVISO` y se omite.
   - Calibración: con dos o tres capturas del usuario de un mob de día y de noche se ajustan las constantes de luz, y la traza deja de marcarlas "sin calibrar". Pedir esas capturas es parte de la entrega.
7. Memoria: el vídeo de 10 s a 1024 px y 30 fps no supera un tope medido y documentado del proceso Node, por debajo de 600 MB.

## 9. Fases y planes

- **Plan A:**
  - perfil "juego" (luz, nivel de luz, niebla, cielo, suelo, mancha, encantamiento animado, 1024 px);
  - vídeo con sonido;
  - comparación con grabación.
- **Plan B:** partículas básicas, sobre el perfil del Plan A.
- **Tarea de página:** cuando Warland Studio esté en master, va al final del plan que esté en curso o como plan corto propio.

## 10. Riesgos

- **Rendimiento por software a 1024 px.** Se mitiga midiendo pronto y con el presupuesto. Si no da, el valor por defecto baja a 768 y se dice.
- **Las constantes de luz no se publican.** Se mitiga calibrando con capturas del usuario y marcando "sin calibrar" mientras tanto.
- **`ffmpeg` falta en otro equipo del equipo.** Se mitiga con un error claro; las imágenes siguen funcionando.
- **Las partículas de los addons usan Molang avanzado.** Se mitiga con avisos por campo y midiendo qué falta con un inventario de humo sobre los RP del servidor de pruebas, como se hizo con los scripts.

## 11. Lo que decide quien construya

- La forma exacta de las curvas de niebla y de cielo dentro de lo declarado.
- Cómo se reparte el código en módulos.
- El formato interno del flujo a `ffmpeg`.
- Los nombres de flags secundarios.
- El número de fotogramas de la lámina.

## 12. Decisiones tras la revisión del constructor

**Respondido por el proyecto**
- **Cámara.** Ya existe y es en perspectiva, con UV corregidas por perspectiva (`dibujo/rasterizador.js`). El campo de visión es configurable (40° por defecto) y el encuadre automático se hace por el radio de la entidad, así que vale igual para un coloso que para un mob pequeño. La niebla y el suelo usan esa misma cámara.
- **Cliente vanilla.** `render/cliente_vanilla.mjs`, función `localizarCliente`, lo busca en BedrockOnLinux o en `WARLAND_BEDROCK_VERSION_DIR`. En este equipo está instalado. Sin cliente se usan colores planos con aviso, y las pruebas sin condición cubren ese camino.
- **Sonidos.** `animacion/paquete.mjs` ya resuelve `sound_definitions` y la duración real de cada `.ogg`. La traza del cliente elige hoy siempre la primera variante de la definición; el vídeo usa la misma, que queda anotada como supuesto. Elegir la variante por `semilla_random` es una mejora posterior.
- **Coloso.** La prueba condicionada `tests/sim_script_real.test.js` ya lo ejecuta con `WARLAND_EXTERNAL_ROOT`. El vídeo condicionado reutiliza ese escenario.

**Decisiones del orquestador**
1. **Luz.** Se parte de los valores clásicos de luz de entidad: dos luces direccionales simétricas, con ambiente 0,4 y difusa 0,6. El brillo por nivel de luz sigue la curva clásica `b/(4−3b)` con `b = nivel/15`. Todo vive en un solo módulo y la traza lo marca "sin calibrar" hasta que se calibre.
2. **Escena.**
   - El horizonte va a la altura de los pies de la entidad.
   - El suelo es un disco de 8 radios de la entidad, con la textura `grass_top` teñida con el verde de llanura. Se teñiría con el color del bioma, pero en el simulador no hay bioma; se anota como supuesto.
   - La niebla empieza en 4 radios y termina en 8.
   - `fondo:'cielo'` (por defecto en el perfil juego) dibuja cielo, suelo y mancha. `fondo:'transparente'` o un color dibujan solo la entidad y la mancha.
   - En el perfil `basica` nada de esto cambia.
3. **Encantamiento.** La animación usa el mismo reloj de la línea de tiempo; un PNG suelto usa t = 0. En `basica` no se anima.
4. **Audio.**
   - Mezcla estéreo a 48 kHz y sin posición 3D (se anota como supuesto).
   - Un sonido sin archivo genera un aviso y se omite.
   - El arranque de cada sonido se mide sobre la pista decodificada, descontando el silencio inicial propio del `.ogg`, que también se anota.
5. **Duración del vídeo.**
   - Dura lo que dura el escenario. Si no hay escenario, la duración del clip más 1 s para la cola del sonido.
   - Sin bucle, salvo que se pida `--bucles N`.
   - Por defecto, como máximo 60 s y 1080 px de lado. Al pasarse, se corta con un aviso: se recortan la imagen y el audio, nunca se da un error en silencio.
6. **CLI.**
   - `--video` escribe el MP4 y su JSON, no los PNG; `--png` los añade.
   - `--comparar` implica `--video`.
   - `--calidad juego` es necesario para la luz, la niebla y el cielo; sin ese flag las salidas no cambian.
7. **Comparación con grabación.**
   - El inicio del sonido se detecta con un salto de energía sobre el ruido de fondo medido en el primer medio segundo.
   - El "primer sonido" de la simulación es el primero que oye el jugador observado, con la latencia ya aplicada.
   - La grabación se escala a la misma altura sin deformarla, con bandas si hace falta.
   - El vídeo lado a lado dura lo mismo que el más corto de los dos.
   - La lámina tiene 8 fotogramas repartidos por igual en la parte común.
   - Si la detección no encuentra un salto claro, lo dice y pide `--desfase`.
8. **Rendimiento.** La primera tarea del Plan A mide el tiempo de generar un clip de 10 s a 1024 px y 30 fps. Si tarda más de 3 minutos o el proceso pasa de 600 MB, el tamaño por defecto baja a 768 px y se anota.
9. **Partículas (Plan B).**
   - Solo en el perfil `juego`.
   - El emisor se ancla al localizador que indica `particle_effects` o, si no lo hay, al origen de la entidad.
   - La semilla depende del escenario, del emisor y del índice de la partícula.
   - Los cuadros semitransparentes se ordenan de atrás adelante junto con las caras semitransparentes de la entidad.
   - El inventario de humo sobre los RP del servidor de pruebas es la primera tarea del Plan B.

**Decisiones del usuario**
- **Calibración de la luz.** El Plan A se cierra con las constantes marcadas "sin calibrar". El ajuste es un paso corto posterior, en cuanto el usuario deje en `evidencias/` entre 4 y 6 capturas: 2 o 3 mobs, cada uno de día y de noche, con el mismo encuadre y sin interfaz (F1). Los nombres siguen el patrón `luz_<mob>_dia.png` y `luz_<mob>_noche.png`.
- **Audio de las grabaciones.** El usuario graba sin música, pero a veces con sonido de fondo. La sección "Grabar para comparar" del README explica cómo dejar limpio el audio:
  - bajar a 0 en el juego las categorías que no interesan: ambiente, clima, bloques y música;
  - grabar solo el audio de la aplicación del juego, sin otros sonidos del PC.
  
  El detector sigue midiendo el ruido de fondo y pide `--desfase` cuando no encuentra un arranque claro.
