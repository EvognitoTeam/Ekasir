"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BadgePercent,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Copy,
  Edit3,
  Gift,
  History,
  Loader2,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Tag,
  Ticket,
  Trash2,
  UserRoundCheck,
  Users,
  X,
  Zap,
} from "lucide-react";

import { useLanguageStore } from "@/store/language.store";
import { Toast } from "@/utils/toast";
import PromotionBuilder, {
  type BranchOption,
  type CategoryOption,
  type ProductOption,
  type PromoEditorData,
  emptyPromoForm,
  promoToForm,
} from "./PromotionBuilder";

type WorkspaceTab = "campaigns" | "vouchers" | "usage" | "claims";
type CampaignFilter = "all" | "active" | "scheduled" | "ended" | "automatic";
type BranchFilter = "all" | "global" | number;

type CustomerOption = { id: number; name: string; email: string; phone?: string | null; memberId?: string | null };
type PromoRow = PromoEditorData & {
  id: number;
  already_used: number;
  claim_count?: number;
  active_claim_count?: number;
  redeemed_claim_count?: number;
  createdAt?: string | null;
};

type UsageHistoryRow = {
  id: number;
  couponId: number;
  promoTitle?: string | null;
  promoCode?: string | null;
  orderId: number;
  orderCode?: string | null;
  branchName?: string | null;
  userId?: number | null;
  customerName?: string | null;
  customerEmail?: string | null;
  discountAmount: string | number;
  createdAt?: string | null;
};

type ClaimHistoryRow = {
  id: number;
  couponId: number;
  promoTitle?: string | null;
  promoCode?: string | null;
  userId: number;
  customerName?: string | null;
  customerEmail?: string | null;
  memberId?: string | null;
  source: string;
  status: string;
  claimedAt?: string | null;
  validUntil?: string | null;
  redeemedAt?: string | null;
  orderId?: number | null;
};

const applicationLabel: Record<string, string> = {
  coupon_code: "Coupon Code",
  automatic: "Automatic Promo",
  claimable_voucher: "Claimable Voucher",
};

const typeLabel: Record<string, string> = {
  fixed_order: "Nominal Tetap · Order",
  percentage_order: "Persentase · Order",
  fixed_item: "Nominal Tetap · Item",
  percentage_item: "Persentase · Item",
  special_price_qty: "Harga Khusus · Qty",
  bundle_fixed: "Paket · Nominal Tetap",
  bundle_percentage: "Paket · Persentase",
  buy_x_get_y: "Buy X Get Y",
};

function money(value: unknown) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(value ?? 0));
}

function dateText(value: unknown) {
  if (!value) return "—";
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(date);
}

function campaignState(promo: PromoRow): "active" | "scheduled" | "ended" | "inactive" {
  if (!promo.is_active) return "inactive";
  const now = Date.now();
  const start = promo.start_date ? new Date(promo.start_date).getTime() : null;
  const end = promo.expired_date ? new Date(promo.expired_date).getTime() : null;
  if (start && start > now) return "scheduled";
  if (end && end < now) return "ended";
  if (Number(promo.max_use || 0) > 0 && Number(promo.already_used || 0) >= Number(promo.max_use || 0)) return "ended";
  if (promo.promo_application === "claimable_voucher" && Number(promo.claim_total_quota || 0) > 0 && Number(promo.claim_count || 0) >= Number(promo.claim_total_quota || 0)) return "ended";
  return "active";
}

function benefitText(promo: PromoRow) {
  if (["percentage_order", "percentage_item", "bundle_percentage"].includes(promo.promo_type)) return `${Number(promo.discount_rate || 0)}% OFF`;
  if (["fixed_order", "fixed_item", "bundle_fixed"].includes(promo.promo_type)) return `${money(promo.discount_price)} OFF`;
  if (promo.promo_type === "special_price_qty") return `${promo.qty_per_deal || 1} item @ ${money(promo.promo_unit_price)}`;
  if (promo.promo_type === "buy_x_get_y") return "Buy X Get Y";
  return "Promotion";
}

