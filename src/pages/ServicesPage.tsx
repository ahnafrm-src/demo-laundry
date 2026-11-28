import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { formatRp, type Service } from '../types';

export function ServicesPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [name, setName] = useState('');
  const [unit, setUnit] = useState<'kg' | 'pcs'>('kg');
  const [price, setPrice] = useState(7000);
  const [estimatedHours, setEstimatedHours] = useState(24);
  const [showForm, setShowForm] = useState(false);

  async function load() {
    const res = await api<{ services: Service[] }>('/api/services');
    setServices(res.services.filter((s) => s.is_active === 1));
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    await api('/api/services', {
      method: 'POST',
      body: JSON.stringify({ name, unit, price, estimatedHours }),
    });
    setName('');
    setShowForm(false);
    await load();
  }

  async function handleDeactivate(id: number) {
    await api(`/api/services/${id}`, { method: 'DELETE' });
    await load();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Layanan & Harga</h1>
          <p className="text-xs text-slate-500">Daftar tarif kiloan & satuan yang tampil di kasir.</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Tambah Layanan
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleAdd}
          className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              placeholder="Nama layanan *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value as 'kg' | 'pcs')}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            >
              <option value="kg">Per Kg</option>
              <option value="pcs">Per Pcs (Satuan)</option>
            </select>
            <input
              type="number"
              min="500"
              step="500"
              placeholder="Harga (Rp)"
              value={price}
              onChange={(e) => setPrice(Number(e.target.value))}
              required
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="number"
              min="1"
              placeholder="Estimasi (jam)"
              value={estimatedHours}
              onChange={(e) => setEstimatedHours(Number(e.target.value))}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-xl bg-sky-600 text-white text-xs font-semibold cursor-pointer"
            >
              Simpan
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {services.map((s) => (
          <div
            key={s.id}
            className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between"
          >
            <div>
              <div className="font-bold text-slate-900">{s.name}</div>
              <div className="text-xs text-slate-500">
                {formatRp(s.price)} / {s.unit} • Estimasi {s.estimated_hours} jam
              </div>
            </div>
            <button
              onClick={() => handleDeactivate(s.id)}
              className="p-2 text-slate-400 hover:text-rose-600 cursor-pointer"
              title="Nonaktifkan layanan"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
