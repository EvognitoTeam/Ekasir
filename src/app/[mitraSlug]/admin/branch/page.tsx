"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Building2,
  Check,
  Clock3,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Loader2,
  MapPin,
  Phone,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Store,
  Trash2,
  X,
} from "lucide-react";
import { useParams } from "next/navigation";
import QRCode from "qrcode";
import { QRCodeSVG } from "qrcode.react";

import { useLanguageStore } from "@/store/language.store";
import { Toast } from "@/utils/toast";

type Branch = {
  id: number;
  name: string;
  branch_slug?: string | null;
  slug?: string | null;
  address?: string | null;
  phone?: string | null;
  opening_time?: string | null;
  closing_time?: string | null;
  is_24_hours?: boolean | number | null;
  createdAt?: string | null;
};

type BranchForm = {
  name: string;
  address: string;
  phone: string;
  opening_time: string;
  closing_time: string;
  is_24_hours: boolean;
};

const EMPTY_FORM: BranchForm = {
  name: "",
  address: "",
  phone: "",
  opening_time: "08:00",
  closing_time: "22:00",
  is_24_hours: false,
};

const copy = {
  id: {
    eyebrow: "Management / Outlets",
    title: "Cabang & Outlet",
    subtitle: "Atur identitas outlet, jam operasional, kontak, dan QR akses customer dari satu tempat.",
    total: "Total outlet",
    complete: "Profil siap",
    open24: "Outlet 24 jam",
    add: "Tambah outlet",
    search: "Cari nama, kode, alamat, atau telepon...",
    refresh: "Perbarui",
    empty: "Belum ada outlet yang cocok dengan pencarian.",
    center: "Outlet utama",
    branchCode: "Kode outlet",
    contact: "Kontak",
    address: "Alamat",
    hours: "Jam operasional",
    hoursUnset: "Belum diatur",
    twentyFourHours: "24 jam",
    edit: "Edit outlet",
    delete: "Hapus",
    qr: "QR outlet",
    newTitle: "Tambah outlet baru",
    editTitle: "Edit outlet",
    name: "Nama outlet",
    namePlaceholder: "Contoh: Sultan Agung",
    addressPlaceholder: "Alamat operasional outlet",
    phone: "Nomor telepon",
    phonePlaceholder: "08xxxxxxxxxx",
    opening: "Jam buka",
    closing: "Jam tutup",
    operatingHours: "Jam operasional",
    twentyFourToggle: "Buka 24 jam",
    twentyFourHint: "Aktifkan jika outlet beroperasi tanpa jam tutup.",
    scheduleHint: "Jam ini ditampilkan sebagai informasi operasional outlet.",
    cancel: "Batal",
    save: "Simpan outlet",
    saving: "Menyimpan...",
    deleteTitle: "Hapus outlet?",
    deleteBody: "Outlet akan di-soft delete. Data historis tetap tersimpan, tetapi outlet tidak lagi muncul sebagai cabang aktif.",
    confirmDelete: "Ya, hapus outlet",
    created: "Outlet berhasil ditambahkan.",
    updated: "Outlet berhasil diperbarui.",
    deleted: "Outlet berhasil dihapus.",
    loadError: "Gagal memuat daftar outlet.",
    saveError: "Gagal menyimpan outlet.",
    deleteError: "Gagal menghapus outlet.",
    required: "Nama outlet wajib diisi.",
    hoursRequired: "Jam buka dan jam tutup wajib diisi jika outlet tidak 24 jam.",
    qrTitle: "QR Outlet",
    qrSubtitle: "Customer yang scan QR ini akan langsung masuk ke halaman outlet yang dipilih.",
    customerRoute: "Customer URL",
    copyLink: "Salin link",
    copied: "Tersalin",
    openOutlet: "Buka outlet",
    downloadQr: "Unduh QR",
    downloading: "Membuat QR...",
    scanLabel: "SCAN TO ORDER",
    qrFootnote: "Scan untuk membuka menu outlet",
  },
  en: {
    eyebrow: "Management / Outlets",
    title: "Branches & Outlets",
    subtitle: "Manage outlet identity, operating hours, contacts, and customer access QR codes in one place.",
    total: "Total outlets",
    complete: "Ready profiles",
    open24: "24-hour outlets",
    add: "Add outlet",
    search: "Search name, code, address, or phone...",
    refresh: "Refresh",
    empty: "No outlets match your search.",
    center: "Main outlet",
    branchCode: "Outlet code",
    contact: "Contact",
    address: "Address",
    hours: "Operating hours",
    hoursUnset: "Not configured",
    twentyFourHours: "24 hours",
    edit: "Edit outlet",
    delete: "Delete",
    qr: "Outlet QR",
    newTitle: "Add new outlet",
    editTitle: "Edit outlet",
    name: "Outlet name",
    namePlaceholder: "Example: Sultan Agung",
    addressPlaceholder: "Outlet operating address",
    phone: "Phone number",
    phonePlaceholder: "08xxxxxxxxxx",
    opening: "Opening time",
    closing: "Closing time",
    operatingHours: "Operating hours",
    twentyFourToggle: "Open 24 hours",
    twentyFourHint: "Enable this when the outlet operates without a closing time.",
    scheduleHint: "These hours are displayed as outlet operating information.",
    cancel: "Cancel",
    save: "Save outlet",
    saving: "Saving...",
    deleteTitle: "Delete outlet?",
    deleteBody: "The outlet will be soft-deleted. Historical data remains, but it will no longer appear as an active branch.",
    confirmDelete: "Yes, delete outlet",
    created: "Outlet added successfully.",
    updated: "Outlet updated successfully.",
    deleted: "Outlet deleted successfully.",
    loadError: "Failed to load outlets.",
    saveError: "Failed to save outlet.",
    deleteError: "Failed to delete outlet.",
    required: "Outlet name is required.",
    hoursRequired: "Opening and closing times are required when the outlet is not open 24 hours.",
    qrTitle: "Outlet QR",
    qrSubtitle: "Customers who scan this QR will go directly to the selected outlet page.",
    customerRoute: "Customer URL",
    copyLink: "Copy link",
    copied: "Copied",
    openOutlet: "Open outlet",
    downloadQr: "Download QR",
    downloading: "Creating QR...",
    scanLabel: "SCAN TO ORDER",
    qrFootnote: "Scan to open this outlet menu",
  },
} as const;

