"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock3,
  Download,
  ImageIcon,
  Landmark,
  ReceiptText,
  RefreshCw,
  Store,
  Table2,
  UsersRound,
  Utensils,
  XCircle,
} from "lucide-react";

import { Toast } from "@/utils/toast";

type Locale = "id" | "en";

type StatusData = {
  merchant: {
    name: string;
    address: string;
    logo: string;
  };
  readiness: {
    businessProfile: boolean;
    branding: boolean;
    finance: boolean;
    settlement: boolean;
    outletHours: boolean;
  };
  counters: {
    branches: number;
    staff: number;
    products: number;
    tables: number;
  };
  outletHours: {
    configured: number;
    missing: number;
    total: number;
  };
  warnings: string[];
  recentActivities: Array<{
    id: number | string;
    type: string;
    description: string;
    branchId?: number | null;
    createdAt?: string | null;
    userName?: string | null;
  }>;
  snapshot: Record<string, unknown>;
};

const copy = {
  id: {
    title: "Status Mitra",
    desc: "Ringkasan kelengkapan konfigurasi yang dimiliki mitra ini. Tidak ada pengaturan server atau platform di halaman ini.",
    refresh: "Perbarui",
    export: "Unduh ringkasan",
    readiness: "Kelengkapan konfigurasi mitra",
    activity: "Aktivitas konfigurasi terbaru",
    noActivity: "Belum ada aktivitas konfigurasi mitra yang tercatat.",
    warnings: "Perlu dilengkapi",
    noWarnings: "Konfigurasi utama mitra sudah lengkap.",
    ready: "Lengkap",
    missing: "Belum lengkap",
    branches: "Outlet",
    staff: "Staf",
    products: "Menu",
    tables: "Meja",
    profile: "Profil bisnis",
    branding: "Logo & branding",
    finance: "Pajak & service",
    settlement: "Rekening payout",
    outletHours: "Jam operasional outlet",
    configuredHours: "outlet sudah memiliki jam operasional",
  },
  en: {
    title: "Merchant Status",
    desc: "A summary of configuration owned by this merchant. Server and platform settings are intentionally excluded.",
    refresh: "Refresh",
    export: "Download summary",
    readiness: "Merchant configuration completeness",
    activity: "Recent configuration activity",
    noActivity: "No merchant configuration activity has been recorded yet.",
    warnings: "Needs attention",
    noWarnings: "The merchant's core configuration is complete.",
    ready: "Complete",
    missing: "Incomplete",
    branches: "Outlets",
    staff: "Staff",
    products: "Menu",
    tables: "Tables",
    profile: "Business profile",
    branding: "Logo & branding",
    finance: "Tax & service",
    settlement: "Payout account",
    outletHours: "Outlet operating hours",
    configuredHours: "outlets have operating hours configured",
  },
} as const;

