import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { AccessGuard } from '../identity/access.guard';
import { UserAccount } from '../identity/entities/user-account.entity';
import { RequireRoles } from '../identity/roles.decorator';
import { RolesGuard } from '../identity/roles.guard';
import { ClassroomQuizzesService } from './classroom-quizzes.service';

@Controller('classrooms/:classroomId/quizzes')
@UseGuards(AccessGuard, RolesGuard)
export class ClassroomQuizzesController {
  constructor(private readonly quizzes: ClassroomQuizzesService) {}

  @Post()
  @RequireRoles('Teacher')
  create(@Req() req: Request & { user: UserAccount }, @Param('classroomId') classroomId: string, @Body() body: Record<string, unknown>) {
    return this.quizzes.create(req.user, classroomId, body);
  }

  @Get('teacher')
  @RequireRoles('Teacher')
  listTeacher(@Req() req: Request & { user: UserAccount }, @Param('classroomId') classroomId: string) { return this.quizzes.listTeacher(req.user, classroomId); }

  @Get('student')
  @RequireRoles('Student')
  listStudent(@Req() req: Request & { user: UserAccount }, @Param('classroomId') classroomId: string) { return this.quizzes.listStudent(req.user, classroomId); }

  @Get(':quizId/teacher')
  @RequireRoles('Teacher')
  getTeacherQuiz(@Req() req: Request & { user: UserAccount }, @Param('classroomId') classroomId: string, @Param('quizId') quizId: string) {
    return this.quizzes.getTeacherQuiz(req.user, classroomId, quizId);
  }

  @Patch(':quizId')
  @RequireRoles('Teacher')
  update(@Req() req: Request & { user: UserAccount }, @Param('classroomId') classroomId: string, @Param('quizId') quizId: string, @Body() body: Record<string, unknown>) {
    return this.quizzes.update(req.user, classroomId, quizId, body);
  }

  @Get(':quizId/results')
  @RequireRoles('Teacher')
  results(@Req() req: Request & { user: UserAccount }, @Param('classroomId') classroomId: string, @Param('quizId') quizId: string) {
    return this.quizzes.results(req.user, classroomId, quizId);
  }

  @Post(':quizId/attempt')
  @RequireRoles('Student')
  start(@Req() req: Request & { user: UserAccount }, @Param('classroomId') classroomId: string, @Param('quizId') quizId: string) {
    return this.quizzes.startOrResume(req.user, classroomId, quizId);
  }

  @Post(':quizId/attempt/answers')
  @RequireRoles('Student')
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  answer(@Req() req: Request & { user: UserAccount }, @Param('classroomId') classroomId: string, @Param('quizId') quizId: string, @Body() body: { questionId?: string; choiceId?: string }) {
    return this.quizzes.saveAnswer(req.user, classroomId, quizId, body);
  }

  @Post(':quizId/attempt/submit')
  @RequireRoles('Student')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  submit(@Req() req: Request & { user: UserAccount }, @Param('classroomId') classroomId: string, @Param('quizId') quizId: string) {
    return this.quizzes.submit(req.user, classroomId, quizId);
  }
}
