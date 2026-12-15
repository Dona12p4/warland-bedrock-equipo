**1) `v.cosv` y convención Bedrock:**
La fórmula actual de `v.cosv` **es correcta** en signo y convención:
- Cámara Bedrock: `q.camera_rotation(0)` es pitch (`<0` arriba, `>0` abajo) y `q.camera_rotation(1)` es yaw (`0` = `+Z` Sur, `+90` = `-X` Oeste). Vector vista: `(-sin(cy)*cos(cp), -sin(cp), cos(cy)*cos(cp))`.
- Emblema: `v.yaw = atan2(dx, -dz)` (`0` = `-Z` Norte, `+90` = `+X` Este) y `v.pitch > 0` arriba (`+Y`). Vector emblema: `(sin(vy)*cos(vp), sin(vp), -cos(vy)*cos(vp))`.
- Producto punto (sin cambios):
```molang
v.cosv=math.cos(v.pitch)*math.cos(q.camera_rotation(0))*math.cos(v.yaw-180-q.camera_rotation(1))-math.sin(v.pitch)*math.sin(q.camera_rotation(0));
```

**2) Persistencia de `v.vis`:**
Sí: `v.*` persiste entre frames en esa entidad cliente mientras no se descargue del cliente ni se re-spawnee, y en Molang una variable no definida evalúa a `0` en el primer frame. Aun así, conviene usar `?? 0` y `q.delta_time` (sin `delta_time`, `±0.04/frame` tarda ~0.2s a 120 FPS y ~0.8s a 30 FPS):
```molang
v.live=v.on>0||(v.vis??0)>0.003;
v.vis=(v.vis??0)+math.clamp(v.want-(v.vis??0),-q.delta_time*4,q.delta_time*4);
```

**3) Hueso `digits` y `v.detail`:**
En el JSON pegado `digits` no tiene `scale` (hereda `1` de `pivot`). Si en tu archivo tiene `"scale": "v.detail"` y `v.detail` ya no se define, Molang evalúa `v.detail` a `0` y **todos los dígitos `d0–d7` quedan invisibles**.
Corrección en `animations`: elimina `"scale": "v.detail"` o pon `"scale": 1` (ya se escala desde `pivot`).

**4) Otros posibles fallos:**
- **Array por `star_species`:** `Array.emblems[v.sp]` falla si `star_species` es `enum/string` (solo indexa enteros `0–7`). Si es `int`, protégelo:
  `"textures": ["Array.emblems[math.clamp(math.floor(v.sp),0,7)]"]`
- **`uv_anim`:** Exige `"USE_UV_ANIM"` en `+defines` del material `warland_event_star`; sin él, `d0–d7` dibujan el atlas completo.
- **`part_visibility`:** Válido (9 draw calls); verifica que los cubos estén dentro de `star` y `d0–d7`, no en `pivot`/`digits`.
- **Rotación de `pivot` de canto:** `[v.pitch, v.yaw, 0]` sigue la convención `look_at_target` de Bedrock (`+rx` inclina `-Z` hacia abajo mirando a la cámara; `+ry` gira `-Z` hacia `-X` Oeste cuando el pivot está al Este `+X`). Quedará **de canto** si:
  1. El quad en `.geo.json` no está en el plano XY mirando a `-Z` (ej. modelado en YZ/XZ).
  2. La entidad ancla tiene `q.body_y_rotation != 0` (ej. `90°`): debe mantenerse con rotación Y=`0`, o restar `q.body_y_rotation` en `v.yaw` y rotar `pivot.position`.
  3. El `pivot` del hueso en `.geo.json` no está en `[0, 0, 0]`.
- **`should_update_bones_and_effects_offscreen`:** Necesario y correcto, pero si la entidad en `cabeza+5` tiene hitbox pequeño y sale del frustum al mirar abajo, Bedrock puede hacer culling de toda la entidad; amplía su AABB o acércala a la cabeza.
- **`v.inv`:** Fijo en `1` es inocuo; si lo cambias para alejar/acercar el plano, multiplica `pivot.scale` por `v.inv`.
