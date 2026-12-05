import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddGlobalSettings1795000000000 implements MigrationInterface {
  name = 'AddGlobalSettings1795000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE global_settings (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`key\` VARCHAR(100) NOT NULL,
        \`value\` JSON NOT NULL,
        description VARCHAR(255) NULL,
        updated_by BIGINT UNSIGNED NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_global_settings_key (\`key\`),
        CONSTRAINT fk_global_settings_updater FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      INSERT INTO global_settings (\`key\`, \`value\`, description) VALUES
      ('branding', '{"companyName": "BUSINESS-SKY", "tagline": "Executive Travel Management", "address": "", "primaryColor": "#D4AF37", "secondaryColor": "#0A0A0A", "emailSignature": ""}', 'Company branding settings'),
      ('quote_template', '{"headerText": "", "footerText": "", "disclaimer": "This quote is subject to availability and fare rules at the time of booking. Prices are not guaranteed until ticketed."}', 'Quote email template customization'),
      ('logo', '{"url": "", "altText": "Company Logo"}', 'Global logo settings')
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS global_settings');
  }
}