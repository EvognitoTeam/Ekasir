import { randomUUID } from 'crypto';
import { NextResponse } from 'next/server';
import { sql } from 'drizzle-orm';

import { db } from '@/db';
import { readKaloSession } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type Row = Record<string, unknown>;
type MysqlResult<T extends Row> = [T[], unknown];

function text(value: unknown) {
  return String(value ?? '').trim();
}

function int(value: unknown, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : fallback;
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

async function requireOwner(request: Request) {
  const session = await readKaloSession();
  if (!session) {
    return { error: NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 }) } as const;
  }
  if (String(session.role ?? '').toLowerCase() !== 'owner') {
    return { error: NextResponse.json({ success: false, message: 'Akun tidak memiliki akses ke Loyalty Admin.' }, { status: 403 }) } as const;
  }
  const mitraId = Number(session.mitraId);
  if (!Number.isInteger(mitraId) || mitraId <= 0) {
    return { error: NextResponse.json({ success: false, message: 'Mitra tidak valid.' }, { status: 403 }) } as const;
  }
  const requestedSlug = text(new URL(request.url).searchParams.get('slug'));
  if (requestedSlug && requestedSlug !== session.slug) {
    return { error: NextResponse.json({ success: false, message: 'Slug mitra tidak sesuai session.' }, { status: 403 }) } as const;
  }
  return { session, mitraId } as const;
}

function mapCustomer(row: Row) {
  return {
    id: int(row.id),
    name: text(row.name) || 'Customer',
    email: text(row.email),
    phone: text(row.phone),
    memberId: text(row.member_id),
    emailVerifiedAt: row.email_verified_at ?? null,
    lastLoginAt: row.login_at ?? null,
    joinedAt: row.created_at ?? null,
    points: int(row.points),
    lifetimeEarned: int(row.lifetime_points_earned),
    lifetimeRedeemed: int(row.lifetime_points_redeemed),
    lifetimeSpending: Number(row.lifetime_spending ?? 0) || 0,
    totalOrders: int(row.total_orders),
    lastOrderAt: row.last_order_at ?? null,
    couponUsageCount: int(row.coupon_usage_count),
    claimedVoucherCount: int(row.claimed_voucher_count),
  };
}

async function loadSummary(mitraId: number) {
  const [rows] = await db.execute(sql`
    SELECT
      (SELECT COUNT(*) FROM users u WHERE u.mitra_id = ${mitraId} AND u.role = 'User' AND u.deleted_at IS NULL) AS total_customers,
      (SELECT COALESCE(SUM(lp.points), 0) FROM loyalty_points lp WHERE lp.mitra_id = ${mitraId} AND lp.deleted_at IS NULL) AS points_in_circulation,
      (SELECT COUNT(*) FROM member_point_ledgers mpl WHERE mpl.mitra_id = ${mitraId}) AS point_transactions,
      (SELECT COUNT(*) FROM coupon_usages cu WHERE cu.mitra_id = ${mitraId}) AS coupon_usages
  `) as unknown as MysqlResult<Row>;
  const row = rows[0] ?? {};
  return {
    totalCustomers: int(row.total_customers),
    pointsInCirculation: int(row.points_in_circulation),
    pointTransactions: int(row.point_transactions),
    couponUsages: int(row.coupon_usages),
  };
}

