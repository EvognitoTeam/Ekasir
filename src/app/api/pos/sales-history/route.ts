import {
  NextResponse,
} from 'next/server';

import {
  and,
  asc,
  desc,
  eq,
  gte,
  isNull,
  lte,
  sql,
} from 'drizzle-orm';

import {
  db,
} from '@/db';

import {
  branches,
  orders,
} from '@/db/schema';

import {
  readKaloSession,
} from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

type BranchScope = 'all' | 'main' | number;

type DateRange = {
  start: Date;
  end: Date;
  startLabel: string;
  endLabel: string;
};

function parseDatePart(value: string | null) {
  if (!value) return null;

  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }

  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return {
    year,
    month,
    day,
    label: value,
  };
}

function getDefaultRange(): DateRange {
  const now = new Date();

  return {
    start: new Date(
      now.getFullYear(),
      now.getMonth(),
      1,
      0,
      0,
      0,
      0,
    ),
    end: new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      23,
      59,
      59,
      999,
    ),
    startLabel: [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      '01',
    ].join('-'),
    endLabel: [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('-'),
  };
}

function getRange(
  startValue: string | null,
  endValue: string | null,
): DateRange | null {
  if (!startValue && !endValue) {
    return getDefaultRange();
  }

  const startPart = parseDatePart(startValue);
  const endPart = parseDatePart(endValue);

  if (!startPart || !endPart) {
    return null;
  }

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

  if (start.getTime() > end.getTime()) {
    return null;
  }

  return {
    start,
    end,
    startLabel: startPart.label,
    endLabel: endPart.label,
  };
}

function getPreviousRange(range: DateRange): DateRange {
  const startDay = new Date(
    range.start.getFullYear(),
    range.start.getMonth(),
    range.start.getDate(),
    0,
    0,
    0,
    0,
  );

  const endDay = new Date(
    range.end.getFullYear(),
    range.end.getMonth(),
    range.end.getDate(),
    0,
    0,
    0,
    0,
  );

  const durationDays =
    Math.round(
      (endDay.getTime() - startDay.getTime()) /
        (24 * 60 * 60 * 1000),
    ) + 1;

  const previousEnd = new Date(startDay);
  previousEnd.setDate(previousEnd.getDate() - 1);

  const previousStart = new Date(previousEnd);
  previousStart.setDate(previousStart.getDate() - durationDays + 1);

  const startLabel = [
    previousStart.getFullYear(),
    String(previousStart.getMonth() + 1).padStart(2, '0'),
    String(previousStart.getDate()).padStart(2, '0'),
  ].join('-');

  const endLabel = [
    previousEnd.getFullYear(),
    String(previousEnd.getMonth() + 1).padStart(2, '0'),
    String(previousEnd.getDate()).padStart(2, '0'),
  ].join('-');

  return {
    start: new Date(
      previousStart.getFullYear(),
      previousStart.getMonth(),
      previousStart.getDate(),
      0,
      0,
      0,
      0,
    ),
    end: new Date(
      previousEnd.getFullYear(),
      previousEnd.getMonth(),
      previousEnd.getDate(),
      23,
      59,
      59,
      999,
    ),
    startLabel,
    endLabel,
  };
}

function parseBranchScope(value: string | null): BranchScope {
  const requestedBranch = value ?? 'all';

  if (requestedBranch === 'main') {
    return 'main';
  }

  if (requestedBranch === 'all') {
    return 'all';
  }

  const parsed = Number(requestedBranch);

  if (Number.isInteger(parsed) && parsed > 0) {
    return parsed;
  }

  return 'all';
}

function getBranchCondition(branchScope: BranchScope) {
  if (branchScope === 'all') {
    return undefined;
  }

  if (branchScope === 'main') {
    return isNull(orders.branch_id);
  }

  return eq(orders.branch_id, branchScope);
}

