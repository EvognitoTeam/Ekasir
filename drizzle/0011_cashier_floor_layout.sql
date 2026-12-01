ALTER TABLE `table_list`
  ADD COLUMN `floor_x` INT NULL AFTER `status`,
  ADD COLUMN `floor_y` INT NULL AFTER `floor_x`,
  ADD COLUMN `floor_width` INT NULL AFTER `floor_y`,
  ADD COLUMN `floor_height` INT NULL AFTER `floor_width`,
  ADD COLUMN `floor_status_override` VARCHAR(20) NULL AFTER `floor_height`;

-- Normalize legacy reservation rows. Reserved is canonically status = 3.
UPDATE `table_list`
SET `status` = 3
WHERE `status` = 4;