async function loadCustomers(mitraId: number, search: string, page: number, limit: number) {
  const offset = (page - 1) * limit;
  const pattern = `%${search.toLowerCase()}%`;
  const searchSql = search
    ? sql`AND (LOWER(u.name) LIKE ${pattern} OR LOWER(u.email) LIKE ${pattern} OR LOWER(COALESCE(u.phone,'')) LIKE ${pattern} OR LOWER(COALESCE(u.member_id,'')) LIKE ${pattern})`
    : sql``;

  const [countRows] = await db.execute(sql`
    SELECT COUNT(*) AS total
    FROM users u
    WHERE u.mitra_id = ${mitraId}
      AND u.role = 'User'
      AND u.deleted_at IS NULL
      ${searchSql}
  `) as unknown as MysqlResult<Row>;

  const [rows] = await db.execute(sql`
    SELECT
      u.id,
      u.name,
      u.email,
      u.phone,
      u.member_id,
      u.email_verified_at,
      u.login_at,
      u.created_at,
      (SELECT COALESCE(SUM(lp.points), 0) FROM loyalty_points lp WHERE lp.mitra_id = ${mitraId} AND lp.user_id = u.id AND lp.deleted_at IS NULL) AS points,
      (SELECT COALESCE(SUM(lp.lifetime_points_earned), 0) FROM loyalty_points lp WHERE lp.mitra_id = ${mitraId} AND lp.user_id = u.id AND lp.deleted_at IS NULL) AS lifetime_points_earned,
      (SELECT COALESCE(SUM(lp.lifetime_points_redeemed), 0) FROM loyalty_points lp WHERE lp.mitra_id = ${mitraId} AND lp.user_id = u.id AND lp.deleted_at IS NULL) AS lifetime_points_redeemed,
      (SELECT COALESCE(SUM(lp.lifetime_spending), 0) FROM loyalty_points lp WHERE lp.mitra_id = ${mitraId} AND lp.user_id = u.id AND lp.deleted_at IS NULL) AS lifetime_spending,
      (SELECT COUNT(*) FROM orders o WHERE o.mitra_id = ${mitraId} AND o.user_id = u.id AND o.deleted_at IS NULL) AS total_orders,
      (SELECT MAX(o.created_at) FROM orders o WHERE o.mitra_id = ${mitraId} AND o.user_id = u.id AND o.deleted_at IS NULL) AS last_order_at,
      (SELECT COUNT(*) FROM coupon_usages cu WHERE cu.mitra_id = ${mitraId} AND cu.user_id = u.id) AS coupon_usage_count,
      (SELECT COUNT(*) FROM coupon_claims cc WHERE cc.mitra_id = ${mitraId} AND cc.user_id = u.id AND cc.status <> 'revoked') AS claimed_voucher_count
    FROM users u
    WHERE u.mitra_id = ${mitraId}
      AND u.role = 'User'
      AND u.deleted_at IS NULL
      ${searchSql}
    ORDER BY u.created_at DESC, u.id DESC
    LIMIT ${limit} OFFSET ${offset}
  `) as unknown as MysqlResult<Row>;

  const total = int(countRows[0]?.total);
  return {
    data: rows.map(mapCustomer),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

async function loadPointHistory(mitraId: number, search: string, type: string, page: number, limit: number) {
  const offset = (page - 1) * limit;
  const pattern = `%${search.toLowerCase()}%`;
  const searchSql = search
    ? sql`AND (LOWER(u.name) LIKE ${pattern} OR LOWER(u.email) LIKE ${pattern} OR LOWER(COALESCE(u.member_id,'')) LIKE ${pattern} OR LOWER(COALESCE(mpl.description,'')) LIKE ${pattern} OR LOWER(COALESCE(o.order_code,'')) LIKE ${pattern})`
    : sql``;
  const typeSql = type && type !== 'all' ? sql`AND mpl.type = ${type}` : sql``;

  const [countRows] = await db.execute(sql`
    SELECT COUNT(*) AS total
    FROM member_point_ledgers mpl
    LEFT JOIN users u ON u.id = mpl.user_id
    LEFT JOIN orders o ON o.id = mpl.order_id
    WHERE mpl.mitra_id = ${mitraId}
      ${typeSql}
      ${searchSql}
  `) as unknown as MysqlResult<Row>;

  const [rows] = await db.execute(sql`
    SELECT
      mpl.id,
      mpl.user_id,
      u.name AS customer_name,
      u.email AS customer_email,
      u.member_id,
      mpl.type,
      mpl.points,
      mpl.balance_before,
      mpl.balance_after,
      mpl.description,
      mpl.created_at,
      o.order_code,
      COALESCE(b.name, CASE WHEN mpl.order_id IS NULL THEN 'Group / System' ELSE 'Main Branch' END) AS branch_name
    FROM member_point_ledgers mpl
    LEFT JOIN users u ON u.id = mpl.user_id
    LEFT JOIN orders o ON o.id = mpl.order_id
    LEFT JOIN branches b ON b.id = o.branch_id
    WHERE mpl.mitra_id = ${mitraId}
      ${typeSql}
      ${searchSql}
    ORDER BY mpl.created_at DESC, mpl.id DESC
    LIMIT ${limit} OFFSET ${offset}
  `) as unknown as MysqlResult<Row>;

  const total = int(countRows[0]?.total);
  return {
    data: rows.map((row) => ({
      id: int(row.id),
      userId: int(row.user_id),
      customerName: text(row.customer_name) || 'Customer',
      customerEmail: text(row.customer_email),
      memberId: text(row.member_id),
      type: text(row.type),
      points: int(row.points),
      balanceBefore: int(row.balance_before),
      balanceAfter: int(row.balance_after),
      description: text(row.description),
      createdAt: row.created_at ?? null,
      orderCode: text(row.order_code),
      branchName: text(row.branch_name) || 'Group / System',
    })),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

async function loadCouponUsage(mitraId: number, search: string, page: number, limit: number) {
  const offset = (page - 1) * limit;
  const pattern = `%${search.toLowerCase()}%`;
  const searchSql = search
    ? sql`AND (LOWER(COALESCE(u.name,'')) LIKE ${pattern} OR LOWER(COALESCE(u.email,'')) LIKE ${pattern} OR LOWER(COALESCE(c.title,'')) LIKE ${pattern} OR LOWER(COALESCE(c.coupon_code,'')) LIKE ${pattern} OR LOWER(COALESCE(o.order_code,'')) LIKE ${pattern})`
    : sql``;

  const [countRows] = await db.execute(sql`
    SELECT COUNT(*) AS total
    FROM coupon_usages cu
    LEFT JOIN users u ON u.id = cu.user_id
    LEFT JOIN coupon c ON c.id = cu.coupon_id
    LEFT JOIN orders o ON o.id = cu.order_id
    WHERE cu.mitra_id = ${mitraId}
      ${searchSql}
  `) as unknown as MysqlResult<Row>;

  const [rows] = await db.execute(sql`
    SELECT
      cu.id,
      cu.user_id,
      u.name AS customer_name,
      u.email AS customer_email,
      u.member_id,
      c.title AS coupon_title,
      c.coupon_code,
      cu.discount_amount,
      cu.created_at,
      o.order_code,
      COALESCE(b.name, 'Main Branch') AS branch_name
    FROM coupon_usages cu
    LEFT JOIN users u ON u.id = cu.user_id
    LEFT JOIN coupon c ON c.id = cu.coupon_id
    LEFT JOIN orders o ON o.id = cu.order_id
    LEFT JOIN branches b ON b.id = o.branch_id
    WHERE cu.mitra_id = ${mitraId}
      ${searchSql}
    ORDER BY cu.created_at DESC, cu.id DESC
    LIMIT ${limit} OFFSET ${offset}
  `) as unknown as MysqlResult<Row>;

  const total = int(countRows[0]?.total);
  return {
    data: rows.map((row) => ({
      id: int(row.id),
      userId: int(row.user_id),
      customerName: text(row.customer_name) || 'Guest / Customer',
      customerEmail: text(row.customer_email),
      memberId: text(row.member_id),
      couponTitle: text(row.coupon_title) || 'Promo',
      couponCode: text(row.coupon_code),
      discountAmount: Number(row.discount_amount ?? 0) || 0,
      createdAt: row.created_at ?? null,
      orderCode: text(row.order_code),
      branchName: text(row.branch_name) || 'Main Branch',
    })),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

async function loadCustomerDetail(mitraId: number, userId: number) {
  const [customers] = await db.execute(sql`
    SELECT
      u.id,
      u.name,
      u.email,
      u.phone,
      u.member_id,
      u.email_verified_at,
      u.login_at,
      u.created_at,
      (SELECT COALESCE(SUM(lp.points), 0) FROM loyalty_points lp WHERE lp.mitra_id = ${mitraId} AND lp.user_id = u.id AND lp.deleted_at IS NULL) AS points,
      (SELECT COALESCE(SUM(lp.lifetime_points_earned), 0) FROM loyalty_points lp WHERE lp.mitra_id = ${mitraId} AND lp.user_id = u.id AND lp.deleted_at IS NULL) AS lifetime_points_earned,
      (SELECT COALESCE(SUM(lp.lifetime_points_redeemed), 0) FROM loyalty_points lp WHERE lp.mitra_id = ${mitraId} AND lp.user_id = u.id AND lp.deleted_at IS NULL) AS lifetime_points_redeemed,
      (SELECT COALESCE(SUM(lp.lifetime_spending), 0) FROM loyalty_points lp WHERE lp.mitra_id = ${mitraId} AND lp.user_id = u.id AND lp.deleted_at IS NULL) AS lifetime_spending,
      (SELECT COUNT(*) FROM orders o WHERE o.mitra_id = ${mitraId} AND o.user_id = u.id AND o.deleted_at IS NULL) AS total_orders,
      (SELECT MAX(o.created_at) FROM orders o WHERE o.mitra_id = ${mitraId} AND o.user_id = u.id AND o.deleted_at IS NULL) AS last_order_at,
      (SELECT COUNT(*) FROM coupon_usages cu WHERE cu.mitra_id = ${mitraId} AND cu.user_id = u.id) AS coupon_usage_count,
      (SELECT COUNT(*) FROM coupon_claims cc WHERE cc.mitra_id = ${mitraId} AND cc.user_id = u.id AND cc.status <> 'revoked') AS claimed_voucher_count
    FROM users u
    WHERE u.id = ${userId}
      AND u.mitra_id = ${mitraId}
      AND u.role = 'User'
      AND u.deleted_at IS NULL
    LIMIT 1
  `) as unknown as MysqlResult<Row>;
  if (!customers[0]) return null;

  const [pointRows] = await db.execute(sql`
    SELECT
      mpl.id, mpl.type, mpl.points, mpl.balance_before, mpl.balance_after,
      mpl.description, mpl.created_at, o.order_code,
      COALESCE(b.name, CASE WHEN mpl.order_id IS NULL THEN 'Group / System' ELSE 'Main Branch' END) AS branch_name
    FROM member_point_ledgers mpl
    LEFT JOIN orders o ON o.id = mpl.order_id
    LEFT JOIN branches b ON b.id = o.branch_id
    WHERE mpl.mitra_id = ${mitraId} AND mpl.user_id = ${userId}
    ORDER BY mpl.created_at DESC, mpl.id DESC
    LIMIT 100
  `) as unknown as MysqlResult<Row>;

  const [usageRows] = await db.execute(sql`
    SELECT cu.id, cu.created_at, cu.discount_amount, c.title AS coupon_title, c.coupon_code,
           o.order_code, COALESCE(b.name, 'Main Branch') AS branch_name
    FROM coupon_usages cu
    LEFT JOIN coupon c ON c.id = cu.coupon_id
    LEFT JOIN orders o ON o.id = cu.order_id
    LEFT JOIN branches b ON b.id = o.branch_id
    WHERE cu.mitra_id = ${mitraId} AND cu.user_id = ${userId}
    ORDER BY cu.created_at DESC, cu.id DESC
    LIMIT 100
  `) as unknown as MysqlResult<Row>;

  const [claimRows] = await db.execute(sql`
    SELECT cc.id, cc.claimed_at, cc.valid_until, cc.redeemed_at, cc.status, cc.source,
           c.title AS voucher_title, c.coupon_code,
           COALESCE(b.name, 'All Branches') AS branch_name,
           o.order_code
    FROM coupon_claims cc
    LEFT JOIN coupon c ON c.id = cc.coupon_id
    LEFT JOIN orders o ON o.id = cc.order_id
    LEFT JOIN branches b ON b.id = o.branch_id
    WHERE cc.mitra_id = ${mitraId} AND cc.user_id = ${userId}
    ORDER BY cc.claimed_at DESC, cc.id DESC
    LIMIT 100
  `) as unknown as MysqlResult<Row>;

  const [orderRows] = await db.execute(sql`
    SELECT o.id, o.order_code, o.created_at, o.status, o.payment_status, o.payment_method,
           o.total_price, o.totalAfterDiscount, o.points_earned, o.points_redeemed,
           COALESCE(b.name, 'Main Branch') AS branch_name
    FROM orders o
    LEFT JOIN branches b ON b.id = o.branch_id
    WHERE o.mitra_id = ${mitraId} AND o.user_id = ${userId} AND o.deleted_at IS NULL
    ORDER BY o.created_at DESC, o.id DESC
    LIMIT 30
  `) as unknown as MysqlResult<Row>;

  return {
    customer: mapCustomer(customers[0]),
    pointHistory: pointRows.map((row) => ({
      id: int(row.id), type: text(row.type), points: int(row.points), balanceBefore: int(row.balance_before),
      balanceAfter: int(row.balance_after), description: text(row.description), createdAt: row.created_at ?? null,
      orderCode: text(row.order_code), branchName: text(row.branch_name) || 'Group / System',
    })),
    couponUsage: usageRows.map((row) => ({
      id: int(row.id), createdAt: row.created_at ?? null, discountAmount: Number(row.discount_amount ?? 0) || 0,
      couponTitle: text(row.coupon_title) || 'Promo', couponCode: text(row.coupon_code), orderCode: text(row.order_code),
      branchName: text(row.branch_name) || 'Main Branch',
    })),
    claimedVouchers: claimRows.map((row) => ({
      id: int(row.id), claimedAt: row.claimed_at ?? null, validUntil: row.valid_until ?? null, redeemedAt: row.redeemed_at ?? null,
      status: text(row.status), source: text(row.source), voucherTitle: text(row.voucher_title) || 'Voucher', couponCode: text(row.coupon_code),
      branchName: text(row.branch_name) || 'All Branches', orderCode: text(row.order_code),
    })),
    recentOrders: orderRows.map((row) => ({
      id: int(row.id), orderCode: text(row.order_code), createdAt: row.created_at ?? null, status: text(row.status),
      paymentStatus: text(row.payment_status), paymentMethod: text(row.payment_method),
      total: Number(row.totalAfterDiscount ?? row.total_price ?? 0) || 0, branchName: text(row.branch_name) || 'Main Branch',
      pointsEarned: int(row.points_earned), pointsRedeemed: int(row.points_redeemed),
    })),
  };
}

export async function GET(request: Request) {
  try {
    const auth = await requireOwner(request);
    if ('error' in auth) return auth.error;
    const { mitraId } = auth;
    const params = new URL(request.url).searchParams;
    const view = text(params.get('view') || 'customers');
    const search = text(params.get('search'));
    const page = clamp(int(params.get('page'), 1), 1, 1000000);
    const limit = clamp(int(params.get('limit'), 20), 10, 100);

    if (view === 'customer-detail') {
      const userId = int(params.get('user_id'));
      if (!userId) return NextResponse.json({ success: false, message: 'Customer ID wajib diisi.' }, { status: 400 });
      const detail = await loadCustomerDetail(mitraId, userId);
      if (!detail) return NextResponse.json({ success: false, message: 'Customer tidak ditemukan.' }, { status: 404 });
      return NextResponse.json({ success: true, data: detail });
    }

    const summary = await loadSummary(mitraId);
    if (view === 'point-history') {
      const result = await loadPointHistory(mitraId, search, text(params.get('type') || 'all'), page, limit);
      return NextResponse.json({ success: true, summary, ...result });
    }
    if (view === 'coupon-usage') {
      const result = await loadCouponUsage(mitraId, search, page, limit);
      return NextResponse.json({ success: true, summary, ...result });
    }

    const result = await loadCustomers(mitraId, search, page, limit);
    return NextResponse.json({ success: true, summary, ...result });
  } catch (error) {
    console.error('[LOYALTY_MANAGEMENT_GET]', error);
    return NextResponse.json({ success: false, message: 'Gagal memuat data Loyalty & Customer.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireOwner(request);
    if ('error' in auth) return auth.error;
    const { mitraId, session } = auth;
    const body = await request.json();
    const action = text(body?.action);
    if (action !== 'adjust-points') {
      return NextResponse.json({ success: false, message: 'Action tidak dikenali.' }, { status: 400 });
    }

    const userId = int(body?.user_id);
    const change = int(body?.points);
    const reason = text(body?.reason);
    if (!userId || change === 0) {
      return NextResponse.json({ success: false, message: 'Customer dan perubahan poin wajib diisi.' }, { status: 400 });
    }
    if (Math.abs(change) > 1_000_000) {
      return NextResponse.json({ success: false, message: 'Maksimum adjustment adalah 1.000.000 poin per transaksi.' }, { status: 400 });
    }
    if (reason.length < 3) {
      return NextResponse.json({ success: false, message: 'Alasan adjustment minimal 3 karakter.' }, { status: 400 });
    }

    const result = await db.transaction(async (tx) => {
      const [customerRows] = await tx.execute(sql`
        SELECT id, member_id
        FROM users
        WHERE id = ${userId} AND mitra_id = ${mitraId} AND role = 'User' AND deleted_at IS NULL
        LIMIT 1
        FOR UPDATE
      `) as unknown as MysqlResult<Row>;
      const customer = customerRows[0];
      if (!customer) throw new Error('Customer tidak ditemukan.');
      const memberId = text(customer.member_id);
      if (!memberId) throw new Error('Customer belum memiliki Member ID.');

      const [balanceRows] = await tx.execute(sql`
        SELECT id, branch_id, points
        FROM loyalty_points
        WHERE user_id = ${userId} AND mitra_id = ${mitraId} AND deleted_at IS NULL
        ORDER BY CASE WHEN branch_id IS NULL THEN 0 ELSE 1 END, id ASC
        FOR UPDATE
      `) as unknown as MysqlResult<Row>;

      const balanceBefore = balanceRows.reduce((sum, row) => sum + Math.max(0, int(row.points)), 0);
      const balanceAfter = balanceBefore + change;
      if (balanceAfter < 0) throw new Error(`Saldo tidak cukup. Saldo customer saat ini ${balanceBefore.toLocaleString('id-ID')} poin.`);

      if (change > 0) {
        const global = balanceRows.find((row) => row.branch_id == null);
        if (global) {
          await tx.execute(sql`UPDATE loyalty_points SET points = points + ${change}, updated_at = NOW() WHERE id = ${int(global.id)}`);
        } else {
          await tx.execute(sql`
            INSERT INTO loyalty_points (
              user_id, mitra_id, branch_id, points, member_id,
              lifetime_points_earned, lifetime_points_redeemed, lifetime_spending,
              last_earned_at, last_redeemed_at, created_at, updated_at, deleted_at
            ) VALUES (
              ${userId}, ${mitraId}, NULL, ${change}, ${memberId},
              0, 0, 0, NULL, NULL, NOW(), NOW(), NULL
            )
          `);
        }
      } else {
        let remaining = Math.abs(change);
        for (const row of balanceRows) {
          if (remaining <= 0) break;
          const current = Math.max(0, int(row.points));
          if (current <= 0) continue;
          const deduction = Math.min(current, remaining);
          await tx.execute(sql`UPDATE loyalty_points SET points = points - ${deduction}, updated_at = NOW() WHERE id = ${int(row.id)}`);
          remaining -= deduction;
        }
        if (remaining > 0) throw new Error('Saldo customer tidak cukup untuk adjustment ini.');
      }

      const idempotency = `admin-adjust-${randomUUID()}`;
      await tx.execute(sql`
        INSERT INTO member_point_ledgers (
          mitra_id, user_id, order_id, cashier_id, type, points,
          balance_before, balance_after, rupiah_value, description,
          idempotency_key, created_at, updated_at
        ) VALUES (
          ${mitraId}, ${userId}, NULL, ${Number(session.userId) || null}, 'adjustment', ${change},
          ${balanceBefore}, ${balanceAfter}, 0, ${reason},
          ${idempotency}, NOW(), NOW()
        )
      `);

      return { balanceBefore, balanceAfter, change };
    });

    return NextResponse.json({ success: true, message: 'Poin customer berhasil disesuaikan.', data: result });
  } catch (error) {
    console.error('[LOYALTY_MANAGEMENT_POST]', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Gagal melakukan adjustment poin.' },
      { status: 400 },
    );
  }
}
