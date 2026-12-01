import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { and, desc, eq, isNull, sql } from 'drizzle-orm';

import { db } from '@/db';
import { coupon, couponClaims, users } from '@/db/schema';

const SECRET_KEY = new TextEncoder().encode(
  process.env.JWT_SECRET || 'rahasia-super-aman-evokasir-2026',
);

export const dynamic = 'force-dynamic';

type AuthPayload = {
  role?: string;
  userId?: number | string;
  mitraId?: number | string;
};

async function getAuthPayload(): Promise<AuthPayload | null> {
  const token = (await cookies()).get('kaloopos')?.value;
  if (!token) return null;
  try {
    return (await jwtVerify(token, SECRET_KEY)).payload as AuthPayload;
  } catch {
    return null;
  }
}

function claimValidUntil(
  claimedAt: Date,
  validDays: number,
  promotionEnd: Date | null,
): Date | null {
  let result: Date | null = null;
  if (validDays > 0) {
    result = new Date(claimedAt);
    result.setDate(result.getDate() + validDays);
  }
  if (promotionEnd && (!result || promotionEnd < result)) result = promotionEnd;
  return result;
}

export async function GET(request: Request) {
  try {
    const payload = await getAuthPayload();
    if (!payload || payload.role === 'User' || !payload.mitraId) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const couponId = Number(new URL(request.url).searchParams.get('coupon_id'));
    if (!couponId) {
      return NextResponse.json({ success: false, message: 'coupon_id wajib diisi.' }, { status: 400 });
    }

    const rows = await db
      .select({
        id: couponClaims.id,
        couponId: couponClaims.coupon_id,
        userId: couponClaims.user_id,
        customerName: users.name,
        customerEmail: users.email,
        customerPhone: users.phone,
        memberId: users.memberId,
        source: couponClaims.source,
        status: couponClaims.status,
        claimedAt: couponClaims.claimed_at,
        validFrom: couponClaims.valid_from,
        validUntil: couponClaims.valid_until,
        redeemedAt: couponClaims.redeemed_at,
        orderId: couponClaims.order_id,
      })
      .from(couponClaims)
      .leftJoin(users, eq(couponClaims.user_id, users.id))
      .where(
        and(
          eq(couponClaims.mitra_id, Number(payload.mitraId)),
          eq(couponClaims.coupon_id, couponId),
        ),
      )
      .orderBy(desc(couponClaims.claimed_at), desc(couponClaims.id));

    return NextResponse.json({ success: true, data: rows });
  } catch (error) {
    console.error('GET Coupon Claims Error:', error);
    return NextResponse.json({ success: false, message: 'Gagal memuat claim voucher.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const payload = await getAuthPayload();
    if (!payload || payload.role === 'User' || !payload.mitraId) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const couponId = Number(body.coupon_id);
    const userId = Number(body.user_id);
    if (!couponId || !userId) {
      return NextResponse.json({ success: false, message: 'Voucher dan customer wajib dipilih.' }, { status: 400 });
    }

    const now = new Date();

    await db.transaction(async (tx) => {
      await tx.execute(sql`
        SELECT id FROM coupon
        WHERE id = ${couponId} AND mitra_id = ${Number(payload.mitraId)}
        FOR UPDATE
      `);

      const [voucher] = await tx
        .select()
        .from(coupon)
        .where(
          and(
            eq(coupon.id, couponId),
            eq(coupon.mitra_id, Number(payload.mitraId)),
            isNull(coupon.deletedAt),
          ),
        )
        .limit(1);

      if (!voucher || voucher.promo_application !== 'claimable_voucher' || !voucher.is_claimable) {
        throw new Error('Voucher claimable tidak ditemukan.');
      }
      if (!voucher.is_active) throw new Error('Voucher sedang nonaktif.');
      if (voucher.claim_start_date && new Date(voucher.claim_start_date) > now) throw new Error('Periode claim belum dimulai.');
      if (voucher.claim_end_date && new Date(voucher.claim_end_date) < now) throw new Error('Periode claim sudah berakhir.');

      const [customer] = await tx
        .select({ id: users.id })
        .from(users)
        .where(
          and(
            eq(users.id, userId),
            eq(users.mitra_id, Number(payload.mitraId)),
            eq(users.role, 'User'),
            isNull(users.deletedAt),
          ),
        )
        .limit(1);
      if (!customer) throw new Error('Akun customer tidak ditemukan.');

      const allClaims = await tx
        .select({ id: couponClaims.id, userId: couponClaims.user_id, status: couponClaims.status })
        .from(couponClaims)
        .where(
          and(
            eq(couponClaims.coupon_id, couponId),
            eq(couponClaims.mitra_id, Number(payload.mitraId)),
          ),
        );

      const countedClaims = allClaims.filter((item) => item.status !== 'revoked');
      const totalQuota = Number(voucher.claim_total_quota || 0);
      if (totalQuota > 0 && countedClaims.length >= totalQuota) throw new Error('Total claim quota voucher sudah habis.');

      const perUserLimit = Math.max(1, Number(voucher.claim_per_user_limit || 1));
      const userClaims = countedClaims.filter((item) => item.userId === userId).length;
      if (userClaims >= perUserLimit) throw new Error('Customer sudah mencapai batas claim voucher ini.');

      const validUntil = claimValidUntil(
        now,
        Number(voucher.valid_days_after_claim || 0),
        voucher.expired_date ? new Date(voucher.expired_date) : null,
      );

      await tx.insert(couponClaims).values({
        coupon_id: couponId,
        mitra_id: Number(payload.mitraId),
        user_id: userId,
        source: 'admin_assign',
        assigned_by_user_id: payload.userId ? Number(payload.userId) : null,
        status: 'active',
        claimed_at: now,
        valid_from: now,
        valid_until: validUntil,
        createdAt: now,
        updatedAt: now,
      });
    });

    return NextResponse.json({ success: true, message: 'Voucher berhasil di-assign ke customer.' });
  } catch (error) {
    console.error('POST Coupon Claim Error:', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Gagal assign voucher.' },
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

    const body = await request.json();
    const id = Number(body.id);
    if (!id) return NextResponse.json({ success: false, message: 'Claim ID wajib diisi.' }, { status: 400 });

    await db
      .update(couponClaims)
      .set({ status: 'revoked', updatedAt: new Date() })
      .where(and(eq(couponClaims.id, id), eq(couponClaims.mitra_id, Number(payload.mitraId))));

    return NextResponse.json({ success: true, message: 'Claim voucher dicabut.' });
  } catch (error) {
    console.error('PATCH Coupon Claim Error:', error);
    return NextResponse.json({ success: false, message: 'Gagal mencabut claim voucher.' }, { status: 500 });
  }
}
