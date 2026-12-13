# Prueba del lote A — fútbol por partido · 1.10.33

**Estado:** pendiente de prueba real. Usa un mundo nuevo con los paquetes BP y RP 1.10.33. Los dummies no sustituyen a un jugador en la lista ni en la autoría. Si un caso falla, sigue con los demás y anota el resultado, sin repetir toda la ronda.

## Cómo registrar cada caso

Resultado: **[ ] Pasa · [ ] Falla · [ ] Rechazo conservador · [ ] No probado** · dispositivo(s): ____ · aviso exacto: ____ · qué había cerca: ____ · vídeo: ____.

- **Pasa:** ocurre lo esperado.
- **Falla:** comportamiento distinto sin motivo explicado. Ejemplos: suma un gol de un no miembro, se pierde o duplica el balón, un miembro desaparece de la lista.
- **Rechazo conservador:** un gol legítimo no suma y el juego avisa con un motivo. No es un fallo, pero **copia el texto exacto del aviso y anota qué había cerca** (jugadores, dummies, objetos). Con esos datos se ajusta la regla.

Graba la pantalla durante toda la ronda. Un vídeo continuo vale más que notas.

## Orden recomendado

Está pensado para aprovechar la presencia de la segunda persona y no cambiar de dispositivo más de lo necesario.

1. **Solo, sin dummies:** 1, 5 y 4.
2. **Con la segunda persona (PC y móvil):** 2, 3, 7, 9 y, al final, 8 (incluye recargas del mundo).
3. **Solo, con dummies:** 6.
4. **Solo, interruptores:** 10, 11 y 12.

## Preparación

- Jugador A: thedarkness6859 / dispositivo: Movil · jugador B: Naitsabes1955 / dispositivo: PC · Minecraft: 1.26.66.
- Registra **Cancha 1** y **Cancha 2** bien separadas y comprueba sus centros. Ten balón, botas y guantes, y el menú de herramientas de desarrollo.
- **No invoques dummies hasta el caso 6.** La comprobación de autoría considera entidades cercanas al recorrido del balón, incluso dummies con sus herramientas apagadas, y puede rechazar goles legítimos.
- En herramientas de desarrollo comprueba que **Equipos por partido de fútbol** y **Puntuación solo de miembros** están activados por defecto. Activa **Diagnóstico de fútbol en A y en B**: es por jugador, y el aviso solo le llega a quien lo tiene activo.
- La camiseta conserva el color de la etiqueta global y puede diferir del equipo del partido. **No lo registres como fallo.** Ultimate sigue usando el equipo global.
- En los casos con goles, deja libre el recorrido del balón: nadie ni nada cerca, salvo lo que pida el caso.
- Cambiar un interruptor invalida las autorías anteriores: da un toque nuevo antes de cada gol.
- Observa si con muchos balones o entidades aparece una caída de rendimiento.

## Ambos interruptores activos

1. **Inicio y lista.** [Una persona] Inicia partido en Cancha 1 desde la ficha. El formulario ofrece «Unirme como Rojo», «Unirme como Azul» y «No ahora». Elige «No ahora» y comprueba que no figuras en la lista. Únete como rojo y comprueba nombre y equipo. Cambia a azul y comprueba aviso y lista. Sal y comprueba que desapareces. Vuelve a entrar como rojo. Con más de diez miembros, si los hay, comprueba las páginas y su legibilidad. Resultado: lo de la lista funciona correctamente, cuando te cambias de equipo o cuando decides no unirte directamente, se ven los nombres de cada integrante en la seccion de ver jugadores, esto esta bien.

2. **Dos canchas y cambio de partido.** [Dos personas, PC y móvil] Inicia Cancha 2; B entra como azul. A marca en Cancha 1 y B en Cancha 2, cada uno con un toque verificable: cada marcador cambia solo en su cancha. A pasa de rojo en Cancha 1 a azul en Cancha 2 confirmando el cambio: desaparece de la primera lista y aparece en la segunda. Vuelve a unir a A a Cancha 1 como rojo. Resultado: Funciona correctamente, seguimos al pie de la letra lo que decia la instruccion y pudismo apresiar un boton que decia unirme y me aparecio que me sali del otro partido y aparecia en el partido de mi compañero, lo confirme en el apartado de ver jugadores.

