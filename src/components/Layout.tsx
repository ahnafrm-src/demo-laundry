import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ClipboardList,
  PlusCircle,
  Users,
  BarChart3,
  Tag,
  MessageCircle,
  Settings,
  LogOut,
  Sparkles,
  Menu,
  X,
} from 'lucide-react';
import type { User, WaStatusSnapshot } from '../types';

interface LayoutProps {
  user: User;
  storeName: string;
  waStatus: WaStatusSnapshot;
  onLogout: () => void;
  children: ReactNode;
}

const NAV_ITEMS = [
  { to: '/', label: 'Pesanan', icon: ClipboardList },
  { to: '/kasir', label: 'Kasir Baru', icon: PlusCircle },
  { to: '/pelanggan', label: 'Pelanggan', icon: Users },
  { to: '/laporan', label: 'Laporan', icon: BarChart3 },
  { to: '/layanan', label: 'Layanan', icon: Tag },
  { to: '/whatsapp', label: 'WA Bot', icon: MessageCircle },
  { to: '/pengaturan', label: 'Pengaturan', icon: Settings },
];

export function Layout({ user, storeName, waStatus, onLogout, children }: LayoutProps) {
  const { pathname } = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const waConnected = waStatus.state === 'connected';
  const waPillClass = waConnected
    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
    : 'bg-amber-50 text-amber-700 border-amber-200';

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col bg-white border-r border-slate-200 sticky top-0 h-screen">
        <div className="p-5 border-b border-slate-100 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-sm">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-slate-900 truncate">{storeName}</div>
            <div className="text-xs text-slate-500 truncate">
              {user.name} • {user.role === 'owner' ? 'Owner' : 'Demo Client'}
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  active
                    ? 'bg-sky-50 text-sky-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
                {item.to === '/whatsapp' && (
                  <span
                    className={`ml-auto w-2 h-2 rounded-full ${
                      waConnected ? 'bg-emerald-500' : 'bg-amber-400'
                    }`}
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-100">
          <button
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-6">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 md:hidden">
            <div className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <span className="font-bold text-slate-900 truncate">{storeName}</span>
          </div>

          <div className="hidden md:block text-sm text-slate-500">
            Sistem Pencatatan Kasir & Notifikasi WhatsApp Otomatis
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/whatsapp"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${waPillClass}`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  waConnected ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
                }`}
              />
              {waConnected ? 'WA Terhubung' : 'WA Belum Scan'}
            </Link>
            <button
              onClick={() => setDrawerOpen(true)}
              className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Menu lainnya"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6 max-w-6xl w-full mx-auto">{children}</main>
      </div>

      {/* Mobile Drawer for Extra Pages */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex justify-end bg-slate-900/40">
          <div className="w-64 bg-white h-full p-4 flex flex-col shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <div className="font-bold text-slate-900">{storeName}</div>
                <div className="text-xs text-slate-500">{user.name}</div>
              </div>
              <button onClick={() => setDrawerOpen(false)} className="p-1.5 text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 py-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setDrawerOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                      pathname === item.to ? 'bg-sky-50 text-sky-700' : 'text-slate-700'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
            <button
              onClick={onLogout}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-rose-700 bg-rose-50"
            >
              <LogOut className="w-4 h-4" />
              Keluar
            </button>
          </div>
        </div>
      )}

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 grid grid-cols-5 px-1 py-1.5">
        {[
          { to: '/', label: 'Pesanan', icon: ClipboardList },
          { to: '/kasir', label: 'Kasir', icon: PlusCircle },
          { to: '/pelanggan', label: 'Pelanggan', icon: Users },
          { to: '/laporan', label: 'Laporan', icon: BarChart3 },
          { to: '/whatsapp', label: 'WA Bot', icon: MessageCircle },
        ].map((item) => {
          const Icon = item.icon;
          const active = pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`flex flex-col items-center justify-center py-1 rounded-lg text-[11px] font-medium ${
                active ? 'text-sky-600' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
