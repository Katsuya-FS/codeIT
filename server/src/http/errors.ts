import { STATUS_CODES } from 'node:http';

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly messages: string | string[] = STATUS_CODES[status] ?? 'Error',
    readonly description?: string,
  ) {
    super(typeof messages === 'string' ? messages : messages.join(', '));
  }

  toJSON() {
    if (this.description === undefined) {
      if (this.messages === STATUS_CODES[this.status] && [400, 401, 403].includes(this.status)) {
        return { message: this.messages, statusCode: this.status };
      }
      return { statusCode: this.status, message: this.messages };
    }
    return { message: this.messages, error: this.description, statusCode: this.status };
  }
}

export class BadRequestException extends HttpError {
  constructor(message?: string | string[]) { super(400, message, message === undefined ? undefined : 'Bad Request'); }
}

export class UnauthorizedException extends HttpError {
  constructor(message?: string) { super(401, message, message === undefined ? undefined : 'Unauthorized'); }
}

export class ForbiddenException extends HttpError {
  constructor(message?: string) { super(403, message, message === undefined ? undefined : 'Forbidden'); }
}

export class NotFoundException extends HttpError {
  constructor(message: string) { super(404, message, 'Not Found'); }
}

export class ConflictException extends HttpError {
  constructor(message: string) { super(409, message, 'Conflict'); }
}

export class ServiceUnavailableException extends HttpError {
  constructor(message: string) { super(503, message, 'Service Unavailable'); }
}
