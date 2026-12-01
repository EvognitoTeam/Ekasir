"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  AnimatePresence,
  motion,
} from "framer-motion";
import { Scanner } from "@yudiel/react-qr-scanner";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  ChevronLeft,
  Eye,
  EyeOff,
  KeyRound,
  Languages,
  Loader2,
  Lock,
  Mail,
  QrCode,
  ScanLine,
  ShieldCheck,
  Trash2,
  UserRound,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { KALOO_BRAND } from "@/config/brand";
import { useLanguageStore } from "@/store/language.store";

type Locale = "id" | "en";
type LoginViewMode = "accounts" | "auth" | "manual";
type AuthMethod = "password" | "qr";

type RecentAccount = {
  id: string;
  name: string;
  email: string;
  role: string;
  slug: string;
  mitraName?: string;
  branchId?: number | null;
  lastUsedAt: string;
};

type LoginUser = {
  id?: string | number;
  name?: string;
  email?: string;
  role?: string;
  slug?: string;
  mitraName?: string;
  branchId?: number | null;
};

const RECENT_ACCOUNT_KEY = "kaloopos_recent_accounts_v1";
const MAX_RECENT_ACCOUNTS = 6;

const copy = {
  id: {
    backHome: "Kembali ke beranda",
    language: "Bahasa",
    secure: "Akses aman",

    accountTitle: "Pilih akun",
    accountSubtitle: "Pilih akun yang pernah digunakan di perangkat ini.",
    recent: "Akun di perangkat ini",
    useAnother: "Gunakan akun lain",
    removeAccount: "Hapus akun dari perangkat",
    noRecent: "Belum ada akun tersimpan di perangkat ini.",

    signInAs: "Masuk sebagai",
    changeAccount: "Ganti akun",
    passwordTab: "Password",
    qrTab: "QR Login",

    email: "Alamat Email",
    password: "Kata Sandi",
    forgot: "Lupa Sandi?",
    login: "Masuk ke KALOO",
    showPassword: "Tampilkan kata sandi",
    hidePassword: "Sembunyikan kata sandi",

    required: "Email dan kata sandi wajib diisi.",
    loginFailed: "Login gagal. Periksa kembali email dan kata sandi Anda.",
    slugMissing: "Slug toko tidak ditemukan.",
    genericError: "Terjadi kesalahan saat login.",
    notAuthorized: "Akses ditolak. Anda tidak memiliki izin untuk halaman tersebut.",
    sessionExpired: "Sesi Anda telah berakhir. Silakan masuk kembali.",
    invalidTenant: "Akses ditolak. Anda mencoba masuk ke dashboard toko yang salah.",
    authError: "Terjadi kesalahan autentikasi. Silakan masuk kembali.",

    qrTitle: "Scan QR akun",
    qrDescriptionSelected:
      "Scan QR Login milik akun yang dipilih. QR dari akun lain akan ditolak.",
    qrDescriptionGeneric:
      "Scan QR Login staf yang sudah dibuat dari KALOO. Akun akan dikenali otomatis.",
    qrVerifying: "Memverifikasi QR...",
    qrInvalid: "QR Login tidak valid.",
    qrWrongAccount: "QR ini bukan milik akun yang sedang dipilih.",
    qrCameraError: "Kamera tidak dapat digunakan. Periksa izin kamera browser.",
    qrPhysical: "Scanner fisik juga aktif",
    qrPhysicalDesc:
      "Scanner USB/Bluetooth dapat langsung menembakkan QR lalu Enter.",
    qrSecurity:
      "QR yang discan adalah QR permanen milik akun dari menu Staff. Token QR tidak disimpan di browser.",
    openCamera: "Aktifkan Kamera",
    closeCamera: "Tutup Kamera",

    newAccount: "Masuk dengan akun lain",
    newAccountSubtitle:
      "Gunakan email dan password, atau scan QR Login akun staf.",
    backAccounts: "Kembali ke pilihan akun",

    noAccount: "Belum punya akun?",
    register: "Daftar Mitra",

    sideEyebrow: "KALOO ACCOUNT",
    sideTitle: "Satu perangkat, beberapa akun operasional.",
    sideBody:
      "Owner, Cashier, dan Kitchen dapat menggunakan perangkat yang sama tanpa harus mengetik email berulang kali.",
    sidePoint1: "Password tidak pernah disimpan di perangkat.",
    sidePoint2: "QR Login memakai QR permanen yang sudah dimiliki setiap akun staf.",
    sidePoint3: "Session dan redirect tetap mengikuti role serta outlet akun.",
  },

  en: {
    backHome: "Back to home",
    language: "Language",
    secure: "Secure access",

    accountTitle: "Choose an account",
    accountSubtitle: "Choose an account previously used on this device.",
    recent: "Accounts on this device",
    useAnother: "Use another account",
    removeAccount: "Remove account from this device",
    noRecent: "No account has been saved on this device yet.",

    signInAs: "Sign in as",
    changeAccount: "Change account",
    passwordTab: "Password",
    qrTab: "QR Login",

    email: "Email Address",
    password: "Password",
    forgot: "Forgot Password?",
    login: "Sign in to KALOO",
    showPassword: "Show password",
    hidePassword: "Hide password",

    required: "Email and password are required.",
    loginFailed: "Login failed. Please check your email and password.",
    slugMissing: "Store slug was not found.",
    genericError: "An error occurred while signing in.",
    notAuthorized: "Access denied. You do not have permission to open that page.",
    sessionExpired: "Your session has expired. Please sign in again.",
    invalidTenant: "Access denied. You are trying to access a different store dashboard.",
    authError: "An authentication error occurred. Please sign in again.",

    qrTitle: "Scan account QR",
    qrDescriptionSelected:
      "Scan the QR Login belonging to the selected account. A different account QR will be rejected.",
    qrDescriptionGeneric:
      "Scan an existing staff QR Login from KALOO. The account will be detected automatically.",
    qrVerifying: "Verifying QR...",
    qrInvalid: "QR Login is invalid.",
    qrWrongAccount: "This QR does not belong to the selected account.",
    qrCameraError: "Camera could not be used. Check the browser camera permission.",
    qrPhysical: "Physical scanner is active",
    qrPhysicalDesc:
      "A USB/Bluetooth scanner can send the QR value directly followed by Enter.",
    qrSecurity:
      "The scanner reads the permanent account QR created from Staff. The QR token is never stored in the browser.",
    openCamera: "Enable Camera",
    closeCamera: "Close Camera",

    newAccount: "Sign in with another account",
    newAccountSubtitle:
      "Use email and password, or scan an existing staff QR Login.",
    backAccounts: "Back to account selection",

    noAccount: "Don't have an account?",
    register: "Become a Partner",

    sideEyebrow: "KALOO ACCOUNT",
    sideTitle: "One device, multiple operational accounts.",
    sideBody:
      "Owner, Cashier, and Kitchen can share the same device without typing their email every time.",
    sidePoint1: "Passwords are never stored on the device.",
    sidePoint2: "QR Login uses the permanent QR already assigned to each staff account.",
    sidePoint3: "Session and redirect still follow the account role and outlet.",
  },
} as const;

