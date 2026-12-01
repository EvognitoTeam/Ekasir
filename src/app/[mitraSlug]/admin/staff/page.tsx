"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BadgeCheck,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Download,
  Edit3,
  KeyRound,
  Loader2,
  LogIn,
  Mail,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Store,
  Trash2,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { useParams } from "next/navigation";
import { QRCodeCanvas } from "qrcode.react";

import { useLanguageStore } from "@/store/language.store";
import { Toast } from "@/utils/toast";

export type Role = "Owner" | "Cashier" | "Kitchen";

type BranchData = {
  id: number;
  name: string;
  slug?: string | null;
  branch_slug?: string | null;
  isActive?: boolean;
};

type StaffData = {
  id: number;
  name: string;
  email: string;
  token?: string | null;
  role: Role;
  defaultPassword?: string;
  memberId?: string | null;
  member_id?: string | null;
  branchId?: number | null;
  branch_id?: number | null;
  branchName?: string | null;
  branch_name?: string | null;
  branchSlug?: string | null;
  branch_slug?: string | null;
  isPrimaryAdmin?: boolean;
  is_primary_admin?: boolean;
  isLogin?: boolean;
  is_login?: boolean;
  loginAt?: string | Date | null;
  login_at?: string | Date | null;
  createdAt?: string | Date | null;
  created_at?: string | Date | null;
};

type StaffForm = {
  name: string;
  email: string;
  role: Role;
  branchId: number | null;
};

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data?: T;
  meta?: {
    requesterBranchId?: number | null;
    requester_branch_id?: number | null;
    isCentralAdmin?: boolean;
    is_central_admin?: boolean;
  };
};

const EMPTY_FORM: StaffForm = { name: "", email: "", role: "Cashier", branchId: null };
const ROLES: Role[] = ["Owner", "Cashier", "Kitchen"];

