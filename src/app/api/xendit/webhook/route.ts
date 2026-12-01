import crypto from 'crypto';
import { NextResponse } from 'next/server';

import { db } from '@/db';
import { orders, tableList } from '@/db/schema';
import { reverseOrder } from '@/lib/orders/reverseOrder';
import { getXenditWebhookToken } from '@/lib/payments/xendit';

import {
  and,
  eq,
  isNull,
  sql,
} from 'drizzle-orm';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type PaymentStatus = '1' | '2' | '3' | '4';

type XenditWebhookPayload = {
  event?: unknown;
  business_id?: unknown;
  created?: unknown;
  data?: {
    payment_id?: unknown;
    payment_request_id?: unknown;
    reference_id?: unknown;
    request_amount?: unknown;
    channel_code?: unknown;
    status?: unknown;
    failure_code?: unknown;
    metadata?: unknown;
    [key: string]: unknown;
  } | null;
};

type ParsedReferenceId = {
  mitraId: number;
  orderCode: string;
};

type TargetOrder = {
  id: number;
  orderCode: string;
  mitraId: number;
  branchId: number | null;
  tableId: number | null;
  customerName: string | null;
  paymentMethod: string | null;
  paymentStatus: string;
  status: string;
  totalAfterDiscount: string | number | null;
  transactionId: string | null;
  paymentPaidAt: Date | null;
};

function jsonError(
  status: number,
  message: string,
  code = 'XENDIT_WEBHOOK_ERROR',
  details: unknown = null,
) {
  return NextResponse.json(
    {
      success: false,
      message,
      error: {
        code,
        details,
      },
    },
    { status },
  );
}

function normalizeString(value: unknown): string {
  return String(value ?? '').trim();
}

function toPositiveInteger(value: unknown): number | null {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function parseReferenceId(value: unknown): ParsedReferenceId | null {
  const referenceId = normalizeString(value);
  if (!referenceId) return null;

  const match = /^KALOOPOS-(\d+)-(.+)$/i.exec(referenceId);
  if (!match) return null;

  const mitraId = toPositiveInteger(match[1]);
  const orderCode = normalizeString(match[2]).toUpperCase();

  if (!mitraId || !orderCode) return null;

  return { mitraId, orderCode };
}

function safeTokenEqual(expected: string, received: string): boolean {
  const expectedBuffer = Buffer.from(expected, 'utf8');
  const receivedBuffer = Buffer.from(received, 'utf8');

  if (expectedBuffer.length !== receivedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
}

function translateXenditEvent(
  event: string,
  status: string,
): PaymentStatus | null {
  const normalizedEvent = event.toLowerCase();
  const normalizedStatus = status.toUpperCase();

  if (
    normalizedEvent === 'payment.capture' ||
    normalizedStatus === 'SUCCEEDED'
  ) {
    return '2';
  }

  if (
    normalizedEvent === 'payment_request.expiry' ||
    normalizedEvent === 'payment.expiry' ||
    normalizedStatus === 'EXPIRED' ||
    normalizedStatus === 'CANCELED'
  ) {
    return '3';
  }

  if (
    normalizedEvent === 'payment.failure' ||
    normalizedStatus === 'FAILED'
  ) {
    return '4';
  }

  if (
    normalizedEvent === 'payment.authorization' ||
    normalizedStatus === 'AUTHORIZED' ||
    normalizedStatus === 'REQUIRES_ACTION' ||
    normalizedStatus === 'ACCEPTING_PAYMENTS'
  ) {
    return '1';
  }

  return null;
}

function expectedReferenceId(order: TargetOrder): string {
  return `KALOOPOS-${order.mitraId}-${order.orderCode}`;
}

function amountMatches(
  submittedAmount: unknown,
  databaseAmount: string | number | null,
): boolean {
  if (submittedAmount === null || submittedAmount === undefined || submittedAmount === '') {
    return true;
  }

  const submitted = Number(submittedAmount);
  const expected = Number(databaseAmount ?? 0);

  if (!Number.isFinite(submitted) || !Number.isFinite(expected)) {
    return false;
  }

  return Math.abs(submitted - expected) < 0.001;
}

async function findTargetOrder(
  paymentRequestId: string,
  parsedReference: ParsedReferenceId | null,
): Promise<TargetOrder | null> {
  const selection = {
    id: orders.id,
    orderCode: orders.order_code,
    mitraId: orders.mitra_id,
    branchId: orders.branch_id,
    tableId: orders.table_number,
    customerName: orders.name,
    paymentMethod: orders.payment_method,
    paymentStatus: orders.payment_status,
    status: orders.status,
    totalAfterDiscount: orders.totalAfterDiscount,
    transactionId: orders.transaction_id,
    paymentPaidAt: orders.paymentPaidAt,
  };

  if (paymentRequestId) {
    const [byPaymentRequestId] = await db
      .select(selection)
      .from(orders)
      .where(
        and(
          eq(orders.transaction_id, paymentRequestId),
          isNull(orders.deletedAt),
        ),
      )
      .limit(1);

    if (byPaymentRequestId) {
      return byPaymentRequestId as TargetOrder;
    }
  }

  if (!parsedReference) {
    return null;
  }

  const [byReference] = await db
    .select(selection)
    .from(orders)
    .where(
      and(
        eq(orders.mitra_id, parsedReference.mitraId),
        eq(orders.order_code, parsedReference.orderCode),
        isNull(orders.deletedAt),
      ),
    )
    .limit(1);

  return (byReference as TargetOrder | undefined) ?? null;
}

async function ensureTableOccupied(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  order: TargetOrder,
  now: Date,
) {
  if (order.tableId === null) return;

  const conditions = [
    eq(tableList.id, order.tableId),
    eq(tableList.mitra_id, order.mitraId),
    isNull(tableList.deletedAt),
  ];

  if (order.branchId !== null) {
    conditions.push(eq(tableList.branch_id, order.branchId));
  } else {
    conditions.push(isNull(tableList.branch_id));
  }

  await tx
    .update(tableList)
    .set({
      status: 2,
      floor_status_override: null,
      updatedAt: now,
    })
    .where(and(...conditions));
}

async function pushTableToIot(
  tableId: number,
  status: 'occupied' | 'available',
  orderCode: string,
  customerName: string | null,
) {
  const iotUrl =
    process.env.IOT_INTERNAL_URL ??
    'http://localhost:3009/api/internal/push-iot';

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (process.env.IOT_INTERNAL_SECRET) {
    headers['X-Internal-Secret'] = process.env.IOT_INTERNAL_SECRET;
  }

  try {
    await fetch(iotUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        tableId,
        status,
        order_code: orderCode,
        customer_name: customerName,
      }),
    });
  } catch (error) {
    console.error('[XENDIT_IOT_PUSH_ERROR]', {
      tableId,
      status,
      orderCode,
      error,
    });
  }
}

