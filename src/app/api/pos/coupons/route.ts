import crypto from 'crypto';

import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';

import { db } from '@/db';
import {
  addonCategories,
  addons,
  branches,
  categories,
  coupon,
  couponBranches,
  couponClaims,
  products,
  users,
} from '@/db/schema';

const SECRET_KEY = new TextEncoder().encode(
  process.env.JWT_SECRET || 'rahasia-super-aman-evokasir-2026',
);

export const dynamic = 'force-dynamic';

type AuthPayload = {
  role?: string;
  mitraId?: number | string;
  branchId?: number | string | null;
};

type Requirement = { product_id: number; qty: number };

async function getAuthPayload(): Promise<AuthPayload | null> {
  const token = (await cookies()).get('kaloopos')?.value;
  if (!token) return null;
  try {
    return (await jwtVerify(token, SECRET_KEY)).payload as AuthPayload;
  } catch {
    return null;
  }
}

function normalizeNumberArray(value: unknown): number[] {
  let source: unknown = value;

  if (typeof source === 'string') {
    const raw = source;

    try {
      source = JSON.parse(raw);
    } catch {
      source = raw
        .split(',')
        .map((item) => item.trim());
    }
  }

  if (!Array.isArray(source)) {
    return [];
  }

  return [
    ...new Set(
      source
        .map((item) => Number(item))
        .filter(
          (item) =>
            Number.isInteger(item) &&
            item > 0,
        ),
    ),
  ];
}

function normalizeDays(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map(Number).filter((item) => Number.isInteger(item) && item >= 0 && item <= 6))];
}

function normalizeRequirements(value: unknown): Requirement[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const productId = Number((item as any).product_id ?? (item as any).productId);
      const qty = Math.max(1, Math.floor(Number((item as any).qty ?? 1)));
      if (!Number.isInteger(productId) || productId <= 0) return null;
      return { product_id: productId, qty };
    })
    .filter((item): item is Requirement => item !== null);
}

function positiveInteger(value: unknown, fallback = 0): number {
  const parsed = Math.floor(Number(value ?? fallback));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function moneyOrNull(value: unknown): string | null {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) && parsed > 0 ? String(Math.floor(parsed)) : null;
}

function normalizeApplication(value: unknown): 'coupon_code' | 'automatic' | 'claimable_voucher' {
  const normalized = String(value ?? '').trim();
  if (normalized === 'automatic' || normalized === 'claimable_voucher') return normalized;
  return 'coupon_code';
}

function normalizePromoType(value: unknown) {
  const normalized = String(value ?? '').trim();
  const allowed = new Set([
    'fixed_order',
    'percentage_order',
    'fixed_item',
    'percentage_item',
    'special_price_qty',
    'bundle_fixed',
    'bundle_percentage',
    'buy_x_get_y',
  ]);
  return allowed.has(normalized) ? normalized : 'percentage_order';
}

async function resolveValidTargetVariantIds(
  mitraId: number,
  targetProductIdsInput: unknown,
  requestedVariantIdsInput: unknown,
): Promise<number[]> {
  const targetProductIds = normalizeNumberArray(targetProductIdsInput);
  const requestedVariantIds = normalizeNumberArray(requestedVariantIdsInput);
  if (targetProductIds.length === 0 || requestedVariantIds.length === 0) return [];

  // IMPORTANT: products.addon_id stores ADDON ITEM IDs, not addon category/group IDs.
  // Therefore the valid variant set must be derived from the exact addon items attached
  // to the selected Target Products, then filtered by their parent group_type=variant.
  const productRows = await db
    .select({ id: products.id, addon_id: products.addon_id })
    .from(products)
    .where(
      and(
        eq(products.mitra_id, mitraId),
        inArray(products.id, targetProductIds),
        isNull(products.deletedAt),
      ),
    );

  const attachedAddonItemIds = [
    ...new Set(productRows.flatMap((product) => normalizeNumberArray(product.addon_id))),
  ];
  if (attachedAddonItemIds.length === 0) return [];

  const candidateIds = requestedVariantIds.filter((id) => attachedAddonItemIds.includes(id));
  if (candidateIds.length === 0) return [];

  const validOptions = await db
    .select({ id: addons.id })
    .from(addons)
    .innerJoin(addonCategories, eq(addons.category_id, addonCategories.id))
    .where(
      and(
        eq(addons.mitra_id, mitraId),
        eq(addonCategories.mitra_id, mitraId),
        eq(addonCategories.group_type, 'variant'),
        inArray(addons.id, candidateIds),
        isNull(addons.deletedAt),
      ),
    );

  return validOptions.map((option) => option.id);
}

