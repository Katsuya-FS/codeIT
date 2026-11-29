import { BadRequestException, Body, Controller, Get, Param, Post, Req, Res, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AccessGuard } from '../identity/access.guard';
import { UserAccount } from '../identity/entities/user-account.entity';
import { RequireRoles } from '../identity/roles.decorator';
import { RolesGuard } from '../identity/roles.guard';
import { ClassroomLessonsService, ClassroomPdf } from './classroom-lessons.service';

const pdfUpload = FileInterceptor('file', {
  limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 2, fieldSize: 20_000 },
  fileFilter: (_req, file, callback) => file.originalname.toLowerCase().endsWith('.pdf') ? callback(null, true) : callback(new BadRequestException('Upload a PDF file.'), false),
});

function sendPdf(response: Response, file: { buffer: Buffer; fileName: string }) {
  const safeName = file.fileName.replace(/[\r\n"]/g, '_');
  response.set({ 'Content-Type': 'application/pdf', 'Content-Length': file.buffer.length, 'Content-Disposition': `inline; filename="lesson.pdf"; filename*=UTF-8''${encodeURIComponent(safeName)}`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' });
  response.end(file.buffer);
}

@Controller('classrooms')
@UseGuards(AccessGuard, RolesGuard)
export class ClassroomLessonsController {
  constructor(private readonly lessons: ClassroomLessonsService) {}

  @Get(':classroomId/lessons/teacher')
  @RequireRoles('Teacher')
  listTeacher(@Req() req: Request & { user: UserAccount }, @Param('classroomId') classroomId: string) { return this.lessons.listTeacher(req.user, classroomId); }

  @Post(':classroomId/lessons')
  @RequireRoles('Teacher')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @UseInterceptors(pdfUpload)
  post(@Req() req: Request & { user: UserAccount }, @Param('classroomId') classroomId: string, @Body() body: { title?: string; description?: string }, @UploadedFile() file?: ClassroomPdf) {
    return this.lessons.post(req.user, classroomId, body, file);
  }

  @Get(':classroomId/lessons/student')
  @RequireRoles('Student')
  listStudent(@Req() req: Request & { user: UserAccount }, @Param('classroomId') classroomId: string) { return this.lessons.listStudent(req.user, classroomId); }

  @Get(':classroomId/lessons/:postId/teacher-file')
  @RequireRoles('Teacher')
  async teacherFile(@Req() req: Request & { user: UserAccount }, @Param('postId') postId: string, @Res() response: Response) { sendPdf(response, await this.lessons.fileForTeacher(req.user, postId)); }

  @Get(':classroomId/lessons/:postId/student-file')
  @RequireRoles('Student')
  async studentFile(@Req() req: Request & { user: UserAccount }, @Param('classroomId') classroomId: string, @Param('postId') postId: string, @Res() response: Response) { sendPdf(response, await this.lessons.fileForStudent(req.user, classroomId, postId)); }
}
