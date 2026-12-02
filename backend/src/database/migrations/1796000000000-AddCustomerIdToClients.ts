import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCustomerIdToClients1796000000000 implements MigrationInterface {
  name = 'AddCustomerIdToClients1796000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add customer_id column with unique constraint
    await queryRunner.query(`
      ALTER TABLE clients
      ADD COLUMN customer_id VARCHAR(20) NULL
        AFTER id,
      ADD UNIQUE KEY ux_clients_customer_id (customer_id)
    `);

    // Generate customer_id for existing clients (C-1001, C-1002, ...)
    // MySQL 8.0 doesn't support UPDATE with JOIN on derived table, use variables instead
    await queryRunner.query(`
      SET @rownum := 0;
      UPDATE clients
      SET customer_id = CONCAT('C-', LPAD((@rownum := @rownum + 1), 4, '0'))
      WHERE customer_id IS NULL
      ORDER BY created_at, id
    `);

    // Make customer_id NOT NULL after populating
    await queryRunner.query(`
      ALTER TABLE clients
      MODIFY COLUMN customer_id VARCHAR(20) NOT NULL
    `);

    // Add index on customer_id for lookups
    await queryRunner.query(`
      ALTER TABLE clients
      ADD KEY ix_clients_customer_id (customer_id)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE clients DROP KEY ix_clients_customer_id');
    await queryRunner.query('ALTER TABLE clients DROP KEY ux_clients_customer_id');
    await queryRunner.query('ALTER TABLE clients DROP COLUMN customer_id');
  }
}