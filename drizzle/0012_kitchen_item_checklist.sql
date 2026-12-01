-- KALOO POS 16.11.26.28
-- Kitchen checklist per order line item.

ALTER TABLE `order_items`
  ADD COLUMN `kitchen_ready` TINYINT(1) NOT NULL DEFAULT 0 AFTER `price`,
  ADD COLUMN `kitchen_ready_at` TIMESTAMP NULL DEFAULT NULL AFTER `kitchen_ready`,
  ADD COLUMN `kitchen_ready_by` BIGINT UNSIGNED NULL DEFAULT NULL AFTER `kitchen_ready_at`;

-- Existing historical orders should not appear as unfinished in Kitchen history.
UPDATE `order_items` oi
INNER JOIN `orders` o ON o.`id` = oi.`order_id`
SET
  oi.`kitchen_ready` = 1,
  oi.`kitchen_ready_at` = COALESCE(o.`ready_at`, o.`completed_at`, o.`updated_at`, o.`created_at`)
WHERE o.`status` IN ('ready', 'completed');

CREATE INDEX `idx_order_items_kitchen_progress`
  ON `order_items` (`order_id`, `kitchen_ready`);
