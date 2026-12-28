import { Response } from "express";
import { ApiErrorDetail } from "../exceptions/app.exception";
import { ApiErrorResponse, ApiSuccessResponse, PaginationMeta } from "../interfaces/api-response.interface";
import { buildPaginationMeta } from "./pagination.helper";

export function sendSuccess<T>(
  res: Response,
  data: T,
  message = "Data retrieved successfully",
  statusCode = 200,
  meta: PaginationMeta | Record<string, unknown> | null = null,
): Response<ApiSuccessResponse<T>> {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    meta,
  });
}

export function sendCreated<T>(
  res: Response,
  data: T,
  message = "Resource created successfully",
): Response<ApiSuccessResponse<T>> {
  return sendSuccess(res, data, message, 201, null);
}

export function sendPaginated<T>(
  res: Response,
  items: T[],
  page: number,
  limit: number,
  total: number,
  message = "Data retrieved successfully",
): Response<ApiSuccessResponse<T[]>> {
  return sendSuccess(res, items, message, 200, buildPaginationMeta(page, limit, total));
}

export function sendError(
  res: Response,
  statusCode: number,
  message: string,
  errors: ApiErrorDetail[] = [],
): Response<ApiErrorResponse> {
  return res.status(statusCode).json({
    success: false,
    message,
    errors,
  });
}
