// Sends one named event to Google Analytics (through Tag Manager's dataLayer) so we learn which tools and options people use. Only plain words and counts go in: never file names, contents, or sizes.
export function track(event, params = {}) {
  const safe = {};
  for (const [k, v] of Object.entries(params)) {
    if (typeof v === 'number' || typeof v === 'boolean') safe[k] = v;
    else if (typeof v === 'string') safe[k] = v.slice(0, 40);
  }
  (window.dataLayer = window.dataLayer || []).push({ event, tool: location.pathname.replace(/\//g, '') || 'home', ...safe });
}
