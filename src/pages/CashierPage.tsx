import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Plus, Trash2, Truck } from 'lucide-react';
import { api } from '../lib/api';
import { formatRp, type Customer, type Order, type Service } from '../types';

interface DraftItem {
  serviceId: number;
  quantity: number;
}

export function CashierPage() {
  const navigate = useNavigate();
  const [services, setServices] = useState<Service[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerMode, setCustomerMode] = useState<'existing' | 'new'>('new');
  const [customerId, setCustomerId] = useState<number>(0);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');

  const [items, setItems] = useState<DraftItem[]>([]);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [isDelivery, setIsDelivery] = useState(false);
  const [deliveryFee, setDeliveryFee] = useState(5000);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<'Lunas' | 'DP' | 'Belum Lunas'>('Lunas');
  const [paidAmount, setPaidAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<'Tunai' | 'QRIS' | 'Transfer'>('Tunai');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdNotice, setCreatedNotice] = useState<string>('');

  useEffect(() => {
    Promise.all([
      api<{ services: Service[] }>('/api/services'),
      api<{ customers: Customer[] }>('/api/customers'),
    ]).then(([sRes, cRes]) => {
      const activeServices = sRes.services.filter((s) => s.is_active === 1);
      setServices(activeServices);
      setCustomers(cRes.customers);
      if (activeServices.length > 0) {
        setItems([{ serviceId: activeServices[0].id, quantity: 3 }]);
      }
      if (cRes.customers.length > 0) {
        setCustomerId(cRes.customers[0].id);
      }
    });
  }, []);

  const subtotal = items.reduce((sum, item) => {
    const svc = services.find((s) => s.id === item.serviceId);
    return sum + (svc ? Math.round(svc.price * item.quantity) : 0);
  }, 0);

  const total = Math.max(0, subtotal - discountAmount + (isDelivery ? deliveryFee : 0));

  function addItemRow() {
    if (services.length === 0) return;
    setItems([...items, { serviceId: services[0].id, quantity: 1 }]);
  }

  function updateItem(idx: number, patch: Partial<DraftItem>) {
    setItems(items.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }

  function removeItem(idx: number) {
    if (items.length <= 1) return;
    setItems(items.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api<{
        order: Order;
        waResult?: { status: string; errorMessage: string };
      }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          customerId: customerMode === 'existing' ? customerId : undefined,
          customerName: customerMode === 'new' ? customerName : undefined,
          customerPhone: customerMode === 'new' ? customerPhone : undefined,
          customerAddress: customerMode === 'new' ? customerAddress : undefined,
          items,
          discountAmount,
          isDelivery,
          deliveryFee: isDelivery ? deliveryFee : 0,
          deliveryAddress,
          notes,
          paymentStatus,
          paidAmount: paymentStatus === 'DP' ? paidAmount : undefined,
          paymentMethod,
        }),
      });
      const waMsg =
        res.waResult?.status === 'sent'
          ? 'Nota digital WA otomatis terkirim ke pelanggan!'
          : `Order tersimpan (${res.waResult?.errorMessage || 'WA dalam antrean'}).`;
      setCreatedNotice(`Nota ${res.order.code} berhasil dibuat! ${waMsg}`);
      setTimeout(() => navigate('/'), 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat order');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Catat Order Laundry Baru</h1>
        <p className="text-xs text-slate-500">
          Otomatis membuat nota digital & mengirim pesan WhatsApp saat disimpan.
        </p>
      </div>

      {createdNotice && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2.5 text-sm font-medium">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          {createdNotice}
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Customer Section */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-sm text-slate-900">1. Data Pelanggan</span>
            <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setCustomerMode('new')}
                className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                  customerMode === 'new' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-600'
                }`}
              >
                Pelanggan Baru
              </button>
              <button
                type="button"
                onClick={() => setCustomerMode('existing')}
                className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                  customerMode === 'existing' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-600'
                }`}
              >
                Pilih Terdaftar
              </button>
            </div>
          </div>

          {customerMode === 'existing' ? (
            <select
              value={customerId}
              onChange={(e) => setCustomerId(Number(e.target.value))}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.phone})
                </option>
              ))}
            </select>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Nama pelanggan *"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                required
                className="px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
              <input
                type="tel"
                placeholder="No. WhatsApp (contoh: 08123456789) *"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                required
                className="px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
              <input
                type="text"
                placeholder="Alamat (opsional)"
                value={customerAddress}
                onChange={(e) => setCustomerAddress(e.target.value)}
                className="sm:col-span-2 px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          )}
        </div>

        {/* Services Section */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-sm text-slate-900">2. Layanan Cucian</span>
            <button
              type="button"
              onClick={addItemRow}
              className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Item
            </button>
          </div>

          <div className="space-y-2.5">
            {items.map((item, idx) => {
              const svc = services.find((s) => s.id === item.serviceId);
              return (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <select
                    value={item.serviceId}
                    onChange={(e) => updateItem(idx, { serviceId: Number(e.target.value) })}
                    className="col-span-7 px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  >
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({formatRp(s.price)}/{s.unit})
                      </option>
                    ))}
                  </select>
                  <div className="col-span-3 relative">
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      value={item.quantity}
                      onChange={(e) => updateItem(idx, { quantity: Number(e.target.value) })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm pr-9"
                    />
                    <span className="text-xs text-slate-400 absolute right-2.5 top-2.5">
                      {svc?.unit || 'kg'}
                    </span>
                  </div>
                  <div className="col-span-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => removeItem(idx)}
                      disabled={items.length <= 1}
                      className="p-2 text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Options & Delivery */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <span className="font-semibold text-sm text-slate-900 block">
            3. Catatan, Diskon & Antar-Jemput
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-500 block mb-1">Diskon (Rp)</label>
              <input
                type="number"
                min="0"
                step="1000"
                value={discountAmount}
                onChange={(e) => setDiscountAmount(Math.max(0, Number(e.target.value)))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-1">Catatan / Parfum</label>
              <input
                type="text"
                placeholder="Mis. Parfum Sakura, pisah warna"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={isDelivery}
              onChange={(e) => setIsDelivery(e.target.checked)}
              className="rounded border-slate-300"
            />
            <Truck className="w-4 h-4 text-sky-600" />
            <span className="text-sm font-medium text-slate-700">Layanan Antar-Jemput</span>
          </label>

          {isDelivery && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <input
                type="text"
                placeholder="Alamat antar/jemput"
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <input
                type="number"
                min="0"
                step="1000"
                placeholder="Ongkir (Rp)"
                value={deliveryFee}
                onChange={(e) => setDeliveryFee(Math.max(0, Number(e.target.value)))}
                className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          )}
        </div>

        {/* Payment */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-sm text-slate-900">4. Pembayaran</span>
            <span className="text-lg font-bold text-sky-700">{formatRp(total)}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={paymentStatus}
              onChange={(e) =>
                setPaymentStatus(e.target.value as 'Lunas' | 'DP' | 'Belum Lunas')
              }
              className="px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
            >
              <option value="Lunas">Lunas Sekarang</option>
              <option value="DP">Bayar DP (Sebagian)</option>
              <option value="Belum Lunas">Bayar Nanti Saat Ambil</option>
            </select>

            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as 'Tunai' | 'QRIS' | 'Transfer')}
              className="px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
            >
              <option value="Tunai">Tunai</option>
              <option value="QRIS">QRIS</option>
              <option value="Transfer">Transfer Bank</option>
            </select>
          </div>

          {paymentStatus === 'DP' && (
            <div>
              <label className="text-xs text-slate-500 block mb-1">Nominal DP (Rp)</label>
              <input
                type="number"
                min="1000"
                max={total}
                value={paidAmount}
                onChange={(e) => setPaidAmount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3.5 px-4 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-sm shadow-sm transition cursor-pointer disabled:opacity-60"
        >
          {submitting ? 'Menyimpan & Mengirim Nota WA...' : `Simpan Order (${formatRp(total)})`}
        </button>
      </form>
    </div>
  );
}
