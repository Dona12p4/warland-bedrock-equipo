# 0.1.88 · Por qué farmear Geoda y Quitina

Estado **Por validar** en cliente. El usuario eligió dedicar este lote al equipo de los colosos y recibir de 3 a 4 corazones por impacto limpio de sus cuatro ataques especiales con Protección IV en cada pieza.

## Qué gana el jugador

El Martillo Telúrico pasa de 9 a **11 HP** en golpe normal. Conserva su empuje y la onda con Lentitud. El Báculo de Quitina pasa de 5 a **10 HP** y su hilera de mandíbulas avanza hasta **8 bloques** sobre suelo transitable. Cada objetivo recibe el daño de mandíbulas una vez. La espada de netherita hizo **9 HP** sin encantamientos contra un blanco sin armadura.

Ambas armaduras suman **28 puntos** frente a los **20** de netherita. Elegí dos ventajas para el duelo con las cuatro piezas puestas. Geoda reduce un **15 % adicional** el daño cuerpo a cuerpo recibido de otro jugador y conserva su resistencia al empuje. Quitina reduce un **20 % adicional** el daño de proyectiles de otro jugador y conserva su protección ante quemaduras. Los porcentajes se aplican a lo que atravesó las defensas nativas. El ataque de una criatura, un disparo propio o un conjunto mezclado quedan fuera de estos dos bonos de duelo.

En los foros de Bedrock, jugadores de móvil describen cómo controlan la separación durante un combo, y otros explican cómo un escudo contra proyectiles les da espacio para curarse. Esto motivó especializar Geoda en intercambios cercanos y ampliar la distancia a la que Quitina puede presionar con el báculo. Los porcentajes se eligieron para Warland. [CubeCraft, Combos en Bedrock](https://www.cubecraft.net/threads/combos.351859/) · [CompetitiveMinecraft, Bedrock Shields](https://www.reddit.com/r/CompetitiveMinecraft/comments/1rdaaww/bedrock_shields/) · [Microsoft, componentes de ítems](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponentlist?view=minecraft-bedrock-stable).

## Cuánto cambió en Bedrock

Corazones perdidos en BDS 1.26.70.3 con jugadores simulados en supervivencia, regeneración desactivada, sin críticos ni efectos de poción. El registro conserva los HP con tres decimales. Las tablas muestran corazones por golpe redondeados. [Registro de duelos y ataques](../../evidencias/0.1.88/balance.log) · [Forja y habilidades](../../evidencias/0.1.88/equipo.log).

| Atacante contra netherita con Protección IV | Sin Filo | Con Filo V |
|---|---:|---:|
| Espada de netherita | 0,44 | 0,86 |
| Báculo de Quitina | 0,50 | 0,94 |
| Martillo Telúrico | 0,57 | 1,03 |

| Defensa con Protección IV | Espada de netherita sin Filo | Flecha de jugador a igual velocidad |
|---|---:|---:|
| Netherita | 0,44 | 0,12 |
| Geoda | 0,28 | 0,11 |
| Quitina | 0,32 | 0,09 |

| Impacto limpio del jefe | Netherita con Protección IV | Geoda o Quitina con Protección IV | Sin equipo |
|---|---:|---:|---:|
| Latigazo | 3,83 | 3,12 | 7 |
| Emboscada | 3,89 | 3,21 | 8 |
| Desplome | 3,96 | 3,30 | 9 |
| Mortero, una esquirla | 3,43 | 3,01 | 5,5 |

Con Quitina encantada y un escudo frontal, el latigazo y una esquirla quitaron cerca de un corazón cada uno. En el ensayo de esquiva, salir a tiempo evitó todo el daño de los cuatro ataques. [Ataques y esquivas](../../evidencias/0.1.88/habilidades.log).

## Una pasada en cliente

| Quién | Acción | Qué observar | Resultado |
|---|---|---|---|
| Un jugador | Con Geoda o Quitina completa y Protección IV, recibir un impacto de cada aviso. Recuperar vida antes del siguiente. | La barra baja aproximadamente tres corazones por impacto. Probar escudo frente al mortero. | No probado |
| Dos jugadores en zona PvP permitida | Contra la misma armadura comparar espada, báculo y martillo a pie firme. Repetir un golpe con Geoda y una flecha con Quitina. | El martillo pega más. Geoda amortigua mejor el intercambio cercano y Quitina el proyectil. | No probado |
| Un jugador | Apuntar el báculo a una criatura libre situada en la octava estación de una línea de suelo llano. | La última mandíbula la alcanza y aplica Debilidad una vez. | No probado |

Anotar dispositivo, equipo, encantamientos y cualquier aviso literal. El duelo entre miembros y la validación regional del Hito 0A siguen pendientes. Las armas astrales quedan para el siguiente lote.

Pasaron 740 pruebas del addon y 14 del instalador. [Comprobación de la versión instalada](../../evidencias/0.1.88/despliegue.txt).