3. **No miembro, otra cancha y gente cerca.** [Dos personas]
   - a) B sale de su partido y golpea hacia la portería de Cancha 1: el gol no suma y hay aviso. Según el diseño, el aviso es del tipo «Jugada de práctica: no estás unido a este partido; el marcador no cambia». Anota el texto real. Pasa: Si pasa. Cuando estoy en otro partido y vengo a patear y meter gol a la cancha de mi amigo me aparecia un aviso con lo que dice la instruccion, ademas mi amigo me dice que le aprece un mensaje que dice "jugador sin punto, el ultimo jugador no pertenece a este partido".
   - b) B, miembro de Cancha 2, toca el balón de Cancha 1 y entra: no suma en Cancha 1 ni cambia Cancha 2. Anota el motivo del aviso. Pasa: si pasa, sigue la misma mecanica del punto A y funciona correctamente, se nos avisa a los dos jugadores bien.
   - c) B se queda quieto, **sin unirse**, a 2–3 bloques del recorrido del balón; A, miembro, toca y marca: ¿suma? Esto mide si un espectador provoca rechazos. Pasa / Rechazo conservador: El observador al meterse en el camino y la pelota entrar a la portería, no sumo punto, avisaba de que este jugador no pertenecia al partido y no cambio el marcador, despues mi amigo metio el gol y funciono correctamente.
   - d) Fuera de partido, practica con un balón: no cambia ningún marcador. Pasa: Si pasa, cuando terminas un partido y te pones a jugar y metes goles te sale un aviso, que dice que la jugada no tiene punto porque es de practica.
   - Repite a y c con los roles intercambiados.

4. **Autor desconocido.** [Una persona, mejor desde PC] Prepara en el chat el comando para reiniciar scripts (por ejemplo `/reload`) sin enviarlo. A unido, a unos 15 bloques de la portería, da una patada suave (~20 %) y envía el comando **de inmediato**, para que el balón cruce la meta sin un toque nuevo. No debe subir el marcador ni anunciar «¡GOL!» oficial; los miembros conectados y quienes tengan el diagnóstico reciben aviso de rechazo. Si no consigues el cruce sin tocarlo, marca «No probado» y explica cómo lo intentaste. Resultado: Cuando mi amigo de pc uso el /reload cerca de la porteria pero lejos del balon no se anunciaba nada en el chat, no marcaba gol ni nada, por lo que funciona correctamente.

5. **Vías de toque.** [Una persona; una segunda para el contacto de miembro] En Cancha 1, con A unido y ambos interruptores activos, da un toque verificable antes de cada gol. Registra marcador antes y después, aviso y si hubo contacto con pared o miembro. **Pasa** = el gol suma 1 al equipo correcto. El saque directo con la mano no marca gol por la regla existente: un miembro debe tocar después. El rebote en pared conserva la autoría.
   - Patada normal: pasa, pero cuando la pelota roza (menos de un pbloque de distancia aprox) a un jugador aparece que autor desconocido y no cuenta el gol.
   - Vaselina: pasa.
   - Cabezazo: prubea, el cabezaso es muy dificil de direcionar, siempre para para donde miras, por lo que si me tiran un centro practicamente le devuelvo la pelota a quien me lo centro, por loq eu es muy dificil de testear.
   - Patada con efecto: pasa.
   - Caño (sin dummy: usa un miembro rival como marcador): no pasa, aparece que jugador sin punbto que se desconoce la autoria del gol.
   - Rebote en pared: pasa.
   - Saque del portero y toque posterior de un miembro: Mi compañero y yo estando en el mismo equipo intenamos hacer esto y primero que no se conocia la autoria y no cambiaba el marcador y despues directamente no aparecia nada y tampoco cambiaba el marcador.
   - **Gol en propia:** A (rojo) marca en la portería que corresponde a su propio lado: suma al equipo contrario. Pasa: pasa.
   - **Cadena de toques:** A toca, B (mismo partido) toca y marca: la autoría pasa a B. Pasa: pasa.

6. **Dummy y mecanismos.** [Una persona + dummy] Activa aquí el interruptor del dummy e invoca los dummies. Comprueba que **no aparecen en la lista**. Prueba marcaje, caño y contacto del dummy en práctica y con partido activo: deben seguir funcionando. Haz que el balón toque al dummy y entre: **no cuenta**, hay aviso y no hay anuncio oficial. Al terminar, **retira los dummies y apaga su interruptor**. Resultado: Todo funciona correctamente, el dummy no añade gol y rita un aviso de que el dummy no puede meter gol, esta bien los dummys siguen funcionando bien en seguirme, deambulando, estos tampoco aparecen en la lsita de partido.

