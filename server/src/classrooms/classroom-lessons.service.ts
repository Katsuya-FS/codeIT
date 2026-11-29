import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { DataSource } from 'typeorm';
import { UserAccount } from '../identity/entities/user-account.entity';

export type ClassroomPdf = { buffer: Buffer; size: number; originalname: string };
const maxBytes = 10 * 1024 * 1024;

@Injectable()
export class ClassroomLessonsService {
  private readonly directory: string;
  constructor(private readonly db: DataSource, config: ConfigService) {
    this.directory = resolve(__dirname, '../..', config.get<string>('LESSON_UPLOAD_DIR') || './uploads/lesson-submissions');
  }

  async listTeacher(teacher: UserAccount, classroomId: string) {
    await this.requireOwnedClassroom(teacher.id, classroomId);
    return this.db.query('SELECT id, title, description, original_file_name AS fileName, file_size AS fileSize, created_at AS createdAt FROM ClassroomLessonPosts WHERE classroom_id = ? ORDER BY created_at DESC', [classroomId]);
  }

  async post(teacher: UserAccount, classroomId: string, body: { title?: string; description?: string }, file?: ClassroomPdf) {
    await this.requireOwnedClassroom(teacher.id, classroomId);
    const title = body.title?.trim() ?? ''; const description = body.description?.trim() ?? '';
    if (title.length < 2 || title.length > 180) throw new BadRequestException('Lesson title must be between 2 and 180 characters.');
    if (description.length < 10 || description.length > 5000) throw new BadRequestException('Description must be between 10 and 5,000 characters.');
    if (!file?.buffer?.length) throw new BadRequestException('Choose a PDF lesson file.');
    if (file.size > maxBytes || file.buffer.length > maxBytes) throw new BadRequestException('PDF files must be 10 MiB or smaller.');
    if (!file.originalname.toLowerCase().endsWith('.pdf') || file.buffer.subarray(0, 5).toString('ascii') !== '%PDF-') throw new BadRequestException('The uploaded file must be a valid PDF.');
    const id = randomUUID(); const storedName = `${randomUUID()}.pdf`;
    const originalName = basename(file.originalname.replace(/\\/g, '/')).replace(/[\r\n"]/g, '_').slice(0, 255) || 'lesson.pdf';
    await mkdir(this.directory, { recursive: true });
    const path = join(this.directory, storedName);
    await writeFile(path, file.buffer, { flag: 'wx' });
    try {
      await this.db.query('INSERT INTO ClassroomLessonPosts (id,classroom_id,teacher_user_id,title,description,stored_file_name,original_file_name,file_size) VALUES (?,?,?,?,?,?,?,?)', [id, classroomId, teacher.id, title, description, storedName, originalName, file.size]);
    } catch (error) { await unlink(path).catch(() => undefined); throw error; }
    return { id, classroomId, title, description, fileName: originalName, status: 'posted' };
  }

  async listStudent(student: UserAccount, classroomId: string) {
    await this.requireMembership(student.id, classroomId);
    return this.db.query('SELECT id, title, description, original_file_name AS fileName, file_size AS fileSize, created_at AS createdAt FROM ClassroomLessonPosts WHERE classroom_id = ? ORDER BY created_at DESC', [classroomId]);
  }

  async fileForTeacher(teacher: UserAccount, postId: string) {
    const [row] = await this.db.query('SELECT post.stored_file_name AS storedName, post.original_file_name AS originalName FROM ClassroomLessonPosts post INNER JOIN Classrooms classroom ON classroom.id = post.classroom_id WHERE post.id = ? AND classroom.teacher_user_id = ? AND classroom.status = \'active\'', [postId, teacher.id]);
    if (!row) throw new NotFoundException('Classroom lesson not found.');
    return this.read(row.storedName, row.originalName);
  }

  async fileForStudent(student: UserAccount, classroomId: string, postId: string) {
    await this.requireMembership(student.id, classroomId);
    const [row] = await this.db.query('SELECT stored_file_name AS storedName, original_file_name AS originalName FROM ClassroomLessonPosts WHERE id = ? AND classroom_id = ?', [postId, classroomId]);
    if (!row) throw new NotFoundException('Classroom lesson not found.');
    return this.read(row.storedName, row.originalName);
  }

  private async requireOwnedClassroom(teacherId: string, classroomId: string) {
    const [row] = await this.db.query("SELECT id FROM Classrooms WHERE id = ? AND teacher_user_id = ? AND status = 'active'", [classroomId, teacherId]);
    if (!row) throw new NotFoundException('Classroom not found.');
  }
  private async requireMembership(studentId: string, classroomId: string) {
    const [row] = await this.db.query("SELECT membership.id FROM ClassroomMemberships membership INNER JOIN Classrooms classroom ON classroom.id = membership.classroom_id WHERE membership.classroom_id = ? AND membership.student_user_id = ? AND membership.status = 'active' AND classroom.status = 'active'", [classroomId, studentId]);
    if (!row) throw new ForbiddenException('Active classroom membership is required.');
  }
  private async read(storedName: string, originalName: string) {
    if (!/^[\da-f-]{36}\.pdf$/i.test(storedName)) throw new NotFoundException('Classroom lesson not found.');
    try { return { buffer: await readFile(join(this.directory, storedName)), fileName: originalName }; }
    catch { throw new NotFoundException('Classroom lesson file is unavailable.'); }
  }
}
