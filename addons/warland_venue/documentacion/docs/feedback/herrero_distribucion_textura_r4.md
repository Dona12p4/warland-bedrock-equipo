# Herrero · distribución y textura R4

**Actualización posterior:** el usuario aprueba esta textura y su integración conservando sus elementos. Entrega [0.1.68](herrero_r4_0_1_68.md), Por validar en cliente. El resto del documento conserva el estado del estudio previo.

Vídeo revisado: `evidencias/Herrero.mp4`, actualizado, **77,350066 s**. Se observa 0.1.67 en el menú, campamento de bloques, lluvia, vegetación y agua en las proximidades. El usuario reporta «ya se ve mejor»; solicita cambios concretos, no declara el hito Hecho. Se ven la pared de piedra negra y la mesa/loseta junto a dos barriles que pide simplificar. La textura del NPC mantiene zonas uniformes, especialmente ropa y brazos.

Cambios preparados en una nueva revisión, conservando R1–R3:

| Pieza | Antes → después (X,Y,Z locales) |
|---|---|
| Pared negra | Z 2 → 3, mismo X/Y |
| Alto horno y fogata | Z 1 → 2, mismo X/Y |
| Herrero | (0,0,0) → (0,0,-1) |
| Afiladora | (2,0,-2) → (2,0,-3) |
| Yunque | (0,0,-1) → (0,0,-2), confirmado por el usuario para evitar superposición con NPC |
| Barriles | Se conserva (-3,0,-3); se retira (-3,0,-2) |
| Mesa/loseta | Se retiran; carpa intacta |

30 bloques, dentro de la huella 7 × 7. Nueva textura de estudio: paleta contenida, pliegues/costuras, bolsillo y desgaste en delantal; cara vanilla y acentos astrales conservados. Mismos 33 cubos, tamaño, rig y animaciones. [Preview comparativa](../../previews/herrero/revision_04/index.html).

**Estado: Por validar la textura.** Por petición del usuario se muestra antes de integrarla. Sin nueva versión: BP/RP compilados, paquetes publicados y servidor permanecen en 0.1.67. Los desplazamientos están preparados en el plan de R4; pendiente conectarlo al generador/adaptador junto con la textura aprobada. No se prueba una textura en cliente ni se afirma que esté aceptada.

Comprobaciones de estudio: cero celdas duplicadas, NPC fuera de sólidos, 198 caras opacas con UV dentro del atlas y geometría/animación idénticas. 358 archivos protegidos sin modificaciones. No sustituyen la revisión del usuario ni el ensayo nativo del futuro paquete.
