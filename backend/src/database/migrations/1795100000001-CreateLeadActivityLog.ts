import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateLeadActivityLog1795100000001 implements MigrationInterface {
  name = 'CreateLeadActivityLog1795100000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE lead_activity_log (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        lead_id BIGINT UNSIGNED NOT NULL,
        event_type ENUM(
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
        ) NOT NULL,
        old_value JSON NULL,
        new_value JSON NULL,
        user_id BIGINT UNSIGNED NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        INDEX idx_lead_activity_log_lead (lead_id),
        INDEX idx_lead_activity_log_event (event_type),
        INDEX idx_lead_activity_log_user (user_id),
        CONSTRAINT fk_activity_log_lead FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
        CONSTRAINT fk_activity_log_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS lead_activity_log');
  }
}