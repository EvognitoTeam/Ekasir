'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CircleDollarSign,
  Copy,
  CreditCard,
  FlaskConical,
  Loader2,
  QrCode,
  RefreshCw,
  Send,
  ShieldCheck,
  TerminalSquare,
  XCircle,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

import { useLanguageStore } from '@/store/language.store';

type Locale = 'id' | 'en';

type Readiness = {
  apiVersion: string;
  testModeEnabled: boolean;
  secretKeyConfigured: boolean;
  webhookTokenConfigured: boolean;
  webhookPath: string;
};

type PaymentState = {
  paymentRequestId: string;
  referenceId?: string | null;
  status?: string | null;
  amount?: number | null;
  qrString?: string | null;
  expiryTime?: string | null;
  channelCode?: string | null;
  created?: string | null;
  updated?: string | null;
  raw?: unknown;
};

type ApiResponse = {
  success?: boolean;
  message?: string;
  data?: Record<string, unknown>;
  error?: {
    code?: string;
    details?: unknown;
  };
};

const copy = {
  id: {
    eyebrow: 'PAYMENT LAB',
    title: 'Xendit Test Mode',
    subtitle:
      'Buat Payment Request QRIS, simulasikan pembayaran, dan cek status tanpa membuat order KALOO sungguhan.',
    back: 'Kembali ke Konfigurasi',
    testOnly: 'Khusus Test Mode',
    testOnlyDesc:
      'Halaman ini hanya aktif jika XENDIT_TEST_MODE=true. Jangan aktifkan pada environment produksi dengan secret key live.',
    readiness: 'Kesiapan Integrasi',
    apiVersion: 'API Version',
    secretKey: 'Secret Key',
    webhookToken: 'Webhook Token',
    testMode: 'Test Mode',
    configured: 'Siap',
    missing: 'Belum diatur',
    enabled: 'Aktif',
    disabled: 'Nonaktif',
    createTitle: '1. Create Payment Request',
    createDesc:
      'Membuat QRIS test menggunakan endpoint Payment Requests v3.',
    amount: 'Nominal',
    reference: 'Reference ID opsional',
    referencePlaceholder: 'Kosongkan untuk generate otomatis',
    createButton: 'Buat QRIS Test',
    requestTitle: 'Payment Request',
    paymentId: 'Payment Request ID',
    status: 'Status',
    channel: 'Channel',
    expiry: 'Kedaluwarsa',
    copy: 'Salin',
    simulateTitle: '2. Simulate Payment',
    simulateDesc:
      'Memanggil endpoint simulate resmi Xendit. Response awal PENDING; hasil akhir diproses asynchronous dan diinformasikan melalui webhook.',
    simulateAmount: 'Nominal simulasi',
    simulateButton: 'Simulasikan Pembayaran',
    refreshButton: 'Refresh Status',
    simulationPending:
      'Simulation request diterima. Tunggu beberapa detik lalu Refresh Status.',
    rawTitle: 'Debug Response',
    noPayment: 'Buat Payment Request terlebih dahulu atau masukkan Payment Request ID secara manual.',
    manualPaymentId: 'Payment Request ID',
    manualPlaceholder: 'pr-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
    docsNote:
      'Flow mengikuti Xendit Payments API v3: create → simulate → webhook/status.',
  },
  en: {
    eyebrow: 'PAYMENT LAB',
    title: 'Xendit Test Mode',
    subtitle:
      'Create a QRIS Payment Request, simulate payment, and inspect its status without creating a real KALOO order.',
    back: 'Back to Configuration',
    testOnly: 'Test Mode Only',
    testOnlyDesc:
      'This page is enabled only when XENDIT_TEST_MODE=true. Do not enable it in production with a live secret key.',
    readiness: 'Integration Readiness',
    apiVersion: 'API Version',
    secretKey: 'Secret Key',
    webhookToken: 'Webhook Token',
    testMode: 'Test Mode',
    configured: 'Ready',
    missing: 'Missing',
    enabled: 'Enabled',
    disabled: 'Disabled',
    createTitle: '1. Create Payment Request',
    createDesc: 'Creates a test QRIS using Payments API v3.',
    amount: 'Amount',
    reference: 'Optional Reference ID',
    referencePlaceholder: 'Leave empty to auto-generate',
    createButton: 'Create Test QRIS',
    requestTitle: 'Payment Request',
    paymentId: 'Payment Request ID',
    status: 'Status',
    channel: 'Channel',
    expiry: 'Expires',
    copy: 'Copy',
    simulateTitle: '2. Simulate Payment',
    simulateDesc:
      'Calls Xendit’s official simulate endpoint. The immediate response is PENDING; the final result is asynchronous and delivered through webhook.',
    simulateAmount: 'Simulation amount',
    simulateButton: 'Simulate Payment',
    refreshButton: 'Refresh Status',
    simulationPending:
      'Simulation request accepted. Wait a few seconds, then refresh status.',
    rawTitle: 'Debug Response',
    noPayment: 'Create a Payment Request first or enter a Payment Request ID manually.',
    manualPaymentId: 'Payment Request ID',
    manualPlaceholder: 'pr-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
    docsNote: 'Flow follows Xendit Payments API v3: create → simulate → webhook/status.',
  },
} as const;

