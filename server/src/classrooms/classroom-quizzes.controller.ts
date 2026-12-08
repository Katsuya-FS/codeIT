import { route } from '../http/route';
import { UserAccount } from '../identity/entities/user-account.entity';
import { ClassroomQuizzesService } from './classroom-quizzes.service';

export class ClassroomQuizzesController {
  constructor(private readonly quizzes: ClassroomQuizzesService) {}

  create(user: UserAccount, classroomId: string, body: Record<string, unknown>) {
    return this.quizzes.create(user, classroomId, body);
  }

  listTeacher(user: UserAccount, classroomId: string) { return this.quizzes.listTeacher(user, classroomId); }

  listStudent(user: UserAccount, classroomId: string) { return this.quizzes.listStudent(user, classroomId); }

  getTeacherQuiz(user: UserAccount, classroomId: string, quizId: string) {
    return this.quizzes.getTeacherQuiz(user, classroomId, quizId);
  }

  update(user: UserAccount, classroomId: string, quizId: string, body: Record<string, unknown>) {
    return this.quizzes.update(user, classroomId, quizId, body);
  }

  results(user: UserAccount, classroomId: string, quizId: string) {
    return this.quizzes.results(user, classroomId, quizId);
  }

  start(user: UserAccount, classroomId: string, quizId: string) {
    return this.quizzes.startOrResume(user, classroomId, quizId);
  }

  answer(user: UserAccount, classroomId: string, quizId: string, body: { questionId?: string; choiceId?: string }) {
    return this.quizzes.saveAnswer(user, classroomId, quizId, body);
  }

  submit(user: UserAccount, classroomId: string, quizId: string) {
    return this.quizzes.submit(user, classroomId, quizId);
  }
}

export const classroomQuizzesRoutes = (controller: ClassroomQuizzesController) => [
  route('POST', '/classrooms/:classroomId/quizzes', { auth: ['Teacher'] }, ({ user, param, body }) => controller.create(user(), param('classroomId'), body())),
  route('GET', '/classrooms/:classroomId/quizzes/teacher', { auth: ['Teacher'] }, ({ user, param }) => controller.listTeacher(user(), param('classroomId'))),
  route('GET', '/classrooms/:classroomId/quizzes/student', { auth: ['Student'] }, ({ user, param }) => controller.listStudent(user(), param('classroomId'))),
  route('GET', '/classrooms/:classroomId/quizzes/:quizId/teacher', { auth: ['Teacher'] }, ({ user, param }) => controller.getTeacherQuiz(user(), param('classroomId'), param('quizId'))),
  route('PATCH', '/classrooms/:classroomId/quizzes/:quizId', { auth: ['Teacher'] }, ({ user, param, body }) => controller.update(user(), param('classroomId'), param('quizId'), body())),
  route('GET', '/classrooms/:classroomId/quizzes/:quizId/results', { auth: ['Teacher'] }, ({ user, param }) => controller.results(user(), param('classroomId'), param('quizId'))),
  route('POST', '/classrooms/:classroomId/quizzes/:quizId/attempt', { auth: ['Student'] }, ({ user, param }) => controller.start(user(), param('classroomId'), param('quizId'))),
  route('POST', '/classrooms/:classroomId/quizzes/:quizId/attempt/answers', { auth: ['Student'], limit: 120 }, ({ user, param, body }) => controller.answer(user(), param('classroomId'), param('quizId'), body())),
  route('POST', '/classrooms/:classroomId/quizzes/:quizId/attempt/submit', { auth: ['Student'], limit: 10 }, ({ user, param }) => controller.submit(user(), param('classroomId'), param('quizId'))),
];
