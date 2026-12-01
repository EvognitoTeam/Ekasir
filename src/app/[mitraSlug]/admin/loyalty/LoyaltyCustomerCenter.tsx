"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BadgeCheck,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Coins,
  Eye,
  Gift,
  Loader2,
  Mail,
  Phone,
  ReceiptText,
  RefreshCcw,
  Search,
  TicketCheck,
  UserRound,
  Users,
  WalletCards,
  X,
} from "lucide-react";

import { useLanguageStore } from "@/store/language.store";
import { Toast } from "@/utils/toast";

export type LoyaltyWorkspaceTab = "customers" | "point-history" | "coupon-usage";

type Summary = {
  totalCustomers: number;
  pointsInCirculation: number;
  pointTransactions: number;
  couponUsages: number;
};

type Pagination = { page: number; limit: number; total: number; totalPages: number };

type Customer = {
  id: number;
  name: string;
  email: string;
  phone: string;
  memberId: string;
  emailVerifiedAt: string | null;
  lastLoginAt: string | null;
  joinedAt: string | null;
  points: number;
  lifetimeEarned: number;
  lifetimeRedeemed: number;
  lifetimeSpending: number;
  totalOrders: number;
  lastOrderAt: string | null;
  couponUsageCount: number;
  claimedVoucherCount: number;
};

type PointHistory = {
  id: number;
  userId: number;
  customerName: string;
  customerEmail: string;
  memberId: string;
  type: string;
  points: number;
  balanceBefore: number;
  balanceAfter: number;
  description: string;
  createdAt: string | null;
  orderCode: string;
  branchName: string;
};

type CouponUsage = {
  id: number;
  userId: number;
  customerName: string;
  customerEmail: string;
  memberId: string;
  couponTitle: string;
  couponCode: string;
  discountAmount: number;
  createdAt: string | null;
  orderCode: string;
  branchName: string;
};

type CustomerDetail = {
  customer: Customer;
  pointHistory: Array<Omit<PointHistory, "userId" | "customerName" | "customerEmail" | "memberId">>;
  couponUsage: Array<Omit<CouponUsage, "userId" | "customerName" | "customerEmail" | "memberId">>;
  claimedVouchers: Array<{
    id: number;
    claimedAt: string | null;
    validUntil: string | null;
    redeemedAt: string | null;
    status: string;
    source: string;
    voucherTitle: string;
    couponCode: string;
    branchName: string;
    orderCode: string;
  }>;
  recentOrders: Array<{
    id: number;
    orderCode: string;
    createdAt: string | null;
    status: string;
    paymentStatus: string;
    paymentMethod: string;
    total: number;
    branchName: string;
    pointsEarned: number;
    pointsRedeemed: number;
  }>;
};

const EMPTY_SUMMARY: Summary = { totalCustomers: 0, pointsInCirculation: 0, pointTransactions: 0, couponUsages: 0 };

function formatNumber(value: number) {
  return new Intl.NumberFormat("id-ID").format(Number(value || 0));
}

function formatIDR(value: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(value || 0));
}

function formatDate(value: string | null, withTime = true) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(date);
}

function paymentLabel(status: string) {
  if (status === "2") return "PAID";
  if (status === "1") return "UNPAID";
  if (status === "3") return "EXPIRED";
  return "OTHER";
}

function statusClass(status: string) {
  const normalized = status.toLowerCase();
  if (["active", "paid", "completed", "confirmed", "earn"].includes(normalized)) return "bg-emerald-50 text-emerald-700";
  if (["redeemed", "redeem", "ready"].includes(normalized)) return "bg-blue-50 text-blue-700";
  if (["expired", "cancelled", "revoked"].includes(normalized)) return "bg-red-50 text-red-700";
  if (["adjustment", "pending", "preparing"].includes(normalized)) return "bg-amber-50 text-amber-700";
  return "bg-black/[0.05] text-black/55";
}

