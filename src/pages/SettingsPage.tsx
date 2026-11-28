import { useEffect, useState, type FormEvent } from 'react';
import { KeyRound, RotateCcw, Save } from 'lucide-react';
import { api } from '../lib/api';
import type { User } from '../types';

interface SettingsPageProps {
  user: User;
  onSettingsUpdated: (settings: Record<string, string>) => void;
}

const VARS = [
  '{nama}',
  '{kode_nota}',
  '{total}',
  '{status_bayar}',
  '{estimasi}',
  '{link_nota}',
  '{nama_laundry}',
];

export function SettingsPage({ user, onSettingsUpdated }: SettingsPageProps) {
  const isOwner = user.role === 'owner';
  const [form, setForm] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [targetRole, setTargetRole] = useState<'demo' | 'owner'>('demo');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    api<{ settings: Record<string, string> }>('/api/settings').then((res) => setForm(res.settings));
  }, []);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api<{ settings: Record<string, string> }>('/api/settings', {
        method: 'PATCH',
        body: JSON.stringify({ settings: form }),
      });
      onSettingsUpdated(res.settings);
      setNotice('Pengaturan toko & template WhatsApp disimpan!');
      setTimeout(() => setNotice(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan');
    } finally {
      setBusy(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          targetRole,
          currentPassword: targetRole === 'owner' ? currentPassword : '',
          newPassword,
        }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setNotice(
        `Password akun ${targetRole === 'owner' ? 'Owner' : 'Demo Client'} berhasil diperbarui!`
      );
      setTimeout(() => setNotice(''), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengganti password');
    } finally {
      setBusy(false);
    }
  }

  async function handleResetDemo() {
    if (
      !window.confirm(
        'Reset data contoh (order, pelanggan, layanan, pengaturan toko) ke kondisi awal? Sesi WA dan Whitelist tetap aman.'
      )
    ) {
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api('/api/demo/reset', { method: 'POST' });
      const res = await api<{ settings: Record<string, string> }>('/api/settings');
      setForm(res.settings);
      onSettingsUpdated(res.settings);
      setNotice('Data demo berhasil di-reset! Sesi WA & Whitelist tetap dipertahankan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal me-reset data demo');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Pengaturan Toko & Template WA</h1>
        <p className="text-xs text-slate-500">
          Sesuaikan nama laundry agar cocok saat didemokan ke calon client.
        </p>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-600 text-white text-sm font-medium">{notice}</div>
      )}
      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="font-semibold text-sm text-slate-900">Profil Laundry</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-500 block mb-1">Nama Laundry</label>
              <input
                type="text"
                value={form.store_name || ''}
                onChange={(e) => setForm({ ...form, store_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-1">No. WA Toko (628...)</label>
              <input
                type="text"
                value={form.store_phone || ''}
                onChange={(e) => setForm({ ...form, store_phone: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs text-slate-500 block mb-1">Tagline</label>
              <input
                type="text"
                value={form.store_tagline || ''}
                onChange={(e) => setForm({ ...form, store_tagline: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-1">Alamat</label>
              <input
                type="text"
                value={form.store_address || ''}
                onChange={(e) => setForm({ ...form, store_address: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-1">Jam Operasional</label>
              <input
                type="text"
                value={form.store_hours || ''}
                onChange={(e) => setForm({ ...form, store_hours: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="font-semibold text-sm text-slate-900">Template Pesan WA Otomatis</div>
          <div className="flex flex-wrap gap-1.5">
            {VARS.map((v) => (
              <span
                key={v}
                className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono text-[11px]"
              >
                {v}
              </span>
            ))}
          </div>
          <div>
            <label className="text-xs text-slate-500 block mb-1">
              1. Saat Order Baru Dibuat (Nota Digital)
            </label>
            <textarea
              rows={5}
              value={form.template_order_created || ''}
              onChange={(e) => setForm({ ...form, template_order_created: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
            />
          </div>
          <div>
            <label className="text-xs text-slate-500 block mb-1">
              2. Saat Status Berubah ke "Siap Ambil"
            </label>
            <textarea
              rows={5}
              value={form.template_order_ready || ''}
              onChange={(e) => setForm({ ...form, template_order_ready: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          Simpan Pengaturan
        </button>
      </form>

      {isOwner && (
        <>
          <form
            onSubmit={handleChangePassword}
            className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
          >
            <div className="font-semibold text-sm text-slate-900 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-sky-600" />
              Ganti Password Akun (Khusus Owner)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-500 block mb-1">Target Akun</label>
                <select
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value as 'demo' | 'owner')}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                >
                  <option value="demo">Akun Demo Client</option>
                  <option value="owner">Akun Owner (Anda)</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-500 block mb-1">
                  Password Baru (min. 8 karakter)
                </label>
                <input
                  type="password"
                  minLength={8}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              {targetRole === 'owner' && (
                <div className="sm:col-span-2">
                  <label className="text-xs text-slate-500 block mb-1">
                    Password Owner Saat Ini
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              )}
            </div>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              Perbarui Password
            </button>
          </form>

          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-semibold text-sm text-amber-900">
                Reset Data Demo (Khusus Owner)
              </div>
              <div className="text-xs text-amber-700">
                Kembalikan semua order, pelanggan, layanan, dan pengaturan toko ke kondisi awal.
                Sesi WhatsApp & Whitelist WA tetap tersimpan.
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-amber-900 text-xs font-semibold hover:bg-amber-100 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Demo
            </button>
          </div>
        </>
      )}
    </div>
  );
}
