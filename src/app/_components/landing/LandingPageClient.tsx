'use client';

import { useMemo, useState, type ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Check,
  ChefHat,
  CreditCard,
  LayoutDashboard,
  Mail,
  Menu,
  QrCode,
  Receipt,
  ScanLine,
  ShoppingBag,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa6';

import { KALOO_BRAND } from '@/config/brand';
import { isAddonEnabled } from '@/config/addons';
import { useLanguageStore } from '@/store/language.store';

type Locale = 'id' | 'en';

const PLATFORM_FEE_RATE = 0.014;

const PHOTOS = {
  cashier:
    'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1200&q=85',
  kitchen:
    'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=1200&q=85',
  cafe:
    'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=1400&q=85',
  customer:
    'https://images.unsplash.com/photo-1525186402429-b4ff38bedbec?auto=format&fit=crop&w=1200&q=85',
  coffee:
    'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=85',
} as const;

const copy = {
  id: {
    nav: {
      home: 'Beranda',
      product: 'Produk',
      flow: 'Alur',
      pricing: 'Harga',
      addons: 'Add-on',
      login: 'Login',
      register: 'Daftar Sekarang',
    },
    hero: {
      eyebrow: 'Sistem kasir & operasional F&B',
      line1: 'SATU SISTEM.',
      line2: 'SEMUA',
      line3: 'TERKENDALI.',
      body:
        'Kelola penjualan, pemesanan pelanggan, dapur, pembayaran, promo, loyalty, dan laporan bisnis dalam satu alur yang benar-benar terhubung.',
      demo: 'Lihat Demo',
      start: 'Mulai Gratis',
      side: 'KALOO POS',
      sideSmall: 'Point of sale modern untuk bisnis F&B',
      roleCashier: 'Kasir',
      roleCashierText: 'Transaksi cepat & akurat',
      roleCustomer: 'Pelanggan',
      roleCustomerText: 'Pesan mandiri lebih praktis',
      roleKitchen: 'Dapur',
      roleKitchenText: 'Kelola pesanan tanpa antrean',
      roleOwner: 'Pemilik',
      roleOwnerText: 'Pantau bisnis kapan saja',
    },
    quick: [
      ['Transaksi Super Cepat', 'POS yang ringan dan fokus pada alur kasir.'],
      ['QR Table Ordering', 'Pelanggan pesan langsung dari meja.'],
      ['Dapur Real-time', 'Order masuk ke kitchen tanpa input ulang.'],
      ['Laporan Lengkap', 'Pantau omzet, menu, outlet, dan pelanggan.'],
      ['Add-on Fleksibel', 'Aktifkan modul tambahan saat diperlukan.'],
    ],
    workflow: {
      label: 'ALUR KERJA TERPADU',
      title: 'Satu order bergerak dari meja sampai laporan tanpa putus.',
      body:
        'Tidak ada lagi catat ulang. Pelanggan, kasir, dapur, dan pemilik bekerja di atas transaksi yang sama.',
      steps: [
        ['01', 'Pelanggan', 'Scan QR & pesan'],
        ['02', 'Sistem', 'Order masuk otomatis'],
        ['03', 'Dapur', 'Siapkan pesanan'],
        ['04', 'Kasir', 'Selesaikan pembayaran'],
        ['05', 'Pemilik', 'Pantau & analisis'],
      ],
    },
    roles: {
      eyebrow: 'Dibuat untuk setiap peran',
      title: 'Empat workspace. Satu sumber data.',
      cards: [
        {
          key: 'kasir',
          title: 'Kasir',
          body: 'Proses transaksi, voucher, member, pembayaran, dan cetak struk dalam satu layar.',
          chip: 'SELL',
        },
        {
          key: 'pelanggan',
          title: 'Pelanggan',
          body: 'Pesan dari meja melalui browser tanpa install aplikasi dan tanpa antre di kasir.',
          chip: 'ORDER',
        },
        {
          key: 'dapur',
          title: 'Dapur',
          body: 'Terima order real-time, atur antrean, dan ubah status sampai pesanan siap disajikan.',
          chip: 'PREPARE',
        },
        {
          key: 'pemilik',
          title: 'Pemilik',
          body: 'Pantau outlet, penjualan, staf, promo, loyalty, dan ledger dalam satu dashboard.',
          chip: 'CONTROL',
        },
      ],
    },
    why: {
      vertical: 'TERHUBUNG',
      eyebrow: 'Kenapa KALOO?',
      title: 'Operasional terasa sederhana karena sistemnya bekerja di belakang layar.',
      points: [
        'Lebih sedikit input berulang',
        'Data antar divisi langsung sinkron',
        'Siap untuk multi-outlet',
        'Promo, voucher & loyalty terintegrasi',
        'Riwayat transaksi dan ledger rapi',
      ],
      loyaltyTitle: 'Bangun pelanggan setia, bukan cuma transaksi.',
      loyaltyBody:
        'Program poin, tier member, voucher, promo, dan riwayat customer membantu bisnis meningkatkan repeat order.',
    },
    pricing: {
      vertical: 'TRANSPARAN',
      eyebrow: 'Harga',
      title: 'Biaya transaksi yang mudah dipahami.',
      fee: '1,4%',
      feeLabel: 'flat platform fee',
      free: 'Rp0',
      freeLabel: 'software / bulan',
      desc:
        'Satu tarif untuk transaksi yang tercatat melalui KALOO POS. Core software tanpa biaya subscription bulanan.',
      included: [
        'POS & Cashier',
        'QR Menu',
        'Kitchen Display',
        'Promo & Loyalty',
        'Sales Analytics',
        'Multi Outlet',
      ],
      note: 'Termasuk transaksi cash dan QRIS yang tercatat di sistem.',
      button: 'Mulai dengan KALOO',
    },
    addons: {
      eyebrow: 'Ekstensi ketika dibutuhkan',
      title: 'Core tetap sederhana. Kemampuan bisa berkembang.',
      attendance: {
        tag: 'WORKFORCE',
        title: 'KALOO Attendance',
        body: 'Absensi, shift, keterlambatan, dan histori staf untuk kebutuhan operasional yang lebih besar.',
      },
      pager: {
        tag: 'IOT',
        title: 'KALOO Smart Pager',
        body: 'Hubungkan status pesanan dengan pager pelanggan untuk outlet dengan antrean tinggi.',
      },
    },
    closing: {
      eyebrow: 'Siap mengoptimalkan bisnis F&B Anda?',
      title: 'Mulai lebih rapi. Tumbuh tanpa membuat operasional makin rumit.',
      button: 'Mulai Gratis Sekarang',
      contact: 'Bicara dengan tim KALOO',
    },
    footer: {
      desc: 'Restaurant Operating System',
      location: 'Semarang, Indonesia',
    },
    modal: {
      title: 'Jadwalkan demo KALOO POS',
      body: 'Pilih WhatsApp atau email. Tim KALOO akan membantu menjelaskan alur implementasi yang sesuai untuk outlet Anda.',
      wa:
        'Halo tim KALOO POS,\n\nSaya tertarik untuk mencoba / menjadwalkan demo KALOO POS.\n\nMohon informasikan detail layanan dan jadwal demo.\n\nTerima kasih.',
      subject: 'Permintaan Demo KALOO POS',
    },
  },
  en: {
    nav: {
      home: 'Home',
      product: 'Product',
      flow: 'Flow',
      pricing: 'Pricing',
      addons: 'Add-on',
      login: 'Login',
      register: 'Get Started',
    },
    hero: {
      eyebrow: 'F&B cashier & operations system',
      line1: 'ONE SYSTEM.',
      line2: 'EVERYTHING',
      line3: 'IN CONTROL.',
      body:
        'Manage sales, customer ordering, kitchen flow, payments, promotions, loyalty, and business reporting through one connected operation.',
      demo: 'View Demo',
      start: 'Start Free',
      side: 'KALOO POS',
      sideSmall: 'Modern point of sale for F&B businesses',
      roleCashier: 'Cashier',
      roleCashierText: 'Fast & accurate transactions',
      roleCustomer: 'Customer',
      roleCustomerText: 'Simpler self ordering',
      roleKitchen: 'Kitchen',
      roleKitchenText: 'Manage orders without chaos',
      roleOwner: 'Owner',
      roleOwnerText: 'Monitor the business anywhere',
    },
    quick: [
      ['Faster Transactions', 'A light POS focused on cashier flow.'],
      ['QR Table Ordering', 'Customers order directly from the table.'],
      ['Real-time Kitchen', 'Orders reach kitchen without re-entry.'],
      ['Complete Reports', 'Track sales, menu, outlets, and customers.'],
      ['Flexible Add-ons', 'Enable extra modules only when needed.'],
    ],
    workflow: {
      label: 'CONNECTED WORKFLOW',
      title: 'One order moves from table to report without breaking the flow.',
      body:
        'No duplicate entry. Customer, cashier, kitchen, and owner work on top of the same transaction.',
      steps: [
        ['01', 'Customer', 'Scan QR & order'],
        ['02', 'System', 'Order enters automatically'],
        ['03', 'Kitchen', 'Prepare the order'],
        ['04', 'Cashier', 'Complete payment'],
        ['05', 'Owner', 'Monitor & analyze'],
      ],
    },
    roles: {
      eyebrow: 'Built for every role',
      title: 'Four workspaces. One source of truth.',
      cards: [
        {
          key: 'kasir',
          title: 'Cashier',
          body: 'Process transactions, vouchers, members, payments, and receipts from one screen.',
          chip: 'SELL',
        },
        {
          key: 'pelanggan',
          title: 'Customer',
          body: 'Order at the table from the browser without installing an app or queuing at the cashier.',
          chip: 'ORDER',
        },
        {
          key: 'dapur',
          title: 'Kitchen',
          body: 'Receive orders in real time, organize the queue, and update progress until ready.',
          chip: 'PREPARE',
        },
        {
          key: 'pemilik',
          title: 'Owner',
          body: 'Monitor outlets, sales, staff, promotions, loyalty, and ledger in one dashboard.',
          chip: 'CONTROL',
        },
      ],
    },
    why: {
      vertical: 'CONNECTED',
      eyebrow: 'Why KALOO?',
      title: 'Operations feel simpler because the system handles complexity behind the scenes.',
      points: [
        'Less repeated input',
        'Data syncs across roles',
        'Ready for multi-outlet',
        'Integrated promo, voucher & loyalty',
        'Clean transaction history and ledger',
      ],
      loyaltyTitle: 'Build loyal customers, not just transactions.',
      loyaltyBody:
        'Points, membership tiers, vouchers, promotions, and customer history help increase repeat orders.',
    },
    pricing: {
      vertical: 'TRANSPARENT',
      eyebrow: 'Pricing',
      title: 'Transaction pricing that is easy to understand.',
      fee: '1.4%',
      feeLabel: 'flat platform fee',
      free: 'Rp0',
      freeLabel: 'software / month',
      desc:
        'One rate for transactions recorded through KALOO POS. Core software has no monthly subscription fee.',
      included: [
        'POS & Cashier',
        'QR Menu',
        'Kitchen Display',
        'Promo & Loyalty',
        'Sales Analytics',
        'Multi Outlet',
      ],
      note: 'Includes cash and QRIS transactions recorded in the system.',
      button: 'Start with KALOO',
    },
    addons: {
      eyebrow: 'Extensions when needed',
      title: 'Keep the core simple. Expand capabilities later.',
      attendance: {
        tag: 'WORKFORCE',
        title: 'KALOO Attendance',
        body: 'Attendance, shifts, lateness, and staff history for businesses with larger operational needs.',
      },
      pager: {
        tag: 'IOT',
        title: 'KALOO Smart Pager',
        body: 'Connect order status to customer pagers for outlets with higher queue volume.',
      },
    },
    closing: {
      eyebrow: 'Ready to optimize your F&B business?',
      title: 'Start cleaner. Grow without making operations more complicated.',
      button: 'Start Free Now',
      contact: 'Talk to the KALOO team',
    },
    footer: {
      desc: 'Restaurant Operating System',
      location: 'Semarang, Indonesia',
    },
    modal: {
      title: 'Schedule a KALOO POS demo',
      body: 'Choose WhatsApp or email. The KALOO team will help explain the implementation flow that fits your outlet.',
      wa:
        'Hello KALOO POS team,\n\nI am interested in trying / scheduling a KALOO POS demo.\n\nPlease share the service details and demo schedule.\n\nThank you.',
      subject: 'KALOO POS Demo Request',
    },
  },
} as const;

const whatsappNumber = '6285176773826';
const emailAddress = 'support@kaloopos.com';

export default function LandingPageClient() {
  const locale = useLanguageStore((state) => state.locale) as Locale;
  const t = copy[locale];

  const [mobileOpen, setMobileOpen] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);

  const showAttendance = isAddonEnabled('attendance');
  const showPager = isAddonEnabled('pager');
  const showAddons = showAttendance || showPager;

  const setLocale = (nextLocale: Locale) => {
    useLanguageStore.setState({ locale: nextLocale });
    if (typeof document !== 'undefined') document.documentElement.lang = nextLocale;
  };

  const whatsappUrl = useMemo(
    () => `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(t.modal.wa)}`,
    [t.modal.wa],
  );

  const emailUrl = useMemo(
    () =>
      `mailto:${emailAddress}?subject=${encodeURIComponent(t.modal.subject)}&body=${encodeURIComponent(
        t.modal.wa,
      )}`,
    [t.modal.subject, t.modal.wa],
  );

  const nav = [
    [t.nav.home, '#home'],
    [t.nav.product, '#product'],
    [t.nav.flow, '#flow'],
    [t.nav.pricing, '#pricing'],
    ...(showAddons ? [[t.nav.addons, '#addons']] : []),
  ];

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#fbfbfa] text-[#161616] selection:bg-[#405047] selection:text-white">
      <header className="fixed inset-x-0 top-0 z-50 border-b border-black/5 bg-[#fbfbfa]/92 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-[1580px] items-center justify-between px-5 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <div className="relative size-10 overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-black/5">
              <Image src="/logo.png" alt={`${KALOO_BRAND.name} logo`} fill priority sizes="40px" className="object-contain p-1.5" />
            </div>
            <div className="text-[18px] font-black tracking-[-0.04em]">KALOO POS</div>
          </Link>

          <nav className="hidden items-center gap-8 lg:flex">
            {nav.map(([label, href]) => (
              <a key={href} href={href} className="text-[13px] font-bold text-black/60 transition hover:text-black">
                {label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <LanguageSwitch locale={locale} onChange={setLocale} />
            <Link href="/login" className="hidden rounded-full border border-black/15 px-5 py-2.5 text-[12px] font-black sm:inline-flex">
              {t.nav.login}
            </Link>
            <Link href="/register" className="hidden rounded-full bg-[#171717] px-5 py-2.5 text-[12px] font-black text-white sm:inline-flex">
              {t.nav.register}
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="inline-flex size-10 items-center justify-center rounded-full border border-black/10 bg-white lg:hidden"
              aria-label="Open menu"
            >
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t border-black/5 bg-[#fbfbfa] p-4 lg:hidden">
            <div className="mx-auto max-w-2xl rounded-3xl border border-black/8 bg-white p-3 shadow-xl">
              {nav.map(([label, href]) => (
                <a
                  key={href}
                  href={href}
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-12 items-center justify-between rounded-2xl px-4 text-sm font-bold hover:bg-black/[0.03]"
                >
                  {label}
                  <ArrowUpRight size={15} />
                </a>
              ))}
              <div className="mt-2 grid grid-cols-2 gap-2 border-t border-black/5 pt-3 sm:hidden">
                <Link href="/login" className="flex min-h-11 items-center justify-center rounded-2xl border border-black/10 text-sm font-bold">
                  {t.nav.login}
                </Link>
                <Link href="/register" className="flex min-h-11 items-center justify-center rounded-2xl bg-[#171717] text-sm font-bold text-white">
                  {t.nav.register}
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      <main>
        <section id="home" className="relative min-h-screen overflow-hidden pt-[76px]">
          <div className="absolute right-[-140px] top-[140px] hidden h-[620px] w-[620px] rotate-[12deg] rounded-[96px] bg-[#405047] lg:block" />
          <div className="absolute right-[16%] top-[110px] hidden size-[220px] rounded-full bg-[#edf2ed] lg:block" />

          <div className="mx-auto grid min-h-[860px] max-w-[1580px] grid-cols-1 px-5 pb-10 pt-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(650px,1.2fr)] lg:px-8 lg:pb-16 lg:pt-14">
            <div className="relative z-20 flex flex-col justify-center py-8 lg:py-14">
              <div className="mb-6 inline-flex w-fit items-center gap-2 rounded-full border border-black/10 bg-white px-4 py-2 text-[10px] font-black uppercase tracking-[0.14em] shadow-sm">
                <span className="size-2 rounded-full bg-[#171717]" />
                {t.hero.eyebrow}
              </div>

              <h1 className="max-w-[750px] text-[clamp(4rem,7vw,8.8rem)] font-black italic leading-[0.78] tracking-[-0.07em]">
                <span className="block">{t.hero.line1}</span>
                <span className="block">{t.hero.line2}</span>
                <span className="relative block w-fit">
                  {t.hero.line3}
                  <span className="absolute -bottom-3 left-1 h-[8px] w-full -rotate-1 rounded-full bg-[#edf2ed]" />
                </span>
              </h1>

              <p className="mt-10 max-w-xl text-[16px] font-medium leading-7 text-black/60 sm:text-[18px] sm:leading-8">
                {t.hero.body}
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setDemoOpen(true)}
                  className="group inline-flex min-h-13 items-center justify-center gap-3 rounded-full bg-[#171717] px-6 text-sm font-black text-white shadow-[0_12px_35px_rgba(23,23,23,0.18)] transition hover:-translate-y-1"
                >
                  <span className="flex size-8 items-center justify-center rounded-full bg-white/15">
                    <ScanLine size={16} />
                  </span>
                  {t.hero.demo}
                  <ArrowRight size={16} className="transition group-hover:translate-x-1" />
                </button>
                <Link
                  href="/register"
                  className="inline-flex min-h-13 items-center justify-center gap-3 rounded-full border-2 border-black px-7 text-sm font-black transition hover:bg-black hover:text-white"
                >
                  {t.hero.start}
                  <ArrowRight size={16} />
                </Link>
              </div>

              <div className="mt-10 grid max-w-2xl grid-cols-3 gap-4 border-t border-black/10 pt-6 text-[11px] font-black uppercase tracking-[0.08em] text-black/50">
                <div>
                  <div className="text-xl font-black tracking-[-0.04em] text-black">POS</div>
                  <div className="mt-1">Realtime</div>
                </div>
                <div>
                  <div className="text-xl font-black tracking-[-0.04em] text-black">QR</div>
                  <div className="mt-1">Ordering</div>
                </div>
                <div>
                  <div className="text-xl font-black tracking-[-0.04em] text-black">Multi</div>
                  <div className="mt-1">Outlet</div>
                </div>
              </div>
            </div>

            <div className="relative min-h-[680px] lg:min-h-full">
              <div className="absolute inset-x-0 bottom-8 top-0 overflow-hidden rounded-[44px] bg-[#405047] lg:left-[3%] lg:right-0 lg:rounded-[70px]">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_15%,rgba(255,255,255,0.18),transparent_34%),radial-gradient(circle_at_20%_80%,rgba(186,255,24,0.16),transparent_30%)]" />
              </div>

              <div className="absolute right-[-12px] top-[34px] z-30 hidden h-[610px] items-center lg:flex">
                <div className="flex h-full flex-col items-center justify-between py-3 text-white">
                  <div className="text-[clamp(3rem,4.4vw,5.8rem)] font-black leading-none [writing-mode:vertical-rl] rotate-180 tracking-[-0.05em]">
                    {t.hero.side}
                  </div>
                  <div className="mt-5 flex flex-col items-center gap-3 text-[10px] font-bold uppercase tracking-[0.15em] text-white/70 [writing-mode:vertical-rl] rotate-180">
                    {t.hero.sideSmall}
                  </div>
                </div>
              </div>

              <div className="absolute left-[4%] top-[9%] z-20 w-[50%] overflow-hidden rounded-[38px] border-4 border-white/80 bg-white shadow-2xl sm:w-[45%] lg:left-[9%] lg:top-[5%] lg:w-[42%]">
                <img src={PHOTOS.cashier} alt="Cashier using POS" className="h-[230px] w-full object-cover sm:h-[270px] lg:h-[300px]" />
                <RoleBadge title={t.hero.roleCashier} text={t.hero.roleCashierText} tone="blue" icon={<CreditCard size={17} />} />
              </div>

              <div className="absolute right-[8%] top-[10%] z-20 w-[35%] overflow-hidden rounded-[34px] border-4 border-white/80 bg-white shadow-2xl lg:right-[12%] lg:top-[8%]">
                <img src={PHOTOS.customer} alt="Customer ordering" className="h-[210px] w-full object-cover sm:h-[245px] lg:h-[270px]" />
                <RoleBadge title={t.hero.roleCustomer} text={t.hero.roleCustomerText} tone="lime" icon={<QrCode size={17} />} />
              </div>

              <div className="absolute bottom-[11%] left-[6%] z-20 w-[38%] overflow-hidden rounded-[34px] border-4 border-white/80 bg-white shadow-2xl lg:left-[8%] lg:w-[34%]">
                <img src={PHOTOS.kitchen} alt="Kitchen team" className="h-[195px] w-full object-cover sm:h-[230px]" />
                <RoleBadge title={t.hero.roleKitchen} text={t.hero.roleKitchenText} tone="dark" icon={<ChefHat size={17} />} />
              </div>

              <div className="absolute bottom-[7%] right-[8%] z-20 w-[42%] overflow-hidden rounded-[36px] border-4 border-white/80 bg-white shadow-2xl lg:right-[12%] lg:w-[37%]">
                <OwnerMockup title={t.hero.roleOwner} text={t.hero.roleOwnerText} />
              </div>

              <div className="absolute left-1/2 top-1/2 z-40 w-[62%] -translate-x-1/2 -translate-y-[38%] rotate-[-4deg] sm:w-[58%] lg:w-[55%]">
                <PosTerminal />
              </div>
            </div>
          </div>
        </section>

        <section id="product" className="border-y border-black/10 bg-[#fbfbfa]">
          <div className="mx-auto grid max-w-[1580px] grid-cols-2 divide-x divide-y divide-black/10 sm:grid-cols-3 lg:grid-cols-5 lg:divide-y-0">
            {t.quick.map(([title, body], index) => {
              const Icon = [Zap, QrCode, ChefHat, BarChart3, Sparkles][index];
              return (
                <div key={title} className="group min-h-[185px] p-6 transition hover:bg-white lg:p-8">
                  <Icon size={28} strokeWidth={2.1} className="text-[#171717] transition group-hover:-translate-y-1" />
                  <h3 className="mt-6 text-[17px] font-black tracking-[-0.03em]">{title}</h3>
                  <p className="mt-2 text-[12px] leading-5 text-black/48">{body}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section id="flow" className="relative overflow-hidden bg-[#0e0f0f] py-20 text-white lg:py-28">
          <div className="pointer-events-none absolute -right-20 top-16 size-[420px] rounded-full bg-[#171717]/25 blur-[100px]" />
          <div className="mx-auto grid max-w-[1580px] gap-12 px-5 lg:grid-cols-[130px_1fr] lg:px-8">
            <div className="hidden items-start justify-center lg:flex">
              <div className="sticky top-28 text-[68px] font-black italic leading-none text-white/12 [writing-mode:vertical-rl] rotate-180">
                {t.workflow.label}
              </div>
            </div>

            <div>
              <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-end">
                <div>
                  <div className="text-[11px] font-black uppercase tracking-[0.18em] text-[#edf2ed]">{t.workflow.label}</div>
                  <h2 className="mt-4 max-w-3xl text-[clamp(2.8rem,5vw,5.8rem)] font-black leading-[0.9] tracking-[-0.055em]">
                    {t.workflow.title}
                  </h2>
                </div>
                <p className="max-w-xl text-[15px] leading-7 text-white/52 lg:ml-auto">{t.workflow.body}</p>
              </div>

              <div className="mt-14 rounded-[34px] border border-white/10 bg-white/[0.04] p-3 sm:p-5">
                <div className="grid gap-3 lg:grid-cols-5">
                  {t.workflow.steps.map(([number, title, body], index) => {
                    const StepIcon = [QrCode, ShoppingBag, ChefHat, CreditCard, BarChart3][index];
                    return (
                      <div key={number} className="relative rounded-[26px] bg-white p-5 text-black lg:min-h-[250px]">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-black uppercase tracking-[0.15em] text-black/35">{number}</span>
                          <span className="flex size-9 items-center justify-center rounded-full bg-[#edf2ed] text-black">
                            <StepIcon size={17} />
                          </span>
                        </div>
                        <h3 className="mt-12 text-[20px] font-black tracking-[-0.03em]">{title}</h3>
                        <p className="mt-2 text-[13px] leading-5 text-black/52">{body}</p>
                        {index < t.workflow.steps.length - 1 && (
                          <ArrowRight className="absolute -right-5 top-1/2 z-20 hidden -translate-y-1/2 text-[#edf2ed] lg:block" size={25} />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="relative overflow-hidden bg-[#fbfbfa] py-20 lg:py-28">
          <div className="mx-auto max-w-[1580px] px-5 lg:px-8">
            <div className="grid gap-10 lg:grid-cols-[0.78fr_1.22fr] lg:items-end">
              <div>
                <div className="text-[11px] font-black uppercase tracking-[0.18em] text-[#405047]">{t.roles.eyebrow}</div>
                <h2 className="mt-4 max-w-2xl text-[clamp(3rem,5vw,6rem)] font-black leading-[0.9] tracking-[-0.06em]">{t.roles.title}</h2>
              </div>
              <div className="hidden items-end justify-end lg:flex">
                <div className="text-[82px] font-black leading-[0.76] text-black/[0.06]">01—04</div>
              </div>
            </div>

            <div className="mt-12 grid gap-4 lg:grid-cols-2">
              {t.roles.cards.map((card, index) => {
                const image = [PHOTOS.cashier, PHOTOS.customer, PHOTOS.kitchen, PHOTOS.cafe][index];
                const tone = index === 1 ? 'bg-[#edf2ed]' : index === 2 ? 'bg-[#66806d] text-white' : 'bg-[#405047] text-white';
                return (
                  <article key={card.key} className="group relative min-h-[420px] overflow-hidden rounded-[42px] bg-black">
                    <img src={image} alt={card.title} className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/78 via-black/12 to-transparent" />
                    <div className="absolute left-5 top-5 rounded-full bg-white/90 px-4 py-2 text-[10px] font-black uppercase tracking-[0.15em] text-black backdrop-blur">
                      0{index + 1} / {card.title}
                    </div>
                    <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-5">
                      <div className="max-w-[72%] text-white">
                        <h3 className="text-[32px] font-black tracking-[-0.045em]">{card.title}</h3>
                        <p className="mt-2 text-[13px] leading-5 text-white/72">{card.body}</p>
                      </div>
                      <div className={`rounded-2xl px-4 py-3 text-[11px] font-black tracking-[0.13em] ${tone}`}>{card.chip}</div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="relative overflow-hidden border-y border-black/10 bg-white py-20 lg:py-28">
          <div className="mx-auto grid max-w-[1580px] gap-8 px-5 lg:grid-cols-[120px_0.95fr_1.05fr] lg:px-8">
            <div className="hidden items-center justify-center lg:flex">
              <div className="text-[74px] font-black italic leading-none text-black/8 [writing-mode:vertical-rl] rotate-180">
                {t.why.vertical}
              </div>
            </div>

            <div className="rounded-[42px] bg-[#f7f7f5] p-7 sm:p-9 lg:p-11">
              <div className="text-[11px] font-black uppercase tracking-[0.18em] text-[#405047]">{t.why.eyebrow}</div>
              <h2 className="mt-4 text-[clamp(2.6rem,4vw,4.9rem)] font-black leading-[0.92] tracking-[-0.055em]">{t.why.title}</h2>
              <div className="mt-9 space-y-4">
                {t.why.points.map((point) => (
                  <div key={point} className="flex items-center gap-3 text-[14px] font-bold">
                    <span className="flex size-8 items-center justify-center rounded-full bg-[#edf2ed]">
                      <Check size={16} strokeWidth={3} />
                    </span>
                    {point}
                  </div>
                ))}
              </div>
            </div>

            <div className="relative min-h-[560px] overflow-hidden rounded-[42px] bg-[#171717] p-7 text-white sm:p-9 lg:p-11">
              <div className="absolute -right-12 -top-12 size-[240px] rounded-full bg-[#edf2ed]" />
              <div className="absolute bottom-[-100px] right-[-30px] size-[280px] rounded-full border-[44px] border-white/10" />
              <div className="relative z-10 max-w-xl">
                <div className="inline-flex rounded-full bg-white/12 px-3 py-2 text-[10px] font-black uppercase tracking-[0.16em]">Loyalty & Reward</div>
                <h3 className="mt-5 text-[clamp(2.7rem,4vw,5rem)] font-black leading-[0.91] tracking-[-0.055em]">{t.why.loyaltyTitle}</h3>
                <p className="mt-5 max-w-lg text-[14px] leading-6 text-white/70">{t.why.loyaltyBody}</p>
              </div>

              <div className="absolute bottom-10 left-8 right-8 grid grid-cols-[1fr_0.8fr] gap-4">
                <div className="rotate-[-6deg] rounded-[26px] bg-[#edf2ed] p-6 text-black shadow-2xl">
                  <div className="text-[10px] font-black uppercase tracking-[0.16em]">KALOO LOYALTY</div>
                  <div className="mt-10 text-[34px] font-black tracking-[-0.04em]">3.260</div>
                  <div className="text-xs font-bold text-black/55">POINTS</div>
                </div>
                <div className="translate-y-7 rotate-[5deg] rounded-[26px] bg-[#161616] p-6 shadow-2xl">
                  <div className="text-[10px] font-black uppercase tracking-[0.16em] text-white/50">MEMBER TIER</div>
                  <div className="mt-10 text-[30px] font-black text-white">LOYAL</div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full w-3/4 bg-[#edf2ed]" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="pricing" className="relative overflow-hidden bg-[#405047] py-20 text-white lg:py-28">
          <div className="mx-auto grid max-w-[1580px] gap-10 px-5 lg:grid-cols-[120px_0.85fr_1.15fr] lg:px-8">
            <div className="hidden items-start justify-center lg:flex">
              <div className="text-[76px] font-black italic leading-none text-white/14 [writing-mode:vertical-rl] rotate-180">{t.pricing.vertical}</div>
            </div>

            <div>
              <div className="text-[11px] font-black uppercase tracking-[0.18em] text-[#edf2ed]">{t.pricing.eyebrow}</div>
              <h2 className="mt-4 max-w-2xl text-[clamp(3rem,5vw,6rem)] font-black leading-[0.9] tracking-[-0.06em]">{t.pricing.title}</h2>
              <p className="mt-6 max-w-xl text-[15px] leading-7 text-white/65">{t.pricing.desc}</p>

              <div className="mt-9 grid max-w-xl grid-cols-2 gap-3">
                {t.pricing.included.map((item) => (
                  <div key={item} className="flex items-center gap-2 rounded-2xl border border-white/12 bg-white/[0.06] px-4 py-3 text-[12px] font-bold">
                    <Check size={14} className="text-[#edf2ed]" />
                    {item}
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:items-stretch">
              <div className="rounded-[42px] bg-white p-8 text-black shadow-2xl sm:p-10">
                <div className="text-[11px] font-black uppercase tracking-[0.16em] text-black/40">Core Software</div>
                <div className="mt-7 text-[clamp(4.5rem,8vw,7.8rem)] font-black leading-none tracking-[-0.08em]">{t.pricing.free}</div>
                <div className="mt-2 text-[13px] font-bold text-black/45">{t.pricing.freeLabel}</div>
                <div className="mt-10 h-px bg-black/10" />
                <p className="mt-5 text-[13px] leading-6 text-black/55">{t.pricing.note}</p>
              </div>

              <div className="relative overflow-hidden rounded-[42px] bg-[#edf2ed] p-8 text-black shadow-2xl sm:p-10">
                <div className="absolute -right-10 -top-10 size-[160px] rounded-full border-[28px] border-black/8" />
                <div className="relative z-10">
                  <div className="text-[11px] font-black uppercase tracking-[0.16em] text-black/45">Platform Fee</div>
                  <div className="mt-7 text-[clamp(4.5rem,8vw,7.8rem)] font-black italic leading-none tracking-[-0.09em]">{t.pricing.fee}</div>
                  <div className="mt-2 text-[13px] font-black uppercase tracking-[0.08em] text-black/55">{t.pricing.feeLabel}</div>
                  <button
                    type="button"
                    onClick={() => setDemoOpen(true)}
                    className="mt-10 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-black px-6 text-sm font-black text-white"
                  >
                    {t.pricing.button}
                    <ArrowRight size={16} />
                  </button>
                  <div className="mt-6 text-[11px] font-bold text-black/48">Flat rate: {(PLATFORM_FEE_RATE * 100).toFixed(1).replace('.', ',')}%</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {showAddons && (
          <section id="addons" className="bg-[#fbfbfa] py-20 lg:py-28">
            <div className="mx-auto max-w-[1580px] px-5 lg:px-8">
              <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-end">
                <div>
                  <div className="text-[11px] font-black uppercase tracking-[0.18em] text-[#405047]">{t.addons.eyebrow}</div>
                  <h2 className="mt-4 text-[clamp(3rem,5vw,5.5rem)] font-black leading-[0.9] tracking-[-0.055em]">{t.addons.title}</h2>
                </div>
              </div>

              <div className="mt-12 grid gap-4 lg:grid-cols-2">
                {showAttendance && (
                  <AddonCard
                    tag={t.addons.attendance.tag}
                    title={t.addons.attendance.title}
                    body={t.addons.attendance.body}
                    icon={<Users size={28} />}
                    accent="blue"
                  />
                )}
                {showPager && (
                  <AddonCard
                    tag={t.addons.pager.tag}
                    title={t.addons.pager.title}
                    body={t.addons.pager.body}
                    icon={<Receipt size={28} />}
                    accent="lime"
                  />
                )}
              </div>
            </div>
          </section>
        )}

        <section className="relative overflow-hidden border-t border-black/10 bg-[#fbfbfa] py-20 lg:py-28">
          <div className="absolute bottom-0 left-0 h-[48%] w-full bg-[linear-gradient(180deg,rgba(247,241,232,0),rgba(239,222,197,0.8))]" />
          <div className="absolute bottom-0 left-0 hidden h-[330px] w-[38%] overflow-hidden rounded-tr-[70px] lg:block">
            <img src={PHOTOS.cafe} alt="Cafe interior" className="h-full w-full object-cover" />
          </div>
          <div className="absolute bottom-0 right-0 hidden h-[300px] w-[32%] overflow-hidden rounded-tl-[70px] lg:block">
            <img src={PHOTOS.coffee} alt="Coffee" className="h-full w-full object-cover" />
          </div>

          <div className="relative z-10 mx-auto max-w-[1050px] px-5 text-center lg:px-8">
            <div className="text-[11px] font-black uppercase tracking-[0.2em] text-black/45">{t.closing.eyebrow}</div>
            <h2 className="mx-auto mt-5 max-w-4xl text-[clamp(3rem,6vw,6.6rem)] font-black leading-[0.87] tracking-[-0.065em]">{t.closing.title}</h2>
            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href="/register" className="inline-flex min-h-14 items-center justify-center gap-3 rounded-full bg-[#edf2ed] px-8 text-sm font-black text-black shadow-xl transition hover:-translate-y-1">
                {t.closing.button}
                <ArrowRight size={17} />
              </Link>
              <button
                type="button"
                onClick={() => setDemoOpen(true)}
                className="inline-flex min-h-14 items-center justify-center gap-3 rounded-full border-2 border-black px-8 text-sm font-black"
              >
                {t.closing.contact}
                <ArrowUpRight size={16} />
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-black/10 bg-[#171717] text-white">
        <div className="mx-auto grid max-w-[1580px] gap-8 px-5 py-10 sm:grid-cols-2 lg:grid-cols-[1fr_auto] lg:px-8">
          <div className="flex items-center gap-3">
            <div className="relative size-11 overflow-hidden rounded-xl bg-white">
              <Image src="/logo.png" alt={`${KALOO_BRAND.name} logo`} fill sizes="44px" className="object-contain p-1.5" />
            </div>
            <div>
              <div className="text-[17px] font-black">KALOO POS</div>
              <div className="text-[11px] text-white/45">{t.footer.desc}</div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[11px] font-bold text-white/50 sm:justify-end">
            <span>{t.footer.location}</span>
            <span>© {new Date().getFullYear()} KALOO POS</span>
          </div>
        </div>
      </footer>

      {demoOpen && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/55 p-3 backdrop-blur-sm sm:items-center">
          <div className="w-full max-w-xl overflow-hidden rounded-[34px] bg-[#fbfbfa] shadow-2xl">
            <div className="flex items-start justify-between border-b border-black/10 p-6 sm:p-8">
              <div>
                <div className="text-[11px] font-black uppercase tracking-[0.16em] text-[#405047]">KALOO POS</div>
                <h3 className="mt-2 text-[30px] font-black tracking-[-0.045em]">{t.modal.title}</h3>
                <p className="mt-2 max-w-md text-[13px] leading-6 text-black/52">{t.modal.body}</p>
              </div>
              <button type="button" onClick={() => setDemoOpen(false)} className="flex size-10 shrink-0 items-center justify-center rounded-full border border-black/10 bg-white">
                <X size={18} />
              </button>
            </div>
            <div className="grid gap-3 p-6 sm:grid-cols-2 sm:p-8">
              <a href={whatsappUrl} target="_blank" rel="noreferrer" className="flex min-h-16 items-center justify-between rounded-2xl bg-[#171717] px-5 text-sm font-black text-white">
                <span className="flex items-center gap-3"><FaWhatsapp size={22} />WhatsApp</span>
                <ArrowUpRight size={17} />
              </a>
              <a href={emailUrl} className="flex min-h-16 items-center justify-between rounded-2xl border border-black/10 bg-white px-5 text-sm font-black">
                <span className="flex items-center gap-3"><Mail size={20} />Email</span>
                <ArrowUpRight size={17} />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function LanguageSwitch({ locale, onChange }: { locale: Locale; onChange: (locale: Locale) => void }) {
  return (
    <div className="flex items-center rounded-full border border-black/10 bg-white p-1 shadow-sm">
      <button
        type="button"
        onClick={() => onChange('id')}
        className={`rounded-full px-3 py-2 text-[10px] font-black ${locale === 'id' ? 'bg-black text-white' : 'text-black/45'}`}
      >
        ID
      </button>
      <button
        type="button"
        onClick={() => onChange('en')}
        className={`rounded-full px-3 py-2 text-[10px] font-black ${locale === 'en' ? 'bg-black text-white' : 'text-black/45'}`}
      >
        EN
      </button>
    </div>
  );
}

function RoleBadge({
  title,
  text,
  tone,
  icon,
}: {
  title: string;
  text: string;
  tone: 'blue' | 'lime' | 'dark';
  icon: ReactNode;
}) {
  const toneClass = tone === 'blue' ? 'bg-[#405047] text-white' : tone === 'lime' ? 'bg-[#edf2ed] text-black' : 'bg-[#161616] text-white';
  return (
    <div className={`absolute bottom-3 left-3 right-3 flex items-center gap-3 rounded-2xl px-4 py-3 ${toneClass}`}>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-white/15">{icon}</span>
      <div className="min-w-0">
        <div className="truncate text-[12px] font-black">{title}</div>
        <div className="truncate text-[9px] font-semibold opacity-65">{text}</div>
      </div>
    </div>
  );
}

function OwnerMockup({ title, text }: { title: string; text: string }) {
  return (
    <div className="relative h-[260px] overflow-hidden bg-[#161616] p-5 text-white sm:h-[290px]">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[10px] font-black uppercase tracking-[0.14em] text-white/40">Business overview</div>
          <div className="mt-1 text-[17px] font-black">Rp 12.540.000</div>
        </div>
        <BarChart3 size={23} className="text-[#edf2ed]" />
      </div>
      <div className="mt-8 flex h-[92px] items-end gap-2">
        {[42, 65, 48, 80, 72, 94, 86].map((height, index) => (
          <div key={index} className="flex-1 rounded-t-lg bg-white/10" style={{ height: `${height}%` }}>
            <div className="h-full rounded-t-lg bg-gradient-to-t from-[#405047] to-[#66806d]" />
          </div>
        ))}
      </div>
      <div className="absolute bottom-3 left-3 right-3 flex items-center gap-3 rounded-2xl bg-white px-4 py-3 text-black">
        <span className="flex size-8 items-center justify-center rounded-xl bg-[#edf2ed]"><LayoutDashboard size={17} /></span>
        <div>
          <div className="text-[12px] font-black">{title}</div>
          <div className="text-[9px] font-semibold text-black/50">{text}</div>
        </div>
      </div>
    </div>
  );
}

function PosTerminal() {
  return (
    <div className="relative">
      <div className="rounded-[34px] bg-[#171717] p-3 shadow-[0_35px_80px_rgba(0,0,0,0.45)] sm:p-4">
        <div className="overflow-hidden rounded-[25px] bg-[#f5f5f2]">
          <div className="flex h-10 items-center justify-between border-b border-black/5 bg-white px-4">
            <div className="text-[9px] font-black tracking-[0.12em]">KALOO POS</div>
            <div className="flex items-center gap-2 text-[8px] font-bold text-black/35">
              <span className="size-1.5 rounded-full bg-emerald-500" /> Outlet Utama
            </div>
          </div>
          <div className="grid grid-cols-[0.72fr_1.6fr_0.9fr] gap-2 p-3 sm:p-4">
            <div className="rounded-xl bg-[#171717] p-2 text-white">
              {['Beranda', 'Transaksi', 'Pesanan', 'Menu', 'Pelanggan', 'Laporan'].map((item, index) => (
                <div key={item} className={`mb-1 rounded-lg px-2 py-2 text-[7px] font-bold ${index === 1 ? 'bg-[#405047]' : 'text-white/55'}`}>{item}</div>
              ))}
            </div>
            <div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  ['Americano', 'Rp 20K'],
                  ['Latte', 'Rp 28K'],
                  ['Chicken Bowl', 'Rp 45K'],
                  ['Croissant', 'Rp 24K'],
                  ['Pasta', 'Rp 42K'],
                  ['Tea', 'Rp 18K'],
                ].map(([name, price], index) => (
                  <div key={name} className="rounded-xl border border-black/5 bg-white p-2 shadow-sm">
                    <div className={`h-8 rounded-lg ${['bg-[#d5b487]','bg-[#c98c5d]','bg-[#f0ba5b]','bg-[#d9a86c]','bg-[#e5825b]','bg-[#a0c5a6]'][index]}`} />
                    <div className="mt-2 truncate text-[7px] font-black">{name}</div>
                    <div className="text-[6px] font-bold text-black/40">{price}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-xl bg-white p-2 shadow-sm">
              <div className="text-[8px] font-black">Pesanan (3)</div>
              <div className="mt-3 space-y-2">
                {['Latte ×1', 'Croissant ×1', 'Chicken Bowl ×1'].map((item) => (
                  <div key={item} className="flex items-center justify-between text-[6px] font-bold">
                    <span>{item}</span><span>+</span>
                  </div>
                ))}
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-black/5 pt-2 text-[7px] font-black"><span>Total</span><span>Rp 104K</span></div>
              <button className="mt-3 w-full rounded-lg bg-[#405047] py-2 text-[7px] font-black text-white">Bayar</button>
            </div>
          </div>
        </div>
      </div>
      <div className="mx-auto h-8 w-[78%] rounded-b-[30px] bg-[#181919] shadow-xl" />
      <div className="absolute -bottom-20 left-1/2 w-[160px] -translate-x-1/2 rotate-[4deg] rounded-b-xl bg-white px-4 py-4 text-[8px] shadow-xl sm:w-[180px]">
        <div className="text-center text-[10px] font-black">KALOO POS</div>
        <div className="mt-3 flex justify-between"><span>Latte x1</span><span>28.000</span></div>
        <div className="flex justify-between"><span>Croissant x1</span><span>24.000</span></div>
        <div className="flex justify-between"><span>Chicken Bowl x1</span><span>45.000</span></div>
        <div className="mt-3 border-t border-dashed border-black/30 pt-2 text-[10px] font-black">TOTAL Rp 97.000</div>
      </div>
    </div>
  );
}

function AddonCard({
  tag,
  title,
  body,
  icon,
  accent,
}: {
  tag: string;
  title: string;
  body: string;
  icon: ReactNode;
  accent: 'blue' | 'lime';
}) {
  const accentClass = accent === 'blue' ? 'bg-[#405047] text-white' : 'bg-[#edf2ed] text-black';
  return (
    <article className="relative overflow-hidden rounded-[42px] border border-black/10 bg-white p-8 sm:p-10">
      <div className={`inline-flex size-14 items-center justify-center rounded-2xl ${accentClass}`}>{icon}</div>
      <div className="mt-8 text-[10px] font-black uppercase tracking-[0.16em] text-black/40">{tag}</div>
      <h3 className="mt-2 text-[32px] font-black tracking-[-0.04em]">{title}</h3>
      <p className="mt-3 max-w-xl text-[14px] leading-6 text-black/52">{body}</p>
      <div className="pointer-events-none absolute -bottom-16 -right-16 size-[210px] rounded-full border-[28px] border-black/[0.04]" />
    </article>
  );
}
