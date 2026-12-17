# Propuesta: la agenda de Venue como archivo de namespace propio

`ui/warland_venue_agenda.json` (namespace `warland_venue_agenda`, 7 controles) se generó con
`npm run extraer -- --addon venue --interfaz agenda --out propuestas/venue_agenda` desde el `server_form.json` de
Venue (solo lectura). Mismas reglas que `propuestas/exp_journal/README.md`: referencias internas reescritas, `once`
integrado, panel raíz sin filtro `#visible`.

**No está adoptada**: `venue/agenda` sigue `inline` en el registro hasta que Dark ordene migrarla. Entonces: Venue
copia el archivo a su RP, lo añade a `_ui_defs.json`, retira su `server_form.json`, y Warland API cambia el registro a
`{"kind": "namespace", "control": "warland_venue_agenda.warland_venue_agenda"}` (instalando Venue primero o a la vez).
