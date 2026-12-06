import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddIdempotencyKeyAndWebsiteSource1801000000000
  implements MigrationInterface
{
  name = 'AddIdempotencyKeyAndWebsiteSource1801000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add idempotency_key column to leads table
    await queryRunner.query(`
      ALTER TABLE leads
        ADD COLUMN idempotency_key VARCHAR(100) NULL,
        ADD UNIQUE KEY uq_leads_idempotency_key (idempotency_key)
    `);

    // Update source ENUM to include 'website'
    await queryRunner.query(`
      ALTER TABLE leads
        MODIFY COLUMN source ENUM(
          'INBOX',
          'LIVE_CHAT',
          'OTHER',
          'GENERAL_LINE',
          'website'
        ) NOT NULL DEFAULT 'INBOX'
    `);

    // Migrate existing idempotency keys from notes to the new column
    // Only for leads where notes contain the idempotency pattern
    await queryRunner.query(`
      UPDATE leads
      SET idempotency_key = SUBSTRING(
        notes,
        LOCATE('[idempotency:', notes) + 13,
        LOCATE(']', notes, LOCATE('[idempotency:', notes)) - LOCATE('[idempotency:', notes) - 13
      )
      WHERE notes LIKE '%[idempotency:%]%'
        AND idempotency_key IS NULL
    `);

    // Clean up the idempotency marker from notes for website leads
    await queryRunner.query(`
      UPDATE leads
      SET notes = TRIM(
        REPLACE(
          REPLACE(notes, '\n\n[idempotency:', '\n[idempotency:'),
          '[idempotency:', ''
        )
      )
      WHERE notes LIKE '%[idempotency:%]%'
        AND idempotency_key IS NOT NULL
    `);

    // Clean up any trailing ']' left in notes (first pass)
    await queryRunner.query(`
      UPDATE leads
      SET notes = TRIM(
        REPLACE(notes, ']', '')
      )
      WHERE notes LIKE '%]%' AND notes NOT LIKE '%[idempotency:%]%'
    `);

    // Second pass: more thorough cleanup of idempotency patterns
    await queryRunner.query(`
      UPDATE leads
      SET notes = TRIM(
        REPLACE(
          REPLACE(
            REPLACE(notes, '\n\n[idempotency:', ''),
            '\n[idempotency:', ''
          ),
          '[idempotency:', ''
        )
      )
      WHERE notes LIKE '%[idempotency:%]%'
        AND idempotency_key IS NOT NULL
    `);

    // Remove any stray ']' that might be left
    await queryRunner.query(`
      UPDATE leads
      SET notes = TRIM(
        REPLACE(notes, ']', '')
      )
      WHERE notes LIKE '%]%' AND notes NOT LIKE '%[idempotency:%]%'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Revert source ENUM
    await queryRunner.query(`
      ALTER TABLE leads
        MODIFY COLUMN source ENUM(
          'INBOX',
          'LIVE_CHAT',
          'OTHER',
          'GENERAL_LINE'
        ) NOT NULL DEFAULT 'INBOX'
    `);

    // Drop idempotency_key column
    await queryRunner.query(`
      ALTER TABLE leads
        DROP INDEX uq_leads_idempotency_key,
        DROP COLUMN idempotency_key
    `);
  }
}