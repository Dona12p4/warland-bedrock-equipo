# Rompedores y reparación del núcleo · 0.1.99

En la grabación disponible de 3 min 18 s, la primera tanda de Rompedores encuentra el cristal con 54/500 PV a 3:10 y a 3:14 le quedan 2/500. El jugador considera la tercera oleada demasiado difícil y pide reducir a la mitad el daño de ambos Rompedores y poder recuperar 20 PV por pulso. [Fotogramas del HUD](../../evidencias/0.1.98/vida_del_nucleo.jpg).

| Magnitud | 0.1.98 | 0.1.99 |
|---|---:|---:|
| Golpe de devastador al núcleo | 30 PV | 15 PV |
| Golpe de bruto al núcleo | 22 PV | 11 PV |
| Reparación por 4 s de canalización | 12 PV | 20 PV |
| Cupo de reparación compartido por oleada | 48 PV | 48 PV |

Con 48 PV disponibles y suficiente daño, los pulsos recuperan 20, 20 y 8. Un impacto en el cristal interrumpe la canalización. En BDS 1.26.70.3 aislado se registraron impactos de 15 y 11 PV en la arena y una reparación de 240 a 260 tras una interrupción. La suite pasó 758 pruebas. [Registro de los dos ensayos](../../evidencias/0.1.99/balance_bds.log).

| Pasada breve · un jugador | Resultado en cliente |
|---|---|
| Desarrollo → Grietas del Vacío → Ensayar solo la oleada 3. Comprobar cómo baja la vida del cristal cuando conectan los Rompedores. | No probado |
| Despejar el altar y agacharse junto al núcleo dañado durante 4 s. Comprobar «+20 PV» si quedan al menos 20 PV de cupo y de daño por recuperar. | No probado |
