import { selectTitle } from '../gamification/level-titles';
import { featuredLimit, profileBadges, saveBadges } from '../gamification/badges';
import { route } from '../http/route';
import { studentSummary } from '../learning/student-summary';
import { BadRequestException, NotFoundException } from '../http/errors';
import { ArrayMaxSize, ArrayUnique, IsArray, IsString, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { DataSource } from 'typeorm';
import { UserAccount } from './entities/user-account.entity';

class UpdateTitleDto {
  @ValidateIf((_, value) => value !== null)
  @IsString() @MaxLength(40) titleId!: string | null;
}

class UpdateBadgesDto {
  @IsArray() @ArrayMaxSize(featuredLimit) @ArrayUnique()
  @IsString({ each: true }) @MaxLength(64, { each: true })
  badgeIds!: string[];
}

class UpdateProfileDto {
  @IsString() @MinLength(2) @MaxLength(80) displayName!: string;
  @IsString() @MaxLength(500) bio!: string;
}

export class MeController {
  constructor(private readonly db: DataSource) {}

  async getProfile(user: UserAccount) {
    const profile = { id: user.id, email: user.email, displayName: user.displayName, bio: user.bio ?? '', role: user.roleName };
    if (user.roleName !== 'Student') return profile;
    const [{ level, total, completedChallengeCount, totalPoints, currentLevelExp, titles }, badges] =
      await Promise.all([studentSummary(this.db, user.id), profileBadges(this.db, user.id, true)]);
    return { ...profile, ...badges, titles, summary: { level, completedLessonCount: total, completedChallengeCount,
      totalPoints, currentLevelExp, activeTitleId: titles.activeTitleId } };
  }

  updateBadges(user: UserAccount, body: UpdateBadgesDto) {
    return saveBadges(this.db, user.id, body.badgeIds);
  }

  async updateTitle(user: UserAccount, body: UpdateTitleDto) {
    return this.db.transaction(async manager => {
      const [profile] = await manager.query('SELECT highest_earned_level FROM StudentProfiles WHERE user_id = ? FOR UPDATE', [user.id]);
      if (!profile) throw new NotFoundException('Student profile not found.');
      const { level } = await studentSummary(manager, user.id);
      const titles = selectTitle(level, profile.highest_earned_level, body.titleId);
      await manager.query('UPDATE StudentProfiles SET equipped_title_id = ?, highest_earned_level = ? WHERE user_id = ?',
        [body.titleId, titles.highestEarnedLevel, user.id]);
      return titles;
    });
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
  route('GET', '/me', { auth: true, headers: { 'Cache-Control': 'private, no-store' } }, ({ user }) => controller.getProfile(user())),
  route('PATCH', '/me/title', { auth: ['Student'] }, async ({ user, dto }) => controller.updateTitle(user(), await dto(UpdateTitleDto))),
  route('PATCH', '/me/badges', { auth: ['Student'] }, async ({ user, dto }) => controller.updateBadges(user(), await dto(UpdateBadgesDto))),
  route('PATCH', '/me/profile', { auth: true }, async ({ user, dto }) => controller.updateProfile(user(), await dto(UpdateProfileDto))),
];

export class PublicProfilesController {
  constructor(private readonly db: DataSource) {}

  async getPublicProfile(id: string) {
    const [profile] = await this.db.query("SELECT id, display_name AS displayName, bio, role_name AS role FROM UserAccounts WHERE id = ? AND status = 'active' AND role_name IN ('Student','Teacher') LIMIT 1", [id]);
    if (!profile) throw new NotFoundException('Profile not found.');
    if (profile.role !== "Student") return profile;
    const [{ level, total, completedChallengeCount, titles }, { featuredBadgeIds }] =
      await Promise.all([studentSummary(this.db, profile.id), profileBadges(this.db, profile.id, false)]);
    return { ...profile, featuredBadgeIds, summary: { level, activeTitleId: titles.activeTitleId, completedLessonCount: total, completedChallengeCount } };
  }
}

export const publicProfilesRoutes = (controller: PublicProfilesController) => [
  route('GET', '/profiles/:id', { auth: true, headers: { 'Cache-Control': 'private, no-store' } }, ({ param }) => controller.getPublicProfile(param('id'))),
];