function redirectByRole(role?: string, slug?: string) {
  if (!slug) return false;

  const normalizedRole = String(role ?? "").toLowerCase();

  if (normalizedRole === "owner") {
    window.location.href = `/${slug}/admin/dashboard`;
    return true;
  }

  if (normalizedRole === "cashier") {
    window.location.href = `/${slug}/cashier`;
    return true;
  }

  if (normalizedRole === "kitchen") {
    window.location.href = `/${slug}/kitchen`;
    return true;
  }

  return false;
}

function initials(name?: string) {
  const value = String(name ?? "").trim();

  if (!value) return "K";

  return value
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function safeReturnTo() {
  if (typeof window === "undefined") return "";

  const value = new URLSearchParams(window.location.search).get("returnTo");

  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return "";
  }

  return value;
}

function readRecentAccounts(): RecentAccount[] {
  if (typeof window === "undefined") return [];

  try {
    const raw = window.localStorage.getItem(RECENT_ACCOUNT_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter(
        (item): item is RecentAccount =>
          Boolean(
            item &&
              typeof item === "object" &&
              item.id &&
              item.email &&
              item.name &&
              item.role &&
              item.slug,
          ),
      )
      .slice(0, MAX_RECENT_ACCOUNTS);
  } catch {
    return [];
  }
}

function writeRecentAccounts(accounts: RecentAccount[]) {
  window.localStorage.setItem(
    RECENT_ACCOUNT_KEY,
    JSON.stringify(accounts.slice(0, MAX_RECENT_ACCOUNTS)),
  );
}

export default function LoginView() {
  const locale = useLanguageStore((state) => state.locale) as Locale;
  const setLocale = useLanguageStore((state) => state.setLocale);
  const t = copy[locale];

  const [recentAccounts, setRecentAccounts] = useState<RecentAccount[]>([]);
  const [view, setView] = useState<LoginViewMode>("accounts");
  const [selectedAccount, setSelectedAccount] = useState<RecentAccount | null>(null);

  const [authMethod, setAuthMethod] = useState<AuthMethod>("password");
  const [manualMethod, setManualMethod] = useState<AuthMethod>("password");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [isQrVerifying, setIsQrVerifying] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(true);

  const [error, setError] = useState("");
  const [qrError, setQrError] = useState("");

  const physicalBufferRef = useRef("");
  const physicalResetRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const qrVerifyLockRef = useRef(false);

  const completeLogin = useCallback((user: LoginUser) => {
    const returnTo = safeReturnTo();

    if (returnTo) {
      window.location.href = returnTo;
      return;
    }

    if (!redirectByRole(user.role, user.slug)) {
      window.location.href = "/";
    }
  }, []);

  const rememberAccount = useCallback((user: LoginUser) => {
    if (!user.id || !user.name || !user.email || !user.role || !user.slug) {
      return;
    }

    const nextAccount: RecentAccount = {
      id: String(user.id),
      name: user.name,
      email: user.email,
      role: user.role,
      slug: user.slug,
      mitraName: user.mitraName,
      branchId: user.branchId ?? null,
      lastUsedAt: new Date().toISOString(),
    };

    setRecentAccounts((current) => {
      const next = [
        nextAccount,
        ...current.filter((item) => item.id !== nextAccount.id),
      ].slice(0, MAX_RECENT_ACCOUNTS);

      writeRecentAccounts(next);
      return next;
    });
  }, []);

  const checkSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/session", {
        credentials: "include",
        cache: "no-store",
      });

      if (!res.ok) return;

      const data = await res.json();

      if (!data.authenticated) return;

      completeLogin(data.user ?? {});
    } catch {
      // Halaman login tetap dapat dibuka jika session check gagal.
    }
  }, [completeLogin]);

  useEffect(() => {
    const accounts = readRecentAccounts();
    setRecentAccounts(accounts);

    if (accounts.length === 0) {
      setView("manual");
    }

    void checkSession();
  }, [checkSession]);

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const urlError = searchParams.get("error");

    if (!urlError) return;

    if (urlError === "not_authorized") {
      setError(t.notAuthorized);
      return;
    }

    if (urlError === "session_expired") {
      setError(t.sessionExpired);
      return;
    }

    if (urlError === "invalid_tenant") {
      setError(t.invalidTenant);
      return;
    }

    setError(t.authError);
  }, [
    t.authError,
    t.invalidTenant,
    t.notAuthorized,
    t.sessionExpired,
  ]);

  const selectAccount = (account: RecentAccount) => {
    setSelectedAccount(account);
    setEmail(account.email);
    setPassword("");
    setAuthMethod("password");
    setError("");
    setQrError("");
    setIsCameraOpen(true);
    setView("auth");
  };

  const removeAccount = (accountId: string) => {
    setRecentAccounts((current) => {
      const next = current.filter((account) => account.id !== accountId);
      writeRecentAccounts(next);

      if (next.length === 0) {
        setView("manual");
      }

      return next;
    });
  };

  const loginWithPassword = async (
    targetEmail: string,
    targetPassword: string,
    account?: RecentAccount | null,
  ) => {
    const normalizedEmail = targetEmail.trim().toLowerCase();

    if (!normalizedEmail || !targetPassword) {
      setError(t.required);
      return;
    }

    setIsLoading(true);
    setError("");

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          email: normalizedEmail,
          password: targetPassword,
          expectedUserId: account?.id ?? null,
          slug: account?.slug ?? null,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || t.loginFailed);
      }

      if (!data.user?.slug) {
        throw new Error(t.slugMissing);
      }

      rememberAccount(data.user);
      completeLogin(data.user);
    } catch (loginError: unknown) {
      setError(
        loginError instanceof Error
          ? loginError.message
          : t.genericError,
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    await loginWithPassword(
      selectedAccount?.email ?? email,
      password,
      selectedAccount,
    );
  };

  const handleManualPasswordSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    await loginWithPassword(email, password, null);
  };

  const loginWithQrToken = useCallback(
    async (rawToken: string) => {
      const token = String(rawToken ?? "").trim();

      if (
        !token ||
        qrVerifyLockRef.current
      ) {
        return;
      }

      qrVerifyLockRef.current = true;
      setIsQrVerifying(true);
      setQrError("");
      setError("");

      try {
        const response = await fetch("/api/pos/verify-token", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          cache: "no-store",
          body: JSON.stringify({
            token,
            expectedUserId: selectedAccount?.id ?? null,
            slug: selectedAccount?.slug ?? null,
          }),
        });

        const data = await response.json();

        if (!response.ok || !data.success || !data.user) {
          throw new Error(data.message || t.qrInvalid);
        }

        rememberAccount(data.user);
        completeLogin(data.user);
      } catch (scanError: unknown) {
        setQrError(
          scanError instanceof Error
            ? scanError.message
            : t.qrInvalid,
        );
      } finally {
        qrVerifyLockRef.current = false;
        setIsQrVerifying(false);
      }
    },
    [
      completeLogin,
      rememberAccount,
      selectedAccount?.id,
      selectedAccount?.slug,
      t.qrInvalid,
    ],
  );

  const qrModeActive =
    (view === "auth" && authMethod === "qr") ||
    (view === "manual" && manualMethod === "qr");

  useEffect(() => {
    if (!qrModeActive) return;

    const resetPhysicalBuffer = () => {
      physicalBufferRef.current = "";

      if (physicalResetRef.current) {
        clearTimeout(physicalResetRef.current);
        physicalResetRef.current = null;
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target;

      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      ) {
        return;
      }

      if (event.key === "Enter") {
        const token = physicalBufferRef.current.trim();
        resetPhysicalBuffer();

        if (token.length > 10) {
          void loginWithQrToken(token);
        }

        return;
      }

      if (event.key.length !== 1) return;

      physicalBufferRef.current += event.key;

      if (physicalResetRef.current) {
        clearTimeout(physicalResetRef.current);
      }

      physicalResetRef.current = setTimeout(() => {
        physicalBufferRef.current = "";
        physicalResetRef.current = null;
      }, 1000);
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      resetPhysicalBuffer();
    };
  }, [loginWithQrToken, qrModeActive]);

  const toggleLanguage = () => {
    setLocale(locale === "id" ? "en" : "id");
    setError("");
    setQrError("");
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#f5f5f2] text-[#171717]">
      <div className="pointer-events-none fixed inset-0 opacity-[0.38] [background-image:linear-gradient(to_right,rgba(17,17,17,0.028)_1px,transparent_1px),linear-gradient(to_bottom,rgba(17,17,17,0.028)_1px,transparent_1px)] [background-size:40px_40px]" />

      <header className="relative z-20">
        <div className="mx-auto flex h-20 max-w-[1440px] items-center justify-between px-5 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <div className="relative size-11 overflow-hidden rounded-xl border border-black/10 bg-white">
              <Image
                src={KALOO_BRAND.logo}
                alt={`${KALOO_BRAND.name} Logo`}
                fill
                unoptimized
                sizes="44px"
                className="object-contain p-1.5"
                priority
              />
            </div>

            <div className="hidden sm:block">
              <p className="text-sm font-black tracking-[0.18em]">
                {KALOO_BRAND.name}
              </p>
              <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.22em] text-black/36">
                {KALOO_BRAND.descriptor}
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="hidden min-h-10 items-center gap-2 rounded-full border border-black/10 bg-white px-4 text-xs font-bold text-black/50 sm:inline-flex"
            >
              <ArrowLeft size={14} />
              {t.backHome}
            </Link>

            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex min-h-10 items-center gap-2 rounded-full border border-black/10 bg-white px-3 text-xs font-black"
            >
              <Languages size={15} />
              {locale.toUpperCase()}
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto grid min-h-[calc(100vh-80px)] max-w-[1440px] items-center gap-10 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,560px)_1fr] lg:px-8">
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="w-full overflow-hidden rounded-[30px] border border-black/9 bg-white shadow-[0_30px_90px_rgba(0,0,0,0.075)]"
        >
          <AnimatePresence mode="wait">
            {error && (
              <motion.div
                key={error}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="mx-6 mt-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold leading-5 text-red-700 sm:mx-8"
              >
                {error}
              </motion.div>
            )}
          </AnimatePresence>

          {view === "accounts" && (
            <AccountPicker
              t={t}
              accounts={recentAccounts}
              onSelect={selectAccount}
              onRemove={removeAccount}
              onManual={() => {
                setSelectedAccount(null);
                setEmail("");
                setPassword("");
                setManualMethod("password");
                setError("");
                setQrError("");
                setIsCameraOpen(true);
                setView("manual");
              }}
            />
          )}

          {view === "auth" && selectedAccount && (
            <AccountAuth
              t={t}
              account={selectedAccount}
              authMethod={authMethod}
              setAuthMethod={(method) => {
                setAuthMethod(method);
                setQrError("");
                setError("");
                if (method === "qr") setIsCameraOpen(true);
              }}
              password={password}
              setPassword={(value) => {
                setPassword(value);
                setError("");
              }}
              showPassword={showPassword}
              setShowPassword={setShowPassword}
              isLoading={isLoading}
              onSubmit={handlePasswordSubmit}
              onBack={() => {
                setView("accounts");
                setSelectedAccount(null);
                setPassword("");
                setQrError("");
                setError("");
              }}
              qrError={qrError}
              isQrVerifying={isQrVerifying}
              isCameraOpen={isCameraOpen}
              setIsCameraOpen={setIsCameraOpen}
              onQrToken={loginWithQrToken}
            />
          )}

          {view === "manual" && (
            <ManualLogin
              t={t}
              hasRecentAccounts={recentAccounts.length > 0}
              method={manualMethod}
              setMethod={(method) => {
                setManualMethod(method);
                setQrError("");
                setError("");
                if (method === "qr") setIsCameraOpen(true);
              }}
              email={email}
              setEmail={(value) => {
                setEmail(value);
                setError("");
              }}
              password={password}
              setPassword={(value) => {
                setPassword(value);
                setError("");
              }}
              showPassword={showPassword}
              setShowPassword={setShowPassword}
              isLoading={isLoading}
              onSubmit={handleManualPasswordSubmit}
              onBack={() => setView("accounts")}
              qrError={qrError}
              isQrVerifying={isQrVerifying}
              isCameraOpen={isCameraOpen}
              setIsCameraOpen={setIsCameraOpen}
              onQrToken={loginWithQrToken}
            />
          )}
        </motion.section>

        <aside className="hidden min-h-[620px] rounded-[34px] bg-[#171717] p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-12">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-white text-black">
                <ShieldCheck size={20} />
              </div>

              <span className="rounded-full border border-white/10 px-3 py-2 text-[9px] font-black uppercase tracking-[0.16em] text-white/35">
                {t.secure}
              </span>
            </div>

            <p className="mt-12 text-[10px] font-black uppercase tracking-[0.18em] text-white/28">
              {t.sideEyebrow}
            </p>

            <h2 className="mt-6 max-w-xl text-5xl font-semibold leading-[0.94] tracking-[-0.05em]">
              {t.sideTitle}
            </h2>

            <p className="mt-6 max-w-lg text-[15px] leading-7 text-white/45">
              {t.sideBody}
            </p>
          </div>

          <div className="space-y-3">
            {[t.sidePoint1, t.sidePoint2, t.sidePoint3].map((point, index) => (
              <div
                key={point}
                className="grid grid-cols-[38px_1fr] items-start gap-3 rounded-[18px] border border-white/10 bg-white/[0.035] p-4"
              >
                <div className="flex size-9 items-center justify-center rounded-full bg-white text-[10px] font-black text-black">
                  0{index + 1}
                </div>
                <p className="pt-1.5 text-sm leading-6 text-white/60">{point}</p>
              </div>
            ))}
          </div>
        </aside>
      </main>
    </div>
  );
}