function asBoolean(value: Branch["is_24_hours"]): boolean {
  return value === true || value === 1;
}

function safeFileName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "outlet";
}

export default function AdminBranchPage() {
  const params = useParams<{ mitraSlug: string }>();
  const slug = String(params.mitraSlug ?? "");
  const locale = useLanguageStore((state) => state.locale);
  const t = copy[locale];

  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [form, setForm] = useState<BranchForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Branch | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [qrTarget, setQrTarget] = useState<Branch | null>(null);
  const [copying, setCopying] = useState(false);
  const [downloadingQr, setDownloadingQr] = useState(false);

  const fetchBranches = useCallback(async (silent = false) => {
    if (!slug) return;
    if (!silent) setLoading(true);
    try {
      const response = await fetch(`/api/pos/branches?slug=${encodeURIComponent(slug)}`, {
        credentials: "include",
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      const result = await response.json();
      if (!response.ok || !result.success || !Array.isArray(result.data)) {
        throw new Error(result.message || t.loadError);
      }
      setBranches(result.data);
    } catch (error) {
      console.error("[ADMIN_BRANCH_LOAD]", error);
      Toast.fire({ icon: "error", title: error instanceof Error ? error.message : t.loadError });
    } finally {
      if (!silent) setLoading(false);
    }
  }, [slug, t.loadError]);

  useEffect(() => { void fetchBranches(); }, [fetchBranches]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return branches;
    return branches.filter((branch) =>
      [branch.name, branch.branch_slug, branch.slug, branch.address, branch.phone]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q)),
    );
  }, [branches, search]);

  const completeCount = useMemo(
    () => branches.filter((branch) => {
      const hasHours = asBoolean(branch.is_24_hours) || Boolean(branch.opening_time && branch.closing_time);
      return Boolean(branch.address?.trim()) && Boolean(branch.phone?.trim()) && hasHours;
    }).length,
    [branches],
  );

  const open24Count = useMemo(
    () => branches.filter((branch) => asBoolean(branch.is_24_hours)).length,
    [branches],
  );

  const getOutletUrl = useCallback((branch: Branch) => {
    if (typeof window === "undefined") return "";
    const branchSlug = branch.branch_slug || branch.slug || "";
    const base = `${window.location.origin}/${encodeURIComponent(slug)}`;
    return branchSlug ? `${base}/${encodeURIComponent(branchSlug)}` : base;
  }, [slug]);

  const formatHours = useCallback((branch: Branch) => {
    if (asBoolean(branch.is_24_hours)) return t.twentyFourHours;
    if (branch.opening_time && branch.closing_time) return `${branch.opening_time} — ${branch.closing_time}`;
    return t.hoursUnset;
  }, [t.hoursUnset, t.twentyFourHours]);

  const openAdd = () => {
    setEditingBranch(null);
    setForm(EMPTY_FORM);
    setDrawerOpen(true);
  };

  const openEdit = (branch: Branch) => {
    setEditingBranch(branch);
    setForm({
      name: branch.name ?? "",
      address: branch.address ?? "",
      phone: branch.phone ?? "",
      opening_time: branch.opening_time ?? "08:00",
      closing_time: branch.closing_time ?? "22:00",
      is_24_hours: asBoolean(branch.is_24_hours),
    });
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    if (saving) return;
    setDrawerOpen(false);
    setEditingBranch(null);
    setForm(EMPTY_FORM);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const name = form.name.trim();
    if (!name) {
      Toast.fire({ icon: "warning", title: t.required });
      return;
    }
    if (!form.is_24_hours && (!form.opening_time || !form.closing_time)) {
      Toast.fire({ icon: "warning", title: t.hoursRequired });
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/pos/branches", {
        method: editingBranch ? "PUT" : "POST",
        credentials: "include",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          id: editingBranch?.id,
          name,
          address: form.address.trim(),
          phone: form.phone.trim(),
          opening_time: form.is_24_hours ? null : form.opening_time,
          closing_time: form.is_24_hours ? null : form.closing_time,
          is_24_hours: form.is_24_hours,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.success === false) {
        throw new Error(result.message || t.saveError);
      }
      Toast.fire({ icon: "success", title: result.message || (editingBranch ? t.updated : t.created) });
      closeDrawer();
      await fetchBranches(true);
    } catch (error) {
      console.error("[ADMIN_BRANCH_SAVE]", error);
      Toast.fire({ icon: "error", title: error instanceof Error ? error.message : t.saveError });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const response = await fetch(
        `/api/pos/branches?slug=${encodeURIComponent(slug)}&id=${deleteTarget.id}`,
        { method: "DELETE", credentials: "include", headers: { Accept: "application/json" } },
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.success === false) {
        throw new Error(result.message || t.deleteError);
      }
      Toast.fire({ icon: "success", title: result.message || t.deleted });
      setDeleteTarget(null);
      await fetchBranches(true);
    } catch (error) {
      console.error("[ADMIN_BRANCH_DELETE]", error);
      Toast.fire({ icon: "error", title: error instanceof Error ? error.message : t.deleteError });
    } finally {
      setDeleting(false);
    }
  };

  const handleCopyLink = async () => {
    if (!qrTarget) return;
    const url = getOutletUrl(qrTarget);
    try {
      setCopying(true);
      await navigator.clipboard.writeText(url);
      window.setTimeout(() => setCopying(false), 1600);
    } catch {
      setCopying(false);
      Toast.fire({ icon: "error", title: locale === "id" ? "Gagal menyalin link." : "Failed to copy link." });
    }
  };

  const downloadOutletQr = async () => {
    if (!qrTarget || downloadingQr) return;
    const url = getOutletUrl(qrTarget);
    if (!url) return;

    setDownloadingQr(true);
    try {
      const qrDataUrl = await QRCode.toDataURL(url, {
        width: 980,
        margin: 2,
        errorCorrectionLevel: "H",
        color: { dark: "#132319", light: "#FFFFFF" },
      });

      const qrImage = new Image();
      qrImage.src = qrDataUrl;
      await new Promise<void>((resolve, reject) => {
        qrImage.onload = () => resolve();
        qrImage.onerror = () => reject(new Error("QR_IMAGE_LOAD_FAILED"));
      });

      const canvas = document.createElement("canvas");
      canvas.width = 1400;
      canvas.height = 1760;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("CANVAS_NOT_AVAILABLE");

      ctx.fillStyle = "#F5F6F1";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = "#132319";
      ctx.font = "700 38px Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("KALOO POS", 700, 110);

      ctx.font = "700 72px Arial, sans-serif";
      const branchName = qrTarget.name.length > 28 ? `${qrTarget.name.slice(0, 28)}…` : qrTarget.name;
      ctx.fillText(branchName, 700, 220);

      ctx.fillStyle = "#718078";
      ctx.font = "700 26px Arial, sans-serif";
      ctx.fillText(qrTarget.branch_slug || qrTarget.slug || t.center, 700, 278);

      ctx.fillStyle = "#FFFFFF";
      roundRect(ctx, 190, 350, 1020, 1020, 58);
      ctx.fill();
      ctx.drawImage(qrImage, 250, 410, 900, 900);

      ctx.fillStyle = "#132319";
      ctx.font = "700 35px Arial, sans-serif";
      ctx.fillText(t.scanLabel, 700, 1455);

      ctx.fillStyle = "#718078";
      ctx.font = "500 28px Arial, sans-serif";
      ctx.fillText(t.qrFootnote, 700, 1515);

      const schedule = formatHours(qrTarget);
      ctx.fillStyle = "#132319";
      ctx.font = "600 25px Arial, sans-serif";
      ctx.fillText(`${t.hours}: ${schedule}`, 700, 1600);

      const link = document.createElement("a");
      link.download = `qr-outlet-${safeFileName(qrTarget.name)}.png`;
      link.href = canvas.toDataURL("image/png", 1);
      link.click();
    } catch (error) {
      console.error("[BRANCH_QR_DOWNLOAD]", error);
      Toast.fire({ icon: "error", title: locale === "id" ? "Gagal membuat QR outlet." : "Failed to create outlet QR." });
    } finally {
      setDownloadingQr(false);
    }
  };

  return (
    <div className="min-h-full bg-[#f5f6f1] text-[#142019]">
      <div className="mx-auto max-w-[1480px] px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
        <section className="overflow-hidden rounded-[30px] bg-[#132319] text-white shadow-[0_18px_55px_rgba(19,35,25,.16)]">
          <div className="grid gap-8 px-6 py-7 lg:grid-cols-[1fr_auto] lg:items-end lg:px-8 lg:py-9">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-white/45">{t.eyebrow}</p>
              <h1 className="mt-3 text-3xl font-semibold tracking-[-0.045em] sm:text-4xl">{t.title}</h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-white/58">{t.subtitle}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => { setRefreshing(true); await fetchBranches(true); setRefreshing(false); }}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/12 bg-white/8 px-4 text-sm font-bold text-white transition hover:bg-white/12"
              >
                <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} /> {t.refresh}
              </button>
              <button
                type="button"
                onClick={openAdd}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-[#132319] transition hover:-translate-y-0.5"
              >
                <Plus size={16} /> {t.add}
              </button>
            </div>
          </div>
        </section>

        <div className="mt-5 grid gap-3 md:grid-cols-3">
          <Metric icon={Store} label={t.total} value={branches.length} />
          <Metric icon={Building2} label={t.complete} value={completeCount} />
          <Metric icon={Clock3} label={t.open24} value={open24Count} />
        </div>

        <div className="mt-5 rounded-[24px] border border-[#142019]/[0.07] bg-white p-3 shadow-sm sm:p-4">
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#142019]/30" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t.search}
              className="h-12 w-full rounded-2xl bg-[#f5f6f1] pl-11 pr-4 text-sm font-medium outline-none ring-1 ring-transparent transition focus:bg-white focus:ring-[#142019]/10"
            />
          </div>
        </div>

        <div className="mt-5">
          {loading ? (
            <div className="flex min-h-[360px] items-center justify-center rounded-[28px] border border-[#142019]/[0.07] bg-white">
              <Loader2 className="h-6 w-6 animate-spin text-[#142019]/35" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex min-h-[320px] items-center justify-center rounded-[28px] border border-dashed border-[#142019]/10 bg-white text-sm font-semibold text-[#142019]/35">{t.empty}</div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
              {filtered.map((branch, index) => (
                <motion.article
                  key={branch.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(index * 0.025, 0.15) }}
                  className="group overflow-hidden rounded-[28px] border border-[#142019]/[0.07] bg-white shadow-[0_10px_35px_rgba(20,32,25,.045)]"
                >
                  <div className="p-5 sm:p-6">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#132319] text-white shadow-sm">
                        <Store size={19} />
                      </div>
                      <span className="rounded-full bg-[#eef1e9] px-3 py-1.5 text-xs font-extrabold uppercase tracking-[0.1em] text-[#415047]">
                        {branch.branch_slug || branch.slug || t.center}
                      </span>
                    </div>

                    <h2 className="mt-5 text-[22px] font-semibold tracking-[-0.035em]">{branch.name}</h2>
                    <p className="mt-1 text-xs font-bold uppercase tracking-[0.12em] text-[#142019]/30">{t.branchCode}</p>

                    <div className="mt-5 grid gap-3 sm:grid-cols-2">
                      <InfoLine icon={Clock3} label={t.hours} value={formatHours(branch)} strong={asBoolean(branch.is_24_hours)} />
                      <InfoLine icon={Phone} label={t.contact} value={branch.phone || "—"} />
                      <div className="sm:col-span-2">
                        <InfoLine icon={MapPin} label={t.address} value={branch.address || "—"} />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-[1fr_1fr_auto] gap-2 border-t border-[#142019]/[0.06] bg-[#fafbf7] p-3">
                    <button
                      type="button"
                      onClick={() => setQrTarget(branch)}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#e8f3ea] text-sm font-bold text-[#21462b] transition hover:bg-[#dcecdf]"
                    >
                      <QrCode size={15} /> {t.qr}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(branch)}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white text-sm font-bold ring-1 ring-[#142019]/[0.07] transition hover:ring-[#142019]/15"
                    >
                      <Edit3 size={14} /> {t.edit}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(branch)}
                      className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-red-500 ring-1 ring-[#142019]/[0.07] transition hover:bg-red-50"
                      aria-label={t.delete}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </motion.article>
              ))}
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {drawerOpen && (
          <>
            <motion.button
              type="button"
              aria-label="Close"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={closeDrawer}
              className="fixed inset-0 z-40 bg-black/35 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 290 }}
              className="fixed inset-y-0 right-0 z-50 flex w-full max-w-xl flex-col bg-[#f5f6f1] shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#142019]/[0.07] bg-white px-5 py-4 sm:px-6">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-[0.15em] text-[#142019]/30">{t.eyebrow}</p>
                  <h2 className="mt-1 text-xl font-semibold">{editingBranch ? t.editTitle : t.newTitle}</h2>
                </div>
                <button type="button" onClick={closeDrawer} className="flex h-10 w-10 items-center justify-center rounded-full bg-[#eef1e9] text-[#142019]/55"><X size={16} /></button>
              </div>

              <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-y-auto">
                <div className="flex-1 space-y-5 p-5 sm:p-6">
                  <Field label={t.name}>
                    <input required value={form.name} onChange={(e) => setForm((v) => ({ ...v, name: e.target.value }))} placeholder={t.namePlaceholder} className="branch-input" />
                  </Field>

                  <Field label={t.phone}>
                    <input value={form.phone} onChange={(e) => setForm((v) => ({ ...v, phone: e.target.value }))} placeholder={t.phonePlaceholder} className="branch-input" />
                  </Field>

                  <Field label={t.address}>
                    <textarea value={form.address} onChange={(e) => setForm((v) => ({ ...v, address: e.target.value }))} placeholder={t.addressPlaceholder} rows={4} className="branch-input resize-none py-3" />
                  </Field>

                  <div className="rounded-[24px] border border-[#142019]/[0.07] bg-white p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-sm font-bold">{t.operatingHours}</p>
                        <p className="mt-1 text-xs leading-5 text-[#142019]/45">{t.scheduleHint}</p>
                      </div>
                      <Clock3 size={18} className="mt-0.5 text-[#142019]/30" />
                    </div>

                    <label className="mt-4 flex cursor-pointer items-center justify-between gap-4 rounded-2xl bg-[#f5f6f1] p-4">
                      <div>
                        <p className="text-sm font-bold">{t.twentyFourToggle}</p>
                        <p className="mt-1 text-xs leading-5 text-[#142019]/45">{t.twentyFourHint}</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={form.is_24_hours}
                        onChange={(e) => setForm((v) => ({ ...v, is_24_hours: e.target.checked }))}
                        className="h-5 w-5 accent-[#132319]"
                      />
                    </label>

                    {!form.is_24_hours && (
                      <div className="mt-4 grid grid-cols-2 gap-3">
                        <Field label={t.opening}>
                          <input type="time" required value={form.opening_time} onChange={(e) => setForm((v) => ({ ...v, opening_time: e.target.value }))} className="branch-input" />
                        </Field>
                        <Field label={t.closing}>
                          <input type="time" required value={form.closing_time} onChange={(e) => setForm((v) => ({ ...v, closing_time: e.target.value }))} className="branch-input" />
                        </Field>
                      </div>
                    )}

                    {form.is_24_hours && (
                      <div className="mt-4 flex items-center gap-3 rounded-2xl border border-emerald-100 bg-emerald-50 p-4 text-emerald-800">
                        <Check size={17} />
                        <span className="text-sm font-bold">{t.twentyFourHours}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 border-t border-[#142019]/[0.07] bg-white p-5 sm:px-6">
                  <button type="button" onClick={closeDrawer} disabled={saving} className="h-12 rounded-xl bg-[#eef1e9] text-sm font-bold text-[#142019]/60 disabled:opacity-50">{t.cancel}</button>
                  <button type="submit" disabled={saving} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#132319] text-sm font-bold text-white disabled:opacity-50">
                    {saving && <Loader2 size={15} className="animate-spin" />} {saving ? t.saving : t.save}
                  </button>
                </div>
              </form>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {qrTarget && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
            onMouseDown={(event) => { if (event.target === event.currentTarget) setQrTarget(null); }}
          >
            <motion.div initial={{ scale: 0.97, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.97, y: 10 }} className="w-full max-w-lg overflow-hidden rounded-[30px] bg-white shadow-2xl">
              <div className="flex items-start justify-between border-b border-[#142019]/[0.07] p-5 sm:p-6">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-[0.15em] text-[#142019]/30">{t.qrTitle}</p>
                  <h3 className="mt-1 text-2xl font-semibold tracking-[-0.035em]">{qrTarget.name}</h3>
                  <p className="mt-2 max-w-sm text-sm leading-6 text-[#142019]/45">{t.qrSubtitle}</p>
                </div>
                <button type="button" onClick={() => setQrTarget(null)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#eef1e9] text-[#142019]/55"><X size={16} /></button>
              </div>

              <div className="p-5 sm:p-6">
                <div className="mx-auto flex w-full max-w-[330px] flex-col items-center rounded-[28px] bg-[#f5f6f1] p-6 text-center">
                  <div className="rounded-[24px] bg-white p-4 shadow-sm ring-1 ring-[#142019]/[0.06]">
                    <QRCodeSVG value={getOutletUrl(qrTarget)} size={235} level="H" includeMargin={false} fgColor="#132319" bgColor="#ffffff" />
                  </div>
                  <p className="mt-5 text-xs font-extrabold uppercase tracking-[0.16em] text-[#142019]/35">{t.scanLabel}</p>
                  <p className="mt-2 text-sm font-semibold text-[#142019]">{qrTarget.branch_slug || qrTarget.slug || t.center}</p>
                  <p className="mt-1 text-xs text-[#142019]/45">{formatHours(qrTarget)}</p>
                </div>

                <div className="mt-5 rounded-2xl border border-[#142019]/[0.07] bg-[#fafbf7] p-4">
                  <p className="text-xs font-bold text-[#142019]/40">{t.customerRoute}</p>
                  <p className="mt-1 break-all text-sm font-semibold text-[#142019]/70">{getOutletUrl(qrTarget)}</p>
                </div>

                <div className="mt-4 grid gap-2 sm:grid-cols-3">
                  <button type="button" onClick={() => void handleCopyLink()} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#eef1e9] text-sm font-bold text-[#142019]">
                    {copying ? <Check size={15} /> : <Copy size={15} />} {copying ? t.copied : t.copyLink}
                  </button>
                  <button type="button" onClick={() => window.open(getOutletUrl(qrTarget), "_blank", "noopener,noreferrer")} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#eef1e9] text-sm font-bold text-[#142019]">
                    <ExternalLink size={15} /> {t.openOutlet}
                  </button>
                  <button type="button" onClick={() => void downloadOutletQr()} disabled={downloadingQr} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#132319] text-sm font-bold text-white disabled:opacity-50">
                    {downloadingQr ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} {downloadingQr ? t.downloading : t.downloadQr}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {deleteTarget && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[80] flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm">
            <motion.div initial={{ scale: 0.96, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, y: 10 }} className="w-full max-w-md rounded-[28px] bg-white p-6 shadow-2xl">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-red-50 text-red-600"><Trash2 size={17} /></div>
              <h3 className="mt-5 text-xl font-semibold tracking-[-0.03em]">{t.deleteTitle}</h3>
              <p className="mt-2 text-sm font-semibold">{deleteTarget.name}</p>
              <p className="mt-2 text-sm leading-6 text-[#142019]/45">{t.deleteBody}</p>
              <div className="mt-6 grid grid-cols-2 gap-3">
                <button type="button" onClick={() => setDeleteTarget(null)} disabled={deleting} className="h-11 rounded-xl bg-[#eef1e9] text-sm font-bold text-[#142019]/60">{t.cancel}</button>
                <button type="button" onClick={() => void handleDelete()} disabled={deleting} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-red-600 text-sm font-bold text-white disabled:opacity-50">
                  {deleting && <Loader2 size={14} className="animate-spin" />} {t.confirmDelete}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <style jsx global>{`
        .branch-input { width:100%; min-height:50px; border-radius:14px; border:1px solid rgba(20,32,25,.09); background:#fff; padding:0 14px; font-size:14px; font-weight:600; color:#142019; outline:none; transition:.2s; }
        .branch-input:focus { border-color:rgba(20,32,25,.25); box-shadow:0 0 0 3px rgba(20,32,25,.04); }
      `}</style>
    </div>
  );
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function Metric({ icon: Icon, label, value }: { icon: typeof Store; label: string; value: number }) {
  return (
    <div className="rounded-[22px] border border-[#142019]/[0.07] bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#142019]/35">{label}</span>
        <Icon size={16} className="text-[#142019]/25" />
      </div>
      <p className="mt-3 text-3xl font-semibold tracking-[-0.05em]">{value}</p>
    </div>
  );
}

function InfoLine({ icon: Icon, label, value, strong = false }: { icon: typeof MapPin; label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex gap-3 rounded-2xl bg-[#f7f8f4] p-3.5">
      <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${strong ? "bg-emerald-100 text-emerald-700" : "bg-white text-[#142019]/40"}`}>
        <Icon size={14} />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-extrabold uppercase tracking-[0.1em] text-[#142019]/30">{label}</p>
        <p className={`mt-1 break-words text-sm leading-5 ${strong ? "font-bold text-emerald-800" : "font-medium text-[#142019]/65"}`}>{value}</p>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-extrabold uppercase tracking-[0.12em] text-[#142019]/40">{label}</span>
      {children}
    </label>
  );
}
