# Especificación Oficial — Evento: Impacto Astral (Meteorito) — Warland 3

**Estado:** 100% Cerrado — Luz verde para desarrollo del MVP (código y assets).
**Enfoque:** Exploración con búsqueda real, cinemática segura en chunks cargados, conservación de inventario al morir en zona de evento y estética dual (Luz / Oscuridad).

## 1. Decisiones Cerradas de Jugabilidad y Mecánicas

### 1.1 Activación y Escalado
* **Disparo del evento (MVP):** Activación **manual por comandos de administrador** (los horarios automáticos quedan en *stand-by* hasta coordinarlos con el otro administrador, dejando el código preparado para añadir un temporizador o ventana horaria más adelante).
* **Cantidad de meteoritos:** Escalable por parámetro de comando o concurrencia (por defecto **1 meteorito** para el flujo habitual de 4–6 jugadores, con opción de lanzar múltiples si hay más conectados).

### 1.2 Coordenadas y Búsqueda
* **Anuncio en chat:** Se revelan coordenadas **X / Z aproximadas (error aleatorio de hasta $\pm 200$ bloques)** y **sin revelar la coordenada Y**.
* **Apoyo sensorial en tramo final:** A menos de 25–30 bloques del punto de caída, el meteorito emite partículas ascendentes y un sonido ambiental grave/cristalino para facilitar su ubicación exacta (especialmente en móvil).

### 1.3 Sello de Extracción y Ciclo de Vida (Auto-limpieza)
* **Sello térmico/oscuro:** Dura **3 minutos exactos desde el impacto**, global para todos los jugadores. Durante este tiempo el núcleo es indestructible; al cumplirse, se anuncia su estabilización y comienza la extracción.
* **Cierre y limpieza:** A los **30 minutos desde el impacto**, el evento finaliza automáticamente:
  * Se eliminan la entidad/estructura restante del meteorito y la corteza no picada.
  * Se **conservan intactos** los minerales ya extraídos por los jugadores y cualquier construcción ajena en los alrededores.

### 1.4 Cámara Cinemática (Versión MVP Segura)
* **Jugadores cercanos:** La cámara cinemática (`minecraft:free`) se activa **únicamente para jugadores dentro del área cargada cercana al impacto** que no estén en un partido de `warland_sports` ni en combate crítico, otorgándoles inmunidad temporal durante los 5–6 segundos de la secuencia.
* **Jugadores lejanos:** Reciben el sonido lejano, el mensaje dramático en pantalla y las coordenadas aproximadas en el chat, evitando problemas con terreno no cargado.

### 1.5 Reglas de Muerte, Inventario y PvP
* **Consecuencia de muerte en evento:** Al morir en la zona del evento, **el jugador conserva todo su inventario** y únicamente **pierde la posición** (reaparece en su cama/spawn y debe volver al cráter).
* **Implementación técnica de inventario:** Dado que el servidor tiene `keepInventory` desactivado por defecto en el mundo general, el script del evento gestionará la conservación/restauración del inventario específicamente para muertes ocurridas dentro del radio activo del cráter (**50 bloques**) durante los 30 minutos del evento.
* **PvP:** Habilitado exclusivamente dentro del **radio de 50 bloques** alrededor del cráter mientras el evento esté activo.

## 2. Identidad Visual, Estética y Lore

* **Origen narrativo:** Ambiguo (choque entre la Luz del Dios y la Oscuridad). No se revela su origen exacto ni se adelanta el lore del final.
* **Silueta y estructura:** Esfera voxelizada irregular y orgánica con cráteres y grietas luminosas.
* **Paleta de colores Warland 3:**
  * **Corteza exterior:** Roca espacial rugosa en tonos obsidiana profunda, pizarra negra y basalto quemado.
  * **Vetas y núcleo:** Brillo intenso en **violeta astral (`#9D4EDD`)**, **cian etéreo (`#00F5D4`)** y destellos magenta.
* **Alcance de ítems en esta primera entrega:**
  * **Incluidos:** Roca exterior de meteorito, Bloque de núcleo y Mineral/Fragmento astral bruto extraído.
  * **Aplazados para fase posterior:** Armaduras, armas y habilidades especiales.

## 3. Entorno Técnico, Versión y Coexistencia

* **Versión objetivo:** Servidor dedicado en rama **1.26** (`1.26.62.1` de pruebas, compatible confirmada con clientes hasta `1.26.65`).
* **Estrategia de desarrollo e integración:**
  * Desarrollar el MVP de forma modular bajo su propio namespace (`warland_meteor:...`) y aislado, listo para integrarse posteriormente con los addons propios del otro administrador (mobs custom, sistema de economía, plugins y sistema de seguridad de viviendas), además de `warland_sports` y la Máquina de Garra.
* **Zonas excluidas (Configurables):**
  * El sistema incluirá un arreglo/configuración explícita de zonas protegidas (por coordenadas o etiquetas) donde nunca caerá un meteorito ni se activará PvP de evento: **Templo del Dios (Spawn)**, **Zona de Comercio del Warden**, **canchas de `warland_sports` / Máquina de Garra** y **viviendas**.
  * *Nota para el MVP:* Dejar la estructura de exclusiones lista en configuración (con coordenadas placeholder/editables) para conectarla cuando se unifique el mundo y el sistema de viviendas.

## 4. Resumen de Parámetros Operativos Confirmados

| Parámetro | Valor Confirmado |
| :--- | :--- |
| **Concurrencia habitual** | 4 a 6 jugadores diarios (variable) |
| **Activación** | Manual por comandos de administrador (horarios automáticos en *stand-by*) |
| **Versión Bedrock** | Rama `1.26` (`1.26.62.1` servidor / clientes hasta `1.26.65`) |
| **Addons del servidor** | `warland_sports`, Máquina de Garra + addons del otro admin (mobs, economía, protección de casas) — *integración en fase posterior* |
| **Regla de inventario global** | `keepInventory = false` en el mundo; conservación gestionada por script solo dentro del radio del evento |
| **Sello / Duración total** | 3 minutos de sello inicial / 30 minutos de duración total antes de auto-limpieza |