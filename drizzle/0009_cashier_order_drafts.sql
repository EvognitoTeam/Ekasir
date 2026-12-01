CREATE TABLE IF NOT EXISTS `pos_drafts` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `draft_code` VARCHAR(32) NOT NULL,
  `mitra_id` BIGINT UNSIGNED NOT NULL,
  `branch_id` BIGINT UNSIGNED NULL,
  `cashier_id` BIGINT UNSIGNED NOT NULL,
  `title` VARCHAR(100) NOT NULL,
  `payload` JSON NOT NULL,
  `item_count` INT NOT NULL DEFAULT 0,
  `subtotal` DECIMAL(12,0) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deleted_at` TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_pos_drafts_scope` (`mitra_id`, `branch_id`, `cashier_id`, `deleted_at`),
  KEY `idx_pos_drafts_updated` (`updated_at`),
  KEY `idx_pos_drafts_code` (`draft_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
