import { route } from '../http/route';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { CreateModuleDto } from './dto/create-module.dto';
import { CreateVersionDto } from './dto/create-version.dto';
import { LearningService } from './learning.service';

export class CurriculumAdminController {
  constructor(private readonly learning: LearningService) {}
  createModule(dto: CreateModuleDto) { return this.learning.createModule(dto); }
  createLesson(id: string, dto: CreateLessonDto) { return this.learning.createLesson(id, dto); }
  createVersion(id: string, dto: CreateVersionDto) { return this.learning.createVersion(id, dto); }
  publishVersion(id: string) { return this.learning.publishVersion(id); }
  unpublishLesson(id: string) { return this.learning.unpublishLesson(id); }
  republishLesson(id: string) { return this.learning.republishLesson(id); }
  publishModule(id: string) { return this.learning.publishModule(id); }
}

export const curriculumAdminRoutes = (controller: CurriculumAdminController) => [
  route('POST', '/admin/modules', { auth: ['Super Admin'] }, async ({ dto }) => controller.createModule(await dto(CreateModuleDto))),
  route('POST', '/admin/modules/:id/lessons', { auth: ['Super Admin'] }, async ({ param, dto }) => controller.createLesson(param('id'), await dto(CreateLessonDto))),
  route('POST', '/admin/lessons/:id/versions', { auth: ['Super Admin'] }, async ({ param, dto }) => controller.createVersion(param('id'), await dto(CreateVersionDto))),
  route('POST', '/admin/lesson-versions/:id/publish', { auth: ['Super Admin'] }, ({ param }) => controller.publishVersion(param('id'))),
  route('PATCH', '/admin/lessons/:id/unpublish', { auth: ['Super Admin'] }, ({ param }) => controller.unpublishLesson(param('id'))),
  route('PATCH', '/admin/lessons/:id/republish', { auth: ['Super Admin'] }, ({ param }) => controller.republishLesson(param('id'))),
  route('POST', '/admin/modules/:id/publish', { auth: ['Super Admin'] }, ({ param }) => controller.publishModule(param('id'))),
];
