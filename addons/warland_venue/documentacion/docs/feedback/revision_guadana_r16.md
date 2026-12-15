# Revisión R16 · corte continuo antes de integrar

3 de diciembre de2026. Usuario reporta que0.1.41 sigue parecida y que cambia a mitad del corte; solicita mejorar en Blockbench y **ver un vídeo antes de añadirlo al juego**. También solicita corregir la rotura de bloques. Se detiene la integración: **servidor y paquete siguen en0.1.41, intactos**.

## Resultado para revisar

[Vídeo R16](../../previews/armas/revision_16/revision_guadana_r16.mp4):9,5s,1280×720,60fps. Tres ciclos normales y uno al25% de velocidad. Cámara fija para todo el recorrido, sin recentrado por pose, sin efectos. [Fotogramas](../../previews/armas/revision_16/contacto_video.jpg).

Es un render del modelo de Blockbench con su animación, no una grabación de Minecraft. No incluye brazo vanilla, FOV del cliente ni interpolación de red. El cliente combina su brazo con el attachable: no se atribuye con certeza todo el problema a un solo origen ni se declara resuelto en juego.

## Diagnóstico y cambio propuesto

**Verificado en los recursos:**0.1.41 cambia yaw de−18° a+45° durante el cruce, al mismo tiempo que inclina el mango. En el preset de estudio, la normal de la cara se acerca al canto (componente Z pasa de aproximadamente−0,57 a−0,17), sin llegar a invertir su signo. Eso altera mucho la silueta. La conversión Euler también concentra variación en mitad del recorrido; los tests anteriores detectaban saltos grandes pero no certificaban su lectura visual. La pose del padre usada para calcular offsets es estática; el brazo vanilla añade movimiento en cliente.

**Hipótesis:** la combinación de ese giro y el movimiento nativo contribuye al cambio que señala el usuario. No hay un vídeo nuevo que permita identificar qué fase exacta del cliente percibe como cambio; no se inventa evidencia de caché, de fallo del reloj o de animación desactivada.

**R16:** reducir el yaw a−8°→+12° y trasladar más el arma de derecha a izquierda. El mango se inclina durante el arco, pero la hoja conserva mejor la misma cara. El corte no invierte su desplazamiento ni comienza a recuperar antes del remate. Preparación, cruce y recuperación tienen curvas suaves; los reposos FP/TP aceptados conservan todos sus decimales.

| Parámetro | FP | TP |
|---|---|---|
| Yaw preparar→rematar |−8°→+12°|−12°→+20°|
| Inclinación preparar→rematar |+8°→−45°|+8°→−35°|
| Posición preparar→rematar |`[-2.5,0,-0.6]`→`[12,-2,1]`|`[0,0,0]`→`[0,0,0]`|

X positivo=izquierda en el estudio, Y positivo=arriba, Z positivo=avance; unidades de modelo, no bloques. Compensación de jerarquía conservada desdeR15. El movimiento más amplio se revisa aquí antes de cliente: su amplitud final puede necesitar ajuste al combinarse con el brazo vanilla.

Ciclo nominal0,70s conservado: preparación25%=0,175s; cruce30%=0,210s; recuperación45%=0,315s, incluyendo remate sostenido0,028s y retorno0,287s. No cambia cooldown ni ninguna regla de daño. No se añaden partículas.

La edición del .bbmodel y exportación se hicieron con MCP de Blockbench. R15/R14/R9/R8 y entregas publicadas permanecen intactas. La fuente activa del generador sigue siendoR15, deliberadamente: **R16 es una propuesta pendiente de aprobación**.

## Rotura de bloques

Se comprueba que el BP actual de la guadaña **no declara** `minecraft:can_destroy_in_creative`. La [documentación oficial](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_can_destroy_in_creative?view=minecraft-bedrock-stable) permite ponerlo a false y admite formato desde1.20.10, compatible con el1.26.20 actual. Se prepara [propuesta_item.json](../../models_src/items/weapons/revision_16/propuesta_item.json), idéntica al BP actual salvo ese componente con `value:false`.

La propuesta cubre creativo; no promete bloquear supervivencia. Se preguntó al usuario si quiere comportamiento como espada vanilla (bloquear creativo) o impedir minería en todos los modos. Sin respuesta al cerrar este estudio, la propuesta solo de creativo queda claramente identificada, sin integrarla. Una prohibición en todos los modos requeriría otra medida y sus pruebas. No se cambia la etiqueta axe ni el slot de encantamientos: hacerlo afectaría forja y no es necesario para este componente.

## Verificación

Seis pruebas de estudio pasan: reposos/arte idénticos, offsets cero en extremos, recorrido lateral de un solo sentido, continuidad de claves exportadas, propuesta BP limitada al componente y cooldown/fases conservados. Blockbench no detecta huesos inexistentes ni tiempos conflictivos. Su chequeo de separación no aplica a padres sin cubos y no acredita agarre en mano.

Primer y último fotograma del render sin rótulos tienen SHA idéntico.1271 archivos protegidos conservados, incluidos BP/RP activos, versiones, generador, paquetes y revisiones previas. [Comprobación](../../previews/armas/revision_16/comprobacion.json). No se ejecuta la suite de integración ni se publica paquete porque el addon activo no cambia.

**Pendiente del usuario:** revisar movimiento del vídeo, decidir si se integra y precisar la regla de bloques. Después de integrar haría falta una comprobación breve de corte/reposo, cambio de ítem, spam y golpes sobre bloques. Estado: **propuesta Por validar; nada validado en cliente ni marcado Hecho**.
