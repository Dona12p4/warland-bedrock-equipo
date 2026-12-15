# Lote único · Venue 0.1.0

**Reprueba de acceso con 0.1.1:** 0.1.0 falló al intentar abrir el menú del usuario operador. Versión esperada desde la corrección: **0.1.1**. Repetir primero el caso 1 como operador y después comprobar que un miembro sin permisos no puede abrirlo. Las mecánicas y el resto del lote se mantienen; el fallo comunicado está registrado en el changelog, sin dar por aprobada la corrección.

**Estado: Por validar por el usuario.** Ejecutar en el servidor de pruebas con Sports cargado; Garra no estaba activado allí durante la comprobación automática. No se atribuyen etiquetas [ind], [multi], [PC] o [móvil] hasta recibir resultados del usuario. A = administrador; B = segundo jugador. A puede completar 1–8; 9–13 necesitan B o reinicio coordinado. 14–16 son la puerta 0A y requieren mundo de ensayo e inventarios prescindibles.

## Preparación y orden

1. Volver a entrar después de la actualización y aceptar el RP. Anotar versión de cliente, dispositivo, FPS aproximados si el cliente los muestra y packs activos. `/warland_venue:estado` debe indicar 0.1.0 y los interruptores inicialmente OFF.
2. Elegir parcela autorizada fuera de viviendas/canchas/templo/comercio/Garra en 50 bloques. Este lote exige superficie plana de 18×18, aire libre encima y ocho capas sólidas debajo. Árboles, plantas, agua, cuevas, arena o relieve provocan rechazo. No usar un mundo plano con solo tres capas de tierra como si tuviera profundidad suficiente.
3. Si hace falta una plataforma, construirla en creativo en un volumen previamente comprobado como vacío. Ejemplo **solo para mundo nuevo vacío de ensayo**, con centro 0,220,0: `/fill -16 210 -16 15 219 15 dirt`, luego `/warland_venue:parcela 0 220 0`. No ejecutar ese ejemplo a ciegas en el mundo compartido. Una plataforma suspendida exige permanecer lejos de sus bordes; empuje OFF.
4. Desde `/warland_venue:desarrollo`, activar Evento, Excavación y Duración reducida. Mantener cámara y empuje OFF para el primer recorrido; diagnóstico opcional. Alejarse al menos once bloques. Inicio manual, un meteorito por ejecución. Reducido = sello de 10 segundos / evento de 60 segundos desde la estructura confirmada.
5. Llevar pico de diamante, netherite e hierro, espacio libre para drops y, para 7, picos de Fortuna y Toque de seda. Hacer inventario de muestras antes/después. Tras cada caso recoger drops y salir del centro: la limpieza espera mientras haya jugadores, criaturas u objetos allí. El cráter permanece; elegir otra parcela sólida para repetir.

El laboratorio impide daño a jugadores en su área mientras exista operación. Esto **no valida protección de inventario** ni implementa todavía PvP. No hay calendario, impactos automáticos o equipamiento astral.

## Casos

Marcar una sola casilla por caso. El resultado «No probado» es el estado inicial, no una confirmación.