function StateBadge({ state }: { state: ReturnType<typeof campaignState> }) {
  const cls = state === "active" ? "bg-emerald-50 text-emerald-700" : state === "scheduled" ? "bg-amber-50 text-amber-700" : state === "inactive" ? "bg-slate-100 text-slate-500" : "bg-red-50 text-red-600";
  return <span className={`rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.08em] ${cls}`}>{state}</span>;
}

function Toggle({ checked, busy, onChange }: { checked: boolean; busy?: boolean; onChange: () => void }) {
  return <button type="button" disabled={busy} onClick={onChange} className={`relative h-7 w-12 rounded-full transition ${checked ? "bg-[#17221b]" : "bg-black/15"} disabled:opacity-50`}><span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${checked ? "left-6" : "left-1"}`}/></button>;
}

function AssignVoucherModal({ voucher, customers, busy, onClose, onAssign }: { voucher: PromoRow | null; customers: CustomerOption[]; busy: boolean; onClose: () => void; onAssign: (userId: number) => Promise<void> }) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<number | null>(null);
  if (!voucher) return null;
  const filtered = customers.filter((customer) => `${customer.name} ${customer.email} ${customer.phone || ""} ${customer.memberId || ""}`.toLowerCase().includes(search.toLowerCase())).slice(0, 100);
  return <div className="fixed inset-0 z-[160] grid place-items-center bg-black/45 p-4 backdrop-blur-[2px]" onMouseDown={(e)=>{if(e.target===e.currentTarget&&!busy)onClose();}}><div className="w-full max-w-xl overflow-hidden rounded-[26px] bg-white shadow-2xl"><div className="flex items-start justify-between border-b border-black/8 px-5 py-4"><div><p className="text-[10px] font-black uppercase tracking-[0.16em] text-black/35">Assign Voucher</p><h3 className="mt-1 text-[20px] font-black text-[#17221b]">{voucher.title}</h3><p className="mt-1 font-mono text-[11px] font-bold text-black/45">{voucher.coupon_code}</p></div><button onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-xl border border-black/10"><X size={16}/></button></div><div className="p-5"><div className="relative"><Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-black/30"/><input value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="Cari nama, email, telepon, member ID..." className="h-11 w-full rounded-xl border border-black/10 bg-[#fafaf7] pl-10 pr-3 text-[12px] outline-none"/></div><div className="mt-3 max-h-72 space-y-1.5 overflow-y-auto">{filtered.map((customer)=><button key={customer.id} onClick={()=>setSelected(customer.id)} className={`flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left ${selected===customer.id?"border-[#17221b]/25 bg-[#f3f5ee]":"border-transparent bg-[#fafaf7] hover:border-black/10"}`}><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#17221b]"><Users size={15}/></span><span className="min-w-0 flex-1"><span className="block truncate text-[12px] font-black text-[#17221b]">{customer.name}</span><span className="mt-0.5 block truncate text-[10px] text-black/40">{customer.email}{customer.memberId ? ` · ${customer.memberId}` : ""}</span></span>{selected===customer.id?<CheckCircle2 size={17} className="text-emerald-600"/>:null}</button>)}</div></div><div className="flex justify-end gap-2 border-t border-black/8 px-5 py-4"><button onClick={onClose} disabled={busy} className="h-10 rounded-xl border border-black/10 px-4 text-[11px] font-black">Cancel</button><button onClick={()=>selected&&void onAssign(selected)} disabled={!selected||busy} className="flex h-10 items-center gap-2 rounded-xl bg-[#17221b] px-4 text-[11px] font-black text-white disabled:opacity-50">{busy?<Loader2 size={14} className="animate-spin"/>:<Send size={14}/>} Assign Voucher</button></div></div></div>;
}

export default function AdminPromosPage() {
  const locale = useLanguageStore((state) => state.locale);
  const isEn = locale === "en";
  const [tab, setTab] = useState<WorkspaceTab>("campaigns");
  const [promos, setPromos] = useState<PromoRow[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [usageHistory, setUsageHistory] = useState<UsageHistoryRow[]>([]);
  const [claimHistory, setClaimHistory] = useState<ClaimHistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<CampaignFilter>("all");
  const [branchFilter, setBranchFilter] = useState<BranchFilter>("all");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorInitial, setEditorInitial] = useState<PromoEditorData>(emptyPromoForm());
  const [editorKey, setEditorKey] = useState(0);
  const [toggleBusy, setToggleBusy] = useState<number | null>(null);
  const [assignVoucher, setAssignVoucher] = useState<PromoRow | null>(null);
  const [assignBusy, setAssignBusy] = useState(false);

  const load = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true); else setLoading(true);
    try {
      const [promoResponse, usageResponse, claimResponse] = await Promise.all([
        fetch("/api/pos/coupons", { cache: "no-store", credentials: "include" }),
        fetch("/api/pos/coupons/history?type=usage&limit=250", { cache: "no-store", credentials: "include" }),
        fetch("/api/pos/coupons/history?type=claims&limit=250", { cache: "no-store", credentials: "include" }),
      ]);
      const [result, usageResult, claimResult] = await Promise.all([promoResponse.json(), usageResponse.json(), claimResponse.json()]);
      if (!promoResponse.ok || !result.success) throw new Error(result.message || "Gagal memuat promosi.");
      setPromos(Array.isArray(result.data) ? result.data : []);
      setBranches(Array.isArray(result.meta?.branches) ? result.meta.branches : []);
      setCategories(Array.isArray(result.meta?.categories) ? result.meta.categories : []);
      setProducts(Array.isArray(result.meta?.products) ? result.meta.products : []);
      setCustomers(Array.isArray(result.meta?.customers) ? result.meta.customers : []);
      setUsageHistory(usageResponse.ok && usageResult.success && Array.isArray(usageResult.data) ? usageResult.data : []);
      setClaimHistory(claimResponse.ok && claimResult.success && Array.isArray(claimResult.data) ? claimResult.data : []);
    } catch (error) {
      Toast.fire({ icon: "error", title: error instanceof Error ? error.message : "Gagal memuat promosi." });
    } finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const counts = useMemo(() => ({
    total: promos.length,
    active: promos.filter((promo)=>campaignState(promo)==="active").length,
    automatic: promos.filter((promo)=>promo.promo_application==="automatic").length,
    vouchers: promos.filter((promo)=>promo.promo_application==="claimable_voucher").length,
    claims: claimHistory.filter((claim)=>claim.status!=="revoked").length,
  }), [promos, claimHistory]);

  const filteredCampaigns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return promos.filter((promo) => {
      if (promo.promo_application === "claimable_voucher") return false;
      const state = campaignState(promo);
      const matchesSearch = !q || `${promo.title} ${promo.coupon_code} ${promo.badge}`.toLowerCase().includes(q);
      const matchesFilter = filter === "all" || filter === state || (filter === "automatic" && promo.promo_application === "automatic");
      const ids = Array.isArray(promo.branch_ids) ? promo.branch_ids : [];
      const matchesBranch = branchFilter === "all" || (branchFilter === "global" ? ids.length === 0 : ids.includes(branchFilter));
      return matchesSearch && matchesFilter && matchesBranch;
    });
  }, [promos, search, filter, branchFilter]);

  const filteredVouchers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return promos.filter((promo) => promo.promo_application === "claimable_voucher" && (!q || `${promo.title} ${promo.coupon_code} ${promo.badge}`.toLowerCase().includes(q)));
  }, [promos, search]);

  const openCreate = () => { setEditorInitial(emptyPromoForm()); setEditorKey((v)=>v+1); setEditorOpen(true); };
  const openEdit = (promo: PromoRow) => { setEditorInitial(promoToForm(promo)); setEditorKey((v)=>v+1); setEditorOpen(true); };

  const savePromo = async (form: PromoEditorData) => {
    setSaving(true);
    try {
      const numeric = (value: string) => Number(value || 0);
      const payload = { ...form,
        discount_rate: numeric(form.discount_rate), discount_price: numeric(form.discount_price), max_discount: numeric(form.max_discount), min_purchase: numeric(form.min_purchase), min_total_items: numeric(form.min_total_items), qty_per_deal: Number(form.qty_per_deal || 1), promo_unit_price: numeric(form.promo_unit_price), max_use: numeric(form.max_use), max_use_per_user: numeric(form.max_use_per_user), daily_user_limit: numeric(form.daily_user_limit), monthly_user_limit: numeric(form.monthly_user_limit), yearly_user_limit: numeric(form.yearly_user_limit), claim_total_quota: numeric(form.claim_total_quota), claim_per_user_limit: Math.max(1, numeric(form.claim_per_user_limit)), valid_days_after_claim: numeric(form.valid_days_after_claim), priority: numeric(form.priority),
      };
      const response = await fetch(`/api/pos/coupons${form.id?`?id=${form.id}`:""}`, { method: form.id?"PUT":"POST", headers:{"Content-Type":"application/json"}, credentials:"include", body:JSON.stringify(payload) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Gagal menyimpan promosi.");
      Toast.fire({ icon:"success", title:result.message || "Promosi berhasil disimpan." }); setEditorOpen(false); await load(true);
    } catch (error) { Toast.fire({ icon:"error", title:error instanceof Error?error.message:"Gagal menyimpan promosi." }); throw error; } finally { setSaving(false); }
  };

  const deletePromo = async (promo: PromoRow) => {
    if (!window.confirm(`Hapus promo "${promo.title || promo.coupon_code}"?`)) return;
    const response = await fetch(`/api/pos/coupons?id=${promo.id}`, { method:"DELETE", credentials:"include" });
    const result = await response.json();
    if (!response.ok || !result.success) return Toast.fire({icon:"error",title:result.message||"Gagal menghapus promo."});
    Toast.fire({icon:"success",title:"Promosi dihapus."}); await load(true);
  };

  const togglePromo = async (promo: PromoRow) => {
    setToggleBusy(promo.id);
    try { const response=await fetch(`/api/pos/coupons?id=${promo.id}`,{method:"PATCH",headers:{"Content-Type":"application/json"},credentials:"include",body:JSON.stringify({is_active:!promo.is_active})}); const result=await response.json(); if(!response.ok||!result.success)throw new Error(result.message||"Gagal mengubah status."); setPromos((rows)=>rows.map((row)=>row.id===promo.id?{...row,is_active:!promo.is_active}:row)); Toast.fire({icon:"success",title:result.message}); } catch(error){Toast.fire({icon:"error",title:error instanceof Error?error.message:"Gagal mengubah status."});} finally{setToggleBusy(null);}
  };

  const assignToCustomer = async (userId: number) => {
    if (!assignVoucher) return;
    setAssignBusy(true);
    try { const response=await fetch("/api/pos/coupons/claims",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"include",body:JSON.stringify({coupon_id:assignVoucher.id,user_id:userId})}); const result=await response.json(); if(!response.ok||!result.success)throw new Error(result.message||"Gagal assign voucher."); Toast.fire({icon:"success",title:result.message}); setAssignVoucher(null); await load(true); } catch(error){Toast.fire({icon:"error",title:error instanceof Error?error.message:"Gagal assign voucher."});} finally{setAssignBusy(false);}
  };

  const revokeClaim = async (id: number) => {
    if(!window.confirm("Cabut claim voucher ini?")) return;
    const response=await fetch("/api/pos/coupons/claims",{method:"PATCH",headers:{"Content-Type":"application/json"},credentials:"include",body:JSON.stringify({id})}); const result=await response.json(); if(!response.ok||!result.success)return Toast.fire({icon:"error",title:result.message||"Gagal mencabut claim."}); Toast.fire({icon:"success",title:result.message}); await load(true);
  };

  const copyCode = async (code: string) => { await navigator.clipboard.writeText(code); Toast.fire({icon:"success",title:"Kode disalin."}); };

  const renderPromoRows = (rows: PromoRow[], voucherMode = false) => loading ? <div className="grid min-h-[280px] place-items-center"><Loader2 className="animate-spin text-black/30"/></div> : rows.length===0 ? <div className="grid min-h-[280px] place-items-center text-center"><div><Ticket size={34} className="mx-auto text-black/15"/><p className="mt-3 text-[14px] font-black text-[#17221b]">Belum ada data.</p></div></div> : <div className="divide-y divide-black/[0.06]">{rows.map((promo)=>{const state=campaignState(promo); const ids=Array.isArray(promo.branch_ids)?promo.branch_ids:[]; const scope=ids.length===0?"Semua outlet":ids.map((id)=>branches.find((b)=>b.id===id)?.name).filter(Boolean).join(", "); return <article key={promo.id} className="grid gap-4 px-5 py-4 transition hover:bg-[#fbfbf8] lg:grid-cols-[minmax(0,1.25fr)_minmax(180px,.6fr)_minmax(190px,.6fr)_auto] lg:items-center"><div className="flex min-w-0 items-start gap-3">{promo.thumbnail_image?<img src={promo.thumbnail_image} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover"/>:<div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#f3f5ee]"><BadgePercent size={20}/></div>}<div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate text-[14px] font-black text-[#17221b]">{promo.title||"Untitled"}</h3><StateBadge state={state}/>{promo.badge?<span className="rounded-full bg-[#d7f64b]/35 px-2 py-1 text-[8px] font-black uppercase">{promo.badge}</span>:null}</div><p className="mt-1 text-[12px] font-black text-[#17221b]">{benefitText(promo)}</p><p className="mt-1 text-[10px] text-black/40">{typeLabel[promo.promo_type]||promo.promo_type} · {scope}</p></div></div><div><p className="text-[9px] font-black uppercase tracking-[0.1em] text-black/30">{voucherMode?"Voucher":"Application"}</p><button onClick={()=>void copyCode(promo.coupon_code)} className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-black/[0.04] px-2.5 py-1.5 font-mono text-[10px] font-bold text-black/55"><Copy size={10}/>{promo.promo_application==="automatic"?"AUTO APPLY":promo.coupon_code}</button>{voucherMode?<p className="mt-1.5 text-[10px] text-black/40">Claims {Number(promo.claim_count||0)} / {Number(promo.claim_total_quota||0)>0?Number(promo.claim_total_quota):"Unlimited"}</p>:null}</div><div><p className="text-[9px] font-black uppercase tracking-[0.1em] text-black/30">{voucherMode?"Claim Window":"Period & Usage"}</p><p className="mt-1.5 text-[10px] font-bold text-[#17221b]">{voucherMode?`${dateText(promo.claim_start_date)} → ${dateText(promo.claim_end_date)}`:`${dateText(promo.start_date)} → ${dateText(promo.expired_date)}`}</p><p className="mt-1.5 text-[10px] text-black/40">{voucherMode?`Active ${Number(promo.active_claim_count||0)} · Redeemed ${Number(promo.redeemed_claim_count||0)}`:`Used ${Number(promo.already_used||0)} / ${Number(promo.max_use||0)>0?Number(promo.max_use):"Unlimited"}`}</p></div><div className="flex items-center gap-2 lg:justify-end"><Toggle checked={promo.is_active} busy={toggleBusy===promo.id} onChange={()=>void togglePromo(promo)}/>{voucherMode?<button onClick={()=>setAssignVoucher(promo)} title="Assign to customer" className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-100 bg-cyan-50 text-cyan-700"><UserRoundCheck size={14}/></button>:null}<button onClick={()=>openEdit(promo)} className="flex h-9 w-9 items-center justify-center rounded-xl border border-black/10"><Edit3 size={14}/></button><button onClick={()=>void deletePromo(promo)} className="flex h-9 w-9 items-center justify-center rounded-xl border border-red-100 bg-red-50 text-red-600"><Trash2 size={14}/></button></div></article>;})}</div>;

  return <div className="space-y-5 pb-12">
    <section className="rounded-[28px] border border-black/8 bg-white p-5 sm:p-6"><div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between"><div><div className="mb-2 flex items-center gap-2 text-emerald-700"><Sparkles size={14}/><span className="text-[10px] font-black uppercase tracking-[0.2em]">Marketing Workspace</span></div><h1 className="text-[32px] font-black tracking-[-0.055em] text-[#17221b] sm:text-[38px]">{isEn?"Promos & Events":"Promo & Event"}</h1><p className="mt-2 max-w-2xl text-[12px] leading-6 text-black/45">Campaign, voucher ownership, usage, dan claim history sekarang dikelola dalam satu workspace.</p></div><div className="flex flex-wrap gap-2"><button onClick={()=>void load(true)} disabled={refreshing} className="flex h-10 items-center gap-2 rounded-xl border border-black/10 px-4 text-[11px] font-black">{refreshing?<Loader2 size={14} className="animate-spin"/>:<RefreshCw size={14}/>} Refresh</button><button onClick={openCreate} className="flex h-10 items-center gap-2 rounded-xl bg-[#17221b] px-4 text-[11px] font-black text-white"><Plus size={14}/> New Promotion</button></div></div><div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5">{[["Total",counts.total,BadgePercent],["Active",counts.active,CheckCircle2],["Automatic",counts.automatic,Zap],["Voucher",counts.vouchers,Gift],["Claims",counts.claims,Users]].map(([label,value,Icon]:any)=><div key={label} className="rounded-2xl bg-[#f6f7f2] px-4 py-3"><div className="flex items-center justify-between"><p className="text-[9px] font-black uppercase tracking-[0.12em] text-black/35">{label}</p><Icon size={13} className="text-black/30"/></div><p className="mt-1 text-[22px] font-black text-[#17221b]">{value}</p></div>)}</div></section>

    <section className="overflow-hidden rounded-[24px] border border-black/8 bg-white"><div className="flex overflow-x-auto border-b border-black/8 px-3 pt-3">{([{id:"campaigns",label:"Campaigns",icon:BadgePercent},{id:"vouchers",label:"Voucher List",icon:Ticket},{id:"usage",label:"Usage History",icon:History},{id:"claims",label:"Claim History",icon:Users}] as const).map(({id,label,icon:Icon})=><button key={id} onClick={()=>setTab(id)} className={`flex h-11 shrink-0 items-center gap-2 border-b-2 px-4 text-[11px] font-black ${tab===id?"border-[#17221b] text-[#17221b]":"border-transparent text-black/35"}`}><Icon size={14}/>{label}</button>)}</div>
      {(tab==="campaigns"||tab==="vouchers")?<><div className="flex flex-col gap-3 border-b border-black/8 p-4 lg:flex-row lg:items-center lg:justify-between"><div className="relative min-w-0 flex-1 lg:max-w-lg"><Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-black/30"/><input value={search} onChange={(e)=>setSearch(e.target.value)} placeholder={tab==="vouchers"?"Cari voucher...":"Cari promo, kode, badge..."} className="h-10 w-full rounded-xl border border-black/10 bg-[#fafaf7] pl-10 pr-3 text-[12px] outline-none"/></div>{tab==="campaigns"?<div className="flex flex-wrap gap-1.5">{(["all","active","scheduled","ended","automatic"] as CampaignFilter[]).map((value)=><button key={value} onClick={()=>setFilter(value)} className={`h-9 rounded-xl px-3 text-[10px] font-black capitalize ${filter===value?"bg-[#17221b] text-white":"bg-[#f3f4ef] text-black/45"}`}>{value}</button>)}<div className="relative"><select value={String(branchFilter)} onChange={(e)=>setBranchFilter(e.target.value==="all"||e.target.value==="global"?e.target.value:Number(e.target.value))} className="h-9 appearance-none rounded-xl border border-black/10 bg-white pl-3 pr-8 text-[10px] font-black"><option value="all">Semua outlet</option><option value="global">Global</option>{branches.map((b)=><option key={b.id} value={b.id}>{b.name}</option>)}</select><ChevronDown size={12} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-black/35"/></div></div>:<div className="rounded-xl bg-cyan-50 px-3 py-2 text-[10px] font-bold text-cyan-800">Toggle ON/OFF tersedia per voucher · assign customer dari ikon akun</div>}</div>{renderPromoRows(tab==="campaigns"?filteredCampaigns:filteredVouchers,tab==="vouchers")}</>:null}

      {tab==="usage"?<div>{loading?<div className="grid min-h-[280px] place-items-center"><Loader2 className="animate-spin"/></div>:<div className="overflow-x-auto"><table className="min-w-full text-left"><thead className="bg-[#f8f8f4] text-[9px] font-black uppercase tracking-[0.1em] text-black/35"><tr><th className="px-5 py-3">Time</th><th className="px-5 py-3">Promotion</th><th className="px-5 py-3">Customer</th><th className="px-5 py-3">Order</th><th className="px-5 py-3">Outlet</th><th className="px-5 py-3 text-right">Discount</th></tr></thead><tbody className="divide-y divide-black/[0.06]">{usageHistory.map((row)=><tr key={row.id} className="text-[11px]"><td className="whitespace-nowrap px-5 py-3 text-black/45">{dateText(row.createdAt)}</td><td className="px-5 py-3"><p className="font-black text-[#17221b]">{row.promoTitle||"Promo"}</p><p className="font-mono text-[9px] text-black/35">{row.promoCode}</p></td><td className="px-5 py-3"><p className="font-bold">{row.customerName||"Guest"}</p><p className="text-[9px] text-black/35">{row.customerEmail||"—"}</p></td><td className="px-5 py-3 font-mono font-bold">{row.orderCode||`#${row.orderId}`}</td><td className="px-5 py-3">{row.branchName||"Main"}</td><td className="px-5 py-3 text-right font-black text-emerald-700">-{money(row.discountAmount)}</td></tr>)}</tbody></table>{usageHistory.length===0?<div className="grid min-h-[260px] place-items-center text-[12px] text-black/35">Belum ada usage history.</div>:null}</div>}</div>:null}

      {tab==="claims"?<div>{loading?<div className="grid min-h-[280px] place-items-center"><Loader2 className="animate-spin"/></div>:<div className="overflow-x-auto"><table className="min-w-full text-left"><thead className="bg-[#f8f8f4] text-[9px] font-black uppercase tracking-[0.1em] text-black/35"><tr><th className="px-5 py-3">Claimed</th><th className="px-5 py-3">Voucher</th><th className="px-5 py-3">Customer</th><th className="px-5 py-3">Source</th><th className="px-5 py-3">Valid Until</th><th className="px-5 py-3">Status</th><th className="px-5 py-3"></th></tr></thead><tbody className="divide-y divide-black/[0.06]">{claimHistory.map((row)=><tr key={row.id} className="text-[11px]"><td className="whitespace-nowrap px-5 py-3 text-black/45">{dateText(row.claimedAt)}</td><td className="px-5 py-3"><p className="font-black text-[#17221b]">{row.promoTitle||"Voucher"}</p><p className="font-mono text-[9px] text-black/35">{row.promoCode}</p></td><td className="px-5 py-3"><p className="font-bold">{row.customerName||`User #${row.userId}`}</p><p className="text-[9px] text-black/35">{row.customerEmail||row.memberId||"—"}</p></td><td className="px-5 py-3"><span className="rounded-lg bg-[#f3f5ee] px-2 py-1 text-[9px] font-black">{row.source==="admin_assign"?"Admin Assign":"Customer Claim"}</span></td><td className="px-5 py-3">{dateText(row.validUntil)}</td><td className="px-5 py-3"><span className={`rounded-full px-2 py-1 text-[9px] font-black uppercase ${row.status==="active"?"bg-emerald-50 text-emerald-700":row.status==="redeemed"?"bg-blue-50 text-blue-700":row.status==="revoked"?"bg-red-50 text-red-600":"bg-slate-100 text-slate-500"}`}>{row.status}</span></td><td className="px-5 py-3 text-right">{row.status==="active"?<button onClick={()=>void revokeClaim(row.id)} className="rounded-lg border border-red-100 bg-red-50 px-2.5 py-1.5 text-[9px] font-black text-red-600">Revoke</button>:null}</td></tr>)}</tbody></table>{claimHistory.length===0?<div className="grid min-h-[260px] place-items-center text-[12px] text-black/35">Belum ada claim history.</div>:null}</div>}</div>:null}
    </section>

    <PromotionBuilder key={editorKey} open={editorOpen} initial={editorInitial} branches={branches} categories={categories} products={products} saving={saving} onClose={()=>!saving&&setEditorOpen(false)} onSave={savePromo}/>
    <AssignVoucherModal voucher={assignVoucher} customers={customers} busy={assignBusy} onClose={()=>!assignBusy&&setAssignVoucher(null)} onAssign={assignToCustomer}/>
  </div>;
}
