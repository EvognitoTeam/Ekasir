"use client";

import {
  useEffect,
  useMemo,
  useState,
} from "react";
import { useParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  CreditCard,
  Download,
  FileSpreadsheet,
  FileText,
  Hash,
  Loader2,
  Package,
  ReceiptText,
  RefreshCw,
  Search,
  Store,
  Table2,
  UserRound,
  WalletCards,
  X,
  XCircle,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useLanguageStore } from "@/store/language.store";

type Locale = "id" | "en";
type PeriodPreset = "all" | "today" | "7days" | "30days" | "month" | "custom";
type ExportType = "xlsx" | "csv" | "pdf";

type BranchOption = {
  id: number;
  name: string;
  slug: string;
};

type LedgerItem = {
  id: number;
  productId: number;
  name: string;
  quantity: number;
  price: number;
  addons: Array<{
    id?: number | string | null;
    name: string;
    price: number;
    note?: string;
  }>;
};

type LedgerTransaction = {
  id: number;
  orderCode: string;
  branchId: number | null;
  branchName: string | null;
  customerName: string | null;
  customerEmail: string | null;
  customerPhone: string | null;
  tableNumber: number | null;
  tableName: string | null;
  manualTableInfo: string | null;
  status: string;
  confirmedAt: string | null;
  preparingAt: string | null;
  readyAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  adminNotes: string | null;
  paymentStatus: string;
  paymentStatusLabel: "paid" | "waiting" | "expired" | "other";
  paymentMethod: string | null;
  paymentPaidAt: string | null;
  transactionId: string | null;
  issuer: string | null;
  totalPrice: number;
  total: number;
  discount: number;
  tax: number;
  service: number;
  platformFee: number;
  pointsDiscount: number;
  pointsEarned: number;
  pointsRedeemed: number;
  cashReceived: number;
  cashChange: number;
  isCashouted: boolean;
  cashoutId: number | null;
  timeCashout: string | null;
  createdAt: string | null;
  orderType: "dine-in" | "takeaway";
  items: LedgerItem[];
};

type LedgerData = {
  scope: "all" | "main" | number;
  range: { start: string; end: string } | null;
  branches: BranchOption[];
  summary: {
    records: number;
    paidRevenue: number;
    paidTransactions: number;
    waitingTransactions: number;
    cancelledTransactions: number;
  };
  statusSummary: Array<{ status: string; count: number }>;
  transactions: LedgerTransaction[];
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

const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "preparing",
  "ready",
  "completed",
  "cancelled",
] as const;

