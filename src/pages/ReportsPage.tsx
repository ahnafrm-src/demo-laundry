import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { formatDateTime, formatRp, type ReportSummary } from '../types';

export function ReportsPage() {
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [toast, setToast] = useState('');

  async function load() {
    const res = await api<ReportSummary>('/api/reports/summary');
    setSummary(res);
  }

  useEffect(() => {
    void load();
  }, []);

  async function markPaid(orderId: number, total: number) {
    await api(`/api/orders/${orderId}/payment`, {
      method: 'PATCH',
      body: JSON.stringify({ paidAmount: total, paymentMethod: 'Tunai' }),
    });
    setToast('Pembayaran dilunasi!');
    setTimeout(() => setToast(''), 3000);
    await load();
  }

  if (!summary) {
    return <div className="text-sm text-slate-500">Memuat laporan...</div>;
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Laporan Omzet & Piutang</h1>
        <p className="text-xs text-slate-500">Ringkasan kas masuk & tagihan yang belum lunas.</p>
      </div>

      {toast && (
        <div className="p-3 rounded-xl bg-emerald-600 text-white text-sm font-medium">{toast}</div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Pemasukan Hari Ini</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {formatRp(summary.todayRevenue)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Pemasukan Bulan Ini</div>
          <div className="text-2xl font-bold text-sky-700 mt-1">
            {formatRp(summary.monthRevenue)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Piutang Belum Lunas</div>
          <div className="text-2xl font-bold text-rose-600 mt-1">
            {formatRp(summary.totalReceivables)}
          </div>
        </div>
      </div>

      {/* Payment Method Breakdown */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="font-semibold text-sm text-slate-900">Metode Pembayaran</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {summary.byPaymentMethod.map((m) => (
            <div key={m.method} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <div className="text-xs text-slate-500">
                {m.method} ({m.count} transaksi)
              </div>
              <div className="font-bold text-slate-900 mt-0.5">{formatRp(m.total)}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Receivables List */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="font-semibold text-sm text-slate-900">
          Daftar Belum Lunas / DP ({summary.receivables.length})
        </div>
        {summary.receivables.length === 0 ? (
          <div className="text-xs text-slate-500">Semua order sudah lunas!</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {summary.receivables.map((r) => (
              <div key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-sm text-slate-900">
                    {r.customer_name} • {r.code}
                  </div>
                  <div className="text-xs text-slate-500">
                    {r.status} • {formatDateTime(r.created_at)} • Sisa{' '}
                    <span className="font-semibold text-rose-600">{formatRp(r.remaining)}</span>
                  </div>
                </div>
                <button
                  onClick={() => markPaid(r.id, r.total)}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Tandai Lunas
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
