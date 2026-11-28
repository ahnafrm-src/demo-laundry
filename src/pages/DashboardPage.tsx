import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Plus, Search, Sparkles } from 'lucide-react';
import { api } from '../lib/api';
import { OrderDetailModal } from '../components/OrderDetailModal';
import {
  NEXT_ORDER_STATUS,
  ORDER_STATUSES,
  PAYMENT_BADGE_CLASS,
  STATUS_BADGE_CLASS,
  formatDateTime,
  formatRp,
  type Order,
  type OrderStatus,
  type ReportSummary,
} from '../types';

interface DashboardPageProps {
  settings: Record<string, string>;
}

export function DashboardPage({ settings }: DashboardPageProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('Semua');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [toast, setToast] = useState('');

  async function loadData() {
    const params = new URLSearchParams();
    if (statusFilter !== 'Semua') params.set('status', statusFilter);
    if (search.trim()) params.set('q', search.trim());
    const [ordRes, repRes] = await Promise.all([
      api<{ orders: Order[] }>(`/api/orders?${params.toString()}`),
      api<ReportSummary>('/api/reports/summary'),
    ]);
    setOrders(ordRes.orders);
    setSummary(repRes);
  }

  useEffect(() => {
    void loadData();
  }, [statusFilter, search]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  }

  async function advanceOrder(order: Order) {
    const next = NEXT_ORDER_STATUS[order.status];
    if (!next) return;
    const res = await api<{ order: Order; waResult?: { status: string; errorMessage: string } }>(
      `/api/orders/${order.id}/status`,
      { method: 'PATCH', body: JSON.stringify({ status: next }) }
    );
    await loadData();
    if (res.waResult) {
      showToast(
        res.waResult.status === 'sent'
          ? `${order.code} Siap Ambil • Notifikasi WA otomatis terkirim ke ${order.customer_name}!`
          : `${order.code} Siap Ambil • Pesan WA masuk antrean (${res.waResult.errorMessage})`
      );
    } else {
      showToast(`${order.code} diperbarui ke ${next}`);
    }
  }

  return (
    <div className="space-y-5">
      {toast && (
        <div className="p-3.5 rounded-xl bg-emerald-600 text-white text-sm font-medium shadow-md">
          {toast}
        </div>
      )}

      {/* Header + Quick Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Papan Pesanan Laundry</h1>
          <p className="text-xs text-slate-500">
            Klik "Siap Ambil" untuk mengirim notifikasi WhatsApp otomatis ke pelanggan.
          </p>
        </div>
        <Link
          to="/kasir"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold text-sm shadow-sm transition"
        >
          <Plus className="w-4 h-4" />
          Catat Order Baru
        </Link>
      </div>

      {/* KPI Cards */}
      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <div className="text-xs text-slate-500">Order Hari Ini</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{summary.todayOrders}</div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <div className="text-xs text-slate-500">Siap Diambil</div>
            <div className="text-2xl font-bold text-emerald-600 mt-1">{summary.readyCount}</div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <div className="text-xs text-slate-500">Omzet Hari Ini</div>
            <div className="text-xl font-bold text-slate-900 mt-1">{formatRp(summary.todayRevenue)}</div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <div className="text-xs text-slate-500">Piutang Belum Lunas</div>
            <div className="text-xl font-bold text-rose-600 mt-1">
              {formatRp(summary.totalReceivables)}
            </div>
          </div>
        </div>
      )}

      {/* Search & Status Tabs */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode nota, nama pelanggan, atau nomor WA..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {['Semua', ...ORDER_STATUSES].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition cursor-pointer ${
                statusFilter === st
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Order Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {orders.map((order) => {
          const next = NEXT_ORDER_STATUS[order.status as OrderStatus];
          return (
            <div
              key={order.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 hover:border-sky-300 transition"
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  onClick={() => setSelectedId(order.id)}
                  className="text-left cursor-pointer"
                >
                  <div className="font-bold text-slate-900">{order.customer_name}</div>
                  <div className="text-xs text-slate-500">
                    {order.code} • {order.customer_phone}
                  </div>
                </button>
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                    STATUS_BADGE_CLASS[order.status]
                  }`}
                >
                  {order.status}
                </span>
              </div>

              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900">{formatRp(order.total)}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                      PAYMENT_BADGE_CLASS[order.payment_status]
                    }`}
                  >
                    {order.payment_status}
                  </span>
                </div>
                <span className="text-xs text-slate-400">
                  Est: {formatDateTime(order.estimated_at)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <button
                  onClick={() => setSelectedId(order.id)}
                  className="text-xs font-semibold text-sky-700 hover:underline cursor-pointer"
                >
                  Detail & Struk
                </button>

                {next ? (
                  <button
                    onClick={() => advanceOrder(order)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      next === 'Siap Ambil'
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-sky-50 hover:bg-sky-100 text-sky-700'
                    }`}
                  >
                    {next === 'Siap Ambil' && <Sparkles className="w-3.5 h-3.5" />}
                    {next === 'Siap Ambil' ? 'Siap Ambil + WA' : `Lanjut: ${next}`}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <span className="text-xs text-slate-400">Transaksi Selesai</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {orders.length === 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Tidak ada pesanan yang cocok dengan filter saat ini.
        </div>
      )}

      {selectedId !== null && (
        <OrderDetailModal
          orderId={selectedId}
          storeName={settings.store_name || 'BersihKilat Laundry'}
          storeAddress={settings.store_address || ''}
          storePhone={settings.store_phone || ''}
          onClose={() => setSelectedId(null)}
          onUpdated={(msg) => {
            void loadData();
            if (msg) showToast(msg);
          }}
        />
      )}
    </div>
  );
}
