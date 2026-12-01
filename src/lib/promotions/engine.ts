export type PromotionType =
  | 'fixed_order'
  | 'percentage_order'
  | 'fixed_item'
  | 'percentage_item'
  | 'special_price_qty'
  | 'bundle_fixed'
  | 'bundle_percentage'
  | 'buy_x_get_y';

export type PromotionApplication =
  | 'coupon_code'
  | 'automatic'
  | 'claimable_voucher';

export type PromotionItemRequirement = {
  product_id: number;
  qty: number;
};

export type PromotionLike = {
  promo_type?: PromotionType | string | null;
  promo_application?: PromotionApplication | string | null;
  discount_rate?: number | string | null;
  discountRate?: number | string | null;
  discount_price?: number | string | null;
  discountPrice?: number | string | null;
  max_discount?: number | string | null;
  min_purchase?: number | string | null;
  min_total_items?: number | string | null;
  qty_per_deal?: number | string | null;
  promo_unit_price?: number | string | null;
  repeatable?: boolean | number | string | null;
  applicable_items?: unknown;
  target_product_ids?: unknown;
  target_category_ids?: unknown;
  excluded_product_ids?: unknown;
  excluded_category_ids?: unknown;
  target_variant_ids?: unknown;
  required_items?: unknown;
  reward_items?: unknown;
  active_days?: unknown;
  is_active?: boolean | number | string | null;
};

export type PromotionCartLine = {
  productId: number;
  categoryId?: number | null;
  unitPrice: number;
  quantity: number;
  variantIds?: number[];
};

export type PromotionCalculation = {
  subtotal: number;
  totalItems: number;
  eligibleSubtotal: number;
  discountAmount: number;
  promotionType: PromotionType;
  eligible: boolean;
  reason?: 'inactive' | 'day' | 'min_purchase' | 'min_items' | 'target' | 'bundle';
};

function toNumber(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toBoolean(value: unknown, fallback = false): boolean {
  if (value === null || value === undefined || value === '') return fallback;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  const normalized = String(value).trim().toLowerCase();
  return ['1', 'true', 'yes', 'on'].includes(normalized);
}

export function parseNumberArray(value: unknown): number[] {
  let parsed = value;
  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];
  return [...new Set(parsed.map(Number).filter((item) => Number.isInteger(item) && item > 0))];
}

export function parseRequirementArray(value: unknown): PromotionItemRequirement[] {
  let parsed = value;
  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];

  return parsed
    .map((item) => {
      if (typeof item !== 'object' || item === null) return null;
      const productId = Number((item as any).product_id ?? (item as any).productId);
      const qty = Math.max(1, Math.floor(Number((item as any).qty ?? 1)));
      if (!Number.isInteger(productId) || productId <= 0) return null;
      return { product_id: productId, qty };
    })
    .filter((item): item is PromotionItemRequirement => item !== null);
}

function normalizePromotionType(promo: PromotionLike): PromotionType {
  const type = String(promo.promo_type ?? '').trim() as PromotionType;
  const known: PromotionType[] = [
    'fixed_order',
    'percentage_order',
    'fixed_item',
    'percentage_item',
    'special_price_qty',
    'bundle_fixed',
    'bundle_percentage',
    'buy_x_get_y',
  ];
  if (known.includes(type)) return type;
  return toNumber(promo.discount_rate ?? promo.discountRate) > 0
    ? 'percentage_order'
    : 'fixed_order';
}

function normalizedActiveDays(value: unknown): number[] {
  let parsed = value;
  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];
  return [...new Set(parsed.map(Number).filter((day) => Number.isInteger(day) && day >= 0 && day <= 6))];
}

