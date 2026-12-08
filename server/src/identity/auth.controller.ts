import type { ServerResponse } from 'node:http';
import { serialize } from 'cookie';
import { route } from '../http/route';
import type { ServerEnvironment } from '../config/environment';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

export class AuthController {
  private readonly cookieOptions;
  constructor(private readonly auth: AuthService, config: ServerEnvironment) {
    this.cookieOptions = { httpOnly: true, secure: config.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/api/v1/auth' };
  }

  async register(dto: RegisterDto, response: ServerResponse) {
    return this.respond(await this.auth.register(dto), response);
  }

  async login(dto: LoginDto, response: ServerResponse) {
    return this.respond(await this.auth.login(dto), response);
  }

  async refresh(refreshToken: string | undefined, response: ServerResponse) {
    return this.respond(await this.auth.refresh(refreshToken ?? ''), response);
  }

  async logout(refreshToken: string | undefined, response: ServerResponse) {
    await this.auth.logout(refreshToken);
    response.setHeader('Set-Cookie', serialize('codeit_refresh', '', { ...this.cookieOptions, expires: new Date(1) }));
  }

  private respond(result: Awaited<ReturnType<AuthService['login']>>, response: ServerResponse) {
    const maxAge = 30 * 86_400;
    response.setHeader('Set-Cookie', serialize('codeit_refresh', result.refreshToken, {
      ...this.cookieOptions,
      maxAge,
      expires: new Date(Date.now() + maxAge * 1000),
    }));
    return { accessToken: result.accessToken, user: result.user };
  }
}

export const authRoutes = (controller: AuthController) => [
  route('POST', '/auth/register', { limit: 5 }, async ({ dto, response }) => controller.register(await dto(RegisterDto), response)),
  route('POST', '/auth/login', { limit: 5, status: 200 }, async ({ dto, response }) => controller.login(await dto(LoginDto), response)),
  route('POST', '/auth/refresh', { status: 200 }, ({ cookie, response }) => controller.refresh(cookie('codeit_refresh'), response)),
  route('POST', '/auth/logout', { status: 204 }, ({ cookie, response }) => controller.logout(cookie('codeit_refresh'), response)),
];
