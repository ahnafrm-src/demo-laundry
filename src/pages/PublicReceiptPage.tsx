import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, Clock, MapPin, MessageCircle, Sparkles, Truck } from 'lucide-react';
import { api } from '../lib/api';
import {
  ORDER_STATUSES,
  PAYMENT_BADGE_CLASS,
  formatDateTime,
  formatRp,
  type Order,
  type OrderItem,
} from '../types';

interface PublicReceiptResponse {
  order: Order;
  items: OrderItem[];
  store: {
    name: string;
    tagline: string;
    phone: string;
    address: string;
    hours: string;
  };
}

export function PublicReceiptPage() {
  const { kode } = useParams<{ kode: string }>();
  const [data, setData] = useState<PublicReceiptResponse | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!kode) return;
    api<PublicReceiptResponse>(`/api/public/receipt/${encodeURIComponent(kode)}`)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Nota tidak ditemukan'));
  }, [kode]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-md w-full text-center space-y-2">
          <div className="text-lg font-bold text-slate-900">Nota Tidak Ditemukan</div>
          <p className="text-sm text-slate-500">{error}</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Memuat nota digital...
      </div>
    );
  }

  const { order, items, store } = data;
  const currentIdx = ORDER_STATUSES.indexOf(order.status);
  const remaining = Math.max(0, order.total - order.paid_amount);
  const waText = encodeURIComponent(`Halo ${store.name}, saya mau tanya soal nota ${order.code}.`);

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50 to-slate-100 py-6 px-4">
      <div className="max-w-lg mx-auto space-y-4">
        {/* Store Header */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm text-center space-y-1.5">
          <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center mx-auto">
            <Sparkles className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">{store.name}</h1>
          <p className="text-xs text-slate-500">{store.tagline}</p>
          <div className="text-xs text-slate-500 flex items-center justify-center gap-1 pt-1">
            <MapPin className="w-3.5 h-3.5" />
            {store.address} • {store.hours}
          </div>
        </div>

        {/* Status Progress */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs text-slate-500">Kode Nota</div>
              <div className="text-lg font-bold text-slate-900">{order.code}</div>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                order.status === 'Siap Ambil' || order.status === 'Selesai'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-sky-50 text-sky-700 border-sky-200'
              }`}
            >
              {order.status}
            </span>
          </div>

          <div className="space-y-2">
            {ORDER_STATUSES.map((st, idx) => {
              const done = idx <= currentIdx;
              return (
                <div key={st} className="flex items-center gap-3">
                  <CheckCircle2
                    className={`w-5 h-5 shrink-0 ${
                      done ? 'text-emerald-600' : 'text-slate-300'
                    }`}
                  />
                  <span
                    className={`text-sm ${
                      done ? 'font-semibold text-slate-900' : 'text-slate-400'
                    }`}
                  >
                    {st}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              Estimasi: {formatDateTime(order.estimated_at)}
            </span>
            <span>Pelanggan: {order.customer_name}</span>
          </div>
        </div>

        {/* Items & Billing */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <div className="font-semibold text-slate-900 text-sm">Rincian Cucian</div>
          <div className="divide-y divide-slate-100">
            {items.map((it) => (
              <div key={it.id} className="py-2 flex items-center justify-between text-sm">
                <div>
                  <div className="font-medium text-slate-800">{it.service_name}</div>
                  <div className="text-xs text-slate-500">
                    {it.quantity} {it.unit} × {formatRp(it.unit_price)}
                  </div>
                </div>
                <div className="font-semibold text-slate-900">{formatRp(it.subtotal)}</div>
              </div>
            ))}
          </div>

          {order.is_delivery === 1 && (
            <div className="flex items-center justify-between text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl">
              <span className="flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5" />
                Antar-Jemput ({order.delivery_address || 'Sesuai alamat'})
              </span>
              <span>{formatRp(order.delivery_fee)}</span>
            </div>
          )}

          <div className="border-t border-slate-100 pt-3 space-y-1.5 text-sm">
            {order.discount_amount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Diskon</span>
                <span>-{formatRp(order.discount_amount)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-base text-slate-900">
              <span>Total Tagihan</span>
              <span>{formatRp(order.total)}</span>
            </div>
            <div className="flex justify-between items-center pt-1">
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                  PAYMENT_BADGE_CLASS[order.payment_status]
                }`}
              >
                {order.payment_status} ({order.payment_method})
              </span>
              {remaining > 0 && (
                <span className="text-xs font-semibold text-rose-700">
                  Sisa Bayar: {formatRp(remaining)}
                </span>
              )}
            </div>
          </div>

          {order.notes && (
            <div className="text-xs text-slate-600 bg-amber-50 border border-amber-100 rounded-xl p-2.5">
              Catatan: {order.notes}
            </div>
          )}
        </div>

        {store.phone && (
          <a
            href={`https://wa.me/${store.phone}?text=${waText}`}
            target="_blank"
            rel="noreferrer"
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-sm transition"
          >
            <MessageCircle className="w-4 h-4" />
            Hubungi Laundry via WhatsApp
          </a>
        )}
      </div>
    </div>
  );
}