function lineMatchesTarget(line: PromotionCartLine, promo: PromotionLike): boolean {
  const targetProducts = parseNumberArray(
    promo.target_product_ids ?? promo.applicable_items,
  );
  const targetCategories = parseNumberArray(promo.target_category_ids);
  const excludedProducts = parseNumberArray(promo.excluded_product_ids);
  const excludedCategories = parseNumberArray(promo.excluded_category_ids);

  if (excludedProducts.includes(line.productId)) return false;
  if (line.categoryId && excludedCategories.includes(line.categoryId)) return false;

  const matchesPrimaryTarget =
    targetProducts.length === 0 && targetCategories.length === 0
      ? true
      : targetProducts.includes(line.productId) ||
        (line.categoryId !== null && line.categoryId !== undefined && targetCategories.includes(line.categoryId));

  if (!matchesPrimaryTarget) return false;

  const targetVariants = parseNumberArray(promo.target_variant_ids);
  if (targetVariants.length === 0) return true;

  const selectedVariants = Array.isArray(line.variantIds) ? line.variantIds.map(Number) : [];
  return selectedVariants.some((variantId) => targetVariants.includes(variantId));
}

function getLineQty(lines: PromotionCartLine[], productId: number): number {
  return lines
    .filter((line) => line.productId === productId)
    .reduce((sum, line) => sum + line.quantity, 0);
}

function getLineUnitPrice(lines: PromotionCartLine[], productId: number): number {
  const line = lines.find((item) => item.productId === productId);
  return line ? line.unitPrice : 0;
}

function completeBundleCount(
  lines: PromotionCartLine[],
  requirements: PromotionItemRequirement[],
): number {
  if (requirements.length === 0) return 0;
  return Math.max(
    0,
    Math.min(
      ...requirements.map((requirement) =>
        Math.floor(getLineQty(lines, requirement.product_id) / Math.max(1, requirement.qty)),
      ),
    ),
  );
}

function calculateBundleValue(
  lines: PromotionCartLine[],
  requirements: PromotionItemRequirement[],
): number {
  return requirements.reduce(
    (sum, requirement) =>
      sum + getLineUnitPrice(lines, requirement.product_id) * requirement.qty,
    0,
  );
}

function calculateBuyXGetY(
  lines: PromotionCartLine[],
  requiredItems: PromotionItemRequirement[],
  rewardItems: PromotionItemRequirement[],
): number {
  if (requiredItems.length === 0 || rewardItems.length === 0) return 0;

  const productIds = new Set([
    ...requiredItems.map((item) => item.product_id),
    ...rewardItems.map((item) => item.product_id),
  ]);

  let dealCount = Number.POSITIVE_INFINITY;

  for (const productId of productIds) {
    const requiredQty = requiredItems
      .filter((item) => item.product_id === productId)
      .reduce((sum, item) => sum + item.qty, 0);
    const rewardQty = rewardItems
      .filter((item) => item.product_id === productId)
      .reduce((sum, item) => sum + item.qty, 0);
    const totalNeeded = requiredQty + rewardQty;
    if (totalNeeded <= 0) continue;
    dealCount = Math.min(dealCount, Math.floor(getLineQty(lines, productId) / totalNeeded));
  }

  if (!Number.isFinite(dealCount) || dealCount <= 0) return 0;

  return rewardItems.reduce(
    (sum, reward) =>
      sum + getLineUnitPrice(lines, reward.product_id) * reward.qty * dealCount,
    0,
  );
}

