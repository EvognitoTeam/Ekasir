"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BadgePercent,
  CalendarClock,
  Coins,
  Edit3,
  Loader2,
  Plus,
  Save,
  Settings2,
  TicketCheck,
  Trash2,
  TrendingUp,
  Users,
  WalletCards,
  X,
} from "lucide-react";
import { useParams } from "next/navigation";

import { useLanguageStore } from "@/store/language.store";
import { Toast } from "@/utils/toast";
import LoyaltyCustomerCenter, { type LoyaltyWorkspaceTab } from "./LoyaltyCustomerCenter";

type LoyaltyPageTab = "program" | LoyaltyWorkspaceTab;
type EarningBase = "subtotal" | "grand_total";
type PointRounding = "floor" | "round" | "ceil";

type LoyaltySettings = {
  isEnabled: boolean;
  earningMode: "tier_percentage";
  tierBasis: "lifetime_spending";
  earningAmount: number;
  earningPoints: number;
  earningBase: EarningBase;
  pointRounding: PointRounding;
  minimumTransaction: number;
  maximumPointsPerOrder: number | null;
  redemptionValue: number;
  minimumRedeemPoints: number;
  maximumRedeemPoints: number | null;
  maximumRedeemPercentage: number;
  allowWithCoupon: boolean;
  expirationEnabled: boolean;
  expirationDays: number;
};

type LoyaltyTier = {
  id: string;
  name: string;
  code: string;
  minimumSpending: number;
  minimumLifetimePoints: number;
  earningPercentage: number;
  badgeColor: string;
  sortOrder: number;
  isActive: boolean;
};

type TierDraft = LoyaltyTier;

const INITIAL_SETTINGS: LoyaltySettings = {
  isEnabled: false,
  earningMode: "tier_percentage",
  tierBasis: "lifetime_spending",
  earningAmount: 100,
  earningPoints: 1,
  earningBase: "grand_total",
  pointRounding: "floor",
  minimumTransaction: 0,
  maximumPointsPerOrder: null,
  redemptionValue: 1000,
  minimumRedeemPoints: 10,
  maximumRedeemPoints: null,
  maximumRedeemPercentage: 50,
  allowWithCoupon: false,
  expirationEnabled: false,
  expirationDays: 365,
};

const INITIAL_TIERS: LoyaltyTier[] = [
  { id: "newbie", name: "Newbie", code: "newbie", minimumSpending: 0, minimumLifetimePoints: 0, earningPercentage: 3, badgeColor: "#7C8A7F", sortOrder: 1, isActive: true },
  { id: "regular", name: "Regular", code: "regular", minimumSpending: 500000, minimumLifetimePoints: 0, earningPercentage: 5, badgeColor: "#B89357", sortOrder: 2, isActive: true },
  { id: "loyal", name: "Loyal", code: "loyal", minimumSpending: 2000000, minimumLifetimePoints: 0, earningPercentage: 8, badgeColor: "#52755E", sortOrder: 3, isActive: true },
  { id: "vip", name: "VIP", code: "vip", minimumSpending: 5000000, minimumLifetimePoints: 0, earningPercentage: 10, badgeColor: "#31271F", sortOrder: 4, isActive: true },
];