export default function LoyaltyCustomerCenter({ mitraSlug, view }: { mitraSlug: string; view: LoyaltyWorkspaceTab }) {
  const locale = useLanguageStore((state) => state.locale);
  const isId = locale === "id";
  const [summary, setSummary] = useState<Summary>(EMPTY_SUMMARY);
  const [rows, setRows] = useState<Array<Customer | PointHistory | CouponUsage>>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [pointType, setPointType] = useState("all");
  const [loading, setLoading] = useState(true);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [detail, setDetail] = useState<CustomerDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustPoints, setAdjustPoints] = useState("");
  const [adjustReason, setAdjustReason] = useState("");
  const [adjusting, setAdjusting] = useState(false);

  const endpointView = view === "customers" ? "customers" : view;

  const load = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const query = new URLSearchParams({ slug: mitraSlug, view: endpointView, page: String(page), limit: "20" });
      if (search) query.set("search", search);
      if (view === "point-history" && pointType !== "all") query.set("type", pointType);
      const response = await fetch(`/api/pos/loyalty-management?${query.toString()}`, { credentials: "include", cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Gagal memuat data loyalty.");
      setRows(Array.isArray(result.data) ? result.data : []);
      setSummary({ ...EMPTY_SUMMARY, ...(result.summary || {}) });
      setPagination(result.pagination || { page, limit: 20, total: 0, totalPages: 1 });
    } catch (error) {
      Toast.fire({ icon: "error", title: error instanceof Error ? error.message : "Gagal memuat data loyalty." });
    } finally {
      setLoading(false);
    }
  }, [mitraSlug, endpointView, pointType, search, view]);

  useEffect(() => {
    setSearch("");
    setSearchInput("");
    setPointType("all");
    setPagination((p) => ({ ...p, page: 1 }));
  }, [view]);

  useEffect(() => {
    void load(1);
  }, [load]);

  const openDetail = useCallback(async (userId: number) => {
    if (!userId) return;
    setDetailId(userId);
    setDetailLoading(true);
    setDetail(null);
    try {
      const query = new URLSearchParams({ slug: mitraSlug, view: "customer-detail", user_id: String(userId) });
      const response = await fetch(`/api/pos/loyalty-management?${query.toString()}`, { credentials: "include", cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Gagal memuat detail customer.");
      setDetail(result.data);
    } catch (error) {
      Toast.fire({ icon: "error", title: error instanceof Error ? error.message : "Gagal memuat detail customer." });
      setDetailId(null);
    } finally {
      setDetailLoading(false);
    }
  }, [mitraSlug]);

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    setSearch(searchInput.trim());
  };

  const submitAdjustment = async () => {
    if (!detail) return;
    const points = Number(adjustPoints);
    if (!Number.isInteger(points) || points === 0) {
      Toast.fire({ icon: "warning", title: isId ? "Masukkan perubahan poin, misalnya 500 atau -250." : "Enter a point change, for example 500 or -250." });
      return;
    }
    if (adjustReason.trim().length < 3) {
      Toast.fire({ icon: "warning", title: isId ? "Alasan adjustment wajib diisi." : "Adjustment reason is required." });
      return;
    }
    setAdjusting(true);
    try {
      const response = await fetch(`/api/pos/loyalty-management?slug=${encodeURIComponent(mitraSlug)}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ action: "adjust-points", user_id: detail.customer.id, points, reason: adjustReason.trim() }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Gagal adjust poin.");
      Toast.fire({ icon: "success", title: result.message || "Poin berhasil disesuaikan." });
      setAdjustOpen(false);
      setAdjustPoints("");
      setAdjustReason("");
      await openDetail(detail.customer.id);
      await load(pagination.page);
    } catch (error) {
      Toast.fire({ icon: "error", title: error instanceof Error ? error.message : "Gagal adjust poin." });
    } finally {
      setAdjusting(false);
    }
  };

  const title = view === "customers"
    ? (isId ? "Customer" : "Customers")
    : view === "point-history"
      ? (isId ? "Riwayat Poin" : "Point History")
      : (isId ? "Penggunaan Kupon" : "Coupon Usage");

  const subtitle = view === "customers"
    ? (isId ? "Kelola member loyalty dan lihat aktivitas lengkap tiap customer." : "Manage loyalty members and review each customer's activity.")
    : view === "point-history"
      ? (isId ? "Seluruh pergerakan poin customer dalam satu ledger." : "All customer point movements in one ledger.")
      : (isId ? "Riwayat promo dan kupon yang sudah digunakan customer." : "History of promotions and coupons redeemed by customers.");

  return (
    <>
      <section className="mt-6 overflow-hidden rounded-[28px] bg-[#132019] text-white shadow-sm">
        <div className="grid gap-6 p-6 lg:grid-cols-[1fr_auto] lg:items-end lg:p-7">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-white/40">Loyalty / Customer Center</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-[-0.04em] sm:text-3xl">{title}</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/50">{subtitle}</p>
          </div>
          <button type="button" onClick={() => void load(pagination.page)} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/10 px-4 text-sm font-bold hover:bg-white/15">
            <RefreshCcw size={15} /> {isId ? "Refresh" : "Refresh"}
          </button>
        </div>
      </section>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard icon={Users} label={isId ? "Total Customer" : "Total Customers"} value={formatNumber(summary.totalCustomers)} />
        <SummaryCard icon={Coins} label={isId ? "Poin Beredar" : "Points in Circulation"} value={formatNumber(summary.pointsInCirculation)} dark />
        <SummaryCard icon={WalletCards} label={isId ? "Transaksi Poin" : "Point Transactions"} value={formatNumber(summary.pointTransactions)} />
        <SummaryCard icon={TicketCheck} label={isId ? "Kupon Terpakai" : "Coupon Usages"} value={formatNumber(summary.couponUsages)} />
      </div>

      <section className="mt-4 rounded-[26px] border border-black/[0.07] bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-black/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <form onSubmit={submitSearch} className="flex w-full max-w-xl items-center gap-2 rounded-2xl border border-black/[0.08] bg-[#f7f7f4] px-3">
            <Search size={16} className="text-black/35" />
            <input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder={view === "customers" ? (isId ? "Cari nama, email, telepon, member ID..." : "Search name, email, phone, member ID...") : (isId ? "Cari customer, order, atau keterangan..." : "Search customer, order, or description...")} className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-black/30" />
            {searchInput && <button type="button" onClick={() => { setSearchInput(""); setSearch(""); }} className="rounded-lg p-1 text-black/30 hover:bg-black/[0.05]"><X size={15} /></button>}
          </form>
          {view === "point-history" && (
            <select value={pointType} onChange={(e) => setPointType(e.target.value)} className="h-12 rounded-2xl border border-black/[0.08] bg-white px-4 text-sm font-semibold outline-none">
              <option value="all">{isId ? "Semua tipe" : "All types"}</option>
              <option value="earn">Earn</option>
              <option value="redeem">Redeem</option>
              <option value="adjustment">Adjustment</option>
              <option value="reversal">Reversal</option>
              <option value="expired">Expired</option>
            </select>
          )}
        </div>

        {loading ? (
          <div className="flex min-h-[340px] items-center justify-center"><Loader2 className="h-7 w-7 animate-spin text-black/30" /></div>
        ) : rows.length === 0 ? (
          <div className="flex min-h-[320px] flex-col items-center justify-center px-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f2f2ee] text-black/30"><Search size={22} /></div>
            <p className="mt-4 text-base font-bold">{isId ? "Belum ada data yang cocok" : "No matching data"}</p>
            <p className="mt-1 text-sm text-black/40">{isId ? "Coba ubah kata pencarian atau filter." : "Try changing the search term or filter."}</p>
          </div>
        ) : view === "customers" ? (
          <CustomerTable rows={rows as Customer[]} onOpen={openDetail} isId={isId} />
        ) : view === "point-history" ? (
          <PointTable rows={rows as PointHistory[]} onOpen={openDetail} isId={isId} />
        ) : (
          <CouponTable rows={rows as CouponUsage[]} onOpen={openDetail} isId={isId} />
        )}

        <div className="flex flex-col gap-3 border-t border-black/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <p className="text-sm text-black/45">{isId ? "Menampilkan" : "Showing"} <strong className="text-black">{rows.length}</strong> {isId ? "dari" : "of"} <strong className="text-black">{formatNumber(pagination.total)}</strong></p>
          <div className="flex items-center gap-2">
            <button type="button" disabled={pagination.page <= 1} onClick={() => void load(pagination.page - 1)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-black/[0.08] disabled:opacity-30"><ChevronLeft size={16} /></button>
            <div className="min-w-24 text-center text-sm font-bold">{pagination.page} / {pagination.totalPages}</div>
            <button type="button" disabled={pagination.page >= pagination.totalPages} onClick={() => void load(pagination.page + 1)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-black/[0.08] disabled:opacity-30"><ChevronRight size={16} /></button>
          </div>
        </div>
      </section>

      {detailId !== null && (
        <CustomerDetailModal
          detail={detail}
          loading={detailLoading}
          isId={isId}
          onClose={() => { setDetailId(null); setDetail(null); }}
          onAdjust={() => { setAdjustPoints(""); setAdjustReason(""); setAdjustOpen(true); }}
        />
      )}

      {adjustOpen && detail && (
        <AdjustPointModal
          customer={detail.customer}
          points={adjustPoints}
          reason={adjustReason}
          loading={adjusting}
          isId={isId}
          onPoints={setAdjustPoints}
          onReason={setAdjustReason}
          onClose={() => !adjusting && setAdjustOpen(false)}
          onSave={() => void submitAdjustment()}
        />
      )}
    </>
  );
}

function SummaryCard({ icon: Icon, label, value, dark = false }: { icon: typeof Users; label: string; value: string; dark?: boolean }) {
  return <div className={`rounded-[22px] border p-5 shadow-sm ${dark ? "border-[#132019] bg-[#132019] text-white" : "border-black/[0.07] bg-white"}`}><div className="flex items-center justify-between"><span className={`text-[11px] font-extrabold uppercase tracking-[0.13em] ${dark ? "text-white/40" : "text-black/35"}`}>{label}</span><Icon size={17} className={dark ? "text-white/30" : "text-black/25"} /></div><p className="mt-3 text-3xl font-semibold tracking-[-0.05em]">{value}</p></div>;
}

function CustomerTable({ rows, onOpen, isId }: { rows: Customer[]; onOpen: (id: number) => void; isId: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1050px] border-collapse">
        <thead><tr className="bg-[#fafaf7] text-left text-[11px] font-extrabold uppercase tracking-[0.11em] text-black/35"><Th>{isId ? "Customer" : "Customer"}</Th><Th>{isId ? "Kontak" : "Contact"}</Th><Th>{isId ? "Saldo Poin" : "Point Balance"}</Th><Th>{isId ? "Lifetime Earned" : "Lifetime Earned"}</Th><Th>{isId ? "Paid Spend" : "Paid Spend"}</Th><Th>{isId ? "Order" : "Orders"}</Th><Th>{isId ? "Last Login" : "Last Login"}</Th><Th /></tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id} className="border-t border-black/[0.055] text-sm hover:bg-[#fafaf7]"><Td><button onClick={() => onOpen(row.id)} className="text-left"><p className="font-extrabold text-[#1d2b22]">{row.name}</p><p className="mt-1 text-xs text-black/40">{row.memberId || `Customer #${row.id}`}</p></button></Td><Td><p>{row.email}</p><p className="mt-1 text-xs text-black/40">{row.phone || "—"}</p></Td><Td><strong className="text-base">{formatNumber(row.points)}</strong></Td><Td>{formatNumber(row.lifetimeEarned)}</Td><Td className="font-bold">{formatIDR(row.lifetimeSpending)}</Td><Td>{formatNumber(row.totalOrders)}</Td><Td>{formatDate(row.lastLoginAt)}</Td><Td><button onClick={() => onOpen(row.id)} className="inline-flex h-9 items-center gap-2 rounded-xl bg-[#132019] px-3 text-xs font-bold text-white"><Eye size={14} /> {isId ? "Detail" : "View"}</button></Td></tr>)}</tbody>
      </table>
    </div>
  );
}

function PointTable({ rows, onOpen, isId }: { rows: PointHistory[]; onOpen: (id: number) => void; isId: boolean }) {
  return <div className="overflow-x-auto"><table className="w-full min-w-[1050px] border-collapse"><thead><tr className="bg-[#fafaf7] text-left text-[11px] font-extrabold uppercase tracking-[0.11em] text-black/35"><Th>{isId ? "Tanggal" : "Date"}</Th><Th>Customer</Th><Th>{isId ? "Cabang" : "Branch"}</Th><Th>{isId ? "Tipe" : "Type"}</Th><Th>{isId ? "Perubahan" : "Change"}</Th><Th>{isId ? "Saldo" : "Balance"}</Th><Th>{isId ? "Keterangan" : "Description"}</Th></tr></thead><tbody>{rows.map((row) => <tr key={row.id} className="border-t border-black/[0.055] text-sm"><Td>{formatDate(row.createdAt)}</Td><Td><button onClick={() => onOpen(row.userId)} className="text-left"><p className="font-bold">{row.customerName}</p><p className="text-xs text-black/40">{row.memberId || row.customerEmail}</p></button></Td><Td>{row.branchName}</Td><Td><span className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold uppercase ${statusClass(row.type)}`}>{row.type}</span></Td><Td><strong className={row.points >= 0 ? "text-emerald-700" : "text-red-600"}>{row.points >= 0 ? "+" : ""}{formatNumber(row.points)}</strong></Td><Td className="font-bold">{formatNumber(row.balanceAfter)}</Td><Td><p>{row.description || "—"}</p>{row.orderCode && <p className="mt-1 text-xs text-black/35">{row.orderCode}</p>}</Td></tr>)}</tbody></table></div>;
}

function CouponTable({ rows, onOpen, isId }: { rows: CouponUsage[]; onOpen: (id: number) => void; isId: boolean }) {
  return <div className="overflow-x-auto"><table className="w-full min-w-[1050px] border-collapse"><thead><tr className="bg-[#fafaf7] text-left text-[11px] font-extrabold uppercase tracking-[0.11em] text-black/35"><Th>{isId ? "Dipakai" : "Used At"}</Th><Th>Customer</Th><Th>{isId ? "Promo / Kupon" : "Promo / Coupon"}</Th><Th>{isId ? "Cabang" : "Branch"}</Th><Th>Order</Th><Th>{isId ? "Diskon" : "Discount"}</Th></tr></thead><tbody>{rows.map((row) => <tr key={row.id} className="border-t border-black/[0.055] text-sm"><Td>{formatDate(row.createdAt)}</Td><Td>{row.userId ? <button onClick={() => onOpen(row.userId)} className="text-left"><p className="font-bold">{row.customerName}</p><p className="text-xs text-black/40">{row.memberId || row.customerEmail}</p></button> : row.customerName}</Td><Td><p className="font-bold">{row.couponTitle}</p><p className="mt-1 font-mono text-xs text-black/40">{row.couponCode || "AUTO"}</p></Td><Td>{row.branchName}</Td><Td className="font-semibold">{row.orderCode || "—"}</Td><Td className="font-extrabold text-emerald-700">{formatIDR(row.discountAmount)}</Td></tr>)}</tbody></table></div>;
}

function Th({ children }: { children?: React.ReactNode }) { return <th className="px-5 py-4">{children}</th>; }
function Td({ children, className = "" }: { children?: React.ReactNode; className?: string }) { return <td className={`px-5 py-4 align-middle text-black/65 ${className}`}>{children}</td>; }

function CustomerDetailModal({ detail, loading, isId, onClose, onAdjust }: { detail: CustomerDetail | null; loading: boolean; isId: boolean; onClose: () => void; onAdjust: () => void }) {
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/45 p-3 backdrop-blur-[2px] sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-[1420px] flex-col overflow-hidden rounded-[30px] bg-[#f7f7f4] shadow-2xl">
        <div className="flex items-center justify-between border-b border-black/[0.07] bg-white px-5 py-4 sm:px-7">
          <div className="flex min-w-0 items-center gap-3"><div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#132019] text-lg font-extrabold text-white">{detail?.customer.name?.slice(0, 1).toUpperCase() || "C"}</div><div className="min-w-0"><h3 className="truncate text-xl font-extrabold tracking-[-0.03em] text-[#1d2b22]">{detail?.customer.name || (isId ? "Detail Customer" : "Customer Detail")}</h3><p className="mt-1 text-xs text-black/40">{detail ? `${detail.customer.memberId || `Customer #${detail.customer.id}`} · ${isId ? "bergabung" : "joined"} ${formatDate(detail.customer.joinedAt, false)}` : "Loading..."}</p></div></div>
          <button onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-xl border border-black/[0.08] bg-white text-black/55"><X size={18} /></button>
        </div>

        {loading || !detail ? <div className="flex min-h-[560px] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-black/30" /></div> : (
          <div className="overflow-y-auto p-4 sm:p-6">
            <div className="grid gap-5 xl:grid-cols-[330px_1fr]">
              <aside className="rounded-[26px] border border-black/[0.07] bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between"><div><p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-black/35">Account Detail</p><h4 className="mt-2 text-lg font-extrabold text-[#1d2b22]">Customer Profile</h4></div><span className="rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-extrabold uppercase text-emerald-700">ACTIVE</span></div>
                <div className="mt-5 space-y-4"><ProfileRow icon={Mail} label="Email" value={detail.customer.email || "—"} /><ProfileRow icon={Phone} label={isId ? "Telepon" : "Phone"} value={detail.customer.phone || "—"} /><ProfileRow icon={BadgeCheck} label="Member ID" value={detail.customer.memberId || "—"} /><ProfileRow icon={CalendarDays} label="Last Login" value={formatDate(detail.customer.lastLoginAt)} /></div>
                <div className="mt-5 grid grid-cols-2 gap-2"><MiniStatus label="Email" value={detail.customer.emailVerifiedAt ? "Verified" : "Unverified"} ok={Boolean(detail.customer.emailVerifiedAt)} /><MiniStatus label={isId ? "Voucher" : "Vouchers"} value={String(detail.customer.claimedVoucherCount)} ok /></div>
              </aside>

              <div className="space-y-5">
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><DetailMetric label="Point Balance" value={formatNumber(detail.customer.points)} dark /><DetailMetric label="Lifetime Earned" value={formatNumber(detail.customer.lifetimeEarned)} /><DetailMetric label="Lifetime Redeemed" value={formatNumber(detail.customer.lifetimeRedeemed)} /><DetailMetric label="Paid Spend" value={formatIDR(detail.customer.lifetimeSpending)} /></div>
                <div className="flex justify-end"><button onClick={onAdjust} className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#132019] px-5 text-sm font-extrabold text-white"><Coins size={15} /> {isId ? "Adjust Poin" : "Adjust Points"}</button></div>
                <DetailSection icon={Coins} title={isId ? "Riwayat Poin" : "Point History"} subtitle={isId ? "Pergerakan poin terbaru customer." : "Latest point movements for this customer."}><DetailPointRows rows={detail.pointHistory} /></DetailSection>
                <DetailSection icon={TicketCheck} title={isId ? "Kupon Digunakan" : "Coupon Used"} subtitle={isId ? "Promo atau kupon yang pernah digunakan." : "Promotions or coupons previously used."}><DetailCouponRows rows={detail.couponUsage} /></DetailSection>
                <DetailSection icon={Gift} title={isId ? "Voucher Dimiliki" : "Claimed Vouchers"} subtitle={isId ? "Voucher yang sudah menjadi milik customer ini." : "Vouchers currently owned by this customer."}><ClaimRows rows={detail.claimedVouchers} /></DetailSection>
                <DetailSection icon={ReceiptText} title={isId ? "Order Terbaru" : "Recent Orders"} subtitle={isId ? "Aktivitas transaksi customer terbaru." : "Latest customer transaction activity."}><OrderRows rows={detail.recentOrders} /></DetailSection>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ProfileRow({ icon: Icon, label, value }: { icon: typeof Mail; label: string; value: string }) { return <div className="flex items-start gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f2f2ee] text-black/45"><Icon size={16} /></div><div className="min-w-0"><p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-black/35">{label}</p><p className="mt-1 break-words text-sm font-bold text-[#27362d]">{value}</p></div></div>; }
function MiniStatus({ label, value, ok }: { label: string; value: string; ok: boolean }) { return <div className="rounded-2xl bg-[#fafaf7] p-3"><p className="text-[9px] uppercase tracking-[0.11em] text-black/35">{label}</p><p className={`mt-1 text-xs font-extrabold ${ok ? "text-emerald-700" : "text-amber-700"}`}>{value}</p></div>; }
function DetailMetric({ label, value, dark = false }: { label: string; value: string; dark?: boolean }) { return <div className={`rounded-[22px] border p-5 ${dark ? "border-[#132019] bg-[#132019] text-white" : "border-black/[0.07] bg-white"}`}><p className={`text-[10px] font-extrabold uppercase tracking-[0.13em] ${dark ? "text-white/35" : "text-black/35"}`}>{label}</p><p className="mt-3 text-2xl font-extrabold tracking-[-0.04em]">{value}</p></div>; }
function DetailSection({ icon: Icon, title, subtitle, children }: { icon: typeof Coins; title: string; subtitle: string; children: React.ReactNode }) { return <section className="overflow-hidden rounded-[26px] border border-black/[0.07] bg-white"><div className="flex items-center justify-between border-b border-black/[0.06] px-5 py-4"><div><h4 className="text-base font-extrabold text-[#27362d]">{title}</h4><p className="mt-1 text-xs text-black/40">{subtitle}</p></div><Icon size={19} className="text-black/30" /></div>{children}</section>; }

function DetailPointRows({ rows }: { rows: CustomerDetail["pointHistory"] }) { if (!rows.length) return <EmptyLine />; return <div className="overflow-x-auto"><table className="w-full min-w-[820px]"><thead><tr className="bg-[#fafaf7] text-left text-[10px] uppercase tracking-[0.11em] text-black/35"><Th>Date</Th><Th>Branch</Th><Th>Type</Th><Th>Change</Th><Th>Balance</Th><Th>Description</Th></tr></thead><tbody>{rows.map((r) => <tr key={r.id} className="border-t border-black/[0.05] text-sm"><Td>{formatDate(r.createdAt)}</Td><Td>{r.branchName}</Td><Td><span className={`rounded-full px-2 py-1 text-[10px] font-extrabold uppercase ${statusClass(r.type)}`}>{r.type}</span></Td><Td><strong className={r.points >= 0 ? "text-emerald-700" : "text-red-600"}>{r.points >= 0 ? "+" : ""}{formatNumber(r.points)}</strong></Td><Td className="font-bold">{formatNumber(r.balanceAfter)}</Td><Td>{r.description || r.orderCode || "—"}</Td></tr>)}</tbody></table></div>; }
function DetailCouponRows({ rows }: { rows: CustomerDetail["couponUsage"] }) { if (!rows.length) return <EmptyLine />; return <div className="overflow-x-auto"><table className="w-full min-w-[760px]"><thead><tr className="bg-[#fafaf7] text-left text-[10px] uppercase tracking-[0.11em] text-black/35"><Th>Used At</Th><Th>Coupon</Th><Th>Branch</Th><Th>Order</Th><Th>Discount</Th></tr></thead><tbody>{rows.map((r) => <tr key={r.id} className="border-t border-black/[0.05] text-sm"><Td>{formatDate(r.createdAt)}</Td><Td><p className="font-bold">{r.couponTitle}</p><p className="font-mono text-xs text-black/35">{r.couponCode || "AUTO"}</p></Td><Td>{r.branchName}</Td><Td>{r.orderCode || "—"}</Td><Td className="font-extrabold text-emerald-700">{formatIDR(r.discountAmount)}</Td></tr>)}</tbody></table></div>; }
function ClaimRows({ rows }: { rows: CustomerDetail["claimedVouchers"] }) { if (!rows.length) return <EmptyLine />; return <div className="overflow-x-auto"><table className="w-full min-w-[760px]"><thead><tr className="bg-[#fafaf7] text-left text-[10px] uppercase tracking-[0.11em] text-black/35"><Th>Claimed At</Th><Th>Voucher</Th><Th>Expires</Th><Th>Status</Th><Th>Source</Th></tr></thead><tbody>{rows.map((r) => <tr key={r.id} className="border-t border-black/[0.05] text-sm"><Td>{formatDate(r.claimedAt)}</Td><Td><p className="font-bold">{r.voucherTitle}</p><p className="font-mono text-xs text-black/35">{r.couponCode || "—"}</p></Td><Td>{formatDate(r.validUntil)}</Td><Td><span className={`rounded-full px-2 py-1 text-[10px] font-extrabold uppercase ${statusClass(r.status)}`}>{r.status}</span></Td><Td className="capitalize">{r.source.replaceAll("_", " ")}</Td></tr>)}</tbody></table></div>; }
function OrderRows({ rows }: { rows: CustomerDetail["recentOrders"] }) { if (!rows.length) return <EmptyLine />; return <div className="overflow-x-auto"><table className="w-full min-w-[800px]"><thead><tr className="bg-[#fafaf7] text-left text-[10px] uppercase tracking-[0.11em] text-black/35"><Th>Order</Th><Th>Branch</Th><Th>Date</Th><Th>Payment</Th><Th>Status</Th><Th>Total</Th></tr></thead><tbody>{rows.map((r) => <tr key={r.id} className="border-t border-black/[0.05] text-sm"><Td className="font-bold">{r.orderCode}</Td><Td>{r.branchName}</Td><Td>{formatDate(r.createdAt)}</Td><Td><span className={`rounded-full px-2 py-1 text-[10px] font-extrabold ${statusClass(paymentLabel(r.paymentStatus).toLowerCase())}`}>{paymentLabel(r.paymentStatus)}</span></Td><Td><span className={`rounded-full px-2 py-1 text-[10px] font-extrabold uppercase ${statusClass(r.status)}`}>{r.status}</span></Td><Td className="font-extrabold">{formatIDR(r.total)}</Td></tr>)}</tbody></table></div>; }
function EmptyLine() { return <div className="px-5 py-8 text-center text-sm text-black/35">Belum ada data.</div>; }

function AdjustPointModal({ customer, points, reason, loading, isId, onPoints, onReason, onClose, onSave }: { customer: Customer; points: string; reason: string; loading: boolean; isId: boolean; onPoints: (v: string) => void; onReason: (v: string) => void; onClose: () => void; onSave: () => void }) {
  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"><div className="w-full max-w-xl rounded-[28px] bg-white p-6 shadow-2xl sm:p-7"><div className="flex items-start justify-between gap-4"><div><p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-black/35">Manual Adjustment</p><h3 className="mt-2 text-2xl font-extrabold tracking-[-0.04em] text-[#27362d]">{isId ? `Adjust Poin ${customer.name}` : `Adjust ${customer.name} Points`}</h3><p className="mt-1 text-sm text-black/40">{isId ? `Saldo saat ini ${formatNumber(customer.points)} poin.` : `Current balance ${formatNumber(customer.points)} points.`}</p></div><button onClick={onClose} disabled={loading} className="flex h-10 w-10 items-center justify-center rounded-xl border border-black/[0.08]"><X size={18} /></button></div><div className="mt-6"><label className="text-sm font-extrabold">{isId ? "Perubahan Poin" : "Point Change"}</label><input type="number" value={points} onChange={(e) => onPoints(e.target.value)} placeholder="Contoh: 500 atau -250" className="mt-2 h-14 w-full rounded-2xl border border-black/[0.1] bg-[#fafaf7] px-4 text-base outline-none focus:border-black/25" /><p className="mt-2 text-xs text-black/40">{isId ? "Positif menambah poin. Negatif mengurangi poin." : "Positive adds points. Negative deducts points."}</p></div><div className="mt-5"><label className="text-sm font-extrabold">{isId ? "Alasan" : "Reason"}</label><textarea value={reason} onChange={(e) => onReason(e.target.value)} rows={4} placeholder={isId ? "Alasan adjustment poin..." : "Reason for this point adjustment..."} className="mt-2 w-full resize-none rounded-2xl border border-black/[0.1] bg-[#fafaf7] p-4 text-sm outline-none focus:border-black/25" /></div><div className="mt-6 flex justify-end gap-2"><button onClick={onClose} disabled={loading} className="h-11 rounded-xl border border-black/[0.08] px-5 text-sm font-bold">{isId ? "Batal" : "Cancel"}</button><button onClick={onSave} disabled={loading} className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#132019] px-5 text-sm font-extrabold text-white disabled:opacity-50">{loading ? <Loader2 size={15} className="animate-spin" /> : <CircleDollarSign size={15} />}{isId ? "Simpan Adjustment" : "Save Adjustment"}</button></div></div></div>;
}
