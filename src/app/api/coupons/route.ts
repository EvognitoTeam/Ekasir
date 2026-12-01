import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';
import { and, eq, inArray, isNull } from 'drizzle-orm';

import { db } from '@/db';
import {
  branches,
  coupon,
  couponBranches,
  couponClaims,
  couponUsages,
  mitra,
  orders,
} from '@/db/schema';

export const dynamic = 'force-dynamic';

const SECRET_KEY = new TextEncoder().encode(
  process.env.JWT_SECRET || 'rahasia-super-aman-evokasir-2026',
);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get('slug');
  const branchSlug = searchParams.get('branch_slug');
  const includeHistory = searchParams.get('include_history') === 'true';

  if (!slug) {
    return NextResponse.json({ success: false, message: 'Slug diperlukan' }, { status: 400 });
  }

  try {
    const [foundMitra] = await db
      .select({ id: mitra.id })
      .from(mitra)
      .where(and(eq(mitra.mitra_slug, slug), isNull(mitra.deletedAt)))
      .limit(1);

    if (!foundMitra) {
      return NextResponse.json({ success: false, message: 'Mitra tidak ditemukan' }, { status: 404 });
    }

    let branchId: number | null = null;
    if (branchSlug) {
      const [branch] = await db
        .select({ id: branches.id })
        .from(branches)
        .where(
          and(
            eq(branches.mitra_id, foundMitra.id),
            eq(branches.branch_slug, branchSlug),
            isNull(branches.deletedAt),
          ),
        )
        .limit(1);
      if (!branch) {
        return NextResponse.json({ success: false, message: 'Cabang tidak ditemukan' }, { status: 404 });
      }
      branchId = branch.id;
    }

    let userId: number | null = null;
    const cookieStore = await cookies();
    const token = cookieStore.get('kaloopos')?.value;
    if (token) {
      try {
        const { payload } = await jwtVerify(token, SECRET_KEY);
        if (payload?.userId) userId = Number(payload.userId);
      } catch {
        userId = null;
      }
    }

    const rows = await db
      .select()
      .from(coupon)
      .where(and(eq(coupon.mitra_id, foundMitra.id), isNull(coupon.deletedAt)));

    if (rows.length === 0) return NextResponse.json({ success: true, data: [] });

    const couponIds = rows.map((row) => row.id);
    const [mappings, usages, claimRows, paidOrders] = await Promise.all([
      db.select().from(couponBranches).where(inArray(couponBranches.coupon_id, couponIds)),
      userId
        ? db
            .select({ couponId: couponUsages.coupon_id })
            .from(couponUsages)
            .where(eq(couponUsages.user_id, userId))
        : Promise.resolve([]),
      userId
        ? db
            .select({
              id: couponClaims.id,
              couponId: couponClaims.coupon_id,
              status: couponClaims.status,
              validFrom: couponClaims.valid_from,
              validUntil: couponClaims.valid_until,
              claimedAt: couponClaims.claimed_at,
            })
            .from(couponClaims)
            .where(and(eq(couponClaims.mitra_id, foundMitra.id), eq(couponClaims.user_id, userId)))
        : Promise.resolve([]),
      userId
        ? db
            .select({ id: orders.id })
            .from(orders)
            .where(
              and(
                eq(orders.mitra_id, foundMitra.id),
                eq(orders.user_id, userId),
                eq(orders.payment_status, '2'),
                isNull(orders.deletedAt),
              ),
            )
            .limit(1)
        : Promise.resolve([]),
    ]);

    const branchMap = new Map<number, number[]>();
    for (const item of mappings) {
      branchMap.set(item.coupon_id, [...(branchMap.get(item.coupon_id) || []), item.branch_id]);
    }
    const usedCouponIds = new Set(usages.map((item) => item.couponId));
    const claimsByCoupon = new Map<number, typeof claimRows>();
    for (const claim of claimRows) {
      claimsByCoupon.set(claim.couponId, [...(claimsByCoupon.get(claim.couponId) || []), claim]);
    }

    const now = new Date();
    const hasPaidOrder = paidOrders.length > 0;

    const data = rows
      .map((row) => {
        const branchIds = branchMap.get(row.id) || [];
        const claims = claimsByCoupon.get(row.id) || [];
        const activeClaim = claims.find(
          (claim) =>
            claim.status === 'active' &&
            (!claim.validFrom || new Date(claim.validFrom) <= now) &&
            (!claim.validUntil || new Date(claim.validUntil) >= now),
        );
        const latestClaim = [...claims].sort(
          (a, b) => new Date(b.claimedAt).getTime() - new Date(a.claimedAt).getTime(),
        )[0];

        return {
          ...row,
          branch_ids: branchIds,
          is_used: usedCouponIds.has(row.id),
          claimed_by_user_id: activeClaim ? userId : null,
          claim_status: activeClaim?.status ?? latestClaim?.status ?? null,
          claim_valid_until: activeClaim?.validUntil ?? latestClaim?.validUntil ?? null,
          has_claim: claims.length > 0,
        };
      })
      .filter((row) => {
        const branchApplies = row.branch_ids.length === 0 || (branchId !== null && row.branch_ids.includes(branchId));
        if (!branchApplies) return false;

        if (row.is_member_only && !userId && !includeHistory) return false;
        if (row.first_order_only && (!userId || hasPaidOrder) && !includeHistory) return false;

        const activeDays = Array.isArray(row.active_days) ? row.active_days.map(Number) : [];
        if (!includeHistory && activeDays.length > 0 && !activeDays.includes(now.getDay())) return false;

        if (row.is_claimable) {
          if (!userId) return false;
          if (includeHistory) return row.has_claim;
          if (!row.has_claim || row.claim_status !== 'active') return false;
        }

        if (includeHistory) return true;
        if (!row.is_active) return false;
        if (row.start_date && new Date(row.start_date) > now) return false;
        if (row.expired_date && new Date(row.expired_date) < now) return false;
        if (row.max_use > 0 && row.already_used >= row.max_use) return false;
        if (row.is_used && row.is_claimable) return false;
        return true;
      });

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('Error fetching coupon:', error);
    return NextResponse.json({ success: false, message: 'Gagal mengambil kupon' }, { status: 500 });
  }
}
