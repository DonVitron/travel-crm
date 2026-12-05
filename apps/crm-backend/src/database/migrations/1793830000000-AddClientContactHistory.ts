
import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddClientContactHistory1793830000000
  implements MigrationInterface
{
  name = 'AddClientContactHistory1793830000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE client_contacts (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        client_id BIGINT UNSIGNED NOT NULL,
        contact_type ENUM('email','phone') NOT NULL,
        contact_value VARCHAR(254) NOT NULL,
        normalized_value VARCHAR(254) NOT NULL,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_by BIGINT UNSIGNED NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        removed_by BIGINT UNSIGNED NULL,
        removed_at TIMESTAMP NULL,
        PRIMARY KEY (id),
        KEY ix_client_contacts_client (client_id, is_active),
        KEY ix_client_contacts_lookup (contact_type, normalized_value),
        CONSTRAINT fk_client_contacts_client
          FOREIGN KEY (client_id) REFERENCES clients(id)
          ON DELETE RESTRICT,
        CONSTRAINT fk_client_contacts_created_by
          FOREIGN KEY (created_by) REFERENCES users(id)
          ON DELETE SET NULL,
        CONSTRAINT fk_client_contacts_removed_by
          FOREIGN KEY (removed_by) REFERENCES users(id)
          ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      CREATE TABLE client_name_history (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        client_id BIGINT UNSIGNED NOT NULL,
        previous_name VARCHAR(160) NOT NULL,
        new_name VARCHAR(160) NOT NULL,
        changed_by BIGINT UNSIGNED NULL,
        changed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY ix_client_name_history (client_id, changed_at),
        CONSTRAINT fk_client_name_history_client
          FOREIGN KEY (client_id) REFERENCES clients(id)
          ON DELETE RESTRICT,
        CONSTRAINT fk_client_name_history_user
          FOREIGN KEY (changed_by) REFERENCES users(id)
          ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        COLLATE=utf8mb4_unicode_ci
    `);

    // Preserve existing customer email addresses.
    await queryRunner.query(`
      INSERT INTO client_contacts (
        client_id, contact_type, contact_value, normalized_value
      )
      SELECT
        id, 'email', TRIM(email), LOWER(TRIM(email))
      FROM clients
      WHERE email IS NOT NULL AND TRIM(email) <> ''
    `);

    // Preserve existing customer phone numbers.
    await queryRunner.query(`
      INSERT INTO client_contacts (
        client_id, contact_type, contact_value, normalized_value
      )
      SELECT
        id, 'phone', TRIM(phone), phone_normalized
      FROM clients
      WHERE phone IS NOT NULL
        AND TRIM(phone) <> ''
        AND phone_normalized IS NOT NULL
        AND phone_normalized <> ''
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE client_name_history');
    await queryRunner.query('DROP TABLE client_contacts');
  }
}