| # / quién | Acción y resultado esperado                                                                                                                                                                                                                                                                                                                                                                                                        | Resultado                                                 |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| 1 / A     | Conectar con ambos RP, abrir menú y Desarrollo. Venue 0.1.0, todos OFF, sin evento/parcela; menú de Sports disponible. Intentar iniciar: M01.                                                                                                                                                                                                                                                                                      | [x] Pasa [ ] Falla [ ] Rechazo conservador [] No probado  |
| 2 / A     | Activar ajustes, autorizar parcela. Iniciar estando dentro del centro: cancela con C02, sin borrar pertenencias ni terreno. Si hay rechazo de terreno previo, anotarlo exactamente.                                                                                                                                                                                                                                                | [x] Pasa [ ] Falla [ ] Rechazo conservador [] No probado  |
| 3 / A     | Parcela con cofre, agua, arena, hueco o planta: C01 antes de mutar; contenido y bloques intactos. No es Falla que rechace un terreno dudoso.                                                                                                                                                                                                                                                                                       | [x] Pasa [ ] Falla [ ] Rechazo conservador [] No probado  |
| 4 / A     | Parcela válida y centro libre: M02, M03, caída R3 con aceleración, humo/destellos y sonido. Comprobar desde dos ángulos que cuerpo y cráter coinciden, sin salto visible ni repetición de impacto. Registrar demora del relevo a bloques.                                                                                                                                                                                          | [ ] Pasa [ ] Falla [x] Rechazo conservador [] No probado  |
| 5 / A     | Descender y salir caminando por ambas escaleras, sin quedar encerrado. Esperar sello junto a un núcleo: interactuar muestra M05. Cámara y empuje continúan OFF.                                                                                                                                                                                                                                                                    | [x] Pasa [ ] Falla [ ] Rechazo conservador [] No probado  |
| 6 / A     | Minar corteza/núcleo en supervivencia: hierro/mano rechazados con M06 al intentar completar rotura; diamante/netherite admitidos según sello. Núcleo sellado nativamente indestructible; tocarlo muestra aviso, no necesariamente intentar romperlo.                                                                                                                                                                               | [x] Pasa [ ] Falla [ ] Rechazo conservador [] No probado  |
| 7 / A     | Desde M07 extraer los 24 núcleos con distintos picos. Un fragmento por bloque, total máximo 24, Fortuna no multiplica, Toque de seda no entrega bloque de núcleo. Contar suelo/inventario/cofres. Corteza recogida se puede colocar y volver a minar.                                                                                                                                                                              | [x] Pasa [ ] Falla [ ] Rechazo conservador [] No probado  |
| 8 / A     | Al minuto o al cancelar: M08; salir y recoger objetos. C04 al acabar; no quedan bloques/entidades propios, cráter y dos salidas permanecen. Fragmentos y corteza recogidos siguen existiendo.                                                                                                                                                                                                                                      | [x] Pasa [ ] Falla [ ] Rechazo conservador [] No probado  |
| 9 / A+B   | A inicia; B entra o deja un objeto durante preparación/caída. Cancelación C02, retirada/restitución condicional C06; B y objeto intactos. Observar sin provocar caídas deliberadas con pertenencias reales.                                                                                                                                                                                                                        | [x] Pasa [ ] Falla [ ] Rechazo conservador [] No probado  |
| 10 / A+B  | Con núcleo abierto, cambiar una celda de roca por un bloque propio, incluida corteza colocada por B. Al limpiar debe conservarla y detenerse con C05. A usa Recuperación → conservar celda ajena y continuar; si ya cambió de nuevo, se rechaza la omisión.                                                                                                                                                                        | [ ] Pasa [ ] Falla [ ] Rechazo conservador [x] No probado |
| 11 / A+B  | Partido/práctica de Sports fuera del ámbito y meteorito simultáneo. B permanece en Sports sin autorizar cámara. Cámara de A: autorizar sesión propia y activar cámara antes de iniciar; B no recibe cámara. Revisar retorno de A tras final/cancelación/reentrada y que Sports conserva controles, reloj y marcador.                                                                                                               | [ ] Pasa [ ] Falla [x] Rechazo conservador [x] No probado |
| 12 / A+B  | Empuje opcional, solo en suelo natural amplio y plano, fuera del centro. A activa empuje; B observa el desplazamiento horizontal corto sin daño ni salida peligrosa. B cerca de borde/obstáculo: omisión conservadora. Grabar vídeo y posición antes/después; no habilitar en producción por pasar un único caso.                                                                                                                  | [] Pasa [ ] Falla [x] Rechazo conservador [] No probado   |
| 13 / A+B  | Reinicio coordinado primero durante preparación y luego con evento activo. No repetir caída ni recompensas; antes del vencimiento mantener plazos, después pasar a limpieza. Desconexión de A no deja cámara ni duplica objetos. Si hay conflicto, conservar mundo y avisos para investigar.                                                                                                                                       | [x] Pasa [ ] Falla [ ] Rechazo conservador [] No probado  |
| 14 / A    | Sin evento, en mundo de ensayo: comprobar `keepInventory=false` sin modificar el mundo compartido; recibir cuatro muestras por Ensayo 0A. Registrar cantidades, ranuras, nombre, lore, casco y pico (desgaste 17, Irrompibilidad II). Morir de forma controlada; las tres muestras protegidas deben conservarse y el adoquín de control comportarse como vanilla. No matar al jugador automáticamente desde Venue.                 | [ ] Pasa [ ] Falla [x] Rechazo conservador [] No probado  |
| 15 / A+B  | Ensayo 0A: casco equipado, mano secundaria/tótem, mezcla/división de stacks, cofre portátil con contenido, transferencia, desconexión/reentrada y muerte. **Este lote solo marca las muestras nuevas**: otros objetos no quedan protegidos. Documentar límites nativos; cualquier pérdida/duplicación inesperada detiene la ruta de producción. Compatibilidad completa todavía requiere ampliar el ensayo, no darla por superada. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [x] No probado |
| 16 / A    | Sostener una muestra y retirar su protección: M10. Verificar informe, guardado/recarga y muerte posterior según reglas vanilla. Una segunda entrega de muestras se rechaza con M11; no reponer automáticamente para ocultar un fallo.                                                                                                                                                                                              | [ ] Pasa [ ] Falla [ ] Rechazo conservador [x] No probado |
| 17 / A+B  | Repetir 4–8 y 11 desde móvil con los packs habituales, anotando tirones, texturas negras, partículas, alcance de audio y errores de contenido. Garra debe probarse cuando su pack esté realmente activo.                                                                                                                                                                                                                           | [ ] Pasa [ ] Falla [ ] Rechazo conservador [x] No probado |

