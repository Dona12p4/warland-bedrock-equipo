import { world } from '@minecraft/server';
import { Journal } from '../core/Persistence.js';
import { initialSchedule, assertStoredSchedule, assertSchedule, migrateSchedule } from '../core/EventSchedule.js';
import { SMITH_VISIT } from '../config/SmithVisit.js';
const journal = new Journal(world, assertStoredSchedule, SMITH_VISIT.scheduleKey);
let state;
export function eventSettings() {
    if (state)
        return state;
    const stored = journal.read();
    if (!stored)
        return state = initialSchedule(Date.now());
    if ('nextRift' in stored)
        return state = stored;
    const next = migrateSchedule(stored, Date.now());
    saveEventSettings(next);
    return next;
}
export function saveEventSettings(next) { assertSchedule(next); journal.write(next); state = next; }
