import type { IncomingMessage, ServerResponse } from 'node:http';
import { parse as parseQuery } from 'node:querystring';
import bodyParser from 'body-parser';
import cors from 'cors';
import etag from 'etag';
import fresh from 'fresh';
import multer from 'multer';
import type { NextApiRequest } from 'next';
import { match } from 'path-to-regexp';
import type { ServerEnvironment } from '../config/environment';
import type { AuthService } from '../identity/auth.service';
import { BadRequestException, ForbiddenException, HttpError, NotFoundException, UnauthorizedException } from './errors';
import { RateLimiter } from './rate-limit';
import type { RequestContext, Route } from './route';
import { validateDto } from './validation';

type Middleware = (request: IncomingMessage, response: ServerResponse, next: (error?: unknown) => void) => void;
const json = bodyParser.json();
const forms = bodyParser.urlencoded({ extended: true });

function apply(middleware: Middleware, request: IncomingMessage, response: ServerResponse) {
  return new Promise<void>((resolve, reject) => {
    // CORS ends preflight responses directly without calling next().
    const done = (error?: unknown) => {
      response.off('finish', done);
      response.off('close', done);
      if (error) reject(error);
      else resolve();
    };
    response.once('finish', done);
    response.once('close', done);
    try {
      middleware(request, response, done);
    } catch (error) {
      done(error);
    }
  });
}

function pdfParser(fields: number) {
  return multer({
    limits: { fileSize: 10 * 1024 * 1024, files: 1, fields, fieldSize: 20_000, parts: 1000 },
    fileFilter: (_request, file, callback) => {
      if (file.originalname.toLowerCase().endsWith('.pdf')) callback(null, true);
      else callback(new BadRequestException('Upload a PDF file.'));
    },
  }).single('file');
}

const pdfParsers = { 2: pdfParser(2), 3: pdfParser(3) };

function sendJson(request: IncomingMessage, response: ServerResponse, status: number, value: unknown) {
  const content = JSON.stringify(value);
  response.statusCode = status;
  if (content === undefined || status === 204) {
    response.end();
    return;
  }
  const tag = etag(content, { weak: true });
  if (status >= 200 && status < 300 && (request.method === 'GET' || request.method === 'HEAD') && fresh(request.headers, { etag: tag })) {
    response.statusCode = 304;
    response.setHeader('ETag', tag);
    response.end();
    return;
  }
  response.setHeader('ETag', tag);
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Content-Length', Buffer.byteLength(content));
  response.end(content);
}

function publicError(error: unknown): HttpError {
  if (error instanceof HttpError) return error;
  if (error instanceof URIError) return new BadRequestException(error.message);
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') return new HttpError(413, error.message, 'Payload Too Large');
    return new BadRequestException(error.field ? `${error.message} - ${error.field}` : error.message);
  }
  if (error instanceof Error) {
    if (error instanceof SyntaxError && 'status' in error && error.status === 400) {
      return new BadRequestException(error.message);
    }
    if ('statusCode' in error && typeof error.statusCode === 'number' && error.statusCode >= 400 && error.statusCode < 500) {
      return new HttpError(error.statusCode, error.message);
    }
    if (/^(Multipart: Boundary not found|Malformed part header|Unexpected end of form|Unexpected end of file)$/.test(error.message)) {
      return new BadRequestException(error.message === 'Unexpected end of file' ? `Multipart: ${error.message}` : error.message);
    }
  }
  console.error(error instanceof Error ? error.stack : 'Unexpected API error');
  return new HttpError(500, 'Internal server error');
}

export function createApiHandler(routes: Route[], auth: AuthService, config: ServerEnvironment) {
  const endpoints = routes.map((entry) => ({
    ...entry,
    matches: match<Record<string, string>>(`/api/v1${entry.path}`),
  }));
  const limits = new RateLimiter();
  const allowCors = cors({
    origin: (origin, callback) => {
      const local = config.NODE_ENV !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin ?? '');
      if (!origin || origin === config.FRONTEND_ORIGIN || local) callback(null, true);
      else callback(new Error('Origin is not allowed by CORS.'));
    },
    credentials: true,
  });

  return async (request: NextApiRequest, response: ServerResponse) => {
    try {
      await apply(allowCors, request, response);
      if (response.writableEnded || response.destroyed) return;
      await apply(json, request, response);
      await apply(forms, request, response);

      const method = request.method === 'HEAD' ? 'GET' : request.method;
      const url = request.url ?? '';
      const separator = url.indexOf('?');
      const path = separator === -1 ? url : url.slice(0, separator);
      const query = separator === -1 ? {} : parseQuery(url.slice(separator + 1));
      const endpoint = endpoints.find((entry) => entry.method === method && entry.matches(path));
      const matched = endpoint?.matches(path);
      if (!endpoint || !matched) throw new NotFoundException(`Cannot ${request.method} ${request.url}`);

      limits.check(request, response, `${endpoint.method} ${endpoint.path}`, endpoint.limit ?? 60, config.TRUST_PROXY_HOPS);
      const authorization = request.headers.authorization;
      const user = endpoint.auth && authorization?.startsWith('Bearer ')
        ? await auth.authenticate(authorization.slice(7))
        : undefined;
      if (endpoint.auth && !user) throw new UnauthorizedException();
      if (user && Array.isArray(endpoint.auth) && !endpoint.auth.includes(user.roleName)) {
        throw new ForbiddenException('Forbidden resource');
      }
      for (const [name, value] of Object.entries(endpoint.headers ?? {})) response.setHeader(name, value);

      const uploadRequest: NextApiRequest & { file?: Express.Multer.File } = request;
      if (endpoint.pdfFields) await apply(pdfParsers[endpoint.pdfFields], uploadRequest, response);
      if (response.destroyed) return;
      const context: RequestContext = {
        response,
        file: uploadRequest.file,
        user: () => {
          if (!user) throw new UnauthorizedException();
          return user;
        },
        param: (name) => matched.params[name],
        query: <T>(name: string) => query[name] as T | undefined,
        cookie: (name) => request.cookies[name],
        body: () => request.body,
        dto: (type) => validateDto(type, request.body),
      };
      const result = await endpoint.handle(context);
      if (!response.writableEnded) sendJson(request, response, endpoint.status ?? (endpoint.method === 'POST' ? 201 : 200), result);
    } catch (error) {
      if (response.writableEnded || response.destroyed) return;
      if (response.headersSent) {
        response.destroy();
        return;
      }
      const failure = publicError(error);
      sendJson(request, response, failure.status, failure);
    }
  };
}