function getBaseConditions(
  mitraId: number,
  branchScope: BranchScope,
  range: DateRange,
) {
  const branchCondition = getBranchCondition(branchScope);

  return [
    eq(orders.mitra_id, mitraId),
    eq(orders.status, 'completed'),
    isNull(orders.deletedAt),
    gte(orders.createdAt, range.start),
    lte(orders.createdAt, range.end),
    ...(branchCondition ? [branchCondition] : []),
  ];
}

function normalizeSummary(row: {
  revenue?: string | number | null;
  orders?: string | number | null;
  averageOrder?: string | number | null;
  discount?: string | number | null;
  tax?: string | number | null;
  service?: string | number | null;
}) {
  return {
    revenue: Number(row.revenue ?? 0),
    orders: Number(row.orders ?? 0),
    averageOrder: Number(row.averageOrder ?? 0),
    discount: Number(row.discount ?? 0),
    tax: Number(row.tax ?? 0),
    service: Number(row.service ?? 0),
  };
}

export async function GET(request: Request) {
  try {
    const session = await readKaloSession();

    if (!session) {
      return NextResponse.json(
        {
          success: false,
          message: 'Unauthorized',
        },
        {
          status: 401,
        },
      );
    }

    const role = String(session.role ?? '').toLowerCase();

    if (role !== 'owner') {
      return NextResponse.json(
        {
          success: false,
          message: 'Akun tidak memiliki akses ke riwayat penjualan Admin.',
        },
        {
          status: 403,
        },
      );
    }

    const mitraId = Number(session.mitraId);

    if (!Number.isInteger(mitraId) || mitraId <= 0) {
      return NextResponse.json(
        {
          success: false,
          message: 'Mitra tidak valid.',
        },
        {
          status: 403,
        },
      );
    }

    const { searchParams } = new URL(request.url);

    const requestedSlug = String(searchParams.get('slug') ?? '').trim();

    if (requestedSlug && requestedSlug !== session.slug) {
      return NextResponse.json(
        {
          success: false,
          message: 'Session tidak sesuai dengan tenant yang dibuka.',
        },
        {
          status: 403,
        },
      );
    }

    const range = getRange(
      searchParams.get('start'),
      searchParams.get('end'),
    );

    if (!range) {
      return NextResponse.json(
        {
          success: false,
          message: 'Periode penjualan tidak valid.',
        },
        {
          status: 400,
        },
      );
    }

    const branchScope = parseBranchScope(searchParams.get('branch'));
    const compare = searchParams.get('compare') === '1';
    const exportAll = searchParams.get('export') === '1';

    const page = Math.max(1, Number(searchParams.get('page') ?? 1) || 1);
    const requestedLimit = Number(searchParams.get('limit') ?? 20) || 20;
    const limit = exportAll
      ? 50000
      : Math.min(100, Math.max(10, requestedLimit));
    const offset = exportAll ? 0 : (page - 1) * limit;

    const baseConditions = getBaseConditions(
      mitraId,
      branchScope,
      range,
    );

    const previousRange = compare ? getPreviousRange(range) : null;
    const previousConditions = previousRange
      ? getBaseConditions(mitraId, branchScope, previousRange)
      : null;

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
        revenue:
          sql<string>`COALESCE(SUM(COALESCE(${orders.totalAfterDiscount}, ${orders.total_price}, 0)), 0)`,
        orders: sql<number>`COUNT(${orders.id})`,
        averageOrder:
          sql<string>`COALESCE(AVG(COALESCE(${orders.totalAfterDiscount}, ${orders.total_price}, 0)), 0)`,
        discount: sql<string>`COALESCE(SUM(${orders.discount}), 0)`,
        tax: sql<string>`COALESCE(SUM(${orders.tax}), 0)`,
        service: sql<string>`COALESCE(SUM(${orders.service}), 0)`,
      })
      .from(orders)
      .where(and(...baseConditions));

    const countPromise = db
      .select({
        total: sql<number>`COUNT(${orders.id})`,
      })
      .from(orders)
      .where(and(...baseConditions));

    const salesPromise = db
      .select({
        id: orders.id,
        orderCode: orders.order_code,
        name: orders.name,
        branchId: orders.branch_id,
        branchName: branches.name,
        paymentMethod: orders.payment_method,
        total:
          sql<string>`COALESCE(${orders.totalAfterDiscount}, ${orders.total_price}, 0)`,
        discount: sql<string>`COALESCE(${orders.discount}, 0)`,
        tax: sql<string>`COALESCE(${orders.tax}, 0)`,
        service: sql<string>`COALESCE(${orders.service}, 0)`,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .leftJoin(branches, eq(orders.branch_id, branches.id))
      .where(and(...baseConditions))
      .orderBy(desc(orders.createdAt), desc(orders.id))
      .limit(limit)
      .offset(offset);

    const branchSummaryPromise = db
      .select({
        branchId: orders.branch_id,
        branchName: branches.name,
        revenue:
          sql<string>`COALESCE(SUM(COALESCE(${orders.totalAfterDiscount}, ${orders.total_price}, 0)), 0)`,
        orders: sql<number>`COUNT(${orders.id})`,
        averageOrder:
          sql<string>`COALESCE(AVG(COALESCE(${orders.totalAfterDiscount}, ${orders.total_price}, 0)), 0)`,
      })
      .from(orders)
      .leftJoin(branches, eq(orders.branch_id, branches.id))
      .where(and(...baseConditions))
      .groupBy(orders.branch_id, branches.name)
      .orderBy(
        desc(
          sql`SUM(COALESCE(${orders.totalAfterDiscount}, ${orders.total_price}, 0))`,
        ),
      );

    const previousSummaryPromise = previousConditions
      ? db
          .select({
            revenue:
              sql<string>`COALESCE(SUM(COALESCE(${orders.totalAfterDiscount}, ${orders.total_price}, 0)), 0)`,
            orders: sql<number>`COUNT(${orders.id})`,
            averageOrder:
              sql<string>`COALESCE(AVG(COALESCE(${orders.totalAfterDiscount}, ${orders.total_price}, 0)), 0)`,
            discount: sql<string>`COALESCE(SUM(${orders.discount}), 0)`,
            tax: sql<string>`COALESCE(SUM(${orders.tax}), 0)`,
            service: sql<string>`COALESCE(SUM(${orders.service}), 0)`,
          })
          .from(orders)
          .where(and(...previousConditions))
      : Promise.resolve([]);

    const [
      branchRows,
      summaryRows,
      countRows,
      salesRows,
      branchSummaryRows,
      previousSummaryRows,
    ] = await Promise.all([
      branchRowsPromise,
      summaryPromise,
      countPromise,
      salesPromise,
      branchSummaryPromise,
      previousSummaryPromise,
    ]);

    const total = Number(countRows[0]?.total ?? 0);
    const totalPages = Math.max(1, Math.ceil(total / limit));

    return NextResponse.json(
      {
        success: true,
        data: {
          scope: branchScope,
          range: {
            start: range.startLabel,
            end: range.endLabel,
          },
          branches: branchRows,
          summary: normalizeSummary(summaryRows[0] ?? {}),
          comparison:
            compare && previousRange
              ? {
                  range: {
                    start: previousRange.startLabel,
                    end: previousRange.endLabel,
                  },
                  summary: normalizeSummary(previousSummaryRows[0] ?? {}),
                }
              : null,
          branchSummary: branchSummaryRows.map((row) => ({
            branchId: row.branchId,
            branchName: row.branchName,
            revenue: Number(row.revenue ?? 0),
            orders: Number(row.orders ?? 0),
            averageOrder: Number(row.averageOrder ?? 0),
          })),
          sales: salesRows.map((row) => ({
            ...row,
            total: Number(row.total ?? 0),
            discount: Number(row.discount ?? 0),
            tax: Number(row.tax ?? 0),
            service: Number(row.service ?? 0),
          })),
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
        headers: {
          'Cache-Control': 'no-store',
        },
      },
    );
  } catch (error) {
    console.error('[SALES_HISTORY_ERROR]', error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : 'Gagal memuat riwayat penjualan.',
      },
      {
        status: 500,
      },
    );
  }
}
