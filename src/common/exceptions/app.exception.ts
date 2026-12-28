export interface ApiErrorDetail {
  field?: string;
  message: string;
  code?: string;
}

export class AppException extends Error {
  public readonly statusCode: number;
  public readonly errors: ApiErrorDetail[];

  constructor(statusCode: number, message: string, errors: ApiErrorDetail[] = []) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.errors = errors;
    Error.captureStackTrace?.(this, this.constructor);
  }
}

export class BadRequestException extends AppException {
  constructor(message = "Bad request", errors: ApiErrorDetail[] = []) {
    super(400, message, errors);
  }
}

export class UnauthorizedException extends AppException {
  constructor(message = "Unauthorized", errors: ApiErrorDetail[] = []) {
    super(401, message, errors);
  }
}

export class ForbiddenException extends AppException {
  constructor(message = "Forbidden", errors: ApiErrorDetail[] = []) {
    super(403, message, errors);
  }
}

export class NotFoundException extends AppException {
  constructor(message = "Resource not found", errors: ApiErrorDetail[] = []) {
    super(404, message, errors);
  }
}

export class ConflictException extends AppException {
  constructor(message = "Resource conflict", errors: ApiErrorDetail[] = []) {
    super(409, message, errors);
  }
}

export class ValidationException extends AppException {
  constructor(message = "Validation failed", errors: ApiErrorDetail[] = []) {
    super(422, message, errors);
  }
}