async function resolveBranchIds(payload: AuthPayload, requested: unknown): Promise<number[]> {
  if (payload.branchId) return [Number(payload.branchId)];
  const ids = normalizeNumberArray(requested);
  if (ids.length === 0) return [];

  const valid = await db
    .select({ id: branches.id })
    .from(branches)
    .where(
      and(
        eq(branches.mitra_id, Number(payload.mitraId)),
        inArray(branches.id, ids),
        isNull(branches.deletedAt),
      ),
    );

  if (valid.length !== ids.length) {
    throw new Error('Salah satu cabang tidak valid.');
  }
  return ids;
}

async function attachBranchIds(rows: Array<typeof coupon.$inferSelect>) {
  if (rows.length === 0) return [];
  const mappings = await db
    .select()
    .from(couponBranches)
    .where(inArray(couponBranches.coupon_id, rows.map((row) => row.id)));

  const map = new Map<number, number[]>();
  for (const item of mappings) {
    map.set(item.coupon_id, [...(map.get(item.coupon_id) || []), item.branch_id]);
  }
  return rows.map((row) => ({ ...row, branch_ids: map.get(row.id) || [] }));
}

function generateRandomCode(prefix: string) {
  const normalized = prefix.replace(/[^A-Z0-9]/g, '').slice(0, 16) || 'VCHR';
  const suffix = crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
  return `${normalized}${suffix}`;
}

function generateInternalCode(prefix = 'AUTO') {
  return `${prefix}-${crypto.randomBytes(5).toString('hex').toUpperCase()}`.slice(0, 50);
}

function buildCouponValues(body: any, campaignGroupId: string | null) {
  const application = normalizeApplication(body.promo_application);
  const promoType = normalizePromoType(body.promo_type);
  const targetProducts = normalizeNumberArray(body.target_product_ids ?? body.applicable_items);

  return {
    branch_id: null,
    title: String(body.title ?? '').trim(),
    description: String(body.description ?? '').trim() || null,
    terms: String(body.terms ?? '').trim() || null,
    image: body.thumbnail_image || body.image || null,
    banner_image: String(body.banner_image ?? '').trim() || null,
    thumbnail_image: String(body.thumbnail_image ?? '').trim() || null,
    promo_application: application,
    promo_type: promoType,
    is_member_only: Boolean(body.is_member_only),
    first_order_only: Boolean(body.first_order_only),
    stackable: Boolean(body.stackable),
    is_active: body.is_active !== false,
    badge: String(body.badge ?? '').trim().slice(0, 80) || null,
    priority: positiveInteger(body.priority),

    discount_rate: positiveInteger(body.discount_rate) || null,
    discount_price: moneyOrNull(body.discount_price),
    max_discount: moneyOrNull(body.max_discount) ?? '0',
    min_purchase: moneyOrNull(body.min_purchase) ?? '0',
    min_total_items: positiveInteger(body.min_total_items),
    qty_per_deal: Math.max(1, positiveInteger(body.qty_per_deal, 1)),
    promo_unit_price: moneyOrNull(body.promo_unit_price),
    repeatable: Boolean(body.repeatable),

    applicable_items: targetProducts,
    target_product_ids: targetProducts,
    target_category_ids: normalizeNumberArray(body.target_category_ids),
    excluded_product_ids: normalizeNumberArray(body.excluded_product_ids),
    excluded_category_ids: normalizeNumberArray(body.excluded_category_ids),
    target_variant_ids: normalizeNumberArray(body.target_variant_ids),
    required_items: normalizeRequirements(body.required_items),
    reward_items: normalizeRequirements(body.reward_items),
    active_days: normalizeDays(body.active_days),

    max_use: positiveInteger(body.max_use),
    is_auto_apply: application === 'automatic',
    max_use_per_user: positiveInteger(body.max_use_per_user),
    daily_user_limit: positiveInteger(body.daily_user_limit),
    monthly_user_limit: positiveInteger(body.monthly_user_limit),
    yearly_user_limit: positiveInteger(body.yearly_user_limit),
    is_claimable: application === 'claimable_voucher',
    claim_total_quota: positiveInteger(body.claim_total_quota),
    claim_per_user_limit: Math.max(1, positiveInteger(body.claim_per_user_limit, 1)),
    claim_start_date: body.claim_start_date ? new Date(body.claim_start_date) : null,
    claim_end_date: body.claim_end_date ? new Date(body.claim_end_date) : null,
    valid_days_after_claim: positiveInteger(body.valid_days_after_claim),
    campaign_group_id: campaignGroupId,
    start_date: body.start_date ? new Date(body.start_date) : null,
    expired_date: body.expired_date ? new Date(body.expired_date) : null,
    updatedAt: new Date(),
  };
}

