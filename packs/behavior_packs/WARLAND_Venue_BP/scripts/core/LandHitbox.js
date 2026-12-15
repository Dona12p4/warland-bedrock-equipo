// BDS 1.26.70 applies custom_hit_test pivots in world axes. Each entry is a
// heading and a pair of slopes (front/rear in percent), not a second actor.
export const landYawSteps = { geode_colossus: 48, astral_centipede: 64 };
const flatAndSlopes = [[0, 0], [25, 25], [-25, -25], [50, 50], [-50, -50]];
export const landGrades = {
    geode_colossus: flatAndSlopes,
    astral_centipede: [...flatAndSlopes, [25, -25], [-25, 25]]
};
export const landBase = 'warland_venue:duel_body';
export const landReset = 'warland_venue:clear_land_body';
export function landGroup(heading, grade) {
    return heading === 0 && grade === 0 ? landBase : landBase + '_' + heading + '_' + grade;
}
export function landProjection(kind, yaw, front, rear) {
    const count = landYawSteps[kind];
    let heading = (Math.round(yaw * count / 360) % count + count) % count;
    // Only the centipede is symmetric end-to-end. A half turn also swaps
    // front and rear and reverses the sign of the longitudinal gradients.
    if (kind === 'astral_centipede' && heading >= count / 2) {
        heading -= count / 2;
        const old = front;
        front = -rear;
        rear = -old;
    }
    const grades = landGrades[kind];
    let grade = 0, best = Infinity;
    for (let i = 0; i < grades.length; i++) {
        const [f, r] = grades[i];
        const cost = (front - f) ** 2 + (rear - r) ** 2;
        if (cost < best) {
            best = cost;
            grade = i;
        }
    }
    const angle = heading * 2 * Math.PI / count;
    return { key: landGroup(heading, grade), dx: -Math.sin(angle), dz: Math.cos(angle), front: grades[grade][0], rear: grades[grade][1] };
}
export function landProfile(kind, yaw, front, rear) {
    return landProjection(kind, yaw, front, rear).key;
}
