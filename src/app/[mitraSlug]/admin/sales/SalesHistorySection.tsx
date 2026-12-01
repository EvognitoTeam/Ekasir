"use client";

import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Building2,
  CalendarRange,
  Check,
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  ReceiptText,
  RefreshCw,
  Scale,
  Store,
  TrendingUp,
} from "lucide-react";

import {
  useLanguageStore,
} from "@/store/language.store";

type Locale = "id" | "en";
type PeriodPreset = "today" | "7d" | "30d" | "month" | "custom";
type ExportType = "xlsx" | "csv" | "pdf";

type SalesHistoryData = {
  scope: "all" | "main" | number;
  range: {
    start: string;
    end: string;
  };
  branches: Array<{
    id: number;
    name: string;
    slug: string;
  }>;
  summary: {
    revenue: number;
    orders: number;
    averageOrder: number;
    discount: number;
    tax: number;
    service: number;
  };
  comparison: null | {
    range: {
      start: string;
      end: string;
    };
    summary: {
      revenue: number;
      orders: number;
      averageOrder: number;
      discount: number;
      tax: number;
      service: number;
    };
  };
  branchSummary: Array<{
    branchId: number | null;
    branchName: string | null;
    revenue: number;
    orders: number;
    averageOrder: number;
  }>;
  sales: Array<{
    id: number;
    orderCode: string;
    name?: string | null;
    branchId?: number | null;
    branchName?: string | null;
    paymentMethod?: "cash" | "qris" | null;
    total: number;
    discount: number;
    tax: number;
    service: number;
    createdAt?: string | null;
  }>;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  export: {
    requestedAll: boolean;
    maxRows: number;
    truncated: boolean;
  };
};

const copy = {
  id: {
    eyebrow: "Riwayat penjualan",
    title: "Riwayat transaksi",
    subtitle:
      "Telusuri penjualan berdasarkan cabang dan periode, bandingkan performa, lalu unduh laporan dengan filter yang sama.",
    branch: "Cabang",
    allBranches: "Semua cabang",
    mainBranch: "Cabang utama",
    period: "Periode",
    today: "Hari ini",
    sevenDays: "7 hari",
    thirtyDays: "30 hari",
    thisMonth: "Bulan ini",
    custom: "Custom",
    startDate: "Tanggal mulai",
    endDate: "Tanggal akhir",
    compare: "Bandingkan periode sebelumnya",
    compareDesc: "Gunakan rentang waktu yang sama tepat sebelum periode aktif.",
    refresh: "Perbarui",
    export: "Unduh laporan",
    xlsx: "Excel",
    csv: "CSV",
    pdf: "PDF",
    exporting: "Menyiapkan file",
    loading: "Memuat riwayat penjualan",
    error: "Gagal memuat riwayat penjualan.",
    revenue: "Omzet",
    orders: "Transaksi",
    average: "Rata-rata order",
    discount: "Diskon",
    comparedTo: "dibanding periode sebelumnya",
    newGrowth: "Baru",
    noChange: "Tetap",
    branchComparison: "Perbandingan cabang",
    branchComparisonDesc:
      "Performa tiap cabang pada periode aktif, diurutkan berdasarkan omzet.",
    branchName: "Cabang",
    contribution: "Kontribusi",
    history: "Daftar transaksi",
    historyDesc: "Semua transaksi selesai sesuai filter aktif.",
    order: "Pesanan",
    customer: "Pelanggan",
    payment: "Pembayaran",
    date: "Tanggal",
    total: "Total",
    generalCustomer: "Pelanggan umum",
    cash: "Tunai",
    qris: "QRIS",
    other: "Lainnya",
    noTransactions: "Tidak ada transaksi pada periode ini.",
    showing: "Menampilkan",
    of: "dari",
    transactions: "transaksi",
    previous: "Sebelumnya",
    next: "Berikutnya",
    page: "Halaman",
    activePeriod: "Periode aktif",
    comparisonPeriod: "Periode pembanding",
    selectedBranch: "Cabang aktif",
    exportLimit:
      "Export dibatasi maksimal 50.000 transaksi dalam satu file.",
    truncated:
      "Data melebihi 50.000 transaksi. File hanya memuat 50.000 transaksi pertama.",
  },
  en: {
    eyebrow: "Sales history",
    title: "Transaction history",
    subtitle:
      "Review sales by branch and period, compare performance, then download reports using the same filters.",
    branch: "Branch",
    allBranches: "All branches",
    mainBranch: "Main branch",
    period: "Period",
    today: "Today",
    sevenDays: "7 days",
    thirtyDays: "30 days",
    thisMonth: "This month",
    custom: "Custom",
    startDate: "Start date",
    endDate: "End date",
    compare: "Compare previous period",
    compareDesc: "Use the same-length range immediately before the active period.",
    refresh: "Refresh",
    export: "Download report",
    xlsx: "Excel",
    csv: "CSV",
    pdf: "PDF",
    exporting: "Preparing file",
    loading: "Loading sales history",
    error: "Failed to load sales history.",
    revenue: "Revenue",
    orders: "Transactions",
    average: "Average order",
    discount: "Discount",
    comparedTo: "vs previous period",
    newGrowth: "New",
    noChange: "No change",
    branchComparison: "Branch comparison",
    branchComparisonDesc:
      "Performance of each branch for the active period, sorted by revenue.",
    branchName: "Branch",
    contribution: "Contribution",
    history: "Transaction list",
    historyDesc: "All completed transactions matching the active filters.",
    order: "Order",
    customer: "Customer",
    payment: "Payment",
    date: "Date",
    total: "Total",
    generalCustomer: "Walk-in customer",
    cash: "Cash",
    qris: "QRIS",
    other: "Other",
    noTransactions: "No transactions in this period.",
    showing: "Showing",
    of: "of",
    transactions: "transactions",
    previous: "Previous",
    next: "Next",
    page: "Page",
    activePeriod: "Active period",
    comparisonPeriod: "Comparison period",
    selectedBranch: "Active branch",
    exportLimit: "Exports are limited to 50,000 transactions per file.",
    truncated:
      "There are more than 50,000 transactions. The file contains the first 50,000 transactions only.",
  },
} as const;

