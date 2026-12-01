'use client';

import {
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChefHat,
  Clock3,
  Coffee,
  Loader2,
  PackageCheck,
  ShoppingBag,
  UtensilsCrossed,
} from 'lucide-react';

import { useMenuStore } from '@/store/menu.store';
import type { Order } from '@/types/menu';

interface Props {
  order: Order;
  onUpdateStatus: (
    id: string,
    status: Order['status'],
  ) => void;
  onToggleItemReady: (
    orderId: string,
    itemId: number,
    ready: boolean,
  ) => Promise<void> | void;
}

function normalizeText(value: unknown): string {
  return String(value ?? '').trim();
}

function parseJsonValue(value: unknown): unknown {
  let current = value;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    if (typeof current !== 'string') return current;
    const trimmed = current.trim();
    if (!trimmed) return '';

    try {
      current = JSON.parse(trimmed);
    } catch {
      return trimmed;
    }
  }

  return current;
}

function collectAddonNames(
  value: unknown,
  output: string[],
  notes: string[],
): void {
  const parsed = parseJsonValue(value);
  if (!parsed) return;

  if (Array.isArray(parsed)) {
    parsed.forEach((item) => collectAddonNames(item, output, notes));
    return;
  }

  if (typeof parsed === 'string') {
    const clean = parsed.trim();
    if (clean && !clean.includes('{"name":') && !clean.includes('[{')) {
      output.push(clean);
    }
    return;
  }

  if (typeof parsed === 'object') {
    const record = parsed as Record<string, unknown>;
    const customerNote = normalizeText(record.cust_notes ?? record.custNotes);
    if (customerNote) notes.push(customerNote);

    const name = normalizeText(record.name ?? record.title ?? record.choiceName);
    if (name) output.push(name);
  }
}

function getParsedItems(order: Order): any[] {
  try {
    const parsed = parseJsonValue(order.items);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error('Gagal memproses detail pesanan:', error);
    return [];
  }
}

function isItemReady(item: any): boolean {
  return Boolean(item?.kitchen_ready ?? item?.kitchenReady ?? false);
}

