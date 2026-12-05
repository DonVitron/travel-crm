
import {
  MigrationInterface,
  QueryRunner,
} from 'typeorm';

export class AddLeadFlightDetails1794003600000
  implements MigrationInterface
{
  name = 'AddLeadFlightDetails1794003600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE lead_flight_details (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        lead_id BIGINT UNSIGNED NOT NULL,
        adults SMALLINT UNSIGNED NOT NULL DEFAULT 1,
        children SMALLINT UNSIGNED NOT NULL DEFAULT 0,
        infants SMALLINT UNSIGNED NOT NULL DEFAULT 0,
        cabin_class ENUM(
          'economy',
          'premium_economy',
          'business',
          'first_class'
        ) NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
          ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_lead_flight_details_lead (lead_id),
        CONSTRAINT fk_lead_flight_details_lead
          FOREIGN KEY (lead_id)
          REFERENCES leads(id) ON DELETE RESTRICT,
        CONSTRAINT chk_lead_flight_adults CHECK (adults >= 1)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      CREATE TABLE lead_flight_segments (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        lead_id BIGINT UNSIGNED NOT NULL,
        segment_number SMALLINT UNSIGNED NOT NULL,

        origin_type ENUM('city','airport') NOT NULL,
        origin_code CHAR(3) NOT NULL,
        origin_name VARCHAR(160) NOT NULL,

        destination_type ENUM('city','airport') NOT NULL,
        destination_code CHAR(3) NOT NULL,
        destination_name VARCHAR(160) NOT NULL,

        departure_date DATE NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

        PRIMARY KEY (id),

        UNIQUE KEY uq_lead_flight_segments_order
          (lead_id, segment_number),

        KEY ix_lead_flight_segments_route
          (origin_code, destination_code, departure_date),

        CONSTRAINT fk_lead_flight_segments_lead
          FOREIGN KEY (lead_id)
          REFERENCES leads(id) ON DELETE RESTRICT,

        CONSTRAINT chk_lead_flight_segments_order
          CHECK (segment_number >= 1),

        CONSTRAINT chk_lead_flight_segments_different_locations
          CHECK (
            origin_type <> destination_type
            OR origin_code <> destination_code
          )
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        COLLATE=utf8mb4_unicode_ci
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE lead_flight_segments');
    await queryRunner.query('DROP TABLE lead_flight_details');
  }
}
