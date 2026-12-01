'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Armchair,
  BellRing,
  CalendarDays,
  ChefHat,
  ChevronRight,
  Clock3,
  Grid3X3,
  History,
  LogOut,
  Menu,
  Package,
  Plus,
  Printer,
  ReceiptText,
  RefreshCw,
  Store,
  X,
} from 'lucide-react';

import { useLanguageStore } from '@/store/language.store';
import { formatPrice } from '@/utils/formatters';
import CashierLogin from './CashierLogin';
import CashPaymentModal from './CashPaymentModal';
import PrinterSettingsModal from './PrinterSettingsModal';
import { useCashier } from '../_providers/CashierProvider';

type NavItem = {
  href: string;
  labelId: string;
  labelEn: string;
  section: 'workspace' | 'orders' | 'operations';
  icon: typeof Plus;
  exact?: boolean;
  count?: number | null;
};

export default function CashierShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const locale = useLanguageStore((state) => state.locale);
  const isEnglish = locale === 'en';
  const [clock, setClock] = useState(() => new Date());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const {
    slug,
    isBooting,
    isAuthenticated,
    role,
    staffName,
    storeName,
    orderCounts,
    todayOrderCount,
    todayRevenue,
    notification,
    fetchOrders,
    logout,
    selectedPrinter,
    setShowPrinterModal,
  } = useCashier();

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  if (isBooting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f2f3f0]">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-[3px] border-[#17231c]/10 border-t-[#17231c]" />
          <p className="mt-5 text-[12px] font-bold uppercase tracking-[.18em] text-[#17231c]/35">
            {isEnglish ? 'Preparing cashier' : 'Menyiapkan kasir'}
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) return <CashierLogin />;

  const base = `/${slug}/cashier`;
  const nav: NavItem[] = [
    {
      href: base,
      labelId: 'Kasir',
      labelEn: 'Cashier',
      section: 'workspace',
      icon: Grid3X3,
      exact: true,
    },
    {
      href: `${base}/new-order`,
      labelId: 'Pesanan Masuk',
      labelEn: 'Incoming Orders',
      section: 'orders',
      icon: BellRing,
      count: orderCounts.pending,
    },
    {
      href: `${base}/kitchen`,
      labelId: 'Proses Dapur',
      labelEn: 'Kitchen',
      section: 'orders',
      icon: ChefHat,
      count: orderCounts.kitchen,
    },
    {
      href: `${base}/ready`,
      labelId: 'Siap Saji',
      labelEn: 'Ready to Serve',
      section: 'orders',
      icon: ReceiptText,
      count: orderCounts.ready,
    },
    {
      href: `${base}/history`,
      labelId: 'Riwayat',
      labelEn: 'History',
      section: 'orders',
      icon: History,
      count: orderCounts.history,
    },
    {
      href: `${base}/tables`,
      labelId: 'Daftar Meja',
      labelEn: 'Tables',
      section: 'operations',
      icon: Armchair,
    },
    {
      href: `${base}/reservations`,
      labelId: 'Reservasi',
      labelEn: 'Reservations',
      section: 'operations',
      icon: CalendarDays,
    },
    {
      href: `${base}/stock`,
      labelId: 'Stok Menu',
      labelEn: 'Menu Stock',
      section: 'operations',
      icon: Package,
    },
  ];

  const isActive = (item: NavItem) =>
    item.exact
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(`${item.href}/`);

  const activeItem = nav.find(isActive) ?? nav[0];
  const pageLabel = isEnglish ? activeItem.labelEn : activeItem.labelId;
  const timeLabel = new Intl.DateTimeFormat(isEnglish ? 'en-US' : 'id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(clock);
  const dateLabel = new Intl.DateTimeFormat(isEnglish ? 'en-US' : 'id-ID', {
    weekday: 'long',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(clock);

  const isKitchenNotification = Boolean(notification?.startsWith('Kitchen'));

  const goTo = (href: string) => {
    setMobileMenuOpen(false);
    router.push(href);
  };

  return (
    <div className="kaloo-cashier-ui cashier-workstation flex h-[100dvh] w-full overflow-hidden bg-[#eef0ed] text-[#17231c]">
      <aside className="hidden w-[232px] shrink-0 flex-col bg-[#18251e] text-white lg:flex">
        <div className="flex h-[82px] shrink-0 items-center border-b border-white/[0.08] px-5">
          <button type="button" onClick={() => goTo(base)} className="flex items-center gap-3 text-left">
            <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-white text-[#18251e] shadow-sm">
              <span className="text-[16px] font-black tracking-[-.08em]">K</span>
            </span>
            <span>
              <span className="block text-[17px] font-black tracking-[-.045em]">KALOO POS</span>
              <span className="mt-0.5 block text-[9px] font-bold uppercase tracking-[.14em] text-white/35">
                Cashier Workspace
              </span>
            </span>
          </button>
        </div>

        <div className="border-b border-white/[0.08] px-4 py-4">
          <div className="rounded-[15px] bg-white/[0.07] p-3.5">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-[#dfe9df] text-[#405047]">
                <Store className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[12px] font-black">{storeName}</p>
                <p className="mt-0.5 text-[9px] font-bold uppercase tracking-[.1em] text-white/35">
                  {isEnglish ? 'Open session' : 'Sesi aktif'}
                </p>
              </div>
            </div>
          </div>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
          <SideSection title={isEnglish ? 'Workspace' : 'Workspace'}>
            <SideNavItem item={nav[0]} active={isActive(nav[0])} isEnglish={isEnglish} onClick={() => goTo(nav[0].href)} />
            <button
              type="button"
              onClick={() => goTo(base)}
              className="mt-2 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#dfe9df] px-3 text-[11px] font-black text-[#17231c] transition hover:bg-white"
            >
              <Plus className="h-4 w-4" />
              {isEnglish ? 'New Transaction' : 'Transaksi Baru'}
            </button>
          </SideSection>

          <SideSection title={isEnglish ? 'Orders' : 'Pesanan'}>
            {nav.filter((item) => item.section === 'orders').map((item) => (
              <SideNavItem key={item.href} item={item} active={isActive(item)} isEnglish={isEnglish} onClick={() => goTo(item.href)} />
            ))}
          </SideSection>

          <SideSection title={isEnglish ? 'Operations' : 'Operasional'}>
            {nav.filter((item) => item.section === 'operations').map((item) => (
              <SideNavItem key={item.href} item={item} active={isActive(item)} isEnglish={isEnglish} onClick={() => goTo(item.href)} />
            ))}
          </SideSection>
        </nav>

        <div className="border-t border-white/[0.08] p-3">
          <button
            type="button"
            onClick={() => setShowPrinterModal(true)}
            className="flex min-h-[44px] w-full items-center gap-3 rounded-[12px] px-3 text-left text-white/65 transition hover:bg-white/[0.07] hover:text-white"
          >
            <span className="relative flex h-8 w-8 items-center justify-center rounded-[10px] bg-white/[0.07]">
              <Printer className="h-4 w-4" />
              <span className={`absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#18251e] ${selectedPrinter ? 'bg-emerald-400' : 'bg-white/30'}`} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-black">Printer</p>
              <p className="mt-0.5 truncate text-[9px] font-semibold text-white/35">
                {selectedPrinter ? (isEnglish ? 'Connected' : 'Terhubung') : (isEnglish ? 'Not connected' : 'Belum terhubung')}
              </p>
            </div>
          </button>

          <div className="mt-2 flex items-center gap-3 rounded-[14px] bg-black/10 p-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[12px] font-black text-[#17231c]">
              {(staffName || 'K').slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-black">{staffName || 'Staff'}</p>
              <p className="mt-0.5 text-[9px] font-bold uppercase tracking-[.1em] text-white/35">{role}</p>
            </div>
            <button type="button" onClick={() => void logout()} className="flex h-8 w-8 items-center justify-center rounded-[9px] text-white/45 transition hover:bg-red-500/15 hover:text-red-300" title={isEnglish ? 'End session' : 'Akhiri sesi'}>
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-[70px] shrink-0 items-center justify-between gap-3 border-b border-[#17231c]/[0.07] bg-[#fbfcfa] px-3 sm:px-5 lg:h-[82px] lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" onClick={() => setMobileMenuOpen(true)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border border-[#17231c]/10 bg-white lg:hidden">
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <p className="text-[9px] font-black uppercase tracking-[.15em] text-[#405047]/45">
                {isEnglish ? 'Cashier daily assistant' : 'Workspace kasir'}
              </p>
              <h1 className="mt-0.5 truncate text-[18px] font-black tracking-[-.04em] lg:text-[21px]">{pageLabel}</h1>
            </div>
          </div>

          <div className="hidden items-center gap-2 xl:flex">
            <TopMetric label={isEnglish ? 'Orders today' : 'Order hari ini'} value={String(todayOrderCount)} />
            <TopMetric label={isEnglish ? 'Revenue' : 'Omzet'} value={formatPrice(todayRevenue)} strong />
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden rounded-[12px] border border-[#17231c]/[0.07] bg-white px-3.5 py-2.5 text-right md:block">
              <p className="text-[11px] font-black tabular-nums">{timeLabel}</p>
              <p className="mt-0.5 text-[8px] font-bold uppercase tracking-[.08em] text-[#17231c]/35">{dateLabel}</p>
            </div>
            <button type="button" onClick={() => void fetchOrders()} className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-[#17231c]/[0.07] bg-white text-[#405047] transition hover:bg-[#edf2ed]" title={isEnglish ? 'Refresh orders' : 'Refresh pesanan'}>
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-hidden bg-[#eef0ed]">{children}</main>

        <nav className="grid h-[68px] shrink-0 grid-cols-5 border-t border-[#17231c]/[0.08] bg-[#fbfcfa] lg:hidden">
          {[nav[0], nav[1], nav[2], nav[3]].map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <button key={item.href} type="button" onClick={() => goTo(item.href)} className="relative flex flex-col items-center justify-center gap-1">
                <span className={`relative flex h-8 w-8 items-center justify-center rounded-[10px] ${active ? 'bg-[#17231c] text-white' : 'text-[#405047]'}`}>
                  <Icon className="h-4 w-4" />
                  {typeof item.count === 'number' && item.count > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#dfe9df] px-1 text-[7px] font-black text-[#17231c] ring-2 ring-white">
                      {item.count > 99 ? '99+' : item.count}
                    </span>
                  )}
                </span>
                <span className={`text-[9px] font-black ${active ? 'text-[#17231c]' : 'text-[#17231c]/40'}`}>{isEnglish ? item.labelEn.split(' ')[0] : item.labelId.split(' ')[0]}</span>
              </button>
            );
          })}
          <button type="button" onClick={() => setMobileMenuOpen(true)} className="flex flex-col items-center justify-center gap-1 text-[#405047]">
            <span className="flex h-8 w-8 items-center justify-center rounded-[10px]"><Grid3X3 className="h-4 w-4" /></span>
            <span className="text-[9px] font-black text-[#17231c]/40">{isEnglish ? 'More' : 'Lainnya'}</span>
          </button>
        </nav>
      </section>

      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-[800] lg:hidden">
            <motion.button type="button" aria-label="Tutup" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileMenuOpen(false)} className="absolute inset-0 bg-[#17231c]/55 backdrop-blur-sm" />
            <motion.aside initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ type: 'spring', stiffness: 320, damping: 30 }} className="relative z-10 flex h-full w-[84%] max-w-[320px] flex-col bg-[#18251e] text-white shadow-2xl">
              <div className="flex h-[72px] items-center justify-between border-b border-white/[0.08] px-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-white font-black text-[#17231c]">K</span>
                  <div><p className="text-[15px] font-black">KALOO POS</p><p className="text-[8px] font-bold uppercase tracking-[.12em] text-white/35">Cashier</p></div>
                </div>
                <button type="button" onClick={() => setMobileMenuOpen(false)} className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-white/10"><X className="h-4 w-4" /></button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-3">
                {nav.map((item) => <SideNavItem key={item.href} item={item} active={isActive(item)} isEnglish={isEnglish} onClick={() => goTo(item.href)} />)}
              </div>
              <div className="border-t border-white/[0.08] p-3">
                <button type="button" onClick={() => { setMobileMenuOpen(false); setShowPrinterModal(true); }} className="flex h-11 w-full items-center gap-3 rounded-[12px] px-3 text-[11px] font-black text-white/70 hover:bg-white/[0.07]"><Printer className="h-4 w-4" />Printer</button>
                <button type="button" onClick={() => void logout()} className="mt-1 flex h-11 w-full items-center gap-3 rounded-[12px] px-3 text-[11px] font-black text-red-300 hover:bg-red-500/10"><LogOut className="h-4 w-4" />{isEnglish ? 'End session' : 'Akhiri sesi'}</button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {notification && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            className={`fixed left-1/2 top-4 z-[900] flex w-[min(560px,calc(100vw-24px))] -translate-x-1/2 items-center gap-3 rounded-[15px] border px-4 py-3.5 shadow-2xl ${isKitchenNotification ? 'border-emerald-300 bg-emerald-700 text-white' : 'border-[#17231c]/10 bg-[#17231c] text-white'}`}
          >
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] ${isKitchenNotification ? 'bg-white/15' : 'bg-white/10'}`}>
              {isKitchenNotification ? <ChefHat className="h-4 w-4" /> : <BellRing className="h-4 w-4" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[8px] font-black uppercase tracking-[.12em] text-white/55">
                {isKitchenNotification ? (isEnglish ? 'Kitchen update' : 'Update dapur') : (isEnglish ? 'Cashier notification' : 'Notifikasi kasir')}
              </p>
              <p className="mt-0.5 truncate text-[11px] font-black">{notification}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <CashPaymentModal />
      <PrinterSettingsModal />
    </div>
  );
}

function SideSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-5 last:mb-0">
      <p className="mb-2 px-3 text-[8px] font-black uppercase tracking-[.16em] text-white/25">{title}</p>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function SideNavItem({ item, active, isEnglish, onClick }: { item: NavItem; active: boolean; isEnglish: boolean; onClick: () => void }) {
  const Icon = item.icon;
  return (
    <button type="button" onClick={onClick} className={`group flex min-h-[44px] w-full items-center gap-3 rounded-[12px] px-3 text-left transition ${active ? 'bg-white text-[#17231c]' : 'text-white/58 hover:bg-white/[0.07] hover:text-white'}`}>
      <Icon className="h-[17px] w-[17px] shrink-0" />
      <span className="min-w-0 flex-1 truncate text-[11px] font-black">{isEnglish ? item.labelEn : item.labelId}</span>
      {typeof item.count === 'number' && item.count > 0 && <span className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[8px] font-black ${active ? 'bg-[#edf2ed] text-[#405047]' : 'bg-white/10 text-white'}`}>{item.count > 99 ? '99+' : item.count}</span>}
      {active && <ChevronRight className="h-3.5 w-3.5 text-[#405047]/45" />}
    </button>
  );
}

function TopMetric({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`min-w-[118px] rounded-[12px] border px-3.5 py-2.5 ${strong ? 'border-[#405047]/15 bg-[#edf2ed]' : 'border-[#17231c]/[0.07] bg-white'}`}>
      <p className="text-[8px] font-black uppercase tracking-[.1em] text-[#17231c]/35">{label}</p>
      <p className="mt-1 truncate text-[12px] font-black tracking-[-.02em]">{value}</p>
    </div>
  );
}