const copy = {
  id: {
    eyebrow: "Transaction control",
    title: "Ledger Transaksi",
    subtitle:
      "Telusuri seluruh siklus transaksi dari order dibuat, pembayaran, proses dapur, hingga selesai atau dibatalkan.",
    refresh: "Perbarui",
    export: "Unduh laporan",
    exportExcel: "Excel",
    exportCsv: "CSV",
    exportPdf: "PDF",
    search: "Cari kode order, pelanggan, email, telepon, meja, atau outlet...",
    filters: "Filter ledger",
    branch: "Cabang",
    allBranches: "Semua cabang",
    mainBranch: "Cabang utama",
    period: "Periode",
    allTime: "Semua waktu",
    today: "Hari ini",
    last7: "7 hari",
    last30: "30 hari",
    thisMonth: "Bulan ini",
    custom: "Periode tertentu",
    start: "Tanggal mulai",
    end: "Tanggal akhir",
    orderStatus: "Status order",
    allStatuses: "Semua status",
    paymentStatus: "Status pembayaran",
    allPayments: "Semua pembayaran",
    paid: "Lunas",
    waiting: "Menunggu",
    expired: "Expired",
    other: "Lainnya",
    paymentMethod: "Metode pembayaran",
    allMethods: "Semua metode",
    cash: "Tunai",
    qris: "QRIS",
    reset: "Reset filter",
    records: "Total record",
    paidRevenue: "Omzet lunas",
    paidTransactions: "Transaksi lunas",
    waitingTransactions: "Menunggu bayar",
    cancelledTransactions: "Dibatalkan",
    archive: "Arsip transaksi",
    archiveDesc:
      "Klik transaksi untuk membuka item, pembayaran, customer, timeline status, dan informasi cashout.",
    result: "hasil",
    order: "Order",
    customer: "Customer",
    outletTable: "Outlet & meja",
    status: "Status",
    payment: "Pembayaran",
    date: "Waktu",
    total: "Total",
    noTransactions: "Tidak ada transaksi yang sesuai dengan filter ini.",
    loading: "Memuat ledger transaksi...",
    error: "Gagal memuat ledger transaksi.",
    generalCustomer: "Pelanggan umum",
    noTable: "Tanpa meja",
    takeaway: "Takeaway",
    dineIn: "Dine-in",
    details: "Detail transaksi",
    items: "Item pesanan",
    qty: "Qty",
    addons: "Addon",
    customerInfo: "Informasi customer",
    paymentInfo: "Pembayaran",
    orderInfo: "Order & outlet",
    timeline: "Timeline status",
    financial: "Rincian nilai",
    orderValue: "Nilai order",
    discount: "Diskon",
    pointsDiscount: "Potongan poin",
    tax: "Pajak",
    service: "Service",
    finalTotal: "Total akhir",
    cashReceived: "Uang diterima",
    cashChange: "Kembalian",
    transactionId: "Transaction ID",
    issuer: "Issuer",
    cashout: "Cashout",
    cashouted: "Sudah cashout",
    notCashouted: "Belum cashout",
    created: "Order dibuat",
    confirmed: "Dikonfirmasi",
    preparing: "Diproses",
    ready: "Siap",
    completed: "Selesai",
    cancelled: "Dibatalkan",
    pending: "Pending",
    cancelReason: "Alasan pembatalan",
    adminNotes: "Catatan admin",
    page: "Halaman",
    of: "dari",
    previous: "Sebelumnya",
    next: "Berikutnya",
    exportedRows: "baris diekspor",
    truncated:
      "Data melebihi 50.000 baris. File export dibatasi pada 50.000 transaksi pertama sesuai filter.",
    activePeriod: "Periode aktif",
    activeBranch: "Cabang aktif",
  },
  en: {
    eyebrow: "Transaction control",
    title: "Transaction Ledger",
    subtitle:
      "Trace the full transaction lifecycle from order creation and payment through kitchen processing, completion, or cancellation.",
    refresh: "Refresh",
    export: "Download report",
    exportExcel: "Excel",
    exportCsv: "CSV",
    exportPdf: "PDF",
    search: "Search order code, customer, email, phone, table, or outlet...",
    filters: "Ledger filters",
    branch: "Branch",
    allBranches: "All branches",
    mainBranch: "Main branch",
    period: "Period",
    allTime: "All time",
    today: "Today",
    last7: "7 days",
    last30: "30 days",
    thisMonth: "This month",
    custom: "Custom period",
    start: "Start date",
    end: "End date",
    orderStatus: "Order status",
    allStatuses: "All statuses",
    paymentStatus: "Payment status",
    allPayments: "All payments",
    paid: "Paid",
    waiting: "Waiting",
    expired: "Expired",
    other: "Other",
    paymentMethod: "Payment method",
    allMethods: "All methods",
    cash: "Cash",
    qris: "QRIS",
    reset: "Reset filters",
    records: "Total records",
    paidRevenue: "Paid revenue",
    paidTransactions: "Paid transactions",
    waitingTransactions: "Awaiting payment",
    cancelledTransactions: "Cancelled",
    archive: "Transaction archive",
    archiveDesc:
      "Open a transaction to inspect items, payment, customer, status timeline, and cashout information.",
    result: "results",
    order: "Order",
    customer: "Customer",
    outletTable: "Outlet & table",
    status: "Status",
    payment: "Payment",
    date: "Time",
    total: "Total",
    noTransactions: "No transactions match the current filters.",
    loading: "Loading transaction ledger...",
    error: "Failed to load transaction ledger.",
    generalCustomer: "Walk-in customer",
    noTable: "No table",
    takeaway: "Takeaway",
    dineIn: "Dine-in",
    details: "Transaction details",
    items: "Order items",
    qty: "Qty",
    addons: "Add-ons",
    customerInfo: "Customer information",
    paymentInfo: "Payment",
    orderInfo: "Order & outlet",
    timeline: "Status timeline",
    financial: "Value breakdown",
    orderValue: "Order value",
    discount: "Discount",
    pointsDiscount: "Points discount",
    tax: "Tax",
    service: "Service",
    finalTotal: "Final total",
    cashReceived: "Cash received",
    cashChange: "Change",
    transactionId: "Transaction ID",
    issuer: "Issuer",
    cashout: "Cashout",
    cashouted: "Cashed out",
    notCashouted: "Not cashed out",
    created: "Order created",
    confirmed: "Confirmed",
    preparing: "Preparing",
    ready: "Ready",
    completed: "Completed",
    cancelled: "Cancelled",
    pending: "Pending",
    cancelReason: "Cancellation reason",
    adminNotes: "Admin notes",
    page: "Page",
    of: "of",
    previous: "Previous",
    next: "Next",
    exportedRows: "rows exported",
    truncated:
      "The result exceeds 50,000 rows. Export is limited to the first 50,000 transactions matching the filter.",
    activePeriod: "Active period",
    activeBranch: "Active branch",
  },
} as const;

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function toDateInput(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function periodRange(preset: PeriodPreset) {
  const now = new Date();
  const today = toDateInput(now);

  if (preset === "all") return { start: "", end: "" };
  if (preset === "today") return { start: today, end: today };

  if (preset === "month") {
    return {
      start: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`,
      end: today,
    };
  }

  const days = preset === "7days" ? 6 : 29;
  const start = new Date(now);
  start.setDate(start.getDate() - days);

  return { start: toDateInput(start), end: today };
}

function formatCurrency(value: number, locale: Locale) {
  return new Intl.NumberFormat(locale === "id" ? "id-ID" : "en-US", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

function formatNumber(value: number, locale: Locale) {
  return new Intl.NumberFormat(locale === "id" ? "id-ID" : "en-US").format(
    Number(value || 0),
  );
}

function formatDateTime(value: string | null, locale: Locale) {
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

function safeFilename(value: string) {
  return value.replace(/[^a-zA-Z0-9-_]+/g, "-").replace(/-+/g, "-");
}

function escapeCsv(value: unknown) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function statusLabel(status: string, locale: Locale) {
  const t = copy[locale];
  const labels: Record<string, string> = {
    pending: t.pending,
    confirmed: t.confirmed,
    preparing: t.preparing,
    ready: t.ready,
    completed: t.completed,
    cancelled: t.cancelled,
  };
  return labels[status] ?? status;
}

function paymentLabel(status: LedgerTransaction["paymentStatusLabel"], locale: Locale) {
  const t = copy[locale];
  if (status === "paid") return t.paid;
  if (status === "waiting") return t.waiting;
  if (status === "expired") return t.expired;
  return t.other;
}

export default function AdminLedgerPage() {
  const params = useParams<{ mitraSlug: string }>();
  const slug = String(params.mitraSlug ?? "");
  const locale = useLanguageStore((state) => state.locale) as Locale;
  const t = copy[locale];

  const [data, setData] = useState<LedgerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState<ExportType | null>(null);
  const [exportNotice, setExportNotice] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [branch, setBranch] = useState("all");
  const [period, setPeriod] = useState<PeriodPreset>("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [status, setStatus] = useState("all");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [paymentMethod, setPaymentMethod] = useState("all");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadLedger = async (mode: "load" | "refresh" = "load") => {
    if (!slug) return;

    if (mode === "refresh") setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      const query = new URLSearchParams({
        slug,
        page: String(page),
        limit: "20",
        branch,
        status,
        paymentStatus,
        paymentMethod,
      });

      if (debouncedSearch) query.set("search", debouncedSearch);
      if (startDate && endDate) {
        query.set("start", startDate);
        query.set("end", endDate);
      }

      const response = await fetch(`/api/pos/ledger?${query.toString()}`, {
        cache: "no-store",
        credentials: "include",
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || t.error);
      }

      setData(result.data as LedgerData);
      setExpandedId(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : t.error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadLedger();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    slug,
    page,
    branch,
    startDate,
    endDate,
    status,
    paymentStatus,
    paymentMethod,
    debouncedSearch,
  ]);

  const applyPeriod = (preset: PeriodPreset) => {
    setPeriod(preset);
    setPage(1);

    if (preset === "custom") {
      if (!startDate || !endDate) {
        const fallback = periodRange("30days");
        setStartDate(fallback.start);
        setEndDate(fallback.end);
      }
      return;
    }

    const range = periodRange(preset);
    setStartDate(range.start);
    setEndDate(range.end);
  };

  const resetFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setBranch("all");
    setPeriod("all");
    setStartDate("");
    setEndDate("");
    setStatus("all");
    setPaymentStatus("all");
    setPaymentMethod("all");
    setPage(1);
  };

  const selectedBranchName = useMemo(() => {
    if (branch === "all") return t.allBranches;
    if (branch === "main") return t.mainBranch;
    return data?.branches.find((item) => String(item.id) === branch)?.name ?? branch;
  }, [branch, data?.branches, t.allBranches, t.mainBranch]);

  const activePeriodLabel = useMemo(() => {
    if (!startDate || !endDate) return t.allTime;
    const start = new Date(`${startDate}T00:00:00`);
    const end = new Date(`${endDate}T00:00:00`);
    const formatter = new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-US", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    return `${formatter.format(start)} – ${formatter.format(end)}`;
  }, [endDate, locale, startDate, t.allTime]);

  const fetchExportData = async () => {
    const query = new URLSearchParams({
      slug,
      branch,
      status,
      paymentStatus,
      paymentMethod,
      export: "1",
    });

    if (debouncedSearch) query.set("search", debouncedSearch);
    if (startDate && endDate) {
      query.set("start", startDate);
      query.set("end", endDate);
    }

    const response = await fetch(`/api/pos/ledger?${query.toString()}`, {
      cache: "no-store",
      credentials: "include",
    });
    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || t.error);
    }

    return result.data as LedgerData;
  };

  const exportFile = async (type: ExportType) => {
    if (exporting) return;

    setExporting(type);
    setExportNotice("");
    setError("");

    try {
      const exportData = await fetchExportData();
      const fileBase = safeFilename(
        `ledger_${selectedBranchName}_${startDate || "all"}_${endDate || "all"}`,
      );

      const rows = exportData.transactions.map((tx, index) => ({
        No: index + 1,
        Order: tx.orderCode,
        Customer: tx.customerName || t.generalCustomer,
        Cabang: tx.branchName || t.mainBranch,
        Meja: tx.tableName || tx.manualTableInfo || t.noTable,
        Tipe: tx.orderType === "takeaway" ? t.takeaway : t.dineIn,
        Status: statusLabel(tx.status, locale),
        Pembayaran: paymentLabel(tx.paymentStatusLabel, locale),
        Metode: tx.paymentMethod === "cash" ? t.cash : tx.paymentMethod === "qris" ? t.qris : tx.paymentMethod || t.other,
        Tanggal: formatDateTime(tx.createdAt, locale),
        Total: tx.total,
        Cashout: tx.isCashouted ? t.cashouted : t.notCashouted,
      }));

      if (type === "xlsx") {
        const XLSX = await import("xlsx");
        const workbook = XLSX.utils.book_new();
        const metadata = [
          [t.title],
          [t.activeBranch, selectedBranchName],
          [t.activePeriod, activePeriodLabel],
          [t.records, exportData.summary.records],
          [t.paidRevenue, exportData.summary.paidRevenue],
          [t.paidTransactions, exportData.summary.paidTransactions],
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
          { wch: 18 },
          { wch: 14 },
          { wch: 16 },
          { wch: 16 },
          { wch: 14 },
          { wch: 24 },
          { wch: 18 },
          { wch: 18 },
        ];
        XLSX.utils.book_append_sheet(workbook, sheet, "Ledger");
        XLSX.writeFile(workbook, `${fileBase}.xlsx`);
      }

      if (type === "csv") {
        const csvRows: string[][] = [
          [t.title],
          [t.activeBranch, selectedBranchName],
          [t.activePeriod, activePeriodLabel],
          [],
          [
            "No",
            t.order,
            t.customer,
            t.branch,
            "Meja",
            "Tipe",
            t.status,
            t.payment,
            t.paymentMethod,
            t.date,
            t.total,
            t.cashout,
          ],
          ...exportData.transactions.map((tx, index) => [
            String(index + 1),
            tx.orderCode,
            tx.customerName || t.generalCustomer,
            tx.branchName || t.mainBranch,
            tx.tableName || tx.manualTableInfo || t.noTable,
            tx.orderType === "takeaway" ? t.takeaway : t.dineIn,
            statusLabel(tx.status, locale),
            paymentLabel(tx.paymentStatusLabel, locale),
            tx.paymentMethod === "cash" ? t.cash : tx.paymentMethod === "qris" ? t.qris : tx.paymentMethod || t.other,
            formatDateTime(tx.createdAt, locale),
            String(tx.total),
            tx.isCashouted ? t.cashouted : t.notCashouted,
          ]),
        ];

        const content = `\uFEFF${csvRows
          .map((row) => row.map(escapeCsv).join(","))
          .join("\n")}`;
        const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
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
        const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

        doc.setFontSize(16);
        doc.text(t.title, 14, 15);
        doc.setFontSize(9);
        doc.text(`${t.activeBranch}: ${selectedBranchName}`, 14, 22);
        doc.text(`${t.activePeriod}: ${activePeriodLabel}`, 14, 27);
        doc.text(
          `${t.records}: ${formatNumber(exportData.summary.records, locale)} | ${t.paidRevenue}: ${formatCurrency(exportData.summary.paidRevenue, locale)}`,
          14,
          32,
        );

        autoTable(doc, {
          startY: 38,
          head: [[
            "No",
            t.order,
            t.customer,
            t.branch,
            "Meja",
            t.status,
            t.payment,
            t.paymentMethod,
            t.date,
            t.total,
          ]],
          body: exportData.transactions.map((tx, index) => [
            String(index + 1),
            tx.orderCode,
            tx.customerName || t.generalCustomer,
            tx.branchName || t.mainBranch,
            tx.tableName || tx.manualTableInfo || t.noTable,
            statusLabel(tx.status, locale),
            paymentLabel(tx.paymentStatusLabel, locale),
            tx.paymentMethod === "cash" ? t.cash : tx.paymentMethod === "qris" ? t.qris : tx.paymentMethod || t.other,
            formatDateTime(tx.createdAt, locale),
            formatCurrency(tx.total, locale),
          ]),
          styles: { fontSize: 7.2, cellPadding: 2 },
          headStyles: { fontStyle: "bold" },
          margin: { left: 14, right: 14 },
        });

        doc.save(`${fileBase}.pdf`);
      }

      if (exportData.export.truncated) setExportNotice(t.truncated);
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : t.error);
    } finally {
      setExporting(null);
    }
  };

  const summary = data?.summary ?? {
    records: 0,
    paidRevenue: 0,
    paidTransactions: 0,
    waitingTransactions: 0,
    cancelledTransactions: 0,
  };

  const firstRecord = data?.pagination.total
    ? (data.pagination.page - 1) * data.pagination.limit + 1
    : 0;
  const lastRecord = data?.pagination.total
    ? Math.min(data.pagination.page * data.pagination.limit, data.pagination.total)
    : 0;

  return (
    <div className="space-y-6 pb-16">
      <section className="overflow-hidden rounded-[30px] border border-black/[0.07] bg-white shadow-[0_18px_60px_rgba(0,0,0,0.035)]">
        <div className="grid gap-7 px-5 py-6 sm:px-7 sm:py-7 xl:grid-cols-[minmax(0,1fr)_420px] xl:items-end">
          <div>
            <div className="flex items-center gap-2 text-sm font-extrabold text-black/40">
              <ReceiptText size={16} />
              {t.eyebrow}
            </div>
            <h1 className="mt-3 text-3xl font-semibold tracking-[-0.045em] text-black sm:text-4xl">
              {t.title}
            </h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-black/45 sm:text-[15px]">
              {t.subtitle}
            </p>
          </div>

          <div className="rounded-[24px] border border-black/[0.07] bg-[#f7f7f3] p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-black/35">{t.export}</p>
                <p className="mt-1 text-sm font-extrabold text-black">
                  {selectedBranchName} · {activePeriodLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadLedger("refresh")}
                disabled={refreshing}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-black/[0.08] bg-white text-black/50 transition hover:text-black disabled:opacity-50"
                title={t.refresh}
              >
                <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              <ExportButton
                icon={FileSpreadsheet}
                label={t.exportExcel}
                loading={exporting === "xlsx"}
                disabled={Boolean(exporting) || summary.records === 0}
                onClick={() => void exportFile("xlsx")}
              />
              <ExportButton
                icon={FileText}
                label={t.exportCsv}
                loading={exporting === "csv"}
                disabled={Boolean(exporting) || summary.records === 0}
                onClick={() => void exportFile("csv")}
              />
              <ExportButton
                icon={Download}
                label={t.exportPdf}
                loading={exporting === "pdf"}
                disabled={Boolean(exporting) || summary.records === 0}
                onClick={() => void exportFile("pdf")}
              />
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-[28px] border border-black/[0.07] bg-white p-5 shadow-[0_16px_50px_rgba(0,0,0,0.03)] sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-extrabold text-black/45">
              <Search size={16} />
              {t.filters}
            </div>
            <p className="mt-1 text-sm text-black/35">
              {selectedBranchName} · {activePeriodLabel}
            </p>
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-black/[0.08] bg-white px-4 text-sm font-extrabold text-black/50 transition hover:border-black/20 hover:text-black"
          >
            <X size={15} />
            {t.reset}
          </button>
        </div>

        <div className="mt-5">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-black/25" size={17} />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder={t.search}
              className="h-12 w-full rounded-2xl border border-black/[0.08] bg-[#fafaf8] pl-11 pr-4 text-sm font-semibold text-black outline-none transition placeholder:text-black/30 focus:border-black/20 focus:bg-white"
            />
          </label>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <FilterSelect label={t.branch} value={branch} onChange={(value) => { setBranch(value); setPage(1); }} icon={Building2}>
            <option value="all">{t.allBranches}</option>
            <option value="main">{t.mainBranch}</option>
            {(data?.branches ?? []).map((item) => (
              <option key={item.id} value={String(item.id)}>{item.name}</option>
            ))}
          </FilterSelect>

          <FilterSelect label={t.orderStatus} value={status} onChange={(value) => { setStatus(value); setPage(1); }} icon={ReceiptText}>
            <option value="all">{t.allStatuses}</option>
            {ORDER_STATUSES.map((item) => (
              <option key={item} value={item}>{statusLabel(item, locale)}</option>
            ))}
          </FilterSelect>

          <FilterSelect label={t.paymentStatus} value={paymentStatus} onChange={(value) => { setPaymentStatus(value); setPage(1); }} icon={WalletCards}>
            <option value="all">{t.allPayments}</option>
            <option value="paid">{t.paid}</option>
            <option value="waiting">{t.waiting}</option>
            <option value="expired">{t.expired}</option>
            <option value="other">{t.other}</option>
          </FilterSelect>

          <FilterSelect label={t.paymentMethod} value={paymentMethod} onChange={(value) => { setPaymentMethod(value); setPage(1); }} icon={CreditCard}>
            <option value="all">{t.allMethods}</option>
            <option value="cash">{t.cash}</option>
            <option value="qris">{t.qris}</option>
          </FilterSelect>
        </div>

        <div className="mt-5 border-t border-black/[0.06] pt-5">
          <p className="text-xs font-extrabold text-black/35">{t.period}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {([
              ["all", t.allTime],
              ["today", t.today],
              ["7days", t.last7],
              ["30days", t.last30],
              ["month", t.thisMonth],
              ["custom", t.custom],
            ] as Array<[PeriodPreset, string]>).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => applyPeriod(value)}
                className={[
                  "rounded-xl border px-4 py-2.5 text-sm font-extrabold transition",
                  period === value
                    ? "border-black bg-black text-white"
                    : "border-black/[0.08] bg-[#fafaf8] text-black/50 hover:border-black/20 hover:text-black",
                ].join(" ")}
              >
                {label}
              </button>
            ))}
          </div>

          {period === "custom" && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
              <DateInput label={t.start} value={startDate} onChange={(value) => { setStartDate(value); setPage(1); }} />
              <DateInput label={t.end} value={endDate} onChange={(value) => { setEndDate(value); setPage(1); }} />
            </div>
          )}
        </div>
      </section>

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

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard icon={ReceiptText} label={t.records} value={formatNumber(summary.records, locale)} dark />
        <MetricCard icon={CircleDollarSign} label={t.paidRevenue} value={formatCurrency(summary.paidRevenue, locale)} />
        <MetricCard icon={CheckCircle2} label={t.paidTransactions} value={formatNumber(summary.paidTransactions, locale)} />
        <MetricCard icon={Clock3} label={t.waitingTransactions} value={formatNumber(summary.waitingTransactions, locale)} />
        <MetricCard icon={XCircle} label={t.cancelledTransactions} value={formatNumber(summary.cancelledTransactions, locale)} />
      </section>

      <StatusStrip data={data?.statusSummary ?? []} locale={locale} />

      <section className="overflow-hidden rounded-[28px] border border-black/[0.07] bg-white shadow-[0_16px_50px_rgba(0,0,0,0.035)]">
        <div className="flex flex-col gap-4 border-b border-black/[0.07] px-5 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-extrabold text-black/45">
              <ReceiptText size={16} />
              {t.archive}
            </div>
            <h2 className="mt-1 text-2xl font-semibold tracking-[-0.035em] text-black">
              {formatNumber(data?.pagination.total ?? 0, locale)} {t.result}
            </h2>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-black/40">{t.archiveDesc}</p>
          </div>

          {data?.pagination.total ? (
            <div className="rounded-2xl bg-[#f5f6f2] px-4 py-3 text-sm font-extrabold text-black/55">
              {firstRecord}–{lastRecord} / {formatNumber(data.pagination.total, locale)}
            </div>
          ) : null}
        </div>

        {loading && !data ? (
          <div className="flex min-h-[360px] flex-col items-center justify-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f5f6f2]">
              <Loader2 className="h-5 w-5 animate-spin text-black/45" />
            </div>
            <p className="mt-4 text-sm font-extrabold text-black/40">{t.loading}</p>
          </div>
        ) : data?.transactions.length ? (
          <div className="divide-y divide-black/[0.06]">
            {data.transactions.map((tx) => (
              <TransactionRow
                key={tx.id}
                transaction={tx}
                locale={locale}
                expanded={expandedId === tx.id}
                onToggle={() => setExpandedId((current) => current === tx.id ? null : tx.id)}
              />
            ))}
          </div>
        ) : (
          <div className="flex min-h-[300px] flex-col items-center justify-center px-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f5f6f2] text-black/25">
              <ReceiptText size={19} />
            </div>
            <p className="mt-4 max-w-sm text-sm font-bold text-black/35">{t.noTransactions}</p>
          </div>
        )}

        {data && data.pagination.totalPages > 1 && (
          <div className="flex flex-col gap-3 border-t border-black/[0.07] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p className="text-sm font-bold text-black/35">
              {t.page} {data.pagination.page} {t.of} {data.pagination.totalPages}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                disabled={data.pagination.page <= 1 || loading}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-black/[0.08] bg-white px-4 text-sm font-extrabold text-black/55 transition hover:text-black disabled:opacity-30"
              >
                <ChevronLeft size={15} /> {t.previous}
              </button>
              <button
                type="button"
                onClick={() => setPage((value) => Math.min(data.pagination.totalPages, value + 1))}
                disabled={data.pagination.page >= data.pagination.totalPages || loading}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-black px-4 text-sm font-extrabold text-white transition hover:bg-[#262626] disabled:opacity-30"
              >
                {t.next} <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function ExportButton({
  icon: Icon,
  label,
  loading,
  disabled,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  loading: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex h-11 items-center justify-center gap-2 rounded-xl bg-black px-3 text-xs font-extrabold text-white transition hover:bg-[#252525] disabled:cursor-not-allowed disabled:opacity-30"
    >
      {loading ? <Loader2 size={14} className="animate-spin" /> : <Icon size={14} />}
      {label}
    </button>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  icon: Icon,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  icon: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-2 flex items-center gap-2 text-xs font-extrabold text-black/35">
        <Icon size={13} /> {label}
      </span>
      <span className="relative block">
        <select
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-12 w-full appearance-none rounded-2xl border border-black/[0.08] bg-[#fafaf8] px-4 pr-10 text-sm font-extrabold text-black/65 outline-none transition focus:border-black/20 focus:bg-white"
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-black/25" size={15} />
      </span>
    </label>
  );
}

function DateInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block">
      <span className="mb-2 flex items-center gap-2 text-xs font-extrabold text-black/35">
        <CalendarDays size={13} /> {label}
      </span>
      <input
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-12 w-full rounded-2xl border border-black/[0.08] bg-[#fafaf8] px-4 text-sm font-extrabold text-black/65 outline-none transition focus:border-black/20 focus:bg-white"
      />
    </label>
  );
}

function MetricCard({ icon: Icon, label, value, dark = false }: { icon: LucideIcon; label: string; value: string; dark?: boolean }) {
  return (
    <div className={[
      "rounded-[24px] border p-5",
      dark ? "border-black bg-black text-white" : "border-black/[0.07] bg-white text-black",
    ].join(" ")}>
      <div className={[
        "flex h-10 w-10 items-center justify-center rounded-xl",
        dark ? "bg-white/10 text-white/70" : "bg-[#f4f5f1] text-black/45",
      ].join(" ")}>
        <Icon size={17} />
      </div>
      <p className={[
        "mt-5 text-xs font-bold",
        dark ? "text-white/40" : "text-black/35",
      ].join(" ")}>{label}</p>
      <p className="mt-1 break-words text-xl font-semibold tracking-[-0.035em] sm:text-2xl">{value}</p>
    </div>
  );
}

function StatusStrip({ data, locale }: { data: Array<{ status: string; count: number }>; locale: Locale }) {
  if (!data.length) return null;
  const total = Math.max(1, data.reduce((sum, item) => sum + item.count, 0));

  return (
    <section className="rounded-[24px] border border-black/[0.07] bg-white p-5">
      <div className="flex flex-wrap gap-3">
        {ORDER_STATUSES.map((status) => {
          const count = data.find((item) => item.status === status)?.count ?? 0;
          const percentage = (count / total) * 100;
          return (
            <div key={status} className="min-w-[150px] flex-1 rounded-2xl bg-[#f8f8f5] px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <StatusBadge status={status} locale={locale} />
                <span className="text-sm font-extrabold text-black">{formatNumber(count, locale)}</span>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-black/[0.06]">
                <div className="h-full rounded-full bg-black" style={{ width: `${Math.max(count ? 3 : 0, Math.min(100, percentage))}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function TransactionRow({ transaction: tx, locale, expanded, onToggle }: { transaction: LedgerTransaction; locale: Locale; expanded: boolean; onToggle: () => void }) {
  const t = copy[locale];
  const customer = tx.customerName || t.generalCustomer;
  const branchName = tx.branchName || t.mainBranch;
  const table = tx.tableName || tx.manualTableInfo || t.noTable;

  return (
    <article className={expanded ? "bg-[#fafaf8]" : "bg-white transition hover:bg-[#fcfcfa]"}>
      <button
        type="button"
        onClick={onToggle}
        className="grid w-full gap-4 px-5 py-5 text-left sm:px-6 xl:grid-cols-[minmax(180px,1.2fr)_minmax(160px,1fr)_minmax(170px,1fr)_minmax(190px,1.1fr)_minmax(150px,0.9fr)_auto] xl:items-center"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-black text-white">
              <Hash size={14} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[15px] font-extrabold text-black">{tx.orderCode}</p>
              <p className="mt-0.5 truncate text-xs text-black/35">{customer}</p>
            </div>
          </div>
        </div>

        <div className="min-w-0">
          <p className="truncate text-sm font-extrabold text-black/65">{branchName}</p>
          <p className="mt-1 flex items-center gap-1.5 truncate text-xs font-bold text-black/35">
            <Table2 size={12} /> {table} · {tx.orderType === "takeaway" ? t.takeaway : t.dineIn}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <StatusBadge status={tx.status} locale={locale} />
          <PaymentBadge status={tx.paymentStatusLabel} method={tx.paymentMethod} locale={locale} />
        </div>

        <div>
          <p className="text-sm font-bold text-black/55">{formatDateTime(tx.createdAt, locale)}</p>
          <p className="mt-1 text-xs font-bold text-black/30">{tx.isCashouted ? t.cashouted : t.notCashouted}</p>
        </div>

        <p className="text-base font-extrabold text-black xl:text-right">{formatCurrency(tx.total, locale)}</p>

        <motion.span
          animate={{ rotate: expanded ? 180 : 0 }}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-black/[0.08] bg-white text-black/35"
        >
          <ChevronDown size={15} />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ height: { duration: 0.22 }, opacity: { duration: 0.15 } }}
            className="overflow-hidden"
          >
            <div className="border-t border-black/[0.07] px-5 pb-6 pt-5 sm:px-6">
              <div className="grid gap-5 2xl:grid-cols-[minmax(0,1.35fr)_minmax(340px,0.65fr)]">
                <div className="space-y-5">
                  <DetailCard title={t.items} icon={Package}>
                    {tx.items.length ? (
                      <div className="divide-y divide-black/[0.055]">
                        {tx.items.map((item) => (
                          <div key={item.id} className="px-4 py-4">
                            <div className="flex items-start justify-between gap-4">
                              <div className="min-w-0">
                                <p className="text-sm font-extrabold text-black">{item.name}</p>
                                <p className="mt-1 text-xs font-bold text-black/35">
                                  {t.qty} {item.quantity} × {formatCurrency(item.price, locale)}
                                </p>
                                {item.addons?.length ? (
                                  <div className="mt-2 flex flex-wrap gap-1.5">
                                    {item.addons.map((addon, index) => (
                                      <span key={`${addon.name}-${index}`} className="rounded-lg bg-[#f2f3ef] px-2.5 py-1 text-xs font-bold text-black/50">
                                        + {addon.name}{addon.price ? ` · ${formatCurrency(addon.price, locale)}` : ""}
                                      </span>
                                    ))}
                                  </div>
                                ) : null}
                              </div>
                              <p className="whitespace-nowrap text-sm font-extrabold text-black">
                                {formatCurrency(item.price * item.quantity, locale)}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="px-4 py-8 text-center text-sm font-bold text-black/30">-</div>
                    )}
                  </DetailCard>

                  <div className="grid gap-5 lg:grid-cols-2">
                    <DetailCard title={t.customerInfo} icon={UserRound}>
                      <InfoRows rows={[
                        ["Nama", customer],
                        ["Email", tx.customerEmail || "-"],
                        ["Telepon", tx.customerPhone || "-"],
                      ]} />
                    </DetailCard>

                    <DetailCard title={t.orderInfo} icon={Store}>
                      <InfoRows rows={[
                        [t.branch, branchName],
                        ["Meja", table],
                        ["Tipe", tx.orderType === "takeaway" ? t.takeaway : t.dineIn],
                        [t.cashout, tx.isCashouted ? t.cashouted : t.notCashouted],
                        ["Cashout ID", tx.cashoutId ? String(tx.cashoutId) : "-"],
                        ["Waktu cashout", formatDateTime(tx.timeCashout, locale)],
                      ]} />
                    </DetailCard>
                  </div>

                  <DetailCard title={t.timeline} icon={Clock3}>
                    <Timeline transaction={tx} locale={locale} />
                  </DetailCard>
                </div>

                <div className="space-y-5">
                  <div className="rounded-[24px] bg-black p-5 text-white">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-white/55">
                      <CircleDollarSign size={16} /> {t.financial}
                    </div>
                    <p className="mt-3 text-3xl font-semibold tracking-[-0.045em]">{formatCurrency(tx.total, locale)}</p>
                    <div className="mt-6 space-y-3 border-t border-white/10 pt-5">
                      <DarkValue label={t.orderValue} value={formatCurrency(tx.totalPrice, locale)} />
                      <DarkValue label={t.discount} value={`-${formatCurrency(tx.discount, locale)}`} />
                      <DarkValue label={t.pointsDiscount} value={`-${formatCurrency(tx.pointsDiscount, locale)}`} />
                      <DarkValue label={t.tax} value={formatCurrency(tx.tax, locale)} />
                      <DarkValue label={t.service} value={formatCurrency(tx.service, locale)} />
                      <div className="border-t border-white/10 pt-3">
                        <DarkValue label={t.finalTotal} value={formatCurrency(tx.total, locale)} strong />
                      </div>
                    </div>
                  </div>

                  <DetailCard title={t.paymentInfo} icon={CreditCard}>
                    <InfoRows rows={[
                      [t.paymentStatus, paymentLabel(tx.paymentStatusLabel, locale)],
                      [t.paymentMethod, tx.paymentMethod === "cash" ? t.cash : tx.paymentMethod === "qris" ? t.qris : tx.paymentMethod || t.other],
                      ["Paid at", formatDateTime(tx.paymentPaidAt, locale)],
                      [t.cashReceived, formatCurrency(tx.cashReceived, locale)],
                      [t.cashChange, formatCurrency(tx.cashChange, locale)],
                      [t.transactionId, tx.transactionId || "-"],
                      [t.issuer, tx.issuer || "-"],
                    ]} />
                  </DetailCard>

                  {(tx.cancelReason || tx.adminNotes) && (
                    <DetailCard title={t.adminNotes} icon={FileText}>
                      <InfoRows rows={[
                        [t.cancelReason, tx.cancelReason || "-"],
                        [t.adminNotes, tx.adminNotes || "-"],
                      ]} />
                    </DetailCard>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
}

function StatusBadge({ status, locale }: { status: string; locale: Locale }) {
  const classes =
    status === "completed"
      ? "border-black bg-black text-white"
      : status === "cancelled"
        ? "border-red-200 bg-red-50 text-red-600"
        : status === "ready"
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : status === "preparing"
            ? "border-violet-200 bg-violet-50 text-violet-700"
            : status === "confirmed"
              ? "border-blue-200 bg-blue-50 text-blue-700"
              : "border-amber-200 bg-amber-50 text-amber-700";

  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-extrabold ${classes}`}>
      {statusLabel(status, locale)}
    </span>
  );
}

function PaymentBadge({ status, method, locale }: { status: LedgerTransaction["paymentStatusLabel"]; method: string | null; locale: Locale }) {
  const t = copy[locale];
  const methodLabel = method === "cash" ? t.cash : method === "qris" ? t.qris : method || "";

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-2.5 py-1 text-xs font-extrabold text-black/50">
      <CreditCard size={11} /> {paymentLabel(status, locale)}{methodLabel ? <span className="text-black/25">· {methodLabel}</span> : null}
    </span>
  );
}

function DetailCard({ title, icon: Icon, children }: { title: string; icon: LucideIcon; children: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-[22px] border border-black/[0.07] bg-white">
      <div className="flex items-center gap-2 border-b border-black/[0.06] px-4 py-3.5">
        <Icon size={15} className="text-black/35" />
        <h3 className="text-sm font-extrabold text-black/60">{title}</h3>
      </div>
      {children}
    </section>
  );
}

function InfoRows({ rows }: { rows: Array<[string, string]> }) {
  return (
    <div className="divide-y divide-black/[0.055] px-4">
      {rows.map(([label, value]) => (
        <div key={`${label}-${value}`} className="grid grid-cols-[130px_minmax(0,1fr)] gap-4 py-3 text-sm">
          <span className="font-bold text-black/35">{label}</span>
          <span className="break-words text-right font-extrabold text-black/65">{value}</span>
        </div>
      ))}
    </div>
  );
}

function DarkValue({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className={strong ? "text-sm font-extrabold text-white" : "text-sm font-bold text-white/45"}>{label}</span>
      <span className={strong ? "text-base font-extrabold text-white" : "text-sm font-extrabold text-white/80"}>{value}</span>
    </div>
  );
}

function Timeline({ transaction: tx, locale }: { transaction: LedgerTransaction; locale: Locale }) {
  const t = copy[locale];
  const events = [
    { label: t.created, value: tx.createdAt, icon: ReceiptText },
    { label: t.confirmed, value: tx.confirmedAt, icon: CheckCircle2 },
    { label: t.preparing, value: tx.preparingAt, icon: Clock3 },
    { label: t.ready, value: tx.readyAt, icon: Package },
    tx.status === "cancelled"
      ? { label: t.cancelled, value: tx.cancelledAt, icon: XCircle }
      : { label: t.completed, value: tx.completedAt, icon: CheckCircle2 },
  ].filter((event) => event.value);

  if (!events.length) return <div className="px-4 py-8 text-center text-sm font-bold text-black/30">-</div>;

  return (
    <div className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-3">
      {events.map((event) => {
        const Icon = event.icon;
        return (
          <div key={`${event.label}-${event.value}`} className="flex items-start gap-3 rounded-2xl bg-[#f8f8f5] p-3.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-black/45 shadow-sm">
              <Icon size={15} />
            </div>
            <div>
              <p className="text-xs font-bold text-black/35">{event.label}</p>
              <p className="mt-1 text-sm font-extrabold text-black/65">{formatDateTime(event.value, locale)}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
