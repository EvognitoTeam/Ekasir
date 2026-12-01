import { NextResponse } from 'next/server';
import {
  and,
  desc,
  eq,
  inArray,
  isNull,
} from 'drizzle-orm';

import { db } from '@/db';
import {
  orderItems,
  orders,
  products,
} from '@/db/schema';
import { requirePosAuth, type PosSession } from '@/lib/auth/posAuth';
import {
  queueTableIoT,
  queueTablePagerIoT,
} from '@/lib/iot/publish';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type KitchenStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'cancelled';

type KitchenTargetStatus = 'preparing';

type KitchenOrderItem = {
  id: number;
  order_id: number;
  product_id: number;
  quantity: number;
  price: string | number | null;
  notes: unknown;
  menu_name: string | null;
  kitchen_ready: boolean;
  kitchen_ready_at: Date | null;
  kitchen_ready_by: number | null;
};

function jsonError(
  status: number,
  message: string,
  code = 'REQUEST_FAILED',
  details: unknown = null,
): NextResponse {
  return NextResponse.json(
    {
      success: false,
      message,
      error: { code, details },
    },
    { status },
  );
}

function normalizeString(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  return String(value ?? '').trim();
}

function toPositiveInteger(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) return null;
  return parsed;
}

function normalizeTargetStatus(value: unknown): KitchenTargetStatus | null {
  const status = normalizeString(value).toLowerCase();
  return status === 'preparing' ? 'preparing' : null;
}

function parseOrderNotes(notes: unknown): unknown[] {
  if (notes === null || notes === undefined || notes === '') return [];
  if (Array.isArray(notes)) return notes;
  if (typeof notes === 'object') return [notes];
  if (typeof notes !== 'string') return [];

  try {
    const parsed = JSON.parse(notes) as unknown;
    if (Array.isArray(parsed)) return parsed;
    return parsed === null || parsed === undefined ? [] : [parsed];
  } catch {
    return [];
  }
}

function isKitchenStatus(value: unknown): value is KitchenStatus {
  return (
    value === 'pending' ||
    value === 'confirmed' ||
    value === 'preparing' ||
    value === 'ready' ||
    value === 'cancelled'
  );
}

function orderScopeConditions(
  session: PosSession,
  orderId?: number,
) {
  const conditions = [
    eq(orders.mitra_id, session.mitraId),
    isNull(orders.deletedAt),
  ];

  if (orderId) conditions.push(eq(orders.id, orderId));

  if (session.role === 'Kitchen') {
    conditions.push(
      session.branchId === null
        ? isNull(orders.branch_id)
        : eq(orders.branch_id, session.branchId),
    );
  }

  return conditions;
}

async function getKitchenOrder(
  session: PosSession,
  orderId: number,
) {
  const [targetOrder] = await db
    .select({
      id: orders.id,
      status: orders.status,
      branchId: orders.branch_id,
      tableId: orders.table_number,
    })
    .from(orders)
    .where(and(...orderScopeConditions(session, orderId)))
    .limit(1);

  return targetOrder ?? null;
}

/**
 * GET /api/pos/kitchen/orders
 *
 * Kitchen staff hanya melihat cabangnya sendiri. Owner boleh memantau seluruh
 * mitra. Checklist item disimpan per order_items, sehingga item dengan nama
 * sama pada order berbeda tetap mempunyai progres yang terpisah.
 */
