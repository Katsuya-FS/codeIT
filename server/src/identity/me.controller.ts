import { route } from '../http/route';
import { studentSummary } from '../learning/student-summary';
import { BadRequestException, NotFoundException } from '../http/errors';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { DataSource } from 'typeorm';
import { UserAccount } from './entities/user-account.entity';

class UpdateProfileDto {
  @IsString() @MinLength(2) @MaxLength(80) displayName!: string;
  @IsString() @MaxLength(500) bio!: string;
}

export class MeController {
  constructor(private readonly db: DataSource) {}

  getProfile(user: UserAccount) {
    return { id: user.id, email: user.email, displayName: user.displayName, bio: user.bio ?? '', role: user.roleName };
  }

  async updateProfile(user: UserAccount, body: UpdateProfileDto) {
    if (!['Student', 'Teacher'].includes(user.roleName)) throw new BadRequestException('Only student and teacher profiles can be customized.');
    const displayName = body.displayName.trim();
    if (displayName.length < 2) throw new BadRequestException('Display name must contain at least two characters.');
    await this.db.query('UPDATE UserAccounts SET display_name = ?, bio = ? WHERE id = ?', [displayName, body.bio.trim(), user.id]);
    return { id: user.id, displayName, bio: body.bio.trim(), role: user.roleName };
  }
}

export const meRoutes = (controller: MeController) => [
  route('GET', '/me', { auth: true }, ({ user }) => controller.getProfile(user())),
  route('PATCH', '/me/profile', { auth: true }, async ({ user, dto }) => controller.updateProfile(user(), await dto(UpdateProfileDto))),
];

export class PublicProfilesController {
  constructor(private readonly db: DataSource) {}

  async getPublicProfile(id: string) {
    const [profile] = await this.db.query("SELECT id, display_name AS displayName, bio, role_name AS role FROM UserAccounts WHERE id = ? AND status = 'active' AND role_name IN ('Student','Teacher') LIMIT 1", [id]);
    if (!profile) throw new NotFoundException('Profile not found.');
    if (profile.role !== "Student") return profile;
    const { level, total, completedChallengeCount } = await studentSummary(this.db, profile.id);
    return { ...profile, summary: { level, completedLessonCount: total, completedChallengeCount } };
  }
}

export const publicProfilesRoutes = (controller: PublicProfilesController) => [
  route('GET', '/profiles/:id', { auth: true }, ({ param }) => controller.getPublicProfile(param('id'))),
];
