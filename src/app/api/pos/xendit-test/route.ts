import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { jwtVerify, type JWTPayload } from 'jose';

import {
  XENDIT_API_VERSION,
  XenditApiError,
  createXenditQrisPayment,
  findXenditQrString,
  getXenditPaymentRequest,
  isXenditTestModeEnabled,
  simulateXenditPaymentRequest,
} from '@/lib/payments/xendit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET && process.env.NODE_ENV === 'production') {
  throw new Error('JWT_SECRET wajib dikonfigurasi di production.');
}

const SECRET_KEY = new TextEncoder().encode(
  JWT_SECRET ?? 'rahasia-super-aman-evokasir-2026',
);

type AuthPayload = JWTPayload & {
  userId?: number | string;
  mitraId?: number | string;
  role?: string;
  slug?: string;
};

type TestAction = 'create' | 'simulate' | 'status';

type TestBody = {
  action?: unknown;
  amount?: unknown;
  paymentRequestId?: unknown;
  referenceId?: unknown;
};

function normalizeString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeRole(value: unknown): string {
  return normalizeString(value).toLowerCase();
}

function toPositiveAmount(value: unknown): number | null {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return Math.floor(parsed);
}

function jsonError(
  status: number,
  message: string,
  code = 'REQUEST_FAILED',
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

async function getAuthPayload(): Promise<AuthPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get('kaloopos')?.value;

  if (!token) return null;

  try {
    const verified = await jwtVerify(token, SECRET_KEY);
    return verified.payload as AuthPayload;
  } catch (error) {
    console.error('[XENDIT_TEST_AUTH_VERIFY_ERROR]', error);
    return null;
  }
}

async function requireOwner(): Promise<AuthPayload | NextResponse> {
  const payload = await getAuthPayload();

  if (!payload) {
    return jsonError(401, 'Session Admin tidak valid.', 'UNAUTHORIZED');
  }

  const role = normalizeRole(payload.role);
  if (!['owner', 'admin'].includes(role)) {
    return jsonError(
      403,
      'Xendit Test Mode hanya dapat digunakan oleh Owner.',
      'FORBIDDEN',
    );
  }

  return payload;
}

function xenditErrorResponse(error: unknown) {
  if (error instanceof XenditApiError) {
    return jsonError(
      error.status,
      error.message,
      error.code,
      error.details,
    );
  }

  console.error('[XENDIT_TEST_UNEXPECTED_ERROR]', error);
  return jsonError(
    500,
    'Terjadi kesalahan saat menguji Xendit.',
    'XENDIT_TEST_UNEXPECTED_ERROR',
  );
}

export async function GET() {
  const auth = await requireOwner();
  if (auth instanceof NextResponse) return auth;

  return NextResponse.json({
    success: true,
    data: {
      apiVersion: XENDIT_API_VERSION,
      testModeEnabled: isXenditTestModeEnabled(),
      secretKeyConfigured: Boolean(normalizeString(process.env.XENDIT_SECRET_KEY)),
      webhookTokenConfigured: Boolean(normalizeString(process.env.XENDIT_WEBHOOK_TOKEN)),
      webhookPath: '/api/xendit/webhook',
    },
  });
}

export async function POST(request: Request) {
  const auth = await requireOwner();
  if (auth instanceof NextResponse) return auth;

  if (!isXenditTestModeEnabled()) {
    return jsonError(
      403,
      'Xendit Test Mode dinonaktifkan. Tambahkan XENDIT_TEST_MODE=true pada environment test.',
      'XENDIT_TEST_MODE_DISABLED',
    );
  }

  let body: TestBody;
  try {
    body = (await request.json()) as TestBody;
  } catch {
    return jsonError(400, 'Payload JSON tidak valid.', 'INVALID_JSON');
  }

  const action = normalizeString(body.action) as TestAction;

  try {
    if (action === 'create') {
      const amount = toPositiveAmount(body.amount);
      if (!amount) {
        return jsonError(400, 'Nominal test harus lebih dari 0.', 'INVALID_AMOUNT');
      }

      const customReference = normalizeString(body.referenceId);
      const referenceId =
        customReference ||
        `kaloo_test_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      const result = await createXenditQrisPayment({
        referenceId,
        amount,
        description: `KALOO POS Xendit Test - ${referenceId}`,
        metadata: {
          source: 'kaloo_xendit_test',
          mitra_id: auth.mitraId ? Number(auth.mitraId) : null,
          user_id: auth.userId ? Number(auth.userId) : null,
        },
      });

      return NextResponse.json({
        success: true,
        message: 'Payment Request test berhasil dibuat.',
        data: {
          paymentRequestId: result.paymentRequestId,
          referenceId: result.referenceId,
          status: result.status,
          amount,
          qrString: result.qrString,
          expiryTime: result.expiryTime.toISOString(),
          channelCode: result.channelCode,
          raw: result.raw,
        },
      });
    }

    if (action === 'simulate') {
      const paymentRequestId = normalizeString(body.paymentRequestId);
      const amount = toPositiveAmount(body.amount);

      if (!paymentRequestId) {
        return jsonError(
          400,
          'payment_request_id wajib diisi.',
          'PAYMENT_REQUEST_ID_REQUIRED',
        );
      }

      if (!amount) {
        return jsonError(400, 'Nominal simulasi harus lebih dari 0.', 'INVALID_AMOUNT');
      }

      const simulation = await simulateXenditPaymentRequest({
        paymentRequestId,
        amount,
      });

      return NextResponse.json({
        success: true,
        message:
          simulation.message ||
          'Simulasi diterima Xendit. Hasil akhir diproses asynchronous.',
        data: {
          paymentRequestId,
          amount,
          status: simulation.status ?? 'PENDING',
          raw: simulation,
        },
      });
    }

    if (action === 'status') {
      const paymentRequestId = normalizeString(body.paymentRequestId);

      if (!paymentRequestId) {
        return jsonError(
          400,
          'payment_request_id wajib diisi.',
          'PAYMENT_REQUEST_ID_REQUIRED',
        );
      }

      const payment = await getXenditPaymentRequest(paymentRequestId);

      return NextResponse.json({
        success: true,
        data: {
          paymentRequestId: payment.payment_request_id ?? paymentRequestId,
          referenceId: payment.reference_id ?? null,
          status: payment.status ?? null,
          amount: payment.request_amount ?? null,
          channelCode: payment.channel_code ?? null,
          qrString: findXenditQrString(payment.actions),
          created: payment.created ?? null,
          updated: payment.updated ?? null,
          raw: payment,
        },
      });
    }

    return jsonError(
      400,
      'Action harus create, simulate, atau status.',
      'INVALID_ACTION',
    );
  } catch (error) {
    return xenditErrorResponse(error);
  }
}
