// Why: the home page search shows a tool when every typed word appears somewhere in its text.
export function matchesQuery(text, query) {
  const hay = text.toLowerCase();
  return query.toLowerCase().split(/\s+/).every(word => hay.includes(word));
}
