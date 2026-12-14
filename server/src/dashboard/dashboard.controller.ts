import { route } from '../http/route';
import { DashboardService } from './dashboard.service';

export const dashboardRoutes = (service: DashboardService) => [
  route('GET', '/me/dashboard', { auth: ['Student', 'Teacher'], headers: { 'Cache-Control': 'private, no-store' } },
    ({ user }) => service.summary(user())),
];
