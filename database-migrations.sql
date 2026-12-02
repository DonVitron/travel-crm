-- Travel CRM Database Migrations
-- Run these in phpMyAdmin or your MySQL client

-- 1. Add phone column to users table
ALTER TABLE `users`
ADD COLUMN `phone` VARCHAR(40) NULL
AFTER `full_name`;

-- 2. Create global_settings table
CREATE TABLE `global_settings` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `key` VARCHAR(100) NOT NULL,
  `value` JSON NOT NULL,
  `description` VARCHAR(255) NULL,
  `updated_by` BIGINT UNSIGNED NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_global_settings_key` (`key`),
  CONSTRAINT `fk_global_settings_updater` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Insert default settings
INSERT INTO `global_settings` (`key`, `value`, `description`) VALUES
('branding', '{"companyName": "BUSINESS-SKY", "tagline": "Executive Travel Management", "address": "", "primaryColor": "#D4AF37", "secondaryColor": "#0A0A0A", "emailSignature": ""}', 'Company branding settings'),
('quote_template', '{"headerText": "", "footerText": "", "disclaimer": "This quote is subject to availability and fare rules at the time of booking. Prices are not guaranteed until ticketed."}', 'Quote email template customization'),
('logo', '{"url": "", "altText": "Company Logo"}', 'Global logo settings');

-- 4. Create uploads directory structure (run this on the server filesystem, not in SQL)
-- mkdir -p backend/public/uploads