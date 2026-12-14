import type { ServerResponse } from 'node:http';
import { route } from '../http/route';
import { sendPdf } from '../http/pdf';
import { UserAccount } from '../identity/entities/user-account.entity';
import { LessonPdfUpload, LessonSubmissionsService } from './lesson-submissions.service';

export class TeacherLessonSubmissionsController {
  constructor(private readonly submissions: LessonSubmissionsService) {}

  modules(user: UserAccount) {
    return this.submissions.listPublishedModules(user);
  }

  listMine(user: UserAccount) {
    return this.submissions.listTeacherSubmissions(user);
  }

  submit(user: UserAccount, body: { title?: string; description?: string; moduleId?: string }, file?: LessonPdfUpload) {
    return this.submissions.submit(user, body, file);
  }

  async ownFile(user: UserAccount, id: string, response: ServerResponse) {
    sendPdf(response, await this.submissions.teacherFile(id, user));
  }
}

export const teacherLessonSubmissionsRoutes = (controller: TeacherLessonSubmissionsController) => [
  route('GET', '/teacher/lesson-submissions/modules', { auth: ['Teacher', 'Super Admin'] }, ({ user }) => controller.modules(user())),
  route('GET', '/teacher/lesson-submissions', { auth: ['Teacher', 'Super Admin'] }, ({ user }) => controller.listMine(user())),
  route('POST', '/teacher/lesson-submissions', { auth: ['Teacher', 'Super Admin'], limit: 5, pdfFields: 3 }, ({ user, body, file }) => controller.submit(user(), body(), file)),
  route('GET', '/teacher/lesson-submissions/:id/file', { auth: ['Teacher', 'Super Admin'] }, ({ user, param, response }) => controller.ownFile(user(), param('id'), response)),
];

export class AdminLessonSubmissionsController {
  constructor(private readonly submissions: LessonSubmissionsService) {}

  list(status = 'pending', page = '1', limit = '25', search = '', order = 'newest') {
    return this.submissions.listForAdmin(status, page, limit, search, order);
  }

  detail(id: string) {
    return this.submissions.detailForAdmin(id);
  }

  async file(id: string, response: ServerResponse) {
    sendPdf(response, await this.submissions.adminFile(id));
  }

  approve(user: UserAccount, id: string) {
    return this.submissions.approve(id, user);
  }

  reject(user: UserAccount, id: string, body: { reason?: string }) {
    return this.submissions.reject(id, user, body.reason ?? '');
  }
}

export const adminLessonSubmissionsRoutes = (controller: AdminLessonSubmissionsController) => [
  route('GET', '/admin/dashboard/submissions', { auth: ['Super Admin'] }, ({ query }) => controller.list(query('status'), query('page'), query('limit'), query('search'), query('order'))),
  route('GET', '/admin/dashboard/submissions/:id', { auth: ['Super Admin'] }, ({ param }) => controller.detail(param('id'))),
  route('GET', '/admin/dashboard/submissions/:id/file', { auth: ['Super Admin'] }, ({ param, response }) => controller.file(param('id'), response)),
  route('POST', '/admin/dashboard/submissions/:id/approve', { auth: ['Super Admin'], limit: 30 }, ({ user, param }) => controller.approve(user(), param('id'))),
  route('POST', '/admin/dashboard/submissions/:id/reject', { auth: ['Super Admin'], limit: 30 }, ({ user, param, body }) => controller.reject(user(), param('id'), body())),
];

export class ApprovedLessonFileController {
  constructor(private readonly submissions: LessonSubmissionsService) {}

  async file(user: UserAccount, id: string, response: ServerResponse) {
    sendPdf(response, await this.submissions.studentLessonFile(id, user.id));
  }
}

export const approvedLessonFileRoutes = (controller: ApprovedLessonFileController) => [
  route('GET', '/lessons/:id/file', { auth: true }, ({ user, param, response }) => controller.file(user(), param('id'), response)),
];