7. **Portero y equipamiento.** [Segunda persona de portero rival]
   - a) Recoger y colocar con guantes dentro y fuera de las áreas, saque y botas con equipos elegidos para el partido. El lanzamiento directo con mano no suma y no se pierde el balón. Pasa: si.
   - b) **Gol normal con portero rival (miembro) en su área, sin tocar el balón:** debe contar. Es el caso más habitual en un partido real. Pasa / Rechazo conservador: cuando el portero esta y yo le meto gol normal si cuenta como mio, pero cuando el me lo tira directamente y me toca y entra no cuenta nada.
   - c) **Desvío del portero y el balón entra:** debe contar al equipo del lado de la portería. Pasa: si.
   - La camiseta depende del equipo global (No entendi esta parte, lo interprete como que te pone una camiseta, si ese es el caso no, sin actualiza para entenderlo).

8. **Persistencia, cierre y centro.** [Dos personas para observar la desconexión; una para la recarga propia] Con ambos partidos activos, desconecta a A: B comprueba que A sigue en la lista. Reconecta a A y recarga el mundo: afiliación, equipo y marcadores permanecen. Da un toque nuevo antes de marcar. Cierra Cancha 1: se liberan sus miembros sin cerrar Cancha 2. Inicia de nuevo y verifica que no los une automáticamente. *Opcional, en una copia del mundo:* aléjate para descargar un centro o retíralo; los datos no se borran ni se asignan goles a una cancha no comprobable; restáuralo y comprueba. Resultado: Todas las pruebas pasan correctamente, esta chevere el detalle de que si el jugador se desconecta aparece en la lista, pero aparece que esta desconectado, de resto todo funcionaexcelente.

9. **Ultimate.** [Dos personas] Con los interruptores activos prueba sesión, equipos globales, conteo obligatorio de 10 s visible para atacante y defensor, transferencia al agotarse, lanzamiento y puntuación. En práctica no hay conteo. Anota cualquier diferencia con lo que recuerdes de antes. Resultado: todo funciona correctamente.

## Compatibilidad en el mismo ciclo

10. **Solo equipos activados.** [Una persona; dos para la lista] Apaga «Puntuación solo de miembros» y deja activado el otro. Unirse, cambiar de equipo y consultar la lista funcionan. Según el diseño, los goles siguen la ruta de 1.10.32: un gol de **no miembro** con partido activo **suma** al partido, y un gol **sin partido** iniciado suma al marcador global de práctica. No se exige afiliación ni huella. Anota dónde y cómo se muestra cada marcador. Resultado: Cuando se desactiva esta funcion sin importar si no me uni al partido se suma el gol al marcador del partido, de resto sigue funcionando lo de unirme elegir equipo y esto se sigue viendo reflejado en la lsta de jugagadores.

11. **Ambos apagados.** [Una persona] Apaga «Equipos por partido de fútbol»; el segundo queda inactivo. Prueba goles de partido y de práctica, equipos globales, portero, dummy y Ultimate contra lo que recuerdes de 1.10.32; en práctica el gol **suma** al marcador global, como antes. No se exige afiliación ni huellas. Las opciones nuevas están solo en herramientas de desarrollo y apagar no borra datos del lote. Resultado: Con estos dos desactivados, no me deja decidir si unirme o no, lo que significa que si funciona correctamente, ademas cualquiera puede meter gol, confirmando tambien que tenerlo activado si funciona para tener partidos independientes (espero que esto ya no se tenga que activar en proximas actualizaciones del addon).

12. **Restauración.** [Una persona] Vuelve a activar ambos. Comprueba la lista y que se exige un toque verificable nuevo, sin migrar ni borrar marcadores históricos. Resultado: pasa.

## Al terminar

Envía un resumen con una línea por caso: número, resultado, dispositivo, **texto exacto de cualquier aviso de rechazo** y qué había cerca, más el enlace del vídeo.

**Observaciones generales:** La gran mayoria de las funcionalidades estaban excelentes, solo habian unos pequeños detalles sobre la huella, cpor ejemplo el caño, que no identificaba a la persona que metia el gol, los goles que pasaban rozando a un jugador (más cerca de un bloque de distancia de otro, pero sin que este tocara la pelota), me gustaron los detalles de los emnsajes y que se reconociera que un usuario estaba desconectado, de resto todo muy bien, lo que podria mejorar seria como funciona la mecanica del cabezaso, que no se le puede dar dirección y es complejo de que funcione en un partido real.