function fmtDate(value: unknown, locale: Locale) {
  if (!value) return "—";
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default function ConfigurationSystemPanel({
  slug,
  locale,
}: {
  slug: string;
  locale: Locale;
}) {
  const t = copy[locale];
  const [data, setData] = useState<StatusData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    try {
      const response = await fetch(
        `/api/pos/configuration?slug=${encodeURIComponent(slug)}`,
        { cache: "no-store", credentials: "include" },
      );
      const result = await response.json();
      if (!response.ok || !result?.success) {
        throw new Error(result?.message || "Merchant configuration status failed to load");
      }
      setData(result.data);
    } catch (error) {
      Toast.fire({
        icon: "error",
        title: error instanceof Error ? error.message : "Merchant configuration status failed to load",
      });
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  const completion = useMemo(() => {
    if (!data) return 0;
    const values = Object.values(data.readiness);
    return Math.round((values.filter(Boolean).length / values.length) * 100);
  }, [data]);

  const downloadSnapshot = () => {
    if (!data) return;
    const payload = {
      exportedAt: new Date().toISOString(),
      merchantSlug: slug,
      merchant: data.merchant,
      readiness: data.readiness,
      counters: data.counters,
      outletHours: data.outletHours,
      warnings: data.warnings,
      configuration: data.snapshot,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `kaloo-mitra-${slug}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const checks = data
    ? [
        { label: t.profile, ok: data.readiness.businessProfile, icon: Building2 },
        { label: t.branding, ok: data.readiness.branding, icon: ImageIcon },
        { label: t.finance, ok: data.readiness.finance, icon: ReceiptText },
        { label: t.settlement, ok: data.readiness.settlement, icon: Landmark },
        { label: t.outletHours, ok: data.readiness.outletHours, icon: Clock3 },
      ]
    : [];

  return (
    <div className="space-y-5">
      <section className="overflow-hidden rounded-[28px] border border-[#dedbd1] bg-white shadow-sm">
        <div className="grid lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="p-6 sm:p-7">
            <p className="text-[11px] font-black uppercase tracking-[0.16em] text-black/30">Merchant Configuration</p>
            <h2 className="mt-2 text-[28px] font-black tracking-[-0.04em] text-[#17221b] sm:text-[32px]">{t.title}</h2>
            <p className="mt-2 max-w-2xl text-[14px] leading-6 text-black/45">{t.desc}</p>
          </div>
          <div className="flex flex-wrap gap-2 border-t border-[#dedbd1] bg-[#f7f6f2] p-5 lg:border-l lg:border-t-0">
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#dedbd1] bg-white px-4 text-[13px] font-black text-[#17221b] disabled:opacity-50"
            >
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
              {t.refresh}
            </button>
            <button
              type="button"
              onClick={downloadSnapshot}
              disabled={!data}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#17221b] px-4 text-[13px] font-black text-white disabled:opacity-50"
            >
              <Download size={15} />
              {t.export}
            </button>
          </div>
        </div>

        <div className="border-t border-[#dedbd1] bg-[#17221b] p-6 sm:p-7 grid gap-3 lg:grid-cols-[210px_1fr]">
          <div className="rounded-2xl bg-white/[0.07] p-5">
            <p className="text-[11px] font-black uppercase tracking-[0.14em] text-white/40">
              {locale === "id" ? "Kelengkapan" : "Completeness"}
            </p>
            <p className="mt-3 text-[44px] font-black tracking-[-0.06em]">{completion}%</p>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-white" style={{ width: `${completion}%` }} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            {[
              [t.branches, data?.counters.branches ?? 0, Store],
              [t.staff, data?.counters.staff ?? 0, UsersRound],
              [t.products, data?.counters.products ?? 0, Utensils],
              [t.tables, data?.counters.tables ?? 0, Table2],
            ].map(([label, value, Icon]) => {
              const IconComponent = Icon as typeof Store;
              return (
                <div key={String(label)} className="rounded-2xl bg-white/[0.07] p-4">
                  <IconComponent size={16} className="text-white/45" />
                  <p className="mt-4 text-[26px] font-black tracking-[-0.04em]">{String(value)}</p>
                  <p className="mt-1 text-[12px] font-bold text-white/45">{String(label)}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="rounded-[26px] border border-black/[0.07] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#eff2ec] text-[#405247]">
            <Store size={18} />
          </span>
          <div>
            <h3 className="text-[18px] font-black text-[#17221b]">{t.readiness}</h3>
            <p className="mt-0.5 text-[13px] text-black/40">
              {data
                ? `${data.outletHours.configured}/${data.outletHours.total} ${t.configuredHours}`
                : "—"}
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          {checks.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="rounded-2xl border border-black/[0.06] bg-[#fafaf7] p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-white shadow-sm">
                    <Icon size={17} />
                  </span>
                  {item.ok ? (
                    <CheckCircle2 size={18} className="text-emerald-600" />
                  ) : (
                    <XCircle size={18} className="text-amber-600" />
                  )}
                </div>
                <p className="mt-4 text-[14px] font-black text-[#17221b]">{item.label}</p>
                <p className={`mt-1 text-[11px] font-black uppercase tracking-[0.08em] ${item.ok ? "text-emerald-700" : "text-amber-700"}`}>
                  {item.ok ? t.ready : t.missing}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[.8fr_1.2fr]">
        <section className="rounded-[26px] border border-black/[0.07] bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-amber-700">
              <AlertTriangle size={18} />
            </span>
            <h3 className="text-[18px] font-black text-[#17221b]">{t.warnings}</h3>
          </div>
          <div className="mt-4 space-y-2">
            {loading ? (
              <div className="h-20 animate-pulse rounded-2xl bg-black/[0.04]" />
            ) : data?.warnings.length ? (
              data.warnings.map((warning) => (
                <div key={warning} className="rounded-xl bg-amber-50 px-3.5 py-3 text-[13px] font-semibold leading-5 text-amber-900/80">
                  {warning}
                </div>
              ))
            ) : (
              <div className="rounded-xl bg-emerald-50 px-3.5 py-3 text-[13px] font-bold text-emerald-700">
                {t.noWarnings}
              </div>
            )}
          </div>
        </section>

        <section className="overflow-hidden rounded-[26px] border border-black/[0.07] bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-black/[0.06] px-5 py-5 sm:px-6">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#eff2ec] text-[#405247]">
              <Activity size={18} />
            </span>
            <h3 className="text-[18px] font-black text-[#17221b]">{t.activity}</h3>
          </div>
          <div className="divide-y divide-black/[0.05]">
            {data?.recentActivities?.length ? (
              data.recentActivities.map((item) => (
                <div key={String(item.id)} className="px-5 py-4 sm:px-6">
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                    <div>
                      <p className="text-[13px] font-bold leading-5 text-[#17221b]">{item.description}</p>
                      <p className="mt-1 text-[11px] text-black/35">
                        {item.userName || "Owner"} · {item.type}
                      </p>
                    </div>
                    <p className="shrink-0 text-[11px] font-semibold text-black/35">{fmtDate(item.createdAt, locale)}</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="px-5 py-8 text-center text-[13px] text-black/35 sm:px-6">{t.noActivity}</div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
