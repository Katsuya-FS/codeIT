import type { MigrationInterface, QueryRunner } from 'typeorm';

export class FeaturedBadges1795004000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query('ALTER TABLE StudentProfiles ADD COLUMN featured_badge_ids JSON NULL');
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query('ALTER TABLE StudentProfiles DROP COLUMN featured_badge_ids');
  }
}