export default function KitchenTicket({
  order,
  onUpdateStatus,
  onToggleItemReady,
}: Props) {
  const { items: menuItems } = useMenuStore();
  const [elapsedTime, setElapsedTime] = useState(0);
  const [updatingItemId, setUpdatingItemId] = useState<number | null>(null);

  useEffect(() => {
    if (
      order.status === 'ready' ||
      order.status === 'completed' ||
      order.status === 'cancelled'
    ) {
      return;
    }

    const orderTime = new Date(
      order.createdAt || order.created_at || Date.now(),
    ).getTime();

    const updateElapsed = () => {
      const diffInSeconds = Math.floor((Date.now() - orderTime) / 1000);
      setElapsedTime(diffInSeconds > 0 ? diffInSeconds : 0);
    };

    updateElapsed();
    const interval = window.setInterval(updateElapsed, 1000);
    return () => window.clearInterval(interval);
  }, [order.status, order.createdAt, order.created_at]);

  const minutes = Math.floor(elapsedTime / 60);
  const seconds = elapsedTime % 60;
  const timeText = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const manualTableInfo = normalizeText(
    (order as any)?.manualTableInfo ?? (order as any)?.manual_table_info,
  );

  const normalizedOrderType = normalizeText(
    (order as any)?.orderType ??
      (order as any)?.order_type ??
      (order as any)?.serviceType ??
      (order as any)?.service_type ??
      manualTableInfo,
  ).toLowerCase();

  const isTakeaway =
    ['takeaway', 'take away', 'take_away', 'bungkus', 'walk-in', 'walk_in', 'walk in'].includes(
      normalizedOrderType,
    ) || manualTableInfo.toLowerCase() === 'takeaway';

  const rawTableName =
    (order as any)?.tableName ??
    (order as any)?.table_name ??
    (order as any)?.tableCode ??
    (order as any)?.table_code ??
    (order as any)?.tableId ??
    (order as any)?.table_id ??
    (order as any)?.tableNumber ??
    (order as any)?.table_number ??
    '';

  const tableName = normalizeText(rawTableName).replace(/^T-/i, '');
  const hasTable =
    Boolean(tableName) &&
    !['null', 'undefined', 'walk-in', 'walk in'].includes(tableName.toLowerCase());

  const orderCode = normalizeText(
    (order as any)?.order_code ?? (order as any)?.orderCode ?? order.id,
  );

  const customerName = normalizeText(
    (order as any)?.customerName ?? (order as any)?.customer_name ?? (order as any)?.name,
  );

  const adminNotes = normalizeText(
    (order as any)?.admin_notes ?? (order as any)?.adminNotes,
  );

  const parsedItems = useMemo(() => getParsedItems(order), [order]);
  const totalItems = parsedItems.length;
  const readyItems = parsedItems.filter(isItemReady).length;
  const progress = totalItems > 0 ? Math.round((readyItems / totalItems) * 100) : 0;

  const isUrgent = minutes >= 15;
  const isWarning = minutes >= 10 && minutes < 15;
  const isHistory =
    order.status === 'ready' ||
    order.status === 'completed' ||
    order.status === 'cancelled';
  const canCheckItems = order.status === 'preparing';

  const cardClass = isHistory
    ? 'border-[#17231c]/10 bg-white opacity-90'
    : isUrgent
      ? 'border-red-300 bg-white ring-2 ring-red-500/20 shadow-[0_18px_50px_rgba(220,38,38,0.12)]'
      : isWarning
        ? 'border-amber-300 bg-white ring-1 ring-amber-300/40 shadow-[0_16px_44px_rgba(245,158,11,0.10)]'
        : 'border-[#17231c]/10 bg-white shadow-[0_14px_36px_rgba(23,35,28,0.07)]';

  const timerClass = isUrgent
    ? 'border-red-200 bg-red-600 text-white'
    : isWarning
      ? 'border-amber-300 bg-amber-400 text-black'
      : 'border-[#17231c]/10 bg-[#17231c] text-white';

  const statusLabel =
    order.status === 'confirmed'
      ? 'Menunggu Diproses'
      : order.status === 'preparing'
        ? 'Sedang Diproses'
        : order.status === 'ready'
          ? 'Siap Saji'
          : order.status === 'completed'
            ? 'Selesai'
            : order.status === 'cancelled'
              ? 'Dibatalkan'
              : 'Pesanan Baru';

  const handleToggle = async (item: any) => {
    const itemId = Number(item?.id ?? item?.order_item_id ?? 0);
    if (!itemId || updatingItemId !== null || !canCheckItems) return;

    setUpdatingItemId(itemId);
    try {
      await onToggleItemReady(String(order.id), itemId, !isItemReady(item));
    } finally {
      setUpdatingItemId(null);
    }
  };

  const totalPerson = Math.max(
    0,
    Number(
      (order as any)?.totalPerson ??
        (order as any)?.total_person ??
        0,
    ) || 0,
  );

  const headerTone = isHistory
    ? order.status === 'cancelled'
      ? 'bg-red-600 text-white'
      : 'bg-emerald-600 text-white'
    : isUrgent
      ? 'bg-red-600 text-white'
      : isWarning
        ? 'bg-amber-400 text-black'
        : order.status === 'preparing'
          ? 'bg-[#26372e] text-white'
          : 'bg-[#f0b84b] text-black';

  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-[18px] border border-white/10 bg-white shadow-[0_18px_50px_rgba(0,0,0,0.24)]">
      <header className={`${headerTone} px-4 py-4 sm:px-5`}>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-[22px] font-black tracking-[-0.04em] sm:text-[26px]">
                #{orderCode}
              </span>

              <span className="rounded-full border border-current/20 bg-black/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.12em]">
                {statusLabel}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-black">
              <span className="inline-flex items-center gap-2">
                {isTakeaway ? (
                  <ShoppingBag className="h-4 w-4" />
                ) : (
                  <Coffee className="h-4 w-4" />
                )}
                {isTakeaway ? 'TAKEAWAY' : hasTable ? `MEJA ${tableName}` : 'DINE IN'}
              </span>

              {totalPerson > 0 && !isTakeaway && (
                <span className="rounded-full bg-black/10 px-2.5 py-1 text-[11px] font-black">
                  {totalPerson} ORANG
                </span>
              )}

              {customerName && (
                <span className="truncate opacity-80">
                  {customerName}
                </span>
              )}
            </div>
          </div>

          {!isHistory && (
            <div className="shrink-0 rounded-xl border border-current/15 bg-black/10 px-3 py-2 text-right">
              <p className="text-[9px] font-black uppercase tracking-[0.14em] opacity-70">
                Waktu
              </p>
              <p className="mt-0.5 font-mono text-xl font-black tracking-[-0.04em] sm:text-2xl">
                {timeText}
              </p>
            </div>
          )}
        </div>
      </header>

      {totalItems > 0 && (
        <div className="border-b border-[#17231c]/10 bg-[#f4f5f1] px-4 py-3 sm:px-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.12em] text-[#17231c]/40">
                Progress
              </p>
              <p className="mt-0.5 text-sm font-black text-[#17231c]">
                {readyItems}/{totalItems} item selesai
              </p>
            </div>
            <span className="text-lg font-black text-[#17231c]">{progress}%</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#17231c]/10">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                progress === 100 ? 'bg-emerald-500' : 'bg-[#405047]'
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {isUrgent && !isHistory && (
        <div className="flex items-center gap-2 border-b border-red-200 bg-red-50 px-4 py-2.5 text-sm font-black text-red-700 sm:px-5">
          <AlertCircle className="h-4 w-4 shrink-0" />
          PRIORITAS — melewati 15 menit
        </div>
      )}

      <div className="flex-1 p-3.5 sm:p-4">
        {parsedItems.length === 0 ? (
          <div className="flex min-h-28 items-center justify-center rounded-xl border-2 border-dashed border-[#17231c]/10 bg-[#fafaf8] p-5 text-center">
            <div>
              <UtensilsCrossed className="mx-auto h-6 w-6 text-[#17231c]/20" />
              <p className="mt-3 text-sm font-bold text-[#17231c]/40">
                Detail item tidak tersedia.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {parsedItems.map((cartItem: any, idx: number) => {
              const product = menuItems.find(
                (menuItem) =>
                  Number(menuItem.id) ===
                  Number(cartItem.menuItemId ?? cartItem.product_id),
              );

              const itemName =
                product?.name ||
                cartItem.name ||
                cartItem.menuItemName ||
                cartItem.menu_item_name ||
                'Item Menu';

              const addonNames: string[] = [];
              const itemNotes: string[] = [];

              const directItemNote = normalizeText(
                cartItem.cust_notes ?? cartItem.custNotes,
              );
              if (directItemNote) itemNotes.push(directItemNote);

              collectAddonNames(
                cartItem.selectedAddOnsDetails ??
                  cartItem.selected_add_ons_details ??
                  cartItem.selectedAddOns ??
                  cartItem.selected_add_ons ??
                  cartItem.notes,
                addonNames,
                itemNotes,
              );

              const uniqueAddons = Array.from(
                new Set(addonNames.map((name) => name.trim()).filter(Boolean)),
              );
              const uniqueNotes = Array.from(
                new Set(itemNotes.map((note) => note.trim()).filter(Boolean)),
              );

              const quantity = Math.max(1, Number(cartItem.quantity ?? 1) || 1);
              const itemId = Number(cartItem.id ?? cartItem.order_item_id ?? 0);
              const ready = isItemReady(cartItem);
              const loading = updatingItemId === itemId;

              return (
                <button
                  type="button"
                  key={`${String(itemId || cartItem.menuItemId || cartItem.product_id || idx)}-${idx}`}
                  disabled={!canCheckItems || !itemId || updatingItemId !== null}
                  onClick={() => void handleToggle(cartItem)}
                  className={`w-full rounded-xl border p-3 text-left transition active:scale-[0.995] ${
                    ready
                      ? 'border-emerald-200 bg-emerald-50'
                      : canCheckItems
                        ? 'border-[#17231c]/12 bg-white hover:border-[#405047]/45 hover:bg-[#f7f8f5]'
                        : 'cursor-default border-[#17231c]/10 bg-[#fafaf8]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border text-white ${
                        ready
                          ? 'border-emerald-500 bg-emerald-500'
                          : canCheckItems
                            ? 'border-[#17231c]/20 bg-[#17231c]'
                            : 'border-[#17231c]/10 bg-[#d9ddd8]'
                      }`}
                    >
                      {loading ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                      ) : ready ? (
                        <Check className="h-6 w-6" strokeWidth={3} />
                      ) : (
                        <span className="h-3 w-3 rounded-full border-2 border-white/80" />
                      )}
                    </div>

                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <div className="flex min-w-[46px] items-baseline gap-1">
                        <span className="text-2xl font-black leading-none text-[#17231c]">
                          {quantity}
                        </span>
                        <span className="text-xs font-black text-[#17231c]/35">x</span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-3">
                          <h3
                            className={`text-[16px] font-black leading-5 tracking-[-0.015em] sm:text-[17px] ${
                              ready
                                ? 'text-emerald-800 line-through decoration-emerald-500/40'
                                : 'text-[#17231c]'
                            }`}
                          >
                            {itemName}
                          </h3>

                          <span
                            className={`shrink-0 rounded-md px-2 py-1 text-[9px] font-black uppercase tracking-[0.08em] ${
                              ready
                                ? 'bg-emerald-100 text-emerald-700'
                                : canCheckItems
                                  ? 'bg-[#edf2ed] text-[#405047]'
                                  : 'bg-[#eceeea] text-[#17231c]/35'
                            }`}
                          >
                            {ready ? 'DONE' : canCheckItems ? 'CHECK' : 'LOCK'}
                          </span>
                        </div>

                        {uniqueAddons.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {uniqueAddons.map((addon) => (
                              <span
                                key={addon}
                                className="rounded-md bg-amber-100 px-2 py-1 text-[11px] font-black text-amber-800"
                              >
                                + {addon}
                              </span>
                            ))}
                          </div>
                        )}

                        {uniqueNotes.length > 0 && (
                          <div className="mt-2 rounded-lg border-l-4 border-red-500 bg-red-50 px-3 py-2">
                            {uniqueNotes.map((note) => (
                              <p key={note} className="text-sm font-black leading-5 text-red-800">
                                {note}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {adminNotes && (
        <div className="mx-4 mb-3 rounded-xl border border-red-200 bg-red-50 p-3">
          <p className="text-[10px] font-black uppercase tracking-[0.12em] text-red-500">
            Catatan Kasir
          </p>
          <p className="mt-1 text-sm font-black leading-5 text-red-900">{adminNotes}</p>
        </div>
      )}

      <footer className="border-t border-[#17231c]/10 bg-[#f7f8f5] p-3.5 sm:p-4">
        {(order.status === 'pending' || order.status === 'confirmed') && (
          <button
            type="button"
            onClick={() => onUpdateStatus(String(order.id), 'preparing')}
            className="flex min-h-14 w-full items-center justify-center gap-3 rounded-xl bg-[#17231c] px-5 text-base font-black text-white transition hover:bg-[#2b3e33] active:scale-[0.99]"
          >
            <ChefHat className="h-5 w-5" />
            MULAI MASAK
          </button>
        )}

        {order.status === 'preparing' && (
          <div className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-[#17231c]/10 bg-white px-3.5 py-2.5">
            <div>
              <p className="text-sm font-black text-[#17231c]">Checklist item yang selesai</p>
              <p className="mt-0.5 text-[10px] font-semibold text-[#17231c]/40">
                Otomatis Ready saat semua item selesai.
              </p>
            </div>
            <span className="rounded-lg bg-[#17231c] px-3 py-2 text-sm font-black text-white">
              {readyItems}/{totalItems}
            </span>
          </div>
        )}

        {(order.status === 'ready' || order.status === 'completed') && (
          <div className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-50 px-4 text-sm font-black text-emerald-700">
            <PackageCheck className="h-5 w-5" />
            {order.status === 'ready' ? 'SEMUA ITEM READY' : 'ORDER SELESAI'}
          </div>
        )}

        {order.status === 'cancelled' && (
          <div className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-red-50 px-4 text-sm font-black text-red-700">
            <AlertCircle className="h-5 w-5" />
            ORDER DIBATALKAN
          </div>
        )}
      </footer>
    </article>
  );
}
