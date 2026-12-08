import { route } from '../http/route';
import { UserAccount } from '../identity/entities/user-account.entity';
import { CreateClassroomActivityDto } from './dto/create-classroom-activity.dto';
import { CreateClassroomDto } from './dto/create-classroom.dto';
import { JoinClassroomDto } from './dto/join-classroom.dto';
import { ClassroomsService } from './classrooms.service';

export class ClassroomsController {
  constructor(private readonly classrooms: ClassroomsService) {}

  create(user: UserAccount, dto: CreateClassroomDto) { return this.classrooms.create(user, dto.name); }

  teacherList(user: UserAccount) { return this.classrooms.listForTeacher(user); }

  studentList(user: UserAccount) { return this.classrooms.studentDashboard(user); }

  join(user: UserAccount, dto: JoinClassroomDto) { return this.classrooms.requestJoin(user, dto.classCode); }

  detail(user: UserAccount, id: string) { return this.classrooms.getForTeacher(user, id); }

  approve(user: UserAccount, classroomId: string, requestId: string) {
    return this.classrooms.decideRequest(user, classroomId, requestId, true);
  }

  reject(user: UserAccount, classroomId: string, requestId: string) {
    return this.classrooms.decideRequest(user, classroomId, requestId, false);
  }

  leave(user: UserAccount, classroomId: string) { return this.classrooms.leave(user, classroomId); }

  assign(user: UserAccount, classroomId: string, dto: CreateClassroomActivityDto) {
    return this.classrooms.assignChallenge(user, classroomId, dto.challengeId);
  }
}

export const classroomsRoutes = (controller: ClassroomsController) => [
  route('POST', '/classrooms', { auth: ['Teacher'] }, async ({ user, dto }) => controller.create(user(), await dto(CreateClassroomDto))),
  route('GET', '/classrooms/teacher', { auth: ['Teacher'] }, ({ user }) => controller.teacherList(user())),
  route('GET', '/classrooms/student', { auth: ['Student'] }, ({ user }) => controller.studentList(user())),
  route('POST', '/classrooms/join-requests', { auth: ['Student'] }, async ({ user, dto }) => controller.join(user(), await dto(JoinClassroomDto))),
  route('GET', '/classrooms/:classroomId', { auth: ['Teacher'] }, ({ user, param }) => controller.detail(user(), param('classroomId'))),
  route('POST', '/classrooms/:classroomId/join-requests/:requestId/approve', { auth: ['Teacher'] }, ({ user, param }) => controller.approve(user(), param('classroomId'), param('requestId'))),
  route('POST', '/classrooms/:classroomId/join-requests/:requestId/reject', { auth: ['Teacher'] }, ({ user, param }) => controller.reject(user(), param('classroomId'), param('requestId'))),
  route('POST', '/classrooms/:classroomId/leave', { auth: ['Student'] }, ({ user, param }) => controller.leave(user(), param('classroomId'))),
  route('POST', '/classrooms/:classroomId/assignments', { auth: ['Teacher'] }, async ({ user, param, dto }) => controller.assign(user(), param('classroomId'), await dto(CreateClassroomActivityDto))),
];
