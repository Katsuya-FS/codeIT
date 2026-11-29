import { MigrationInterface, QueryRunner } from 'typeorm';

export class AdminAndSuperAdmin1795000000000 implements MigrationInterface {
  name = 'AdminAndSuperAdmin1795000000000';
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query("UPDATE `Roles` SET `name`='Super Admin', `label`='Super Admin' WHERE `name`='Administrator'");
    await queryRunner.query("INSERT INTO `Roles` (`name`,`label`) VALUES ('Admin','Admin')");
  }
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query("UPDATE `Roles` SET `name`='Administrator', `label`='Administrator' WHERE `name`='Super Admin'");
    await queryRunner.query("DELETE FROM `Roles` WHERE `name`='Admin'");
  }
}
