# WARLAND 3 · Cuevas y Bitácora · 0.8.83 en revisión

Preparada sobre la 0.8.82 del Atlas. Esta rama no instala contenido. No se cambió el mundo oficial, Shared, el export oficial ni el servidor de juego. El estudio de arquitectura queda fuera del paquete hasta la elección del usuario.

## Propuestas interactivas

En la raíz de trabajo, outputs/estudio-umbral-083/Taller.html presenta los dos salones, cuatro juegos con controles propios, la plaza deportiva y dos estadios. Cuevas.html muestra tres fragmentos del generador y los modelos de las siete especies, con 31 clips. WARLAND-Estudio-3D.zip conserva ambos HTML y los 16 proyectos de Blockbench. El navegador debe admitir WebGL. No se consume saldo del juego.

Para observar el Pescador, alternar Trampa, Marcha y Emboscada. En el Mordebrote, alternar Escondido y Carrera. En la Regente, comprobar Pared y Techo antes de probar los dos despertares y los ataques. La luz, las piezas de formas especiales, los bordes de las salas y la reproducción de los esqueletos son aproximaciones. Las trayectorias programadas del servidor, IA, audio y daño se ejecutan en Bedrock.

## Generación y permisos

- Una provincia nueva de seis por seis chunks alberga un único hábitat. Los centros de las cuadrículas elegibles están a 288 bloques o más. El borde útil de la sala es irregular. El pasillo de acceso salva la diferencia con la superficie y el anillo interior enlaza los cuatro sectores.
- Las cuevas guardadas en el esquema anterior se siguen leyendo en celdas de tres por tres chunks. Si cualquier chunk de una provincia tiene registro de generación o contiene un circuito anterior, no se talla una provincia nueva sobre él. No se necesita resetear el Umbral. Pueden seguir viéndose los circuitos mixtos en terreno antiguo.
- En el Umbral, Administración → El Umbral → Explorar biomas → Cuevas del Vacío permite elegir un hábitat para inspeccionar. El calendario no genera una cueva debajo del jugador. Controla la aparición del ópalo de Corona a partir de la semana 2.
- La resina lúcida del Jardín y el fulgor crudo de las Pozas tienen objetos propios y recetas de cuatro unidades para el bloque luminoso. En las Pozas nuevas se retiró el abanico y se usaron islas de prismarina, mosaicos y formaciones de basalto. En Nácar hay estratos, arcos, columnas y zonas libres de paso.
- La fauna ataca en Supervivencia y Aventura. Se excluyen Creativo y Espectador. El jefe es la Regente. Tiene 180 de vida y activa la barra al despertar. Puede despertar por daño o al romper la veta de Corona próxima. El Cascajo es neutral y el Candil responde con polen y después se protege. La Voltaica requiere contacto por el agua. La Sierpe finaliza su embestida con un cono frontal. El Pescador camina bajo las ramas y el Mordebrote se pliega cuando no detecta presas.
- La Bitácora usa el permiso del operador para permitir el viaje desde cualquier dimensión, incluido el Umbral. Lo revalida hasta terminar. Continúan los bloqueos de muerte y escenas activas y los 200 ticks sin desplazamiento. El contador solo muestra cifras. La ficha Viajar usa la imagen del lobby. Las escaleras de las etapas manchadas y oscuras usan permutaciones nativas y la corrección respeta las excepciones registradas.
- Las fichas de la Guía distinguen las 33 piezas de armadura. Identifican la estación, la pieza base y el material. Para las piezas del Herrero Nómada también aparecen los dos polvos. Los diagramas de herrería representan los costes del juego. No habilitan recetas que permitan saltarse al herrero o el calendario.
- Las siete espadas vanilla recuperan la vista de mano nativa al retirar los siete adjuntos y el modelo y la animación que compartían. Pierden la animación añadida de recuperación en primera persona. Se conserva el indicador de recarga. Las dagas de sombra conservan su animación con amplitud reducida.

## Verificación y siguiente integración

El candidato único está en .local/study83e. Su archivo WARLAND.mcaddon tiene SHA256 d36560dadcfcf332b4fe048b4ed82a62f370ac8b2a1c1e1080331c8939091fd0. Revisar outputs/estudio-umbral-083/verificacion.json para los resultados y removals.json para las huellas de los nueve archivos que deben desaparecer en una instalación sobre 0.8.82. Usar como base la versión oficial vigente en el momento de la instalación y reconstruir en caso de divergencias. No aplicar migraciones históricas a la base de datos. Las pruebas nativas usan un servidor de laboratorio y jugadores simulados. No se ha comprobado el resultado visual en Minecraft para Windows ni en un teléfono físico.

Los ensayos son python tools/team.py check, python -m unittest discover -s tests, node --test tests/*.test.mjs tests/visitas_visual.mjs, node tools/cavern-check.mjs y node tests/forge.mjs. Las sondas nativas son caves, guide y menu. Las últimas prueban las acciones con formularios simulados. No adelantar la línea del tiempo de la partida real para probarlas.
