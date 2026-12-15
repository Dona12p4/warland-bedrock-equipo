# Colosos 2.2 · IA y contacto en la 0.1.158

[Origen y problemas R01–R10](../feedback/retro_colosos_0_1_157.md) · [Pruebas en servidor aislado](../../evidencias/0.1.158/README.md) · [Una grabación de cliente](../pruebas/colosos_0_1_158.md)

**Por validar.** La opción «Prueba de 1 minuto · 2.0» activa el combate nuevo y los perfiles de impacto por orientación. Se conservan la prueba clásica y las rutas largas. La corrección de vida proyectada y el pequeño margen de redondeo en 1 HP son comunes a todas las modalidades. Ningún cambio en premios, protección, daño base, tiempos de aparición o economía.

## Del informe al comportamiento

| Hallazgo | Tratamiento |
|---|---|
| R01 | ColossusHealth reconstruye vida previa sumando la proyectada y el daño original antes de modificarlo con equipo. Una WeakMap asocia cada evento al valor inicial, incluso con golpes anidados. Se respeta el límite de retirada, con margen 0,0001 HP. Se distinguen fin por HP, reloj y retirada en diagnóstico. |
| R02 y R03 | DuelPhase controla la resistencia y el rugido. La apertura anterior puede terminar antes. El aviso expira y respeta mensajes de Venue más recientes. Si hay varios agresores se omite el porcentaje individual. |
| R04 y R05 | Tras un ataque normal de fase II del Gorila o Crustáceo hay 12 ticks de apertura al conectar o 20 al fallar, seguidos por 12 ticks reservados para recuperar posición. Hasta tres pasos candidatos por actualización. Se comprueba apoyo y visibilidad. El lado viable se recuerda hasta 160 ticks, sin renovar la posición detrás de una pared. El remate tras salto conserva sus controles. |
| R06 | La memoria de una criatura penaliza dos fallos recientes de la misma acción, perdona tras un acierto o cuatro acciones distintas de la penalizada. Los filtros de alcance y suelo mantienen prioridad. Los dos terrestres aplican la memoria al elegir alternativas de contraataque. Una maniobra fallida no autoriza un impacto nuevo. |
| R07 | Geoda y Ciempiés mantienen su avance con comprobación de terreno. Tras sacudir el mineral en fase II queda un margen para girar. El Búho que falla la presa cerca del suelo ofrece una apertura y remonta progresivamente si la superficie lo permite. |
| R08 y R09 | Se conserva el ajuste de armadura. El diagnóstico existente, desactivado de inicio, resume cada ensayo con acciones, contactos, golpes aceptados, pérdida estimada de HP rojos, último golpe y cierre. Consultar el registro del servidor. No rastrea nombres, equipo, absorción ni curación. La prueba corta usa 500 HP. El tiempo de una ruta larga no es comparable. |
| R10 | Aperturas condicionadas por el resultado y rumbo fijado antes del golpe. Siguen siendo esquivables. Por comprobar si Protección IV permite quedarse quieto sin coste. |

## Cómo añadir otra criatura

1. Definir en core su alcance, movimiento y perfiles de cuerpo. Separar el volumen que recibe ataques, la colisión de movimiento y la trayectoria que inflige daño.
2. Reutilizar ColossusCombat y DuelPhase. Registrar solo ataques automáticos iniciados. Devolver el resultado del contacto real con outcome. Cancelación, ensayo manual y fallo por terreno necesitan tratamiento explícito.
3. Reutilizar ColossusPursuit con un adaptador que pruebe el espacio de todo el cuerpo. Mantener las consultas acotadas, respetar la cobertura y rechazar el paso si ninguna opción es segura. La trayectoria no inflige daño por sí sola.
4. Integrar en el registro de encuentro existente, mantener canAffectTarget, retirada y pago idempotente. Incluir prueba de giro, altura, muro, cambio de fase en mitad de una acción, HP fraccionaria, cancelación y descarga. Las especies con cuerpos alargados necesitan pruebas de rayos y flechas en BDS.
5. Comparar las pruebas automáticas y una pasada PC o móvil con la misma armadura. Mantener el clásico como control. Ajustar potencia solo con evidencias de impactos reales.

No hay aprendizaje persistente ni seguimiento a través de paredes. Los perfiles son aproximaciones por orientación y pendiente. La lectura visual de los extremos de cada criatura y la dificultad real siguen pendientes.
