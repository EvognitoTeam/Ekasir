ALTER TABLE `coupon`
  MODIFY COLUMN `coupon_code` varchar(50) NOT NULL,
  ADD COLUMN `banner_image` varchar(255) NULL AFTER `image`,
  ADD COLUMN `thumbnail_image` varchar(255) NULL AFTER `banner_image`,
  ADD COLUMN `terms` text NULL AFTER `description`,
  ADD COLUMN `promo_application` varchar(30) NOT NULL DEFAULT 'coupon_code' AFTER `coupon_code`,
  ADD COLUMN `promo_type` varchar(40) NOT NULL DEFAULT 'percentage_order' AFTER `promo_application`,
  ADD COLUMN `first_order_only` tinyint(1) NOT NULL DEFAULT 0 AFTER `is_member_only`,
  ADD COLUMN `stackable` tinyint(1) NOT NULL DEFAULT 0 AFTER `first_order_only`,
  ADD COLUMN `is_active` tinyint(1) NOT NULL DEFAULT 1 AFTER `stackable`,
  ADD COLUMN `badge` varchar(80) NULL AFTER `is_active`,
  ADD COLUMN `priority` int NOT NULL DEFAULT 0 AFTER `badge`,
  ADD COLUMN `max_discount` decimal(12,0) DEFAULT 0 AFTER `discount_rate`,
  ADD COLUMN `min_purchase` decimal(12,0) DEFAULT 0 AFTER `max_discount`,
  ADD COLUMN `min_total_items` int NOT NULL DEFAULT 0 AFTER `min_purchase`,
  ADD COLUMN `qty_per_deal` int NOT NULL DEFAULT 1 AFTER `min_total_items`,
  ADD COLUMN `promo_unit_price` decimal(12,0) NULL AFTER `qty_per_deal`,
  ADD COLUMN `repeatable` tinyint(1) NOT NULL DEFAULT 0 AFTER `promo_unit_price`,
  ADD COLUMN `target_product_ids` json NULL AFTER `applicable_items`,
  ADD COLUMN `target_category_ids` json NULL AFTER `target_product_ids`,
  ADD COLUMN `excluded_product_ids` json NULL AFTER `target_category_ids`,
  ADD COLUMN `excluded_category_ids` json NULL AFTER `excluded_product_ids`,
  ADD COLUMN `required_items` json NULL AFTER `excluded_category_ids`,
  ADD COLUMN `reward_items` json NULL AFTER `required_items`,
  ADD COLUMN `active_days` json NULL AFTER `reward_items`;

UPDATE `coupon`
SET
  `promo_application` = CASE
    WHEN `is_claimable` = 1 THEN 'claimable_voucher'
    WHEN `is_auto_apply` = 1 THEN 'automatic'
    ELSE 'coupon_code'
  END,
  `promo_type` = CASE
    WHEN COALESCE(`discount_rate`, 0) > 0 THEN 'percentage_order'
    ELSE 'fixed_order'
  END,
  `max_discount` = CASE
    WHEN COALESCE(`discount_rate`, 0) > 0 THEN COALESCE(`discount_price`, 0)
    ELSE 0
  END,
  `target_product_ids` = COALESCE(`applicable_items`, JSON_ARRAY()),
  `target_category_ids` = JSON_ARRAY(),
  `excluded_product_ids` = JSON_ARRAY(),
  `excluded_category_ids` = JSON_ARRAY(),
  `required_items` = JSON_ARRAY(),
  `reward_items` = JSON_ARRAY(),
  `active_days` = JSON_ARRAY();
