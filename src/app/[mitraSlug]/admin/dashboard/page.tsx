"use client";

import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  useParams,
  useRouter,
} from "next/navigation";

import {
  motion,
} from "framer-motion";

import type {
  LucideIcon,
} from "lucide-react";

import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Coffee,
  Gift,
  Package,
  Settings,
  Sofa,
  Store,
  Tag,
  TrendingDown,
  TrendingUp,
  Users,
  WalletCards,
} from "lucide-react";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  useLanguageStore,
} from "@/store/language.store";

type Locale =
  | "id"
  | "en";

type AdminRoute =
  | "sales"
  | "ledger"
  | "menu"
  | "addon"
  | "table"
  | "promos"
  | "branch"
  | "staff"
  | "loyalty"
  | "settings";

type DashboardStats = {
  targetOrderCount: number;
  activeOrdersCount: number;
  depleted: number;
  lowStock: number;
  activePromoCount: number;
};

type DashboardPayload = {
  success?: boolean;
  message?: string;
  data?: DashboardStats;
};

type SalesTrendRow = {
  period: string;
  revenue: number;
  orders: number;
};

type TopProduct = {
  productId: number;
  name: string;
  image?: string | null;
  quantity: number;
  revenue: number;
};

type PaymentMethodRow = {
  method: string;
  count: number;
  revenue: number;
};

type SalesAnalytics = {
  summary: {
    revenue: number;
    orders: number;
    averageOrder: number;
    discount: number;
    tax: number;
    service: number;
  };
  trend: SalesTrendRow[];
  topProducts: TopProduct[];
  paymentMethods: PaymentMethodRow[];
};

type SalesAnalyticsPayload = {
  success?: boolean;
  message?: string;
  data?: SalesAnalytics;
};

type AttentionItem = {
  id:
    | "queue"
    | "soldout"
    | "stock"
    | "promo";
  label: string;
  description: string;
  value: number;
  state: string;
  route: AdminRoute;
  icon: LucideIcon;
  priority:
    | 0
    | 1
    | 2;
};

const EMPTY_STATS: DashboardStats = {
  targetOrderCount:
    0,
  activeOrdersCount:
    0,
  depleted:
    0,
  lowStock:
    0,
  activePromoCount:
    0,
};

const EMPTY_SALES: SalesAnalytics = {
  summary: {
    revenue:
      0,
    orders:
      0,
    averageOrder:
      0,
    discount:
      0,
    tax:
      0,
    service:
      0,
  },
  trend:
    [],
  topProducts:
    [],
  paymentMethods:
    [],
};

const CHART_COLORS = {
  dark:
    "#171717",
  muted:
    "#a8aaa3",
  light:
    "#dedfd9",
  grid:
    "#ecece7",
};