function validatePayload(body: any) {
  const title = String(body.title ?? '').trim();
  if (!title) throw new Error('Nama promosi wajib diisi.');

  const application = normalizeApplication(body.promo_application);
  const promoType = normalizePromoType(body.promo_type);
  if (application === 'coupon_code' && !String(body.coupon_code ?? '').trim()) {
    throw new Error('Kode kupon wajib diisi untuk aplikasi Coupon Code.');
  }

  if (promoType.includes('percentage')) {
    const rate = Number(body.discount_rate ?? 0);
    if (!(rate > 0 && rate <= 100)) throw new Error('Persentase diskon harus 1 sampai 100%.');
  }

  if (promoType === 'fixed_order' || promoType === 'fixed_item' || promoType === 'bundle_fixed') {
    if (Number(body.discount_price ?? 0) <= 0) throw new Error('Nominal promo harus lebih dari Rp0.');
  }

  if (promoType === 'special_price_qty') {
    if (Number(body.qty_per_deal ?? 0) <= 0 || Number(body.promo_unit_price ?? 0) < 0) {
      throw new Error('Qty per deal dan harga promo wajib valid.');
    }
  }

  if (promoType.startsWith('bundle_') || promoType === 'buy_x_get_y') {
    if (normalizeRequirements(body.required_items).length === 0) {
      throw new Error('Bundle membutuhkan minimal satu Required Item.');
    }
  }

  if (promoType === 'buy_x_get_y' && normalizeRequirements(body.reward_items).length === 0) {
    throw new Error('Buy X Get Y membutuhkan minimal satu Reward Item.');
  }

  if (body.start_date && body.expired_date && new Date(body.expired_date) <= new Date(body.start_date)) {
    throw new Error('Waktu berakhir harus setelah waktu mulai.');
  }

  if (application === 'claimable_voucher' && body.claim_start_date && body.claim_end_date && new Date(body.claim_end_date) <= new Date(body.claim_start_date)) {
    throw new Error('Claim Ends harus setelah Claim Starts.');
  }
}

