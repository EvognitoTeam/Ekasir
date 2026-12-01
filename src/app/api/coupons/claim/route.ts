import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { and, eq, isNull, sql } from 'drizzle-orm';

import { db } from '@/db';
import { coupon, couponClaims, users } from '@/db/schema';

const SECRET_KEY = new TextEncoder().encode(
  process.env.JWT_SECRET || 'rahasia-super-aman-evokasir-2026',
);

function getValidUntil(claimedAt: Date, validDays: number, promotionEnd: Date | null) {
  let result: Date | null = null;
  if (validDays > 0) {
    result = new Date(claimedAt);
    result.setDate(result.getDate() + validDays);
  }
  if (promotionEnd && (!result || promotionEnd < result)) result = promotionEnd;
  return result;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const code = String(body.coupon_code || '').trim().toUpperCase();
    if (!code) {
      return NextResponse.json({ success: false, message: 'Kode voucher wajib diisi.' }, { status: 400 });
    }

    const token = (await cookies()).get('kaloopos')?.value;
    if (!token) {
      return NextResponse.json({ success: false, message: 'Silakan login untuk klaim voucher.' }, { status: 401 });
    }

    let userId = 0;
    let mitraId = 0;
    try {
      const { payload } = await jwtVerify(token, SECRET_KEY);
      userId = Number(payload.userId || 0);
      mitraId = Number(payload.mitraId || 0);
    } catch {
      return NextResponse.json({ success: false, message: 'Sesi tidak valid.' }, { status: 401 });
    }

    if (!userId || !mitraId) {
      return NextResponse.json({ success: false, message: 'Sesi customer tidak lengkap.' }, { status: 401 });
    }

    const now = new Date();
    let validUntil: Date | null = null;

    await db.transaction(async (tx) => {
      await tx.execute(sql`
        SELECT id FROM coupon
        WHERE coupon_code = ${code} AND mitra_id = ${mitraId}
        FOR UPDATE
      `);

      const [voucher] = await tx
        .select()
        .from(coupon)
        .where(
          and(
            eq(coupon.coupon_code, code),
            eq(coupon.mitra_id, mitraId),
            isNull(coupon.deletedAt),
          ),
        )
        .limit(1);

      if (!voucher) throw new Error('Kode voucher tidak ditemukan.');
      if (!voucher.is_claimable || voucher.promo_application !== 'claimable_voucher') {
        throw new Error('Promo ini tidak perlu diklaim.');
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
            eq(users.mitra_id, mitraId),
            eq(users.role, 'User'),
            isNull(users.deletedAt),
          ),
        )
        .limit(1);
      if (!customer) throw new Error('Akun customer tidak ditemukan.');

      const claims = await tx
        .select({ userId: couponClaims.user_id, status: couponClaims.status })
        .from(couponClaims)
        .where(and(eq(couponClaims.coupon_id, voucher.id), eq(couponClaims.mitra_id, mitraId)));

      const counted = claims.filter((claim) => claim.status !== 'revoked');
      const totalQuota = Number(voucher.claim_total_quota || 0);
      if (totalQuota > 0 && counted.length >= totalQuota) throw new Error('Kuota claim voucher sudah habis.');

      const userClaimCount = counted.filter((claim) => claim.userId === userId).length;
      const perUserLimit = Math.max(1, Number(voucher.claim_per_user_limit || 1));
      if (userClaimCount >= perUserLimit) throw new Error('Anda sudah mencapai batas claim voucher ini.');

      validUntil = getValidUntil(
        now,
        Number(voucher.valid_days_after_claim || 0),
        voucher.expired_date ? new Date(voucher.expired_date) : null,
      );

      await tx.insert(couponClaims).values({
        coupon_id: voucher.id,
        mitra_id: mitraId,
        user_id: userId,
        source: 'customer_claim',
        status: 'active',
        claimed_at: now,
        valid_from: now,
        valid_until: validUntil,
        createdAt: now,
        updatedAt: now,
      });
    });

    return NextResponse.json({
      success: true,
      message: 'Voucher berhasil diklaim dan ditambahkan ke akun Anda.',
      valid_until: validUntil,
    });
  } catch (error) {
    console.error('Error klaim voucher:', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Terjadi kesalahan pada server.' },
      { status: 400 },
    );
  }
}
