'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  BellRing,
  CheckCircle2,
  ChefHat,
  Clock3,
  PackageCheck,
  Plus,
  ReceiptText,
  ShoppingBag,
  WalletCards,
} from 'lucide-react';

import OrderCard from '@/components/cashier/OrderCard';
import { useLanguageStore } from '@/store/language.store';
import { formatPrice } from '@/utils/formatters';
import { useCashier, orderPaymentStatus } from '../_providers/CashierProvider';

export type OrderQueueMode = 'pending' | 'kitchen' | 'ready' | 'history';

const modeConfig = {
  pending: { labelId: 'Pesanan Masuk', labelEn: 'Incoming Orders', descriptionId: 'Konfirmasi order baru dan teruskan ke dapur.', descriptionEn: 'Confirm new orders and send them to the kitchen.', icon: BellRing },
  kitchen: { labelId: 'Proses Dapur', labelEn: 'Kitchen Progress', descriptionId: 'Pantau order yang sedang disiapkan.', descriptionEn: 'Monitor orders currently being prepared.', icon: ChefHat },
  ready: { labelId: 'Siap Disajikan', labelEn: 'Ready to Serve', descriptionId: 'Kelola handoff order yang sudah siap.', descriptionEn: 'Manage handoff for ready orders.', icon: PackageCheck },
  history: { labelId: 'Riwayat Transaksi', labelEn: 'Order History', descriptionId: 'Order selesai dan dibatalkan.', descriptionEn: 'Completed and cancelled orders.', icon: Clock3 },
} as const;