const copy = {
  id: {
    eyebrow:
      "ADMIN CONTROL ROOM",

    heroTitle:
      "Kondisi outlet dalam satu pandangan.",

    heroBody:
      "Pantau order, antrean, ketersediaan menu, stok, dan promo aktif tanpa berpindah-pindah modul.",

    live:
      "Live operational data",

    ordersToday:
      "Order hari ini",

    ordersYesterday:
      "Kemarin",

    comparedYesterday:
      "dibanding kemarin",

    noComparison:
      "Belum ada pembanding",

    openSales:
      "Lihat penjualan",

    operationalStatus:
      "Status operasional",

    stable:
      "Terkendali",

    attention:
      "Perlu perhatian",

    issueCount:
      "indikator perlu diperiksa",

    queue:
      "Antrean aktif",

    queueDesc:
      "Order yang belum selesai diproses.",

    soldOut:
      "Menu habis",

    soldOutDesc:
      "Produk sedang tidak tersedia.",

    lowStock:
      "Stok menipis",

    lowStockDesc:
      "Bahan baku mencapai batas minimum.",

    promo:
      "Promo aktif",

    promoDesc:
      "Kampanye yang masih berjalan.",

    noIssue:
      "Tidak ada masalah",

    active:
      "Aktif",

    attentionRequired:
      "Perlu dicek",

    analytics:
      "Sales analytics",

    analyticsTitle:
      "Pergerakan penjualan bulan ini.",

    analyticsBody:
      "Omzet dan jumlah order selesai per hari berdasarkan transaksi yang tercatat di KALOO POS.",

    revenue:
      "Omzet",

    orders:
      "Order",

    monthRevenue:
      "Omzet bulan ini",

    averageOrder:
      "Rata-rata order",

    payment:
      "Payment mix",

    paymentTitle:
      "Komposisi pembayaran.",

    paymentBody:
      "Perbandingan transaksi selesai berdasarkan metode pembayaran.",

    noPayment:
      "Belum ada transaksi selesai pada periode ini.",

    topMenu:
      "Top menu",

    topMenuTitle:
      "Menu paling banyak terjual.",

    topMenuBody:
      "Peringkat berdasarkan jumlah item dari order yang sudah selesai.",

    noTopMenu:
      "Belum ada data produk terjual pada periode ini.",

    quantity:
      "Qty",

    operational:
      "Operational pulse",

    operationalTitle:
      "Apa yang perlu dilihat sekarang?",

    operationalBody:
      "Prioritas diurutkan dari kondisi yang paling membutuhkan perhatian.",

    allClear:
      "Semua terlihat terkendali.",

    allClearBody:
      "Tidak ada menu habis atau stok menipis yang terdeteksi saat ini.",

    viewModule:
      "Buka modul",

    workspace:
      "Workspace",

    workspaceTitle:
      "Akses cepat modul Admin.",

    workspaceBody:
      "Masuk langsung ke area pengelolaan yang paling sering digunakan.",

    modules: {
      sales: [
        "Penjualan",
        "Analitik performa order",
      ],

      ledger: [
        "Transaksi",
        "Riwayat dan detail order",
      ],

      menu: [
        "Katalog Menu",
        "Produk dan kategori",
      ],

      addon: [
        "Addon Menu",
        "Opsi tambahan produk",
      ],

      table: [
        "Daftar Meja",
        "QR, meja dan reservasi",
      ],

      promos: [
        "Promo & Event",
        "Diskon dan kampanye",
      ],

      branch: [
        "Cabang Outlet",
        "Kelola lokasi outlet",
      ],

      staff: [
        "Staf & QR Login",
        "Akun dan akses staf",
      ],

      loyalty: [
        "Loyalty & Points",
        "Program pelanggan",
      ],

      settings: [
        "Konfigurasi",
        "Pajak dan sistem",
      ],
    },

    loadFailed:
      "Data dashboard belum dapat dimuat.",

    retry:
      "Coba lagi",
  },

  en: {
    eyebrow:
      "ADMIN CONTROL ROOM",

    heroTitle:
      "Your outlet condition in one view.",

    heroBody:
      "Monitor orders, queues, menu availability, inventory, and active promotions without jumping between modules.",

    live:
      "Live operational data",

    ordersToday:
      "Orders today",

    ordersYesterday:
      "Yesterday",

    comparedYesterday:
      "vs yesterday",

    noComparison:
      "No comparison yet",

    openSales:
      "View sales",

    operationalStatus:
      "Operational status",

    stable:
      "Under control",

    attention:
      "Needs attention",

    issueCount:
      "indicators need review",

    queue:
      "Active queue",

    queueDesc:
      "Orders that are still being processed.",

    soldOut:
      "Sold out",

    soldOutDesc:
      "Products that are currently unavailable.",

    lowStock:
      "Low stock",

    lowStockDesc:
      "Materials that reached their minimum threshold.",

    promo:
      "Active promos",

    promoDesc:
      "Campaigns that are still running.",

    noIssue:
      "No issue",

    active:
      "Active",

    attentionRequired:
      "Needs review",

    analytics:
      "Sales analytics",

    analyticsTitle:
      "Sales movement this month.",

    analyticsBody:
      "Daily revenue and completed order volume based on transactions recorded in KALOO POS.",

    revenue:
      "Revenue",

    orders:
      "Orders",

    monthRevenue:
      "Revenue this month",

    averageOrder:
      "Average order",

    payment:
      "Payment mix",

    paymentTitle:
      "Payment composition.",

    paymentBody:
      "Comparison of completed transactions by payment method.",

    noPayment:
      "No completed transactions are available for this period.",

    topMenu:
      "Top menu",

    topMenuTitle:
      "Best-selling menu items.",

    topMenuBody:
      "Ranking based on item quantity from completed orders.",

    noTopMenu:
      "No sold product data is available for this period.",

    quantity:
      "Qty",

    operational:
      "Operational pulse",

    operationalTitle:
      "What needs attention now?",

    operationalBody:
      "Priorities are ordered by the conditions that need the most attention.",

    allClear:
      "Everything looks under control.",

    allClearBody:
      "No sold-out menu or low-stock material is currently detected.",

    viewModule:
      "Open module",

    workspace:
      "Workspace",

    workspaceTitle:
      "Quick access to Admin modules.",

    workspaceBody:
      "Jump directly into the management areas you use most often.",

    modules: {
      sales: [
        "Sales",
        "Order performance analytics",
      ],

      ledger: [
        "Transactions",
        "Order history and details",
      ],

      menu: [
        "Menu Catalog",
        "Products and categories",
      ],

      addon: [
        "Menu Add-ons",
        "Product extras",
      ],

      table: [
        "Tables",
        "QR, tables and reservations",
      ],

      promos: [
        "Promos & Events",
        "Discounts and campaigns",
      ],

      branch: [
        "Outlets",
        "Manage outlet locations",
      ],

      staff: [
        "Staff & QR Login",
        "Staff accounts and access",
      ],

      loyalty: [
        "Loyalty & Points",
        "Customer program",
      ],

      settings: [
        "Configuration",
        "Tax and system",
      ],
    },

    loadFailed:
      "Dashboard data could not be loaded.",

    retry:
      "Try again",
  },
} as const;

const MODULES:
  Array<{
    id:
      AdminRoute;
    icon:
      LucideIcon;
  }> = [
    {
      id:
        "sales",
      icon:
        BarChart3,
    },
    {
      id:
        "ledger",
      icon:
        BookOpen,
    },
    {
      id:
        "menu",
      icon:
        Coffee,
    },
    {
      id:
        "table",
      icon:
        Sofa,
    },
    {
      id:
        "promos",
      icon:
        Tag,
    },
    {
      id:
        "addon",
      icon:
        Package,
    },
    {
      id:
        "branch",
      icon:
        Store,
    },
    {
      id:
        "staff",
      icon:
        Users,
    },
    {
      id:
        "loyalty",
      icon:
        Gift,
    },
    {
      id:
        "settings",
      icon:
        Settings,
    },
  ];

function formatNumber(
  value:
    number,
  locale:
    Locale,
) {
  return value.toLocaleString(
    locale ===
      "id"
      ? "id-ID"
      : "en-US",
  );
}

function formatCurrency(
  value:
    number,
) {
  return new Intl.NumberFormat(
    "id-ID",
    {
      style:
        "currency",
      currency:
        "IDR",
      maximumFractionDigits:
        0,
    },
  ).format(
    value,
  );
}