function toInputDate(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function getPresetRange(preset: Exclude<PeriodPreset, "custom">) {
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const start = new Date(end);

  if (preset === "7d") {
    start.setDate(start.getDate() - 6);
  } else if (preset === "30d") {
    start.setDate(start.getDate() - 29);
  } else if (preset === "month") {
    start.setDate(1);
  }

  return {
    start: toInputDate(start),
    end: toInputDate(end),
  };
}

function formatCurrency(value: number, locale: Locale) {
  return new Intl.NumberFormat(locale === "id" ? "id-ID" : "en-US", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatNumber(value: number, locale: Locale) {
  return new Intl.NumberFormat(locale === "id" ? "id-ID" : "en-US").format(value);
}

function formatDateTime(value: string | null | undefined, locale: Locale) {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatDateRange(start: string, end: string, locale: Locale) {
  const startDate = new Date(`${start}T00:00:00`);
  const endDate = new Date(`${end}T00:00:00`);

  if (
    Number.isNaN(startDate.getTime()) ||
    Number.isNaN(endDate.getTime())
  ) {
    return `${start} - ${end}`;
  }

  const formatter = new Intl.DateTimeFormat(
    locale === "id" ? "id-ID" : "en-US",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
    },
  );

  return `${formatter.format(startDate)} - ${formatter.format(endDate)}`;
}

function getDelta(current: number, previous: number) {
  if (previous === 0) {
    if (current === 0) return { kind: "same" as const, value: 0 };
    return { kind: "new" as const, value: null };
  }

  const value = ((current - previous) / Math.abs(previous)) * 100;

  if (Math.abs(value) < 0.01) {
    return { kind: "same" as const, value: 0 };
  }

  return {
    kind: value > 0 ? ("up" as const) : ("down" as const),
    value,
  };
}

function escapeCsv(value: unknown) {
  const raw = String(value ?? "");
  return `"${raw.replace(/"/g, '""')}"`;
}

function safeFilename(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/gi, "-")
    .replace(/^-+|-+$/g, "");
}

export default function SalesHistorySection({
  slug,
}: {
  slug: string;
}) {
  const locale = useLanguageStore((state) => state.locale) as Locale;
  const t = copy[locale];

  const initialRange = useMemo(() => getPresetRange("month"), []);

  const [preset, setPreset] = useState<PeriodPreset>("month");
  const [startDate, setStartDate] = useState(initialRange.start);
  const [endDate, setEndDate] = useState(initialRange.end);
  const [branch, setBranch] = useState("all");
  const [compare, setCompare] = useState(true);
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [data, setData] = useState<SalesHistoryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState<ExportType | null>(null);
  const [exportNotice, setExportNotice] = useState("");

  useEffect(() => {
    if (!slug || !startDate || !endDate) return;

    const controller = new AbortController();

    setLoading(true);
    setError("");

    const search = new URLSearchParams({
      slug,
      start: startDate,
      end: endDate,
      branch,
      compare: compare ? "1" : "0",
      page: String(page),
      limit: "20",
    });

    fetch(`/api/pos/sales-history?${search.toString()}`, {
      signal: controller.signal,
      cache: "no-store",
      credentials: "include",
    })
      .then(async (response) => {
        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || t.error);
        }

        return result.data as SalesHistoryData;
      })
      .then((result) => {
        setData(result);
      })
      .catch((fetchError) => {
        if (
          fetchError instanceof DOMException &&
          fetchError.name === "AbortError"
        ) {
          return;
        }

        setError(
          fetchError instanceof Error ? fetchError.message : t.error,
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [
    branch,
    compare,
    endDate,
    page,
    refreshKey,
    slug,
    startDate,
    t.error,
  ]);

  const selectedBranchName = useMemo(() => {
    if (branch === "all") return t.allBranches;
    if (branch === "main") return t.mainBranch;

    return (
      data?.branches.find((item) => String(item.id) === branch)?.name ??
      t.allBranches
    );
  }, [branch, data?.branches, t.allBranches, t.mainBranch]);

  const activePeriodLabel = formatDateRange(startDate, endDate, locale);

  const applyPreset = (value: PeriodPreset) => {
    setPreset(value);
    setPage(1);

    if (value === "custom") return;

    const range = getPresetRange(value);
    setStartDate(range.start);
    setEndDate(range.end);
  };

  const updateStartDate = (value: string) => {
    setPreset("custom");
    setPage(1);
    setStartDate(value);

    if (endDate && value > endDate) {
      setEndDate(value);
    }
  };

  const updateEndDate = (value: string) => {
    setPreset("custom");
    setPage(1);
    setEndDate(value);

    if (startDate && value < startDate) {
      setStartDate(value);
    }
  };

  const fetchExportData = async () => {
    const search = new URLSearchParams({
      slug,
      start: startDate,
      end: endDate,
      branch,
      compare: compare ? "1" : "0",
      export: "1",
    });

    const response = await fetch(`/api/pos/sales-history?${search.toString()}`, {
      cache: "no-store",
      credentials: "include",
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || t.error);
    }

    return result.data as SalesHistoryData;
  };

  const exportFile = async (type: ExportType) => {
    if (exporting) return;

    setExporting(type);
    setExportNotice("");

    try {
      const exportData = await fetchExportData();
      const branchLabel =
        branch === "all"
          ? t.allBranches
          : branch === "main"
            ? t.mainBranch
            : exportData.branches.find((item) => String(item.id) === branch)
                ?.name ?? selectedBranchName;

      const fileBase = safeFilename(
        `riwayat-penjualan_${branchLabel}_${startDate}_${endDate}`,
      );

      const rows = exportData.sales.map((sale, index) => ({
        No: index + 1,
        [t.order]: sale.orderCode,
        [t.customer]: sale.name || t.generalCustomer,
        [t.branchName]: sale.branchName || t.mainBranch,
        [t.payment]:
          sale.paymentMethod === "cash"
            ? t.cash
            : sale.paymentMethod === "qris"
              ? t.qris
              : t.other,
        [t.date]: formatDateTime(sale.createdAt, locale),
        [t.discount]: sale.discount,
        [t.total]: sale.total,
      }));

      if (type === "xlsx") {
        const XLSX = await import("xlsx");
        const workbook = XLSX.utils.book_new();

        const metadata = [
          [t.title],
          [t.selectedBranch, branchLabel],
          [t.activePeriod, activePeriodLabel],
          [t.revenue, exportData.summary.revenue],
          [t.orders, exportData.summary.orders],
          [t.average, exportData.summary.averageOrder],
          [],
        ];

        const sheet = XLSX.utils.aoa_to_sheet(metadata);
        XLSX.utils.sheet_add_json(sheet, rows, {
          origin: metadata.length,
          skipHeader: false,
        });

        sheet["!cols"] = [
          { wch: 6 },
          { wch: 20 },
          { wch: 24 },
          { wch: 24 },
          { wch: 14 },
          { wch: 24 },
          { wch: 16 },
          { wch: 18 },
        ];

        XLSX.utils.book_append_sheet(workbook, sheet, "Riwayat Penjualan");

        if (exportData.branchSummary.length > 0) {
          const branchRows = exportData.branchSummary.map((item) => ({
            [t.branchName]: item.branchName || t.mainBranch,
            [t.revenue]: item.revenue,
            [t.orders]: item.orders,
            [t.average]: item.averageOrder,
          }));

          const branchSheet = XLSX.utils.json_to_sheet(branchRows);
          branchSheet["!cols"] = [
            { wch: 28 },
            { wch: 18 },
            { wch: 14 },
            { wch: 18 },
          ];
          XLSX.utils.book_append_sheet(
            workbook,
            branchSheet,
            "Perbandingan Cabang",
          );
        }

        XLSX.writeFile(workbook, `${fileBase}.xlsx`);
      }

      if (type === "csv") {
        const csvRows: string[][] = [
          [t.title],
          [t.selectedBranch, branchLabel],
          [t.activePeriod, activePeriodLabel],
          [t.revenue, String(exportData.summary.revenue)],
          [t.orders, String(exportData.summary.orders)],
          [t.average, String(exportData.summary.averageOrder)],
          [],
          [
            "No",
            t.order,
            t.customer,
            t.branchName,
            t.payment,
            t.date,
            t.discount,
            t.total,
          ],
          ...exportData.sales.map((sale, index) => [
            String(index + 1),
            sale.orderCode,
            sale.name || t.generalCustomer,
            sale.branchName || t.mainBranch,
            sale.paymentMethod === "cash"
              ? t.cash
              : sale.paymentMethod === "qris"
                ? t.qris
                : t.other,
            formatDateTime(sale.createdAt, locale),
            String(sale.discount),
            String(sale.total),
          ]),
        ];

        const content = `\uFEFF${csvRows
          .map((row) => row.map(escapeCsv).join(","))
          .join("\n")}`;
        const blob = new Blob([content], {
          type: "text/csv;charset=utf-8;",
        });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `${fileBase}.csv`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(url);
      }

      if (type === "pdf") {
        const { jsPDF } = await import("jspdf");
        const { autoTable } = await import("jspdf-autotable");

        const doc = new jsPDF({
          orientation: "landscape",
          unit: "mm",
          format: "a4",
        });

        doc.setFontSize(16);
        doc.text(t.title, 14, 15);

        doc.setFontSize(9);
        doc.text(`${t.selectedBranch}: ${branchLabel}`, 14, 22);
        doc.text(`${t.activePeriod}: ${activePeriodLabel}`, 14, 27);
        doc.text(
          `${t.revenue}: ${formatCurrency(exportData.summary.revenue, locale)}   |   ${t.orders}: ${formatNumber(exportData.summary.orders, locale)}   |   ${t.average}: ${formatCurrency(exportData.summary.averageOrder, locale)}`,
          14,
          32,
        );

        autoTable(doc, {
          startY: 38,
          head: [[
            "No",
            t.order,
            t.customer,
            t.branchName,
            t.payment,
            t.date,
            t.discount,
            t.total,
          ]],
          body: exportData.sales.map((sale, index) => [
            String(index + 1),
            sale.orderCode,
            sale.name || t.generalCustomer,
            sale.branchName || t.mainBranch,
            sale.paymentMethod === "cash"
              ? t.cash
              : sale.paymentMethod === "qris"
                ? t.qris
                : t.other,
            formatDateTime(sale.createdAt, locale),
            formatCurrency(sale.discount, locale),
            formatCurrency(sale.total, locale),
          ]),
          styles: {
            fontSize: 7.5,
            cellPadding: 2.2,
          },
          headStyles: {
            fontStyle: "bold",
          },
          margin: {
            left: 14,
            right: 14,
          },
        });

        doc.save(`${fileBase}.pdf`);
      }

      if (exportData.export.truncated) {
        setExportNotice(t.truncated);
      }
    } catch (exportError) {
      setError(
        exportError instanceof Error ? exportError.message : t.error,
      );
    } finally {
      setExporting(null);
    }
  };

  const summary = data?.summary ?? {
    revenue: 0,
    orders: 0,
    averageOrder: 0,
    discount: 0,
    tax: 0,
    service: 0,
  };

  const comparisonSummary = data?.comparison?.summary ?? null;
  const totalBranchRevenue = Math.max(
    1,
    data?.branchSummary.reduce((sum, item) => sum + item.revenue, 0) ?? 0,
  );

  const firstItem = data?.pagination.total
    ? (data.pagination.page - 1) * data.pagination.limit + 1
    : 0;
  const lastItem = data?.pagination.total
    ? Math.min(
        data.pagination.page * data.pagination.limit,
        data.pagination.total,
      )
    : 0;

  return (
    <section className="space-y-6">
      {/* REPORT HEADER */}
      <div className="overflow-hidden rounded-[30px] border border-black/[0.07] bg-[#f5f6f2]">
        <div className="grid gap-6 px-5 py-6 sm:px-7 sm:py-7 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-center">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-[0.12em] text-black/35">
              <ReceiptText size={16} />
              {t.eyebrow}
            </div>

            <h3 className="mt-3 text-3xl font-semibold tracking-[-0.045em] text-black sm:text-[34px]">
              {t.title}
            </h3>

            <p className="mt-2 max-w-3xl text-[15px] leading-7 text-black/45">
              {t.subtitle}
            </p>

            <div className="mt-5 flex flex-wrap gap-2.5">
              <InfoChip icon={CalendarRange}>
                <span className="text-black/45">{t.activePeriod}</span>
                <strong className="font-extrabold text-black">{activePeriodLabel}</strong>
              </InfoChip>
              <InfoChip icon={Store}>
                <span className="text-black/45">{t.selectedBranch}</span>
                <strong className="font-extrabold text-black">{selectedBranchName}</strong>
              </InfoChip>
              {data?.comparison && (
                <InfoChip icon={Scale}>
                  <span className="text-black/45">{t.comparisonPeriod}</span>
                  <strong className="font-extrabold text-black">
                    {formatDateRange(
                      data.comparison.range.start,
                      data.comparison.range.end,
                      locale,
                    )}
                  </strong>
                </InfoChip>
              )}
            </div>
          </div>

          <div className="rounded-[22px] border border-black/[0.07] bg-white p-3 shadow-[0_12px_35px_rgba(0,0,0,0.04)]">
            <p className="px-1 pb-2 text-sm font-extrabold text-black/45">
              {t.export}
            </p>
            <div className="grid grid-cols-3 gap-2">
              <ExportButton
                label={t.xlsx}
                icon={FileSpreadsheet}
                loading={exporting === "xlsx"}
                disabled={Boolean(exporting) || loading}
                onClick={() => exportFile("xlsx")}
              />
              <ExportButton
                label={t.csv}
                icon={Download}
                loading={exporting === "csv"}
                disabled={Boolean(exporting) || loading}
                onClick={() => exportFile("csv")}
              />
              <ExportButton
                label={t.pdf}
                icon={FileText}
                loading={exporting === "pdf"}
                disabled={Boolean(exporting) || loading}
                onClick={() => exportFile("pdf")}
                dark
              />
            </div>
          </div>
        </div>
      </div>

      {/* FILTER WORKSPACE */}
      <div className="rounded-[28px] border border-black/[0.07] bg-white p-5 shadow-[0_16px_50px_rgba(0,0,0,0.035)] sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-extrabold text-black">{t.period}</p>
            <p className="mt-1 text-sm text-black/40">
              {locale === "id"
                ? "Atur cakupan laporan tanpa mengubah data analitik utama di bagian atas."
                : "Set the report scope without changing the main analytics above."}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setRefreshKey((value) => value + 1)}
            disabled={loading}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-black/[0.08] bg-[#f7f7f3] px-4 text-sm font-extrabold text-black transition hover:border-black/15 hover:bg-[#f1f1ec] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            {t.refresh}
          </button>
        </div>

        <div className="mt-5 grid gap-5 xl:grid-cols-[1fr_1.7fr]">
          <HistorySelect
            label={t.branch}
            value={branch}
            onChange={(value) => {
              setBranch(value);
              setPage(1);
            }}
          >
            <option value="all">{t.allBranches}</option>
            <option value="main">{t.mainBranch}</option>
            {data?.branches.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </HistorySelect>

          <div>
            <span className="mb-2 block text-sm font-extrabold text-black/55">
              {t.period}
            </span>
            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#f5f6f2] p-1.5 sm:grid-cols-5">
              {(
                [
                  ["today", t.today],
                  ["7d", t.sevenDays],
                  ["30d", t.thirtyDays],
                  ["month", t.thisMonth],
                  ["custom", t.custom],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => applyPreset(value)}
                  className={[
                    "min-h-11 rounded-xl px-3 text-sm font-extrabold transition",
                    preset === value
                      ? "bg-black text-white shadow-sm"
                      : "text-black/45 hover:bg-white hover:text-black",
                  ].join(" ")}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_1fr_1.5fr]">
          <DateField
            label={t.startDate}
            value={startDate}
            onChange={updateStartDate}
          />
          <DateField
            label={t.endDate}
            value={endDate}
            onChange={updateEndDate}
          />

          <button
            type="button"
            onClick={() => {
              setCompare((value) => !value);
              setPage(1);
            }}
            className={[
              "flex min-h-[58px] items-center gap-3 rounded-2xl border px-4 text-left transition",
              compare
                ? "border-black bg-black text-white shadow-[0_12px_30px_rgba(0,0,0,0.12)]"
                : "border-black/[0.08] bg-[#fafaf8] text-black hover:border-black/15",
            ].join(" ")}
          >
            <span
              className={[
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border",
                compare
                  ? "border-white/15 bg-white/10"
                  : "border-black/[0.08] bg-white",
              ].join(" ")}
            >
              {compare ? <Check size={17} /> : <Scale size={17} />}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-extrabold">{t.compare}</span>
              <span
                className={[
                  "mt-0.5 block text-xs leading-5",
                  compare ? "text-white/55" : "text-black/40",
                ].join(" ")}
              >
                {t.compareDesc}
              </span>
            </span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-bold text-red-700">
          {error}
        </div>
      )}

      {exportNotice && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm font-bold text-amber-800">
          {exportNotice}
        </div>
      )}

      {loading && !data ? (
        <div className="flex min-h-[360px] flex-col items-center justify-center rounded-[28px] border border-black/[0.07] bg-white">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f5f6f2]">
            <Loader2 className="h-5 w-5 animate-spin text-black/45" />
          </div>
          <p className="mt-4 text-sm font-extrabold text-black/40">{t.loading}</p>
        </div>
      ) : (
        <>
          {/* KPI */}
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <HistoryMetric
              label={t.revenue}
              value={formatCurrency(summary.revenue, locale)}
              icon={TrendingUp}
              delta={
                comparisonSummary
                  ? getDelta(summary.revenue, comparisonSummary.revenue)
                  : null
              }
              locale={locale}
              t={t}
              dark
            />
            <HistoryMetric
              label={t.orders}
              value={formatNumber(summary.orders, locale)}
              icon={ReceiptText}
              delta={
                comparisonSummary
                  ? getDelta(summary.orders, comparisonSummary.orders)
                  : null
              }
              locale={locale}
              t={t}
            />
            <HistoryMetric
              label={t.average}
              value={formatCurrency(summary.averageOrder, locale)}
              icon={Scale}
              delta={
                comparisonSummary
                  ? getDelta(summary.averageOrder, comparisonSummary.averageOrder)
                  : null
              }
              locale={locale}
              t={t}
            />
            <HistoryMetric
              label={t.discount}
              value={formatCurrency(summary.discount, locale)}
              icon={Download}
              delta={
                comparisonSummary
                  ? getDelta(summary.discount, comparisonSummary.discount)
                  : null
              }
              locale={locale}
              t={t}
            />
          </div>

          {/* BRANCH COMPARISON */}
          {branch === "all" && data?.branchSummary.length ? (
            <div className="overflow-hidden rounded-[28px] border border-black/[0.07] bg-white shadow-[0_16px_50px_rgba(0,0,0,0.035)]">
              <div className="grid gap-5 border-b border-black/[0.07] px-5 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
                <div>
                  <div className="flex items-center gap-2 text-sm font-extrabold text-black/45">
                    <Building2 size={16} />
                    {t.branchComparison}
                  </div>
                  <h4 className="mt-1 text-2xl font-semibold tracking-[-0.035em] text-black">
                    {locale === "id" ? "Performa cabang" : "Branch performance"}
                  </h4>
                  <p className="mt-1 text-sm leading-6 text-black/40">
                    {t.branchComparisonDesc}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#f5f6f2] px-4 py-3 text-right">
                  <p className="text-xs font-bold text-black/35">
                    {locale === "id" ? "Total omzet" : "Total revenue"}
                  </p>
                  <p className="mt-1 text-lg font-extrabold text-black">
                    {formatCurrency(summary.revenue, locale)}
                  </p>
                </div>
              </div>

              <div className="divide-y divide-black/[0.06]">
                {data.branchSummary.map((item, index) => {
                  const contribution = (item.revenue / totalBranchRevenue) * 100;

                  return (
                    <div
                      key={`${item.branchId ?? "main"}-${index}`}
                      className="grid gap-4 px-5 py-4 transition hover:bg-[#fafaf8] sm:px-6 lg:grid-cols-[52px_minmax(0,1fr)_170px_170px] lg:items-center"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f5f6f2] text-sm font-black text-black/55">
                        {String(index + 1).padStart(2, "0")}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-3">
                          <p className="truncate text-[15px] font-extrabold text-black">
                            {item.branchName || t.mainBranch}
                          </p>
                          <span className="text-xs font-extrabold text-black/35 lg:hidden">
                            {contribution.toFixed(1)}%
                          </span>
                        </div>
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/[0.06]">
                          <div
                            className="h-full rounded-full bg-black"
                            style={{ width: `${Math.max(2, Math.min(100, contribution))}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-end justify-between gap-4 lg:block lg:text-right">
                        <span className="text-xs font-bold text-black/35 lg:hidden">{t.orders}</span>
                        <p className="text-sm font-extrabold text-black">
                          {formatNumber(item.orders, locale)} {t.transactions}
                        </p>
                        <p className="mt-1 hidden text-xs text-black/35 lg:block">
                          {formatCurrency(item.averageOrder, locale)} {t.average.toLowerCase()}
                        </p>
                      </div>

                      <div className="flex items-end justify-between gap-4 lg:block lg:text-right">
                        <span className="text-xs font-bold text-black/35 lg:hidden">{t.revenue}</span>
                        <p className="text-[15px] font-extrabold text-black">
                          {formatCurrency(item.revenue, locale)}
                        </p>
                        <p className="mt-1 hidden text-xs font-bold text-black/35 lg:block">
                          {contribution.toFixed(1)}% {t.contribution.toLowerCase()}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* TRANSACTION LEDGER */}
          <div className="overflow-hidden rounded-[28px] border border-black/[0.07] bg-white shadow-[0_16px_50px_rgba(0,0,0,0.035)]">
            <div className="flex flex-col gap-4 border-b border-black/[0.07] px-5 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex items-center gap-2 text-sm font-extrabold text-black/45">
                  <ReceiptText size={16} />
                  {t.history}
                </div>
                <h4 className="mt-1 text-2xl font-semibold tracking-[-0.035em] text-black">
                  {locale === "id" ? "Ledger transaksi" : "Transaction ledger"}
                </h4>
                <p className="mt-1 text-sm leading-6 text-black/40">{t.historyDesc}</p>
              </div>

              <div className="flex items-center gap-3 rounded-2xl bg-[#f5f6f2] px-4 py-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-black/50 shadow-sm">
                  <ReceiptText size={16} />
                </div>
                <div>
                  <p className="text-xs font-bold text-black/35">
                    {locale === "id" ? "Hasil filter" : "Filtered results"}
                  </p>
                  <p className="mt-0.5 text-sm font-extrabold text-black">
                    {formatNumber(data?.pagination.total ?? 0, locale)} {t.transactions}
                  </p>
                </div>
              </div>
            </div>

            <div className="divide-y divide-black/[0.06] lg:hidden">
              {data?.sales.length ? (
                data.sales.map((sale) => (
                  <article key={sale.id} className="p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="truncate text-base font-extrabold text-black">
                          {sale.orderCode}
                        </p>
                        <p className="mt-1 truncate text-sm text-black/45">
                          {sale.name || t.generalCustomer}
                        </p>
                      </div>
                      <p className="whitespace-nowrap text-base font-extrabold text-black">
                        {formatCurrency(sale.total, locale)}
                      </p>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-[#f8f8f5] p-3 text-sm">
                      <div>
                        <p className="text-xs font-bold text-black/35">{t.branchName}</p>
                        <p className="mt-1 truncate font-bold text-black/70">
                          {sale.branchName || t.mainBranch}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-bold text-black/35">{t.payment}</p>
                        <div className="mt-1"><PaymentBadge method={sale.paymentMethod} locale={locale} /></div>
                      </div>
                      <div>
                        <p className="text-xs font-bold text-black/35">{t.date}</p>
                        <p className="mt-1 font-bold text-black/70">
                          {formatDateTime(sale.createdAt, locale)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-bold text-black/35">{t.discount}</p>
                        <p className="mt-1 font-bold text-black/70">
                          {formatCurrency(sale.discount, locale)}
                        </p>
                      </div>
                    </div>
                  </article>
                ))
              ) : (
                <EmptyState label={t.noTransactions} />
              )}
            </div>

            <div className="hidden overflow-x-auto lg:block">
              <table className="min-w-full text-left">
                <thead>
                  <tr className="border-b border-black/[0.07] bg-[#f8f8f5] text-sm font-extrabold text-black/40">
                    <th className="px-6 py-4">{t.order}</th>
                    <th className="px-5 py-4">{t.branchName}</th>
                    <th className="px-5 py-4">{t.payment}</th>
                    <th className="px-5 py-4">{t.date}</th>
                    <th className="px-5 py-4 text-right">{t.discount}</th>
                    <th className="px-6 py-4 text-right">{t.total}</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-black/[0.055]">
                  {data?.sales.length ? (
                    data.sales.map((sale) => (
                      <tr
                        key={sale.id}
                        className="text-sm text-black/60 transition hover:bg-[#fbfbf8]"
                      >
                        <td className="px-6 py-4">
                          <p className="font-extrabold text-black">{sale.orderCode}</p>
                          <p className="mt-1 max-w-[260px] truncate text-sm text-black/40">
                            {sale.name || t.generalCustomer}
                          </p>
                        </td>
                        <td className="px-5 py-4 font-bold text-black/60">
                          {sale.branchName || t.mainBranch}
                        </td>
                        <td className="px-5 py-4">
                          <PaymentBadge method={sale.paymentMethod} locale={locale} />
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 font-medium text-black/55">
                          {formatDateTime(sale.createdAt, locale)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-right font-bold text-black/50">
                          {formatCurrency(sale.discount, locale)}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-right text-[15px] font-extrabold text-black">
                          {formatCurrency(sale.total, locale)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6}>
                        <EmptyState label={t.noTransactions} />
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col gap-4 border-t border-black/[0.07] bg-[#fafaf8] px-5 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-sm font-bold text-black/45">
                  {t.showing} <strong className="text-black">{formatNumber(firstItem, locale)}–{formatNumber(lastItem, locale)}</strong> {t.of}{" "}
                  <strong className="text-black">{formatNumber(data?.pagination.total ?? 0, locale)}</strong> {t.transactions}
                </p>
                <p className="mt-1 text-xs text-black/30">{t.exportLimit}</p>
              </div>

              <div className="flex items-center gap-2">
                <span className="mr-1 hidden text-sm font-bold text-black/40 sm:inline">
                  {t.page} {formatNumber(data?.pagination.page ?? 1, locale)} {t.of}{" "}
                  {formatNumber(data?.pagination.totalPages ?? 1, locale)}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                  disabled={loading || (data?.pagination.page ?? 1) <= 1}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-black/[0.08] bg-white px-4 text-sm font-extrabold text-black transition hover:border-black/20 disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ArrowLeft size={16} />
                  {t.previous}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPage((value) =>
                      Math.min(data?.pagination.totalPages ?? value, value + 1),
                    )
                  }
                  disabled={
                    loading ||
                    (data?.pagination.page ?? 1) >= (data?.pagination.totalPages ?? 1)
                  }
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-black px-4 text-sm font-extrabold text-white transition hover:bg-black/85 disabled:cursor-not-allowed disabled:opacity-35"
                >
                  {t.next}
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

function HistorySelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-extrabold text-black/55">{label}</span>
      <span className="relative block">
        <select
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-[52px] w-full appearance-none rounded-2xl border border-black/[0.08] bg-[#fafaf8] px-4 pr-10 text-[15px] font-extrabold text-black/75 outline-none transition focus:border-black/25 focus:bg-white"
        >
          {children}
        </select>
        <ChevronDown
          size={17}
          className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-black/30"
        />
      </span>
    </label>
  );
}

function DateField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-extrabold text-black/55">{label}</span>
      <input
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-[58px] w-full rounded-2xl border border-black/[0.08] bg-[#fafaf8] px-4 text-[15px] font-bold text-black/75 outline-none transition focus:border-black/25 focus:bg-white"
      />
    </label>
  );
}

function InfoChip({
  icon: Icon,
  children,
}: {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <span className="inline-flex min-h-9 items-center gap-2 rounded-full border border-black/[0.07] bg-white px-3.5 py-1.5 text-xs shadow-sm">
      <Icon size={14} className="text-black/30" />
      {children}
    </span>
  );
}

function ExportButton({
  label,
  icon: Icon,
  loading,
  disabled,
  onClick,
  dark = false,
}: {
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  loading: boolean;
  disabled: boolean;
  onClick: () => void;
  dark?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={[
        "inline-flex h-11 min-w-[92px] items-center justify-center gap-2 rounded-xl px-3 text-sm font-extrabold transition disabled:cursor-not-allowed disabled:opacity-45",
        dark
          ? "bg-black text-white hover:bg-black/85"
          : "border border-black/[0.08] bg-[#fafaf8] text-black hover:border-black/20 hover:bg-white",
      ].join(" ")}
    >
      {loading ? <Loader2 size={15} className="animate-spin" /> : <Icon size={15} />}
      {label}
    </button>
  );
}

function HistoryMetric({
  label,
  value,
  icon: Icon,
  delta,
  locale,
  t,
  dark = false,
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  delta: ReturnType<typeof getDelta> | null;
  locale: Locale;
  t: (typeof copy)[Locale];
  dark?: boolean;
}) {
  const positive = delta?.kind === "up" || delta?.kind === "new";
  const negative = delta?.kind === "down";

  return (
    <div
      className={[
        "min-h-[178px] rounded-[24px] border p-5 shadow-[0_14px_40px_rgba(0,0,0,0.025)]",
        dark
          ? "border-black bg-black text-white"
          : "border-black/[0.07] bg-white text-black",
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className={[
            "text-sm font-extrabold",
            dark ? "text-white/50" : "text-black/40",
          ].join(" ")}>{label}</p>
          <p className="mt-3 text-[26px] font-semibold leading-tight tracking-[-0.04em] sm:text-[28px]">
            {value}
          </p>
        </div>
        <div className={[
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl",
          dark ? "bg-white/10 text-white/65" : "bg-[#f5f6f2] text-black/45",
        ].join(" ")}>
          <Icon size={18} />
        </div>
      </div>

      <div className="mt-5 min-h-6">
        {delta ? (
          <div
            className={[
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-extrabold",
              positive
                ? dark
                  ? "bg-emerald-400/10 text-emerald-300"
                  : "bg-emerald-50 text-emerald-700"
                : negative
                  ? dark
                    ? "bg-rose-400/10 text-rose-300"
                    : "bg-rose-50 text-rose-700"
                  : dark
                    ? "bg-white/10 text-white/50"
                    : "bg-[#f5f6f2] text-black/45",
            ].join(" ")}
          >
            {delta.kind === "up" && <ArrowUpRight size={14} />}
            {delta.kind === "down" && <ArrowDownRight size={14} />}
            {delta.kind === "new" && <ArrowUpRight size={14} />}
            {delta.kind === "same" && <Scale size={14} />}
            <span>
              {delta.kind === "new"
                ? t.newGrowth
                : delta.kind === "same"
                  ? t.noChange
                  : `${new Intl.NumberFormat(locale === "id" ? "id-ID" : "en-US", {
                      maximumFractionDigits: 1,
                    }).format(Math.abs(delta.value ?? 0))}%`}
            </span>
            <span className={dark ? "text-white/35" : "text-black/30"}>{t.comparedTo}</span>
          </div>
        ) : (
          <span className={dark ? "text-xs font-bold text-white/30" : "text-xs font-bold text-black/25"}>
            {locale === "id" ? "Tanpa periode pembanding" : "No comparison period"}
          </span>
        )}
      </div>
    </div>
  );
}

function PaymentBadge({
  method,
  locale,
}: {
  method?: "cash" | "qris" | null;
  locale: Locale;
}) {
  const t = copy[locale];
  const label = method === "cash" ? t.cash : method === "qris" ? t.qris : t.other;

  return (
    <span className="inline-flex min-h-7 items-center gap-2 rounded-full border border-black/[0.06] bg-[#f5f6f2] px-2.5 py-1 text-xs font-extrabold text-black/55">
      <span className="h-1.5 w-1.5 rounded-full bg-black/35" />
      {label}
    </span>
  );
}

function EmptyState({ label }: { label: string }) {
  return (
    <div className="flex min-h-52 flex-col items-center justify-center px-5 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f5f6f2] text-black/25">
        <ReceiptText size={20} />
      </div>
      <p className="mt-4 text-sm font-bold text-black/35">{label}</p>
    </div>
  );
}
