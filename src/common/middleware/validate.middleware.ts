import { NextFunction, Request, Response } from "express";
import { ZodType } from "zod";
import { ValidationException } from "../exceptions/app.exception";

export interface ValidationSchemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

export interface ValidatedRequest<
  TBody = unknown,
  TQuery = unknown,
  TParams = unknown,
> extends Request {
  validated?: {
    body?: TBody;
    query?: TQuery;
    params?: TParams;
  };
}

export function validateRequest(schemas: ValidationSchemas) {
  return (req: ValidatedRequest, _res: Response, next: NextFunction): void => {
    const errors: Array<{ field?: string; message: string; code?: string }> = [];
    req.validated = req.validated ?? {};

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        for (const issue of result.error.issues) {
          errors.push({
            field: ["params", ...issue.path.map(String)].join("."),
            message: issue.message,
            code: issue.code,
          });
        }
      } else {
        req.validated.params = result.data;
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        for (const issue of result.error.issues) {
          errors.push({
            field: ["query", ...issue.path.map(String)].join("."),
            message: issue.message,
            code: issue.code,
          });
        }
      } else {
        req.validated.query = result.data;
      }
    }

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body ?? {});
      if (!result.success) {
        for (const issue of result.error.issues) {
          errors.push({
            field: issue.path.length > 0 ? issue.path.map(String).join(".") : "body",
            message: issue.message,
            code: issue.code,
          });
        }
      } else {
        req.body = result.data;
        req.validated.body = result.data;
      }
    }

    if (errors.length > 0) {
      throw new ValidationException("Validation failed", errors);
    }

    next();
  };
}
