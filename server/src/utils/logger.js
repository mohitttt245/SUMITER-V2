// Callers supply only fixed event names and explicitly selected operational fields.
export function log(event, fields = {}) {
  console.log(JSON.stringify({ timestamp: new Date().toISOString(), event, ...fields }));
}
