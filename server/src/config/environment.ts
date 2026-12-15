export function validateEnvironment(values: Record<string, unknown>) {
  const required = ['DB_HOST', 'DB_USERNAME', 'DB_PASSWORD', 'DB_DATABASE', 'JWT_ACCESS_SECRET', 'JWT_ISSUER', 'JWT_AUDIENCE', 'FRONTEND_ORIGIN'];
  const missing = required.filter((key) => typeof values[key] !== 'string' || !values[key]);
  if (missing.length) throw new Error(`Missing required environment values: ${missing.join(', ')}`);
  const secret = String(values.JWT_ACCESS_SECRET);
  if (secret.length < 32) throw new Error('JWT_ACCESS_SECRET must be at least 32 characters.');
  const port = Number(values.DB_PORT ?? 3306);
  const appPort = Number(values.PORT ?? 3000);
  const proxyHops = Number(values.TRUST_PROXY_HOPS ?? 0);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('DB_PORT must be a valid TCP port.');
  if (!Number.isInteger(appPort) || appPort < 1 || appPort > 65535) throw new Error('PORT must be a valid TCP port.');
  if (!Number.isInteger(proxyHops) || proxyHops < 0 || proxyHops > 10) throw new Error('TRUST_PROXY_HOPS must be an integer from 0 to 10.');
  const hasRunnerUrl = typeof values.JAVA_RUNNER_URL === 'string' && values.JAVA_RUNNER_URL.length > 0;
  const hasRunnerToken = typeof values.JAVA_RUNNER_TOKEN === 'string' && values.JAVA_RUNNER_TOKEN.length > 0;
  if (hasRunnerUrl !== hasRunnerToken) throw new Error('JAVA_RUNNER_URL and JAVA_RUNNER_TOKEN must be configured together.');
  if (hasRunnerToken && String(values.JAVA_RUNNER_TOKEN).length < 32) throw new Error('JAVA_RUNNER_TOKEN must be at least 32 characters.');
  if (values.GEMINI_API_KEY !== undefined && typeof values.GEMINI_API_KEY !== 'string') throw new Error('GEMINI_API_KEY must be a string.');
  if (values.GEMINI_MODEL !== undefined && typeof values.GEMINI_MODEL !== 'string') throw new Error('GEMINI_MODEL must be a string.');
  if (values.AUTH_ENCRYPTION_PRIVATE_KEY !== undefined && typeof values.AUTH_ENCRYPTION_PRIVATE_KEY !== 'string') {
    throw new Error('AUTH_ENCRYPTION_PRIVATE_KEY must be a string.');
  }
  if (values.AUTH_ENCRYPTION_PREVIOUS_PRIVATE_KEY !== undefined && typeof values.AUTH_ENCRYPTION_PREVIOUS_PRIVATE_KEY !== 'string') {
    throw new Error('AUTH_ENCRYPTION_PREVIOUS_PRIVATE_KEY must be a string.');
  }
  const authPrivateKey = typeof values.AUTH_ENCRYPTION_PRIVATE_KEY === 'string' && values.AUTH_ENCRYPTION_PRIVATE_KEY.trim().length > 0
    ? values.AUTH_ENCRYPTION_PRIVATE_KEY
    : undefined;
  const authPreviousPrivateKey = typeof values.AUTH_ENCRYPTION_PREVIOUS_PRIVATE_KEY === 'string' && values.AUTH_ENCRYPTION_PREVIOUS_PRIVATE_KEY.trim().length > 0
    ? values.AUTH_ENCRYPTION_PREVIOUS_PRIVATE_KEY
    : undefined;
  return {
    DB_HOST: String(values.DB_HOST),
    DB_PORT: port,
    DB_USERNAME: String(values.DB_USERNAME),
    DB_PASSWORD: String(values.DB_PASSWORD),
    DB_DATABASE: String(values.DB_DATABASE),
    JWT_ACCESS_SECRET: secret,
    JWT_ISSUER: String(values.JWT_ISSUER),
    JWT_AUDIENCE: String(values.JWT_AUDIENCE),
    FRONTEND_ORIGIN: String(values.FRONTEND_ORIGIN),
    PORT: appPort,
    TRUST_PROXY_HOPS: proxyHops,
    NODE_ENV: (values.CODEIT_SERVER_START === '1' ? values.CODEIT_RUNTIME_NODE_ENV : values.NODE_ENV) as string | undefined,
    ACCESS_TOKEN_TTL: values.ACCESS_TOKEN_TTL as string | undefined,
    REFRESH_TOKEN_DAYS: Number(values.REFRESH_TOKEN_DAYS ?? 30),
    JAVA_RUNNER_URL: hasRunnerUrl ? String(values.JAVA_RUNNER_URL) : undefined,
    JAVA_RUNNER_TOKEN: hasRunnerToken ? String(values.JAVA_RUNNER_TOKEN) : undefined,
    LESSON_UPLOAD_DIR: values.LESSON_UPLOAD_DIR as string | undefined,
    GEMINI_API_KEY: values.GEMINI_API_KEY as string | undefined,
    GEMINI_MODEL: values.GEMINI_MODEL as string | undefined,
    AUTH_ENCRYPTION_PRIVATE_KEY: authPrivateKey,
    AUTH_ENCRYPTION_PREVIOUS_PRIVATE_KEY: authPreviousPrivateKey,
  };
}

export type ServerEnvironment = ReturnType<typeof validateEnvironment>;
