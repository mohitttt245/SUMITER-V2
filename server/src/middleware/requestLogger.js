export function requestLogger(logger) {
  return (req, res, next) => {
    const start = performance.now();
    res.once('close', () => {
      logger('http.request', {
        requestId: res.locals.requestId,
        method: req.method,
        route: req.route?.path ?? 'unmatched',
        status: res.statusCode,
        completed: res.writableFinished,
        durationMs: Math.round(performance.now() - start),
      });
    });
    next();
  };
}
