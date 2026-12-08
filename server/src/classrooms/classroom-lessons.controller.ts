import type { ServerResponse } from 'node:http';
import { route } from '../http/route';
import { sendPdf } from '../http/pdf';
import { UserAccount } from '../identity/entities/user-account.entity';
import { ClassroomLessonsService, ClassroomPdf } from './classroom-lessons.service';

export class ClassroomLessonsController {
  constructor(private readonly lessons: ClassroomLessonsService) {}

  listTeacher(user: UserAccount, classroomId: string) { return this.lessons.listTeacher(user, classroomId); }

  post(user: UserAccount, classroomId: string, body: { title?: string; description?: string }, file?: ClassroomPdf) {
    return this.lessons.post(user, classroomId, body, file);
  }

  listStudent(user: UserAccount, classroomId: string) { return this.lessons.listStudent(user, classroomId); }

  async teacherFile(user: UserAccount, postId: string, response: ServerResponse) { sendPdf(response, await this.lessons.fileForTeacher(user, postId)); }

  async studentFile(user: UserAccount, classroomId: string, postId: string, response: ServerResponse) { sendPdf(response, await this.lessons.fileForStudent(user, classroomId, postId)); }
}

export const classroomLessonsRoutes = (controller: ClassroomLessonsController) => [
  route('GET', '/classrooms/:classroomId/lessons/teacher', { auth: ['Teacher'] }, ({ user, param }) => controller.listTeacher(user(), param('classroomId'))),
  route('POST', '/classrooms/:classroomId/lessons', { auth: ['Teacher'], limit: 5, pdfFields: 2 }, ({ user, param, body, file }) => controller.post(user(), param('classroomId'), body(), file)),
  route('GET', '/classrooms/:classroomId/lessons/student', { auth: ['Student'] }, ({ user, param }) => controller.listStudent(user(), param('classroomId'))),
  route('GET', '/classrooms/:classroomId/lessons/:postId/teacher-file', { auth: ['Teacher'] }, ({ user, param, response }) => controller.teacherFile(user(), param('postId'), response)),
  route('GET', '/classrooms/:classroomId/lessons/:postId/student-file', { auth: ['Student'] }, ({ user, param, response }) => controller.studentFile(user(), param('classroomId'), param('postId'), response)),
];