export async function GET(): Promise<Response> {
  const auth = await requirePosAuth({ roles: ['Owner', 'Kitchen'] });
  if (!auth.ok) return auth.response;

  const { session } = auth;

  try {
    const rawOrders = await db
      .select()
      .from(orders)
      .where(and(...orderScopeConditions(session)))
      .orderBy(desc(orders.createdAt));

    if (rawOrders.length === 0) {
      return NextResponse.json({
        success: true,
        data: [],
        scope: {
          branchId: session.role === 'Kitchen' ? session.branchId : null,
          allBranches: session.role === 'Owner',
        },
      });
    }

    const orderIds = rawOrders.map((order) => Number(order.id));

    const rawItems = await db
      .select({
        id: orderItems.id,
        order_id: orderItems.order_id,
        product_id: orderItems.product_id,
        quantity: orderItems.quantity,
        price: orderItems.price,
        notes: orderItems.notes,
        menu_name: products.name,
        kitchen_ready: orderItems.kitchenReady,
        kitchen_ready_at: orderItems.kitchenReadyAt,
        kitchen_ready_by: orderItems.kitchenReadyBy,
      })
      .from(orderItems)
      .leftJoin(products, eq(orderItems.product_id, products.id))
      .where(
        and(
          inArray(orderItems.order_id, orderIds),
          isNull(orderItems.deletedAt),
        ),
      );

    const itemsByOrderId = new Map<number, KitchenOrderItem[]>();

    for (const item of rawItems) {
      const orderId = Number(item.order_id);
      const existing = itemsByOrderId.get(orderId) ?? [];

      existing.push({
        id: Number(item.id),
        order_id: orderId,
        product_id: Number(item.product_id),
        quantity: Number(item.quantity),
        price: item.price,
        notes: item.notes,
        menu_name: item.menu_name,
        kitchen_ready: Boolean(item.kitchen_ready),
        kitchen_ready_at: item.kitchen_ready_at,
        kitchen_ready_by:
          item.kitchen_ready_by === null ? null : Number(item.kitchen_ready_by),
      });

      itemsByOrderId.set(orderId, existing);
    }

    const historyWithItems = rawOrders.map((order) => {
      const orderId = Number(order.id);
      const items = itemsByOrderId.get(orderId) ?? [];
      const readyItems = items.filter((item) => item.kitchen_ready).length;

      const itemsWithParsedNotes = items.map((item) => ({
        ...item,
        menuItemId: String(item.product_id),
        name: item.menu_name,
        selectedAddOnsDetails: parseOrderNotes(item.notes),
      }));

      const manualTableInfo = normalizeString(order.manual_table_info);
      const isTakeaway = manualTableInfo.toLowerCase() === 'takeaway';

      return {
        ...order,
        orderType: isTakeaway ? 'takeaway' : 'dine-in',
        kitchenReadyItems: readyItems,
        kitchenTotalItems: items.length,
        items: itemsWithParsedNotes,
      };
    });

    return NextResponse.json({
      success: true,
      data: historyWithItems,
      scope: {
        branchId: session.role === 'Kitchen' ? session.branchId : null,
        allBranches: session.role === 'Owner',
      },
    });
  } catch (error) {
    console.error('[KITCHEN_GET_ORDERS_ERROR]', error);
    return jsonError(
      500,
      'Terjadi kesalahan saat memuat pesanan dapur.',
      'KITCHEN_ORDER_LIST_FAILED',
    );
  }
}

/**
 * PUT /api/pos/kitchen/orders
 *
 * action = "toggle-item"
 * - checklist per line item hanya saat order PREPARING
 * - item pada order lain tidak ikut berubah walaupun produknya sama
 * - ketika semua item selesai, order otomatis PREPARING -> READY
 *
 * tanpa action
 * - status CONFIRMED -> PREPARING
 *
 * COMPLETED tetap hanya boleh dilakukan Cashier/front-of-house.
 */
