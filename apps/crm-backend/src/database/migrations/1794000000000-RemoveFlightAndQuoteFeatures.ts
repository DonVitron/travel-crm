
import {
  MigrationInterface,
  QueryRunner,
} from 'typeorm';

export class RemoveFlightAndQuoteFeatures1794000000000
  implements MigrationInterface
{
  name = 'RemoveFlightAndQuoteFeatures1794000000000';

  private readonly tables = [
    'quote_items',
    'flight_option_segments',
    'flight_options',
    'flight_segments',
    'quotes',
    'flight_requests',
  ];

  private async assertTablesEmpty(
    queryRunner: QueryRunner,
  ): Promise<void> {
    for (const table of this.tables) {
      const rows = (await queryRunner.query(
        `SELECT COUNT(*) AS total FROM \`${table}\``,
      )) as Array<{ total: string | number }>;

      if (Number(rows[0]?.total ?? 0) > 0) {
        throw new Error(
          `Cannot remove flight and quote features: ${table} contains data. ` +
          'No tables have been dropped. Review existing records first.',
        );
      }
    }
  }

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Check every table before executing any DROP statements.
    await this.assertTablesEmpty(queryRunner);

    // Remove dependent tables before their referenced tables.
    await queryRunner.query('DROP TABLE quote_items');
    await queryRunner.query('DROP TABLE flight_option_segments');
    await queryRunner.query('DROP TABLE flight_options');
    await queryRunner.query('DROP TABLE flight_segments');
    await queryRunner.query('DROP TABLE quotes');
    await queryRunner.query('DROP TABLE flight_requests');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Restore the schema as it existed immediately before this migration.
    // supplier_fares is intentionally not recreated because the preceding
    // ManualFlightPricing migration permanently removed it.

    await queryRunner.query(`
      CREATE TABLE flight_requests (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        lead_id BIGINT UNSIGNED NOT NULL,
        created_by BIGINT UNSIGNED NOT NULL,
        trip_type ENUM('one_way','round_trip','multi_city')
          NOT NULL DEFAULT 'round_trip',
        adults SMALLINT UNSIGNED NOT NULL DEFAULT 1,
        children SMALLINT UNSIGNED NOT NULL DEFAULT 0,
        infants SMALLINT UNSIGNED NOT NULL DEFAULT 0,
        cabin_class ENUM('economy','premium_economy','business','first')
          NOT NULL DEFAULT 'economy',
        status ENUM('requested','options_ready','cancelled')
          NOT NULL DEFAULT 'requested',
        notes TEXT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
          ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY ix_flight_requests_lead (lead_id),
        KEY ix_flight_requests_status_created (status, created_at),
        CONSTRAINT fk_flight_requests_lead FOREIGN KEY (lead_id)
          REFERENCES leads(id) ON DELETE RESTRICT,
        CONSTRAINT fk_flight_requests_creator FOREIGN KEY (created_by)
          REFERENCES users(id) ON DELETE RESTRICT,
        CONSTRAINT chk_flight_adults CHECK (adults >= 1)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      CREATE TABLE flight_segments (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        flight_request_id BIGINT UNSIGNED NOT NULL,
        segment_number SMALLINT UNSIGNED NOT NULL,
        origin_code CHAR(3) NOT NULL,
        destination_code CHAR(3) NOT NULL,
        departure_date DATE NOT NULL,
        departure_time TIME NULL,
        arrival_date DATE NULL,
        arrival_time TIME NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_flight_segments_order
          (flight_request_id, segment_number),
        KEY ix_flight_segments_route
          (origin_code, destination_code, departure_date),
        CONSTRAINT fk_flight_segments_request
          FOREIGN KEY (flight_request_id)
          REFERENCES flight_requests(id) ON DELETE RESTRICT,
        CONSTRAINT chk_flight_segments_order CHECK (segment_number >= 1),
        CONSTRAINT chk_flight_segments_airports
          CHECK (origin_code <> destination_code)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      CREATE TABLE flight_options (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        flight_request_id BIGINT UNSIGNED NOT NULL,
        entered_by BIGINT UNSIGNED NOT NULL,
        airline_name VARCHAR(160) NOT NULL,
        flight_numbers VARCHAR(160) NULL,
        itinerary_summary TEXT NOT NULL,
        departure_at DATETIME NULL,
        arrival_at DATETIME NULL,
        baggage_details VARCHAR(500) NULL,
        fare_conditions TEXT NULL,
        currency CHAR(3) NOT NULL,
        status ENUM('available','selected','unavailable')
          NOT NULL DEFAULT 'available',
        net_amount DECIMAL(13,2) NOT NULL,
        selling_price DECIMAL(13,2) NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
          ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY ix_flight_options_request_status (flight_request_id, status),
        CONSTRAINT fk_flight_options_request FOREIGN KEY (flight_request_id)
          REFERENCES flight_requests(id) ON DELETE RESTRICT,
        CONSTRAINT fk_flight_options_user FOREIGN KEY (entered_by)
          REFERENCES users(id) ON DELETE RESTRICT
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      CREATE TABLE flight_option_segments (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        flight_option_id BIGINT UNSIGNED NOT NULL,
        segment_number SMALLINT UNSIGNED NOT NULL,
        airline_name VARCHAR(160) NOT NULL,
        flight_number VARCHAR(40) NULL,
        origin_code CHAR(3) NOT NULL,
        destination_code CHAR(3) NOT NULL,
        departure_at DATETIME NOT NULL,
        arrival_at DATETIME NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_option_segments_order
          (flight_option_id, segment_number),
        KEY ix_option_segments_route
          (origin_code, destination_code, departure_at),
        CONSTRAINT fk_option_segments_option
          FOREIGN KEY (flight_option_id)
          REFERENCES flight_options(id) ON DELETE RESTRICT,
        CONSTRAINT chk_option_segments_order
          CHECK (segment_number >= 1),
        CONSTRAINT chk_option_segments_airports
          CHECK (origin_code <> destination_code),
        CONSTRAINT chk_option_segments_times
          CHECK (arrival_at IS NULL OR arrival_at >= departure_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      CREATE TABLE quotes (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        lead_id BIGINT UNSIGNED NOT NULL,
        agent_id BIGINT UNSIGNED NOT NULL,
        quote_number VARCHAR(40) NOT NULL,
        status ENUM('draft','sent','accepted','rejected','expired')
          NOT NULL DEFAULT 'draft',
        currency CHAR(3) NOT NULL,
        customer_total DECIMAL(13,2) NOT NULL DEFAULT 0,
        expires_at DATETIME NULL,
        sent_at DATETIME NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
          ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_quotes_number (quote_number),
        KEY ix_quotes_agent_status (agent_id, status),
        KEY ix_quotes_lead (lead_id),
        CONSTRAINT fk_quotes_lead FOREIGN KEY (lead_id)
          REFERENCES leads(id) ON DELETE RESTRICT,
        CONSTRAINT fk_quotes_agent FOREIGN KEY (agent_id)
          REFERENCES users(id) ON DELETE RESTRICT,
        CONSTRAINT chk_quotes_total CHECK (customer_total >= 0)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      CREATE TABLE quote_items (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        quote_id BIGINT UNSIGNED NOT NULL,
        flight_option_id BIGINT UNSIGNED NOT NULL,
        description_snapshot TEXT NOT NULL,
        currency CHAR(3) NOT NULL,
        net_amount DECIMAL(13,2) NOT NULL,
        selling_price DECIMAL(13,2) NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY ix_quote_items_quote (quote_id),
        CONSTRAINT fk_quote_items_quote FOREIGN KEY (quote_id)
          REFERENCES quotes(id) ON DELETE RESTRICT,
        CONSTRAINT fk_quote_items_option FOREIGN KEY (flight_option_id)
          REFERENCES flight_options(id) ON DELETE RESTRICT,
        CONSTRAINT chk_quote_item_net CHECK (net_amount >= 0),
        CONSTRAINT chk_quote_item_selling CHECK (selling_price >= 0)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        COLLATE=utf8mb4_unicode_ci
    `);
  }
}
