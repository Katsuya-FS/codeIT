import type { ServerResponse } from 'node:http';
import type { UserAccount } from '../identity/entities/user-account.entity';

export type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';
export type Role = 'Student' | 'Teacher' | 'Admin' | 'Super Admin';
export type Dto<T extends object> = new () => T;
export type PdfUpload = { buffer: Buffer; originalname: string; mimetype: string; size: number };

export interface RequestContext {
  readonly response: ServerResponse;
  readonly file?: PdfUpload;
  user(): UserAccount;
  param(name: string): string;
  query<T = string>(name: string): T | undefined;
  cookie(name: string): string | undefined;
  body<T>(): T;
  dto<T extends object>(type: Dto<T>): Promise<T>;
}

export interface RouteOptions {
  auth?: true | readonly Role[];
  status?: number;
  limit?: number;
  pdfFields?: 2 | 3;
  headers?: Record<string, string>;
}

export function route(
  method: Method,
  path: string,
  options: RouteOptions,
  handle: (context: RequestContext) => unknown,
) {
  return { method, path, ...options, handle };
}

export type Route = ReturnType<typeof route>;