export default function OrderQueue({ mode }: { mode: OrderQueueMode }) {
  const router = useRouter();
  const locale = useLanguageStore((state) => state.locale);
  const isEnglish = locale === 'en';
  const { slug, role, orders, orderCounts, kitchenUpdates, updateOrderStatus, updateOrderNote, handlePrintOrder } = useCashier();

  const config = modeConfig[mode];
  const Icon = config.icon;

  const filtered = useMemo(() => {
    return [...orders]
      .filter((order) => {
        if (mode === 'pending') return order.status === 'pending';
        if (mode === 'kitchen') return order.status === 'confirmed' || order.status === 'preparing';
        if (mode === 'ready') return order.status === 'ready';
        return order.status === 'completed' || order.status === 'cancelled';
      })
      .sort((a, b) => {
        const idA = Number(a.id) || 0;
        const idB = Number(b.id) || 0;
        if (idA !== idB) return idB - idA;
        const dateA = new Date(String((a as any).createdAt || (a as any).created_at || 0).replace(' ', 'T')).getTime() || 0;
        const dateB = new Date(String((b as any).createdAt || (b as any).created_at || 0).replace(' ', 'T')).getTime() || 0;
        return dateB - dateA;
      });
  }, [mode, orders]);

  const unpaid = filtered.filter((order) => orderPaymentStatus(order) === '1').length;
  const paid = filtered.length - unpaid;
  const queueValue = filtered.reduce((sum, order) => sum + (Number((order as any).totalAfterDiscount ?? (order as any).total_after_discount ?? (order as any).totalPrice ?? (order as any).total_price ?? 0) || 0), 0);

  const kitchenItemTotal = mode === 'kitchen'
    ? filtered.reduce((total, order) => total + (Array.isArray(order.items) ? order.items.length : 0), 0)
    : 0;
  const kitchenItemDone = mode === 'kitchen'
    ? filtered.reduce((total, order) => total + (Array.isArray(order.items)
      ? order.items.filter((item: any) => {
          const value = item?.kitchenReady ?? item?.kitchen_ready ?? false;
          return value === true || value === 1 || value === '1';
        }).length
      : 0), 0)
    : 0;
  const kitchenItemPending = Math.max(0, kitchenItemTotal - kitchenItemDone);
  const kitchenPercent = kitchenItemTotal > 0
    ? Math.round((kitchenItemDone / kitchenItemTotal) * 100)
    : 0;
  const latestKitchenUpdates = kitchenUpdates.slice(0, 6);

  const quickTabs = [
    ['new-order', isEnglish ? 'Incoming' : 'Masuk', orderCounts.pending],
    ['kitchen', isEnglish ? 'Kitchen' : 'Dapur', orderCounts.kitchen],
    ['ready', isEnglish ? 'Ready' : 'Siap', orderCounts.ready],
    ['history', isEnglish ? 'History' : 'Riwayat', orderCounts.history],
  ] as const;

  return (
    <div className="cashier-page cashier-order-queue flex h-full flex-col overflow-hidden">
      <header className="shrink-0 border-b border-[#17231c]/[0.07] bg-[#fbfcfa] px-4 py-4 sm:px-5 lg:px-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#17231c] text-white"><Icon className="h-5 w-5" /></span>
            <div className="min-w-0">
              <h1 className="truncate text-[22px] font-black tracking-[-.045em]">{isEnglish ? config.labelEn : config.labelId}</h1>
              <p className="mt-0.5 text-[10px] font-medium text-[#17231c]/40">{isEnglish ? config.descriptionEn : config.descriptionId}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {quickTabs.map(([path, label, count]) => {
              const active = path === (mode === 'pending' ? 'new-order' : mode);
              return (
                <button key={path} type="button" onClick={() => router.push(`/${slug}/cashier/${path}`)} className={`flex h-9 shrink-0 items-center gap-2 rounded-[10px] border px-3 text-[9px] font-black ${active ? 'border-[#17231c] bg-[#17231c] text-white' : 'border-[#17231c]/[0.07] bg-white text-[#405047]/65'}`}>
                  {label}<span className={`rounded-full px-1.5 py-0.5 text-[7px] ${active ? 'bg-white/12' : 'bg-[#eef0ed]'}`}>{count}</span>
                </button>
              );
            })}
            <button type="button" onClick={() => router.push(`/${slug}/cashier`)} className="flex h-9 shrink-0 items-center gap-2 rounded-[10px] bg-[#dfe9df] px-3 text-[9px] font-black text-[#17231c]"><Plus className="h-3.5 w-3.5" />{isEnglish ? 'New Sale' : 'Transaksi Baru'}</button>
          </div>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 overflow-hidden xl:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="hidden border-r border-[#17231c]/[0.07] bg-[#f7f8f6] p-4 xl:block">
          <p className="text-[8px] font-black uppercase tracking-[.14em] text-[#405047]/45">Queue Summary</p>
          <div className="mt-3 space-y-2">
            <QueueMetric icon={ReceiptText} label={isEnglish ? 'Orders' : 'Order'} value={String(filtered.length)} />
            {mode === 'kitchen' ? (
              <>
                <QueueMetric icon={CheckCircle2} label={isEnglish ? 'Items done' : 'Item selesai'} value={`${kitchenItemDone}/${kitchenItemTotal}`} />
                <QueueMetric icon={ChefHat} label={isEnglish ? 'Items pending' : 'Belum selesai'} value={String(kitchenItemPending)} warning={kitchenItemPending > 0} />
                <QueueMetric icon={Activity} label={isEnglish ? 'Kitchen progress' : 'Progress dapur'} value={`${kitchenPercent}%`} />
              </>
            ) : (
              <>
                <QueueMetric icon={WalletCards} label={isEnglish ? 'Paid' : 'Lunas'} value={String(paid)} />
                <QueueMetric icon={BellRing} label={isEnglish ? 'Unpaid' : 'Belum bayar'} value={String(unpaid)} warning={unpaid > 0} />
                <QueueMetric icon={ShoppingBag} label={isEnglish ? 'Queue Value' : 'Nilai antrean'} value={formatPrice(queueValue)} />
              </>
            )}
          </div>
          <div className="mt-5 rounded-[14px] border border-[#17231c]/[0.07] bg-white p-3.5">
            <p className="text-[9px] font-black text-[#17231c]">{isEnglish ? 'Operational note' : 'Catatan operasional'}</p>
            <p className="mt-1.5 text-[9px] leading-4 text-[#17231c]/42">{mode === 'pending' ? 'Pastikan metode pembayaran dan detail order sudah benar sebelum konfirmasi.' : mode === 'kitchen' ? 'Checklist hijau berarti menu sudah selesai di dapur. Progress diperbarui otomatis setiap beberapa detik.' : mode === 'ready' ? 'Selesaikan order setelah pelanggan menerima pesanan.' : 'Gunakan riwayat untuk pengecekan transaksi yang sudah selesai.'}</p>
          </div>
        </aside>

        <div className="min-h-0 overflow-y-auto p-3 sm:p-4 lg:p-5">
          <div className="mb-3 grid grid-cols-4 gap-2 xl:hidden">
            <CompactMetric label={isEnglish ? 'Orders' : 'Order'} value={String(filtered.length)} />
            {mode === 'kitchen' ? (
              <>
                <CompactMetric label={isEnglish ? 'Done' : 'Selesai'} value={`${kitchenItemDone}/${kitchenItemTotal}`} />
                <CompactMetric label={isEnglish ? 'Pending' : 'Belum'} value={String(kitchenItemPending)} />
                <CompactMetric label={isEnglish ? 'Progress' : 'Progress'} value={`${kitchenPercent}%`} />
              </>
            ) : (
              <>
                <CompactMetric label={isEnglish ? 'Paid' : 'Lunas'} value={String(paid)} />
                <CompactMetric label={isEnglish ? 'Unpaid' : 'Belum'} value={String(unpaid)} />
                <CompactMetric label={isEnglish ? 'Value' : 'Nilai'} value={formatPrice(queueValue)} />
              </>
            )}
          </div>

          {mode === 'kitchen' && (
            <KitchenActivityPanel
              updates={latestKitchenUpdates}
              isEnglish={isEnglish}
              progress={kitchenPercent}
              done={kitchenItemDone}
              total={kitchenItemTotal}
            />
          )}

          {filtered.length === 0 ? (
            <div className="mx-auto flex min-h-[420px] max-w-xl flex-col items-center justify-center text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-[18px] bg-white"><ShoppingBag className="h-6 w-6 text-[#405047]/25" /></span>
              <h2 className="mt-4 text-[16px] font-black">{isEnglish ? 'No orders in this queue' : 'Belum ada order di antrean ini'}</h2>
              <p className="mt-1.5 max-w-sm text-[10px] leading-4 text-[#17231c]/40">{isEnglish ? 'Orders will appear here automatically when their status changes.' : 'Order akan muncul otomatis di sini sesuai perubahan statusnya.'}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 2xl:grid-cols-2 min-[1900px]:grid-cols-3">
              <AnimatePresence>
                {filtered.map((order) => (
                  <motion.div key={order.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: .985 }} transition={{ duration: .14 }} className="min-w-0">
                    <OrderCard order={order} onUpdateStatus={updateOrderStatus} onUpdateNote={updateOrderNote} onPrintOrder={handlePrintOrder} role={role === 'cashier' || role === 'owner' ? 'cashier' : 'cashier'} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function KitchenActivityPanel({ updates, isEnglish, progress, done, total }: { updates: Array<{ id: string; orderCode: string; itemNames: string[]; completedItems: number; totalItems: number; allReady: boolean; createdAt: number }>; isEnglish: boolean; progress: number; done: number; total: number }) {
  return (
    <section className="mb-4 overflow-hidden rounded-[16px] border border-[#17231c]/[0.08] bg-white">
      <div className="flex flex-col gap-3 border-b border-[#17231c]/[0.07] bg-[#f4f7f3] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-[#17231c] text-white"><Activity className="h-4 w-4" /></span>
          <div>
            <p className="text-[11px] font-black text-[#17231c]">{isEnglish ? 'Live Kitchen Progress' : 'Progress Kitchen Live'}</p>
            <p className="mt-0.5 text-[8px] font-semibold text-[#17231c]/40">{isEnglish ? 'Checked menu items appear here automatically.' : 'Menu yang dicentang dapur muncul otomatis di sini.'}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="h-1.5 w-28 overflow-hidden rounded-full bg-[#17231c]/[0.08]"><div className="h-full rounded-full bg-[#66806d] transition-all" style={{ width: `${progress}%` }} /></div>
          <span className="font-mono text-[10px] font-black text-[#17231c]">{done}/{total}</span>
        </div>
      </div>

      {updates.length === 0 ? (
        <div className="px-4 py-4 text-[9px] font-semibold text-[#17231c]/35">
          {isEnglish ? 'No kitchen checklist updates in this cashier session yet.' : 'Belum ada update checklist dari dapur pada sesi kasir ini.'}
        </div>
      ) : (
        <div className="grid gap-px bg-[#17231c]/[0.06] md:grid-cols-2 xl:grid-cols-3">
          {updates.map((update) => (
            <div key={update.id} className="bg-white px-4 py-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] font-black text-[#17231c]">#{update.orderCode}</p>
                  <p className="mt-1 truncate text-[9px] font-bold text-[#405047]">
                    {update.allReady
                      ? (isEnglish ? 'All menu items ready' : 'Semua menu sudah siap')
                      : update.itemNames.length > 0
                        ? update.itemNames.join(', ')
                        : (isEnglish ? 'Kitchen updated' : 'Kitchen diperbarui')}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full px-2 py-1 text-[7px] font-black ${update.allReady ? 'bg-emerald-100 text-emerald-700' : 'bg-[#edf2ed] text-[#405047]'}`}>{update.completedItems}/{update.totalItems}</span>
              </div>
              <p className="mt-2 text-[7px] font-bold uppercase tracking-[.08em] text-[#17231c]/25">
                {new Date(update.createdAt).toLocaleTimeString(isEnglish ? 'en-US' : 'id-ID', { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function QueueMetric({ icon: Icon, label, value, warning = false }: { icon: typeof ReceiptText; label: string; value: string; warning?: boolean }) {
  return <div className={`rounded-[13px] border p-3 ${warning ? 'border-amber-200 bg-amber-50' : 'border-[#17231c]/[0.07] bg-white'}`}><div className="flex items-center gap-2"><Icon className="h-3.5 w-3.5 text-[#405047]/50" /><p className="text-[8px] font-black uppercase tracking-[.1em] text-[#17231c]/35">{label}</p></div><p className="mt-2 truncate text-[13px] font-black">{value}</p></div>;
}

function CompactMetric({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0 rounded-[11px] border border-[#17231c]/[0.07] bg-white p-2.5"><p className="text-[7px] font-black uppercase tracking-[.08em] text-[#17231c]/35">{label}</p><p className="mt-1 truncate text-[10px] font-black">{value}</p></div>;
}
