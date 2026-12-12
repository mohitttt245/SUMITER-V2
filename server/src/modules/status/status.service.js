export function health() {
  return { status: 'ok', service: 'sumitr-api', timestamp: new Date().toISOString() };
}

export function readiness(isReady) {
  const ready = isReady();
  return { ready, database: ready ? 'connected' : 'disconnected' };
}
