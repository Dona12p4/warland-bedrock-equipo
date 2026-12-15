# Venue · ajustes autorizados 0.1.5

Estado: candidato 0.1.5 publicado, **Por validar en cliente**. Instrucciones expresas del usuario: V3 oficial sin controles V2/V3; entidad visible desde el inicio útil; empuje en lugar de TP del jugador; adaptación del meteorito al terreno. Respuestas posteriores: incluir agua profunda y lava; interruptor de terreno adaptable **ON** para este lote. Esto sustituye el aplazamiento anterior del terreno y autoriza retirar únicamente los dos controles de versión.

## Evidencia y corrección

El usuario describe aprobación general del meteorito, aparición tardía y traslado sin muerte en Supervivencia. No equivale a validar inventario, todos los clientes o todos los casos. Logs compartidos del 01/12: tres golpes a 8,1 / 9,6 / 17,6 bloques, daño nominal 17,57 / 14,46 / 2,84; todos `aplicado=false`, sin rechazo previo del inventario. Ninguno de esos importes era letal para 20 puntos de salud sin mitigaciones. El servidor está en Pacífico; la atribución anterior de explosión a una entidad es una causa probable del rechazo, no una comprobación con Player real.

- El golpe pasa a `fallingBlock` ambiental sin entidad causante. Permiso propio de un único before-event durante la llamada; conserva cancelaciones ajenas, reglas nativas y custodia de inventario. No se cambia dificultad ni gamerules. Máximo 40 puntos, curva cuadrática hasta cero a 24 bloques. Centro cercano sin armadura puede ser letal; efecto real en Player sigue pendiente.
- El superviviente recibe impulso inmediatamente. Nunca se teletransporta al jugador para despejar. Hasta tres pulsos adicionales separados por diez ticks si continúa dentro. Si no sale, se espera sin construir encima; cancelable y con plazo de preparación. Objetos y criaturas se reubican como las mismas entidades, con destino comprobado; no se copian stacks.
- Entidad quieta en pose inicial durante 40 ticks; cámara entra en el tick 20 con fundido breve; caída/audio/estela arrancan juntos en el 40. Cámara cercana al cuerpo alto y descenso interpolado. Contacto en el 100. Es margen de precarga, no un acuse de render de cada cliente. Eventos persistidos anteriores conservan su reloj. Descarga de la parcela durante caída conduce a rollback, sin repetir el golpe.

## Terreno y líquidos

Solo parcelas autorizadas; no se introduce calendario ni búsqueda aleatoria de producción. Se localiza superficie o lecho de la columna central y se comprueban 8.100 posiciones en una reserva de 18×18×25, a un máximo de 32 operaciones de bloques por tick. Comprobación inicial estimada: unos 13 s a 20 TPS, más carga y columna profunda. La cámara realiza hasta dos consultas compartidas adicionales por actualización, no por espectador.

Terreno seco: cráter por columnas, cuerpo R3 rígido, 24 núcleos, apoyos de roca inerte registrados y dos rampas de peldaños de un bloque. Flores y plantas simples, nieve, arena/grava y relieve moderado admitidos. Orden descendente por Y para no excavar debajo de arena pendiente. Antes de escribir se conserva cada bloque/estado real. Plano: 558 cambios; ladera de ensayo: 567.

Agua/lava: buscar lecho real, incluso profundo. Colocar solo los 267 voxels del cuerpo, con 24 núcleos; sin escribir aire ni drenar. Al retirar roca propia se recupera el bloque/líquido previo. Huecos ya minados que se inundan se conservan, sin reponer minerales. Variaciones de flujo del mismo líquido son admisibles; mezclas de líquidos, solidificación y cambios ajenos exigen rechazo o conciliación. Cámara sobre la superficie: el meteorito sumergido queda oculto naturalmente; no se promete visión a través de lava. Audio/daño/contacto siguen referidos al centro final del lecho. No se crean islas, ascensores o nuevos premios.

Objetos/criaturas acuáticos se desplazan solo dentro de su mismo líquido, conservando identidad; nunca se usa este destino para un cuerpo terrestre. Un destino inseguro pausa la formación con aviso. Jugadores siempre por impulso físico, sin TP. La retirada espera ocupantes antes de quitar soportes.

## Límites y recuperación

«Cualquier terreno» no elimina protecciones: se rechazan cofres/contenedores, bloques no admitidos, troncos/plantas dobles, contacto de agua con lava, alturas fuera de límites, relieve sin salida comprobable o lechos sin apoyo. La lista de bloques no demuestra origen natural; la autorización administrativa y las exclusiones siguen siendo necesarias. No se promete admitir una casa hecha de piedra sin exclusión. El terreno adaptable puede apagarse en Desarrollo para recuperar el control plano; V3 continúa oficial.

Diario confirmado antes de cada lote, máximo ocho celdas por tick, 2.500 celdas por evento. Reinicio durante preparación/formación recupera lo propio sin repetir caída/daño; la limpieza conserva bloques ajenos. La rama acuática restaura suelo y líquido propios; el cráter seco permanece según la regla anterior. Conservación real de inventario tras muerte, móvil, cliente lejano y convivencia durante partido siguen Por validar. No se cambia Sports ni se declara ningún hito Hecho.

## Fuentes y evidencia

- [Entity: daño, impulso y teleport](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/entity?view=minecraft-bedrock-stable).
- [Dimension: bloques, altura y superficie](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/dimension?view=minecraft-bedrock-stable).
- [TickingAreaManager: cuotas por pack y carga confirmada](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/tickingareamanager?view=minecraft-bedrock-stable).
- [Auditoría del daño](../../evidencias/revision_0_1_5/auditoria_dano.md); [guion único del lote](../pruebas/PRUEBA_TERRENO_0_1_5.md).
