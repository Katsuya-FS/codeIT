import { Module } from '@nestjs/common';
import { AuthModule } from '../identity/auth.module';
import { ClassroomsController } from './classrooms.controller';
import { ClassroomsService } from './classrooms.service';
import { ClassroomLessonsController } from './classroom-lessons.controller';
import { ClassroomLessonsService } from './classroom-lessons.service';
import { ClassroomQuizzesController } from './classroom-quizzes.controller';
import { ClassroomQuizzesService } from './classroom-quizzes.service';

@Module({ imports: [AuthModule], controllers: [ClassroomsController, ClassroomLessonsController, ClassroomQuizzesController], providers: [ClassroomsService, ClassroomLessonsService, ClassroomQuizzesService] })
export class ClassroomsModule {}
