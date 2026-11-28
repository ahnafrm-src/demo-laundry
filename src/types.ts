export type OrderStatus = 'Diterima' | 'Dicuci' | 'Disetrika' | 'Siap Ambil' | 'Selesai';
export type PaymentStatus = 'Belum Lunas' | 'DP' | 'Lunas';

export const ORDER_STATUSES: OrderStatus[] = [
  'Diterima',
  'Dicuci',
  'Disetrika',
  'Siap Ambil',
  'Selesai',
];

export const NEXT_ORDER_STATUS: Record<OrderStatus, OrderStatus | null> = {
  Diterima: 'Dicuci',
  Dicuci: 'Disetrika',
  Disetrika: 'Siap Ambil',
  'Siap Ambil': 'Selesai',
  Selesai: null,
};

export const STATUS_BADGE_CLASS: Record<OrderStatus, string> = {
  Diterima: 'bg-slate-100 text-slate-700 border-slate-200',
  Dicuci: 'bg-sky-50 text-sky-700 border-sky-200',
  Disetrika: 'bg-amber-50 text-amber-700 border-amber-200',
  'Siap Ambil': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Selesai: 'bg-teal-600 text-white border-teal-600',
};

export const PAYMENT_BADGE_CLASS: Record<PaymentStatus, string> = {
  'Belum Lunas': 'bg-rose-50 text-rose-700 border-rose-200',
  DP: 'bg-amber-50 text-amber-700 border-amber-200',
  Lunas: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export interface User {
  id: number;
  username: string;
  name: string;
  role: 'owner' | 'demo' | 'kasir';
}

export interface WaWhitelistInfo {
  envNumbers: string[];
  dbNumbers: string[];
  combined: string[];
}

export interface Service {
  id: number;
  name: string;
  unit: 'kg' | 'pcs';
  price: number;
  estimated_hours: number;
  is_active: number;
}

export interface Customer {
  id: number;
  name: string;
  phone: string;
  address: string;
  notes: string;
  created_at: string;
  total_orders?: number;
  total_spend?: number;
}

export interface Order {
  id: number;
  code: string;
  customer_id: number;
  customer_name: string;
  customer_phone: string;
  customer_address?: string;
  status: OrderStatus;
  subtotal: number;
  discount_amount: number;
  delivery_fee: number;
  is_delivery: number;
  delivery_address: string;
  total: number;
  paid_amount: number;
  payment_status: PaymentStatus;
  payment_method: 'Tunai' | 'QRIS' | 'Transfer';
  notes: string;
  estimated_at: string;
  created_at: string;
  updated_at: string;
  last_wa_status?: 'sent' | 'failed' | 'queued' | null;
}

export interface OrderItem {
  id: number;
  order_id: number;
  service_id: number | null;
  service_name: string;
  unit: string;
  unit_price: number;
  quantity: number;
  subtotal: number;
}

export interface WaLog {
  id: number;
  order_id: number | null;
  order_code?: string | null;
  customer_name?: string | null;
  phone: string;
  trigger_type: string;
  message: string;
  status: 'sent' | 'failed' | 'queued';
  error_message: string;
  created_at: string;
}

export interface WaStatusSnapshot {
  state: 'disconnected' | 'connecting' | 'qr_ready' | 'connected';
  qrDataUrl: string | null;
  phone: string | null;
  name: string | null;
  lastError: string | null;
}

export interface ReportSummary {
  todayOrders: number;
  todayRevenue: number;
  monthRevenue: number;
  readyCount: number;
  totalReceivables: number;
  receivables: Array<{
    id: number;
    code: string;
    total: number;
    paid_amount: number;
    remaining: number;
    payment_status: PaymentStatus;
    status: OrderStatus;
    created_at: string;
    customer_name: string;
    customer_phone: string;
  }>;
  byPaymentMethod: Array<{ method: string; count: number; total: number }>;
}

export function formatRp(n: number): string {
  return `Rp ${Math.round(n).toLocaleString('id-ID')}`;
}

export function formatDateTime(isoLike: string): string {
  const d = new Date(isoLike.replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return isoLike;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}