function formatRupiah(value: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

function statusTone(status: string | null | undefined) {
  const normalized = String(status ?? '').toUpperCase();
  if (normalized === 'SUCCEEDED') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (['FAILED', 'EXPIRED', 'CANCELED'].includes(normalized)) {
    return 'bg-rose-50 text-rose-700 border-rose-200';
  }
  return 'bg-amber-50 text-amber-700 border-amber-200';
}

export default function XenditTestModePage() {
  const params = useParams<{ mitraSlug: string }>();
  const slug = String(params.mitraSlug ?? '');
  const locale = useLanguageStore((state) => state.locale) as Locale;
  const t = copy[locale];

  const [readiness, setReadiness] = useState<Readiness | null>(null);
  const [amount, setAmount] = useState('10000');
  const [referenceId, setReferenceId] = useState('');
  const [paymentRequestId, setPaymentRequestId] = useState('');
  const [payment, setPayment] = useState<PaymentState | null>(null);
  const [rawResponse, setRawResponse] = useState<unknown>(null);
  const [message, setMessage] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [loadingReadiness, setLoadingReadiness] = useState(true);
  const [loadingCreate, setLoadingCreate] = useState(false);
  const [loadingSimulate, setLoadingSimulate] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(false);

  const numericAmount = useMemo(() => {
    const parsed = Number(amount.replace(/[^0-9]/g, ''));
    return Number.isFinite(parsed) ? Math.floor(parsed) : 0;
  }, [amount]);

  const loadReadiness = useCallback(async () => {
    setLoadingReadiness(true);
    setError('');

    try {
      const response = await fetch('/api/pos/xendit-test', {
        cache: 'no-store',
        credentials: 'include',
      });
      const json = (await response.json()) as ApiResponse;

      if (!response.ok || !json.success) {
        throw new Error(json.message || 'Gagal memuat status Xendit.');
      }

      setReadiness(json.data as unknown as Readiness);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingReadiness(false);
    }
  }, []);

  useEffect(() => {
    void loadReadiness();
  }, [loadReadiness]);

  async function callAction(payload: Record<string, unknown>) {
    const response = await fetch('/api/pos/xendit-test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload),
    });

    const json = (await response.json()) as ApiResponse;
    setRawResponse(json);

    if (!response.ok || !json.success) {
      const detail = json.error?.code ? ` [${json.error.code}]` : '';
      throw new Error(`${json.message || 'Xendit request gagal.'}${detail}`);
    }

    return json;
  }

  async function createPayment() {
    setLoadingCreate(true);
    setError('');
    setMessage('');

    try {
      const json = await callAction({
        action: 'create',
        amount: numericAmount,
        referenceId: referenceId.trim() || undefined,
      });
      const data = json.data as unknown as PaymentState;

      setPayment(data);
      setPaymentRequestId(data.paymentRequestId || '');
      setMessage(json.message || 'Payment Request berhasil dibuat.');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingCreate(false);
    }
  }

  async function simulatePayment() {
    setLoadingSimulate(true);
    setError('');
    setMessage('');

    try {
      const json = await callAction({
        action: 'simulate',
        paymentRequestId: paymentRequestId.trim(),
        amount: numericAmount,
      });

      setMessage(json.message || t.simulationPending);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingSimulate(false);
    }
  }

  async function refreshStatus() {
    setLoadingStatus(true);
    setError('');
    setMessage('');

    try {
      const json = await callAction({
        action: 'status',
        paymentRequestId: paymentRequestId.trim(),
      });
      const data = json.data as unknown as PaymentState;
      setPayment((current) => ({ ...current, ...data }));
      setMessage(`Status: ${data.status ?? '-'}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingStatus(false);
    }
  }

  async function copyText(value: string) {
    if (!value) return;
    await navigator.clipboard.writeText(value);
  }

  const testDisabled = !readiness?.testModeEnabled || !readiness?.secretKeyConfigured;

  return (
    <main className="min-h-screen bg-[#f5f5f1] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href={`/${slug}/admin/settings`}
              className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-black/55 transition hover:text-black"
            >
              <ArrowLeft size={16} />
              {t.back}
            </Link>
            <div className="flex items-center gap-3 text-xs font-black tracking-[0.22em] text-[#66806d]">
              <FlaskConical size={16} />
              {t.eyebrow}
            </div>
            <h1 className="mt-2 text-3xl font-black tracking-[-0.04em] text-[#171717] sm:text-4xl">
              {t.title}
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-black/55 sm:text-base">
              {t.subtitle}
            </p>
          </div>

          <div className="rounded-2xl border border-[#405047]/15 bg-[#edf2ed] px-4 py-3 text-sm font-bold text-[#405047]">
            API {readiness?.apiVersion || '2024-11-11'}
          </div>
        </div>

        <div className="mb-6 rounded-3xl border border-amber-200 bg-amber-50 p-5">
          <div className="flex gap-3">
            <AlertTriangle className="mt-0.5 shrink-0 text-amber-600" size={20} />
            <div>
              <div className="font-black text-amber-900">{t.testOnly}</div>
              <p className="mt-1 text-sm leading-6 text-amber-800/80">{t.testOnlyDesc}</p>
            </div>
          </div>
        </div>

        <section className="mb-6 rounded-[28px] border border-black/[0.07] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <div className="text-lg font-black text-[#171717]">{t.readiness}</div>
              <div className="mt-1 text-sm text-black/45">{t.docsNote}</div>
            </div>
            <button
              type="button"
              onClick={() => void loadReadiness()}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-black/10 px-3 text-sm font-bold hover:bg-black/[0.03]"
            >
              <RefreshCw size={15} className={loadingReadiness ? 'animate-spin' : ''} />
              Refresh
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [t.apiVersion, readiness?.apiVersion || '-', true],
              [t.secretKey, readiness?.secretKeyConfigured ? t.configured : t.missing, readiness?.secretKeyConfigured],
              [t.webhookToken, readiness?.webhookTokenConfigured ? t.configured : t.missing, readiness?.webhookTokenConfigured],
              [t.testMode, readiness?.testModeEnabled ? t.enabled : t.disabled, readiness?.testModeEnabled],
            ].map(([label, value, ok]) => (
              <div key={String(label)} className="rounded-2xl border border-black/[0.06] bg-[#fafaf8] p-4">
                <div className="text-xs font-bold uppercase tracking-[0.12em] text-black/35">{String(label)}</div>
                <div className="mt-2 flex items-center gap-2 font-black text-[#171717]">
                  {ok ? <CheckCircle2 size={17} className="text-emerald-600" /> : <XCircle size={17} className="text-rose-500" />}
                  {String(value)}
                </div>
              </div>
            ))}
          </div>
        </section>

        {error ? (
          <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
            {error}
          </div>
        ) : null}

        {message ? (
          <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">
            {message}
          </div>
        ) : null}

        <div className="grid gap-6 xl:grid-cols-[1.05fr_.95fr]">
          <div className="space-y-6">
            <section className="rounded-[28px] border border-black/[0.07] bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#171717] text-white">
                  <QrCode size={20} />
                </div>
                <div>
                  <h2 className="text-xl font-black text-[#171717]">{t.createTitle}</h2>
                  <p className="mt-1 text-sm leading-6 text-black/50">{t.createDesc}</p>
                </div>
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-sm font-bold text-[#171717]">{t.amount}</span>
                  <div className="relative">
                    <CircleDollarSign className="absolute left-3 top-1/2 -translate-y-1/2 text-black/30" size={18} />
                    <input
                      value={amount}
                      onChange={(event) => setAmount(event.target.value.replace(/[^0-9]/g, ''))}
                      className="h-12 w-full rounded-2xl border border-black/10 bg-[#fafaf8] pl-10 pr-3 text-base font-bold outline-none transition focus:border-[#66806d]"
                      inputMode="numeric"
                    />
                  </div>
                  <div className="mt-2 text-xs font-semibold text-black/40">{formatRupiah(numericAmount)}</div>
                </label>

                <label className="block">
                  <span className="mb-2 block text-sm font-bold text-[#171717]">{t.reference}</span>
                  <input
                    value={referenceId}
                    onChange={(event) => setReferenceId(event.target.value)}
                    placeholder={t.referencePlaceholder}
                    className="h-12 w-full rounded-2xl border border-black/10 bg-[#fafaf8] px-3 text-sm font-semibold outline-none transition focus:border-[#66806d]"
                  />
                </label>
              </div>

              <button
                type="button"
                disabled={testDisabled || loadingCreate || numericAmount <= 0}
                onClick={() => void createPayment()}
                className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#171717] px-5 text-sm font-black text-white transition hover:bg-black/85 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
              >
                {loadingCreate ? <Loader2 size={17} className="animate-spin" /> : <Send size={17} />}
                {t.createButton}
              </button>
            </section>

            <section className="rounded-[28px] border border-black/[0.07] bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#405047] text-white">
                  <FlaskConical size={20} />
                </div>
                <div>
                  <h2 className="text-xl font-black text-[#171717]">{t.simulateTitle}</h2>
                  <p className="mt-1 text-sm leading-6 text-black/50">{t.simulateDesc}</p>
                </div>
              </div>

              <label className="mt-6 block">
                <span className="mb-2 block text-sm font-bold text-[#171717]">{t.manualPaymentId}</span>
                <input
                  value={paymentRequestId}
                  onChange={(event) => setPaymentRequestId(event.target.value)}
                  placeholder={t.manualPlaceholder}
                  className="h-12 w-full rounded-2xl border border-black/10 bg-[#fafaf8] px-3 font-mono text-sm outline-none transition focus:border-[#66806d]"
                />
              </label>

              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  disabled={testDisabled || loadingSimulate || !paymentRequestId.trim() || numericAmount <= 0}
                  onClick={() => void simulatePayment()}
                  className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#405047] px-4 text-sm font-black text-white transition hover:bg-[#35433b] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {loadingSimulate ? <Loader2 size={17} className="animate-spin" /> : <FlaskConical size={17} />}
                  {t.simulateButton}
                </button>
                <button
                  type="button"
                  disabled={loadingStatus || !paymentRequestId.trim()}
                  onClick={() => void refreshStatus()}
                  className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-black/10 bg-white px-4 text-sm font-black text-[#171717] transition hover:bg-black/[0.03] disabled:opacity-40"
                >
                  <RefreshCw size={17} className={loadingStatus ? 'animate-spin' : ''} />
                  {t.refreshButton}
                </button>
              </div>
            </section>
          </div>

          <div className="space-y-6">
            <section className="rounded-[28px] border border-black/[0.07] bg-[#171717] p-5 text-white shadow-sm sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-black tracking-[0.18em] text-white/40">{t.requestTitle.toUpperCase()}</div>
                  <div className="mt-1 text-xl font-black">{payment?.referenceId || referenceId || '-'}</div>
                </div>
                <CreditCard size={24} className="text-white/40" />
              </div>

              {payment ? (
                <>
                  <div className="mt-6 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl bg-white/[0.07] p-4 sm:col-span-2">
                      <div className="text-xs font-bold uppercase tracking-[0.1em] text-white/35">{t.paymentId}</div>
                      <div className="mt-2 flex items-center gap-2">
                        <code className="min-w-0 flex-1 break-all text-sm font-bold text-white">{payment.paymentRequestId}</code>
                        <button type="button" onClick={() => void copyText(payment.paymentRequestId)} className="rounded-lg p-2 hover:bg-white/10" title={t.copy}>
                          <Copy size={15} />
                        </button>
                      </div>
                    </div>
                    <div className="rounded-2xl bg-white/[0.07] p-4">
                      <div className="text-xs font-bold uppercase tracking-[0.1em] text-white/35">{t.status}</div>
                      <span className={`mt-2 inline-flex rounded-full border px-2.5 py-1 text-xs font-black ${statusTone(payment.status)}`}>
                        {payment.status || '-'}
                      </span>
                    </div>
                    <div className="rounded-2xl bg-white/[0.07] p-4">
                      <div className="text-xs font-bold uppercase tracking-[0.1em] text-white/35">{t.channel}</div>
                      <div className="mt-2 font-black">{payment.channelCode || 'QRIS'}</div>
                    </div>
                    <div className="rounded-2xl bg-white/[0.07] p-4 sm:col-span-2">
                      <div className="text-xs font-bold uppercase tracking-[0.1em] text-white/35">{t.expiry}</div>
                      <div className="mt-2 font-semibold text-white/80">
                        {payment.expiryTime ? new Date(payment.expiryTime).toLocaleString('id-ID') : '-'}
                      </div>
                    </div>
                  </div>

                  {payment.qrString ? (
                    <div className="mt-5 rounded-[24px] bg-white p-5 text-center text-[#171717]">
                      <div className="mx-auto inline-flex rounded-2xl border border-black/[0.06] bg-white p-3">
                        <QRCodeSVG value={payment.qrString} size={220} level="M" includeMargin />
                      </div>
                      <div className="mt-3 text-sm font-black">QRIS Test</div>
                      <div className="mt-1 text-xs text-black/40">{formatRupiah(Number(payment.amount ?? numericAmount))}</div>
                    </div>
                  ) : null}
                </>
              ) : (
                <div className="mt-8 rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm leading-6 text-white/45">
                  {t.noPayment}
                </div>
              )}
            </section>

            <section className="rounded-[28px] border border-black/[0.07] bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center gap-2 font-black text-[#171717]">
                <TerminalSquare size={18} />
                {t.rawTitle}
              </div>
              <pre className="mt-4 max-h-[420px] overflow-auto rounded-2xl bg-[#10110f] p-4 text-xs leading-5 text-[#d7e2da]">
                {JSON.stringify(rawResponse ?? payment?.raw ?? {}, null, 2)}
              </pre>
            </section>
          </div>
        </div>

        <div className="mt-6 flex items-center gap-2 text-xs font-semibold text-black/40">
          <ShieldCheck size={14} />
          {t.docsNote}
        </div>
      </div>
    </main>
  );
}
