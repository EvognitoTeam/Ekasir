ALTER TABLE `addon_categories`
  ADD COLUMN `group_type` varchar(20) NOT NULL DEFAULT 'addon' AFTER `max_selected`;

-- Existing groups stay as Addon by default.
-- Open Admin > Operasional > Addon Menu and mark only true product-variant groups
-- (for example Cup Size / Size) as Variant.
