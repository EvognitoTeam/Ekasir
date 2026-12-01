const XENDIT_API_BASE_URL = 'https://api.xendit.co';
export const XENDIT_API_VERSION = '2024-11-11';

export type XenditAction = {
  type?: string;
  descriptor?: string;
  value?: string;
};

export type XenditPaymentRequest = {
  business_id?: string;
  reference_id?: string;
  payment_request_id?: string;
  type?: string;
  country?: string;
  currency?: string;
  request_amount?: number;
  capture_method?: string;
  channel_code?: string;
  channel_properties?: {
    expires_at?: string;
    qr_string_type?: string;
    [key: string]: unknown;
  };
  actions?: XenditAction[];
  status?: string;
  failure_code?: string;
  description?: string;
  metadata?: Record<string, unknown>;
  created?: string;
  updated?: string;
  error_code?: string;
  message?: string;
  errors?: unknown;
};

export class XenditApiError extends Error {
  status: number;
  code: string;
  details: unknown;

  constructor(
    status: number,
    message: string,
    code = 'XENDIT_API_ERROR',
    details: unknown = null,
  ) {
    super(message);
    this.name = 'XenditApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function normalizeString(value: unknown): string {
  return String(value ?? '').trim();
}

export function getXenditSecretKey(): string {
  const secretKey = normalizeString(process.env.XENDIT_SECRET_KEY);

  if (!secretKey) {
    throw new XenditApiError(
      500,
      'XENDIT_SECRET_KEY belum dikonfigurasi.',
      'XENDIT_NOT_CONFIGURED',
    );
  }

  return secretKey;
}

export function getXenditWebhookToken(): string {
  const webhookToken = normalizeString(process.env.XENDIT_WEBHOOK_TOKEN);

  if (!webhookToken) {
    throw new XenditApiError(
      500,
      'XENDIT_WEBHOOK_TOKEN belum dikonfigurasi.',
      'XENDIT_WEBHOOK_NOT_CONFIGURED',
    );
  }

  return webhookToken;
}

export function getXenditQrisExpiryMinutes(): number {
  const raw = Number(process.env.XENDIT_QRIS_EXPIRY_MINUTES ?? 15);

  if (!Number.isFinite(raw)) {
    return 15;
  }

  // Xendit QRIS Payment Request supports expiry and documents a maximum
  // Payment Request lifetime of 48 hours. Keep KALOO's operational default
  // short while allowing configuration up to that limit.
  return Math.min(48 * 60, Math.max(1, Math.floor(raw)));
}

function getAuthorizationHeader(secretKey: string): string {
  return `Basic ${Buffer.from(`${secretKey}:`).toString('base64')}`;
}

function getXenditHttpTimeoutMs(): number {
  const raw = Number(process.env.XENDIT_HTTP_TIMEOUT_MS ?? 15000);

  if (!Number.isFinite(raw)) {
    return 15000;
  }

  return Math.min(60000, Math.max(3000, Math.floor(raw)));
}

async function xenditFetch(
  url: string,
  init: RequestInit,
): Promise<Response> {
  const controller = new AbortController();
  const timeoutMs = getXenditHttpTimeoutMs();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      cache: 'no-store',
    });
  } catch (error) {
    const isAbort =
      error instanceof Error &&
      (error.name === 'AbortError' || error.name === 'TimeoutError');

    throw new XenditApiError(
      424,
      isAbort
        ? `Koneksi ke Xendit melebihi batas waktu ${timeoutMs} ms.`
        : 'Server KALOO tidak dapat terhubung ke API Xendit.',
      isAbort ? 'XENDIT_TIMEOUT' : 'XENDIT_NETWORK_ERROR',
      {
        timeoutMs,
        cause: error instanceof Error ? error.message : String(error),
      },
    );
  } finally {
    clearTimeout(timeout);
  }
}

async function parseJsonResponse<T = XenditPaymentRequest>(response: Response): Promise<T> {
  try {
    return (await response.json()) as T;
  } catch {
    throw new XenditApiError(
      424,
      'Xendit mengembalikan response yang tidak valid.',
      'XENDIT_INVALID_RESPONSE',
      { httpStatus: response.status },
    );
  }
}

function getXenditErrorMessage(
  data: XenditPaymentRequest,
  fallback: string,
): string {
  return (
    normalizeString(data.message) ||
    normalizeString(data.failure_code) ||
    normalizeString(data.error_code) ||
    fallback
  );
}

