"use client";

import { useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  Gift,
  ImagePlus,
  Loader2,
  Sparkles,
  Ticket,
  X,
} from "lucide-react";

export type BranchOption = { id: number; name: string; branch_slug: string };
export type CategoryOption = { id: number; name: string; branch_id: number | null };
export type ProductVariantOption = { id: number; label: string; group: string };
export type ProductOption = {
  id: number;
  name: string;
  branch_id: number | null;
  category_id: number;
  price: number;
  image?: string | null;
  variants?: ProductVariantOption[];
};

type Requirement = { product_id: number; qty: number };

export type PromoEditorData = {
  id?: number;
  title: string;
  description: string;
  terms: string;
  coupon_code: string;
  promo_application: "coupon_code" | "automatic" | "claimable_voucher";
  promo_type:
    | "fixed_order"
    | "percentage_order"
    | "fixed_item"
    | "percentage_item"
    | "special_price_qty"
    | "bundle_fixed"
    | "bundle_percentage"
    | "buy_x_get_y";
  discount_rate: string;
  discount_price: string;
  max_discount: string;
  min_purchase: string;
  min_total_items: string;
  qty_per_deal: string;
  promo_unit_price: string;
  repeatable: boolean;
  max_use: string;
  max_use_per_user: string;
  daily_user_limit: string;
  monthly_user_limit: string;
  yearly_user_limit: string;
  claim_total_quota: string;
  claim_per_user_limit: string;
  claim_start_date: string;
  claim_end_date: string;
  valid_days_after_claim: string;
  start_date: string;
  expired_date: string;
  active_days: number[];
  branch_ids: number[];
  target_product_ids: number[];
  target_category_ids: number[];
  excluded_product_ids: number[];
  excluded_category_ids: number[];
  target_variant_ids: number[];
  required_items: Requirement[];
  reward_items: Requirement[];
  is_member_only: boolean;
  first_order_only: boolean;
  stackable: boolean;
  is_active: boolean;
  badge: string;
  priority: string;
  banner_image: string;
  thumbnail_image: string;
};

export function emptyPromoForm(): PromoEditorData {
  return {
    title: "",
    description: "",
    terms: "",
    coupon_code: "",
    promo_application: "coupon_code",
    promo_type: "percentage_order",
    discount_rate: "10",
    discount_price: "",
    max_discount: "",
    min_purchase: "0",
    min_total_items: "0",
    qty_per_deal: "1",
    promo_unit_price: "",
    repeatable: false,
    max_use: "0",
    max_use_per_user: "0",
    daily_user_limit: "0",
    monthly_user_limit: "0",
    yearly_user_limit: "0",
    claim_total_quota: "0",
    claim_per_user_limit: "1",
    claim_start_date: "",
    claim_end_date: "",
    valid_days_after_claim: "0",
    start_date: "",
    expired_date: "",
    active_days: [1, 2, 3, 4, 5, 6, 0],
    branch_ids: [],
    target_product_ids: [],
    target_category_ids: [],
    excluded_product_ids: [],
    excluded_category_ids: [],
    target_variant_ids: [],
    required_items: [],
    reward_items: [],
    is_member_only: false,
    first_order_only: false,
    stackable: false,
    is_active: true,
    badge: "",
    priority: "0",
    banner_image: "",
    thumbnail_image: "",
  };
}

