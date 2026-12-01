ALTER TABLE `branches`
  ADD COLUMN `opening_time` varchar(5) NULL AFTER `phone`,
  ADD COLUMN `closing_time` varchar(5) NULL AFTER `opening_time`,
  ADD COLUMN `is_24_hours` tinyint(1) NOT NULL DEFAULT 0 AFTER `closing_time`;