function formatCompactCurrency(
  value:
    number,
) {
  if (
    value >=
    1_000_000_000
  ) {
    return `Rp${(
      value /
      1_000_000_000
    ).toFixed(
      1,
    )}M`;
  }

  if (
    value >=
    1_000_000
  ) {
    return `Rp${(
      value /
      1_000_000
    ).toFixed(
      1,
    )}jt`;
  }

  if (
    value >=
    1_000
  ) {
    return `Rp${Math.round(
      value /
        1_000,
    )}rb`;
  }

  return `Rp${Math.round(
    value,
  )}`;
}

function formatPeriodLabel(
  period:
    string,
  locale:
    Locale,
) {
  const date =
    new Date(
      `${period}T00:00:00`,
    );

  if (
    Number.isNaN(
      date.getTime(),
    )
  ) {
    return period;
  }

  return date.toLocaleDateString(
    locale ===
      "id"
      ? "id-ID"
      : "en-US",
    {
      day:
        "2-digit",
      month:
        "short",
    },
  );
}

function orderDelta(
  today:
    number,
  yesterday:
    number,
) {
  if (
    yesterday ===
    0
  ) {
    if (
      today ===
      0
    ) {
      return {
        value:
          0,
        available:
          false,
      };
    }

    return {
      value:
        100,
      available:
        true,
    };
  }

  return {
    value:
      ((today -
        yesterday) /
        yesterday) *
      100,
    available:
      true,
  };
}

