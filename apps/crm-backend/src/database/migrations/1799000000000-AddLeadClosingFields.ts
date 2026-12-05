import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddLeadClosingFields1799000000000 implements MigrationInterface {
  name = 'AddLeadClosingFields1799000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add closing_reason (ENUM matching CLOSING_REASONS in leads.service.ts)
    // and closing_explanation (TEXT) columns to leads table
    await queryRunner.query(`
      ALTER TABLE leads
        ADD COLUMN closing_reason ENUM(
          'not_interested',
          'budget',
          'timing',
          'competitor',
          'no_response',
          'duplicate',
          'other'
        ) NULL,
        ADD COLUMN closing_explanation TEXT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Revert: Remove the closing fields
    await queryRunner.query(`
      ALTER TABLE leads
        DROP COLUMN closing_explanation,
        DROP COLUMN closing_reason
    `);
  }
}