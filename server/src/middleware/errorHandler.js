import { ApiError } from '../utils/ApiError.js';
import { sendError } from '../utils/ApiResponse.js';

const parserErrors = new Map([
  ['entity.parse.failed', new ApiError(400, 'INVALID_JSON', 'Invalid JSON body')],
  ['entity.too.large', new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large')],
  ['charset.unsupported', new ApiError(415, 'UNSUPPORTED_CHARSET', 'Unsupported character set')],
  ['encoding.unsupported', new ApiError(415, 'UNSUPPORTED_ENCODING', 'Unsupported encoding')],
]);

export function errorHandler(error, _req, res, next) {
  if (res.headersSent) return next(error);
  const safeError =
    error instanceof ApiError
      ? error
      : (parserErrors.get(error?.type) ?? new ApiError(500, 'INTERNAL_ERROR', 'Request failed'));
  return sendError(res, safeError);
}