export function calculatePromotionDiscount(
  promo: PromotionLike,
  lines: PromotionCartLine[],
  now = new Date(),
): PromotionCalculation {
  const promotionType = normalizePromotionType(promo);
  const subtotal = Math.max(
    0,
    Math.floor(lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0)),
  );
  const totalItems = Math.max(0, lines.reduce((sum, line) => sum + line.quantity, 0));

  if (promo.is_active !== undefined && !toBoolean(promo.is_active, true)) {
    return { subtotal, totalItems, eligibleSubtotal: 0, discountAmount: 0, promotionType, eligible: false, reason: 'inactive' };
  }

  const activeDays = normalizedActiveDays(promo.active_days);
  if (activeDays.length > 0 && !activeDays.includes(now.getDay())) {
    return { subtotal, totalItems, eligibleSubtotal: 0, discountAmount: 0, promotionType, eligible: false, reason: 'day' };
  }

  const minPurchase = Math.max(0, toNumber(promo.min_purchase));
  if (subtotal < minPurchase) {
    return { subtotal, totalItems, eligibleSubtotal: 0, discountAmount: 0, promotionType, eligible: false, reason: 'min_purchase' };
  }

  const minTotalItems = Math.max(0, Math.floor(toNumber(promo.min_total_items)));
  if (totalItems < minTotalItems) {
    return { subtotal, totalItems, eligibleSubtotal: 0, discountAmount: 0, promotionType, eligible: false, reason: 'min_items' };
  }

  const eligibleLines = lines.filter((line) => lineMatchesTarget(line, promo));
  const eligibleSubtotal = Math.max(
    0,
    Math.floor(eligibleLines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0)),
  );

  const rate = Math.max(0, Math.min(100, toNumber(promo.discount_rate ?? promo.discountRate)));
  const fixed = Math.max(0, toNumber(promo.discount_price ?? promo.discountPrice));
  const maxDiscount = Math.max(0, toNumber(promo.max_discount));
  const repeatable = toBoolean(promo.repeatable);
  const qtyPerDeal = Math.max(1, Math.floor(toNumber(promo.qty_per_deal) || 1));
  const promoUnitPrice = Math.max(0, toNumber(promo.promo_unit_price));

  let discount = 0;

  switch (promotionType) {
    case 'fixed_order':
      if (eligibleSubtotal <= 0) break;
      discount = Math.min(fixed, eligibleSubtotal);
      break;

    case 'percentage_order':
      if (eligibleSubtotal <= 0) break;
      discount = Math.floor(eligibleSubtotal * (rate / 100));
      break;

    case 'fixed_item':
      discount = eligibleLines.reduce(
        (sum, line) => sum + Math.min(line.unitPrice, fixed) * line.quantity,
        0,
      );
      break;

    case 'percentage_item':
      discount = Math.floor(eligibleSubtotal * (rate / 100));
      break;

    case 'special_price_qty':
      discount = eligibleLines.reduce((sum, line) => {
        const dealUnits = repeatable
          ? Math.floor(line.quantity / qtyPerDeal) * qtyPerDeal
          : line.quantity >= qtyPerDeal
            ? qtyPerDeal
            : 0;
        if (dealUnits <= 0) return sum;
        const normal = line.unitPrice * dealUnits;
        const promo = promoUnitPrice * dealUnits;
        return sum + Math.max(0, normal - promo);
      }, 0);
      break;

    case 'bundle_fixed': {
      const required = parseRequirementArray(promo.required_items);
      const count = completeBundleCount(lines, required);
      if (count <= 0) {
        return { subtotal, totalItems, eligibleSubtotal, discountAmount: 0, promotionType, eligible: false, reason: 'bundle' };
      }
      discount = Math.min(fixed * count, calculateBundleValue(lines, required) * count);
      break;
    }

    case 'bundle_percentage': {
      const required = parseRequirementArray(promo.required_items);
      const count = completeBundleCount(lines, required);
      if (count <= 0) {
        return { subtotal, totalItems, eligibleSubtotal, discountAmount: 0, promotionType, eligible: false, reason: 'bundle' };
      }
      discount = Math.floor(calculateBundleValue(lines, required) * count * (rate / 100));
      break;
    }

    case 'buy_x_get_y':
      discount = calculateBuyXGetY(
        lines,
        parseRequirementArray(promo.required_items),
        parseRequirementArray(promo.reward_items),
      );
      if (discount <= 0) {
        return { subtotal, totalItems, eligibleSubtotal, discountAmount: 0, promotionType, eligible: false, reason: 'bundle' };
      }
      break;
  }

  if (maxDiscount > 0) discount = Math.min(discount, maxDiscount);
  discount = Math.max(0, Math.min(Math.floor(discount), subtotal));

  return {
    subtotal,
    totalItems,
    eligibleSubtotal,
    discountAmount: discount,
    promotionType,
    eligible: discount > 0,
    reason: discount > 0 ? undefined : 'target',
  };
}
