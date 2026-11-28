import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Search, UserPlus } from 'lucide-react';
import { api } from '../lib/api';
import { formatRp, type Customer } from '../types';

export function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  async function load() {
    const q = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : '';
    const res = await api<{ customers: Customer[] }>(`/api/customers${q}`);
    setCustomers(res.customers);
  }

  useEffect(() => {
    void load();
  }, [search]);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await api('/api/customers', {
        method: 'POST',
        body: JSON.stringify({ name, phone, address, notes }),
      });
      setName('');
      setPhone('');
      setAddress('');
      setNotes('');
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah pelanggan');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Pelanggan</h1>
          <p className="text-xs text-slate-500">Daftar kontak WhatsApp & riwayat belanja.</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Tambah
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleAdd}
          className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3"
        >
          <div className="font-semibold text-sm flex items-center gap-2 text-slate-800">
            <UserPlus className="w-4 h-4 text-sky-600" />
            Pelanggan Baru
          </div>
          {error && <div className="text-xs text-rose-600">{error}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Nama pelanggan *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="tel"
              placeholder="Nomor WhatsApp (08...) *"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="text"
              placeholder="Alamat"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="text"
              placeholder="Catatan (mis. parfum favorit)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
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

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama atau nomor WhatsApp..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {customers.map((c) => (
          <div key={c.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <div className="font-bold text-slate-900">{c.name}</div>
              <span className="text-xs font-semibold text-sky-700 bg-sky-50 px-2.5 py-0.5 rounded-full">
                {c.total_orders ?? 0} order
              </span>
            </div>
            <div className="text-xs text-slate-500">WA: {c.phone}</div>
            {c.address && <div className="text-xs text-slate-500">{c.address}</div>}
            <div className="text-xs font-semibold text-slate-700 pt-1">
              Total Belanja: {formatRp(c.total_spend ?? 0)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
