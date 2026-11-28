import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Printer,
  RefreshCw,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  ORDER_STATUSES,
  PAYMENT_BADGE_CLASS,
  STATUS_BADGE_CLASS,
  formatDateTime,
  formatRp,
  type Order,
  type OrderItem,
  type OrderStatus,
  type WaLog,
} from '../types';

interface OrderDetailModalProps {
  orderId: number;
  storeName: string;
  storeAddress: string;
  storePhone: string;
  onClose: () => void;
  onUpdated: (toast?: string) => void;
}

export function OrderDetailModal({
  orderId,
  storeName,
  storeAddress,
  storePhone,
  onClose,
  onUpdated,
}: OrderDetailModalProps) {
  const [order, setOrder] = useState<Order | null>(null);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [waLogs, setWaLogs] = useState<WaLog[]>([]);
  const [payMethod, setPayMethod] = useState<'Tunai' | 'QRIS' | 'Transfer'>('Tunai');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  async function loadDetail() {
    const res = await api<{ order: Order; items: OrderItem[]; waLogs: WaLog[] }>(
      `/api/orders/${orderId}`
    );
    setOrder(res.order);
    setItems(res.items);
    setWaLogs(res.waLogs);
    setPayMethod(res.order.payment_method);
  }

  useEffect(() => {
    void loadDetail();
  }, [orderId]);

  if (!order) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-6 text-sm text-slate-500">Memuat detail order...</div>
      </div>
    );
  }

  const publicUrl = `${window.location.origin}/nota/${order.code}`;
  const remaining = Math.max(0, order.total - order.paid_amount);

  async function changeStatus(status: OrderStatus) {
    setBusy(true);
    try {
      const res = await api<{ order: Order; waResult?: { status: string; errorMessage: string } }>(
        `/api/orders/${order!.id}/status`,
        { method: 'PATCH', body: JSON.stringify({ status }) }
      );
      await loadDetail();
      let msg = `Status diubah ke ${status}`;
      if (res.waResult) {
        msg +=
          res.waResult.status === 'sent'
            ? ' • Notifikasi WA otomatis terkirim!'
            : ` • WA tersimpan di antrean (${res.waResult.errorMessage})`;
      }
      onUpdated(msg);
    } finally {
      setBusy(false);
    }
  }

  async function settlePayment() {
    setBusy(true);
    try {
      await api(`/api/orders/${order!.id}/payment`, {
        method: 'PATCH',
        body: JSON.stringify({ paidAmount: order!.total, paymentMethod: payMethod }),
      });
      await loadDetail();
      onUpdated('Pembayaran dilunasi!');
    } finally {
      setBusy(false);
    }
  }

  async function resendWa() {
    setBusy(true);
    try {
      const res = await api<{ waResult: { status: string; errorMessage: string } }>(
        `/api/orders/${order!.id}/resend-wa`,
        { method: 'POST' }
      );
      await loadDetail();
      onUpdated(
        res.waResult.status === 'sent'
          ? 'Pesan WA berhasil dikirim!'
          : `WA masuk antrean: ${res.waResult.errorMessage}`
      );
    } finally {
      setBusy(false);
    }
  }

  function copyLink() {
    navigator.clipboard.writeText(publicUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-xl sm:rounded-2xl rounded-t-2xl max-h-[92vh] flex flex-col shadow-xl">
        {/* Header */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500">Detail Nota</div>
            <div className="font-bold text-lg text-slate-900">{order.code}</div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg text-slate-500 hover:bg-slate-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-3 rounded-xl">
            <div>
              <div className="font-semibold text-slate-900">{order.customer_name}</div>
              <div className="text-xs text-slate-500">WA: {order.customer_phone}</div>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                  STATUS_BADGE_CLASS[order.status]
                }`}
              >
                {order.status}
              </span>
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                  PAYMENT_BADGE_CLASS[order.payment_status]
                }`}
              >
                {order.payment_status}
              </span>
            </div>
          </div>

          {/* Status Selector */}
          <div>
            <div className="text-xs font-medium text-slate-500 mb-2">
              Ubah Status Cucian (Siap Ambil otomatis kirim WA)
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
              {ORDER_STATUSES.map((st) => (
                <button
                  key={st}
                  disabled={busy || order.status === st}
                  onClick={() => changeStatus(st)}
                  className={`py-2 px-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                    order.status === st
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {/* Items */}
          <div className="border border-slate-200 rounded-xl p-3 space-y-2">
            <div className="text-xs font-semibold text-slate-500 uppercase">Item Layanan</div>
            {items.map((it) => (
              <div key={it.id} className="flex justify-between text-sm">
                <span>
                  {it.service_name} ({it.quantity} {it.unit})
                </span>
                <span className="font-medium">{formatRp(it.subtotal)}</span>
              </div>
            ))}
            {order.discount_amount > 0 && (
              <div className="flex justify-between text-sm text-emerald-700">
                <span>Diskon</span>
                <span>-{formatRp(order.discount_amount)}</span>
              </div>
            )}
            {order.is_delivery === 1 && (
              <div className="flex justify-between text-sm text-slate-600">
                <span>Antar-Jemput ({order.delivery_address})</span>
                <span>{formatRp(order.delivery_fee)}</span>
              </div>
            )}
            <div className="border-t border-slate-100 pt-2 flex justify-between font-bold text-slate-900">
              <span>Total</span>
              <span>{formatRp(order.total)}</span>
            </div>
            {remaining > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <span className="text-xs font-semibold text-rose-700">
                  Sisa belum dibayar: {formatRp(remaining)}
                </span>
                <div className="flex items-center gap-2">
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as 'Tunai' | 'QRIS' | 'Transfer')}
                    className="text-xs border border-slate-300 rounded-lg px-2 py-1.5"
                  >
                    <option value="Tunai">Tunai</option>
                    <option value="QRIS">QRIS</option>
                    <option value="Transfer">Transfer</option>
                  </select>
                  <button
                    disabled={busy}
                    onClick={settlePayment}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Lunasi Sekarang
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => window.print()}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Cetak Struk
            </button>
            <button
              onClick={copyLink}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Tersalin' : 'Salin Nota'}
            </button>
            <a
              href={publicUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-slate-200 text-xs font-semibold text-sky-700 hover:bg-sky-50"
            >
              <ExternalLink className="w-4 h-4" />
              Nota Publik
            </a>
          </div>

          {/* WA Logs */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-slate-500 uppercase flex items-center gap-1.5">
                <MessageCircle className="w-3.5 h-3.5" />
                Riwayat Notifikasi WA
              </div>
              <button
                disabled={busy}
                onClick={resendWa}
                className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                Kirim Ulang WA
              </button>
            </div>
            {waLogs.length === 0 ? (
              <div className="text-xs text-slate-400">Belum ada log notifikasi.</div>
            ) : (
              <div className="space-y-2">
                {waLogs.map((log) => (
                  <div key={log.id} className="text-xs p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="flex items-center justify-between mb-1">
                      <span
                        className={`font-semibold ${
                          log.status === 'sent'
                            ? 'text-emerald-700'
                            : log.status === 'queued'
                              ? 'text-amber-700'
                              : 'text-rose-700'
                        }`}
                      >
                        {log.status === 'sent'
                          ? 'Terkirim'
                          : log.status === 'queued'
                            ? 'Antrean (WA Offline)'
                            : 'Gagal'}
                      </span>
                      <span className="text-slate-400">{formatDateTime(log.created_at)}</span>
                    </div>
                    <div className="text-slate-600 whitespace-pre-line line-clamp-3">{log.message}</div>
                    {log.error_message && (
                      <div className="text-rose-600 mt-1">{log.error_message}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Hidden Thermal 58mm Print Area */}
      <div id="thermal-receipt" className="hidden print:block p-2 font-mono">
        <div className="text-center font-bold text-sm">{storeName}</div>
        <div className="text-center text-[10px]">{storeAddress}</div>
        <div className="text-center text-[10px] mb-2">WA: {storePhone}</div>
        <div className="border-t border-dashed border-black my-1" />
        <div>Nota: {order.code}</div>
        <div>Tgl : {formatDateTime(order.created_at)}</div>
        <div>Plg : {order.customer_name}</div>
        <div className="border-t border-dashed border-black my-1" />
        {items.map((it) => (
          <div key={it.id} className="mb-1">
            <div>{it.service_name}</div>
            <div className="flex justify-between">
              <span>
                {it.quantity} {it.unit} x {it.unit_price}
              </span>
              <span>{it.subtotal}</span>
            </div>
          </div>
        ))}
        <div className="border-t border-dashed border-black my-1" />
        {order.discount_amount > 0 && (
          <div className="flex justify-between">
            <span>Diskon</span>
            <span>-{order.discount_amount}</span>
          </div>
        )}
        {order.is_delivery === 1 && (
          <div className="flex justify-between">
            <span>Ongkir</span>
            <span>{order.delivery_fee}</span>
          </div>
        )}
        <div className="flex justify-between font-bold">
          <span>TOTAL</span>
          <span>Rp {order.total.toLocaleString('id-ID')}</span>
        </div>
        <div className="flex justify-between">
          <span>Bayar ({order.payment_method})</span>
          <span>{order.payment_status}</span>
        </div>
        <div className="border-t border-dashed border-black my-2" />
        <div className="text-center text-[10px]">Cek status cucian online:</div>
        <div className="text-center text-[9px] break-all">{publicUrl}</div>
        <div className="text-center mt-2">Terima Kasih!</div>
      </div>
    </div>
  );
}
