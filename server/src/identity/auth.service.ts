import { BadRequestException, ConflictException, ForbiddenException, NotFoundException, UnauthorizedException } from '../http/errors';
import type { ServerEnvironment } from '../config/environment';
import * as argon2 from 'argon2';
import { createHash, randomUUID } from 'node:crypto';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { DataSource, IsNull, Repository } from 'typeorm';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import type { RefreshSession } from './entities/refresh-session.entity';
import type { Role } from './entities/role.entity';
import type { RoleChangeRequest } from './entities/role-change-request.entity';
import type { StudentProfile } from './entities/student-profile.entity';
import type { TeacherProfile } from './entities/teacher-profile.entity';
import type { UserAccount } from './entities/user-account.entity';

type PublicUser = { id: string; email: string; displayName: string; role: string };
type AuthResult = { user: PublicUser; accessToken: string; refreshToken: string };

export class AuthService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly users: Repository<UserAccount>,
    private readonly sessions: Repository<RefreshSession>,
    private readonly config: ServerEnvironment,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResult> {
    const email = dto.email.trim().toLowerCase();
    try {
      const user = await this.dataSource.transaction(async (manager) => {
        const studentRole = await manager.getRepository<Role>('Roles').findOneBy({ name: 'Student' });
        if (!studentRole) throw new Error('Student role seed is missing. Run the database migrations.');
        const account = manager.getRepository<UserAccount>('UserAccounts').create({
          id: randomUUID(), email, displayName: dto.displayName.trim(),
          passwordHash: await argon2.hash(dto.password, { type: argon2.argon2id }), roleName: studentRole.name, status: 'active',
        });
        await manager.getRepository<UserAccount>('UserAccounts').save(account);
        await manager.getRepository<StudentProfile>('StudentProfiles').save({ userId: account.id });
        return account;
      });
      return this.issue(user);
    } catch (error) {
      if (this.isDuplicate(error)) throw new ConflictException('An account with this email already exists.');
      throw error;
    }
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const user = await this.users.createQueryBuilder('user').addSelect('user.passwordHash')
      .where('user.email = :email', { email: dto.email.trim().toLowerCase() }).getOne();
    const valid = user && user.status === 'active' && await argon2.verify(user.passwordHash, dto.password).catch(() => false);
    if (!valid || !user) throw new UnauthorizedException('Email or password is incorrect.');
    return this.issue(user);
  }

  async refresh(presented: string): Promise<AuthResult> {
    const oldHash = this.hashToken(presented);
    const result = await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository<RefreshSession>('RefreshSessions');
      const old = await repo.createQueryBuilder('session').setLock('pessimistic_write')
        .where('session.tokenHash = :hash', { hash: oldHash }).getOne();
      if (!old || old.revokedAt || old.expiresAt.getTime() <= Date.now()) throw new UnauthorizedException('Refresh session is no longer valid.');
      const user = await manager.getRepository<UserAccount>('UserAccounts').findOne({ where: { id: old.userId }, relations: { role: true } });
      if (!user || user.status !== 'active') {
        old.revokedAt = new Date(); await repo.save(old);
        return null;
      }
      old.revokedAt = new Date(); await repo.save(old);
      return this.issue(user, manager);
    });
    if (!result) throw new UnauthorizedException('Account is inactive.');
    return result;
  }

  async logout(presented?: string): Promise<void> {
    if (!presented) return;
    await this.sessions.update({ tokenHash: this.hashToken(presented), revokedAt: IsNull() }, { revokedAt: new Date() });
  }

  async authenticate(token: string): Promise<UserAccount> {
    let payload: { sub: string };
    try { payload = jwt.verify(token, this.config.JWT_ACCESS_SECRET, this.jwtOptions()) as { sub: string }; }
    catch { throw new UnauthorizedException('Access token is invalid or expired.'); }
    const user = await this.users.findOne({ where: { id: payload.sub }, relations: { role: true } });
    if (!user || user.status !== 'active') throw new UnauthorizedException('Account is inactive or unavailable.');
    return user;
  }

  async requestTeacherRole(student: UserAccount) {
    try {
      return await this.dataSource.transaction(async (manager) => {
        const accounts = manager.getRepository<UserAccount>('UserAccounts');
        const account = await accounts.findOne({ where: { id: student.id }, lock: { mode: 'pessimistic_write' } });
        if (!account || account.status !== 'active' || account.roleName !== 'Student') throw new ForbiddenException('Only active Students may request Teacher approval.');
        const existing = await manager.getRepository<RoleChangeRequest>('RoleChangeRequests').findOneBy({ studentUserId: account.id, status: 'pending' });
        if (existing) throw new ConflictException('A Teacher role request is already pending.');
        const request = await manager.getRepository<RoleChangeRequest>('RoleChangeRequests').save({ id: randomUUID(), studentUserId: account.id, requestedRole: 'Teacher', status: 'pending', reviewingAdminUserId: null, decidedAt: null });
        return { id: request.id, status: request.status, requestedAt: request.requestedAt };
      });
    } catch (error) {
      if (this.isDuplicate(error)) throw new ConflictException('A Teacher role request is already pending.');
      throw error;
    }
  }

  async listRoleRequests(status = 'pending', pageValue = '1', limitValue = '25') {
    if (!['pending', 'approved', 'rejected', 'all'].includes(status)) throw new BadRequestException('Invalid request status.');
    const { page, limit, skip } = this.pagination(pageValue, limitValue);
    const query = this.dataSource.getRepository<RoleChangeRequest>('RoleChangeRequests').createQueryBuilder('request')
      .leftJoinAndSelect('request.student', 'student').leftJoinAndSelect('request.reviewingAdmin', 'reviewer')
      .orderBy('request.requestedAt', 'DESC').skip(skip).take(limit);
    if (status !== 'all') query.where('request.status = :status', { status });
    const [rows, total] = await query.getManyAndCount();
    return { data: rows.map((row) => ({ id: row.id, status: row.status, requestedAt: row.requestedAt, decidedAt: row.decidedAt, student: { id: row.student.id, email: row.student.email, displayName: row.student.displayName }, reviewer: row.reviewingAdmin ? { id: row.reviewingAdmin.id, displayName: row.reviewingAdmin.displayName } : null })), page, limit, total };
  }

  async decideRoleRequest(id: string, admin: UserAccount, decision: 'approved' | 'rejected') {
    return this.dataSource.transaction(async (manager) => {
      const requests = manager.getRepository<RoleChangeRequest>('RoleChangeRequests');
      const request = await requests.createQueryBuilder('request').setLock('pessimistic_write').where('request.id = :id', { id }).getOne();
      if (!request) throw new NotFoundException('Role request not found.');
      if (request.status !== 'pending') throw new ConflictException('This role request has already been decided.');
      const accounts = manager.getRepository<UserAccount>('UserAccounts');
      const student = await accounts.findOne({ where: { id: request.studentUserId }, lock: { mode: 'pessimistic_write' } });
      if (!student) throw new NotFoundException('Student account not found.');
      if (decision === 'approved') {
        const teacherRole = await manager.getRepository<Role>('Roles').findOneBy({ name: 'Teacher' });
        if (!teacherRole) throw new Error('Teacher role seed is missing.');
        if (student.status !== 'active' || student.roleName !== 'Student') throw new ConflictException('Only an active Student can be promoted.');
        await manager.getRepository<TeacherProfile>('TeacherProfiles').save({ userId: student.id, approvedByUserId: admin.id, approvedAt: new Date() });
        student.roleName = teacherRole.name;
        await accounts.save(student);
      }
      request.status = decision;
      request.reviewingAdminUserId = admin.id;
      request.decidedAt = new Date();
      await requests.save(request);
      return { id: request.id, status: request.status, decidedAt: request.decidedAt };
    });
  }

  async listUsers(admin: UserAccount, pageValue = '1', limitValue = '25', role = 'all', searchValue = '') {
    const { page, limit, skip } = this.pagination(pageValue, limitValue);
    if (!['all', 'Student', 'Teacher', 'Admin', 'Super Admin'].includes(role)) throw new BadRequestException('Invalid account role filter.');
    if (searchValue.length > 120) throw new BadRequestException('Account search must be 120 characters or fewer.');
    const search = searchValue.trim();
    const query = this.users.createQueryBuilder('user')
      .select(['user.id', 'user.email', 'user.displayName', 'user.roleName', 'user.status', 'user.createdAt'])
      .orderBy('user.createdAt', 'DESC').skip(skip).take(limit);
    if (admin.roleName !== 'Super Admin') query.andWhere('user.roleName IN (:...managedRoles)', { managedRoles: ['Student', 'Teacher'] });
    if (role !== 'all') query.andWhere('user.roleName = :role', { role });
    if (search) query.andWhere('(LOWER(user.displayName) LIKE LOWER(:search) OR LOWER(user.email) LIKE LOWER(:search))', { search: `%${search}%` });
    const [rows, total] = await query.getManyAndCount();
    return { data: rows, page, limit, total };
  }

  async getUser(id: string, admin: UserAccount) {
    const user = await this.users.findOne({
      where: { id }, select: { id: true, email: true, displayName: true, roleName: true, status: true, createdAt: true, updatedAt: true },
    });
    if (!user || (admin.roleName !== 'Super Admin' && !['Student', 'Teacher'].includes(user.roleName))) return null;
    return user;
  }

  async setUserRole(id: string, roleName: 'Student' | 'Teacher', admin: UserAccount) {
    return this.dataSource.transaction(async (manager) => {
      const accounts = manager.getRepository<UserAccount>('UserAccounts');
      const user = await accounts.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!user) throw new NotFoundException('Account not found.');
      if (!['Student', 'Teacher'].includes(user.roleName)) throw new ForbiddenException('Only Student and Teacher roles can be changed here.');
      if (user.roleName === roleName) return { id: user.id, roleName: user.roleName };

      if (roleName === 'Teacher') {
        const existing = await manager.getRepository<TeacherProfile>('TeacherProfiles').findOneBy({ userId: user.id });
        if (existing) {
          existing.approvedByUserId = admin.id;
          existing.approvedAt = new Date();
          await manager.getRepository<TeacherProfile>('TeacherProfiles').save(existing);
        } else {
          await manager.getRepository<TeacherProfile>('TeacherProfiles').save({ userId: user.id, approvedByUserId: admin.id, approvedAt: new Date() });
        }
      } else {
        const studentProfile = await manager.getRepository<StudentProfile>('StudentProfiles').findOneBy({ userId: user.id });
        if (!studentProfile) await manager.getRepository<StudentProfile>('StudentProfiles').save({ userId: user.id });
      }

      user.roleName = roleName;
      await accounts.save(user);
      await manager.getRepository<RoleChangeRequest>('RoleChangeRequests').createQueryBuilder().update().set({ status: 'rejected', reviewingAdminUserId: admin.id, decidedAt: new Date() })
        .where('student_user_id = :userId AND status = :pending', { userId: user.id, pending: 'pending' }).execute();
      return { id: user.id, roleName: user.roleName };
    });
  }

  async setUserStatus(id: string, status: 'active' | 'inactive', admin: UserAccount) {
    if (id === admin.id && status === 'inactive') throw new BadRequestException('You cannot deactivate your own administrator account.');
    return this.dataSource.transaction(async (manager) => {
      const accounts = manager.getRepository<UserAccount>('UserAccounts');
      const user = await accounts.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!user) throw new NotFoundException('Account not found.');
      if (user.roleName === 'Super Admin' || (user.roleName === 'Admin' && admin.roleName !== 'Super Admin')) {
        throw new ForbiddenException('You cannot change this account status.');
      }
      user.status = status;
      await accounts.save(user);
      if (status === 'inactive') {
        await manager.getRepository<RefreshSession>('RefreshSessions').createQueryBuilder().update().set({ revokedAt: new Date() })
          .where('user_id = :userId AND revoked_at IS NULL', { userId: user.id }).execute();
      }
      return { id: user.id, status: user.status };
    });
  }

  private async issue(user: UserAccount, manager = this.dataSource.manager): Promise<AuthResult> {
    const accessToken = jwt.sign({ sub: user.id, role: user.roleName }, this.config.JWT_ACCESS_SECRET, {
      ...this.jwtOptions(),
      expiresIn: (this.config.ACCESS_TOKEN_TTL ?? '15m') as SignOptions['expiresIn'],
    });
    const refreshToken = randomUUID() + randomUUID().replaceAll('-', '');
    const expiresAt = new Date(Date.now() + this.config.REFRESH_TOKEN_DAYS * 86_400_000);
    await manager.getRepository<RefreshSession>('RefreshSessions').save({ id: randomUUID(), userId: user.id, tokenHash: this.hashToken(refreshToken), expiresAt, revokedAt: null });
    return { user: { id: user.id, email: user.email, displayName: user.displayName, role: user.roleName }, accessToken, refreshToken };
  }

  private jwtOptions() {
    return { issuer: this.config.JWT_ISSUER, audience: this.config.JWT_AUDIENCE };
  }
  private hashToken(token: string) { return createHash('sha256').update(token).digest('hex'); }
  private isDuplicate(error: unknown) { return typeof error === 'object' && error !== null && 'code' in error && (error as { code: string }).code === 'ER_DUP_ENTRY'; }
  private pagination(pageValue: string, limitValue: string) {
    if (!/^\d+$/.test(pageValue) || !/^\d+$/.test(limitValue)) throw new BadRequestException('Page and limit must be positive integers.');
    const page = Number(pageValue);
    const requestedLimit = Number(limitValue);
    if (!Number.isSafeInteger(page) || page < 1 || page > 1_000_000 || !Number.isSafeInteger(requestedLimit) || requestedLimit < 1) {
      throw new BadRequestException('Page or limit is outside the supported range.');
    }
    const limit = Math.min(100, requestedLimit);
    return { page, limit, skip: (page - 1) * limit };
  }
}
