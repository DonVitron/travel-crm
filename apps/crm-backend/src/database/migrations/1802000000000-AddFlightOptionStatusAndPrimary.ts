import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddFlightOptionStatusAndPrimary1802000000000
  implements MigrationInterface
{
  name = 'AddFlightOptionStatusAndPrimary1802000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add status column with enum-like constraint
    await queryRunner.query(`
      ALTER TABLE flight_options
      ADD COLUMN status ENUM('new', 'sent', 'viewed', 'sold', 'rejected') NOT NULL DEFAULT 'new'
    `);

    // Add is_primary column
    await queryRunner.query(`
      ALTER TABLE flight_options
      ADD COLUMN is_primary BOOLEAN NOT NULL DEFAULT FALSE
    `);

    // Add sent_at timestamp
    await queryRunner.query(`
      ALTER TABLE flight_options
      ADD COLUMN sent_at TIMESTAMP NULL
    `);

    // Add viewed_at timestamp
    await queryRunner.query(`
      ALTER TABLE flight_options
      ADD COLUMN viewed_at TIMESTAMP NULL
    `);

    // Add sold_at timestamp
    await queryRunner.query(`
      ALTER TABLE flight_options
      ADD COLUMN sold_at TIMESTAMP NULL
    `);

    // Add index for primary option lookup
    await queryRunner.query(`
      CREATE INDEX ix_flight_options_lead_primary
      ON flight_options (lead_id, is_primary)
    `);

    // Add index for status filtering
    await queryRunner.query(`
      CREATE INDEX ix_flight_options_status
      ON flight_options (status)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX ix_flight_options_status ON flight_options');
    await queryRunner.query('DROP INDEX ix_flight_options_lead_primary ON flight_options');
    await queryRunner.query('ALTER TABLE flight_options DROP COLUMN sold_at');
    await queryRunner.query('ALTER TABLE flight_options DROP COLUMN viewed_at');
    await queryRunner.query('ALTER TABLE flight_options DROP COLUMN sent_at');
    await queryRunner.query('ALTER TABLE flight_options DROP COLUMN is_primary');
    await queryRunner.query('ALTER TABLE flight_options DROP COLUMN status');
  }
}