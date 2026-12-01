'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { Banknote, CheckCircle2, CircleDollarSign, X } from 'lucide-react';

import { formatPrice } from '@/utils/formatters';
import { useCashier, orderTotal } from '../_providers/CashierProvider';

export default function CashPaymentModal() {
  const {
    cashPaymentOrder,
    receivedAmount,
    setReceivedAmount,
    closeCashPayment,
    confirmCashPayment,
  } = useCashier();

  const total = cashPaymentOrder ? orderTotal(cashPaymentOrder) : 0;
  const received = Number(receivedAmount.replace(/\D/g, '')) || 0;
  const change = received - total;
  const rounded10k = Math.ceil(total / 10000) * 10000;
  const rounded50k = Math.ceil(total / 50000) * 50000;
  const quickAmounts = Array.from(new Set([total, rounded10k, rounded50k, 100000].filter((value) => value >= total))).slice(0, 4);

  return (
    <AnimatePresence>
      {cashPaymentOrder && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={closeCashPayment}
          className="cashier-cash-modal fixed inset-0 z-[1000] flex items-end justify-center bg-[#17231c]/65 p-0 backdrop-blur-sm sm:items-center sm:p-5"
        >
          <motion.div
            initial={{ y: 48, scale: 0.98 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: 48, scale: 0.98 }}
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-[560px] overflow-hidden rounded-t-[30px] border border-[#17231c]/[0.08] bg-[#fbfcf9] shadow-[0_30px_90px_rgba(23,35,28,0.28)] sm:rounded-[30px]"
          >
            <header className="flex items-center justify-between gap-4 border-b border-[#17231c]/[0.07] px-5 py-5 sm:px-6">
              <div className="flex items-center gap-3.5">
                <span className="flex h-12 w-12 items-center justify-center rounded-[17px] bg-[#17231c] text-white">
                  <Banknote className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[.16em] text-[#405047]/55">Pembayaran tunai</p>
                  <h3 className="mt-1 text-[22px] font-black tracking-[-.04em] text-[#17231c]">Terima pembayaran</h3>
                </div>
              </div>

              <button
                type="button"
                onClick={closeCashPayment}
                className="flex h-11 w-11 items-center justify-center rounded-[15px] border border-[#17231c]/[0.07] bg-white text-[#405047] transition hover:bg-[#edf2ed]"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <div className="p-5 sm:p-6">
              <div className="rounded-[24px] bg-[#17231c] p-5 text-white sm:p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[.15em] text-white/40">Total tagihan</p>
                    <p className="mt-2 text-[38px] font-black tracking-[-.055em] sm:text-[42px]">{formatPrice(total)}</p>
                  </div>
                  <span className="flex h-11 w-11 items-center justify-center rounded-[15px] bg-white/10 text-white/70">
                    <CircleDollarSign className="h-5 w-5" />
                  </span>
                </div>
                <p className="mt-4 font-mono text-[11px] font-bold text-white/40">
                  #{(cashPaymentOrder as any).order_code || cashPaymentOrder.id}
                </p>
              </div>

              <div className="mt-6">
                <label className="text-[11px] font-black uppercase tracking-[.12em] text-[#405047]/70">Uang diterima</label>
                <div className="relative mt-2">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[14px] font-black text-[#405047]/45">Rp</span>
                  <input
                    autoFocus
                    inputMode="numeric"
                    value={
                      receivedAmount
                        ? Number(receivedAmount.replace(/\D/g, '')).toLocaleString('id-ID')
                        : ''
                    }
                    onChange={(event) => setReceivedAmount(event.target.value.replace(/\D/g, ''))}
                    placeholder="0"
                    className="h-16 w-full rounded-[18px] border border-[#17231c]/10 bg-white pl-12 pr-4 text-right text-[30px] font-black tracking-[-.03em] text-[#17231c] outline-none transition focus:border-[#66806d] focus:ring-4 focus:ring-[#66806d]/10"
                  />
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {quickAmounts.map((value, index) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setReceivedAmount(String(value))}
                      className={`min-h-[46px] rounded-[14px] border px-3 text-[12px] font-black transition ${
                        index === 0
                          ? 'border-[#66806d]/20 bg-[#edf2ed] text-[#17231c]'
                          : 'border-[#17231c]/[0.07] bg-white text-[#405047] hover:bg-[#edf2ed]'
                      }`}
                    >
                      {index === 0 ? 'Uang pas' : formatPrice(value).replace('Rp', '').trim()}
                    </button>
                  ))}
                </div>
              </div>

              <div className={`mt-5 flex items-center justify-between rounded-[18px] border p-4 ${change < 0 ? 'border-red-100 bg-red-50' : 'border-[#66806d]/15 bg-[#edf2ed]'}`}>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[.11em] text-[#405047]/55">Kembalian</p>
                  <p className="mt-1 text-[12px] font-semibold text-[#405047]/55">
                    {change < 0 ? `Kurang ${formatPrice(Math.abs(change))}` : 'Siap diserahkan ke pelanggan'}
                  </p>
                </div>
                <strong className={`text-[24px] font-black tracking-[-.035em] ${change < 0 ? 'text-red-600' : 'text-[#17231c]'}`}>
                  {change < 0 ? 'Belum cukup' : formatPrice(change)}
                </strong>
              </div>
            </div>

            <footer className="border-t border-[#17231c]/[0.07] bg-white p-5 sm:p-6">
              <button
                type="button"
                disabled={received < total}
                onClick={() => void confirmCashPayment()}
                className="flex h-14 w-full items-center justify-center gap-2 rounded-[17px] bg-[#17231c] text-[13px] font-black text-white shadow-[0_12px_30px_rgba(23,35,28,0.18)] transition hover:bg-[#253329] disabled:cursor-not-allowed disabled:opacity-30"
              >
                <CheckCircle2 className="h-5 w-5" />
                Konfirmasi pembayaran
              </button>
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
