
import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAgentSmtpCredentials1794200000000
  implements MigrationInterface
{
  name = 'AddAgentSmtpCredentials1794200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users
      ADD COLUMN smtp_password_encrypted TEXT NULL
      AFTER password_hash
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users
      DROP COLUMN smtp_password_encrypted
    `);
  }
}
