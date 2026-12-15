// Why: the camera can start on its own only when the visitor already allowed it, so nobody gets a surprise permission prompt.
export async function cameraAllowed() {
  try { return (await navigator.permissions.query({ name: 'camera' })).state === 'granted'; } catch { return false; }
}
