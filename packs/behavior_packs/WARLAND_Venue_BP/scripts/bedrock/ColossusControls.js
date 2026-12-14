import * as mc from '@minecraft/server';
const marker = 'warland_venue:colossus_walk_lock_v1';
// A stable bit per direction. Never write the aggregate Movement or
// LateralMovement flags shared with other add-ons, or disable Jump.
function directions() {
    const c = mc.InputPermissionCategory;
    return [c.MoveForward, c.MoveBackward, c.MoveLeft, c.MoveRight];
}
const retry = new Map();
export function restoreColossusControls(p) {
    if (!p.isValid)
        return;
    try {
        let mask = p.getDynamicProperty(marker);
        if (mask === undefined) {
            retry.delete(p.id);
            return;
        }
        if (typeof mask !== 'number' || !Number.isInteger(mask) || mask < 1 || mask > 15)
            return;
        const permissions = p.inputPermissions;
        for (const [i, category] of directions().entries()) {
            const bit = 1 << i;
            if (!(mask & bit))
                continue;
            if (!permissions.isPermissionCategoryEnabled(category))
                permissions.setPermissionCategory(category, true);
            mask &= ~bit;
            p.setDynamicProperty(marker, mask || undefined);
        }
        retry.delete(p.id);
    }
    catch {
        retry.set(p.id, p);
    }
}
export function retryColossusControls() {
    for (const [id, p] of retry) {
        if (p.isValid)
            restoreColossusControls(p);
        else
            retry.delete(id);
    }
}
export function lockColossusControls(p) {
    const permissions = p.inputPermissions, c = mc.InputPermissionCategory, keys = directions();
    if (p.getDynamicProperty(marker) !== undefined || !permissions ||
        ![c.Camera, c.Jump, c.Movement, c.LateralMovement, ...keys].every(k => permissions.isPermissionCategoryEnabled(k)))
        return false;
    let mask = 0;
    try {
        for (const [i, category] of keys.entries()) {
            // Persist before each native call. Failure halfway only releases our own bits.
            mask |= 1 << i;
            p.setDynamicProperty(marker, mask);
            permissions.setPermissionCategory(category, false);
        }
        return true;
    }
    catch {
        restoreColossusControls(p);
        return false;
    }
}