function AccountPicker({
  t,
  accounts,
  onSelect,
  onRemove,
  onManual,
}: {
  t: typeof copy.id | typeof copy.en;
  accounts: RecentAccount[];
  onSelect: (account: RecentAccount) => void;
  onRemove: (accountId: string) => void;
  onManual: () => void;
}) {
  return (
    <>
      <div className="border-b border-black/8 px-6 pb-6 pt-7 sm:px-8 sm:pt-8">
        <div className="flex size-11 items-center justify-center rounded-full bg-[#171717] text-white">
          <UserRound size={18} />
        </div>

        <h1 className="mt-6 text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
          {t.accountTitle}
        </h1>

        <p className="mt-3 text-sm leading-6 text-black/45">
          {t.accountSubtitle}
        </p>
      </div>

      <div className="px-6 py-6 sm:px-8 sm:py-7">
        <p className="mb-3 text-[9px] font-black uppercase tracking-[0.16em] text-black/30">
          {t.recent}
        </p>

        <div className="space-y-2">
          {accounts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-black/12 bg-[#f7f7f4] px-4 py-7 text-center text-sm text-black/42">
              {t.noRecent}
            </div>
          ) : (
            accounts.map((account) => (
              <div
                key={account.id}
                className="grid grid-cols-[1fr_auto] items-center rounded-[18px] border border-black/9 bg-white p-1.5 transition hover:border-black/22 hover:bg-[#fafaf8]"
              >
                <button
                  type="button"
                  onClick={() => onSelect(account)}
                  className="group grid min-w-0 grid-cols-[48px_1fr_auto] items-center gap-3 rounded-[14px] p-1.5 text-left"
                >
                  <div className="flex size-12 items-center justify-center rounded-[15px] bg-[#efefeb] text-sm font-black">
                    {initials(account.name)}
                  </div>

                  <div className="min-w-0">
                    <p className="truncate text-sm font-black">{account.name}</p>
                    <p className="mt-1 truncate text-[10px] font-semibold text-black/38">
                      {account.role}
                      {account.mitraName ? ` · ${account.mitraName}` : ""}
                    </p>
                    <p className="mt-0.5 truncate text-[9px] text-black/28">
                      {account.email}
                    </p>
                  </div>

                  <ArrowRight
                    size={15}
                    className="text-black/25 transition group-hover:translate-x-0.5 group-hover:text-black"
                  />
                </button>

                <button
                  type="button"
                  onClick={() => onRemove(account.id)}
                  title={t.removeAccount}
                  className="flex size-9 items-center justify-center rounded-full text-black/22 transition hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          )}
        </div>

        <button
          type="button"
          onClick={onManual}
          className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-black/10 bg-[#f7f7f4] px-5 text-sm font-black transition hover:border-black/25"
        >
          <Mail size={15} />
          {t.useAnother}
        </button>

        <div className="mt-6 border-t border-black/8 pt-5 text-center">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-black/30">
            {t.noAccount}{" "}
            <Link
              href="/register"
              className="font-black text-black hover:underline"
            >
              {t.register}
            </Link>
          </p>
        </div>
      </div>
    </>
  );
}

function MethodTabs({
  passwordLabel,
  qrLabel,
  method,
  onChange,
}: {
  passwordLabel: string;
  qrLabel: string;
  method: AuthMethod;
  onChange: (method: AuthMethod) => void;
}) {
  return (
    <div className="grid grid-cols-2 rounded-2xl bg-[#efefeb] p-1">
      <button
        type="button"
        onClick={() => onChange("password")}
        className={[
          "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl text-xs font-black transition",
          method === "password"
            ? "bg-white text-black shadow-sm"
            : "text-black/38",
        ].join(" ")}
      >
        <KeyRound size={14} />
        {passwordLabel}
      </button>

      <button
        type="button"
        onClick={() => onChange("qr")}
        className={[
          "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl text-xs font-black transition",
          method === "qr"
            ? "bg-white text-black shadow-sm"
            : "text-black/38",
        ].join(" ")}
      >
        <QrCode size={14} />
        {qrLabel}
      </button>
    </div>
  );
}

function PasswordForm({
  t,
  password,
  setPassword,
  showPassword,
  setShowPassword,
  isLoading,
  onSubmit,
}: {
  t: typeof copy.id | typeof copy.en;
  password: string;
  setPassword: (value: string) => void;
  showPassword: boolean;
  setShowPassword: (value: boolean) => void;
  isLoading: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-5">
      <div>
        <label
          htmlFor="password"
          className="ml-1 text-[9px] font-black uppercase tracking-[0.16em] text-black/30"
        >
          {t.password}
        </label>

        <div className="relative mt-2">
          <Lock className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-black/28" />

          <input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoFocus
            placeholder="••••••••"
            className="w-full rounded-2xl border border-black/10 bg-[#f7f7f4] py-4 pl-11 pr-12 text-sm font-semibold outline-none transition focus:border-black/30 focus:bg-white"
          />

          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? t.hidePassword : t.showPassword}
            className="absolute right-3 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-black/30 hover:bg-black/5 hover:text-black"
          >
            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>

        <div className="mt-2 text-right">
          <Link
            href="/forgot-password"
            className="text-[10px] font-black text-black/42 hover:text-black"
          >
            {t.forgot}
          </Link>
        </div>
      </div>

      <button
        type="submit"
        disabled={isLoading}
        className="inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-[#171717] px-5 text-sm font-black text-white disabled:opacity-35"
      >
        {isLoading ? (
          <Loader2 className="size-5 animate-spin" />
        ) : (
          <>
            {t.login}
            <ArrowRight size={15} />
          </>
        )}
      </button>
    </form>
  );
}

function QrScannerPanel({
  t,
  selectedAccount,
  qrError,
  isQrVerifying,
  isCameraOpen,
  setIsCameraOpen,
  onQrToken,
}: {
  t: typeof copy.id | typeof copy.en;
  selectedAccount: RecentAccount | null;
  qrError: string;
  isQrVerifying: boolean;
  isCameraOpen: boolean;
  setIsCameraOpen: (value: boolean) => void;
  onQrToken: (token: string) => void;
}) {
  return (
    <div className="mt-6">
      <div className="text-center">
        <h2 className="text-xl font-semibold tracking-[-0.03em]">
          {t.qrTitle}
        </h2>

        <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-black/42">
          {selectedAccount
            ? t.qrDescriptionSelected
            : t.qrDescriptionGeneric}
        </p>
      </div>

      {qrError && (
        <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold leading-5 text-red-700">
          {qrError}
        </div>
      )}

      <div className="mt-5">
        {isQrVerifying ? (
          <div className="flex min-h-[310px] flex-col items-center justify-center rounded-[24px] border border-black/9 bg-[#f7f7f4]">
            <Loader2 className="size-8 animate-spin" />
            <p className="mt-4 text-xs font-black uppercase tracking-[0.14em] text-black/38">
              {t.qrVerifying}
            </p>
          </div>
        ) : isCameraOpen ? (
          <div className="relative mx-auto aspect-square max-h-[360px] w-full overflow-hidden rounded-[24px] bg-black">
            <Scanner
              onScan={(result) => {
                const token = result?.[0]?.rawValue;
                if (token) onQrToken(token);
              }}
              onError={(scanError) => {
                console.error("[LOGIN_QR_CAMERA_ERROR]", scanError);
              }}
              components={{
                finder: false,
              }}
            />

            <div className="pointer-events-none absolute inset-8 rounded-[22px] border-2 border-white/80" />

            <button
              type="button"
              onClick={() => setIsCameraOpen(false)}
              className="absolute bottom-4 left-1/2 z-20 min-h-10 -translate-x-1/2 rounded-full bg-white px-4 text-[10px] font-black text-black shadow-lg"
            >
              {t.closeCamera}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsCameraOpen(true)}
            className="flex min-h-[220px] w-full flex-col items-center justify-center rounded-[24px] border border-dashed border-black/15 bg-[#f7f7f4] transition hover:bg-[#f0f0ec]"
          >
            <Camera size={26} />
            <span className="mt-3 text-xs font-black">{t.openCamera}</span>
          </button>
        )}
      </div>

      <div className="mt-4 flex items-start gap-3 rounded-2xl bg-[#f3f3ef] p-4">
        <ScanLine className="mt-0.5 size-4 shrink-0 text-black/35" />

        <div>
          <p className="text-[10px] font-black">{t.qrPhysical}</p>
          <p className="mt-1 text-[9px] leading-4 text-black/40">
            {t.qrPhysicalDesc}
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-start gap-3 rounded-2xl border border-black/8 p-4">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-black/30" />
        <p className="text-[9px] leading-4 text-black/38">
          {t.qrSecurity}
        </p>
      </div>
    </div>
  );
}

function AccountAuth({
  t,
  account,
  authMethod,
  setAuthMethod,
  password,
  setPassword,
  showPassword,
  setShowPassword,
  isLoading,
  onSubmit,
  onBack,
  qrError,
  isQrVerifying,
  isCameraOpen,
  setIsCameraOpen,
  onQrToken,
}: {
  t: typeof copy.id | typeof copy.en;
  account: RecentAccount;
  authMethod: AuthMethod;
  setAuthMethod: (method: AuthMethod) => void;
  password: string;
  setPassword: (value: string) => void;
  showPassword: boolean;
  setShowPassword: (value: boolean) => void;
  isLoading: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onBack: () => void;
  qrError: string;
  isQrVerifying: boolean;
  isCameraOpen: boolean;
  setIsCameraOpen: (value: boolean) => void;
  onQrToken: (token: string) => void;
}) {
  return (
    <>
      <div className="border-b border-black/8 px-6 pb-6 pt-6 sm:px-8">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-10 items-center gap-2 rounded-full border border-black/10 px-3 text-xs font-bold text-black/48"
        >
          <ChevronLeft size={14} />
          {t.changeAccount}
        </button>

        <div className="mt-6 flex items-center gap-4">
          <div className="flex size-14 shrink-0 items-center justify-center rounded-[17px] bg-[#171717] text-lg font-black text-white">
            {initials(account.name)}
          </div>

          <div className="min-w-0">
            <p className="text-[9px] font-black uppercase tracking-[0.16em] text-black/28">
              {t.signInAs}
            </p>

            <h1 className="mt-1 truncate text-2xl font-semibold tracking-[-0.035em]">
              {account.name}
            </h1>

            <p className="mt-1 truncate text-[10px] font-semibold text-black/38">
              {account.role}
              {account.mitraName ? ` · ${account.mitraName}` : ""}
            </p>
          </div>
        </div>
      </div>

      <div className="px-6 py-6 sm:px-8">
        <MethodTabs
          passwordLabel={t.passwordTab}
          qrLabel={t.qrTab}
          method={authMethod}
          onChange={setAuthMethod}
        />

        {authMethod === "password" ? (
          <PasswordForm
            t={t}
            password={password}
            setPassword={setPassword}
            showPassword={showPassword}
            setShowPassword={setShowPassword}
            isLoading={isLoading}
            onSubmit={onSubmit}
          />
        ) : (
          <QrScannerPanel
            t={t}
            selectedAccount={account}
            qrError={qrError}
            isQrVerifying={isQrVerifying}
            isCameraOpen={isCameraOpen}
            setIsCameraOpen={setIsCameraOpen}
            onQrToken={onQrToken}
          />
        )}
      </div>
    </>
  );
}

function ManualLogin({
  t,
  hasRecentAccounts,
  method,
  setMethod,
  email,
  setEmail,
  password,
  setPassword,
  showPassword,
  setShowPassword,
  isLoading,
  onSubmit,
  onBack,
  qrError,
  isQrVerifying,
  isCameraOpen,
  setIsCameraOpen,
  onQrToken,
}: {
  t: typeof copy.id | typeof copy.en;
  hasRecentAccounts: boolean;
  method: AuthMethod;
  setMethod: (method: AuthMethod) => void;
  email: string;
  setEmail: (value: string) => void;
  password: string;
  setPassword: (value: string) => void;
  showPassword: boolean;
  setShowPassword: (value: boolean) => void;
  isLoading: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onBack: () => void;
  qrError: string;
  isQrVerifying: boolean;
  isCameraOpen: boolean;
  setIsCameraOpen: (value: boolean) => void;
  onQrToken: (token: string) => void;
}) {
  return (
    <>
      <div className="border-b border-black/8 px-6 pb-6 pt-7 sm:px-8">
        {hasRecentAccounts && (
          <button
            type="button"
            onClick={onBack}
            className="mb-6 inline-flex min-h-10 items-center gap-2 rounded-full border border-black/10 px-3 text-xs font-bold text-black/48"
          >
            <ChevronLeft size={14} />
            {t.backAccounts}
          </button>
        )}

        <div className="flex size-11 items-center justify-center rounded-full bg-[#171717] text-white">
          {method === "password" ? <Lock size={18} /> : <QrCode size={18} />}
        </div>

        <h1 className="mt-6 text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
          {t.newAccount}
        </h1>

        <p className="mt-3 text-sm leading-6 text-black/45">
          {t.newAccountSubtitle}
        </p>
      </div>

      <div className="px-6 py-6 sm:px-8">
        <MethodTabs
          passwordLabel={t.passwordTab}
          qrLabel={t.qrTab}
          method={method}
          onChange={setMethod}
        />

        {method === "password" ? (
          <form onSubmit={onSubmit} className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="email"
                className="ml-1 text-[9px] font-black uppercase tracking-[0.16em] text-black/30"
              >
                {t.email}
              </label>

              <div className="relative mt-2">
                <Mail className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-black/28" />

                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="admin@bisnis.com"
                  className="w-full rounded-2xl border border-black/10 bg-[#f7f7f4] py-4 pl-11 pr-4 text-sm font-semibold outline-none transition focus:border-black/30 focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="manual-password"
                className="ml-1 text-[9px] font-black uppercase tracking-[0.16em] text-black/30"
              >
                {t.password}
              </label>

              <div className="relative mt-2">
                <Lock className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-black/28" />

                <input
                  id="manual-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-2xl border border-black/10 bg-[#f7f7f4] py-4 pl-11 pr-12 text-sm font-semibold outline-none transition focus:border-black/30 focus:bg-white"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? t.hidePassword : t.showPassword}
                  className="absolute right-3 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-black/30 hover:bg-black/5 hover:text-black"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              <div className="mt-2 text-right">
                <Link
                  href="/forgot-password"
                  className="text-[10px] font-black text-black/42 hover:text-black"
                >
                  {t.forgot}
                </Link>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-[#171717] px-5 text-sm font-black text-white disabled:opacity-35"
            >
              {isLoading ? (
                <Loader2 className="size-5 animate-spin" />
              ) : (
                <>
                  {t.login}
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>
        ) : (
          <QrScannerPanel
            t={t}
            selectedAccount={null}
            qrError={qrError}
            isQrVerifying={isQrVerifying}
            isCameraOpen={isCameraOpen}
            setIsCameraOpen={setIsCameraOpen}
            onQrToken={onQrToken}
          />
        )}

        <div className="mt-6 border-t border-black/8 pt-5 text-center">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-black/30">
            {t.noAccount}{" "}
            <Link
              href="/register"
              className="font-black text-black hover:underline"
            >
              {t.register}
            </Link>
          </p>
        </div>
      </div>
    </>
  );
}