export async function GET() {
  try {
    const payload = await getAuthPayload();
    if (!payload || payload.role === 'User' || !payload.mitraId) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const mitraId = Number(payload.mitraId);
    let rows = await db
      .select()
      .from(coupon)
      .where(and(eq(coupon.mitra_id, mitraId), isNull(coupon.deletedAt)))
      .orderBy(asc(coupon.id));

    let data = await attachBranchIds(rows);
    if (payload.branchId) {
      const branchId = Number(payload.branchId);
      data = data.filter((item) => item.branch_ids.length === 0 || item.branch_ids.includes(branchId));
    }

    const [branchRows, categoryRows, rawProductRows, addonGroupRows, addonRows, customerRows, claimRows] = await Promise.all([
      db
        .select({ id: branches.id, name: branches.name, branch_slug: branches.branch_slug })
        .from(branches)
        .where(and(eq(branches.mitra_id, mitraId), isNull(branches.deletedAt)))
        .orderBy(asc(branches.name)),
      db
        .select({ id: categories.id, name: categories.name, branch_id: categories.branch_id })
        .from(categories)
        .where(and(eq(categories.mitra_id, mitraId), isNull(categories.deletedAt)))
        .orderBy(asc(categories.name)),
      db
        .select({
          id: products.id,
          name: products.name,
          branch_id: products.branch_id,
          category_id: products.categories_id,
          price: products.price,
          image: products.image,
          addon_id: products.addon_id,
        })
        .from(products)
        .where(and(eq(products.mitra_id, mitraId), isNull(products.deletedAt)))
        .orderBy(asc(products.name)),
      db
        .select({ id: addonCategories.id, name: addonCategories.name, maxSelected: addonCategories.maxSelected, group_type: addonCategories.group_type, branch_id: addonCategories.branch_id })
        .from(addonCategories)
        .where(eq(addonCategories.mitra_id, mitraId)),
      db
        .select({ id: addons.id, name: addons.name, category_id: addons.category_id, branch_id: addons.branch_id, is_active: addons.is_active })
        .from(addons)
        .where(and(eq(addons.mitra_id, mitraId), isNull(addons.deletedAt))),
      db
        .select({ id: users.id, name: users.name, email: users.email, phone: users.phone, memberId: users.memberId })
        .from(users)
        .where(and(eq(users.mitra_id, mitraId), eq(users.role, 'User'), isNull(users.deletedAt)))
        .orderBy(asc(users.name)),
      data.length > 0
        ? db.select().from(couponClaims).where(and(eq(couponClaims.mitra_id, mitraId), inArray(couponClaims.coupon_id, data.map((item) => item.id))))
        : Promise.resolve([]),
    ]);

    const groupById = new Map(addonGroupRows.map((group) => [group.id, group]));
    const addonById = new Map(addonRows.map((addon) => [addon.id, addon]));

    const productRows = rawProductRows.map((product) => {
      // products.addon_id contains the concrete addon ITEM IDs assigned to this product.
      // Only those exact items are eligible here. We then inspect each item's parent
      // category and expose it only when that group is explicitly a Product Variant.
      const attachedAddonItemIds = normalizeNumberArray(product.addon_id);
      const variants = attachedAddonItemIds.flatMap((addonItemId) => {
        const addon = addonById.get(addonItemId);
        if (!addon?.category_id || addon.is_active === false) return [];

        const group = groupById.get(addon.category_id);
        if (!group || group.group_type !== 'variant' || Number(group.maxSelected || 0) !== 1) return [];

        return [{
          id: addon.id,
          label: addon.name,
          group: group.name,
        }];
      });

      const { addon_id: _addonId, ...rest } = product;
      return { ...rest, variants };
    });

    const claimStats = new Map<number, { total: number; active: number; redeemed: number }>();
    for (const claim of claimRows) {
      const current = claimStats.get(claim.coupon_id) || { total: 0, active: 0, redeemed: 0 };
      current.total += 1;
      if (claim.status === 'active') current.active += 1;
      if (claim.status === 'redeemed') current.redeemed += 1;
      claimStats.set(claim.coupon_id, current);
    }

    data = data.map((item) => ({
      ...item,
      claim_count: claimStats.get(item.id)?.total || 0,
      active_claim_count: claimStats.get(item.id)?.active || 0,
      redeemed_claim_count: claimStats.get(item.id)?.redeemed || 0,
    }));

    return NextResponse.json({
      success: true,
      data,
      meta: { branches: branchRows, categories: categoryRows, products: productRows, customers: customerRows },
    });
  } catch (error) {
    console.error('GET Coupons Error:', error);
    return NextResponse.json({ success: false, message: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const payload = await getAuthPayload();
    if (!payload || payload.role === 'User' || !payload.mitraId) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    validatePayload(body);
    const branchIds = await resolveBranchIds(payload, body.branch_ids);
    const application = normalizeApplication(body.promo_application);
    const bulkCount = 1;
    const campaignGroupId = null;
    const inputCode = String(body.coupon_code ?? '').trim().toUpperCase().replace(/\s+/g, '');
    const values = buildCouponValues(body, campaignGroupId);
    values.target_variant_ids = await resolveValidTargetVariantIds(
      Number(payload.mitraId),
      values.target_product_ids,
      body.target_variant_ids,
    );

    await db.transaction(async (tx) => {
      for (let index = 0; index < bulkCount; index += 1) {
        let code = inputCode;
        if (application === 'automatic') code = inputCode || generateInternalCode('AUTO');
        if (application === 'claimable_voucher') {
          code = bulkCount > 1 ? generateRandomCode(inputCode || 'VCHR') : inputCode || generateRandomCode('VCHR');
        }

        const inserted = await tx
          .insert(coupon)
          .values({
            ...values,
            mitra_id: Number(payload.mitraId),
            coupon_code: code,
            already_used: 0,
            createdAt: new Date(),
          })
          .$returningId();

        const couponId = inserted[0]?.id;
        if (couponId && branchIds.length > 0) {
          await tx.insert(couponBranches).values(
            branchIds.map((branchId) => ({ coupon_id: couponId, branch_id: branchId })),
          );
        }
      }
    });

    return NextResponse.json({
      success: true,
      message: bulkCount > 1 ? `${bulkCount} voucher berhasil dibuat.` : 'Promosi berhasil dibuat.',
    });
  } catch (error) {
    console.error('POST Coupon Error:', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Gagal membuat promosi.' },
      { status: 400 },
    );
  }
}

export async function PUT(request: Request) {
  try {
    const payload = await getAuthPayload();
    if (!payload || payload.role === 'User' || !payload.mitraId) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const id = Number(new URL(request.url).searchParams.get('id'));
    if (!id) return NextResponse.json({ success: false, message: 'ID promo dibutuhkan.' }, { status: 400 });

    const body = await request.json();
    validatePayload(body);
    const branchIds = await resolveBranchIds(payload, body.branch_ids);
    const application = normalizeApplication(body.promo_application);
    let code = String(body.coupon_code ?? '').trim().toUpperCase().replace(/\s+/g, '');
    if (!code && application === 'automatic') code = generateInternalCode('AUTO');
    if (!code && application === 'claimable_voucher') code = generateRandomCode('VCHR');

    const values = buildCouponValues(body, null);
    values.target_variant_ids = await resolveValidTargetVariantIds(
      Number(payload.mitraId),
      values.target_product_ids,
      body.target_variant_ids,
    );
    const { campaign_group_id: _campaignGroupId, ...updateValues } = values;

    await db.transaction(async (tx) => {
      await tx
        .update(coupon)
        .set({ ...updateValues, coupon_code: code })
        .where(
          and(
            eq(coupon.id, id),
            eq(coupon.mitra_id, Number(payload.mitraId)),
            isNull(coupon.deletedAt),
          ),
        );

      await tx.delete(couponBranches).where(eq(couponBranches.coupon_id, id));
      if (branchIds.length > 0) {
        await tx.insert(couponBranches).values(
          branchIds.map((branchId) => ({ coupon_id: id, branch_id: branchId })),
        );
      }
    });

    return NextResponse.json({ success: true, message: 'Promosi berhasil diperbarui.' });
  } catch (error) {
    console.error('PUT Coupon Error:', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Gagal memperbarui promosi.' },
      { status: 400 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const payload = await getAuthPayload();
    if (!payload || payload.role === 'User' || !payload.mitraId) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const id = Number(new URL(request.url).searchParams.get('id'));
    if (!id) return NextResponse.json({ success: false, message: 'ID promo dibutuhkan.' }, { status: 400 });

    const body = await request.json();
    if (typeof body.is_active !== 'boolean') {
      return NextResponse.json({ success: false, message: 'Status aktif tidak valid.' }, { status: 400 });
    }

    await db
      .update(coupon)
      .set({ is_active: body.is_active, updatedAt: new Date() })
      .where(and(eq(coupon.id, id), eq(coupon.mitra_id, Number(payload.mitraId)), isNull(coupon.deletedAt)));

    return NextResponse.json({ success: true, message: body.is_active ? 'Promo diaktifkan.' : 'Promo dinonaktifkan.' });
  } catch (error) {
    console.error('PATCH Coupon Error:', error);
    return NextResponse.json({ success: false, message: 'Gagal mengubah status promo.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const payload = await getAuthPayload();
    if (!payload || payload.role === 'User' || !payload.mitraId) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const id = Number(new URL(request.url).searchParams.get('id'));
    if (!id) return NextResponse.json({ success: false, message: 'ID promo dibutuhkan.' }, { status: 400 });

    await db
      .update(coupon)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(coupon.id, id), eq(coupon.mitra_id, Number(payload.mitraId))));

    return NextResponse.json({ success: true, message: 'Promosi berhasil dihapus.' });
  } catch (error) {
    console.error('DELETE Coupon Error:', error);
    return NextResponse.json({ success: false, message: 'Gagal menghapus promosi.' }, { status: 500 });
  }
}