function asDateTimeLocal(value: unknown) {
  if (!value) return "";
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export function promoToForm(promo: any): PromoEditorData {
  const app = promo.promo_application || (promo.is_claimable ? "claimable_voucher" : promo.is_auto_apply ? "automatic" : "coupon_code");
  const type = promo.promo_type || (Number(promo.discount_rate || 0) > 0 ? "percentage_order" : "fixed_order");
  return {
    ...emptyPromoForm(),
    id: Number(promo.id),
    title: promo.title || "",
    description: promo.description || "",
    terms: promo.terms || "",
    coupon_code: promo.coupon_code || "",
    promo_application: app,
    promo_type: type,
    discount_rate: String(promo.discount_rate ?? ""),
    discount_price: String(promo.discount_price ?? ""),
    max_discount: String(promo.max_discount ?? ""),
    min_purchase: String(promo.min_purchase ?? 0),
    min_total_items: String(promo.min_total_items ?? 0),
    qty_per_deal: String(promo.qty_per_deal ?? 1),
    promo_unit_price: String(promo.promo_unit_price ?? ""),
    repeatable: Boolean(promo.repeatable),
    max_use: String(promo.max_use ?? 0),
    max_use_per_user: String(promo.max_use_per_user ?? 0),
    daily_user_limit: String(promo.daily_user_limit ?? 0),
    monthly_user_limit: String(promo.monthly_user_limit ?? 0),
    yearly_user_limit: String(promo.yearly_user_limit ?? 0),
    claim_total_quota: String(promo.claim_total_quota ?? 0),
    claim_per_user_limit: String(promo.claim_per_user_limit ?? 1),
    claim_start_date: asDateTimeLocal(promo.claim_start_date),
    claim_end_date: asDateTimeLocal(promo.claim_end_date),
    valid_days_after_claim: String(promo.valid_days_after_claim ?? 0),
    start_date: asDateTimeLocal(promo.start_date),
    expired_date: asDateTimeLocal(promo.expired_date),
    active_days: Array.isArray(promo.active_days) && promo.active_days.length ? promo.active_days.map(Number) : [1, 2, 3, 4, 5, 6, 0],
    branch_ids: Array.isArray(promo.branch_ids) ? promo.branch_ids.map(Number) : [],
    target_product_ids: Array.isArray(promo.target_product_ids) ? promo.target_product_ids.map(Number) : Array.isArray(promo.applicable_items) ? promo.applicable_items.map(Number) : [],
    target_category_ids: Array.isArray(promo.target_category_ids) ? promo.target_category_ids.map(Number) : [],
    excluded_product_ids: Array.isArray(promo.excluded_product_ids) ? promo.excluded_product_ids.map(Number) : [],
    excluded_category_ids: Array.isArray(promo.excluded_category_ids) ? promo.excluded_category_ids.map(Number) : [],
    target_variant_ids: Array.isArray(promo.target_variant_ids) ? promo.target_variant_ids.map(Number) : [],
    required_items: Array.isArray(promo.required_items) ? promo.required_items : [],
    reward_items: Array.isArray(promo.reward_items) ? promo.reward_items : [],
    is_member_only: Boolean(promo.is_member_only),
    first_order_only: Boolean(promo.first_order_only),
    stackable: Boolean(promo.stackable),
    is_active: promo.is_active !== false && Number(promo.is_active) !== 0,
    badge: promo.badge || "",
    priority: String(promo.priority ?? 0),
    banner_image: promo.banner_image || "",
    thumbnail_image: promo.thumbnail_image || promo.image || "",
  };
}

const typeOptions = [
  ["fixed_order", "Nominal Tetap · Order"],
  ["percentage_order", "Persentase · Order"],
  ["fixed_item", "Nominal Tetap · Item Tertentu"],
  ["percentage_item", "Persentase · Item Tertentu"],
  ["special_price_qty", "Harga Khusus · Qty / Kelipatan"],
  ["bundle_fixed", "Paket · Nominal Tetap"],
  ["bundle_percentage", "Paket · Persentase"],
  ["buy_x_get_y", "Buy X Get Y"],
] as const;

const dayOptions = [[1, "Sen"], [2, "Sel"], [3, "Rab"], [4, "Kam"], [5, "Jum"], [6, "Sab"], [0, "Min"]] as const;
const inputClass = "h-11 w-full rounded-xl border border-black/10 bg-[#fbfbf8] px-3.5 text-[13px] font-medium text-[#17221b] outline-none transition focus:border-[#17221b]/35 focus:bg-white";
const labelClass = "mb-1.5 block text-[11px] font-black uppercase tracking-[0.08em] text-[#27342c]";
const sectionClass = "rounded-[22px] border border-black/8 bg-white p-4 sm:p-5";

function ToggleRow({ checked, onChange, title, description, disabled = false }: { checked: boolean; onChange: (value: boolean) => void; title: string; description: string; disabled?: boolean }) {
  return <button type="button" disabled={disabled} onClick={() => onChange(!checked)} className={`flex w-full items-start gap-3 rounded-xl border px-3.5 py-3 text-left transition ${checked ? "border-[#17221b]/20 bg-[#f3f5ee]" : "border-transparent bg-[#fafaf7]"} ${disabled ? "cursor-not-allowed opacity-50" : "hover:border-black/10"}`}>
    <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${checked ? "border-[#17221b] bg-[#17221b] text-white" : "border-black/25 bg-white"}`}>{checked ? <Check size={13} strokeWidth={3} /> : null}</span>
    <span><span className="block text-[13px] font-extrabold text-[#17221b]">{title}</span><span className="mt-0.5 block text-[11px] leading-5 text-black/45">{description}</span></span>
  </button>;
}

function CheckboxItem({ checked, onChange, title, meta, tone = "default" }: { checked: boolean; onChange: () => void; title: string; meta?: string; tone?: "default" | "danger" | "reward" }) {
  return <button type="button" onClick={onChange} className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${checked ? tone === "danger" ? "border-red-200 bg-red-50" : tone === "reward" ? "border-emerald-200 bg-emerald-50" : "border-[#17221b]/20 bg-[#f3f5ee]" : "border-transparent bg-[#fafaf7] hover:border-black/10"}`}>
    <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${checked ? "border-[#17221b] bg-[#17221b] text-white" : "border-black/25 bg-white"}`}>{checked ? <Check size={10} strokeWidth={3} /> : null}</span>
    <span className="min-w-0 flex-1 truncate text-[12px] font-bold text-[#17221b]">{title}</span>{meta ? <span className="shrink-0 text-[10px] font-semibold text-black/35">{meta}</span> : null}
  </button>;
}

function RequirementList({ title, items, products, onChange, reward = false }: { title: string; items: Requirement[]; products: ProductOption[]; onChange: (items: Requirement[]) => void; reward?: boolean }) {
  const selected = new Map(items.map((item) => [item.product_id, item.qty]));
  return <div><p className={`mb-2 text-[10px] font-black uppercase tracking-[0.12em] ${reward ? "text-emerald-700" : "text-black/45"}`}>{title}</p><div className="max-h-52 space-y-1.5 overflow-y-auto rounded-xl bg-[#f7f7f3] p-2">{products.map((product) => { const qty = selected.get(product.id) || 0; return <div key={product.id} className={`flex items-center gap-2.5 rounded-lg border px-2.5 py-2 ${qty ? reward ? "border-emerald-200 bg-emerald-50" : "border-black/10 bg-white" : "border-transparent bg-white/70"}`}><button type="button" onClick={() => qty ? onChange(items.filter((item) => item.product_id !== product.id)) : onChange([...items, { product_id: product.id, qty: 1 }])} className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${qty ? "border-[#17221b] bg-[#17221b] text-white" : "border-black/25 bg-white"}`}>{qty ? <Check size={10} strokeWidth={3}/> : null}</button><span className="min-w-0 flex-1 truncate text-[12px] font-bold text-[#17221b]">{product.name}</span>{qty ? <input type="number" min={1} value={qty} onChange={(event) => onChange(items.map((item) => item.product_id === product.id ? { ...item, qty: Math.max(1, Number(event.target.value) || 1) } : item))} className="h-8 w-16 rounded-lg border border-black/10 bg-white px-1 text-center text-[12px] font-bold outline-none"/> : null}</div>; })}</div></div>;
}

