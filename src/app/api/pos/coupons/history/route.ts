import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { and, desc, eq } from 'drizzle-orm';

import { db } from '@/db';
import { branches, coupon, couponClaims, couponUsages, orders, users } from '@/db/schema';

const SECRET_KEY = new TextEncoder().encode(
  process.env.JWT_SECRET || 'rahasia-super-aman-evokasir-2026',
);

export const dynamic = 'force-dynamic';

type AuthPayload = { role?: string; mitraId?: number | string };

async function getAuthPayload(): Promise<AuthPayload | null> {
  const token = (await cookies()).get('kaloopos')?.value;
  if (!token) return null;
  try {
    return (await jwtVerify(token, SECRET_KEY)).payload as AuthPayload;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  try {
    const payload = await getAuthPayload();
    if (!payload || payload.role === 'User' || !payload.mitraId) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const url = new URL(request.url);
    const type = url.searchParams.get('type') === 'claims' ? 'claims' : 'usage';
    const couponId = Number(url.searchParams.get('coupon_id') || 0);
    const limit = Math.min(500, Math.max(20, Number(url.searchParams.get('limit') || 200)));
    const mitraId = Number(payload.mitraId);

    if (type === 'claims') {
      const conditions = [eq(couponClaims.mitra_id, mitraId)];
      if (couponId) conditions.push(eq(couponClaims.coupon_id, couponId));

      const rows = await db
        .select({
          id: couponClaims.id,
          couponId: couponClaims.coupon_id,
          promoTitle: coupon.title,
          promoCode: coupon.coupon_code,
          userId: couponClaims.user_id,
          customerName: users.name,
          customerEmail: users.email,
          memberId: users.memberId,
          source: couponClaims.source,
          status: couponClaims.status,
          claimedAt: couponClaims.claimed_at,
          validUntil: couponClaims.valid_until,
          redeemedAt: couponClaims.redeemed_at,
          orderId: couponClaims.order_id,
        })
        .from(couponClaims)
        .leftJoin(coupon, eq(couponClaims.coupon_id, coupon.id))
        .leftJoin(users, eq(couponClaims.user_id, users.id))
        .where(and(...conditions))
        .orderBy(desc(couponClaims.claimed_at), desc(couponClaims.id))
        .limit(limit);

      return NextResponse.json({ success: true, data: rows });
    }

    const conditions = [eq(couponUsages.mitra_id, mitraId)];
    if (couponId) conditions.push(eq(couponUsages.coupon_id, couponId));

    const rows = await db
      .select({
        id: couponUsages.id,
        couponId: couponUsages.coupon_id,
        promoTitle: coupon.title,
        promoCode: coupon.coupon_code,
        orderId: couponUsages.order_id,
        orderCode: orders.order_code,
        branchName: branches.name,
        userId: couponUsages.user_id,
        customerName: users.name,
        customerEmail: users.email,
        discountAmount: couponUsages.discount_amount,
        createdAt: couponUsages.createdAt,
      })
      .from(couponUsages)
      .leftJoin(coupon, eq(couponUsages.coupon_id, coupon.id))
      .leftJoin(orders, eq(couponUsages.order_id, orders.id))
      .leftJoin(branches, eq(orders.branch_id, branches.id))
      .leftJoin(users, eq(couponUsages.user_id, users.id))
      .where(and(...conditions))
      .orderBy(desc(couponUsages.createdAt), desc(couponUsages.id))
      .limit(limit);

    return NextResponse.json({ success: true, data: rows });
  } catch (error) {
    console.error('GET Coupon History Error:', error);
    return NextResponse.json({ success: false, message: 'Gagal memuat history promo.' }, { status: 500 });
  }
}
