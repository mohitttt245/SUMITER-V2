import { sendSuccess, sendError } from '../../utils/ApiResponse.js';
import { ApiError } from '../../utils/ApiError.js';
import { health, readiness } from './status.service.js';

export function getHealth(_req, res) {
  return sendSuccess(res, 'Service is running', { ...health(), requestId: res.locals.requestId });
}

export function getReadiness(isReady) {
  return (_req, res) => {
    const status = readiness(isReady);
    if (!status.ready) {
      return sendError(res, new ApiError(503, 'NOT_READY', 'Database is not ready'), status);
    }
    return sendSuccess(res, 'Service is ready', status);
  };
}
