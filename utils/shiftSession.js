const HALF_HOUR = 30 * 60 * 1000;
const BOGOTA_OFFSET = -5 * 60 * 60 * 1000;

export function shiftSessionTimes(from) {
  const instant = new Date(from).getTime();
  const local = new Date(instant + BOGOTA_OFFSET);
  const day = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - BOGOTA_OFFSET;
  const boundaries = [-2, 6, 14, 22, 30].map(hour => day + hour * 60 * 60 * 1000);
  const boundary = boundaries.find(time => instant < time + HALF_HOUR);
  return { shiftEndsAt: new Date(boundary).toISOString(), expiresAt: new Date(boundary + HALF_HOUR).toISOString() };
}