const copy = {
  id: {
    eyebrow: "Organization / Retention",
    title: "Loyalty & Points",
    subtitle: "Kelola formula poin, tier customer, redemption, masa berlaku, dan aktivitas loyalty dari satu tempat.",
    pointsCirculation: "Poin beredar",
    members: "Member berpoin",
    transactions: "Transaksi poin",
    formulaTitle: "Loyalty Point Formula",
    formulaSubtitle: "Persentase tier adalah nilai cashback dalam bentuk poin. Contoh: transaksi eligible Rp100.000, tier 2%, nilai 1 poin Rp100 → customer mendapat 20 poin.",
    loyaltyEnabled: "Loyalty Enabled",
    earningBase: "Earning Base",
    grandTotal: "Grand Total · include tax/service",
    subtotal: "Subtotal · exclude tax/service",
    earningPointValue: "Value of 1 Point",
    rounding: "Point Rounding",
    floor: "Floor · 20.9 → 20",
    round: "Nearest · 20.5 → 21",
    ceil: "Ceil · 20.1 → 21",
    saveFormula: "Save Loyalty Formula",
    tiersTitle: "Loyalty Tiers",
    tiersSubtitle: "Tier ditentukan dari lifetime eligible spend customer.",
    addTier: "Add Tier",
    tier: "Tier",
    minLifetimeSpend: "Min Lifetime Spend",
    earn: "Earn",
    example: "Example Rp100K",
    status: "Status",
    action: "Action",
    active: "ACTIVE",
    inactive: "INACTIVE",
    editTier: "Edit Loyalty Tier",
    addTierTitle: "Add Loyalty Tier",
    tierModalSubtitle: "Nama, threshold, warna badge, dan persentase earning dapat diubah Owner.",
    tierName: "Tier Name",
    badgeColor: "Badge Color",
    minimumSpend: "Minimum Lifetime Spend",
    earnPercentage: "Earn Percentage",
    activeTier: "Active Tier",
    activeTierHelp: "Tier nonaktif tidak digunakan untuk kalkulasi transaksi baru.",
    cancel: "Cancel",
    saveTier: "Save Tier",
    deleteTier: "Hapus tier ini?",
    redemptionTitle: "Redemption",
    redemptionSubtitle: "Atur nilai Rupiah per poin dan seberapa banyak poin dapat digunakan.",
    pointValue: "Nilai 1 poin",
    minRedeem: "Minimum redeem poin",
    maxRedeem: "Maksimum redeem poin",
    maxPercent: "Maksimum % total belanja",
    unlimited: "Kosong = tanpa batas",
    couponTogether: "Boleh digabung dengan kupon",
    couponTogetherDesc: "Jika dimatikan, poin tidak boleh digunakan bersamaan dengan coupon/promo.",
    expirationTitle: "Masa berlaku poin",
    expirationSubtitle: "Poin baru dapat diberi tanggal kedaluwarsa otomatis.",
    expirationEnable: "Aktifkan kedaluwarsa",
    expirationDays: "Masa berlaku",
    days: "hari",
    previewTitle: "Formula Preview",
    previewText: "Simulasi menggunakan tier aktif pertama dan transaksi eligible Rp100.000.",
    previewPoints: "point",
    loadError: "Gagal mengambil konfigurasi loyalty.",
    saveError: "Gagal menyimpan konfigurasi loyalty.",
    saved: "Konfigurasi loyalty berhasil disimpan.",
    validationTier: "Aktifkan minimal satu tier.",
    validationName: "Nama tier tidak boleh kosong.",
    validationCode: "Nama tier menghasilkan kode yang sama. Gunakan nama tier yang berbeda.",
  },
  en: {
    eyebrow: "Organization / Retention",
    title: "Loyalty & Points",
    subtitle: "Manage point formula, customer tiers, redemption, expiration, and loyalty activity in one place.",
    pointsCirculation: "Points in circulation",
    members: "Members with points",
    transactions: "Point transactions",
    formulaTitle: "Loyalty Point Formula",
    formulaSubtitle: "Tier percentage is cashback value converted into points. Example: Rp100,000 eligible spend, 2% tier, Rp100 point value → customer earns 20 points.",
    loyaltyEnabled: "Loyalty Enabled",
    earningBase: "Earning Base",
    grandTotal: "Grand Total · include tax/service",
    subtotal: "Subtotal · exclude tax/service",
    earningPointValue: "Value of 1 Point",
    rounding: "Point Rounding",
    floor: "Floor · 20.9 → 20",
    round: "Nearest · 20.5 → 21",
    ceil: "Ceil · 20.1 → 21",
    saveFormula: "Save Loyalty Formula",
    tiersTitle: "Loyalty Tiers",
    tiersSubtitle: "Tier is determined by the customer's lifetime eligible spend.",
    addTier: "Add Tier",
    tier: "Tier",
    minLifetimeSpend: "Min Lifetime Spend",
    earn: "Earn",
    example: "Example Rp100K",
    status: "Status",
    action: "Action",
    active: "ACTIVE",
    inactive: "INACTIVE",
    editTier: "Edit Loyalty Tier",
    addTierTitle: "Add Loyalty Tier",
    tierModalSubtitle: "Owners can manage the name, threshold, badge color, and earning percentage.",
    tierName: "Tier Name",
    badgeColor: "Badge Color",
    minimumSpend: "Minimum Lifetime Spend",
    earnPercentage: "Earn Percentage",
    activeTier: "Active Tier",
    activeTierHelp: "Inactive tiers are excluded from new transaction calculations.",
    cancel: "Cancel",
    saveTier: "Save Tier",
    deleteTier: "Delete this tier?",
    redemptionTitle: "Redemption",
    redemptionSubtitle: "Set the Rupiah value per point and redemption limits.",
    pointValue: "Value of 1 point",
    minRedeem: "Minimum redeem points",
    maxRedeem: "Maximum redeem points",
    maxPercent: "Maximum % of purchase",
    unlimited: "Empty = unlimited",
    couponTogether: "Allow with coupon",
    couponTogetherDesc: "When disabled, points cannot be redeemed together with a coupon/promo.",
    expirationTitle: "Point expiration",
    expirationSubtitle: "Newly earned points can receive an automatic expiration date.",
    expirationEnable: "Enable expiration",
    expirationDays: "Validity period",
    days: "days",
    previewTitle: "Formula Preview",
    previewText: "Simulation uses the first active tier and Rp100,000 eligible spend.",
    previewPoints: "points",
    loadError: "Failed to load loyalty configuration.",
    saveError: "Failed to save loyalty configuration.",
    saved: "Loyalty configuration saved successfully.",
    validationTier: "Enable at least one tier.",
    validationName: "Tier names cannot be empty.",
    validationCode: "Tier names produce duplicate codes. Use different tier names.",
  },
} as const;

