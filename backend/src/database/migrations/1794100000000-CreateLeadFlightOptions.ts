
import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateLeadFlightOptions1794100000000
  implements MigrationInterface
{
  name = 'CreateLeadFlightOptions1794100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE flight_options (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        lead_id BIGINT UNSIGNED NOT NULL,

        itinerary JSON NOT NULL,

        currency CHAR(3) NOT NULL DEFAULT 'USD',
        adult_net_price DECIMAL(13,2) NOT NULL,
        adult_selling_price DECIMAL(13,2) NOT NULL,

        created_by BIGINT UNSIGNED NULL,
        updated_by BIGINT UNSIGNED NULL,

        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
          ON UPDATE CURRENT_TIMESTAMP,

        PRIMARY KEY (id),

        KEY ix_flight_options_lead (lead_id, created_at),

        CONSTRAINT fk_flight_options_lead
          FOREIGN KEY (lead_id)
          REFERENCES leads(id) ON DELETE RESTRICT,

        CONSTRAINT fk_flight_options_created_by
          FOREIGN KEY (created_by)
          REFERENCES users(id) ON DELETE SET NULL,

        CONSTRAINT fk_flight_options_updated_by
          FOREIGN KEY (updated_by)
          REFERENCES users(id) ON DELETE SET NULL,

        CONSTRAINT chk_flight_options_adult_net
          CHECK (adult_net_price >= 0),

        CONSTRAINT chk_flight_options_adult_selling
          CHECK (adult_selling_price >= 0),

        CONSTRAINT chk_flight_options_currency
          CHECK (currency = 'USD')
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      CREATE TABLE airline_mappings (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        airline_code VARCHAR(3) NOT NULL,
        airline_name VARCHAR(160) NOT NULL,
        logo_filename VARCHAR(255) NOT NULL,

        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
          ON UPDATE CURRENT_TIMESTAMP,

        PRIMARY KEY (id),

        UNIQUE KEY uq_airline_mappings_code (airline_code),

        CONSTRAINT chk_airline_mappings_code
          CHECK (airline_code <> ''),

        CONSTRAINT chk_airline_mappings_name
          CHECK (airline_name <> '')
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        COLLATE=utf8mb4_unicode_ci
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE airline_mappings');
    await queryRunner.query('DROP TABLE flight_options');
  }
}
