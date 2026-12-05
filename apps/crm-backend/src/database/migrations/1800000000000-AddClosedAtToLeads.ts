import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddClosedAtToLeads1800000000000 implements MigrationInterface {
  name = 'AddClosedAtToLeads1800000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add closed_at timestamp column to track when a lead was closed
    await queryRunner.query(`
      ALTER TABLE leads
        ADD COLUMN closed_at TIMESTAMP NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Revert: Remove the closed_at column
    await queryRunner.query(`
      ALTER TABLE leads
        DROP COLUMN closed_at
    `);
  }
}