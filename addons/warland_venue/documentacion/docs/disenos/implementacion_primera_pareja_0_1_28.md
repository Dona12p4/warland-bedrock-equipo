# Primera pareja · entrega de laboratorio 0.1.28

[Diseño](../../armas_de_luz_y_oscuridad.md) · [Plan](diseno_base_combate_forja.md) · [Guion](../pruebas/PRUEBA_ARMAS_A.md)

## Alcance autorizado

El usuario acepta las cuatro propuestas visuales R1 y ordena comenzar el plan para verlas en juego. Después precisa animaciones estilizadas pero vanilla, sencillas y llamativas. Esta entrega sigue el orden aprobado: **base común + Lanza Astral + Guadaña del Vacío**; Arco/Dagas conservan su propuesta visual y quedan para el lote posterior.

Implementación de laboratorio, **Por validar en cliente**. No se declara Hecho, no se activa PvP regional, no se añade calendario ni armaduras. No es apertura de la forja a equipo personal: el requisito de recuperación ante cierre abrupto sigue pendiente.

## Contenido

- Dos iconos PNG32 obtenidos por exportación técnica de las propuestas aprobadas, con hashes y procedencia en `models_src/items/weapons/`. No se cambia el arte del meteorito ni los lingotes.
- Lanza: componentes `piercing_weapon`/`kinetic_weapon` nativos, máximos 6/9 frente a 4,5/7,5 de la referencia Supervivencia/Creativo; mínimo 2 conservado. Daño de componente 5, durabilidad 2030, animación nativa de lanza bajo identificadores propios. No hay segundo raycast de daño.
- Pulso: Agacharse+Usar; radio 4, cono 90°, hasta 8 objetivos permitidos, línea de visión, empuje horizontal 1,2/vertical 0,35 y Caída Lenta 60 ticks. Coste fijo 12, sin descuento de Irrompibilidad; requiere dejar durabilidad positiva. Rechaza ítems irrompibles. Recarga 12 s persistida.
- Guadaña: daño de componente 7, equivalente previsto a ataque base 8; durabilidad 2031. No importa el cooldown de combate Java. Conserva el ritmo de golpe ordinario del motor; comparación de daño/cadencia con hacha real pendiente con jugador.
- Barrido: radio 3, cono 120°, línea de visión y máximo 2 secundarios, daño nominal 4 cada uno; no aplica otra vez el golpe principal ni desencadena barridos recursivos.
- Corte: Usar; resta exactamente 4 HP mediante salud nativa, rechaza salud ≤4. Carga de 5 s vinculada a la pieza; el primer golpe principal efectivo permitido aplica Wither II 60 ticks. Fallar no consume la carga, pero el tiempo continúa. Cambiar de pieza no la transfiere; morir o reconectar la pierde. Recarga 14 s persistida, sin devolución del sacrificio.
- La Guadaña añade un acento de barrido corto sobre el brazo vanilla. Partículas de activación turquesa/violeta, 10 por emisión y vida 0,4 s; sin bucles permanentes.
- Recargas por jugador/habilidad, ajenas a ranura o copia; reserva confirmada antes de cobrar. Una interrupción posterior conserva recarga y nunca repite el cargo automáticamente. La lectura posterior no demuestra atomicidad en disco.
- Filtro común: solo conjunto explícito de hostiles vanilla para este laboratorio; excluye jugadores, mascotas/monturas domesticadas, entidades técnicas y NPC propio. Comprueba cámara y aplica cancelación al daño nativo atribuido a jugador que sostenga estas armas, también cuando la causa no sea `entityAttack`. Barrido solo nace de daño cuerpo a cuerpo efectivo.
- HUD solo cambia al cambiar el texto/segundo; cede a la cámara y a etiquetas de equipo `warland_red`/`warland_blue` observadas en Sports. No importa ni modifica módulos de Sports.

Ángulos, fuerza y límites geométricos son los valores iniciales de laboratorio del plan autorizado; no se declaran balance final. Reparación usa netherite y otra copia del mismo arma, manteniendo la referencia de la pieza base. Habilidades no transforman ni rompen bloques; Guadaña no incorpora el componente de tala del hacha.

## Forja y límite de seguridad

Desarrollo reúne abrir/cerrar Herrero y muestras de ensayo. El Herrero es un aldeano vanilla propio y provisional; cualquier jugador próximo puede consultar la forja, sin acceso a administración. No es arte final de NPC ni calendario de producción. Tras recarga la sesión queda cerrada y se retiran entidades propias cargadas; las descargadas se retiran al cargar.

El laboratorio **solo acepta piezas y lingotes de muestra**. No consume equipo personal. La entrega administrativa de muestras se registra antes de escribir ranuras y no se repite automáticamente tras un fallo parcial. La salida conserva la marca de muestra.

Forja: preconstruye candidato, verifica todos los encantamientos y metadatos accesibles, confirma UI, vuelve a leer ranuras y materiales, registra intención, consume lingotes y reemplaza la ranura base. Sin objetos al suelo ni necesidad de hueco de salida. Cámara activa, alejamiento, cierre de sesión o pieza/material cambiado invalidan la confirmación.

El diario tiene estados prepared/applying/committed/aborted/conflict. Recuperación compara antes/después: ante mezcla o divergencia bloquea nuevas forjas del jugador y avisa; **no restaura un inventario antiguo ni reconstruye objetos**. La sonda confirmó este rechazo conservador tras un corte parcial y reinicio limpio. Esto evita una reposición especulativa, pero no resuelve por sí solo la eventual pérdida temporal de materiales tras corte abrupto; por eso la conversión de equipo personal permanece cerrada.

No se promete conservación del historial/coste de yunque u otros datos opacos que la API no expone. Los encantamientos, nombre, desgaste y campos accesibles del contrato sí se comprueban antes de cobrar.

## Evidencia y límites

Sonda en BDS aislado **1.26.62.1**: candidatos de las dos armas aceptados; 10 tipos de encantamiento de lanza y 9 de hacha, individualmente al máximo compatible, se conservan; nombre, lore, propiedad de prueba y daño de durabilidad 317 comprobados. Máximos nativos 2030/2031 y máximos custom iguales. La sonda ejecuta el plan real sobre Container; las armas y el nombre persisten tras reinicio limpio. Corte después de consumir material y antes de cambiar pieza: conflict, sin escritura de inventario al recuperar. Fixture restaurado.

Primer intento falló porque `minecraft:fire_resistant` exigía objeto; se corrigió a `{value:true}` y se volvió a ensayar. Registro fallido conservado, no contado como éxito. [Evidencia de entrega](../../evidencias/0.1.28/README.md).

**No verificado sin cliente:** render/posición/animación en mano, control táctil, patrón real al mantener Usar, daño/cadencia final con jugador, interrupción de todos los efectos nativos del cinético sobre objetivos protegidos, convivencia durante partido y cierre abrupto con inventario personal. No confundir las pruebas de lógica con esas validaciones.

Fuentes fijadas en `models_src/items/weapons/referencias_oficiales/`: [lanza Mojang](https://github.com/Mojang/bedrock-samples/blob/main/behavior_pack/items/netherite_spear.json), [daño adicional del ítem](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_damage?view=minecraft-bedrock-stable), [cancelación previa de daño](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/entityhurtbeforeevent?view=minecraft-bedrock-stable). Se distingue definición declarativa de comportamiento observado.