## Avisos exactos

| Clave | Texto                                                                                                                                                                                 |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M01   | `[Venue] Evento apagado. Actívalo en Desarrollo.`                                                                                                                                     |
| M02   | `[Venue] Comprobando la parcela. Sal del área central de 10 bloques.`                                                                                                                 |
| M03   | `El firmamento se fractura…`                                                                                                                                                          |
| M04   | `[EVENTO] Un fragmento celeste ha impactado en el Overworld cerca de X: {x}, Z: {z}. Las coordenadas son aproximadas.`                                                                |
| M05   | `[EVENTO] El núcleo sigue sellado. Se estabilizará en {segundos} s.`                                                                                                                  |
| M06   | `[EVENTO] Necesitas un pico de diamante o netherite.`                                                                                                                                 |
| M07   | `[EVENTO] El núcleo de Impacto Astral se ha estabilizado. Ya puedes extraerlo.`                                                                                                       |
| M08   | `[EVENTO] Impacto Astral terminará pronto. Sal de los restos del meteorito.`                                                                                                          |
| M09   | `[Venue] LABORATORIO: daño a jugadores bloqueado en el área. No hay conservación de inventario regional validada.`                                                                    |
| M10   | `[Venue] Protección nativa retirada solo de la muestra sostenida.`                                                                                                                    |
| M11   | `[Venue] Ya recibiste las muestras. Consulta su informe; no se reponen tras morir.`                                                                                                   |
| C01   | `No se puede crear el cráter: el terreno no es seguro. No se ha modificado ningún bloque.` Seguido de ` ({tipo}; {dx},{dy},{dz} respecto al centro)` cuando lo rechaza la inspección. |
| C02   | `Impacto cancelado: hay jugadores u objetos en la zona de excavación.`                                                                                                                |
| C03   | `Excavación detenida: el terreno cambió. Recuperación pendiente.`                                                                                                                     |
| C04   | `Limpieza terminada. El cráter permanece en el terreno.`                                                                                                                              |
| C05   | `Limpieza incompleta: hay bloques en conflicto. Revisión de administrador necesaria.`                                                                                                 |
| C06   | `[Venue] Cancelación terminada. Terreno previo recuperado en las celdas propias.`                                                                                                     |

Copiar el texto completo con números reales, no solo su clave. C01 solo es válido antes de mutar. C02 no distingue mobs en su redacción; anotar qué entidad había. Fuentes de textos: [avisos](../../addon/src/config/Messages.ts) y [menús/muestras](../../addon/src/config/Interface.ts).

## Registro por caso

```text
Caso / fecha / resultado (Pasa, Falla, Rechazo conservador, No probado):
Jugador(es) / dispositivo / cliente Bedrock / packs y versiones:
Texto EXACTO de todos los avisos:
Posición, dimensión y qué había cerca (jugadores, mobs, objetos, bloques, deportes):
Interruptores / pasos / esperado / observado:
Inventario antes y después / objetos en el suelo y contenedores:
Vídeo o captura / recuperación / observaciones de rendimiento:
Confirmación aportada por el usuario: [ind] [multi] [PC] [móvil] (solo las que correspondan)
```

Los resultados se transcriben a [CHANGELOG_PRUEBAS.md](../../CHANGELOG_PRUEBAS.md) sin reinterpretarlos. Los resultados automáticos están separados en [evidencias](../../evidencias/0.1.0/README.md). Ninguno convierte un caso de esta tabla en Pasa.

Feedback escrito:

Fecha de prueba 1 de Diciembre de 2026

Dispotivo: PC

Version: 1.26.65

Video: Esta en la carpeta evidencias.

Caso 1: Cuando entre al mundo revise y estaba todo desactivado y me dejaba actirvar el menu correctamente, intente iniciar el evento pero me tiraba el aviso M01.