const copy = {
  id: {
    eyebrow: "Management / People",
    title: "Staff Access Center",
    subtitle: "Kelola akun staf, role, outlet kerja, sesi login, serta credential QR dari satu workspace.",
    total: "Total Staf",
    online: "Sedang Login",
    owners: "Owner",
    scoped: "Terikat Outlet",
    add: "Tambah Staf",
    refresh: "Refresh",
    search: "Cari nama, email, outlet...",
    allRoles: "Semua Role",
    allBranches: "Semua Outlet",
    allAccess: "Semua Outlet",
    primary: "Admin Utama",
    owner: "Owner",
    cashier: "Cashier",
    kitchen: "Kitchen",
    ownerDesc: "Kontrol administrasi & operasional",
    cashierDesc: "Akses POS dan transaksi kasir",
    kitchenDesc: "Akses Kitchen Display System",
    status: "Status",
    onlineNow: "Login aktif",
    offline: "Tidak aktif",
    neverLogin: "Belum pernah login",
    lastLogin: "Login terakhir",
    joined: "Dibuat",
    outlet: "Outlet",
    role: "Role",
    access: "Akses outlet",
    credential: "Credential",
    edit: "Edit staf",
    revoke: "Cabut akses",
    empty: "Belum ada staf yang cocok dengan filter.",
    addTitle: "Tambah Staf",
    editTitle: "Edit Akses Staf",
    formSubtitle: "Atur identitas, role, dan outlet kerja staf.",
    name: "Nama Staf",
    email: "Email Login",
    branchField: "Outlet Kerja",
    branchHint: "Semua Outlet hanya tersedia untuk admin pusat. Staf outlet hanya beroperasi pada cabang yang dipilih.",
    cancel: "Batal",
    save: "Simpan Perubahan",
    create: "Buat Staf",
    saving: "Menyimpan...",
    required: "Nama dan email wajib diisi.",
    created: "Staf berhasil ditambahkan.",
    updated: "Data staf berhasil diperbarui.",
    deleted: "Akses staf berhasil dicabut.",
    loadError: "Gagal memuat data staf.",
    branchLoadError: "Gagal memuat daftar outlet.",
    saveError: "Gagal menyimpan data staf.",
    deleteError: "Gagal mencabut akses staf.",
    qrTitle: "Staff Credential",
    qrSubtitle: "Gunakan QR ini untuk login cepat pada perangkat operasional KALOO POS.",
    initialPin: "PIN / Password Sementara",
    noPin: "PIN awal hanya ditampilkan saat staf dibuat atau credential di-reset.",
    downloadQr: "Unduh QR",
    resetCredential: "Reset Credential",
    resetting: "Mereset...",
    resetConfirmTitle: "Reset credential staf?",
    resetConfirmBody: "QR lama dan PIN/password lama akan langsung tidak berlaku. Sistem akan membuat credential baru.",
    resetDone: "Credential baru berhasil dibuat.",
    deleteTitle: "Cabut akses staf?",
    deleteBody: "Akun akan dinonaktifkan dari KALOO POS. Data transaksi sebelumnya tetap tersimpan.",
    confirmDelete: "Ya, Cabut Akses",
    primaryLocked: "Admin utama dilindungi dan tidak dapat dihapus atau di-reset dari halaman ini.",
    identity: "Identitas",
    workAccess: "Akses Kerja",
    loginActivity: "Aktivitas Login",
    quickActions: "Aksi",
  },
  en: {
    eyebrow: "Management / People",
    title: "Staff Access Center",
    subtitle: "Manage staff accounts, roles, outlet access, login sessions, and QR credentials from one workspace.",
    total: "Total Staff",
    online: "Logged In",
    owners: "Owners",
    scoped: "Outlet Scoped",
    add: "Add Staff",
    refresh: "Refresh",
    search: "Search name, email, outlet...",
    allRoles: "All Roles",
    allBranches: "All Outlets",
    allAccess: "All Outlets",
    primary: "Primary Admin",
    owner: "Owner",
    cashier: "Cashier",
    kitchen: "Kitchen",
    ownerDesc: "Administrative & operational control",
    cashierDesc: "POS and cashier transaction access",
    kitchenDesc: "Kitchen Display System access",
    status: "Status",
    onlineNow: "Active login",
    offline: "Offline",
    neverLogin: "Never logged in",
    lastLogin: "Last login",
    joined: "Created",
    outlet: "Outlet",
    role: "Role",
    access: "Outlet access",
    credential: "Credential",
    edit: "Edit staff",
    revoke: "Revoke access",
    empty: "No staff match the current filters.",
    addTitle: "Add Staff",
    editTitle: "Edit Staff Access",
    formSubtitle: "Manage identity, role, and assigned outlet.",
    name: "Staff Name",
    email: "Login Email",
    branchField: "Work Outlet",
    branchHint: "All Outlets is available to central admins. Outlet staff are limited to the selected branch.",
    cancel: "Cancel",
    save: "Save Changes",
    create: "Create Staff",
    saving: "Saving...",
    required: "Name and email are required.",
    created: "Staff added successfully.",
    updated: "Staff updated successfully.",
    deleted: "Staff access revoked successfully.",
    loadError: "Failed to load staff.",
    branchLoadError: "Failed to load outlets.",
    saveError: "Failed to save staff.",
    deleteError: "Failed to revoke staff access.",
    qrTitle: "Staff Credential",
    qrSubtitle: "Use this QR for quick login on KALOO POS operational devices.",
    initialPin: "Temporary PIN / Password",
    noPin: "The temporary PIN is only shown after creation or credential reset.",
    downloadQr: "Download QR",
    resetCredential: "Reset Credential",
    resetting: "Resetting...",
    resetConfirmTitle: "Reset staff credential?",
    resetConfirmBody: "The old QR and password will stop working immediately. A new credential will be generated.",
    resetDone: "New credential generated successfully.",
    deleteTitle: "Revoke staff access?",
    deleteBody: "The account will be disabled from KALOO POS. Previous transaction records remain available.",
    confirmDelete: "Yes, Revoke Access",
    primaryLocked: "The primary admin is protected and cannot be deleted or reset from this page.",
    identity: "Identity",
    workAccess: "Work Access",
    loginActivity: "Login Activity",
    quickActions: "Actions",
  },
} as const;

function normalizeRole(value: unknown): Role {
  const role = String(value ?? "").trim().toLowerCase();
  if (role === "owner") return "Owner";
  if (role === "kitchen") return "Kitchen";
  return "Cashier";
}

function getStaffBranchId(staff: StaffData): number | null {
  const raw = staff.branchId ?? staff.branch_id ?? null;
  const value = Number(raw);
  return raw !== null && Number.isInteger(value) && value > 0 ? value : null;
}

function getStaffBranchName(staff: StaffData, branches: BranchData[]): string | null {
  const direct = staff.branchName ?? staff.branch_name ?? null;
  if (direct) return direct;
  const id = getStaffBranchId(staff);
  return id ? branches.find((branch) => branch.id === id)?.name ?? null : null;
}