export function findXenditQrString(
  actions: XenditAction[] | undefined,
): string | null {
  if (!Array.isArray(actions)) {
    return null;
  }

  const qrAction = actions.find(
    (action) =>
      normalizeString(action.type).toUpperCase() === 'PRESENT_TO_CUSTOMER' &&
      normalizeString(action.descriptor).toUpperCase() === 'QR_STRING' &&
      normalizeString(action.value),
  );

  return qrAction ? normalizeString(qrAction.value) : null;
}

export function mapXenditPaymentRequestStatus(
  status: unknown,
): {
  databaseStatus: '1' | '2' | '3' | '4';
  label: 'pending' | 'paid' | 'expired' | 'failed';
} {
  const normalized = normalizeString(status).toUpperCase();

  switch (normalized) {
    case 'SUCCEEDED':
      return { databaseStatus: '2', label: 'paid' };

    case 'EXPIRED':
    case 'CANCELED':
      return { databaseStatus: '3', label: 'expired' };

    case 'FAILED':
      return { databaseStatus: '4', label: 'failed' };

    case 'AUTHORIZED':
      // QRIS uses automatic capture, but keep AUTHORIZED as a non-final state
      // in case Xendit ever reports it transiently.
      return { databaseStatus: '1', label: 'pending' };

    case 'REQUIRES_ACTION':
    case 'ACCEPTING_PAYMENTS':
    default:
      return { databaseStatus: '1', label: 'pending' };
  }
}

export async function createXenditQrisPayment({
  referenceId,
  amount,
  description,
  metadata,
  expiryMinutes = getXenditQrisExpiryMinutes(),
}: {
  referenceId: string;
  amount: number;
  description: string;
  metadata?: Record<string, string | number | boolean | null | undefined>;
  expiryMinutes?: number;
}) {
  const secretKey = getXenditSecretKey();
  const safeAmount = Math.floor(Number(amount));

  if (!Number.isFinite(safeAmount) || safeAmount < 1 || safeAmount > 10_000_000) {
    throw new XenditApiError(
      400,
      'Nominal QRIS Xendit harus antara Rp1 dan Rp10.000.000.',
      'XENDIT_INVALID_AMOUNT',
      { amount, min: 1, max: 10_000_000 },
    );
  }

  const safeExpiryMinutes = Math.min(
    48 * 60,
    Math.max(1, Math.floor(Number(expiryMinutes) || 15)),
  );

  const expiresAt = new Date(
    Date.now() + safeExpiryMinutes * 60 * 1000,
  );

  const cleanMetadata = Object.fromEntries(
    Object.entries(metadata ?? {}).filter(([, value]) => value !== undefined),
  );

  const response = await xenditFetch(
    `${XENDIT_API_BASE_URL}/v3/payment_requests`,
    {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: getAuthorizationHeader(secretKey),
        'api-version': XENDIT_API_VERSION,
      },
      body: JSON.stringify({
        reference_id: referenceId,
        type: 'PAY',
        country: 'ID',
        currency: 'IDR',
        request_amount: safeAmount,
        capture_method: 'AUTOMATIC',
        channel_code: 'QRIS',
        channel_properties: {
          expires_at: expiresAt.toISOString(),
          qr_string_type: 'DYNAMIC',
        },
        description: String(description || `Pembayaran ${referenceId}`).slice(0, 1000),
        metadata: cleanMetadata,
      }),
    },
  );

  const data = await parseJsonResponse(response);

  if (!response.ok) {
    throw new XenditApiError(
      424,
      getXenditErrorMessage(
        data,
        `Xendit gagal membuat transaksi QRIS (HTTP ${response.status}).`,
      ),
      normalizeString(data.error_code) || 'XENDIT_QRIS_CREATE_FAILED',
      {
        httpStatus: response.status,
        errorCode: data.error_code ?? null,
        errors: data.errors ?? null,
      },
    );
  }

  const paymentRequestId = normalizeString(data.payment_request_id);
  const qrString = findXenditQrString(data.actions);
  const status = normalizeString(data.status).toUpperCase();

  if (!paymentRequestId) {
    throw new XenditApiError(
      424,
      'Response Xendit tidak memiliki payment_request_id.',
      'XENDIT_PAYMENT_REQUEST_ID_MISSING',
      data,
    );
  }

  if (status !== 'SUCCEEDED' && !qrString) {
    throw new XenditApiError(
      424,
      'Response Xendit tidak memiliki QR String untuk ditampilkan.',
      'XENDIT_QR_STRING_MISSING',
      {
        paymentRequestId,
        status: data.status ?? null,
        actions: data.actions ?? null,
      },
    );
  }

  const responseExpiry = normalizeString(data.channel_properties?.expires_at);
  const parsedExpiry = responseExpiry ? new Date(responseExpiry) : expiresAt;
  const expiryTime = Number.isNaN(parsedExpiry.getTime()) ? expiresAt : parsedExpiry;

  return {
    raw: data,
    paymentRequestId,
    referenceId: normalizeString(data.reference_id) || referenceId,
    status: status || 'REQUIRES_ACTION',
    qrString,
    expiryTime,
    channelCode: normalizeString(data.channel_code) || 'QRIS',
  };
}

