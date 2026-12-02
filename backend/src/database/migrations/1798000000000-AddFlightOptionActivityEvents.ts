import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddFlightOptionActivityEvents1798000000000 implements MigrationInterface {
  name = 'AddFlightOptionActivityEvents1798000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE lead_activity_log
      MODIFY COLUMN event_type ENUM(
        'creation',
        'customer_update',
        'itinerary_change',
        'passenger_change',
        'cabin_class_change',
        'status_change',
        'quote_created',
        'closed',
        'reopened',
        'assignment_change',
        'flight_option_created',
        'flight_option_updated'
      ) NOT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE lead_activity_log
      MODIFY COLUMN event_type ENUM(
        'creation',
        'customer_update',
        'itinerary_change',
        'passenger_change',
        'cabin_class_change',
        'status_change',
        'quote_created',
        'closed',
        'reopened',
        'assignment_change'
      ) NOT NULL
    `);
  }
}