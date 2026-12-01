"use client";

import { FormEvent, useEffect, useState } from "react";
import { Eye, EyeOff, KeyRound, Loader2, Save, ShieldCheck, UserRound } from "lucide-react";

import { Toast } from "@/utils/toast";

type Locale = "id" | "en";
type OwnerProfile = { name: string; email: string; role: string };

export default function AccountSecurityPanel({
  locale,
  owner,
  onUpdated,
}: {
  locale: Locale;
  owner: OwnerProfile;
  onUpdated: (owner: OwnerProfile) => void;
}) {
  const [name, setName] = useState(owner.name);
  const [email, setEmail] = useState(owner.email);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(owner.name);
    setEmail(owner.email);
  }, [owner.email, owner.name]);

  const id = locale === "id";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (newPassword && newPassword !== confirmPassword) {
      Toast.fire({ icon: "warning", title: id ? "Konfirmasi password tidak sama." : "Password confirmation does not match." });
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/pos/account-settings", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, currentPassword, newPassword }),
      });
      const result = await response.json();
      if (!response.ok || !result?.success) throw new Error(result?.message || "Update failed");
      onUpdated({ name: result.data.name, email: result.data.email, role: owner.role || "Owner" });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      Toast.fire({ icon: "success", title: result.message });
    } catch (error) {
      Toast.fire({ icon: "error", title: error instanceof Error ? error.message : "Update failed" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <section className="overflow-hidden rounded-[28px] border border-[#dedbd1] bg-white shadow-sm">
        <div className="grid lg:grid-cols-[1fr_260px]">
          <div className="p-6 sm:p-7">
            <p className="text-[11px] font-black uppercase tracking-[0.16em] text-black/30">Owner Access</p>
            <h2 className="mt-2 text-[28px] font-black tracking-[-0.04em] text-[#17221b]">
              {id ? "Akun & Keamanan" : "Account & Security"}
            </h2>
            <p className="mt-2 max-w-xl text-[14px] leading-6 text-black/45">
              {id ? "Perbarui identitas Owner dan password login tanpa mengubah role atau scope akses." : "Update Owner identity and login password without changing role or access scope."}
            </p>
          </div>
          <div className="flex items-center justify-center bg-[#dfe8dd] p-6">
            <div className="text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#17221b] text-white shadow-sm">
                <ShieldCheck size={22} />
              </span>
              <p className="mt-3 text-[12px] font-black text-[#405247]">{owner.role || "Owner"}</p>
              <p className="mt-1 max-w-[200px] truncate text-[11px] text-[#405247]/65">{owner.email}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-[26px] border border-[#dedbd1] bg-white p-5 shadow-[0_10px_35px_rgba(23,34,27,0.045)] sm:p-6">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#eff2ec] text-[#405247]"><UserRound size={18} /></span>
            <div>
              <h3 className="text-[18px] font-black text-[#17221b]">{id ? "Profil Owner" : "Owner Profile"}</h3>
              <p className="mt-0.5 text-[12px] text-black/40">Role: {owner.role || "Owner"}</p>
            </div>
          </div>
          <div className="mt-5 space-y-4">
            <Field label={id ? "Nama" : "Name"} value={name} onChange={setName} autoComplete="name" />
            <Field label="Email" value={email} onChange={setEmail} type="email" autoComplete="email" />
          </div>
        </section>

        <section className="rounded-[26px] border border-[#dedbd1] bg-white p-5 shadow-[0_10px_35px_rgba(23,34,27,0.045)] sm:p-6">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#eff2ec] text-[#405247]"><KeyRound size={18} /></span>
            <div>
              <h3 className="text-[18px] font-black text-[#17221b]">{id ? "Ganti Password" : "Change Password"}</h3>
              <p className="mt-0.5 text-[12px] text-black/40">{id ? "Kosongkan bila tidak ingin mengganti password." : "Leave blank if you do not want to change it."}</p>
            </div>
          </div>
          <div className="mt-5 space-y-4">
            <PasswordField label={id ? "Password saat ini" : "Current password"} value={currentPassword} onChange={setCurrentPassword} visible={showPassword} />
            <PasswordField label={id ? "Password baru" : "New password"} value={newPassword} onChange={setNewPassword} visible={showPassword} />
            <PasswordField label={id ? "Ulangi password baru" : "Confirm new password"} value={confirmPassword} onChange={setConfirmPassword} visible={showPassword} />
            <button type="button" onClick={() => setShowPassword((value) => !value)} className="inline-flex items-center gap-2 text-[12px] font-black text-black/50">
              {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
              {showPassword ? (id ? "Sembunyikan password" : "Hide passwords") : (id ? "Tampilkan password" : "Show passwords")}
            </button>
          </div>
        </section>
      </div>

      <div className="flex justify-end">
        <button type="submit" disabled={saving} className="inline-flex h-12 items-center gap-2 rounded-xl bg-[#17221b] px-5 text-[13px] font-black text-white disabled:opacity-50">
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
          {saving ? (id ? "Menyimpan..." : "Saving...") : (id ? "Simpan Akun" : "Save Account")}
        </button>
      </div>
    </form>
  );
}

function Field({ label, value, onChange, type = "text", autoComplete }: { label: string; value: string; onChange: (value: string) => void; type?: string; autoComplete?: string }) {
  return (
    <label className="block">
      <span className="mb-2 block text-[12px] font-black text-[#17221b]">{label}</span>
      <input type={type} autoComplete={autoComplete} value={value} onChange={(event) => onChange(event.target.value)} className="h-[52px] w-full rounded-2xl border border-[#dedbd1] bg-white px-4 text-[14px] font-semibold outline-none transition focus:border-[#405247]/40 focus:ring-4 focus:ring-[#405247]/[0.05]" />
    </label>
  );
}

function PasswordField({ label, value, onChange, visible }: { label: string; value: string; onChange: (value: string) => void; visible: boolean }) {
  return <Field label={label} value={value} onChange={onChange} type={visible ? "text" : "password"} autoComplete="new-password" />;
}
