import { route } from '../http/route';
import { NotFoundException } from '../http/errors';
import { IsIn } from 'class-validator';
import { AuthService } from './auth.service';
import { UserAccount } from './entities/user-account.entity';

class StatusDto { @IsIn(['active', 'inactive']) status!: 'active' | 'inactive'; }
class RoleDto { @IsIn(['Student', 'Teacher']) role!: 'Student' | 'Teacher'; }

export class AccountsController {
  constructor(private readonly auth: AuthService) {}
  list(user: UserAccount, page?: string, limit?: string, role?: string, search?: string) {
    return this.auth.listUsers(user, page, limit, role, search);
  }
  async detail(id: string, actor: UserAccount) {
    const user = await this.auth.getUser(id, actor);
    if (!user) throw new NotFoundException('Account not found.');
    return user;
  }
  setStatus(id: string, dto: StatusDto, user: UserAccount) {
    return this.auth.setUserStatus(id, dto.status, user);
  }
  setRole(id: string, dto: RoleDto, user: UserAccount) {
    return this.auth.setUserRole(id, dto.role, user);
  }
}

export const accountsRoutes = (controller: AccountsController) => [
  route('GET', '/admin/users', { auth: ['Admin', 'Super Admin'] }, ({ user, query }) => controller.list(user(), query('page'), query('limit'), query('role'), query('search'))),
  route('GET', '/admin/users/:id', { auth: ['Admin', 'Super Admin'] }, ({ param, user }) => controller.detail(param('id'), user())),
  route('PATCH', '/admin/users/:id/status', { auth: ['Admin', 'Super Admin'] }, async ({ param, dto, user }) => controller.setStatus(param('id'), await dto(StatusDto), user())),
  route('PATCH', '/admin/users/:id/role', { auth: ['Admin', 'Super Admin'] }, async ({ param, dto, user }) => controller.setRole(param('id'), await dto(RoleDto), user())),
];
