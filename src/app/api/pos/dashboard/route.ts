import {
  NextResponse,
} from 'next/server';

import {
  and,
  eq,
  gte,
  isNull,
  lte,
  notInArray,
  or,
  sql,
} from 'drizzle-orm';

import {
  db,
} from '@/db';

import {
  coupon,
  materials,
  orders,
  products,
} from '@/db/schema';

import {
  readKaloSession,
} from '@/lib/auth/session';

export const dynamic =
  'force-dynamic';

export async function GET(
  request: Request,
) {
  try {
    const session =
      await readKaloSession();

    if (
      !session
    ) {
      return NextResponse.json(
        {
          success:
            false,
          message:
            'Unauthorized',
        },
        {
          status:
            401,
        },
      );
    }

    if (
      String(
        session.role ??
          '',
      ).toLowerCase() !==
      'owner'
    ) {
      return NextResponse.json(
        {
          success:
            false,
          message:
            'Akun tidak memiliki akses ke dashboard Admin.',
        },
        {
          status:
            403,
        },
      );
    }

    const {
      searchParams,
    } =
      new URL(
        request.url,
      );

    const requestedSlug =
      String(
        searchParams.get(
          'slug',
        ) ??
        '',
      ).trim();

    if (
      requestedSlug &&
      requestedSlug !==
        session.slug
    ) {
      return NextResponse.json(
        {
          success:
            false,
          message:
            'Session tidak sesuai dengan tenant yang dibuka.',
        },
        {
          status:
            403,
        },
      );
    }

    const dateParam =
      searchParams.get(
        'date',
      ) ===
      'yesterday'
        ? 'yesterday'
        : 'today';

    const mitraId =
      Number(
        session.mitraId,
      );

    const branchId =
      session.branchId ==
      null
        ? null
        : Number(
            session.branchId,
          );

    if (
      !Number.isInteger(
        mitraId,
      ) ||
      mitraId <=
      0
    ) {
      return NextResponse.json(
        {
          success:
            false,
          message:
            'Mitra pada session tidak valid.',
        },
        {
          status:
            401,
        },
      );
    }

    const now =
      new Date();

    const startOfToday =
      new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        0,
        0,
        0,
        0,
      );

    const endOfToday =
      new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        23,
        59,
        59,
        999,
      );

    const startOfYesterday =
      new Date(
        startOfToday.getTime() -
          24 *
            60 *
            60 *
            1000,
      );

    const endOfYesterday =
      new Date(
        startOfToday.getTime() -
          1,
      );

    const targetStart =
      dateParam ===
      'yesterday'
        ? startOfYesterday
        : startOfToday;

    const targetEnd =
      dateParam ===
      'yesterday'
        ? endOfYesterday
        : endOfToday;

    const getBaseCondition =
      (
        table:
          any,
      ) => {
        const condition =
          [
            eq(
              table.mitra_id,
              mitraId,
            ),
          ];

        if (
          branchId !==
          null &&
          Number.isInteger(
            branchId,
          )
        ) {
          condition.push(
            eq(
              table.branch_id,
              branchId,
            ),
          );
        }

        return condition;
      };

    const [
      ordersCountRes,
      activeOrdersRes,
      depletedRes,
      lowStockRes,
      activePromoRes,
    ] =
      await Promise.all([
        db
          .select({
            count:
              sql<number>`count(*)`,
          })
          .from(
            orders,
          )
          .where(
            and(
              ...getBaseCondition(
                orders,
              ),
              gte(
                orders.createdAt,
                targetStart,
              ),
              lte(
                orders.createdAt,
                targetEnd,
              ),
            ),
          ),

        db
          .select({
            count:
              sql<number>`count(*)`,
          })
          .from(
            orders,
          )
          .where(
            and(
              ...getBaseCondition(
                orders,
              ),
              notInArray(
                orders.status,
                [
                  'completed',
                  'cancelled',
                ],
              ),
            ),
          ),

        db
          .select({
            count:
              sql<number>`count(*)`,
          })
          .from(
            products,
          )
          .where(
            and(
              ...getBaseCondition(
                products,
              ),
              or(
                eq(
                  products.status,
                  0,
                ),
                lte(
                  products.stock,
                  0,
                ),
              ),
            ),
          ),

        db
          .select({
            count:
              sql<number>`count(*)`,
          })
          .from(
            materials,
          )
          .where(
            and(
              ...getBaseCondition(
                materials,
              ),
              sql`${materials.stock} <= ${materials.low_stock_threshold}`,
            ),
          ),

        db
          .select({
            count:
              sql<number>`count(*)`,
          })
          .from(
            coupon,
          )
          .where(
            and(
              ...getBaseCondition(
                coupon,
              ),
              isNull(
                coupon.deletedAt,
              ),
              or(
                sql`${coupon.expired_date} IS NULL`,
                gte(
                  coupon.expired_date,
                  now,
                ),
              ),
            ),
          ),
      ]);

    return NextResponse.json(
      {
        success:
          true,
        data: {
          targetOrderCount:
            Number(
              ordersCountRes[0]
                ?.count ??
                0,
            ),

          activeOrdersCount:
            Number(
              activeOrdersRes[0]
                ?.count ??
                0,
            ),

          depleted:
            Number(
              depletedRes[0]
                ?.count ??
                0,
            ),

          lowStock:
            Number(
              lowStockRes[0]
                ?.count ??
                0,
            ),

          activePromoCount:
            Number(
              activePromoRes[0]
                ?.count ??
                0,
            ),
        },
      },
      {
        headers: {
          'Cache-Control':
            'no-store',
        },
      },
    );
  } catch (
    error
  ) {
    console.error(
      '[ADMIN_DASHBOARD_STATS_ERROR]',
      error,
    );

    return NextResponse.json(
      {
        success:
          false,
        message:
          'Gagal memuat ringkasan data.',
      },
      {
        status:
          500,
      },
    );
  }
}
