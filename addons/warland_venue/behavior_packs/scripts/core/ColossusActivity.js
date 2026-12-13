/** Read-only occupancy shared with the meteor and smith without importing their adapters. */
let busy = () => false;
export const colossiBusy = () => busy();
export function bindColossusActivity(read) { busy = read; }
