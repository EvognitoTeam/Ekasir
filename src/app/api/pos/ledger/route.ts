import { NextResponse } from 'next/server';
import {
  and,
  asc,
  desc,
  eq,
  gte,
  isNull,
  inArray,
  like,
  lte,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';

import { db } from '@/db';
import {
  branches,
  orderItems,
  orders,
  products,
  tableList,
} from '@/db/schema';
import { readKaloSession } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type BranchScope = 'all' | 'main' | number;
type PaymentScope = 'all' | 'paid' | 'waiting' | 'expired' | 'other';
type PaymentMethodScope = 'all' | 'cash' | 'qris';

type DateRange = {
  start: Date;
  end: Date;
  startLabel: string;
  endLabel: string;
};

function normalizeString(value: unknown) {
  return String(value ?? '').trim();
}

function parseDatePart(value: string | null) {
  if (!value) return null;

  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return { year, month, day, label: value };
}

function getOptionalRange(
  startValue: string | null,
  endValue: string | null,
): DateRange | null | 'invalid' {
  if (!startValue && !endValue) return null;

  const startPart = parseDatePart(startValue);
  const endPart = parseDatePart(endValue);

  if (!startPart || !endPart) return 'invalid';

  const start = new Date(
    startPart.year,
    startPart.month - 1,
    startPart.day,
    0,
    0,
    0,
    0,
  );

  const end = new Date(
    endPart.year,
    endPart.month - 1,
    endPart.day,
    23,
    59,
    59,
    999,
  );

  if (start.getTime() > end.getTime()) return 'invalid';

  return {
    start,
    end,
    startLabel: startPart.label,
    endLabel: endPart.label,
  };
}

function parseBranchScope(value: string | null): BranchScope {
  const requested = normalizeString(value || 'all').toLowerCase();

  if (requested === 'all') return 'all';
  if (requested === 'main') return 'main';

  const numeric = Number(requested);
  return Number.isInteger(numeric) && numeric > 0 ? numeric : 'all';
}

function parsePaymentScope(value: string | null): PaymentScope {
  const requested = normalizeString(value || 'all').toLowerCase();

  if (
    requested === 'paid' ||
    requested === 'waiting' ||
    requested === 'expired' ||
    requested === 'other'
  ) {
    return requested;
  }

  return 'all';
}

function parsePaymentMethod(value: string | null): PaymentMethodScope {
  const requested = normalizeString(value || 'all').toLowerCase();
  return requested === 'cash' || requested === 'qris' ? requested : 'all';
}

function getBranchCondition(scope: BranchScope): SQL | undefined {
  if (scope === 'all') return undefined;
  if (scope === 'main') return isNull(orders.branch_id);
  return eq(orders.branch_id, scope);
}

function getPaymentCondition(scope: PaymentScope): SQL | undefined {
  if (scope === 'all') return undefined;
  if (scope === 'paid') return eq(orders.payment_status, '2');
  if (scope === 'waiting') return eq(orders.payment_status, '1');
  if (scope === 'expired') return eq(orders.payment_status, '3');
  return eq(orders.payment_status, '4');
}

function parseStoredAddons(value: unknown) {
  let parsed = value;

  for (let attempt = 0; attempt < 4 && typeof parsed === 'string'; attempt += 1) {
    const trimmed = parsed.trim();
    if (!trimmed) return [];

    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }

  if (!Array.isArray(parsed)) return [];

  return parsed
    .map((addon) => {
      if (!addon || typeof addon !== 'object' || Array.isArray(addon)) return null;
      const record = addon as Record<string, unknown>;
      return {
        id: record.id ?? null,
        name: normalizeString(record.name || record.title || 'Addon'),
        price: Number(record.price ?? 0) || 0,
        note: normalizeString(record.customer_note || record.cust_notes || record.note),
      };
    })
    .filter(Boolean);
}

function mapPaymentStatus(value: unknown) {
  const status = normalizeString(value);
  if (status === '2') return 'paid';
  if (status === '1') return 'waiting';
  if (status === '3') return 'expired';
  return 'other';
}

export async function GET(request: Request) {
  try {
    const session = await readKaloSession();

    if (!session) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 },
      );
    }

    if (String(session.role ?? '').toLowerCase() !== 'owner') {
      return NextResponse.json(
        { success: false, message: 'Akun tidak memiliki akses ke Ledger Admin.' },
        { status: 403 },
      );
    }

    const mitraId = Number(session.mitraId);
    if (!Number.isInteger(mitraId) || mitraId <= 0) {
      return NextResponse.json(
        { success: false, message: 'Mitra tidak valid.' },
        { status: 403 },
      );
    }

    const { searchParams } = new URL(request.url);
    const requestedSlug = normalizeString(searchParams.get('slug'));

    if (requestedSlug && requestedSlug !== session.slug) {
      return NextResponse.json(
        { success: false, message: 'Session tidak sesuai dengan tenant yang dibuka.' },
        { status: 403 },
      );
    }

    const range = getOptionalRange(
      searchParams.get('start'),
      searchParams.get('end'),
    );

    if (range === 'invalid') {
      return NextResponse.json(
        { success: false, message: 'Periode Ledger tidak valid.' },
        { status: 400 },
      );
    }

    const branchScope = parseBranchScope(searchParams.get('branch'));
    const paymentScope = parsePaymentScope(searchParams.get('paymentStatus'));
    const paymentMethod = parsePaymentMethod(searchParams.get('paymentMethod'));
    const status = normalizeString(searchParams.get('status')).toLowerCase();
    const search = normalizeString(searchParams.get('search'));
    const exportAll = searchParams.get('export') === '1';

    const page = Math.max(1, Number(searchParams.get('page') ?? 1) || 1);
    const requestedLimit = Number(searchParams.get('limit') ?? 20) || 20;
    const limit = exportAll ? 50000 : Math.min(100, Math.max(10, requestedLimit));
    const offset = exportAll ? 0 : (page - 1) * limit;

    const conditions: SQL[] = [
      eq(orders.mitra_id, mitraId),
      isNull(orders.deletedAt),
    ];

    if (range) {
      conditions.push(gte(orders.createdAt, range.start));
      conditions.push(lte(orders.createdAt, range.end));
    }

    const branchCondition = getBranchCondition(branchScope);
    if (branchCondition) conditions.push(branchCondition);

    const paymentCondition = getPaymentCondition(paymentScope);
    if (paymentCondition) conditions.push(paymentCondition);

    if (paymentMethod !== 'all') {
      conditions.push(eq(orders.payment_method, paymentMethod));
    }

    if (
      status === 'pending' ||
      status === 'confirmed' ||
      status === 'preparing' ||
      status === 'ready' ||
      status === 'completed' ||
      status === 'cancelled'
    ) {
      conditions.push(eq(orders.status, status));
    }

    if (search) {
      const pattern = `%${search}%`;
      const searchCondition = or(
        like(orders.order_code, pattern),
        like(orders.name, pattern),
        like(orders.email, pattern),
        like(orders.phone_number, pattern),
        like(orders.manual_table_info, pattern),
        like(branches.name, pattern),
        like(tableList.table_name, pattern),
      );

      if (searchCondition) conditions.push(searchCondition);
    }

    const where = and(...conditions);

    const branchRowsPromise = db
      .select({
        id: branches.id,
        name: branches.name,
        slug: branches.branch_slug,
      })
      .from(branches)
      .where(
        and(
          eq(branches.mitra_id, mitraId),
          isNull(branches.deletedAt),
        ),
      )
      .orderBy(asc(branches.name));

    const summaryPromise = db
      .select({
        records: sql<number>`COUNT(${orders.id})`,
        paidRevenue: sql<string>`COALESCE(SUM(CASE WHEN ${orders.payment_status} = '2' THEN COALESCE(${orders.totalAfterDiscount}, ${orders.total_price}, 0) ELSE 0 END), 0)`,
        paidTransactions: sql<number>`SUM(CASE WHEN ${orders.payment_status} = '2' THEN 1 ELSE 0 END)`,
        waitingTransactions: sql<number>`SUM(CASE WHEN ${orders.payment_status} = '1' THEN 1 ELSE 0 END)`,
        cancelledTransactions: sql<number>`SUM(CASE WHEN ${orders.status} = 'cancelled' THEN 1 ELSE 0 END)`,
      })
      .from(orders)
      .leftJoin(branches, eq(orders.branch_id, branches.id))
      .leftJoin(tableList, eq(orders.table_number, tableList.id))
      .where(where);

    const countPromise = db
      .select({ total: sql<number>`COUNT(${orders.id})` })
      .from(orders)
      .leftJoin(branches, eq(orders.branch_id, branches.id))
      .leftJoin(tableList, eq(orders.table_number, tableList.id))
      .where(where);

    const statusSummaryPromise = db
      .select({
        status: orders.status,
        count: sql<number>`COUNT(${orders.id})`,
      })
      .from(orders)
      .leftJoin(branches, eq(orders.branch_id, branches.id))
      .leftJoin(tableList, eq(orders.table_number, tableList.id))
      .where(where)
      .groupBy(orders.status);

    const rowsPromise = db
      .select({
        id: orders.id,
        orderCode: orders.order_code,
        branchId: orders.branch_id,
        branchName: branches.name,
        customerName: orders.name,
        customerEmail: orders.email,
        customerPhone: orders.phone_number,
        tableNumber: orders.table_number,
        tableName: tableList.table_name,
        manualTableInfo: orders.manual_table_info,
        status: orders.status,
        confirmedAt: orders.confirmedAt,
        preparingAt: orders.preparingAt,
        readyAt: orders.readyAt,
        completedAt: orders.completedAt,
        cancelledAt: orders.cancelledAt,
        cancelReason: orders.cancelReason,
        adminNotes: orders.admin_notes,
        paymentStatus: orders.payment_status,
        paymentMethod: orders.payment_method,
        paymentPaidAt: orders.paymentPaidAt,
        transactionId: orders.transaction_id,
        issuer: orders.issuer,
        totalPrice: orders.total_price,
        totalAfterDiscount: orders.totalAfterDiscount,
        discount: orders.discount,
        tax: orders.tax,
        service: orders.service,
        platformFee: orders.platformFee,
        pointsDiscount: orders.pointsDiscount,
        pointsEarned: orders.pointsEarned,
        pointsRedeemed: orders.pointsRedeemed,
        cashReceived: orders.getPayment,
        cashChange: orders.cashChange,
        isCashouted: orders.is_cashouted,
        cashoutId: orders.cashout_id,
        timeCashout: orders.time_cashout,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .leftJoin(branches, eq(orders.branch_id, branches.id))
      .leftJoin(tableList, eq(orders.table_number, tableList.id))
      .where(where)
      .orderBy(desc(orders.createdAt), desc(orders.id))
      .limit(limit)
      .offset(offset);

    const [branchRows, summaryRows, countRows, statusSummaryRows, rows] =
      await Promise.all([
        branchRowsPromise,
        summaryPromise,
        countPromise,
        statusSummaryPromise,
        rowsPromise,
      ]);

    const rowIds = exportAll ? [] : rows.map((row) => Number(row.id));
    const itemRows = rowIds.length
      ? await db
          .select({
            id: orderItems.id,
            orderId: orderItems.order_id,
            productId: orderItems.product_id,
            productName: products.name,
            quantity: orderItems.quantity,
            price: orderItems.price,
            notes: orderItems.notes,
          })
          .from(orderItems)
          .leftJoin(products, eq(orderItems.product_id, products.id))
          .where(
            and(
              inArray(orderItems.order_id, rowIds),
              isNull(orderItems.deletedAt),
            ),
          )
      : [];

    const itemsByOrder = new Map<number, typeof itemRows>();

    for (const item of itemRows) {
      const list = itemsByOrder.get(Number(item.orderId)) ?? [];
      list.push(item);
      itemsByOrder.set(Number(item.orderId), list);
    }

    const total = Number(countRows[0]?.total ?? 0);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const summary = summaryRows[0] ?? {};

    return NextResponse.json(
      {
        success: true,
        data: {
          scope: branchScope,
          range: range
            ? { start: range.startLabel, end: range.endLabel }
            : null,
          branches: branchRows,
          summary: {
            records: Number(summary.records ?? 0),
            paidRevenue: Number(summary.paidRevenue ?? 0),
            paidTransactions: Number(summary.paidTransactions ?? 0),
            waitingTransactions: Number(summary.waitingTransactions ?? 0),
            cancelledTransactions: Number(summary.cancelledTransactions ?? 0),
          },
          statusSummary: statusSummaryRows.map((row) => ({
            status: row.status,
            count: Number(row.count ?? 0),
          })),
          transactions: rows.map((row) => {
            const manual = normalizeString(row.manualTableInfo).toLowerCase();
            const isTakeaway = ['takeaway', 'take away', 'take_away', 'bungkus'].includes(manual);
            const finalTotal = Number(row.totalAfterDiscount ?? row.totalPrice ?? 0);

            return {
              ...row,
              totalPrice: Number(row.totalPrice ?? 0),
              total: finalTotal,
              discount: Number(row.discount ?? 0),
              tax: Number(row.tax ?? 0),
              service: Number(row.service ?? 0),
              platformFee: Number(row.platformFee ?? 0),
              pointsDiscount: Number(row.pointsDiscount ?? 0),
              cashReceived: Number(row.cashReceived ?? 0),
              cashChange: Number(row.cashChange ?? 0),
              paymentStatusLabel: mapPaymentStatus(row.paymentStatus),
              orderType: isTakeaway ? 'takeaway' : 'dine-in',
              items: exportAll
                ? []
                : (itemsByOrder.get(Number(row.id)) ?? []).map((item) => ({
                    id: item.id,
                    productId: item.productId,
                    name: item.productName || `Item #${item.productId}`,
                    quantity: Number(item.quantity ?? 0),
                    price: Number(item.price ?? 0),
                    addons: parseStoredAddons(item.notes),
                  })),
            };
          }),
          pagination: {
            page: exportAll ? 1 : page,
            limit,
            total,
            totalPages: exportAll ? 1 : totalPages,
          },
          export: {
            requestedAll: exportAll,
            maxRows: 50000,
            truncated: exportAll && total > 50000,
          },
        },
      },
      {
        headers: { 'Cache-Control': 'no-store' },
      },
    );
  } catch (error) {
    console.error('[ADMIN_LEDGER_ERROR]', error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error ? error.message : 'Gagal memuat Ledger transaksi.',
      },
      { status: 500 },
    );
  }
}
