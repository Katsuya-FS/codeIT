import { plainToInstance } from 'class-transformer';
import { validate, type ValidationError } from 'class-validator';
import { BadRequestException } from './errors';
import type { Dto } from './route';

function stripPrototypeKeys(value: unknown) {
  if (!value || typeof value !== 'object') return;
  const record = value as Record<string, unknown>;
  for (const key of ['__proto__', 'prototype', 'constructor']) {
    if (Object.hasOwn(record, key)) delete record[key];
  }
  for (const child of Object.values(record)) stripPrototypeKeys(child);
}

function messages(errors: ValidationError[], parent = ''): string[] {
  return errors.flatMap((error) => [
    ...messages(error.children ?? [], `${parent}${error.property}.`),
    ...Object.values(error.constraints ?? {}).map((message) => parent + message),
  ]);
}

export async function validateDto<T extends object>(type: Dto<T>, body: unknown): Promise<T> {
  const isObject = typeof body === 'object' && body !== null && !Array.isArray(body);
  if (isObject) stripPrototypeKeys(body);
  const dto = plainToInstance(type, isObject ? body : {});
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: false,
    validationError: { target: false, value: false },
  });
  if (errors.length) throw new BadRequestException(messages(errors));
  if (body != null && !isObject) throw new BadRequestException(['Validation failed (object is expected)']);
  return dto;
}
