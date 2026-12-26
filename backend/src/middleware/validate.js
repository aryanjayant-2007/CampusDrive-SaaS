import { ApiError } from '../utils/ApiError.js';

/**
 * Zod request validation middleware.
 * Validates `body`, `query`, and/or `params` and replaces them with parsed values.
 */
export const validate = ({ body, query, params } = {}) => (req, _res, next) => {
  try {
    if (params) {
      const result = params.safeParse(req.params);
      if (!result.success) {
        return next(
          ApiError.unprocessable(
            'Invalid route parameters',
            result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
          )
        );
      }
      req.params = result.data;
    }

    if (query) {
      const result = query.safeParse(req.query);
      if (!result.success) {
        return next(
          ApiError.unprocessable(
            'Invalid query parameters',
            result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
          )
        );
      }
      req.query = result.data;
    }

    if (body) {
      const result = body.safeParse(req.body);
      if (!result.success) {
        return next(
          ApiError.unprocessable(
            'Invalid request body',
            result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
          )
        );
      }
      req.body = result.data;
    }

    return next();
  } catch (err) {
    return next(err);
  }
};
