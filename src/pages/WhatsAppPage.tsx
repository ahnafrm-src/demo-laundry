import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Lock,
  LogOut,
  MessageCircle,
  QrCode,
  RefreshCw,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  formatDateTime,
  type User,
  type WaLog,
  type WaStatusSnapshot,
  type WaWhitelistInfo,
} from '../types';

interface WhatsAppPageProps {
  user: User;
  waStatus: WaStatusSnapshot;
}

export function WhatsAppPage({ user, waStatus }: WhatsAppPageProps) {
  const isOwner = user.role === 'owner';
  const [logs, setLogs] = useState<WaLog[]>([]);
  const [whitelist, setWhitelist] = useState<WaWhitelistInfo | null>(null);
  const [whitelistText, setWhitelistText] = useState('');
  const [testPhone, setTestPhone] = useState('');
  const [testMessage, setTestMessage] = useState(
    'Halo! Ini tes notifikasi otomatis dari BersihKilat Laundry.'
  );
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function loadLogs() {
    const res = await api<{ logs: WaLog[] }>('/api/whatsapp/logs');
    setLogs(res.logs);
  }

  async function loadWhitelist() {
    if (!isOwner) return;
    const res = await api<WaWhitelistInfo>('/api/whatsapp/whitelist');
    setWhitelist(res);
    setWhitelistText(res.dbNumbers.join('\n'));
  }

  useEffect(() => {
    void loadLogs();
    void loadWhitelist();
  }, [waStatus.state, isOwner]);

  async function connectBot() {
    setBusy(true);
    setNotice('');
    setError('');
    try {
      await api('/api/whatsapp/connect', { method: 'POST' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghubungkan WhatsApp');
    } finally {
      setBusy(false);
    }
  }

  async function logoutBot() {
    setBusy(true);
    setError('');
    try {
      await api('/api/whatsapp/logout', { method: 'POST' });
      setNotice('Sesi WhatsApp dihapus. Klik Hubungkan untuk scan QR baru.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memutuskan sesi WhatsApp');
    } finally {
      setBusy(false);
    }
  }

  async function saveWhitelist(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api<WaWhitelistInfo>('/api/whatsapp/whitelist', {
        method: 'PUT',
        body: JSON.stringify({ text: whitelistText }),
      });
      setWhitelist(res);
      setWhitelistText(res.dbNumbers.join('\n'));
      setNotice('Whitelist nomor WhatsApp berhasil diperbarui!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan whitelist');
    } finally {
      setBusy(false);
    }
  }

  async function handleTestSend(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api<{ result: { status: string; errorMessage: string } }>(
        '/api/whatsapp/test',
        {
          method: 'POST',
          body: JSON.stringify({ phone: testPhone, message: testMessage }),
        }
      );
      setNotice(
        res.result.status === 'sent'
          ? 'Pesan tes berhasil dikirim ke WhatsApp!'
          : res.result.status === 'failed'
            ? `Pesan gagal/dibatasi: ${res.result.errorMessage}`
            : `Pesan dicatat di antrean (${res.result.errorMessage})`
      );
      await loadLogs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim pesan tes');
    } finally {
      setBusy(false);
    }
  }

  async function retryLog(id: number) {
    setBusy(true);
    setError('');
    try {
      const res = await api<{ result: { status: string; errorMessage: string } }>(
        `/api/whatsapp/logs/${id}/retry`,
        { method: 'POST' }
      );
      setNotice(
        res.result.status === 'sent'
          ? 'Pesan berhasil dikirim ulang!'
          : `Belum terkirim: ${res.result.errorMessage}`
      );
      await loadLogs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim ulang pesan');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Self-Hosted WhatsApp Bot</h1>
        <p className="text-xs text-slate-500">
          Notifikasi WhatsApp otomatis aktif dengan proteksi whitelist & rate limit.
        </p>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-sm text-sky-900">
          {notice}
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Connection / QR Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="font-semibold text-slate-900 flex items-center gap-2">
              <QrCode className="w-4 h-4 text-sky-600" />
              Status Koneksi WhatsApp
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                waStatus.state === 'connected'
                  ? 'bg-emerald-50 text-emerald-700'
                  : waStatus.state === 'qr_ready'
                    ? 'bg-sky-50 text-sky-700'
                    : 'bg-amber-50 text-amber-700'
              }`}
            >
              {waStatus.state === 'connected'
                ? 'Terhubung'
                : waStatus.state === 'qr_ready'
                  ? 'Siap Scan QR'
                  : waStatus.state === 'connecting'
                    ? 'Menghubungkan...'
                    : 'Belum Terhubung'}
            </span>
          </div>

          {waStatus.lastError && (
            <div className="text-xs text-amber-700 bg-amber-50 p-2.5 rounded-xl">
              {waStatus.lastError}
            </div>
          )}

          {waStatus.state === 'connected' ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-2">
              <div className="flex items-center gap-2 text-emerald-800 font-semibold text-sm">
                <CheckCircle2 className="w-5 h-5" />
                WhatsApp Aktif & Siap Kirim Otomatis
              </div>
              <div className="text-xs text-emerald-700">
                Nomor Terhubung: <span className="font-mono font-bold">{waStatus.phone}</span>{' '}
                {waStatus.name ? `(${waStatus.name})` : ''}
              </div>
              {isOwner ? (
                <button
                  disabled={busy}
                  onClick={logoutBot}
                  className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Putuskan & Ganti Nomor
                </button>
              ) : (
                <div className="pt-1 flex items-center gap-1.5 text-[11px] text-emerald-800/80">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  Koneksi WhatsApp dikelola oleh Owner.
                </div>
              )}
            </div>
          ) : isOwner && waStatus.qrDataUrl ? (
            <div className="flex flex-col items-center space-y-3 py-2">
              <img
                src={waStatus.qrDataUrl}
                alt="QR Code WhatsApp"
                className="w-56 h-56 rounded-xl border border-slate-200 p-2 bg-white"
              />
              <p className="text-xs text-slate-600 text-center max-w-xs">
                Buka WhatsApp di HP → Ketuk <strong>Perangkat Tertaut</strong> →{' '}
                <strong>Tautkan Perangkat</strong> → Scan QR di atas.
              </p>
            </div>
          ) : isOwner ? (
            <div className="space-y-3">
              <p className="text-xs text-slate-600">
                Klik tombol di bawah untuk memunculkan QR Code WhatsApp. Jika belum scan, aplikasi
                tetap berjalan normal dan pesan dicatat ke antrean.
              </p>
              <button
                disabled={busy || waStatus.state === 'connecting'}
                onClick={connectBot}
                className="w-full py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {waStatus.state === 'connecting' ? 'Membuat QR Code...' : 'Hubungkan WhatsApp (QR)'}
              </button>
            </div>
          ) : (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-start gap-2.5 text-xs text-slate-600">
              <Lock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <div>
                Bot WhatsApp saat ini belum terhubung. Kontrol scan QR dan koneksi hanya dapat
                diakses oleh akun <strong>Owner</strong>.
              </div>
            </div>
          )}
        </div>

        {/* Test Send Card */}
        <form
          onSubmit={handleTestSend}
          className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
        >
          <div className="font-semibold text-slate-900 flex items-center gap-2">
            <Send className="w-4 h-4 text-emerald-600" />
            Uji Kirim Pesan WA
          </div>
          <p className="text-[11px] text-slate-500">
            Dalam mode demo, pengiriman hanya diizinkan ke nomor yang sudah didaftarkan Owner di
            Whitelist WA.
          </p>
          <div>
            <label className="text-xs text-slate-500 block mb-1">Nomor WA Tujuan</label>
            <input
              type="tel"
              placeholder="08123456789"
              value={testPhone}
              onChange={(e) => setTestPhone(e.target.value)}
              required
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-slate-500 block mb-1">Isi Pesan</label>
            <textarea
              rows={3}
              value={testMessage}
              onChange={(e) => setTestMessage(e.target.value)}
              required
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            Kirim Pesan Tes
          </button>
        </form>
      </div>

      {/* Owner-only Whitelist Manager */}
      {isOwner && (
        <form
          onSubmit={saveWhitelist}
          className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-semibold text-sm text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-sky-600" />
              Whitelist Nomor WA Demo (Khusus Owner)
            </div>
            <span className="text-[11px] text-slate-500">
              Total aktif: {whitelist?.combined.length ?? 0} nomor
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Masukkan nomor WA calon client (satu nomor per baris atau pisahkan koma, format{' '}
            <code>08...</code> atau <code>628...</code>) agar mereka bisa mengetes notifikasi WA
            langsung ke HP mereka.
          </p>
          {whitelist && whitelist.envNumbers.length > 0 && (
            <div className="text-xs bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-600">
              Dari <code>.env</code> (WA_WHITELIST):{' '}
              <span className="font-mono font-medium">{whitelist.envNumbers.join(', ')}</span>
            </div>
          )}
          <textarea
            rows={3}
            placeholder={'081234567890\n6289876543210'}
            value={whitelistText}
            onChange={(e) => setWhitelistText(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
          />
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            Simpan Whitelist WA
          </button>
        </form>
      )}

      {/* Outbox / Logs */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="font-semibold text-sm text-slate-900 flex items-center gap-2">
            <MessageCircle className="w-4 h-4 text-sky-600" />
            Riwayat Pengiriman Pesan Otomatis
          </div>
          <button
            onClick={loadLogs}
            className="text-xs font-semibold text-sky-700 inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Muat Ulang
          </button>
        </div>

        <div className="space-y-2">
          {logs.map((log) => (
            <div key={log.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <div className="font-semibold text-slate-900">
                  {log.customer_name ? `${log.customer_name} • ` : ''}
                  {log.phone} {log.order_code ? `(${log.order_code})` : ''}
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full font-semibold ${
                      log.status === 'sent'
                        ? 'bg-emerald-100 text-emerald-700'
                        : log.status === 'queued'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {log.status === 'sent'
                      ? 'Terkirim'
                      : log.status === 'queued'
                        ? 'Antrean'
                        : 'Gagal'}
                  </span>
                  <span className="text-slate-400">{formatDateTime(log.created_at)}</span>
                </div>
              </div>
              <div className="text-slate-600 whitespace-pre-line">{log.message}</div>
              <div className="flex items-center justify-between mt-2">
                <span className="text-rose-600">{log.error_message}</span>
                {log.status !== 'sent' && (
                  <button
                    disabled={busy}
                    onClick={() => retryLog(log.id)}
                    className="px-2.5 py-1 rounded-lg bg-sky-600 text-white font-semibold cursor-pointer"
                  >
                    Kirim Ulang
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