export async function getXenditPaymentRequest(
  paymentRequestId: string,
): Promise<XenditPaymentRequest> {
  const secretKey = getXenditSecretKey();
  const normalizedId = normalizeString(paymentRequestId);

  if (!normalizedId) {
    throw new XenditApiError(
      400,
      'payment_request_id Xendit tidak tersedia.',
      'XENDIT_PAYMENT_REQUEST_ID_REQUIRED',
    );
  }

  const response = await xenditFetch(
    `${XENDIT_API_BASE_URL}/v3/payment_requests/${encodeURIComponent(normalizedId)}`,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: getAuthorizationHeader(secretKey),
        'api-version': XENDIT_API_VERSION,
      },
    },
  );

  const data = await parseJsonResponse(response);

  if (!response.ok) {
    throw new XenditApiError(
      response.status === 404 ? 404 : 424,
      getXenditErrorMessage(
        data,
        `Gagal mengambil status pembayaran Xendit (HTTP ${response.status}).`,
      ),
      normalizeString(data.error_code) || 'XENDIT_PAYMENT_REQUEST_FETCH_FAILED',
      {
        httpStatus: response.status,
        paymentRequestId: normalizedId,
      },
    );
  }

  return data;
}


export type XenditSimulationResponse = {
  status?: string;
  message?: string;
  error_code?: string;
  errors?: unknown;
};

export function isXenditTestModeEnabled(): boolean {
  return normalizeString(process.env.XENDIT_TEST_MODE).toLowerCase() === 'true';
}

export async function simulateXenditPaymentRequest({
  paymentRequestId,
  amount,
}: {
  paymentRequestId: string;
  amount: number;
}): Promise<XenditSimulationResponse> {
  if (!isXenditTestModeEnabled()) {
    throw new XenditApiError(
      403,
      'Xendit Test Mode dinonaktifkan. Set XENDIT_TEST_MODE=true hanya pada environment pengujian.',
      'XENDIT_TEST_MODE_DISABLED',
    );
  }

  const secretKey = getXenditSecretKey();
  const normalizedId = normalizeString(paymentRequestId);
  const safeAmount = Math.floor(Number(amount));

  if (!normalizedId) {
    throw new XenditApiError(
      400,
      'payment_request_id Xendit wajib diisi.',
      'XENDIT_PAYMENT_REQUEST_ID_REQUIRED',
    );
  }

  if (!Number.isFinite(safeAmount) || safeAmount <= 0) {
    throw new XenditApiError(
      400,
      'Nominal simulasi harus lebih dari 0.',
      'XENDIT_SIMULATION_INVALID_AMOUNT',
      { amount },
    );
  }

  const response = await xenditFetch(
    `${XENDIT_API_BASE_URL}/v3/payment_requests/${encodeURIComponent(normalizedId)}/simulate`,
    {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: getAuthorizationHeader(secretKey),
        'api-version': XENDIT_API_VERSION,
      },
      body: JSON.stringify({
        amount: safeAmount,
      }),
    },
  );

  const data = await parseJsonResponse<XenditSimulationResponse>(response);

  if (!response.ok) {
    throw new XenditApiError(
      response.status >= 500 ? 424 : response.status,
      normalizeString(data.message) ||
        `Xendit gagal menjalankan simulasi pembayaran (HTTP ${response.status}).`,
      normalizeString(data.error_code) || 'XENDIT_SIMULATION_FAILED',
      {
        httpStatus: response.status,
        paymentRequestId: normalizedId,
        errors: data.errors ?? null,
      },
    );
  }

  return data;
}