export default function PromotionBuilder({ open, initial, branches, categories, products, saving, onClose, onSave }: { open: boolean; initial: PromoEditorData; branches: BranchOption[]; categories: CategoryOption[]; products: ProductOption[]; saving: boolean; onClose: () => void; onSave: (data: PromoEditorData) => Promise<void> }) {
  const [form, setForm] = useState<PromoEditorData>(initial);
  const [uploading, setUploading] = useState<"banner" | "thumbnail" | null>(null);
  const [error, setError] = useState("");

  const selectedTargetProducts = useMemo(
    () => products.filter((product) => form.target_product_ids.includes(product.id)),
    [products, form.target_product_ids],
  );
  const selectedVariantGroups = useMemo(
    () => selectedTargetProducts.filter((product) => (product.variants?.length || 0) > 0),
    [selectedTargetProducts],
  );
  const eligibleVariantIds = useMemo(
    () => new Set(selectedVariantGroups.flatMap((product) => (product.variants || []).map((variant) => variant.id))),
    [selectedVariantGroups],
  );
  if (!open) return null;

  const update = <K extends keyof PromoEditorData>(key: K, value: PromoEditorData[K]) => setForm((current) => ({ ...current, [key]: value }));
  const toggleNumber = (key: "branch_ids" | "target_category_ids" | "excluded_product_ids" | "excluded_category_ids" | "target_variant_ids", id: number) => {
    const values = form[key];
    update(key, (values.includes(id) ? values.filter((value) => value !== id) : [...values, id]) as any);
  };
  const toggleTargetProduct = (productId: number) => {
    setForm((current) => {
      const isSelected = current.target_product_ids.includes(productId);
      if (!isSelected) {
        return { ...current, target_product_ids: [...current.target_product_ids, productId] };
      }

      const productVariantIds = new Set(
        products.find((product) => product.id === productId)?.variants?.map((variant) => variant.id) || [],
      );
      return {
        ...current,
        target_product_ids: current.target_product_ids.filter((id) => id !== productId),
        target_variant_ids: current.target_variant_ids.filter((id) => !productVariantIds.has(id)),
      };
    });
  };

  const generateCode = () => update("coupon_code", `${form.promo_application === "claimable_voucher" ? "VCHR" : "PROMO"}${Math.random().toString(36).slice(2, 8).toUpperCase()}`);
  const uploadMedia = async (kind: "banner" | "thumbnail", file?: File) => {
    if (!file) return;
    setUploading(kind); setError("");
    try {
      const data = new FormData(); data.append("file", file); data.append("kind", kind);
      const response = await fetch("/api/pos/coupons/media", { method: "POST", body: data, credentials: "include" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Upload gagal.");
      update(kind === "banner" ? "banner_image" : "thumbnail_image", result.data.url);
    } catch (uploadError) { setError(uploadError instanceof Error ? uploadError.message : "Upload gagal."); } finally { setUploading(null); }
  };

  const percentageType = ["percentage_order", "percentage_item", "bundle_percentage"].includes(form.promo_type);
  const fixedType = ["fixed_order", "fixed_item", "bundle_fixed"].includes(form.promo_type);
  const bundleType = ["bundle_fixed", "bundle_percentage", "buy_x_get_y"].includes(form.promo_type);
  const targetedType = ["fixed_item", "percentage_item", "special_price_qty"].includes(form.promo_type);

  const submit = async () => {
    setError("");
    if (!form.title.trim()) return setError("Promotion Name wajib diisi.");
    if (form.promo_application === "coupon_code" && !form.coupon_code.trim()) return setError("Coupon Code wajib diisi.");
    if (percentageType && (!(Number(form.discount_rate) > 0) || Number(form.discount_rate) > 100)) return setError("Discount (%) harus 1 sampai 100.");
    if (fixedType && !(Number(form.discount_price) > 0)) return setError("Nominal promo harus lebih dari Rp0.");
    if (form.promo_type === "special_price_qty" && (!(Number(form.qty_per_deal) > 0) || Number(form.promo_unit_price) < 0)) return setError("Qty per Deal dan Promo Unit Price wajib valid.");
    if (bundleType && form.required_items.length === 0) return setError("Bundle membutuhkan Required Items.");
    if (form.promo_type === "buy_x_get_y" && form.reward_items.length === 0) return setError("Buy X Get Y membutuhkan Reward Items.");
    if (form.promo_application === "claimable_voucher" && Number(form.claim_per_user_limit) < 1) return setError("Claim Quota / Customer minimal 1.");
    await onSave({
      ...form,
      target_variant_ids: targetedType
        ? form.target_variant_ids.filter((variantId) => eligibleVariantIds.has(variantId))
        : [],
    });
  };

  return <div className="fixed inset-0 z-[140] flex items-center justify-center bg-black/45 p-3 backdrop-blur-[2px] sm:p-5" onMouseDown={(e) => { if (e.target === e.currentTarget && !saving) onClose(); }}>
    <div className="flex max-h-[92vh] w-full max-w-[1280px] flex-col overflow-hidden rounded-[28px] border border-white/40 bg-[#f6f7f2] shadow-2xl">
      <header className="flex shrink-0 items-center justify-between border-b border-black/8 bg-white px-5 py-4 sm:px-6">
        <div><p className="text-[9px] font-black uppercase tracking-[0.22em] text-black/35">Promotion Builder</p><h2 className="mt-1 text-[22px] font-black tracking-[-0.04em] text-[#17221b]">{form.id ? "Edit Promotion" : "New Promotion"}</h2></div>
        <button type="button" onClick={onClose} disabled={saving} className="flex h-10 w-10 items-center justify-center rounded-xl border border-black/10 bg-white text-[#17221b] hover:bg-black/5"><X size={18}/></button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
        <div className="space-y-4">
          {error ? <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[12px] font-bold text-red-700">{error}</div> : null}

          <section className="grid gap-4 lg:grid-cols-[1.1fr_.9fr]">
            <div className={sectionClass}><div className="grid gap-3 sm:grid-cols-2"><div className="sm:col-span-2"><label className={labelClass}>Promotion Name</label><input className={inputClass} placeholder="Weekend Coffee 20%" value={form.title} onChange={(e)=>update("title",e.target.value)}/></div><div><label className={labelClass}>Application</label><div className="relative"><select className={`${inputClass} appearance-none pr-9`} value={form.promo_application} onChange={(e)=>update("promo_application",e.target.value as PromoEditorData["promo_application"])}><option value="coupon_code">Coupon Code</option><option value="automatic">Automatic Promo</option><option value="claimable_voucher">Claimable Voucher</option></select><ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-black/35"/></div></div><div><label className={labelClass}>Type</label><div className="relative"><select className={`${inputClass} appearance-none pr-9`} value={form.promo_type} onChange={(e)=>update("promo_type",e.target.value as PromoEditorData["promo_type"])}>{typeOptions.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select><ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-black/35"/></div></div>{form.promo_application !== "automatic" ? <div className="sm:col-span-2"><label className={labelClass}>{form.promo_application === "claimable_voucher" ? "Voucher Code" : "Coupon Code"}</label><div className="flex gap-2"><input className={`${inputClass} font-black uppercase tracking-[0.08em]`} placeholder={form.promo_application === "claimable_voucher" ? "VCHR6JLR" : "WEEKEND20"} value={form.coupon_code} onChange={(e)=>update("coupon_code",e.target.value.toUpperCase().replace(/\s/g,""))}/><button type="button" onClick={generateCode} className="h-11 shrink-0 rounded-xl border border-black/10 bg-white px-4 text-[11px] font-black">Generate</button></div></div> : null}<div className="sm:col-span-2"><label className={labelClass}>Description</label><textarea rows={2} className="w-full rounded-xl border border-black/10 bg-[#fbfbf8] px-3.5 py-3 text-[13px] outline-none" value={form.description} onChange={(e)=>update("description",e.target.value)}/></div><div className="sm:col-span-2"><label className={labelClass}>Terms & Conditions</label><textarea rows={2} className="w-full rounded-xl border border-black/10 bg-[#fbfbf8] px-3.5 py-3 text-[13px] outline-none" value={form.terms} onChange={(e)=>update("terms",e.target.value)}/></div></div></div>
            <div className={sectionClass}><div className="grid gap-3 sm:grid-cols-2">{percentageType ? <><div><label className={labelClass}>Discount (%)</label><input type="number" min={1} max={100} className={inputClass} value={form.discount_rate} onChange={(e)=>update("discount_rate",e.target.value)}/></div><div><label className={labelClass}>Maximum Discount</label><input type="number" min={0} className={inputClass} placeholder="50000" value={form.max_discount} onChange={(e)=>update("max_discount",e.target.value)}/></div></> : null}{fixedType ? <div className="sm:col-span-2"><label className={labelClass}>Discount Nominal (Rp)</label><input type="number" min={0} className={inputClass} value={form.discount_price} onChange={(e)=>update("discount_price",e.target.value)}/></div> : null}{form.promo_type === "special_price_qty" ? <><div><label className={labelClass}>Qty per Deal</label><input type="number" min={1} className={inputClass} value={form.qty_per_deal} onChange={(e)=>update("qty_per_deal",e.target.value)}/></div><div><label className={labelClass}>Promo Unit Price</label><input type="number" min={0} className={inputClass} value={form.promo_unit_price} onChange={(e)=>update("promo_unit_price",e.target.value)}/></div></> : null}<div><label className={labelClass}>Minimum Order</label><input type="number" min={0} className={inputClass} value={form.min_purchase} onChange={(e)=>update("min_purchase",e.target.value)}/></div><div><label className={labelClass}>Minimum Total Items</label><input type="number" min={0} className={inputClass} value={form.min_total_items} onChange={(e)=>update("min_total_items",e.target.value)}/></div><div><label className={labelClass}>Total Usage Limit</label><input type="number" min={0} className={inputClass} value={form.max_use} onChange={(e)=>update("max_use",e.target.value)}/></div><div><label className={labelClass}>Per Customer Limit</label><input type="number" min={0} className={inputClass} value={form.max_use_per_user} onChange={(e)=>update("max_use_per_user",e.target.value)}/></div><div><label className={labelClass}>Start</label><input type="datetime-local" className={inputClass} value={form.start_date} onChange={(e)=>update("start_date",e.target.value)}/></div><div><label className={labelClass}>End</label><input type="datetime-local" className={inputClass} value={form.expired_date} onChange={(e)=>update("expired_date",e.target.value)}/></div><div className="sm:col-span-2"><label className={labelClass}>Days</label><div className="flex flex-wrap gap-1.5">{dayOptions.map(([day,label])=>{const active=form.active_days.includes(day);return <button key={day} type="button" onClick={()=>update("active_days",active?form.active_days.filter((item)=>item!==day):[...form.active_days,day])} className={`h-9 min-w-10 rounded-xl px-2.5 text-[11px] font-black ${active?"bg-[#17221b] text-white":"border border-black/10 bg-white text-black/45"}`}>{label}</button>;})}</div></div></div></div>
          </section>

          {form.promo_application === "claimable_voucher" ? <section className="rounded-[22px] border border-cyan-200 bg-cyan-50/70 p-4 sm:p-5"><div className="flex items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-100 text-cyan-700"><Ticket size={18}/></span><div><h3 className="text-[16px] font-black text-[#17313a]">Claimable Voucher</h3><p className="mt-1 text-[11px] leading-5 text-cyan-800/70">Setiap claim menjadi voucher milik customer. Satu claim selesai setelah satu redemption.</p></div></div><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><div><label className={labelClass}>Total Claim Quota</label><input type="number" min={0} className={inputClass} placeholder="0 = Unlimited" value={form.claim_total_quota} onChange={(e)=>update("claim_total_quota",e.target.value)}/></div><div><label className={labelClass}>Claim Quota / Customer</label><input type="number" min={1} className={inputClass} value={form.claim_per_user_limit} onChange={(e)=>update("claim_per_user_limit",e.target.value)}/></div><div><label className={labelClass}>Claim Starts</label><input type="datetime-local" className={inputClass} value={form.claim_start_date} onChange={(e)=>update("claim_start_date",e.target.value)}/></div><div><label className={labelClass}>Claim Ends</label><input type="datetime-local" className={inputClass} value={form.claim_end_date} onChange={(e)=>update("claim_end_date",e.target.value)}/></div><div className="sm:col-span-2 lg:col-span-4"><label className={labelClass}>Voucher Valid After Claim (days)</label><input type="number" min={0} className={inputClass} placeholder="0 = mengikuti promotion end date" value={form.valid_days_after_claim} onChange={(e)=>update("valid_days_after_claim",e.target.value)}/></div></div></section> : null}

          <section className={sectionClass}><div className="mb-3"><h3 className="text-[16px] font-black text-[#17221b]">Promo Media</h3><p className="mt-1 text-[11px] text-black/40">Banner dan thumbnail untuk halaman promo/customer.</p></div><div className="grid gap-3 md:grid-cols-2">{(["banner","thumbnail"] as const).map((kind)=>{const url=kind==="banner"?form.banner_image:form.thumbnail_image;return <label key={kind} className="cursor-pointer rounded-2xl border border-dashed border-black/15 p-2.5"><span className="mb-2 block text-[10px] font-black uppercase tracking-[0.12em] text-black/40">{kind === "banner" ? "Banner" : "Thumbnail"}</span><div className={`relative flex overflow-hidden rounded-xl bg-[#eef0eb] ${kind==="banner"?"aspect-[3/1]":"aspect-[2.2/1]"}`}>{url?<img src={url} alt="promo" className="h-full w-full object-cover"/>:<div className="m-auto flex items-center gap-2 text-black/35"><ImagePlus size={20}/><span className="text-[11px] font-semibold">Upload {kind}</span></div>}{uploading===kind?<div className="absolute inset-0 grid place-items-center bg-white/80"><Loader2 size={18} className="animate-spin"/></div>:null}</div><input hidden type="file" accept="image/*" onChange={(e)=>void uploadMedia(kind,e.target.files?.[0])}/></label>;})}</div></section>

          {targetedType ? <section className={sectionClass}><div className="mb-3"><h3 className="text-[16px] font-black text-[#17221b]">Target Items / Categories</h3><p className="mt-1 text-[11px] text-black/40">Target kosong = semua item, kecuali item/category yang di-exclude.</p></div><div className="grid gap-4 lg:grid-cols-2"><div><p className="mb-2 text-[10px] font-black uppercase tracking-[0.12em] text-black/40">Target Products</p><div className="max-h-48 space-y-1.5 overflow-y-auto">{products.map((product)=><CheckboxItem key={product.id} checked={form.target_product_ids.includes(product.id)} onChange={()=>toggleTargetProduct(product.id)} title={product.name} meta={`Rp${Number(product.price).toLocaleString("id-ID")}`}/>)}</div><p className="mb-2 mt-4 text-[10px] font-black uppercase tracking-[0.12em] text-red-500">Excluded Products</p><div className="max-h-36 space-y-1.5 overflow-y-auto">{products.map((product)=><CheckboxItem key={product.id} tone="danger" checked={form.excluded_product_ids.includes(product.id)} onChange={()=>toggleNumber("excluded_product_ids",product.id)} title={product.name}/>)}</div></div><div><p className="mb-2 text-[10px] font-black uppercase tracking-[0.12em] text-black/40">Target Categories</p><div className="max-h-48 space-y-1.5 overflow-y-auto">{categories.map((category)=><CheckboxItem key={category.id} checked={form.target_category_ids.includes(category.id)} onChange={()=>toggleNumber("target_category_ids",category.id)} title={category.name}/>)}</div><p className="mb-2 mt-4 text-[10px] font-black uppercase tracking-[0.12em] text-red-500">Excluded Categories</p><div className="max-h-36 space-y-1.5 overflow-y-auto">{categories.map((category)=><CheckboxItem key={category.id} tone="danger" checked={form.excluded_category_ids.includes(category.id)} onChange={()=>toggleNumber("excluded_category_ids",category.id)} title={category.name}/>)}</div></div></div></section> : null}

          {targetedType && selectedVariantGroups.length > 0 ? <section className={sectionClass}><div className="mb-3"><h3 className="text-[16px] font-black text-[#17221b]">Variant Eligibility</h3><p className="mt-1 text-[11px] text-black/40">Hanya variant dari Target Products yang dicentang di atas yang ditampilkan. Jika dipilih, promo hanya berlaku ketika produk tersebut menggunakan variant itu.</p></div><div className="space-y-3">{selectedVariantGroups.map((product)=><div key={product.id} className="rounded-xl bg-[#fafaf7] p-3"><p className="mb-2 text-[12px] font-black text-[#17221b]">{product.name}</p><div className="grid gap-1.5 sm:grid-cols-2">{product.variants!.map((variant)=><CheckboxItem key={variant.id} checked={form.target_variant_ids.includes(variant.id)} onChange={()=>toggleNumber("target_variant_ids",variant.id)} title={variant.label} meta={variant.group}/>)}</div></div>)}</div></section> : null}

          {bundleType ? <section className={sectionClass}><div className="mb-3"><h3 className="text-[16px] font-black text-[#17221b]">Bundle Builder</h3><p className="mt-1 text-[11px] text-black/40">Required Items membentuk paket. Buy X Get Y membutuhkan Reward Items.</p></div><div className={`grid gap-4 ${form.promo_type === "buy_x_get_y" ? "lg:grid-cols-2" : "lg:grid-cols-[1fr_.9fr]"}`}><RequirementList title="Required Items" items={form.required_items} products={products} onChange={(items)=>update("required_items",items)}/>{form.promo_type === "buy_x_get_y"?<RequirementList reward title="Reward Items" items={form.reward_items} products={products} onChange={(items)=>update("reward_items",items)}/>:<div className="rounded-xl bg-[#f3f5ee] p-4 text-[11px] leading-6 text-black/50">Setiap kombinasi Required Items lengkap dihitung sebagai 1 paket. Nominal = potongan per paket, persentase = persen dari nilai paket.</div>}</div></section> : null}

          <section className="grid gap-4 lg:grid-cols-2"><div className={sectionClass}><h3 className="text-[16px] font-black text-[#17221b]">Branch Availability</h3><p className="mt-1 text-[11px] text-black/40">Kosong = semua cabang.</p><div className="mt-3 max-h-48 space-y-1.5 overflow-y-auto">{branches.map((branch)=><CheckboxItem key={branch.id} checked={form.branch_ids.includes(branch.id)} onChange={()=>toggleNumber("branch_ids",branch.id)} title={branch.name}/>)}</div></div><div className={sectionClass}><h3 className="text-[16px] font-black text-[#17221b]">Rules</h3><div className="mt-3 space-y-2"><ToggleRow checked={form.is_member_only} onChange={(v)=>update("is_member_only",v)} title="Login Customer Required" description="Promo hanya bisa dipakai akun customer."/><ToggleRow checked={form.first_order_only} onChange={(v)=>update("first_order_only",v)} title="First Order Only" description="Hanya customer tanpa paid order sebelumnya."/><ToggleRow checked={form.stackable} onChange={(v)=>update("stackable",v)} disabled title="Stackable" description="Checkout saat ini tetap satu promo per order."/><ToggleRow checked={form.is_active} onChange={(v)=>update("is_active",v)} title="Active" description="Promo dapat dievaluasi checkout engine."/></div><div className="mt-3 grid gap-2 sm:grid-cols-2"><input className={inputClass} placeholder="Badge: BEST DEAL" value={form.badge} onChange={(e)=>update("badge",e.target.value)}/><input type="number" className={inputClass} placeholder="Priority" value={form.priority} onChange={(e)=>update("priority",e.target.value)}/></div></div></section>

          <section className={sectionClass}><div className="mb-3"><h3 className="text-[16px] font-black text-[#17221b]">Usage Limits</h3><p className="mt-1 text-[11px] text-black/40">0 = unlimited. Claim quota diatur terpisah pada Claimable Voucher.</p></div><div className="grid gap-3 sm:grid-cols-3"><div><label className={labelClass}>Daily / User</label><input type="number" min={0} className={inputClass} value={form.daily_user_limit} onChange={(e)=>update("daily_user_limit",e.target.value)}/></div><div><label className={labelClass}>Monthly / User</label><input type="number" min={0} className={inputClass} value={form.monthly_user_limit} onChange={(e)=>update("monthly_user_limit",e.target.value)}/></div><div><label className={labelClass}>Yearly / User</label><input type="number" min={0} className={inputClass} value={form.yearly_user_limit} onChange={(e)=>update("yearly_user_limit",e.target.value)}/></div></div></section>
        </div>
      </div>

      <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-black/8 bg-white px-5 py-3.5 sm:px-6"><div className="hidden items-center gap-2 text-[10px] font-semibold text-black/35 sm:flex"><Gift size={13}/> Changes apply to checkout after save.</div><div className="ml-auto flex gap-2"><button type="button" onClick={onClose} disabled={saving} className="h-10 rounded-xl border border-black/10 bg-white px-5 text-[12px] font-black text-[#17221b]">Cancel</button><button type="button" onClick={()=>void submit()} disabled={saving} className="flex h-10 items-center gap-2 rounded-xl bg-[#17221b] px-5 text-[12px] font-black text-white disabled:opacity-60">{saving?<Loader2 size={14} className="animate-spin"/>:<Sparkles size={14}/>} {form.id?"Update Promotion":"Save Promotion"}</button></div></footer>
    </div>
  </div>;
}
