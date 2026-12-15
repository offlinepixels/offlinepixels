// Why: kept picks belong to one browser tab; sessionStorage survives a reload of that tab but not other tabs or closing it.
export function tabId() {
  let id = sessionStorage.getItem('tab');
  if (!id) { id = Math.random().toString(36).slice(2); sessionStorage.setItem('tab', id); }
  return id;
}
