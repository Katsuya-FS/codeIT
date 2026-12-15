import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn } from 'typeorm';
import { UserAccount } from './user-account.entity';

@Entity({ name: 'StudentProfiles' })
export class StudentProfile {
  @PrimaryColumn({ name: 'user_id', type: 'char', length: 36 }) userId!: string;
  @Column({ name: 'equipped_title_id', type: 'varchar', length: 40, nullable: true }) equippedTitleId!: string | null;
  @Column({ name: 'featured_badge_ids', type: 'json', nullable: true }) featuredBadgeIds!: string[] | null;
  @Column({ name: 'highest_earned_level', type: 'int', unsigned: true, default: 1 }) highestEarnedLevel!: number;
  @OneToOne(() => UserAccount, (user) => user.studentProfile, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' }) user!: UserAccount;
}
