import type { MigrationInterface, QueryRunner } from 'typeorm';

export class FixAdminUserRole1795000000001 implements MigrationInterface {
  name = 'FixAdminUserRole1795000000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Update the original admin user (ID=1) to have role='admin'
    await queryRunner.query(`
      UPDATE users
      SET role = 'admin'
      WHERE id = 1
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Revert to agent if needed
    await queryRunner.query(`
      UPDATE users
      SET role = 'agent'
      WHERE id = 1
    `);
  }
}