// The named rooms and their readings, kept only in this browser under the name clap-check. No sound is ever stored.
const KEY = 'clap-check', MOST = 20;
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const good = room => typeof room?.name === 'string' && Array.isArray(room.checks) && room.checks.length && room.checks.every(c => c?.middle?.time > 0 && c.low && c.high);

export function loadRooms() {
  try { const rooms = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(rooms) ? rooms.filter(good) : []; } catch { return []; }
}
// False when the browser refuses to store (private window, storage full)
export function saveRooms(rooms) {
  try { localStorage.setItem(KEY, JSON.stringify(rooms)); return true; } catch { return false; }
}
export const findRoom = (rooms, name) => rooms.find(room => same(room.name, name));
export function addCheck(rooms, name, check) {
  let room = findRoom(rooms, name);
  if (!room) rooms.push(room = { name: name.trim(), checks: [] });
  // The first check stays, so the whole way from the start can be shown
  if (room.checks.length >= MOST) room.checks.splice(1, 1);
  room.checks.push(check);
  return room;
}