export async function POST(request: Request): Promise<Response> {
  let webhookStep = 'START';

  try {
    webhookStep = 'VERIFY_TOKEN';

    const expectedToken = getXenditWebhookToken();
    const receivedToken = normalizeString(
      request.headers.get('x-callback-token'),
    );

    if (!receivedToken || !safeTokenEqual(expectedToken, receivedToken)) {
      console.error('[XENDIT_INVALID_CALLBACK_TOKEN]');
      return jsonError(
        401,
        'Invalid Xendit callback token.',
        'XENDIT_INVALID_CALLBACK_TOKEN',
      );
    }

    webhookStep = 'PARSE_BODY';

    let body: XenditWebhookPayload;

    try {
      body = (await request.json()) as XenditWebhookPayload;
    } catch {
      return jsonError(
        400,
        'Payload Xendit bukan JSON yang valid.',
        'XENDIT_INVALID_JSON',
      );
    }

    const event = normalizeString(body.event);
    const data = body.data ?? {};
    const paymentRequestId = normalizeString(data.payment_request_id);
    const paymentId = normalizeString(data.payment_id);
    const referenceId = normalizeString(data.reference_id);
    const channelCode = normalizeString(data.channel_code).toUpperCase();
    const status = normalizeString(data.status).toUpperCase();
    const failureCode = normalizeString(data.failure_code);

    webhookStep = 'MAP_STATUS';

    const incomingPaymentStatus = translateXenditEvent(event, status);

    if (!incomingPaymentStatus) {
      console.warn('[XENDIT_EVENT_IGNORED]', {
        event,
        status,
        paymentRequestId,
      });

      return NextResponse.json({
        success: true,
        ignored: true,
        message: 'Event Xendit tidak memerlukan perubahan order.',
      });
    }

    if (channelCode && channelCode !== 'QRIS') {
      return NextResponse.json({
        success: true,
        ignored: true,
        message: 'Webhook bukan transaksi QRIS KALOO POS.',
      });
    }

    webhookStep = 'FIND_ORDER';

    const parsedReference = parseReferenceId(referenceId);
    const targetOrder = await findTargetOrder(
      paymentRequestId,
      parsedReference,
    );

    if (!targetOrder) {
      console.error('[XENDIT_ORDER_NOT_FOUND]', {
        paymentRequestId,
        paymentId,
        referenceId,
        event,
      });

      // Acknowledge unknown callbacks so Xendit does not retry forever.
      return NextResponse.json({
        success: true,
        ignored: true,
        message: 'Order lokal tidak ditemukan.',
      });
    }

    if (targetOrder.paymentMethod !== 'qris') {
      console.error('[XENDIT_NON_QRIS_ORDER]', {
        localOrderId: targetOrder.id,
        paymentMethod: targetOrder.paymentMethod,
        event,
      });

      return NextResponse.json({
        success: true,
        ignored: true,
        message: 'Order lokal bukan QRIS.',
      });
    }

    if (
      referenceId &&
      referenceId.toUpperCase() !== expectedReferenceId(targetOrder).toUpperCase()
    ) {
      console.error('[XENDIT_REFERENCE_MISMATCH]', {
        referenceId,
        expectedReferenceId: expectedReferenceId(targetOrder),
        localOrderId: targetOrder.id,
      });

      return NextResponse.json({
        success: true,
        ignored: true,
        message: 'Reference ID Xendit tidak cocok dengan order lokal.',
      });
    }

    webhookStep = 'VERIFY_AMOUNT';

    if (!amountMatches(data.request_amount, targetOrder.totalAfterDiscount)) {
      console.error('[XENDIT_AMOUNT_MISMATCH]', {
        localOrderId: targetOrder.id,
        submittedAmount: data.request_amount,
        databaseAmount: targetOrder.totalAfterDiscount,
      });

      return NextResponse.json({
        success: true,
        ignored: true,
        message: 'Nominal Xendit tidak cocok dengan order lokal.',
      });
    }

    webhookStep = 'PROCESS_TRANSACTION';

    const now = new Date();

    const processingResult = await db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT id FROM orders WHERE id = ${targetOrder.id} FOR UPDATE`,
      );

      const [currentOrderRaw] = await tx
        .select({
          id: orders.id,
          orderCode: orders.order_code,
          mitraId: orders.mitra_id,
          branchId: orders.branch_id,
          tableId: orders.table_number,
          customerName: orders.name,
          paymentMethod: orders.payment_method,
          paymentStatus: orders.payment_status,
          status: orders.status,
          totalAfterDiscount: orders.totalAfterDiscount,
          transactionId: orders.transaction_id,
          paymentPaidAt: orders.paymentPaidAt,
        })
        .from(orders)
        .where(
          and(
            eq(orders.id, targetOrder.id),
            eq(orders.mitra_id, targetOrder.mitraId),
            isNull(orders.deletedAt),
          ),
        )
        .limit(1);

      if (!currentOrderRaw) {
        return {
          action: 'ignored' as const,
          reason: 'ORDER_DISAPPEARED',
          tableId: null as number | null,
          tableStatus: null as 'occupied' | 'available' | null,
        };
      }

      const currentOrder = currentOrderRaw as TargetOrder;
      const currentPaymentStatus = currentOrder.paymentStatus as PaymentStatus;
      const stablePaymentRequestId = paymentRequestId || currentOrder.transactionId;

      if (currentPaymentStatus === '2') {
        return {
          action: 'idempotent' as const,
          reason: 'ALREADY_PAID',
          tableId: currentOrder.tableId,
          tableStatus: null as 'occupied' | 'available' | null,
        };
      }

      if (
        currentPaymentStatus === '3' ||
        currentPaymentStatus === '4' ||
        currentOrder.status === 'cancelled'
      ) {
        if (incomingPaymentStatus === '2') {
          console.error('[XENDIT_PAID_AFTER_LOCAL_FAILURE]', {
            localOrderId: currentOrder.id,
            paymentRequestId,
            paymentId,
          });
        }

        return {
          action: 'idempotent' as const,
          reason: 'ALREADY_FAILED_OR_CANCELLED',
          tableId: currentOrder.tableId,
          tableStatus: null as 'occupied' | 'available' | null,
        };
      }

      if (incomingPaymentStatus === '2') {
        await tx
          .update(orders)
          .set({
            transaction_id: stablePaymentRequestId,
            payment_type: 'qris',
            issuer: 'XENDIT',
            payment_status: '2',
            paymentPaidAt: currentOrder.paymentPaidAt ?? now,
            updatedAt: now,
          })
          .where(
            and(
              eq(orders.id, currentOrder.id),
              eq(orders.mitra_id, currentOrder.mitraId),
            ),
          );

        await ensureTableOccupied(tx, currentOrder, now);

        return {
          action: 'paid' as const,
          reason: event || status || 'SUCCEEDED',
          tableId: currentOrder.tableId,
          tableStatus: currentOrder.tableId !== null
            ? ('occupied' as const)
            : null,
        };
      }

      if (incomingPaymentStatus === '3' || incomingPaymentStatus === '4') {
        const failureLabel = failureCode || status || event || 'payment failed';

        if (currentOrder.status !== 'pending') {
          await tx
            .update(orders)
            .set({
              transaction_id: stablePaymentRequestId,
              payment_type: 'qris',
              issuer: 'XENDIT',
              payment_status: incomingPaymentStatus,
              cancelReason: `Xendit ${failureLabel}: payment gagal setelah order diproses`.slice(0, 255),
              updatedAt: now,
            })
            .where(
              and(
                eq(orders.id, currentOrder.id),
                eq(orders.mitra_id, currentOrder.mitraId),
              ),
            );

          console.error('[XENDIT_FAILED_AFTER_ORDER_PROGRESS]', {
            localOrderId: currentOrder.id,
            orderStatus: currentOrder.status,
            event,
            status,
            failureCode,
          });

          return {
            action: 'payment_failed_manual_resolution' as const,
            reason: failureLabel,
            tableId: currentOrder.tableId,
            tableStatus: null as 'occupied' | 'available' | null,
          };
        }

        const reversal = await reverseOrder({
          tx,
          order: {
            id: currentOrder.id,
            orderCode: currentOrder.orderCode,
            mitraId: currentOrder.mitraId,
            branchId: currentOrder.branchId,
            tableId: currentOrder.tableId,
            status: 'pending',
          },
          reason: `Xendit ${failureLabel}`,
          source: 'xendit',
          now,
          paymentStatus: incomingPaymentStatus,
          transactionId: stablePaymentRequestId,
        });

        return {
          action: 'cancelled' as const,
          reason: failureLabel,
          tableId: currentOrder.tableId,
          tableStatus:
            reversal.tableReleased && reversal.tableId !== null
              ? ('available' as const)
              : null,
        };
      }

      await tx
        .update(orders)
        .set({
          transaction_id: stablePaymentRequestId,
          payment_type: 'qris',
          issuer: 'XENDIT',
          payment_status: '1',
          updatedAt: now,
        })
        .where(
          and(
            eq(orders.id, currentOrder.id),
            eq(orders.mitra_id, currentOrder.mitraId),
          ),
        );

      return {
        action: 'pending' as const,
        reason: event || status,
        tableId: currentOrder.tableId,
        tableStatus: null as 'occupied' | 'available' | null,
      };
    });

    webhookStep = 'IOT_NOTIFY';

    if (
      processingResult.tableId !== null &&
      processingResult.tableStatus !== null
    ) {
      await pushTableToIot(
        processingResult.tableId,
        processingResult.tableStatus,
        targetOrder.orderCode,
        targetOrder.customerName,
      );
    }

    console.log('[XENDIT_WEBHOOK_PROCESSED]', {
      event,
      localOrderId: targetOrder.id,
      paymentRequestId: paymentRequestId || targetOrder.transactionId,
      paymentId: paymentId || null,
      incomingPaymentStatus,
      action: processingResult.action,
      reason: processingResult.reason,
    });

    return NextResponse.json({
      success: true,
      message: 'Xendit notification processed.',
      action: processingResult.action,
    });
  } catch (error) {
    console.error('[XENDIT_WEBHOOK_ERROR]', {
      webhookStep,
      error,
    });

    return jsonError(
      500,
      'Terjadi kesalahan saat memproses notifikasi Xendit.',
      'XENDIT_WEBHOOK_INTERNAL_ERROR',
      process.env.NODE_ENV === 'development'
        ? {
            webhookStep,
            message: error instanceof Error ? error.message : String(error),
          }
        : null,
    );
  }
}
