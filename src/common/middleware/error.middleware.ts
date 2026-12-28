import { NextFunction, Request, Response } from "express";
import multer from "multer";
import { ZodError } from "zod";
import { logger } from "../../config/logger";
import { Prisma } from "../../database/prisma";
import { AppException } from "../exceptions/app.exception";
import { sendError } from "../helpers/response.helper";

export function errorMiddleware(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppException) {
    sendError(res, err.statusCode, err.message, err.errors);
    return;
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      field: issue.path.map(String).join("."),
      message: issue.message,
      code: issue.code,
    }));
    sendError(res, 422, "Validation failed", details);
    return;
  }

  if (err instanceof multer.MulterError) {
    sendError(res, 400, `File upload error: ${err.message}`, [
      { field: err.field, message: err.message, code: err.code },
    ]);
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      sendError(res, 409, "Duplicate resource conflict", [
        { message: "A record with this unique identifier already exists", code: err.code },
      ]);
      return;
    }
    if (err.code === "P2025") {
      sendError(res, 404, "Requested record not found", [
        { message: "Record not found", code: err.code },
      ]);
      return;
    }
    if (err.code === "P2003") {
      sendError(res, 400, "Invalid reference to related resource", [
        { message: "Foreign key constraint failed", code: err.code },
      ]);
      return;
    }
  }

  const errorObj = err instanceof Error ? err : new Error(String(err));
  logger.error("Unhandled application error", {
    method: req.method,
    path: req.originalUrl,
    message: errorObj.message,
    stack: errorObj.stack,
  });

  sendError(res, 500, "Internal server error", []);
}