function normalizeTierCode(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function numberValue(value: string, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function nullableNumber(value: string): number | null {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatIDR(value: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);
}

function calculateTierPoints(amount: number, percentage: number, pointValue: number, rounding: PointRounding) {
  if (amount <= 0 || percentage <= 0 || pointValue <= 0) return 0;
  const raw = (amount * (percentage / 100)) / pointValue;
  if (rounding === "ceil") return Math.ceil(raw);
  if (rounding === "round") return Math.round(raw);
  return Math.floor(raw);
}

function sortTiers(tiers: LoyaltyTier[]) {
  return [...tiers]
    .sort((a, b) => a.minimumSpending - b.minimumSpending || a.sortOrder - b.sortOrder)
    .map((tier, index) => ({ ...tier, sortOrder: index + 1 }));
}

export default function AdminLoyaltyPage() {
  const params = useParams<{ mitraSlug: string }>();
  const mitraSlug = String(params.mitraSlug ?? "");
  const branchSlug: string | null = null;
  const locale = useLanguageStore((state) => state.locale);
  const t = copy[locale];

  const [settings, setSettings] = useState<LoyaltySettings>(INITIAL_SETTINGS);
  const [tiers, setTiers] = useState<LoyaltyTier[]>(INITIAL_TIERS);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [stats, setStats] = useState({ pointsInCirculation: 0, membersWithPoints: 0, pointTransactions: 0 });
  const [activeTab, setActiveTab] = useState<LoyaltyPageTab>("program");
  const [tierDraft, setTierDraft] = useState<TierDraft | null>(null);

  useEffect(() => {
    if (!mitraSlug) return;
    const controller = new AbortController();
    const load = async () => {
      setIsLoading(true);
      try {
        const query = new URLSearchParams({ slug: mitraSlug });
        if (branchSlug) query.set("branch_slug", branchSlug);
        const response = await fetch(`/api/loyalty/settings?${query.toString()}`, {
          credentials: "include",
          cache: "no-store",
          signal: controller.signal,
          headers: { Accept: "application/json" },
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || t.loadError);

        if (result.data?.settings) {
          setSettings({
            ...INITIAL_SETTINGS,
            ...result.data.settings,
            earningMode: "tier_percentage",
            tierBasis: "lifetime_spending",
          });
        }
        if (Array.isArray(result.data?.tiers) && result.data.tiers.length > 0) {
          setTiers(sortTiers(result.data.tiers.map((tier: LoyaltyTier) => ({
            ...tier,
            badgeColor: tier.badgeColor || "#7C8A7F",
          }))));
        }
        if (result.data?.stats) {
          setStats({
            pointsInCirculation: Number(result.data.stats.pointsInCirculation || 0),
            membersWithPoints: Number(result.data.stats.membersWithPoints || 0),
            pointTransactions: Number(result.data.stats.pointTransactions || 0),
          });
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        console.error("[ADMIN_LOYALTY_LOAD]", error);
        Toast.fire({ icon: "error", title: error instanceof Error ? error.message : t.loadError });
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };
    void load();
    return () => controller.abort();
  }, [mitraSlug, t.loadError]);

  const updateSetting = <K extends keyof LoyaltySettings>(key: K, value: LoyaltySettings[K]) => {
    setSettings((current) => ({ ...current, [key]: value }));
  };

  const validationMessage = useMemo(() => {
    if (tiers.filter((tier) => tier.isActive).length === 0) return t.validationTier;
    if (tiers.some((tier) => !tier.name.trim())) return t.validationName;
    const codes = tiers.map((tier) => normalizeTierCode(tier.name));
    if (new Set(codes).size !== codes.length) return t.validationCode;
    return null;
  }, [t.validationCode, t.validationName, t.validationTier, tiers]);

  const saveConfiguration = async (nextSettings: LoyaltySettings, nextTiers: LoyaltyTier[]) => {
    const sortedTiers = sortTiers(nextTiers).map((tier, index) => ({
      ...tier,
      code: normalizeTierCode(tier.name),
      minimumLifetimePoints: 0,
      sortOrder: index + 1,
    }));

    if (sortedTiers.filter((tier) => tier.isActive).length === 0) {
      Toast.fire({ icon: "warning", title: t.validationTier });
      return false;
    }
    if (sortedTiers.some((tier) => !tier.name.trim())) {
      Toast.fire({ icon: "warning", title: t.validationName });
      return false;
    }
    const codes = sortedTiers.map((tier) => tier.code);
    if (new Set(codes).size !== codes.length) {
      Toast.fire({ icon: "warning", title: t.validationCode });
      return false;
    }

    setIsSaving(true);
    try {
      const payload = {
        mitraSlug,
        branchSlug,
        settings: {
          ...nextSettings,
          earningMode: "tier_percentage",
          tierBasis: "lifetime_spending",
          earningPoints: 1,
        },
        tiers: sortedTiers,
      };
      const response = await fetch("/api/loyalty/settings", {
        method: "PUT",
        credentials: "include",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || t.saveError);
      setSettings(nextSettings);
      setTiers(sortedTiers);
      Toast.fire({ icon: "success", title: result.message || t.saved });
      return true;
    } catch (error) {
      console.error("[ADMIN_LOYALTY_SAVE]", error);
      Toast.fire({ icon: "error", title: error instanceof Error ? error.message : t.saveError });
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const openNewTier = () => {
    setTierDraft({
      id: `tier-${Date.now()}`,
      name: "",
      code: "",
      minimumSpending: tiers.length ? Math.max(...tiers.map((tier) => tier.minimumSpending)) : 0,
      minimumLifetimePoints: 0,
      earningPercentage: 1,
      badgeColor: "#7C8A7F",
      sortOrder: tiers.length + 1,
      isActive: true,
    });
  };

  const saveTier = async () => {
    if (!tierDraft) return;
    if (!tierDraft.name.trim()) {
      Toast.fire({ icon: "warning", title: t.validationName });
      return;
    }
    const existing = tiers.some((tier) => tier.id === tierDraft.id);
    const next = existing
      ? tiers.map((tier) => tier.id === tierDraft.id ? { ...tierDraft, code: normalizeTierCode(tierDraft.name) } : tier)
      : [...tiers, { ...tierDraft, code: normalizeTierCode(tierDraft.name) }];
    const ok = await saveConfiguration(settings, next);
    if (ok) setTierDraft(null);
  };

  const toggleTier = async (tier: LoyaltyTier) => {
    const next = tiers.map((item) => item.id === tier.id ? { ...item, isActive: !item.isActive } : item);
    await saveConfiguration(settings, next);
  };

  const deleteTier = async (tier: LoyaltyTier) => {
    if (tiers.length <= 1) return;
    if (!window.confirm(t.deleteTier)) return;
    await saveConfiguration(settings, tiers.filter((item) => item.id !== tier.id));
  };

  const previewTier = useMemo(() => sortTiers(tiers).find((tier) => tier.isActive) ?? null, [tiers]);
  const previewPoints = previewTier
    ? calculateTierPoints(100000, previewTier.earningPercentage, settings.earningAmount, settings.pointRounding)
    : 0;

  if (isLoading) {
    return <div className="flex min-h-[520px] items-center justify-center bg-[#f7f7f4]"><Loader2 className="h-7 w-7 animate-spin text-black/35" /></div>;
  }

  return (
    <div className="min-h-full bg-[#f7f7f4] text-[#17231c]">
      <div className="mx-auto max-w-[1500px] px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-black/35">{t.eyebrow}</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.045em] sm:text-4xl">{t.title}</h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-black/45">{t.subtitle}</p>
        </div>

        <div className="mt-6 overflow-x-auto rounded-2xl border border-black/[0.07] bg-white p-1.5 shadow-sm">
          <div className="flex min-w-max gap-1">
            {([
              { key: "program", label: locale === "id" ? "Program Loyalty" : "Loyalty Program", icon: Settings2 },
              { key: "customers", label: locale === "id" ? "Customer" : "Customers", icon: Users },
              { key: "point-history", label: locale === "id" ? "Riwayat Poin" : "Point History", icon: Coins },
              { key: "coupon-usage", label: locale === "id" ? "Penggunaan Kupon" : "Coupon Usage", icon: TicketCheck },
            ] as Array<{ key: LoyaltyPageTab; label: string; icon: typeof Coins }>).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.key;
              return (
                <button key={tab.key} type="button" onClick={() => setActiveTab(tab.key)} className={`inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-extrabold transition ${active ? "bg-[#132019] text-white" : "text-black/45 hover:bg-black/[0.04] hover:text-black"}`}>
                  <Icon size={15} /> {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {activeTab === "program" ? (
          <>
            <section className="mt-6 rounded-[30px] border border-black/[0.08] bg-white p-5 shadow-sm sm:p-7 lg:p-8">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <h2 className="text-2xl font-semibold tracking-[-0.035em]">{t.formulaTitle}</h2>
                  <p className="mt-1.5 max-w-4xl text-sm leading-6 text-black/45">{t.formulaSubtitle}</p>
                </div>
                <label className="inline-flex h-14 shrink-0 cursor-pointer items-center gap-3 rounded-2xl border border-black/[0.09] bg-[#fafaf7] px-5 text-sm font-extrabold">
                  <input type="checkbox" checked={settings.isEnabled} onChange={(e) => updateSetting("isEnabled", e.target.checked)} className="h-5 w-5 rounded accent-[#17231c]" />
                  {t.loyaltyEnabled}
                </label>
              </div>

              <div className="mt-8 grid gap-5 lg:grid-cols-3">
                <SelectField label={t.earningBase} value={settings.earningBase} onChange={(value) => updateSetting("earningBase", value as EarningBase)} options={[
                  { value: "grand_total", label: t.grandTotal },
                  { value: "subtotal", label: t.subtotal },
                ]} />
                <NumberField label={t.earningPointValue} value={settings.earningAmount} onChange={(value) => updateSetting("earningAmount", Math.max(1, value))} prefix="Rp" />
                <SelectField label={t.rounding} value={settings.pointRounding} onChange={(value) => updateSetting("pointRounding", value as PointRounding)} options={[
                  { value: "floor", label: t.floor },
                  { value: "round", label: t.round },
                  { value: "ceil", label: t.ceil },
                ]} />
              </div>

              <div className="mt-6 flex justify-end">
                <button type="button" onClick={() => void saveConfiguration(settings, tiers)} disabled={isSaving || Boolean(validationMessage)} className="inline-flex h-14 items-center gap-2 rounded-2xl bg-[#132019] px-6 text-sm font-extrabold text-white disabled:opacity-50">
                  {isSaving ? <Loader2 size={17} className="animate-spin" /> : <Save size={17} />} {t.saveFormula}
                </button>
              </div>
            </section>

            <div className="mt-4 grid gap-3 md:grid-cols-3">
              <Metric icon={Coins} label={t.pointsCirculation} value={stats.pointsInCirculation.toLocaleString("id-ID")} />
              <Metric icon={Users} label={t.members} value={stats.membersWithPoints.toLocaleString("id-ID")} />
              <Metric icon={TrendingUp} label={t.transactions} value={stats.pointTransactions.toLocaleString("id-ID")} />
            </div>

            <section className="mt-6 overflow-hidden rounded-[30px] border border-black/[0.08] bg-white shadow-sm">
              <div className="flex flex-col gap-4 border-b border-black/[0.07] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
                <div>
                  <h2 className="text-2xl font-semibold tracking-[-0.035em]">{t.tiersTitle}</h2>
                  <p className="mt-1 text-sm text-black/45">{t.tiersSubtitle}</p>
                </div>
                <button type="button" onClick={openNewTier} className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-[#132019] px-5 text-sm font-extrabold text-white">
                  <Plus size={17} /> {t.addTier}
                </button>
              </div>

              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[900px] border-collapse">
                  <thead>
                    <tr className="bg-[#fafaf7] text-left text-[12px] font-extrabold uppercase tracking-[0.08em] text-black/45">
                      <th className="px-7 py-5">{t.tier}</th>
                      <th className="px-5 py-5">{t.minLifetimeSpend}</th>
                      <th className="px-5 py-5">{t.earn}</th>
                      <th className="px-5 py-5">{t.example}</th>
                      <th className="px-5 py-5">{t.status}</th>
                      <th className="px-7 py-5 text-right">{t.action}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortTiers(tiers).map((tier) => (
                      <tr key={tier.id} className="border-t border-black/[0.06]">
                        <td className="px-7 py-5">
                          <div className="flex items-center gap-3">
                            <span className="h-4 w-4 rounded-full" style={{ backgroundColor: tier.badgeColor }} />
                            <div><p className="text-base font-extrabold">{tier.name}</p><p className="mt-0.5 text-xs text-black/35">{tier.code}</p></div>
                          </div>
                        </td>
                        <td className="px-5 py-5 text-base font-semibold">{formatIDR(tier.minimumSpending)}</td>
                        <td className="px-5 py-5"><span className="rounded-full bg-[#f0f2ee] px-3 py-2 text-sm font-extrabold">{tier.earningPercentage}%</span></td>
                        <td className="px-5 py-5 text-base font-medium">{calculateTierPoints(100000, tier.earningPercentage, settings.earningAmount, settings.pointRounding).toLocaleString("id-ID")} point</td>
                        <td className="px-5 py-5">
                          <button type="button" onClick={() => void toggleTier(tier)} disabled={isSaving} className={`rounded-full px-3 py-2 text-xs font-extrabold ${tier.isActive ? "bg-emerald-50 text-emerald-700" : "bg-black/[0.05] text-black/40"}`}>
                            {tier.isActive ? t.active : t.inactive}
                          </button>
                        </td>
                        <td className="px-7 py-5">
                          <div className="flex justify-end gap-2">
                            <IconButton title={t.editTier} onClick={() => setTierDraft({ ...tier })}><Edit3 size={16} /></IconButton>
                            <IconButton title={t.deleteTier} danger disabled={tiers.length <= 1 || isSaving} onClick={() => void deleteTier(tier)}><Trash2 size={16} /></IconButton>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-3 p-4 md:hidden">
                {sortTiers(tiers).map((tier) => (
                  <div key={tier.id} className="rounded-[22px] border border-black/[0.07] bg-[#fafaf7] p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3"><span className="h-4 w-4 rounded-full" style={{ backgroundColor: tier.badgeColor }} /><div><p className="text-base font-extrabold">{tier.name}</p><p className="text-xs text-black/35">{formatIDR(tier.minimumSpending)} minimum</p></div></div>
                      <span className="rounded-full bg-white px-3 py-1.5 text-sm font-extrabold">{tier.earningPercentage}%</span>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-black/[0.06] pt-4">
                      <button type="button" onClick={() => void toggleTier(tier)} className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${tier.isActive ? "bg-emerald-50 text-emerald-700" : "bg-black/[0.05] text-black/40"}`}>{tier.isActive ? t.active : t.inactive}</button>
                      <div className="flex gap-2"><IconButton title={t.editTier} onClick={() => setTierDraft({ ...tier })}><Edit3 size={15} /></IconButton><IconButton title={t.deleteTier} danger disabled={tiers.length <= 1} onClick={() => void deleteTier(tier)}><Trash2 size={15} /></IconButton></div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <div className="mt-6 grid gap-5 xl:grid-cols-[.72fr_1fr_1fr]">
              <section className="overflow-hidden rounded-[26px] bg-[#132019] p-6 text-white shadow-sm">
                <div className="flex items-center justify-between"><div><p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-white/40">{t.previewTitle}</p><p className="mt-2 text-sm leading-6 text-white/55">{t.previewText}</p></div><WalletCards size={21} className="shrink-0 text-white/30" /></div>
                <div className="mt-7 rounded-[20px] bg-white/[0.07] p-5"><p className="text-sm text-white/50">{previewTier?.name ?? "-"} · {previewTier?.earningPercentage ?? 0}%</p><p className="mt-2 text-4xl font-semibold tracking-[-0.05em]">{previewPoints.toLocaleString("id-ID")} <span className="text-sm text-white/40">{t.previewPoints}</span></p></div>
              </section>

              <Section title={t.redemptionTitle} subtitle={t.redemptionSubtitle} icon={Coins}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <NumberField label={t.pointValue} value={settings.redemptionValue} onChange={(v) => updateSetting("redemptionValue", v)} prefix="Rp" />
                  <NumberField label={t.minRedeem} value={settings.minimumRedeemPoints} onChange={(v) => updateSetting("minimumRedeemPoints", v)} />
                  <NullableNumberField label={t.maxRedeem} value={settings.maximumRedeemPoints} onChange={(v) => updateSetting("maximumRedeemPoints", v)} hint={t.unlimited} />
                  <NumberField label={t.maxPercent} value={settings.maximumRedeemPercentage} onChange={(v) => updateSetting("maximumRedeemPercentage", v)} suffix="%" />
                </div>
                <div className="mt-5 flex items-start justify-between gap-4 rounded-[18px] bg-[#f5f5f1] p-4"><div><p className="text-sm font-extrabold">{t.couponTogether}</p><p className="mt-1 text-xs leading-5 text-black/40">{t.couponTogetherDesc}</p></div><Toggle checked={settings.allowWithCoupon} onChange={(value) => updateSetting("allowWithCoupon", value)} /></div>
              </Section>

              <Section title={t.expirationTitle} subtitle={t.expirationSubtitle} icon={CalendarClock}>
                <div className="flex items-center justify-between gap-4 rounded-[18px] bg-[#f5f5f1] p-4"><p className="text-sm font-extrabold">{t.expirationEnable}</p><Toggle checked={settings.expirationEnabled} onChange={(value) => updateSetting("expirationEnabled", value)} /></div>
                {settings.expirationEnabled && <div className="mt-4"><NumberField label={t.expirationDays} value={settings.expirationDays} onChange={(v) => updateSetting("expirationDays", v)} suffix={t.days} /></div>}
              </Section>
            </div>

            <div className="mt-5 flex justify-end">
              <button type="button" onClick={() => void saveConfiguration(settings, tiers)} disabled={isSaving || Boolean(validationMessage)} className="inline-flex h-12 items-center gap-2 rounded-2xl bg-[#132019] px-6 text-sm font-extrabold text-white disabled:opacity-50">
                {isSaving ? <Loader2 size={17} className="animate-spin" /> : <Save size={17} />} {t.saveFormula}
              </button>
            </div>
          </>
        ) : (
          <LoyaltyCustomerCenter mitraSlug={mitraSlug} view={activeTab} />
        )}
      </div>

      {tierDraft && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-[750px] overflow-hidden rounded-[32px] bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-5 border-b border-black/[0.07] px-6 py-6 sm:px-8">
              <div><h2 className="text-2xl font-semibold tracking-[-0.035em]">{tiers.some((tier) => tier.id === tierDraft.id) ? t.editTier : t.addTierTitle}</h2><p className="mt-1 text-sm text-black/45">{t.tierModalSubtitle}</p></div>
              <button type="button" onClick={() => setTierDraft(null)} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-black/[0.09] text-black/55"><X size={20} /></button>
            </div>

            <div className="grid gap-5 px-6 py-7 sm:grid-cols-2 sm:px-8">
              <TextField label={t.tierName} value={tierDraft.name} onChange={(value) => setTierDraft((current) => current ? { ...current, name: value, code: normalizeTierCode(value) } : current)} placeholder="Newbie" />
              <ColorField label={t.badgeColor} value={tierDraft.badgeColor} onChange={(value) => setTierDraft((current) => current ? { ...current, badgeColor: value } : current)} />
              <NumberField label={t.minimumSpend} value={tierDraft.minimumSpending} onChange={(value) => setTierDraft((current) => current ? { ...current, minimumSpending: Math.max(0, value) } : current)} prefix="Rp" />
              <NumberField label={t.earnPercentage} value={tierDraft.earningPercentage} onChange={(value) => setTierDraft((current) => current ? { ...current, earningPercentage: Math.min(100, Math.max(0, value)) } : current)} suffix="%" step="0.1" />
              <label className="sm:col-span-2 flex cursor-pointer items-start gap-4 rounded-[20px] border border-black/[0.08] bg-[#fafaf7] p-5">
                <input type="checkbox" checked={tierDraft.isActive} onChange={(e) => setTierDraft((current) => current ? { ...current, isActive: e.target.checked } : current)} className="mt-0.5 h-5 w-5 accent-[#17231c]" />
                <div><p className="text-base font-extrabold">{t.activeTier}</p><p className="mt-1 text-sm text-black/40">{t.activeTierHelp}</p></div>
              </label>
            </div>

            <div className="flex justify-end gap-3 border-t border-black/[0.07] px-6 py-5 sm:px-8">
              <button type="button" onClick={() => setTierDraft(null)} className="h-12 rounded-2xl border border-black/[0.09] px-6 text-sm font-extrabold">{t.cancel}</button>
              <button type="button" onClick={() => void saveTier()} disabled={isSaving} className="inline-flex h-12 items-center gap-2 rounded-2xl bg-[#132019] px-6 text-sm font-extrabold text-white disabled:opacity-50">{isSaving && <Loader2 size={16} className="animate-spin" />}{t.saveTier}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Section({ title, subtitle, icon: Icon, children }: { title: string; subtitle: string; icon: typeof Coins; children: React.ReactNode }) {
  return <section className="rounded-[26px] border border-black/[0.07] bg-white p-5 shadow-sm sm:p-6"><div className="flex items-start gap-3"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#f2f2ee] text-black/40"><Icon size={17} /></span><div><h2 className="text-xl font-semibold tracking-[-0.025em]">{title}</h2><p className="mt-1 text-sm leading-5 text-black/40">{subtitle}</p></div></div><div className="mt-5">{children}</div></section>;
}

function Metric({ icon: Icon, label, value }: { icon: typeof Coins; label: string; value: string }) {
  return <div className="rounded-[22px] border border-black/[0.07] bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-black/35">{label}</span><Icon size={16} className="text-black/25" /></div><p className="mt-3 text-3xl font-semibold tracking-[-0.05em]">{value}</p></div>;
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (value: boolean) => void }) {
  return <button type="button" onClick={() => onChange(!checked)} className={`relative h-8 w-14 shrink-0 rounded-full transition ${checked ? "bg-[#132019]" : "bg-black/15"}`}><span className={`absolute top-1 h-6 w-6 rounded-full bg-white transition-all ${checked ? "left-7" : "left-1"}`} /></button>;
}

function TextField({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string }) {
  return <label className="block"><span className="mb-2 block text-sm font-extrabold">{label}</span><input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="h-14 w-full rounded-2xl border border-black/[0.1] bg-[#fbfbf8] px-4 text-base font-semibold outline-none placeholder:text-black/30 focus:border-black/25" /></label>;
}

function NumberField({ label, value, onChange, prefix, suffix, step = "1" }: { label: string; value: number; onChange: (value: number) => void; prefix?: string; suffix?: string; step?: string }) {
  return <label className="block"><span className="mb-2 block text-sm font-extrabold">{label}</span><div className="relative"><input type="number" min="0" step={step} value={Number.isFinite(value) ? value : 0} onChange={(e) => onChange(numberValue(e.target.value))} className={`h-14 w-full rounded-2xl border border-black/[0.1] bg-[#fbfbf8] text-base font-semibold outline-none focus:border-black/25 ${prefix ? "pl-12" : "pl-4"} ${suffix ? "pr-12" : "pr-4"}`} />{prefix && <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-extrabold text-black/45">{prefix}</span>}{suffix && <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-extrabold text-black/45">{suffix}</span>}</div></label>;
}

function NullableNumberField({ label, value, onChange, hint }: { label: string; value: number | null; onChange: (value: number | null) => void; hint: string }) {
  return <label className="block"><span className="mb-2 block text-sm font-extrabold">{label}</span><input type="number" min="0" value={value ?? ""} onChange={(e) => onChange(nullableNumber(e.target.value))} placeholder={hint} className="h-14 w-full rounded-2xl border border-black/[0.1] bg-[#fbfbf8] px-4 text-base font-semibold outline-none placeholder:text-black/25 focus:border-black/25" /></label>;
}

function SelectField({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: Array<{ value: string; label: string }> }) {
  return <label className="block"><span className="mb-2 block text-sm font-extrabold">{label}</span><select value={value} onChange={(e) => onChange(e.target.value)} className="h-14 w-full rounded-2xl border border-black/[0.1] bg-[#fbfbf8] px-4 text-base font-medium outline-none focus:border-black/25">{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>;
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="block"><span className="mb-2 block text-sm font-extrabold">{label}</span><div className="flex h-14 overflow-hidden rounded-2xl border border-black/[0.1] bg-[#fbfbf8]"><div className="flex w-20 items-center justify-center border-r border-black/[0.08]"><input type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} className="h-10 w-14 cursor-pointer border-0 bg-transparent p-0" /></div><input value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} className="min-w-0 flex-1 bg-transparent px-4 text-base font-medium uppercase outline-none" /></div></label>;
}

function IconButton({ children, title, onClick, disabled = false, danger = false }: { children: React.ReactNode; title: string; onClick: () => void; disabled?: boolean; danger?: boolean }) {
  return <button type="button" title={title} onClick={onClick} disabled={disabled} className={`flex h-10 w-10 items-center justify-center rounded-xl border border-black/[0.08] bg-white disabled:opacity-25 ${danger ? "text-red-500" : "text-black/50"}`}>{children}</button>;
}