Caso 2: Cuando activo lo de la parcela me aparece correctamente las coordenadas del lugar y despues me tira el aviso M02, pero aqui empiezan mis problemas de testeo y mis disgustos, si o si teine que cer el bloque central y al rededor 18 x 18, para mi gusto esto es innecesario, el meteorito deberia de poderse tirar donde sea sin importar si esta una flor o una montaña para mi es super ilogico e incomodo de probar, casi siempre me tiraba el aviso C01, hasta que cree un terreno plano con todo lo que pedia recalco un meteorito no decide caer en un terreno plano, cae donde sea (Entiendo que es prueba pero para mi es ilogico y es dificil de probar)

Caso 3: aqui si avisaba que bloque generaba conflicto para poder inicar el eveto, como por ejemplo en m caso una amapola (sigo diciendo que no deberia importar esto pero lo entiendo completamente en esta etapa), tirandome el aviso C01 como indica la prueba.

Caso 4: En este caso revise los ajustes y di mis permisos de camara 10 minutos, y la opcion de la camara la active, cuando lance el meteorito si aparecieron los mensajes M02 y M03 correctamente pero lastimosamente el meteorito en este mvp es un desastre, no tiene la camara, se ve muy mal porque aparece de la nada encima de los bloques, despues lo rompe y parece como si cayeran los bloques, tengo video en la carpeta evidencias del mod, alli puedes ver lo que si esta son las particulas cuando cae de reso fue decepcionante, lo importante es que ya esta la mecanica y se puede mejorar más.

Caso 5: Aqui si se puede subir y bajar correctamente, ademas tambien me aparece el M05 al interactuar.

Caso 6: esto tambien funciona correctamente sin errores y muestra el aviso M06 correctamente despues del tiempo si deja romperlo con el pico de diamante o netherita, todo muy bien.

Caso 7: pasa todo correctamente.

Caso 8: Pasa todo correctamente.

Caso 9: Pasa correctamente

Caso 10: Todo funciona correctamente desde el aviso cuando se intenta limpiar hasta cuando le das a lo de conservar y continuar, todo funciona bien, no hay problemas.

Caso 11: La camara directamente no funciona con y sin autorizacion y la opcion encendida, en evidencia estan los videos de comprobacion, ademas el meteorito tampoco tiene sonido, en ninguno de los dos casos, esto tiene mucho por mejorar todavia

Caso 12: Active la opcion del empuje de laboratorio, despues me puse lo más cerca que me permitia el meteorito sin tirarme el aviso de que hay jugadores o items cerca, y cuando cayo el meteorito no hizo nada, ademas tambien detecte que cuando estas lo suficintemente cerca para tirarlo, cuando se ve el meteorito flotando encima de terreno como se ve en los videos anteriores, si en esa etapa te acercas se elimina todo el evento y vuelve a tirar el aviso C02.

Caso 13: Lo que realice fue tiarar el evento osea el meteorito y desconectame del server, al momento de entrar el meteorito si se habia ejecuado y genero todo normalmente, no genero problemas de camara ni nada, tambien probe a ver el tiempo de enfriamiento y sali estaba en 95s cuando entre y lo volvi a tocar estaba en 42s por lo que sigue funcionando normal

Caso 14: Cerca del meteorito no puedo morir, pero lejos de el si muero y caen mis cosas correctamente sin fallos, lo unico anormal es lo de no poder morir, ya que en el chat aparece que mori per en realidad no lo hice y puedo seguir jugando normal y con todas mis cosas en el inventario

Caso 15: Ocurre lo mismo que en el caso anterior cerca del meteorito no puedes morir, ademas no pierdes nada ni se activa el totem, usando el /kill @s, en el chat aparece el aviso de que mori pero en realidad no ocurre, puse zombies y mobs y no me podian hacer daño. Con el evento activo no puedo morir cerca del meteorito, pero si no esta el meteorito si puedo morir, pierdo mis items pero no los items de muestra, el ore que da, el casco y el pico, de resto todo se pierde. Pasa lo mismo que te dije antes con el evento apagado, no cambia el resultado

Caso 16: Cuando apago el evento y tengo los objetos de muestra, estos se quedan en mi inventario pero los mios propios se pierden, cuando quito la proteccion de la muestra y me hago un kill solo se pierde el objeto que tenia en la mano, pero si se pierde, los que no se le quito la proteccion se mantienen.

Caso 17: En celular con los permisos si se mueve a camara pero se queda quita aparece el meteorito flotando como en los videos de pc y ya, pero no hay bajones de rendimiento ni nada, el caso 8 y 11 funcionan igual en celular, lo unico es que en PC y en Movil note varias veces que uno tiraba comandos y no avisaba o hacia la accion pertinente, de resto todo bien solo tocaria mejorar más el apartado visual y de camara
