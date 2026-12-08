import { route } from '../http/route';
import { AuthService } from './auth.service';
import { UserAccount } from './entities/user-account.entity';

export class RoleRequestsController {
  constructor(private readonly auth: AuthService) {}

  requestTeacherRole(user: UserAccount) {
    return this.auth.requestTeacherRole(user);
  }

  listRequests(status?: string, page?: string, limit?: string) {
    return this.auth.listRoleRequests(status, page, limit);
  }

  approve(id: string, user: UserAccount) {
    return this.auth.decideRoleRequest(id, user, 'approved');
  }

  reject(id: string, user: UserAccount) {
    return this.auth.decideRoleRequest(id, user, 'rejected');
  }
}

export const roleRequestsRoutes = (controller: RoleRequestsController) => [
  route('POST', '/role-requests', { auth: ['Student'] }, ({ user }) => controller.requestTeacherRole(user())),
  route('GET', '/admin/role-requests', { auth: ['Admin', 'Super Admin'] }, ({ query }) => controller.listRequests(query('status'), query('page'), query('limit'))),
  route('POST', '/admin/role-requests/:id/approve', { auth: ['Admin', 'Super Admin'], status: 200 }, ({ param, user }) => controller.approve(param('id'), user())),
  route('POST', '/admin/role-requests/:id/reject', { auth: ['Admin', 'Super Admin'], status: 200 }, ({ param, user }) => controller.reject(param('id'), user())),
];
