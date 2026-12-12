export function sendSuccess(res, message, data) {
  return res.json({ success: true, message, data });
}

export function sendError(res, error, data) {
  return res.status(error.status).json({
    success: false,
    message: error.message,
    code: error.code,
    requestId: res.locals.requestId,
    data,
  });
}
