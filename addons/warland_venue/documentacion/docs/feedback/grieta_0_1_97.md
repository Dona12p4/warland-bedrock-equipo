# Grietas del Vacío · refuerzos y Rompedores de Obsidiana

En «grieta test.mp4» de la 0.1.96, a 2:29 aparece el anuncio de la segunda oleada, a 2:31 se ve al invocador y a 3:59 el jugador vuelve a la superficie tras defender el núcleo. El usuario acepta la segunda oleada y solicita más presión de aparición y escalado cooperativo. [Vídeo del jugador](<../../evidencias/grieta test.mp4>).

## Criaturas para los moodboards

| Oleada | Nombre visible | Referencia de Minecraft |
|---|---|---|
| 1 y refuerzos cooperativos de la 2 | Acechador umbrío | Zombi |
| 1 | Tirador umbrío | Esqueleto arquero en el suelo |
| 2 | Tirador del Vacío | Esqueleto arquero en la plataforma |
| 2 | Invocador menor | Evocador |
| 3 | Devastador de obsidiana | Devastador de incursión |
| 3 | Bruto de obsidiana | Piglin bruto |
| 4, en diseño | Heraldo del Eclipse | Caballero original con armadura oscura, cuernos, visor cian y espadón |

## Ritmo de prueba

Todos los intervalos se miden desde la última tanda de esa oleada. La primera tanda es inmediata. Los intervalos y cantidades son los propuestos para este lote.

| Defensores dentro | Oleada 1 · cada / cantidad | Oleada 2 · cada / enemigos de suelo | Oleada 3 · cada / cantidad |
|---|---|---|---|
| 1 | 16 s / 3 | 24 s / 1 | 26 s / 2 |
| 2 | 14 s / 4 | 21 s / 2 | 23 s / 3 |
| 3 | 12 s / 5 | 18 s / 3 | 20 s / 4 |
| 4 o más | 10 s / 6 | 15 s / 4 | 17 s / 5 |

La segunda repone además sus dos puestos de tiro si están vacíos. En el suelo entra un invocador con un acechador por defensor adicional, hasta tres escoltas. En la tercera hay como máximo un devastador vivo. Los demás son brutos. Se proponen 30 y 22 puntos de daño por golpe al núcleo, respectivamente, con resistencia al empuje de 0,85 y 0,65. El núcleo conserva su vida entre oleadas. La tercera dura 90 s.

Los topes de atacantes simultáneos en solitario son 8, 6 y 5, según la oleada. Cada defensor adicional suma 3 plazas hasta el cuarto. Al salir un jugador permanecen los enemigos vivos. Sin defensores dentro se pausa el reloj de defensa y la llegada de refuerzos. Los enemigos presentes siguen pudiendo herir el núcleo. Los espectadores y jugadores en superficie quedan fuera del recuento.

## Una pasada en cliente

| Quién | Acción y resultado esperado | Resultado |
|---|---|---|
| 1 | Desarrollo → Grietas del Vacío → Ensayar solo la oleada 3. Tocar el núcleo. Deben llegar un devastador y un bruto. Se distinguen sus modelos, ambos amenazan el altar y el núcleo pierde vida si llegan. | No probado |
| 1–2 | En el recorrido completo, tras los tiradores debe aparecer «[Grieta] Oleada 3 · Rompedores de Obsidiana. ¡Proteged el núcleo de los devastadores y brutos!». Comparar la vida del núcleo antes y después de la transición. | No probado |
| 2 | Incorporarse el segundo jugador durante la tercera, limpiar un grupo y comparar con la tanda después de que uno salga. Con hueco suficiente se esperan 3 enemigos cada 23 s dentro los dos, y 2 cada 26 s si queda uno. | No probado |

Para registrar el resultado: Pasa / Falla / Rechazo conservador / No probado, dispositivo, número de jugadores dentro, texto exacto del aviso y qué había cerca.

BDS 1.26.70.3 aislado. Ambos tipos de Rompedor golpearon el núcleo en la cámara real. Dos jugadores simulados ejercitaron el cambio de población interior, con el reloj adelantado para comprobar los dos umbrales. Se comprobó la restauración tras reiniciar. La dificultad percibida queda por probar en cliente. [Registro BDS](../../evidencias/0.1.97/oleadas_bds.log).
