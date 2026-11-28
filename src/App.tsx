import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { api } from './lib/api';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { CashierPage } from './pages/CashierPage';
import { CustomersPage } from './pages/CustomersPage';
import { ReportsPage } from './pages/ReportsPage';
import { ServicesPage } from './pages/ServicesPage';
import { WhatsAppPage } from './pages/WhatsAppPage';
import { SettingsPage } from './pages/SettingsPage';
import { PublicReceiptPage } from './pages/PublicReceiptPage';
import type { User, WaStatusSnapshot } from './types';

function AuthenticatedApp() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [waStatus, setWaStatus] = useState<WaStatusSnapshot>({
    state: 'disconnected',
    qrDataUrl: null,
    phone: null,
    name: null,
    lastError: null,
  });

  useEffect(() => {
    api<{ user: User | null }>('/api/auth/me')
      .then((res) => {
        setUser(res.user);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!user) return;
    api<{ settings: Record<string, string> }>('/api/settings').then((res) =>
      setSettings(res.settings)
    );
    const es = new EventSource('/api/whatsapp/events');
    es.onmessage = (ev) => {
      try {
        setWaStatus(JSON.parse(ev.data) as WaStatusSnapshot);
      } catch {
        // ignore parse errors
      }
    };
    // Polling fallback in case reverse proxy (cPanel Passenger / Vercel rewrite) buffers SSE
    const pollId = window.setInterval(() => {
      api<WaStatusSnapshot>('/api/whatsapp/status')
        .then(setWaStatus)
        .catch(() => {
          // ignore transient poll errors
        });
    }, 3000);
    return () => {
      es.close();
      window.clearInterval(pollId);
    };
  }, [user]);

  async function handleLogout() {
    await api('/api/auth/logout', { method: 'POST' });
    setUser(null);
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Memuat aplikasi...
      </div>
    );
  }

  if (!user) {
    return <LoginPage onSuccess={setUser} />;
  }

  return (
    <Layout
      user={user}
      storeName={settings.store_name || 'BersihKilat Laundry'}
      waStatus={waStatus}
      onLogout={handleLogout}
    >
      <Routes>
        <Route path="/" element={<DashboardPage settings={settings} />} />
        <Route path="/kasir" element={<CashierPage />} />
        <Route path="/pelanggan" element={<CustomersPage />} />
        <Route path="/laporan" element={<ReportsPage />} />
        <Route path="/layanan" element={<ServicesPage />} />
        <Route path="/whatsapp" element={<WhatsAppPage user={user} waStatus={waStatus} />} />
        <Route
          path="/pengaturan"
          element={<SettingsPage user={user} onSettingsUpdated={setSettings} />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/nota/:kode" element={<PublicReceiptPage />} />
        <Route path="/*" element={<AuthenticatedApp />} />
      </Routes>
    </BrowserRouter>
  );
}