export async function PUT(request: Request): Promise<Response> {
  const auth = await requirePosAuth({ roles: ['Owner', 'Kitchen'] });
  if (!auth.ok) return auth.response;

  const { session } = auth;

  let body: {
    action?: unknown;
    orderId?: unknown;
    itemId?: unknown;
    ready?: unknown;
    status?: unknown;
    slug?: unknown;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonError(400, 'Request body harus berupa JSON yang valid.', 'INVALID_JSON');
  }

  const orderId = toPositiveInteger(body.orderId);
  const requestSlug = normalizeString(body.slug);

  if (!orderId) {
    return jsonError(400, 'Order ID tidak valid.', 'KITCHEN_ORDER_ID_INVALID');
  }

  if (requestSlug && requestSlug !== session.slug) {
    return jsonError(
      403,
      'Akses ditolak. Slug toko tidak sesuai dengan sesi Anda.',
      'KITCHEN_MITRA_MISMATCH',
    );
  }

  try {
    const targetOrder = await getKitchenOrder(session, orderId);

    if (!targetOrder) {
      return jsonError(
        404,
        'Pesanan tidak ditemukan atau berada di cabang lain.',
        'KITCHEN_ORDER_NOT_FOUND',
      );
    }

    if (!isKitchenStatus(targetOrder.status)) {
      return jsonError(
        409,
        'Status pesanan saat ini tidak dikenali.',
        'KITCHEN_CURRENT_STATUS_INVALID',
        { currentStatus: targetOrder.status },
      );
    }

    if (normalizeString(body.action).toLowerCase() === 'toggle-item') {
      const itemId = toPositiveInteger(body.itemId);

      if (!itemId || typeof body.ready !== 'boolean') {
        return jsonError(
          400,
          'Item dan status checklist tidak valid.',
          'KITCHEN_ITEM_CHECKLIST_INVALID',
        );
      }

      if (targetOrder.status !== 'preparing') {
        return jsonError(
          409,
          targetOrder.status === 'confirmed'
            ? 'Mulai proses order terlebih dahulu sebelum checklist item.'
            : targetOrder.status === 'ready'
              ? 'Order sudah Ready dan checklist dikunci.'
              : 'Checklist item hanya tersedia saat order sedang diproses.',
          'KITCHEN_ITEM_CHECKLIST_LOCKED',
          { currentStatus: targetOrder.status },
        );
      }

      const [targetItem] = await db
        .select({
          id: orderItems.id,
          kitchenReady: orderItems.kitchenReady,
        })
        .from(orderItems)
        .where(
          and(
            eq(orderItems.id, itemId),
            eq(orderItems.order_id, orderId),
            isNull(orderItems.deletedAt),
          ),
        )
        .limit(1);

      if (!targetItem) {
        return jsonError(
          404,
          'Item pesanan tidak ditemukan.',
          'KITCHEN_ORDER_ITEM_NOT_FOUND',
        );
      }

      const desiredReady = body.ready;
      const now = new Date();

      if (Boolean(targetItem.kitchenReady) !== desiredReady) {
        await db
          .update(orderItems)
          .set({
            kitchenReady: desiredReady,
            kitchenReadyAt: desiredReady ? now : null,
            kitchenReadyBy: desiredReady ? session.userId : null,
            updatedAt: now,
          })
          .where(
            and(
              eq(orderItems.id, itemId),
              eq(orderItems.order_id, orderId),
              isNull(orderItems.deletedAt),
            ),
          );
      }

      const currentItems = await db
        .select({
          id: orderItems.id,
          kitchenReady: orderItems.kitchenReady,
        })
        .from(orderItems)
        .where(
          and(
            eq(orderItems.order_id, orderId),
            isNull(orderItems.deletedAt),
          ),
        );

      const totalItems = currentItems.length;
      const readyItems = currentItems.filter((item) => Boolean(item.kitchenReady)).length;
      const allReady = totalItems > 0 && readyItems === totalItems;
      let finalStatus: KitchenStatus = targetOrder.status;

      if (allReady) {
        const updateResult = await db
          .update(orders)
          .set({
            status: 'ready',
            readyAt: now,
            updatedAt: now,
          })
          .where(
            and(
              ...orderScopeConditions(session, orderId),
              eq(orders.status, 'preparing'),
            ),
          );

        const header = updateResult[0] as { affectedRows?: number };
        if (Number(header?.affectedRows ?? 0) > 0) {
          finalStatus = 'ready';

          if (targetOrder.tableId !== null) {
            queueTableIoT(targetOrder.tableId, 'kitchen-all-items-ready');
            queueTablePagerIoT(
              targetOrder.tableId,
              true,
              'kitchen-all-items-ready',
              'order_ready',
            );
          }
        }
      }

      return NextResponse.json({
        success: true,
        message: allReady
          ? 'Semua item selesai. Order otomatis Ready.'
          : desiredReady
            ? 'Item ditandai selesai.'
            : 'Checklist item dibatalkan.',
        data: {
          orderId,
          itemId,
          ready: desiredReady,
          readyItems,
          totalItems,
          allReady,
          status: finalStatus,
        },
      });
    }

    const nextStatus = normalizeTargetStatus(body.status);

    if (!nextStatus) {
      return jsonError(
        400,
        'Status Kitchen tidak valid.',
        'KITCHEN_STATUS_INVALID',
        { allowedStatuses: ['preparing'] },
      );
    }

    if (targetOrder.status === nextStatus) {
      if (targetOrder.tableId !== null) {
        queueTableIoT(targetOrder.tableId, `kitchen-idempotent:${nextStatus}`);
      }

      return NextResponse.json({
        success: true,
        reused: true,
        message: 'Status pesanan sudah sesuai.',
        data: {
          orderId,
          previousStatus: targetOrder.status,
          status: nextStatus,
        },
      });
    }

    if (targetOrder.status !== 'confirmed' || nextStatus !== 'preparing') {
      return jsonError(
        409,
        targetOrder.status === 'pending'
          ? 'Pesanan belum dikonfirmasi oleh flow order/cashier.'
          : 'Kitchen hanya dapat memulai order confirmed menjadi preparing.',
        'KITCHEN_INVALID_STATUS_TRANSITION',
        {
          currentStatus: targetOrder.status,
          requestedStatus: nextStatus,
          expectedStatus: targetOrder.status === 'confirmed' ? 'preparing' : null,
        },
      );
    }

    const now = new Date();
    const updateResult = await db
      .update(orders)
      .set({
        status: 'preparing',
        preparingAt: now,
        updatedAt: now,
      })
      .where(
        and(
          ...orderScopeConditions(session, orderId),
          eq(orders.status, 'confirmed'),
        ),
      );

    const header = updateResult[0] as { affectedRows?: number };

    if (Number(header?.affectedRows ?? 0) === 0) {
      return jsonError(
        409,
        'Status pesanan berubah oleh perangkat lain. Silakan muat ulang data Kitchen.',
        'KITCHEN_STATUS_CONFLICT',
      );
    }

    if (targetOrder.tableId !== null) {
      queueTableIoT(targetOrder.tableId, 'kitchen-status:preparing');
    }

    return NextResponse.json({
      success: true,
      message: 'Pesanan mulai diproses.',
      data: {
        orderId,
        previousStatus: targetOrder.status,
        status: 'preparing',
      },
    });
  } catch (error) {
    console.error('[KITCHEN_PUT_ORDER_ERROR]', error);
    return jsonError(
      500,
      'Gagal memperbarui pesanan dapur.',
      'KITCHEN_ORDER_UPDATE_FAILED',
    );
  }
}