function isPrimaryAdmin(staff: StaffData): boolean {
  return Boolean(staff.isPrimaryAdmin ?? staff.is_primary_admin ?? false);
}

function isLoggedIn(staff: StaffData): boolean {
  return Boolean(staff.isLogin ?? staff.is_login ?? false);
}

function getLoginAt(staff: StaffData) {
  return staff.loginAt ?? staff.login_at ?? null;
}

function getCreatedAt(staff: StaffData) {
  return staff.createdAt ?? staff.created_at ?? null;
}

function formatDate(value: string | Date | null | undefined, locale: "id" | "en") {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default function AdminStaffPage() {
  const params = useParams<{ mitraSlug: string }>();
  const slug = String(params.mitraSlug ?? "");
  const locale = useLanguageStore((state) => state.locale);
  const t = copy[locale];

  const [staffList, setStaffList] = useState<StaffData[]>([]);
  const [branches, setBranches] = useState<BranchData[]>([]);
  const [isCentralAdmin, setIsCentralAdmin] = useState(true);
  const [requesterBranchId, setRequesterBranchId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | Role>("all");
  const [branchFilter, setBranchFilter] = useState<"all" | "central" | number>("all");

  const [formOpen, setFormOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffData | null>(null);
  const [form, setForm] = useState<StaffForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [selectedQR, setSelectedQR] = useState<StaffData | null>(null);
  const [resetTarget, setResetTarget] = useState<StaffData | null>(null);
  const [resetting, setResetting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<StaffData | null>(null);
  const [deleting, setDeleting] = useState(false);

  const activeBranches = useMemo(() => branches.filter((branch) => branch.isActive !== false), [branches]);

  const fetchStaff = useCallback(async () => {
    const response = await fetch("/api/pos/staff", {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    const result = (await response.json()) as ApiResponse<StaffData[]>;
    if (!response.ok || !result.success || !Array.isArray(result.data)) throw new Error(result.message ?? t.loadError);

    setStaffList(result.data.map((staff) => ({ ...staff, role: normalizeRole(staff.role) })));
    const central = result.meta?.isCentralAdmin ?? result.meta?.is_central_admin;
    if (typeof central === "boolean") setIsCentralAdmin(central);
    const branchId = result.meta?.requesterBranchId ?? result.meta?.requester_branch_id ?? null;
    setRequesterBranchId(typeof branchId === "number" && branchId > 0 ? branchId : null);
  }, [t.loadError]);

  const fetchBranches = useCallback(async () => {
    if (!slug) return;
    const response = await fetch(`/api/pos/branches?slug=${encodeURIComponent(slug)}`, {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    const result = (await response.json()) as ApiResponse<BranchData[]>;
    if (!response.ok || !result.success || !Array.isArray(result.data)) throw new Error(result.message ?? t.branchLoadError);
    setBranches(result.data);
  }, [slug, t.branchLoadError]);

  const loadAll = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
    try {
      await Promise.all([fetchStaff(), fetchBranches()]);
    } catch (error) {
      console.error("[ADMIN_STAFF_LOAD]", error);
      Toast.fire({ icon: "error", title: error instanceof Error ? error.message : t.loadError });
    } finally {
      if (showLoader) setLoading(false);
    }
  }, [fetchBranches, fetchStaff, t.loadError]);

  useEffect(() => { void loadAll(); }, [loadAll]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staffList.filter((staff) => {
      const branchId = getStaffBranchId(staff);
      const branchName = getStaffBranchName(staff, activeBranches) ?? "";
      const matchesRole = roleFilter === "all" || staff.role === roleFilter;
      const matchesBranch = branchFilter === "all"
        || (branchFilter === "central" ? branchId === null : branchId === branchFilter);
      const matchesSearch = !q || `${staff.name} ${staff.email} ${branchName} ${staff.memberId ?? staff.member_id ?? ""}`.toLowerCase().includes(q);
      return matchesRole && matchesBranch && matchesSearch;
    });
  }, [activeBranches, branchFilter, roleFilter, search, staffList]);

  const metrics = useMemo(() => ({
    total: staffList.length,
    online: staffList.filter(isLoggedIn).length,
    owners: staffList.filter((staff) => staff.role === "Owner").length,
    scoped: staffList.filter((staff) => getStaffBranchId(staff) !== null).length,
  }), [staffList]);

  const roleLabel = (role: Role) => ({ Owner: t.owner, Cashier: t.cashier, Kitchen: t.kitchen }[role]);
  const roleDescription = (role: Role) => ({ Owner: t.ownerDesc, Cashier: t.cashierDesc, Kitchen: t.kitchenDesc }[role]);

  const openCreate = () => {
    setEditingStaff(null);
    setForm({ ...EMPTY_FORM, branchId: isCentralAdmin ? null : requesterBranchId });
    setFormOpen(true);
  };

  const openEdit = (staff: StaffData) => {
    setEditingStaff(staff);
    setForm({
      name: staff.name,
      email: staff.email,
      role: staff.role,
      branchId: getStaffBranchId(staff),
    });
    setFormOpen(true);
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    const name = form.name.trim();
    const email = form.email.trim().toLowerCase();
    if (!name || !email) {
      Toast.fire({ icon: "warning", title: t.required });
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/pos/staff", {
        method: editingStaff ? "PATCH" : "POST",
        credentials: "include",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(editingStaff
          ? { id: editingStaff.id, action: "update-staff", ...form, branch_id: form.branchId }
          : { ...form, branch_id: form.branchId }),
      });
      const result = (await response.json()) as ApiResponse<StaffData>;
      if (!response.ok || !result.success) throw new Error(result.message ?? t.saveError);

      Toast.fire({ icon: "success", title: result.message ?? (editingStaff ? t.updated : t.created) });
      setFormOpen(false);

      if (!editingStaff && result.data) {
        const branchName = activeBranches.find((branch) => branch.id === form.branchId)?.name ?? null;
        setSelectedQR({
          ...result.data,
          id: result.data.id ?? Date.now(),
          name: result.data.name ?? name,
          email: result.data.email ?? email,
          role: normalizeRole(result.data.role ?? form.role),
          branchId: result.data.branchId ?? result.data.branch_id ?? form.branchId,
          branchName,
        });
      }

      setEditingStaff(null);
      setForm(EMPTY_FORM);
      await fetchStaff();
    } catch (error) {
      console.error("[ADMIN_STAFF_SAVE]", error);
      Toast.fire({ icon: "error", title: error instanceof Error ? error.message : t.saveError });
    } finally {
      setSaving(false);
    }
  };

  const handleResetCredential = async () => {
    if (!resetTarget || resetting) return;
    if (isPrimaryAdmin(resetTarget)) {
      Toast.fire({ icon: "warning", title: t.primaryLocked });
      setResetTarget(null);
      return;
    }

    setResetting(true);
    try {
      const response = await fetch("/api/pos/staff", {
        method: "PATCH",
        credentials: "include",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ id: resetTarget.id, action: "reset-credential" }),
      });
      const result = (await response.json()) as ApiResponse<StaffData>;
      if (!response.ok || !result.success || !result.data) throw new Error(result.message ?? t.saveError);

      const refreshedCredential: StaffData = {
        ...resetTarget,
        ...result.data,
        role: normalizeRole(result.data.role ?? resetTarget.role),
      };
      setResetTarget(null);
      setSelectedQR(refreshedCredential);
      Toast.fire({ icon: "success", title: result.message ?? t.resetDone });
      await fetchStaff();
    } catch (error) {
      Toast.fire({ icon: "error", title: error instanceof Error ? error.message : t.saveError });
    } finally {
      setResetting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    if (isPrimaryAdmin(deleteTarget)) {
      Toast.fire({ icon: "warning", title: t.primaryLocked });
      setDeleteTarget(null);
      return;
    }

    setDeleting(true);
    try {
      const response = await fetch(`/api/pos/staff?id=${deleteTarget.id}`, {
        method: "DELETE",
        credentials: "include",
        headers: { Accept: "application/json" },
      });
      const result = (await response.json()) as ApiResponse<unknown>;
      if (!response.ok || !result.success) throw new Error(result.message ?? t.deleteError);
      Toast.fire({ icon: "success", title: result.message ?? t.deleted });
      setDeleteTarget(null);
      await fetchStaff();
    } catch (error) {
      Toast.fire({ icon: "error", title: error instanceof Error ? error.message : t.deleteError });
    } finally {
      setDeleting(false);
    }
  };

  const handleDownloadQR = () => {
    if (!selectedQR?.token) return;
    const source = document.getElementById("staff-qr-code-canvas") as HTMLCanvasElement | null;
    if (!source) return;

    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 1500;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#f7f7f2";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#121a15";
    ctx.fillRect(70, 70, 1060, 1360);

    ctx.fillStyle = "#ffffff";
    ctx.font = "700 42px Arial";
    ctx.fillText("KALOO POS", 130, 155);
    ctx.font = "700 72px Arial";
    wrapCanvasText(ctx, selectedQR.name, 130, 270, 930, 84);
    ctx.fillStyle = "rgba(255,255,255,.62)";
    ctx.font = "500 30px Arial";
    ctx.fillText(`${roleLabel(selectedQR.role)} • ${getStaffBranchName(selectedQR, activeBranches) ?? t.allAccess}`, 130, 405);

    ctx.fillStyle = "#ffffff";
    roundRect(ctx, 230, 500, 740, 740, 44);
    ctx.fill();
    ctx.drawImage(source, 285, 555, 630, 630);

    ctx.fillStyle = "rgba(255,255,255,.74)";
    ctx.font = "500 28px Arial";
    ctx.textAlign = "center";
    ctx.fillText("Scan untuk login ke perangkat operasional", 600, 1320);
    ctx.textAlign = "left";

    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = `KALOO_STAFF_${selectedQR.name.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "")}.png`;
    link.click();
  };

  return (
    <div className="min-h-full bg-[#f5f5f1] text-[#142018]">
      <div className="mx-auto max-w-[1480px] px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
        <section className="overflow-hidden rounded-[30px] bg-[#142018] text-white shadow-[0_18px_55px_rgba(20,32,24,.13)]">
          <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.35fr_.65fr] lg:p-10">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-white/45">
                <ShieldCheck size={15} /> {t.eyebrow}
              </div>
              <h1 className="mt-4 max-w-3xl text-3xl font-semibold tracking-[-0.045em] sm:text-4xl lg:text-[44px]">{t.title}</h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-white/55 sm:text-[15px]">{t.subtitle}</p>
              <div className="mt-7 flex flex-wrap gap-2">
                <button type="button" onClick={openCreate} className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-[#142018] transition hover:bg-white/90">
                  <Plus size={16} /> {t.add}
                </button>
                <button type="button" onClick={async () => { setRefreshing(true); await loadAll(false); setRefreshing(false); }} className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/10 bg-white/[.07] px-4 text-sm font-bold text-white transition hover:bg-white/[.11]">
                  <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} /> {t.refresh}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 self-end">
              <HeroMetric label={t.total} value={metrics.total} icon={Users} />
              <HeroMetric label={t.online} value={metrics.online} icon={LogIn} accent />
              <HeroMetric label={t.owners} value={metrics.owners} icon={ShieldCheck} />
              <HeroMetric label={t.scoped} value={metrics.scoped} icon={Building2} />
            </div>
          </div>
        </section>

        <section className="mt-5 rounded-[26px] border border-black/[0.065] bg-white p-4 shadow-sm sm:p-5">
          <div className="grid gap-3 lg:grid-cols-[1fr_190px_220px]">
            <div className="relative">
              <Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-black/30" />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t.search} className="h-12 w-full rounded-2xl bg-[#f5f5f1] pl-11 pr-4 text-sm font-semibold outline-none ring-1 ring-transparent transition focus:bg-white focus:ring-black/10" />
            </div>
            <select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value as "all" | Role)} className="h-12 rounded-2xl border-0 bg-[#f5f5f1] px-4 text-sm font-bold outline-none">
              <option value="all">{t.allRoles}</option>
              {ROLES.map((role) => <option key={role} value={role}>{roleLabel(role)}</option>)}
            </select>
            <select value={branchFilter} onChange={(event) => {
              const value = event.target.value;
              setBranchFilter(value === "all" ? "all" : value === "central" ? "central" : Number(value));
            }} className="h-12 rounded-2xl border-0 bg-[#f5f5f1] px-4 text-sm font-bold outline-none">
              <option value="all">{t.allBranches}</option>
              {isCentralAdmin && <option value="central">{t.allAccess}</option>}
              {activeBranches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
            </select>
          </div>
        </section>

        <section className="mt-5 overflow-hidden rounded-[28px] border border-black/[0.065] bg-white shadow-sm">
          <div className="hidden grid-cols-[minmax(260px,1.2fr)_160px_minmax(190px,.8fr)_170px_150px] gap-4 border-b border-black/[0.06] bg-[#fafaf7] px-6 py-4 text-[11px] font-extrabold uppercase tracking-[0.11em] text-black/35 lg:grid">
            <span>{t.identity}</span>
            <span>{t.role}</span>
            <span>{t.workAccess}</span>
            <span>{t.loginActivity}</span>
            <span className="text-right">{t.quickActions}</span>
          </div>

          {loading ? (
            <div className="flex min-h-[380px] items-center justify-center"><Loader2 className="h-7 w-7 animate-spin text-black/30" /></div>
          ) : filtered.length === 0 ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center px-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f1f2ec] text-black/30"><Users size={22} /></div>
              <p className="mt-4 text-sm font-bold text-black/45">{t.empty}</p>
            </div>
          ) : (
            <div className="divide-y divide-black/[0.055]">
              {filtered.map((staff) => {
                const primary = isPrimaryAdmin(staff);
                const online = isLoggedIn(staff);
                const branchName = getStaffBranchName(staff, activeBranches) ?? t.allAccess;
                const loginAt = formatDate(getLoginAt(staff), locale);
                const createdAt = formatDate(getCreatedAt(staff), locale);

                return (
                  <article key={staff.id} className="grid gap-4 px-4 py-5 transition hover:bg-[#fbfbf8] sm:px-6 lg:grid-cols-[minmax(260px,1.2fr)_160px_minmax(190px,.8fr)_170px_150px] lg:items-center">
                    <div className="flex min-w-0 items-center gap-4">
                      <div className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${primary ? "bg-[#142018] text-white" : "bg-[#eef1ea] text-[#142018]"}`}>
                        <UserRound size={18} />
                        <span className={`absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full border-[3px] border-white ${online ? "bg-emerald-500" : "bg-black/15"}`} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="truncate text-[15px] font-extrabold tracking-[-0.015em]">{staff.name}</h2>
                          {primary && <span className="rounded-full bg-[#e7f0e8] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#315a3e]">{t.primary}</span>}
                        </div>
                        <div className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-black/45"><Mail size={12} /><span className="truncate">{staff.email}</span></div>
                        {createdAt && <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-black/30"><CalendarDays size={11} /> {t.joined}: {createdAt}</div>}
                      </div>
                    </div>

                    <div>
                      <span className={`inline-flex rounded-full px-3 py-1.5 text-[11px] font-extrabold ${staff.role === "Owner" ? "bg-[#142018] text-white" : staff.role === "Cashier" ? "bg-[#edf3ff] text-[#35517d]" : "bg-[#fff4df] text-[#7a5626]"}`}>
                        {roleLabel(staff.role)}
                      </span>
                      <p className="mt-2 max-w-[150px] text-[11px] leading-4 text-black/35">{roleDescription(staff.role)}</p>
                    </div>

                    <div className="rounded-2xl bg-[#f6f6f2] px-3.5 py-3">
                      <div className="flex items-center gap-2 text-[11px] font-extrabold text-black/35"><Store size={12} /> {t.outlet}</div>
                      <p className="mt-1.5 truncate text-sm font-bold">{branchName}</p>
                    </div>

                    <div>
                      <div className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-extrabold ${online ? "bg-emerald-50 text-emerald-700" : "bg-[#f1f1ed] text-black/45"}`}>
                        {online ? <CheckCircle2 size={12} /> : <Clock3 size={12} />}
                        {online ? t.onlineNow : t.offline}
                      </div>
                      <p className="mt-2 text-[11px] leading-4 text-black/35">{loginAt ? `${t.lastLogin}: ${loginAt}` : t.neverLogin}</p>
                    </div>

                    <div className="flex items-center gap-2 lg:justify-end">
                      <button type="button" onClick={() => setSelectedQR(staff)} disabled={!staff.token} title={t.credential} className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f1f2ec] text-[#142018] transition hover:bg-[#e7e9e2] disabled:opacity-30"><QrCode size={15} /></button>
                      <button type="button" onClick={() => openEdit(staff)} title={t.edit} className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f1f2ec] text-[#142018] transition hover:bg-[#e7e9e2]"><Edit3 size={15} /></button>
                      <button type="button" disabled={primary} onClick={() => setDeleteTarget(staff)} title={t.revoke} className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-500 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-25"><Trash2 size={15} /></button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <AnimatePresence>
        {formOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[70] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[3px]" onMouseDown={(event) => { if (event.currentTarget === event.target && !saving) setFormOpen(false); }}>
            <motion.div initial={{ scale: .97, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: .97, y: 12 }} className="w-full max-w-2xl overflow-hidden rounded-[30px] bg-[#f7f7f3] shadow-2xl">
              <div className="flex items-start justify-between border-b border-black/[0.07] bg-white px-6 py-5">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.15em] text-black/30">{t.eyebrow}</p>
                  <h2 className="mt-1.5 text-2xl font-semibold tracking-[-0.035em]">{editingStaff ? t.editTitle : t.addTitle}</h2>
                  <p className="mt-1 text-sm text-black/40">{t.formSubtitle}</p>
                </div>
                <button type="button" disabled={saving} onClick={() => setFormOpen(false)} className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f2f2ee] text-black/45"><X size={16} /></button>
              </div>

              <form onSubmit={handleSave}>
                <div className="max-h-[68vh] space-y-5 overflow-y-auto p-6">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label={t.name}><input value={form.name} onChange={(event) => setForm((value) => ({ ...value, name: event.target.value }))} className="staff-input" autoFocus /></Field>
                    <Field label={t.email}><input type="email" value={form.email} onChange={(event) => setForm((value) => ({ ...value, email: event.target.value }))} className="staff-input" /></Field>
                  </div>

                  <Field label={t.role}>
                    <div className="grid gap-3 sm:grid-cols-3">
                      {ROLES.map((role) => {
                        const disabled = !isCentralAdmin && role === "Owner";
                        return (
                          <button key={role} type="button" disabled={disabled || Boolean(editingStaff && isPrimaryAdmin(editingStaff) && role !== "Owner")} onClick={() => setForm((value) => ({ ...value, role }))} className={`rounded-2xl border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-35 ${form.role === role ? "border-[#142018] bg-[#142018] text-white" : "border-black/[0.07] bg-white hover:border-black/15"}`}>
                            <div className="flex items-center justify-between"><span className="text-sm font-extrabold">{roleLabel(role)}</span>{form.role === role && <BadgeCheck size={16} />}</div>
                            <p className={`mt-2 text-xs leading-5 ${form.role === role ? "text-white/55" : "text-black/40"}`}>{roleDescription(role)}</p>
                          </button>
                        );
                      })}
                    </div>
                  </Field>

                  <Field label={t.branchField}>
                    <select value={form.branchId ?? ""} disabled={Boolean(editingStaff && isPrimaryAdmin(editingStaff)) || !isCentralAdmin} onChange={(event) => setForm((value) => ({ ...value, branchId: event.target.value ? Number(event.target.value) : null }))} className="staff-input disabled:cursor-not-allowed disabled:opacity-55">
                      {isCentralAdmin && <option value="">{t.allAccess}</option>}
                      {activeBranches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
                    </select>
                    <p className="mt-2 text-xs leading-5 text-black/40">{t.branchHint}</p>
                  </Field>
                </div>

                <div className="grid grid-cols-2 gap-3 border-t border-black/[0.07] bg-white p-5 sm:flex sm:justify-end">
                  <button type="button" disabled={saving} onClick={() => setFormOpen(false)} className="h-12 rounded-xl bg-[#f2f2ee] px-5 text-sm font-bold text-black/55">{t.cancel}</button>
                  <button type="submit" disabled={saving} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#142018] px-6 text-sm font-bold text-white disabled:opacity-50">
                    {saving && <Loader2 size={15} className="animate-spin" />}{saving ? t.saving : editingStaff ? t.save : t.create}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedQR && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.currentTarget === event.target) setSelectedQR(null); }}>
            <motion.div initial={{ scale: .96, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: .96, y: 12 }} className="relative w-full max-w-lg overflow-hidden rounded-[30px] bg-white shadow-2xl">
              <div className="bg-[#142018] p-6 text-white">
                <button type="button" onClick={() => setSelectedQR(null)} className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white/70"><X size={15} /></button>
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[#142018]"><QrCode size={18} /></div>
                <h3 className="mt-5 text-2xl font-semibold tracking-[-0.035em]">{t.qrTitle}</h3>
                <p className="mt-1 text-sm leading-6 text-white/50">{t.qrSubtitle}</p>
              </div>

              <div className="p-6">
                <div className="flex items-center gap-3 rounded-2xl bg-[#f5f5f1] p-4">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#142018] shadow-sm"><UserRound size={16} /></div>
                  <div className="min-w-0 flex-1"><p className="text-sm font-extrabold">{selectedQR.name}</p><p className="mt-0.5 truncate text-xs text-black/40">{selectedQR.email}</p></div>
                  <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-extrabold text-black/50 ring-1 ring-black/[0.06]">{roleLabel(selectedQR.role)}</span>
                </div>

                {selectedQR.token ? (
                  <div className="mx-auto mt-5 w-fit rounded-[24px] border border-black/[0.08] bg-white p-3 shadow-sm">
                    <QRCodeCanvas id="staff-qr-code-canvas" value={selectedQR.token} size={210} level="Q" includeMargin />
                  </div>
                ) : (
                  <div className="mt-5 rounded-2xl bg-amber-50 p-4 text-sm font-semibold text-amber-700">Credential QR belum tersedia.</div>
                )}

                <div className="mt-5 rounded-2xl border border-black/[0.07] bg-[#f7f7f3] p-4">
                  <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.1em] text-black/35"><KeyRound size={12} /> {t.initialPin}</div>
                  {selectedQR.defaultPassword ? <p className="mt-2 font-mono text-2xl font-extrabold tracking-[0.14em]">{selectedQR.defaultPassword}</p> : <p className="mt-2 text-xs leading-5 text-black/40">{t.noPin}</p>}
                </div>

                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  <button type="button" disabled={!selectedQR.token} onClick={handleDownloadQR} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#142018] text-sm font-bold text-white disabled:opacity-30"><Download size={15} /> {t.downloadQr}</button>
                  <button type="button" disabled={isPrimaryAdmin(selectedQR)} onClick={() => { setSelectedQR(null); setResetTarget(selectedQR); }} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#f0f1ec] text-sm font-bold text-[#142018] disabled:opacity-30"><RotateCcw size={15} /> {t.resetCredential}</button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        open={Boolean(resetTarget)}
        icon={<RotateCcw size={18} />}
        title={t.resetConfirmTitle}
        body={t.resetConfirmBody}
        subject={resetTarget?.name}
        cancel={t.cancel}
        confirm={resetting ? t.resetting : t.resetCredential}
        loading={resetting}
        danger={false}
        onCancel={() => !resetting && setResetTarget(null)}
        onConfirm={() => void handleResetCredential()}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        icon={<Trash2 size={18} />}
        title={t.deleteTitle}
        body={t.deleteBody}
        subject={deleteTarget?.name}
        cancel={t.cancel}
        confirm={t.confirmDelete}
        loading={deleting}
        danger
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />

      <style jsx global>{`
        .staff-input{width:100%;min-height:50px;border-radius:14px;border:1px solid rgba(0,0,0,.08);background:#fff;padding:0 14px;font-size:14px;font-weight:650;outline:none;transition:.2s}
        .staff-input:focus{border-color:rgba(20,32,24,.28);box-shadow:0 0 0 3px rgba(20,32,24,.045)}
      `}</style>
    </div>
  );
}

function HeroMetric({ label, value, icon: Icon, accent = false }: { label: string; value: number; icon: typeof Users; accent?: boolean }) {
  return (
    <div className={`rounded-2xl border p-4 ${accent ? "border-emerald-300/20 bg-emerald-300/[.09]" : "border-white/10 bg-white/[.055]"}`}>
      <div className="flex items-center justify-between text-white/45"><span className="text-[10px] font-extrabold uppercase tracking-[0.12em]">{label}</span><Icon size={15} /></div>
      <p className="mt-3 text-3xl font-semibold tracking-[-0.05em]">{value}</p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-2 block text-xs font-extrabold text-[#142018]">{label}</span>{children}</label>;
}

function ConfirmDialog({
  open,
  icon,
  title,
  body,
  subject,
  cancel,
  confirm,
  loading,
  danger,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  icon: React.ReactNode;
  title: string;
  body: string;
  subject?: string;
  cancel: string;
  confirm: string;
  loading: boolean;
  danger: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <motion.div initial={{ scale: .97, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: .97, y: 10 }} className="w-full max-w-md rounded-[28px] bg-white p-6 shadow-2xl">
            <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${danger ? "bg-red-50 text-red-600" : "bg-[#eef1ea] text-[#142018]"}`}>{icon}</div>
            <h3 className="mt-5 text-xl font-semibold tracking-[-0.03em] text-[#142018]">{title}</h3>
            {subject && <p className="mt-2 text-sm font-extrabold text-[#142018]">{subject}</p>}
            <p className="mt-2 text-sm leading-6 text-black/45">{body}</p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <button type="button" disabled={loading} onClick={onCancel} className="h-11 rounded-xl bg-[#f2f2ee] text-sm font-bold text-black/55">{cancel}</button>
              <button type="button" disabled={loading} onClick={onConfirm} className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-bold text-white disabled:opacity-50 ${danger ? "bg-red-600" : "bg-[#142018]"}`}>{loading && <Loader2 size={14} className="animate-spin" />}{confirm}</button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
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

function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number) {
  const words = text.split(/\s+/);
  let line = "";
  let currentY = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      line = word;
      currentY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, currentY);
}
