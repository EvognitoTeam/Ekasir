'use client';

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject } from 'react';
import { useRouter } from 'next/navigation';
import Swal from 'sweetalert2';
import {
  Armchair,
  BellRing,
  Bluetooth,
  CheckCircle2,
  Clock3,
  Grid2X2,
  List,
  Loader2,
  MapPinned,
  Magnet,
  Move,
  RefreshCw,
  Save,
  Undo2,
  WandSparkles,
  Search,
  Settings2,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';

import { Toast } from '@/utils/toast';
import { useCashier } from '../_providers/CashierProvider';

type FloorStatus = 'available' | 'occupied' | 'reserved' | 'ready' | 'disabled';
type ViewMode = 'floor' | 'list';

function toFloorStatus(table: any): FloorStatus {
  const status = Number(table.status ?? table.table_status ?? 1);
  const activeOrderStatus = String(table.active_order_status || '').toLowerCase();
  const override = String(table.floor_status_override || '').toLowerCase();

  if (activeOrderStatus === 'ready') return 'ready';
  if (table.active_order_id || ['pending', 'confirmed', 'preparing'].includes(activeOrderStatus)) return 'occupied';
  if (status === 0) return 'disabled';
  if (status === 3) return 'reserved';
  if (override === 'ready') return 'ready';
  if (status === 2) return 'occupied';
  return 'available';
}

function statusMeta(status: FloorStatus) {
  if (status === 'available') return { label: 'Available', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  if (status === 'occupied') return { label: 'Occupied', className: 'bg-red-50 text-red-700 border-red-200' };
  if (status === 'reserved') return { label: 'Reserved', className: 'bg-slate-100 text-slate-600 border-slate-200' };
  if (status === 'ready') return { label: 'Ready', className: 'bg-amber-50 text-amber-700 border-amber-200' };
  return { label: 'Disabled', className: 'bg-zinc-100 text-zinc-500 border-zinc-200' };
}

function elapsedLabel(value: string | Date | null | undefined) {
  if (!value) return null;
  const started = new Date(value).getTime();
  if (!Number.isFinite(started)) return null;
  const diffMinutes = Math.max(0, Math.floor((Date.now() - started) / 60_000));
  if (diffMinutes < 60) return `${diffMinutes}m`;
  const hours = Math.floor(diffMinutes / 60);
  const minutes = diffMinutes % 60;
  return `${hours}h ${minutes}m`;
}

function tableName(table: any) {
  return String(table.table_name || table.tableName || table.table_code || `Meja ${table.id}`);
}

function tableCode(table: any) {
  return String(table.table_code || table.tableCode || table.id || '');
}

function tableCapacity(table: any) {
  const value = Number(table.capacity || 1);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 1;
}

type FloorLayout = {
  x: number;
  y: number;
  width: number;
  height: number;
};

const FLOOR_DESIGN_WIDTH = 1600;
const FLOOR_DESIGN_HEIGHT = 1000;
const FLOOR_GRID_SIZE = 20;
const MIN_TABLE_WIDTH = 110;
const MAX_TABLE_WIDTH = 520;
const MIN_TABLE_HEIGHT = 80;
const MAX_TABLE_HEIGHT = 320;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function snapValue(value: number, enabled: boolean) {
  return enabled ? Math.round(value / FLOOR_GRID_SIZE) * FLOOR_GRID_SIZE : Math.round(value);
}

function defaultFloorLayout(table: any, index: number): FloorLayout {
  const capacity = tableCapacity(table);
  const columns = 5;
  const col = index % columns;
  const row = Math.floor(index / columns);
  const width = capacity >= 6 ? 270 : capacity >= 4 ? 230 : 190;
  const height = capacity >= 6 ? 125 : 105;
  const x = clamp(70 + col * 300, 0, FLOOR_DESIGN_WIDTH - width);
  const y = clamp(145 + row * 140, 0, FLOOR_DESIGN_HEIGHT - height);
  return { x, y, width, height };
}

function storedFloorLayout(table: any, index: number): FloorLayout {
  const fallback = defaultFloorLayout(table, index);
  const width = clamp(Number(table.floor_width || fallback.width), MIN_TABLE_WIDTH, MAX_TABLE_WIDTH);
  const height = clamp(Number(table.floor_height || fallback.height), MIN_TABLE_HEIGHT, MAX_TABLE_HEIGHT);
  const x = clamp(Number(table.floor_x ?? fallback.x), 0, FLOOR_DESIGN_WIDTH - width);
  const y = clamp(Number(table.floor_y ?? fallback.y), 0, FLOOR_DESIGN_HEIGHT - height);
  return { x, y, width, height };
}

export default function TableManager() {
  const router = useRouter();
  const { slug, tables, isLoadingTables, fetchTables } = useCashier();
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('floor');
  const [statusFilter, setStatusFilter] = useState<'all' | FloorStatus>('all');
  const [selectedTable, setSelectedTable] = useState<any | null>(null);
  const [releasingId, setReleasingId] = useState<number | null>(null);
  const [pagingId, setPagingId] = useState<number | null>(null);
  const [statusId, setStatusId] = useState<number | null>(null);
  const [deviceId, setDeviceId] = useState<number | null>(null);

  useEffect(() => {
    void fetchTables();
    const timer = window.setInterval(fetchTables, 5000);
    return () => window.clearInterval(timer);
  }, [fetchTables]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return tables
      .filter((table) => {
        const floorStatus = toFloorStatus(table);
        if (statusFilter !== 'all' && floorStatus !== statusFilter) return false;
        if (!term) return true;
        return [tableName(table), tableCode(table), table.active_order_code, table.active_order_customer_name]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(term);
      })
      .sort((a, b) => Number(a.id) - Number(b.id));
  }, [search, statusFilter, tables]);

  const counts = useMemo(() => {
    const value: Record<FloorStatus, number> = {
      available: 0,
      occupied: 0,
      reserved: 0,
      ready: 0,
      disabled: 0,
    };
    for (const table of tables) value[toFloorStatus(table)] += 1;
    return value;
  }, [tables]);

  const putTable = async (body: Record<string, unknown>) => {
    const response = await fetch(`/api/pos/tables?slug=${encodeURIComponent(slug)}`, {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.success) throw new Error(result?.message || 'Gagal memperbarui meja');
    return result;
  };

  const startTransaction = async (table: any) => {
    if (toFloorStatus(table) !== 'available') {
      Toast.fire({ icon: 'info', title: `${tableName(table)} belum tersedia`, topLayer: true });
      return;
    }

    const capacity = tableCapacity(table);
    const result = await Swal.fire({
      title: `Mulai transaksi · ${tableName(table)}`,
      html: `<div style="font-size:13px;color:#647067;margin-bottom:10px">Kapasitas meja ${capacity} orang. Masukkan jumlah tamu yang duduk di meja ini.</div>`,
      input: 'number',
      inputValue: Math.min(2, capacity),
      inputAttributes: { min: '1', max: String(capacity), step: '1' },
      showCancelButton: true,
      confirmButtonColor: '#17231c',
      cancelButtonColor: '#a8a29e',
      confirmButtonText: 'Mulai Order',
      cancelButtonText: 'Batal',
      inputValidator: (value) => {
        const persons = Number(value);
        if (!Number.isInteger(persons) || persons < 1) return 'Total person minimal 1.';
        if (persons > capacity) return `Maksimal ${capacity} orang untuk meja ini.`;
        return null;
      },
    });

    if (!result.isConfirmed) return;
    const persons = Math.max(1, Math.min(capacity, Number(result.value || 1)));
    const query = new URLSearchParams({
      tableId: String(table.id),
      tableCode: tableCode(table),
      tableName: tableName(table),
      persons: String(persons),
    });
    router.push(`/${slug}/cashier/new-order?${query.toString()}`);
  };

  const release = async (table: any) => {
    const id = Number(table.id);
    const name = tableName(table);
    const confirmation = await Swal.fire({
      title: 'Kosongkan Meja?',
      text: `${name} akan menjadi AVAILABLE. Pastikan lifecycle order sudah selesai.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#17231c',
      cancelButtonColor: '#A8A29E',
      confirmButtonText: 'Ya, kosongkan meja',
      cancelButtonText: 'Batal',
    });
    if (!confirmation.isConfirmed) return;

    setReleasingId(id);
    try {
      await putTable({ id, action: 'release' });
      Toast.fire({ icon: 'success', title: `${name} sekarang tersedia`, topLayer: true });
      setSelectedTable(null);
      await fetchTables();
    } catch (error) {
      Toast.fire({ icon: 'error', title: error instanceof Error ? error.message : 'Gagal mengosongkan meja', topLayer: true });
    } finally {
      setReleasingId(null);
    }
  };

  const changeStatus = async (table: any) => {
    const id = Number(table.id);
    const currentFloorStatus = toFloorStatus(table);
    const inputValue =
      currentFloorStatus === 'available'
        ? 'available'
        : currentFloorStatus === 'occupied'
          ? 'occupied'
          : currentFloorStatus === 'reserved'
            ? 'reserved'
            : currentFloorStatus === 'ready'
              ? 'ready'
              : 'disabled';

    const result = await Swal.fire({
      title: `Ubah Status ${tableName(table)}`,
      input: 'select',
      inputOptions: {
        available: 'AVAILABLE — meja kosong & siap dipakai',
        occupied: 'OCCUPIED — meja sedang digunakan',
        reserved: 'RESERVED — meja ditahan / dipesan',
        ready: 'READY — pesanan meja siap disajikan',
        disabled: 'DISABLED — meja tidak digunakan',
      },
      inputValue,
      showCancelButton: true,
      confirmButtonColor: '#17231c',
      confirmButtonText: 'Simpan status',
      cancelButtonText: 'Batal',
    });
    if (!result.isConfirmed) return;

    setStatusId(id);
    try {
      await putTable({ id, action: 'set-status', status: String(result.value || '') });
      Toast.fire({ icon: 'success', title: 'Status meja diperbarui', topLayer: true });
      await fetchTables();
    } catch (error) {
      Toast.fire({ icon: 'error', title: error instanceof Error ? error.message : 'Gagal mengubah status', topLayer: true });
    } finally {
      setStatusId(null);
    }
  };

  const manageDevice = async (table: any) => {
    const id = Number(table.id);
    const currentSerial = String(table.iot_device_serial || '');
    const result = await Swal.fire({
      title: currentSerial ? `Kelola Device ${tableName(table)}` : `Pasang Device ${tableName(table)}`,
      input: 'text',
      inputValue: currentSerial,
      inputPlaceholder: 'Contoh: KALOO-000123',
      showCancelButton: true,
      showDenyButton: Boolean(currentSerial),
      confirmButtonColor: '#17231c',
      denyButtonColor: '#DC2626',
      confirmButtonText: currentSerial ? 'Simpan / Ganti' : 'Pasang Device',
      denyButtonText: 'Lepas Device',
      cancelButtonText: 'Batal',
      inputValidator: (value) => {
        const serial = String(value || '').trim();
        if (!serial) return 'Serial number wajib diisi';
        if (serial.length > 50) return 'Serial maksimal 50 karakter';
        return null;
      },
    });

    if (result.isDismissed) return;
    setDeviceId(id);
    try {
      if (result.isDenied) {
        await putTable({ id, action: 'device-unbind' });
        Toast.fire({ icon: 'success', title: 'Device berhasil dilepas', topLayer: true });
      } else if (result.isConfirmed) {
        await putTable({ id, action: 'device-bind', serialNumber: String(result.value || '').trim().toUpperCase() });
        Toast.fire({ icon: 'success', title: 'Device berhasil dipasang', topLayer: true });
      }
      await fetchTables();
    } catch (error) {
      Toast.fire({ icon: 'error', title: error instanceof Error ? error.message : 'Gagal mengelola device', topLayer: true });
    } finally {
      setDeviceId(null);
    }
  };

  const togglePager = async (table: any) => {
    const id = Number(table.id);
    if (!table.iot_online) return;
    const next = !Boolean(table.iot_pager_active);
    setPagingId(id);
    try {
      await putTable({ id, action: 'pager', pagerActive: next });
      Toast.fire({ icon: 'success', title: next ? 'Pager dinyalakan' : 'Pager dimatikan', topLayer: true });
      await fetchTables();
    } catch (error) {
      Toast.fire({ icon: 'error', title: error instanceof Error ? error.message : 'Gagal mengubah pager', topLayer: true });
    } finally {
      setPagingId(null);
    }
  };

  return (
    <div className="cashier-page flex h-full min-h-0 flex-col overflow-hidden bg-[#f4f5f1] text-[#17231c]">
      <header className="shrink-0 border-b border-[#17231c]/[0.07] bg-white">
        <div className="flex flex-col gap-3 px-4 py-3 sm:px-5 lg:px-6 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#17231c] text-white"><MapPinned className="h-4 w-4" /></div>
            <div>
              <p className="text-[9px] font-black uppercase tracking-[.14em] text-[#405047]/45">Floor operation</p>
              <h1 className="text-[20px] font-black tracking-[-.04em] sm:text-[22px]">Meja & Floor</h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[190px] flex-1 sm:flex-none">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#405047]/35" />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari meja / order..." className="h-10 w-full rounded-[11px] border border-[#17231c]/[0.07] bg-[#f4f5f1] pl-9 pr-3 text-[10px] font-bold outline-none focus:border-[#405047]/30 sm:w-56" />
            </div>
            <div className="flex h-10 rounded-[11px] bg-[#eef0ed] p-1">
              <button type="button" onClick={() => setViewMode('floor')} className={`flex items-center gap-1.5 rounded-[8px] px-3 text-[9px] font-black ${viewMode === 'floor' ? 'bg-white shadow-sm' : 'text-[#405047]/55'}`}><Grid2X2 className="h-3.5 w-3.5" /> Floor</button>
              <button type="button" onClick={() => setViewMode('list')} className={`flex items-center gap-1.5 rounded-[8px] px-3 text-[9px] font-black ${viewMode === 'list' ? 'bg-white shadow-sm' : 'text-[#405047]/55'}`}><List className="h-3.5 w-3.5" /> List</button>
            </div>
            <button type="button" onClick={() => void fetchTables()} className="flex h-10 items-center gap-2 rounded-[11px] bg-[#17231c] px-3.5 text-[9px] font-black text-white">
              <RefreshCw className={`h-3.5 w-3.5 ${isLoadingTables ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto border-t border-[#17231c]/[0.05] px-4 py-2.5 sm:px-5 lg:px-6">
          <StatusChip label="Semua" value={tables.length} active={statusFilter === 'all'} onClick={() => setStatusFilter('all')} />
          <StatusChip label="Available" value={counts.available} active={statusFilter === 'available'} onClick={() => setStatusFilter('available')} />
          <StatusChip label="Occupied" value={counts.occupied} active={statusFilter === 'occupied'} onClick={() => setStatusFilter('occupied')} />
          <StatusChip label="Reserved" value={counts.reserved} active={statusFilter === 'reserved'} onClick={() => setStatusFilter('reserved')} />
          <StatusChip label="Ready" value={counts.ready} active={statusFilter === 'ready'} onClick={() => setStatusFilter('ready')} />
          <StatusChip label="Disabled" value={counts.disabled} active={statusFilter === 'disabled'} onClick={() => setStatusFilter('disabled')} />
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {isLoadingTables && tables.length === 0 ? (
          <div className="flex min-h-[480px] items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : filtered.length === 0 ? (
          <div className="flex min-h-[480px] flex-col items-center justify-center text-center"><Armchair className="h-9 w-9 text-[#405047]/20" /><p className="mt-4 text-sm font-black">Meja tidak ditemukan</p></div>
        ) : viewMode === 'floor' ? (
          <FloorMapCanvas
            slug={slug}
            tables={tables}
            visibleTables={filtered}
            onSelect={(table) => setSelectedTable(table)}
            onStart={(table) => void startTransaction(table)}
            onRefresh={async () => {
              await fetchTables();
            }}
          />
        ) : (
          <div className="p-4 sm:p-5 lg:p-6">
            <div className="overflow-hidden rounded-[20px] border border-[#17231c]/[0.07] bg-white">
              <div className="hidden grid-cols-[1.4fr_.8fr_.8fr_.8fr_1fr_auto] gap-3 border-b border-[#17231c]/[0.06] bg-[#f7f8f5] px-4 py-3 text-[8px] font-black uppercase tracking-[.1em] text-[#405047]/45 md:grid">
                <span>Meja</span><span>Status</span><span>Person</span><span>Kapasitas</span><span>Order</span><span>Aksi</span>
              </div>
              {filtered.map((table) => {
                const floorStatus = toFloorStatus(table);
                const meta = statusMeta(floorStatus);
                const persons = Number(table.active_order_total_person || 0);
                return (
                  <button key={table.id} type="button" onClick={() => setSelectedTable(table)} className="grid w-full grid-cols-2 gap-3 border-b border-[#17231c]/[0.05] px-4 py-3 text-left last:border-b-0 md:grid-cols-[1.4fr_.8fr_.8fr_.8fr_1fr_auto] md:items-center">
                    <div><p className="text-[11px] font-black">{tableName(table)}</p><p className="mt-0.5 text-[8px] font-bold text-[#405047]/40">{tableCode(table)}</p></div>
                    <span className={`w-fit rounded-full border px-2.5 py-1 text-[8px] font-black uppercase ${meta.className}`}>{meta.label}</span>
                    <span className="text-[10px] font-black"><Users className="mr-1 inline h-3.5 w-3.5 text-[#405047]/45" />{persons || '-'}</span>
                    <span className="text-[10px] font-black">{tableCapacity(table)} orang</span>
                    <span className="truncate text-[9px] font-bold text-[#405047]/55">{table.active_order_code || '-'}</span>
                    <span className="text-[9px] font-black text-[#405047]">Detail →</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {selectedTable && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={(event) => { if (event.currentTarget === event.target) setSelectedTable(null); }}>
          <div className="w-full max-w-[520px] rounded-t-[24px] bg-white shadow-2xl sm:rounded-[24px]">
            <div className="flex items-start justify-between border-b border-[#17231c]/[0.07] px-5 py-4">
              <div>
                <p className="text-[9px] font-black uppercase tracking-[.12em] text-[#405047]/45">Table detail</p>
                <h2 className="mt-1 text-[21px] font-black tracking-[-.04em]">{tableName(selectedTable)}</h2>
              </div>
              <button type="button" onClick={() => setSelectedTable(null)} className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#eef0ed]"><X className="h-4 w-4" /></button>
            </div>

            <div className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <InfoCard label="Status" value={statusMeta(toFloorStatus(selectedTable)).label} />
                <InfoCard label="Capacity" value={`${tableCapacity(selectedTable)} orang`} />
                <InfoCard label="Person" value={selectedTable.active_order_total_person ? `${selectedTable.active_order_total_person} orang` : '-'} />
                <InfoCard label="Order" value={selectedTable.active_order_code || '-'} />
              </div>

              {selectedTable.active_order_id && (
                <div className="rounded-[16px] bg-[#f4f6f2] p-4">
                  <div className="flex items-center justify-between gap-3"><p className="text-[10px] font-black">Order aktif</p><span className="rounded-full bg-white px-2.5 py-1 text-[8px] font-black uppercase text-[#405047]">{String(selectedTable.active_order_status || '').replace('_', ' ')}</span></div>
                  <div className="mt-3 grid grid-cols-2 gap-3 text-[9px]"><div><p className="font-bold text-[#405047]/45">Customer</p><p className="mt-1 font-black">{selectedTable.active_order_customer_name || 'Tamu'}</p></div><div><p className="font-bold text-[#405047]/45">Durasi</p><p className="mt-1 font-black">{elapsedLabel(selectedTable.active_order_created_at) || '-'}</p></div></div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                {toFloorStatus(selectedTable) === 'available' && (
                  <button type="button" onClick={() => void startTransaction(selectedTable)} className="col-span-2 flex h-11 items-center justify-center gap-2 rounded-[12px] bg-[#17231c] text-[10px] font-black text-white"><UtensilsCrossed className="h-4 w-4" /> Mulai Transaksi</button>
                )}
                {(toFloorStatus(selectedTable) === 'occupied' || toFloorStatus(selectedTable) === 'ready') && (
                  <button type="button" disabled={releasingId === Number(selectedTable.id)} onClick={() => void release(selectedTable)} className="flex h-11 items-center justify-center gap-2 rounded-[12px] bg-[#17231c] text-[10px] font-black text-white disabled:opacity-50">{releasingId === Number(selectedTable.id) ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Kosongkan</button>
                )}
                <button type="button" disabled={statusId === Number(selectedTable.id)} onClick={() => void changeStatus(selectedTable)} className="flex h-11 items-center justify-center gap-2 rounded-[12px] border border-[#17231c]/10 bg-white text-[10px] font-black"><Settings2 className="h-4 w-4" /> Status</button>
                <button type="button" disabled={deviceId === Number(selectedTable.id)} onClick={() => void manageDevice(selectedTable)} className="flex h-11 items-center justify-center gap-2 rounded-[12px] border border-[#17231c]/10 bg-white text-[10px] font-black"><Bluetooth className="h-4 w-4" /> Device</button>
                {selectedTable.iot_online && (
                  <button type="button" disabled={pagingId === Number(selectedTable.id)} onClick={() => void togglePager(selectedTable)} className={`flex h-11 items-center justify-center gap-2 rounded-[12px] text-[10px] font-black ${selectedTable.iot_pager_active ? 'bg-amber-50 text-amber-700' : 'bg-[#edf2ed] text-[#405047]'}`}><BellRing className="h-4 w-4" /> {selectedTable.iot_pager_active ? 'Pager ON' : 'Pager OFF'}</button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function FloorMapCanvas({
  slug,
  tables,
  visibleTables,
  onSelect,
  onStart,
  onRefresh,
}: {
  slug: string;
  tables: any[];
  visibleTables: any[];
  onSelect: (table: any) => void;
  onStart: (table: any) => void;
  onRefresh: () => Promise<void> | void;
}) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState(false);
  const [snapGrid, setSnapGrid] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedLayoutId, setSelectedLayoutId] = useState<number | null>(null);
  const [draft, setDraft] = useState<Record<number, FloorLayout>>({});

  const tableIndex = useMemo(() => {
    const map = new Map<number, number>();
    tables.forEach((table, index) => map.set(Number(table.id), index));
    return map;
  }, [tables]);

  const getLayout = (table: any) => {
    const id = Number(table.id);
    return editing && draft[id]
      ? draft[id]
      : storedFloorLayout(table, tableIndex.get(id) ?? 0);
  };

  const beginEditing = () => {
    const next: Record<number, FloorLayout> = {};
    tables.forEach((table, index) => {
      next[Number(table.id)] = storedFloorLayout(table, index);
    });
    setDraft(next);
    setSelectedLayoutId(tables[0] ? Number(tables[0].id) : null);
    setEditing(true);
  };

  const cancelEditing = () => {
    setEditing(false);
    setSelectedLayoutId(null);
    setDraft({});
  };

  const autoArrange = () => {
    const next: Record<number, FloorLayout> = {};
    tables.forEach((table, index) => {
      next[Number(table.id)] = defaultFloorLayout(table, index);
    });
    setDraft(next);
    if (!selectedLayoutId && tables[0]) setSelectedLayoutId(Number(tables[0].id));
  };

  const updateLayout = (id: number, next: FloorLayout) => {
    const width = clamp(next.width, MIN_TABLE_WIDTH, MAX_TABLE_WIDTH);
    const height = clamp(next.height, MIN_TABLE_HEIGHT, MAX_TABLE_HEIGHT);
    setDraft((current) => ({
      ...current,
      [id]: {
        x: clamp(next.x, 0, FLOOR_DESIGN_WIDTH - width),
        y: clamp(next.y, 0, FLOOR_DESIGN_HEIGHT - height),
        width,
        height,
      },
    }));
  };

  const saveLayout = async () => {
    const entries = Object.entries(draft);
    if (!entries.length) {
      setEditing(false);
      return;
    }

    setSaving(true);
    try {
      const responses = await Promise.all(
        entries.map(async ([id, layout]) => {
          const response = await fetch(`/api/pos/tables?slug=${encodeURIComponent(slug)}`, {
            method: 'PUT',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: Number(id),
              action: 'layout',
              floor_x: Math.round(layout.x),
              floor_y: Math.round(layout.y),
              floor_width: Math.round(layout.width),
              floor_height: Math.round(layout.height),
            }),
          });
          const result = await response.json().catch(() => null);
          if (!response.ok || !result?.success) throw new Error(result?.message || 'Gagal menyimpan floor map');
          return result;
        }),
      );

      if (responses.length) {
        Toast.fire({ icon: 'success', title: 'Floor map berhasil disimpan', topLayer: true });
      }
      setEditing(false);
      setSelectedLayoutId(null);
      setDraft({});
      await onRefresh();
    } catch (error) {
      Toast.fire({ icon: 'error', title: error instanceof Error ? error.message : 'Gagal menyimpan floor map', topLayer: true });
    } finally {
      setSaving(false);
    }
  };

  const renderTables = editing ? tables : visibleTables;
  const selectedTable = editing ? tables.find((table) => Number(table.id) === selectedLayoutId) ?? null : null;
  const selectedLayout = selectedTable ? getLayout(selectedTable) : null;

  return (
    <div className="p-4 sm:p-5 lg:p-6">
      <div className="mb-3 flex flex-col gap-2 rounded-[16px] border border-[#17231c]/[0.07] bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[10px] font-black">Floor Map</p>
          <p className="mt-0.5 text-[8px] font-bold text-[#405047]/45">
            {editing ? 'Drag meja untuk memindahkan, tarik handle kanan-bawah untuk mengubah ukuran.' : 'Posisi dan ukuran meja tersimpan per outlet.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {editing ? (
            <>
              <button type="button" onClick={() => setSnapGrid((value) => !value)} className={`flex h-9 items-center gap-2 rounded-[10px] px-3 text-[9px] font-black ${snapGrid ? 'bg-[#edf2ed] text-[#405047]' : 'bg-[#f3f4f2] text-[#405047]/55'}`}>
                <Magnet className="h-3.5 w-3.5" /> Snap {snapGrid ? 'ON' : 'OFF'}
              </button>
              <button type="button" onClick={autoArrange} className="flex h-9 items-center gap-2 rounded-[10px] border border-[#17231c]/10 bg-white px-3 text-[9px] font-black">
                <WandSparkles className="h-3.5 w-3.5" /> Auto Layout
              </button>
              <button type="button" onClick={cancelEditing} disabled={saving} className="flex h-9 items-center gap-2 rounded-[10px] border border-[#17231c]/10 bg-white px-3 text-[9px] font-black disabled:opacity-50">
                <Undo2 className="h-3.5 w-3.5" /> Batal
              </button>
              <button type="button" onClick={() => void saveLayout()} disabled={saving} className="flex h-9 items-center gap-2 rounded-[10px] bg-[#17231c] px-3.5 text-[9px] font-black text-white disabled:opacity-50">
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Simpan Layout
              </button>
            </>
          ) : (
            <button type="button" onClick={beginEditing} className="flex h-9 items-center gap-2 rounded-[10px] bg-[#17231c] px-3.5 text-[9px] font-black text-white">
              <Move className="h-3.5 w-3.5" /> Atur Layout
            </button>
          )}
        </div>
      </div>

      <div className="overflow-auto rounded-[24px] border border-[#17231c]/[0.07] bg-[#eef0f3] shadow-[inset_0_1px_0_rgba(255,255,255,.8)]">
        <div
          ref={canvasRef}
          className={`relative aspect-[8/5] min-h-[620px] min-w-[992px] overflow-hidden ${editing ? 'select-none' : ''}`}
        >
          <div className="pointer-events-none absolute inset-0 opacity-[0.24]" style={{ backgroundImage: 'radial-gradient(#839087 0.8px, transparent 0.8px)', backgroundSize: editing && snapGrid ? '20px 20px' : '24px 24px' }} />
          <div className="pointer-events-none absolute left-[3.5%] top-[4%] z-10"><FloorAnchor label="Cashier" icon={<UtensilsCrossed className="h-4 w-4" />} /></div>
          <div className="pointer-events-none absolute right-[4%] top-[4%] z-10 rounded-full border border-amber-200 bg-amber-50 px-5 py-2 text-[10px] font-black text-amber-800">Entry</div>

          {renderTables.map((table) => (
            <FloorTable
              key={table.id}
              table={table}
              layout={getLayout(table)}
              editing={editing}
              selected={editing && selectedLayoutId === Number(table.id)}
              snapGrid={snapGrid}
              canvasRef={canvasRef}
              onSelectLayout={() => setSelectedLayoutId(Number(table.id))}
              onLayoutChange={(layout) => updateLayout(Number(table.id), layout)}
              onClick={() => !editing && onSelect(table)}
              onStart={() => !editing && onStart(table)}
            />
          ))}

          {editing && selectedTable && selectedLayout && (
            <LayoutInspector
              table={selectedTable}
              layout={selectedLayout}
              onChange={(layout) => updateLayout(Number(selectedTable.id), layout)}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function LayoutInspector({ table, layout, onChange }: { table: any; layout: FloorLayout; onChange: (layout: FloorLayout) => void }) {
  return (
    <div className="absolute bottom-4 right-4 z-50 w-[260px] rounded-[16px] border border-[#17231c]/10 bg-white/95 p-3 shadow-xl backdrop-blur">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-[8px] font-black uppercase tracking-[.1em] text-[#405047]/45">Layout Inspector</p>
          <p className="mt-0.5 text-[11px] font-black">{tableName(table)}</p>
        </div>
        <Move className="h-4 w-4 text-[#405047]/35" />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <LayoutNumber label="X" value={layout.x} min={0} max={FLOOR_DESIGN_WIDTH - layout.width} onChange={(value) => onChange({ ...layout, x: value })} />
        <LayoutNumber label="Y" value={layout.y} min={0} max={FLOOR_DESIGN_HEIGHT - layout.height} onChange={(value) => onChange({ ...layout, y: value })} />
        <LayoutNumber label="Lebar" value={layout.width} min={MIN_TABLE_WIDTH} max={Math.min(MAX_TABLE_WIDTH, FLOOR_DESIGN_WIDTH - layout.x)} onChange={(value) => onChange({ ...layout, width: value })} />
        <LayoutNumber label="Tinggi" value={layout.height} min={MIN_TABLE_HEIGHT} max={Math.min(MAX_TABLE_HEIGHT, FLOOR_DESIGN_HEIGHT - layout.y)} onChange={(value) => onChange({ ...layout, height: value })} />
      </div>
      <p className="mt-2 text-[7px] font-bold leading-relaxed text-[#405047]/45">Canvas 1600 × 1000. Nilai disimpan relatif agar layout tetap proporsional pada layar berbeda.</p>
    </div>
  );
}

function LayoutNumber({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  return (
    <label className="rounded-[10px] bg-[#f4f6f2] p-2">
      <span className="block text-[7px] font-black uppercase tracking-[.08em] text-[#405047]/45">{label}</span>
      <input
        type="number"
        value={Math.round(value)}
        min={Math.round(min)}
        max={Math.round(max)}
        onChange={(event) => onChange(clamp(Number(event.target.value || 0), min, max))}
        className="mt-1 h-7 w-full bg-transparent text-[10px] font-black outline-none"
      />
    </label>
  );
}

function StatusChip({ label, value, active, onClick }: { label: string; value: number; active: boolean; onClick: () => void }) {
  return <button type="button" onClick={onClick} className={`flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-[8px] font-black uppercase tracking-[.07em] transition ${active ? 'bg-[#17231c] text-white' : 'bg-[#f1f3ef] text-[#405047]'}`}><span>{label}</span><span className={`rounded-full px-1.5 py-0.5 ${active ? 'bg-white/15' : 'bg-white'}`}>{value}</span></button>;
}

function FloorAnchor({ label, icon }: { label: string; icon: ReactNode }) {
  return <div className="flex min-w-[126px] items-center justify-center gap-2 rounded-t-[999px] border border-amber-200 bg-amber-50 px-5 py-3 text-[10px] font-black text-amber-900">{icon}{label}</div>;
}

function FloorTable({
  table,
  layout,
  editing,
  selected,
  snapGrid,
  canvasRef,
  onSelectLayout,
  onLayoutChange,
  onClick,
  onStart,
}: {
  table: any;
  layout: FloorLayout;
  editing: boolean;
  selected: boolean;
  snapGrid: boolean;
  canvasRef: RefObject<HTMLDivElement>;
  onSelectLayout: () => void;
  onLayoutChange: (layout: FloorLayout) => void;
  onClick: () => void;
  onStart: () => void;
}) {
  const interaction = useRef<{
    mode: 'drag' | 'resize';
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startLayout: FloorLayout;
    canvasWidth: number;
    canvasHeight: number;
  } | null>(null);
  const status = toFloorStatus(table);
  const meta = statusMeta(status);
  const capacity = tableCapacity(table);
  const persons = Number(table.active_order_total_person || 0);
  const elapsed = elapsedLabel(table.active_order_created_at);

  const beginInteraction = (event: ReactPointerEvent<HTMLElement>, mode: 'drag' | 'resize') => {
    if (!editing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    event.preventDefault();
    event.stopPropagation();
    onSelectLayout();
    const rect = canvas.getBoundingClientRect();
    event.currentTarget.setPointerCapture(event.pointerId);
    interaction.current = {
      mode,
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startLayout: { ...layout },
      canvasWidth: rect.width,
      canvasHeight: rect.height,
    };
  };

  const moveInteraction = (event: ReactPointerEvent<HTMLElement>) => {
    const state = interaction.current;
    if (!editing || !state || state.pointerId !== event.pointerId) return;
    event.preventDefault();
    const deltaX = (event.clientX - state.startClientX) * (FLOOR_DESIGN_WIDTH / state.canvasWidth);
    const deltaY = (event.clientY - state.startClientY) * (FLOOR_DESIGN_HEIGHT / state.canvasHeight);

    if (state.mode === 'drag') {
      const x = clamp(snapValue(state.startLayout.x + deltaX, snapGrid), 0, FLOOR_DESIGN_WIDTH - state.startLayout.width);
      const y = clamp(snapValue(state.startLayout.y + deltaY, snapGrid), 0, FLOOR_DESIGN_HEIGHT - state.startLayout.height);
      onLayoutChange({ ...state.startLayout, x, y });
      return;
    }

    const width = clamp(
      snapValue(state.startLayout.width + deltaX, snapGrid),
      MIN_TABLE_WIDTH,
      Math.min(MAX_TABLE_WIDTH, FLOOR_DESIGN_WIDTH - state.startLayout.x),
    );
    const height = clamp(
      snapValue(state.startLayout.height + deltaY, snapGrid),
      MIN_TABLE_HEIGHT,
      Math.min(MAX_TABLE_HEIGHT, FLOOR_DESIGN_HEIGHT - state.startLayout.y),
    );
    onLayoutChange({ ...state.startLayout, width, height });
  };

  const endInteraction = (event: ReactPointerEvent<HTMLElement>) => {
    const state = interaction.current;
    if (!state || state.pointerId !== event.pointerId) return;
    interaction.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Pointer capture may already be released by the browser.
    }
  };

  const statusColor =
    status === 'occupied'
      ? 'bg-red-600 text-white'
      : status === 'ready'
        ? 'bg-amber-400 text-amber-950'
        : status === 'available'
          ? 'bg-[#edf2ed] text-[#17231c]'
          : status === 'reserved'
            ? 'bg-slate-200 text-slate-700'
            : 'bg-zinc-200 text-zinc-500';

  return (
    <div
      className={`group absolute z-20 ${editing ? 'touch-none' : ''}`}
      style={{
        left: `${(layout.x / FLOOR_DESIGN_WIDTH) * 100}%`,
        top: `${(layout.y / FLOOR_DESIGN_HEIGHT) * 100}%`,
        width: `${(layout.width / FLOOR_DESIGN_WIDTH) * 100}%`,
        height: `${(layout.height / FLOOR_DESIGN_HEIGHT) * 100}%`,
      }}
      onPointerMove={moveInteraction}
      onPointerUp={endInteraction}
      onPointerCancel={endInteraction}
    >
      <div className="pointer-events-none absolute left-1/2 top-0 h-[14%] min-h-3 w-[42%] -translate-x-1/2 -translate-y-[55%] rounded-full bg-white/95 shadow-sm" />
      <div className="pointer-events-none absolute bottom-0 left-1/2 h-[14%] min-h-3 w-[42%] -translate-x-1/2 translate-y-[55%] rounded-full bg-white/95 shadow-sm" />
      <div className="pointer-events-none absolute left-0 top-1/2 h-[46%] min-h-8 w-[10%] min-w-3 -translate-x-[55%] -translate-y-1/2 rounded-full bg-white/95 shadow-sm" />
      <div className="pointer-events-none absolute right-0 top-1/2 h-[46%] min-h-8 w-[10%] min-w-3 translate-x-[55%] -translate-y-1/2 rounded-full bg-white/95 shadow-sm" />

      <button
        type="button"
        onPointerDown={(event) => beginInteraction(event, 'drag')}
        onClick={(event) => {
          if (editing) {
            event.preventDefault();
            event.stopPropagation();
            onSelectLayout();
            return;
          }
          onClick();
        }}
        className={`relative z-10 flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-[18px] border bg-white px-2 text-center shadow-[0_8px_20px_rgba(23,35,28,.07)] transition duration-200 ${editing ? 'cursor-move' : 'hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(23,35,28,.12)]'} ${selected ? 'border-[#17231c] ring-2 ring-[#17231c]/15' : 'border-[#17231c]/[0.05]'}`}
      >
        {editing && <span className="absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#17231c] text-white"><Move className="h-3 w-3" /></span>}
        <span className={`flex min-h-8 min-w-8 max-w-[90%] items-center justify-center rounded-full px-2 py-1 text-[10px] font-black sm:text-[11px] ${statusColor}`}>{tableName(table)}</span>
        <span className={`mt-1.5 rounded-full border px-2 py-0.5 text-[7px] font-black uppercase ${meta.className}`}>{meta.label}</span>
        <span className="mt-1 flex items-center gap-1 text-[7px] font-black text-[#405047]/55"><Users className="h-2.5 w-2.5" /> {persons || 0}/{capacity}{elapsed ? <><span>•</span><Clock3 className="h-2.5 w-2.5" />{elapsed}</> : null}</span>
      </button>

      {editing && selected && (
        <button
          type="button"
          aria-label="Resize table"
          onPointerDown={(event) => beginInteraction(event, 'resize')}
          className="absolute -bottom-2 -right-2 z-40 flex h-7 w-7 cursor-nwse-resize items-center justify-center rounded-[9px] border-2 border-white bg-[#17231c] text-white shadow-lg"
        >
          <span className="h-2.5 w-2.5 border-b-2 border-r-2 border-white" />
        </button>
      )}

      {!editing && status === 'available' && (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onStart();
          }}
          className="absolute -right-2 -top-2 z-30 flex h-7 w-7 items-center justify-center rounded-full bg-[#17231c] text-white opacity-0 shadow-lg transition group-hover:opacity-100"
          title="Mulai transaksi"
        >
          <UtensilsCrossed className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

function InfoCard({ label, value }: { label: string; value: string }) {
  return <div className="rounded-[13px] bg-[#f4f6f2] p-3"><p className="text-[7px] font-black uppercase tracking-[.1em] text-[#405047]/40">{label}</p><p className="mt-1 text-[10px] font-black">{value}</p></div>;
}
