ALTER TABLE `coupon`
  ADD COLUMN `target_variant_ids` json NULL AFTER `excluded_category_ids`,
  ADD COLUMN `claim_total_quota` int NOT NULL DEFAULT 0 AFTER `is_claimable`,
  ADD COLUMN `claim_per_user_limit` int NOT NULL DEFAULT 1 AFTER `claim_total_quota`,
  ADD COLUMN `claim_start_date` timestamp NULL AFTER `claim_per_user_limit`,
  ADD COLUMN `claim_end_date` timestamp NULL AFTER `claim_start_date`;

UPDATE `coupon`
SET
  `target_variant_ids` = JSON_ARRAY(),
  `claim_per_user_limit` = CASE
    WHEN `is_claimable` = 1 THEN 1
    ELSE COALESCE(`claim_per_user_limit`, 1)
  END;

CREATE TABLE `coupon_claims` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `coupon_id` bigint unsigned NOT NULL,
  `mitra_id` bigint unsigned NOT NULL,
  `user_id` bigint unsigned NOT NULL,
  `source` varchar(30) NOT NULL DEFAULT 'customer_claim',
  `assigned_by_user_id` bigint unsigned NULL,
  `status` varchar(20) NOT NULL DEFAULT 'active',
  `claimed_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `valid_from` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `valid_until` timestamp NULL,
  `redeemed_at` timestamp NULL,
  `order_id` bigint unsigned NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_coupon_claims_coupon` (`coupon_id`),
  KEY `idx_coupon_claims_user` (`user_id`),
  KEY `idx_coupon_claims_mitra_status` (`mitra_id`, `status`),
  KEY `idx_coupon_claims_valid_until` (`valid_until`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