function ChartTooltip({
  active,
  payload,
  label,
  locale,
}: {
  active?: boolean;
  payload?: Array<{
    dataKey?: string;
    value?: number;
    name?: string;
  }>;
  label?: string;
  locale: Locale;
}) {
  if (
    !active ||
    !payload?.length
  ) {
    return null;
  }

  return (
    <div className="rounded-2xl border border-black/10 bg-white px-4 py-3 shadow-xl">
      <p className="mb-2 text-[10px] font-black uppercase tracking-[0.12em] text-black/35">
        {label}
      </p>

      <div className="space-y-1.5">
        {payload.map(
          (
            item,
          ) => (
            <div
              key={
                String(
                  item.dataKey,
                )
              }
              className="flex items-center justify-between gap-5 text-[11px]"
            >
              <span className="font-semibold text-black/45">
                {
                  item.name
                }
              </span>

              <span className="font-black">
                {item.dataKey ===
                "revenue"
                  ? formatCurrency(
                      Number(
                        item.value ??
                          0,
                      ),
                    )
                  : formatNumber(
                      Number(
                        item.value ??
                          0,
                      ),
                      locale,
                    )}
              </span>
            </div>
          ),
        )}
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  const params =
    useParams<{
      mitraSlug:
        string;
    }>();

  const router =
    useRouter();

  const slug =
    String(
      params.mitraSlug ??
        "",
    );

  const locale =
    useLanguageStore(
      (
        state,
      ) =>
        state.locale,
    ) as Locale;

  const t =
    copy[locale];

  const [
    todayStats,
    setTodayStats,
  ] =
    useState<DashboardStats>(
      EMPTY_STATS,
    );

  const [
    yesterdayStats,
    setYesterdayStats,
  ] =
    useState<DashboardStats>(
      EMPTY_STATS,
    );

  const [
    salesAnalytics,
    setSalesAnalytics,
  ] =
    useState<SalesAnalytics>(
      EMPTY_SALES,
    );

  const [
    loading,
    setLoading,
  ] =
    useState(
      true,
    );

  const [
    error,
    setError,
  ] =
    useState(
      "",
    );

  const [
    refreshKey,
    setRefreshKey,
  ] =
    useState(
      0,
    );

  useEffect(() => {
    if (
      !slug
    ) {
      return;
    }

    const controller =
      new AbortController();

    async function loadDashboard() {
      setLoading(
        true,
      );

      setError(
        "",
      );

      const now =
        new Date();

      try {
        const [
          todayResponse,
          yesterdayResponse,
          analyticsResponse,
        ] =
          await Promise.all([
            fetch(
              `/api/pos/dashboard?slug=${encodeURIComponent(
                slug,
              )}&date=today`,
              {
                cache:
                  "no-store",
                credentials:
                  "include",
                signal:
                  controller.signal,
              },
            ),

            fetch(
              `/api/pos/dashboard?slug=${encodeURIComponent(
                slug,
              )}&date=yesterday`,
              {
                cache:
                  "no-store",
                credentials:
                  "include",
                signal:
                  controller.signal,
              },
            ),

            fetch(
              `/api/pos/sales-analytics?slug=${encodeURIComponent(
                slug,
              )}&granularity=day&year=${now.getFullYear()}&month=${now.getMonth() + 1}&branch=all`,
              {
                cache:
                  "no-store",
                credentials:
                  "include",
                signal:
                  controller.signal,
              },
            ),
          ]);

        const [
          todayResult,
          yesterdayResult,
          analyticsResult,
        ] =
          await Promise.all([
            todayResponse.json() as Promise<DashboardPayload>,
            yesterdayResponse.json() as Promise<DashboardPayload>,
            analyticsResponse.json() as Promise<SalesAnalyticsPayload>,
          ]);

        if (
          controller.signal.aborted
        ) {
          return;
        }

        if (
          !todayResponse.ok ||
          !todayResult.success ||
          !todayResult.data
        ) {
          throw new Error(
            todayResult.message ||
              t.loadFailed,
          );
        }

        if (
          !yesterdayResponse.ok ||
          !yesterdayResult.success ||
          !yesterdayResult.data
        ) {
          throw new Error(
            yesterdayResult.message ||
              t.loadFailed,
          );
        }

        if (
          !analyticsResponse.ok ||
          !analyticsResult.success ||
          !analyticsResult.data
        ) {
          throw new Error(
            analyticsResult.message ||
              t.loadFailed,
          );
        }

        setTodayStats(
          todayResult.data,
        );

        setYesterdayStats(
          yesterdayResult.data,
        );

        setSalesAnalytics(
          analyticsResult.data,
        );
      } catch (
        dashboardError
      ) {
        if (
          dashboardError instanceof
            DOMException &&
          dashboardError.name ===
            "AbortError"
        ) {
          return;
        }

        console.error(
          "[ADMIN_DASHBOARD_LOAD_ERROR]",
          dashboardError,
        );

        setError(
          dashboardError instanceof
            Error
            ? dashboardError.message
            : t.loadFailed,
        );
      } finally {
        if (
          !controller.signal.aborted
        ) {
          setLoading(
            false,
          );
        }
      }
    }

    void loadDashboard();

    return () => {
      controller.abort();
    };
  }, [
    refreshKey,
    slug,
    t.loadFailed,
  ]);

  const delta =
    orderDelta(
      todayStats.targetOrderCount,
      yesterdayStats.targetOrderCount,
    );

  const attentionCount =
    [
      todayStats.activeOrdersCount >
      0,
      todayStats.depleted >
      0,
      todayStats.lowStock >
      0,
    ].filter(
      Boolean,
    ).length;

  const operationalStable =
    todayStats.depleted ===
      0 &&
    todayStats.lowStock ===
      0;

  const trendData =
    useMemo(
      () =>
        salesAnalytics.trend.map(
          (
            row,
          ) => ({
            ...row,
            label:
              formatPeriodLabel(
                row.period,
                locale,
              ),
          }),
        ),
      [
        locale,
        salesAnalytics.trend,
      ],
    );

  const topProductData =
    useMemo(
      () =>
        salesAnalytics.topProducts
          .slice(
            0,
            5,
          )
          .map(
            (
              row,
            ) => ({
              name:
                row.name,
              quantity:
                row.quantity,
              revenue:
                row.revenue,
            }),
          ),
      [
        salesAnalytics.topProducts,
      ],
    );

  const paymentData =
    useMemo(
      () =>
        salesAnalytics.paymentMethods
          .filter(
            (
              row,
            ) =>
              row.count >
              0,
          )
          .map(
            (
              row,
            ) => ({
              ...row,
              label:
                row.method.toLowerCase() ===
                "qris"
                  ? "QRIS"
                  : row.method.toLowerCase() ===
                    "cash"
                    ? "Cash"
                    : row.method,
            }),
          ),
      [
        salesAnalytics.paymentMethods,
      ],
    );

  const attentionItems =
    useMemo<
      AttentionItem[]
    >(
      () => [
        {
          id:
            "soldout",
          label:
            t.soldOut,
          description:
            t.soldOutDesc,
          value:
            todayStats.depleted,
          state:
            todayStats.depleted >
            0
              ? t.attentionRequired
              : t.noIssue,
          route:
            "menu",
          icon:
            Coffee,
          priority:
            todayStats.depleted >
            0
              ? 2
              : 0,
        },

        {
          id:
            "stock",
          label:
            t.lowStock,
          description:
            t.lowStockDesc,
          value:
            todayStats.lowStock,
          state:
            todayStats.lowStock >
            0
              ? t.attentionRequired
              : t.noIssue,
          route:
            "menu",
          icon:
            Package,
          priority:
            todayStats.lowStock >
            0
              ? 2
              : 0,
        },

        {
          id:
            "queue",
          label:
            t.queue,
          description:
            t.queueDesc,
          value:
            todayStats.activeOrdersCount,
          state:
            todayStats.activeOrdersCount >
            0
              ? t.active
              : t.noIssue,
          route:
            "ledger",
          icon:
            Clock3,
          priority:
            todayStats.activeOrdersCount >
            0
              ? 1
              : 0,
        },

        {
          id:
            "promo",
          label:
            t.promo,
          description:
            t.promoDesc,
          value:
            todayStats.activePromoCount,
          state:
            todayStats.activePromoCount >
            0
              ? t.active
              : t.noIssue,
          route:
            "promos",
          icon:
            Tag,
          priority:
            0,
        },
      ].sort(
        (
          a,
          b,
        ) =>
          b.priority -
          a.priority,
      ),
    [
      t,
      todayStats.activeOrdersCount,
      todayStats.activePromoCount,
      todayStats.depleted,
      todayStats.lowStock,
    ],
  );

  const navigateTo =
    (
      route:
        AdminRoute,
    ) => {
      router.push(
        `/${slug}/admin/${route}`,
      );
    };

  return (
    <div className="space-y-5 lg:space-y-6">
      <section className="overflow-hidden rounded-[28px] bg-[#171717] text-white">
        <div className="grid min-h-[360px] lg:grid-cols-[1.25fr_0.75fr]">
          <div className="flex flex-col justify-between p-6 sm:p-8 lg:p-10">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-white/12 bg-white/[0.06] px-3 py-2 text-[9px] font-black uppercase tracking-[0.18em] text-white/48">
                  {
                    t.eyebrow
                  }
                </span>

                <span className="inline-flex items-center gap-2 rounded-full border border-white/12 px-3 py-2 text-[9px] font-bold uppercase tracking-[0.14em] text-white/32">
                  <span className="size-1.5 rounded-full bg-[#7ca083]" />

                  {
                    t.live
                  }
                </span>
              </div>

              <h2 className="mt-8 max-w-4xl text-4xl font-semibold leading-[0.94] tracking-[-0.05em] sm:text-5xl xl:text-6xl">
                {
                  t.heroTitle
                }
              </h2>

              <p className="mt-5 max-w-2xl text-sm leading-7 text-white/46 sm:text-[15px]">
                {
                  t.heroBody
                }
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                navigateTo(
                  "sales",
                )
              }
              className="mt-10 inline-flex min-h-12 w-fit items-center gap-2 rounded-full bg-white px-5 text-[12px] font-black text-black transition hover:bg-[#ededE8]"
            >
              {
                t.openSales
              }

              <ArrowRight
                size={
                  14
                }
              />
            </button>
          </div>

          <div className="grid border-t border-white/10 lg:border-l lg:border-t-0">
            <div className="flex flex-col justify-between border-b border-white/10 p-6 sm:p-8">
              <p className="text-[10px] font-black uppercase tracking-[0.16em] text-white/30">
                {
                  t.ordersToday
                }
              </p>

              <div className="mt-8">
                {loading ? (
                  <div className="h-20 w-40 animate-pulse rounded-2xl bg-white/8" />
                ) : (
                  <p className="text-[72px] font-semibold leading-none tracking-[-0.07em] sm:text-[84px]">
                    {
                      formatNumber(
                        todayStats.targetOrderCount,
                        locale,
                      )
                    }
                  </p>
                )}

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <span className="text-[11px] font-semibold text-white/34">
                    {
                      t.ordersYesterday
                    }{" "}
                    ·{" "}
                    {
                      formatNumber(
                        yesterdayStats.targetOrderCount,
                        locale,
                      )
                    }
                  </span>

                  {delta.available ? (
                    <span
                      className={[
                        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[10px] font-black",
                        delta.value >=
                        0
                          ? "bg-[#dce8df] text-[#294332]"
                          : "bg-[#f2dfdd] text-[#64352f]",
                      ].join(
                        " ",
                      )}
                    >
                      {delta.value >=
                      0 ? (
                        <TrendingUp
                          size={
                            12
                          }
                        />
                      ) : (
                        <TrendingDown
                          size={
                            12
                          }
                        />
                      )}

                      {Math.abs(
                        delta.value,
                      ).toFixed(
                        0,
                      )}
                      %

                      <span className="font-bold opacity-60">
                        {
                          t.comparedYesterday
                        }
                      </span>
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold text-white/28">
                      {
                        t.noComparison
                      }
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-[1fr_auto] items-center gap-4 p-6 sm:p-8">
              <div>
                <p className="text-[9px] font-black uppercase tracking-[0.16em] text-white/30">
                  {
                    t.operationalStatus
                  }
                </p>

                <p className="mt-2 text-lg font-black">
                  {operationalStable
                    ? t.stable
                    : t.attention}
                </p>

                <p className="mt-1 text-[11px] leading-5 text-white/38">
                  {
                    attentionCount
                  }{" "}
                  {
                    t.issueCount
                  }
                </p>
              </div>

              <div
                className={[
                  "flex size-14 items-center justify-center rounded-full",
                  operationalStable
                    ? "bg-[#dce8df] text-[#294332]"
                    : "bg-[#f2dfdd] text-[#64352f]",
                ].join(
                  " ",
                )}
              >
                {operationalStable ? (
                  <CheckCircle2
                    size={
                      22
                    }
                  />
                ) : (
                  <Clock3
                    size={
                      22
                    }
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <MetricCard
          label={
            t.queue
          }
          value={
            todayStats.activeOrdersCount
          }
          description={
            t.queueDesc
          }
          icon={
            Clock3
          }
          loading={
            loading
          }
          locale={
            locale
          }
          onClick={() =>
            navigateTo(
              "ledger",
            )
          }
        />

        <MetricCard
          label={
            t.soldOut
          }
          value={
            todayStats.depleted
          }
          description={
            t.soldOutDesc
          }
          icon={
            Coffee
          }
          loading={
            loading
          }
          locale={
            locale
          }
          onClick={() =>
            navigateTo(
              "menu",
            )
          }
          attention={
            todayStats.depleted >
            0
          }
        />

        <MetricCard
          label={
            t.lowStock
          }
          value={
            todayStats.lowStock
          }
          description={
            t.lowStockDesc
          }
          icon={
            Package
          }
          loading={
            loading
          }
          locale={
            locale
          }
          onClick={() =>
            navigateTo(
              "menu",
            )
          }
          attention={
            todayStats.lowStock >
            0
          }
        />

        <MetricCard
          label={
            t.promo
          }
          value={
            todayStats.activePromoCount
          }
          description={
            t.promoDesc
          }
          icon={
            Tag
          }
          loading={
            loading
          }
          locale={
            locale
          }
          onClick={() =>
            navigateTo(
              "promos",
            )
          }
        />
      </section>

      {/* =========================================================
          ANALYTICS CHARTS
          ========================================================= */}
      <section className="grid gap-5 xl:grid-cols-[1.45fr_0.55fr]">
        <div className="rounded-[26px] border border-black/[0.07] bg-white p-5 sm:p-6">
          <div className="flex flex-col gap-5 border-b border-black/[0.07] pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[9px] font-black uppercase tracking-[0.18em] text-black/28">
                {
                  t.analytics
                }
              </p>

              <h3 className="mt-2 text-2xl font-semibold tracking-[-0.035em]">
                {
                  t.analyticsTitle
                }
              </h3>

              <p className="mt-2 max-w-2xl text-[12px] leading-5 text-black/38">
                {
                  t.analyticsBody
                }
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:min-w-[290px]">
              <div className="rounded-2xl bg-[#f3f3ef] p-3.5">
                <p className="text-[8px] font-black uppercase tracking-[0.12em] text-black/28">
                  {
                    t.monthRevenue
                  }
                </p>

                <p className="mt-2 text-base font-black tracking-[-0.02em]">
                  {loading
                    ? "—"
                    : formatCompactCurrency(
                        salesAnalytics.summary.revenue,
                      )}
                </p>
              </div>

              <div className="rounded-2xl bg-[#f3f3ef] p-3.5">
                <p className="text-[8px] font-black uppercase tracking-[0.12em] text-black/28">
                  {
                    t.averageOrder
                  }
                </p>

                <p className="mt-2 text-base font-black tracking-[-0.02em]">
                  {loading
                    ? "—"
                    : formatCompactCurrency(
                        salesAnalytics.summary.averageOrder,
                      )}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 h-[330px] w-full">
            {loading ? (
              <div className="h-full animate-pulse rounded-[22px] bg-[#f3f3ef]" />
            ) : trendData.length ===
              0 ? (
              <div className="flex h-full items-center justify-center rounded-[22px] bg-[#f7f7f4] text-sm text-black/35">
                {
                  t.loadFailed
                }
              </div>
            ) : (
              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <ComposedChart
                  data={
                    trendData
                  }
                  margin={{
                    top:
                      10,
                    right:
                      4,
                    bottom:
                      0,
                    left:
                      -16,
                  }}
                >
                  <CartesianGrid
                    stroke={
                      CHART_COLORS.grid
                    }
                    vertical={
                      false
                    }
                  />

                  <XAxis
                    dataKey="label"
                    axisLine={
                      false
                    }
                    tickLine={
                      false
                    }
                    minTickGap={
                      24
                    }
                    tick={{
                      fontSize:
                        10,
                      fill:
                        "#777872",
                    }}
                  />

                  <YAxis
                    yAxisId="revenue"
                    axisLine={
                      false
                    }
                    tickLine={
                      false
                    }
                    tick={{
                      fontSize:
                        10,
                      fill:
                        "#777872",
                    }}
                    tickFormatter={
                      formatCompactCurrency
                    }
                  />

                  <YAxis
                    yAxisId="orders"
                    orientation="right"
                    axisLine={
                      false
                    }
                    tickLine={
                      false
                    }
                    width={
                      28
                    }
                    tick={{
                      fontSize:
                        10,
                      fill:
                        "#9a9b95",
                    }}
                  />

                  <Tooltip
                    content={
                      <ChartTooltip
                        locale={
                          locale
                        }
                      />
                    }
                  />

                  <Bar
                    yAxisId="orders"
                    dataKey="orders"
                    name={
                      t.orders
                    }
                    fill={
                      CHART_COLORS.light
                    }
                    radius={[
                      6,
                      6,
                      0,
                      0,
                    ]}
                    maxBarSize={
                      26
                    }
                  />

                  <Line
                    yAxisId="revenue"
                    type="monotone"
                    dataKey="revenue"
                    name={
                      t.revenue
                    }
                    stroke={
                      CHART_COLORS.dark
                    }
                    strokeWidth={
                      2.4
                    }
                    dot={
                      false
                    }
                    activeDot={{
                      r:
                        4,
                      fill:
                        CHART_COLORS.dark,
                    }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="mt-2 flex items-center gap-5 text-[10px] font-bold text-black/38">
            <span className="inline-flex items-center gap-2">
              <span className="h-0.5 w-5 bg-[#171717]" />
              {
                t.revenue
              }
            </span>

            <span className="inline-flex items-center gap-2">
              <span className="size-2.5 rounded-sm bg-[#dedfd9]" />
              {
                t.orders
              }
            </span>
          </div>
        </div>

        <div className="rounded-[26px] border border-black/[0.07] bg-white p-5 sm:p-6">
          <div className="border-b border-black/[0.07] pb-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[9px] font-black uppercase tracking-[0.18em] text-black/28">
                  {
                    t.payment
                  }
                </p>

                <h3 className="mt-2 text-2xl font-semibold tracking-[-0.035em]">
                  {
                    t.paymentTitle
                  }
                </h3>
              </div>

              <span className="flex size-10 items-center justify-center rounded-[14px] bg-[#f0f0ec] text-black/48">
                <WalletCards
                  size={
                    16
                  }
                />
              </span>
            </div>

            <p className="mt-2 text-[12px] leading-5 text-black/38">
              {
                t.paymentBody
              }
            </p>
          </div>

          <div className="mt-5">
            {loading ? (
              <div className="h-[240px] animate-pulse rounded-[22px] bg-[#f3f3ef]" />
            ) : paymentData.length ===
              0 ? (
              <div className="flex h-[240px] items-center justify-center rounded-[22px] bg-[#f7f7f4] px-6 text-center text-sm text-black/35">
                {
                  t.noPayment
                }
              </div>
            ) : (
              <>
                <div className="h-[220px]">
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                  >
                    <PieChart>
                      <Pie
                        data={
                          paymentData
                        }
                        dataKey="count"
                        nameKey="label"
                        innerRadius={
                          58
                        }
                        outerRadius={
                          86
                        }
                        paddingAngle={
                          3
                        }
                        stroke="none"
                      >
                        {paymentData.map(
                          (
                            row,
                            index,
                          ) => (
                            <Cell
                              key={`${row.method}-${index}`}
                              fill={
                                index ===
                                0
                                  ? CHART_COLORS.dark
                                  : CHART_COLORS.muted
                              }
                            />
                          ),
                        )}
                      </Pie>

                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="space-y-2">
                  {paymentData.map(
                    (
                      row,
                      index,
                    ) => (
                      <div
                        key={
                          row.method
                        }
                        className="grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-2xl bg-[#f7f7f4] px-3 py-2.5"
                      >
                        <span
                          className="size-2.5 rounded-full"
                          style={{
                            backgroundColor:
                              index ===
                              0
                                ? CHART_COLORS.dark
                                : CHART_COLORS.muted,
                          }}
                        />

                        <div>
                          <p className="text-[11px] font-black">
                            {
                              row.label
                            }
                          </p>

                          <p className="mt-0.5 text-[9px] text-black/34">
                            {
                              formatCompactCurrency(
                                row.revenue,
                              )
                            }
                          </p>
                        </div>

                        <span className="text-sm font-black">
                          {
                            formatNumber(
                              row.count,
                              locale,
                            )
                          }
                        </span>
                      </div>
                    ),
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <div className="rounded-[26px] border border-black/[0.07] bg-white p-5 sm:p-6">
          <div className="border-b border-black/[0.07] pb-5">
            <p className="text-[9px] font-black uppercase tracking-[0.18em] text-black/28">
              {
                t.topMenu
              }
            </p>

            <h3 className="mt-2 text-2xl font-semibold tracking-[-0.035em]">
              {
                t.topMenuTitle
              }
            </h3>

            <p className="mt-2 text-[12px] leading-5 text-black/38">
              {
                t.topMenuBody
              }
            </p>
          </div>

          <div className="mt-5 h-[300px]">
            {loading ? (
              <div className="h-full animate-pulse rounded-[22px] bg-[#f3f3ef]" />
            ) : topProductData.length ===
              0 ? (
              <div className="flex h-full items-center justify-center rounded-[22px] bg-[#f7f7f4] px-6 text-center text-sm text-black/35">
                {
                  t.noTopMenu
                }
              </div>
            ) : (
              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <BarChart
                  data={
                    topProductData
                  }
                  layout="vertical"
                  margin={{
                    top:
                      4,
                    right:
                      10,
                    bottom:
                      4,
                    left:
                      18,
                  }}
                >
                  <CartesianGrid
                    stroke={
                      CHART_COLORS.grid
                    }
                    horizontal={
                      false
                    }
                  />

                  <XAxis
                    type="number"
                    axisLine={
                      false
                    }
                    tickLine={
                      false
                    }
                    tick={{
                      fontSize:
                        10,
                      fill:
                        "#777872",
                    }}
                  />

                  <YAxis
                    type="category"
                    dataKey="name"
                    width={
                      92
                    }
                    axisLine={
                      false
                    }
                    tickLine={
                      false
                    }
                    tick={{
                      fontSize:
                        10,
                      fill:
                        "#555650",
                    }}
                  />

                  <Tooltip
                    formatter={(
                      value,
                    ) => [
                      `${formatNumber(
                        Number(
                          value ??
                            0,
                        ),
                        locale,
                      )} ${t.quantity}`,
                      t.topMenu,
                    ]}
                  />

                  <Bar
                    dataKey="quantity"
                    fill={
                      CHART_COLORS.dark
                    }
                    radius={[
                      0,
                      8,
                      8,
                      0,
                    ]}
                    maxBarSize={
                      26
                    }
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-[26px] border border-black/[0.07] bg-white p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4 border-b border-black/[0.07] pb-5">
            <div>
              <p className="text-[9px] font-black uppercase tracking-[0.18em] text-black/28">
                {
                  t.operational
                }
              </p>

              <h3 className="mt-2 text-2xl font-semibold tracking-[-0.035em]">
                {
                  t.operationalTitle
                }
              </h3>

              <p className="mt-2 max-w-lg text-[12px] leading-5 text-black/38">
                {
                  t.operationalBody
                }
              </p>
            </div>
          </div>

          {error ? (
            <div className="mt-5 rounded-[20px] border border-red-200 bg-red-50 p-5">
              <p className="text-sm font-black text-red-700">
                {
                  t.loadFailed
                }
              </p>

              <p className="mt-2 text-[11px] leading-5 text-red-600/70">
                {
                  error
                }
              </p>

              <button
                type="button"
                onClick={() =>
                  setRefreshKey(
                    (
                      value,
                    ) =>
                      value +
                      1,
                  )
                }
                className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-full bg-red-600 px-4 text-[11px] font-black text-white"
              >
                {
                  t.retry
                }

                <ArrowRight
                  size={
                    13
                  }
                />
              </button>
            </div>
          ) : (
            <div className="mt-4 space-y-2">
              {attentionItems.map(
                (
                  item,
                  index,
                ) => (
                  <AttentionRow
                    key={
                      item.id
                    }
                    item={
                      item
                    }
                    index={
                      index
                    }
                    loading={
                      loading
                    }
                    locale={
                      locale
                    }
                    actionLabel={
                      t.viewModule
                    }
                    onClick={() =>
                      navigateTo(
                        item.route,
                      )
                    }
                  />
                ),
              )}
            </div>
          )}

          {!loading &&
            !error &&
            operationalStable && (
              <div className="mt-4 flex items-start gap-3 rounded-[20px] bg-[#eef3ef] p-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-[#35503e]">
                  <CheckCircle2
                    size={
                      16
                    }
                  />
                </span>

                <div>
                  <p className="text-[12px] font-black text-[#2f4637]">
                    {
                      t.allClear
                    }
                  </p>

                  <p className="mt-1 text-[11px] leading-5 text-[#52645a]">
                    {
                      t.allClearBody
                    }
                  </p>
                </div>
              </div>
            )}
        </div>
      </section>

      <section className="rounded-[26px] border border-black/[0.07] bg-[#f0f0ec] p-5 sm:p-6">
        <div className="flex items-end justify-between gap-4 border-b border-black/[0.07] pb-5">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.18em] text-black/28">
              {
                t.workspace
              }
            </p>

            <h3 className="mt-2 text-2xl font-semibold tracking-[-0.035em]">
              {
                t.workspaceTitle
              }
            </h3>

            <p className="mt-2 max-w-lg text-[12px] leading-5 text-black/38">
              {
                t.workspaceBody
              }
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {MODULES.map(
            (
              module,
            ) => {
              const Icon =
                module.icon;

              const [
                label,
                description,
              ] =
                t.modules[
                  module.id
                ];

              return (
                <motion.button
                  key={
                    module.id
                  }
                  type="button"
                  whileHover={{
                    y:
                      -2,
                  }}
                  onClick={() =>
                    navigateTo(
                      module.id,
                    )
                  }
                  className="group grid min-h-[94px] grid-cols-[42px_1fr_auto] items-center gap-3 rounded-[20px] border border-black/[0.07] bg-white p-3 text-left transition hover:border-black/15 hover:shadow-[0_12px_30px_rgba(0,0,0,0.045)]"
                >
                  <span className="flex size-10 items-center justify-center rounded-[14px] bg-[#efefeb] text-black/48 transition group-hover:bg-[#171717] group-hover:text-white">
                    <Icon
                      size={
                        16
                      }
                    />
                  </span>

                  <span className="min-w-0">
                    <span className="block truncate text-[12px] font-black">
                      {
                        label
                      }
                    </span>

                    <span className="mt-1 block truncate text-[10px] text-black/34">
                      {
                        description
                      }
                    </span>
                  </span>

                  <ChevronRight
                    size={
                      14
                    }
                    className="text-black/20 transition group-hover:translate-x-0.5 group-hover:text-black/55"
                  />
                </motion.button>
              );
            },
          )}
        </div>
      </section>
    </div>
  );
}

function MetricCard({
  label,
  value,
  description,
  icon:
    Icon,
  loading,
  locale,
  onClick,
  attention =
    false,
}: {
  label:
    string;
  value:
    number;
  description:
    string;
  icon:
    LucideIcon;
  loading:
    boolean;
  locale:
    Locale;
  onClick:
    () => void;
  attention?:
    boolean;
}) {
  return (
    <button
      type="button"
      onClick={
        onClick
      }
      className={[
        "group rounded-[24px] border p-4 text-left transition sm:p-5",
        attention
          ? "border-[#ead8d5] bg-[#f7eeec]"
          : "border-black/[0.07] bg-white hover:border-black/15",
      ].join(
        " ",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className={[
            "flex size-10 items-center justify-center rounded-[14px]",
            attention
              ? "bg-white text-[#6c423c]"
              : "bg-[#efefeb] text-black/48",
          ].join(
            " ",
          )}
        >
          <Icon
            size={
              16
            }
          />
        </span>

        <ArrowUpRight
          size={
            14
          }
          className="text-black/20 transition group-hover:text-black/55"
        />
      </div>

      <div className="mt-6">
        {loading ? (
          <div className="h-9 w-16 animate-pulse rounded-lg bg-black/[0.06]" />
        ) : (
          <p className="text-3xl font-semibold tracking-[-0.05em]">
            {
              formatNumber(
                value,
                locale,
              )
            }
          </p>
        )}

        <p className="mt-2 text-[11px] font-black">
          {
            label
          }
        </p>

        <p className="mt-1 hidden text-[10px] leading-4 text-black/34 sm:block">
          {
            description
          }
        </p>
      </div>
    </button>
  );
}

function AttentionRow({
  item,
  index,
  loading,
  locale,
  actionLabel,
  onClick,
}: {
  item:
    AttentionItem;
  index:
    number;
  loading:
    boolean;
  locale:
    Locale;
  actionLabel:
    string;
  onClick:
    () => void;
}) {
  const Icon =
    item.icon;

  return (
    <motion.button
      type="button"
      initial={{
        opacity:
          0,
        y:
          8,
      }}
      animate={{
        opacity:
          1,
        y:
          0,
      }}
      transition={{
        delay:
          index *
          0.04,
      }}
      onClick={
        onClick
      }
      className="group grid w-full grid-cols-[42px_1fr_auto] items-center gap-3 rounded-[18px] border border-black/[0.07] bg-[#fafaf8] p-3 text-left transition hover:border-black/14 hover:bg-white"
    >
      <span
        className={[
          "flex size-10 items-center justify-center rounded-[14px]",
          item.priority ===
          2
            ? "bg-[#f2dfdd] text-[#693b35]"
            : item.priority ===
              1
              ? "bg-[#eee8d9] text-[#5f5132]"
              : "bg-[#ecece8] text-black/46",
        ].join(
          " ",
        )}
      >
        <Icon
          size={
            16
          }
        />
      </span>

      <span className="min-w-0">
        <span className="flex items-center gap-2">
          <span className="truncate text-[12px] font-black">
            {
              item.label
            }
          </span>

          <span
            className={[
              "rounded-full px-2 py-1 text-[8px] font-black uppercase tracking-[0.08em]",
              item.priority ===
              2
                ? "bg-[#f2dfdd] text-[#693b35]"
                : item.priority ===
                  1
                  ? "bg-[#eee8d9] text-[#5f5132]"
                  : "bg-[#efefeb] text-black/36",
            ].join(
              " ",
            )}
          >
            {
              item.state
            }
          </span>
        </span>

        <span className="mt-1 block truncate text-[10px] text-black/34">
          {
            item.description
          }
        </span>
      </span>

      <span className="flex items-center gap-3">
        {loading ? (
          <span className="h-7 w-8 animate-pulse rounded-lg bg-black/[0.06]" />
        ) : (
          <span className="text-lg font-black">
            {
              formatNumber(
                item.value,
                locale,
              )
            }
          </span>
        )}

        <span className="hidden min-h-8 items-center gap-1 rounded-full border border-black/[0.08] bg-white px-3 text-[9px] font-black text-black/40 transition group-hover:text-black sm:inline-flex">
          {
            actionLabel
          }

          <ChevronRight
            size={
              11
            }
          />
        </span>
      </span>
    </motion.button>
  );
}
