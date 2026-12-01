-- KALOO POS 16.11.26.17
-- Loyalty Point Formula + Tier UI support.
-- Jalankan setelah migration loyalty sebelumnya.

ALTER TABLE settings
  ADD COLUMN points_rounding_mode VARCHAR(20) NOT NULL DEFAULT 'floor' AFTER points_include_tax_service;

ALTER TABLE loyalty_tiers
  ADD COLUMN badge_color VARCHAR(20) NOT NULL DEFAULT '#7C8A7F' AFTER earning_percentage;

-- Migrasikan formula lama ke formula tier baru tanpa menyentuh konfigurasi redemption.
-- Untuk konfigurasi tier lama, point value earning mengikuti nilai point lama agar hasil tidak berubah drastis.
-- Untuk konfigurasi fixed-ratio lama, gunakan Rp100 sebagai nilai awal 1 point dan bisa diubah dari Admin > Loyalty.
UPDATE settings
SET
  points_earn_rate = CASE
    WHEN points_earning_mode = 'tier_percentage' THEN COALESCE(NULLIF(points_redeem_rate, 0), 100)
    ELSE 100
  END,
  points_earning_mode = 'tier_percentage',
  points_tier_basis = 'lifetime_spending',
  points_rounding_mode = COALESCE(NULLIF(points_rounding_mode, ''), 'floor');

UPDATE loyalty_tiers
SET badge_color = COALESCE(NULLIF(badge_color, ''), '#7C8A7F');
