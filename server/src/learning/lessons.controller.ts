import { route } from '../http/route';
import { UserAccount } from '../identity/entities/user-account.entity';
import { CompleteLessonDto } from './dto/complete-lesson.dto';
import { LearningService } from './learning.service';

export class LessonsController {
  constructor(private readonly learning: LearningService) {}
  modules() { return this.learning.listModules(); }
  lesson(user: UserAccount, id: string) { return this.learning.getLesson(user.id, id); }
  complete(user: UserAccount, id: string, dto: CompleteLessonDto) {
    return this.learning.completeLesson(user.id, id, dto.lessonVersionId);
  }
  progress(user: UserAccount) { return this.learning.getProgress(user.id); }
}

export const lessonsRoutes = (controller: LessonsController) => [
  route('GET', '/lessons', { auth: true }, () => controller.modules()),
  route('GET', '/lessons/:id', { auth: true }, ({ user, param }) => controller.lesson(user(), param('id'))),
  route('POST', '/lessons/:id/completions', { auth: true }, async ({ user, param, dto }) => controller.complete(user(), param('id'), await dto(CompleteLessonDto))),
  route('GET', '/me/progress', { auth: true }, ({ user }) => controller.progress(user())),
];
