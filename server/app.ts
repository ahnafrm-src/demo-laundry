import express, { type Express, type Request } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import {
  ORDER_STATUSES,
  PUBLIC_SETTING_KEYS,
  type OrderStatus,
  type PaymentStatus,
  hashPassword,
  normalizePhone,
  seedDemoData,
  verifyPassword,
} from './db.js';
import {
  type AuthenticatedRequest,
  clearSessionCookie,
  getUserFromRequest,
  requireAuth,
  requireRole,
  setSessionCookie,
} from './auth.js';
import { createRateLimiter } from './rateLimit.js';
import {
  getWaWhitelist,
  renderWaTemplate,
  type WaSendResult,
  type WhatsAppManager,
} from './whatsapp.js';

export interface AppDeps {
  db: DatabaseSync;
  wa: WhatsAppManager;
}

const PUBLIC_SETTING_KEY_SET = new Set<string>(PUBLIC_SETTING_KEYS);

function getPublicSettingsMap(db: DatabaseSync): Record<string, string> {
  const rows = db.prepare('SELECT key, value FROM settings').all() as Array<{
    key: string;
    value: string;
  }>;
  return Object.fromEntries(
    rows.filter((r) => PUBLIC_SETTING_KEY_SET.has(r.key)).map((r) => [r.key, r.value])
  );
}

function getPublicBaseUrl(req: Request): string {
  if (process.env.PUBLIC_BASE_URL) {
    return process.env.PUBLIC_BASE_URL.replace(/\/$/, '');
  }
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http')
    .split(',')[0]
    .trim();
  const host = String(req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000')
    .split(',')[0]
    .trim();
  return `${proto}://${host}`;
}

function formatRupiah(amount: number): string {
  return Math.round(amount).toLocaleString('id-ID');
}

function formatDateTimeId(isoLike: string): string {
  const d = new Date(isoLike.replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return isoLike;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function parsePositiveId(raw: unknown): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function buildOrderMessage(
  db: DatabaseSync,
  orderId: number,
  trigger: 'order_created' | 'order_ready',
  baseUrl: string
): { phone: string; message: string } | null {
  const order = db
    .prepare(
      `SELECT o.id, o.code, o.total, o.payment_status, o.estimated_at,
              c.name as customer_name, c.phone as customer_phone
       FROM orders o
       JOIN customers c ON c.id = o.customer_id
       WHERE o.id = ?`
    )
    .get(orderId) as
    | {
        id: number;
        code: string;
        total: number;
        payment_status: string;
        estimated_at: string;
        customer_name: string;
        customer_phone: string;
      }
    | undefined;
  if (!order) return null;

  const settings = getPublicSettingsMap(db);
  const template =
    trigger === 'order_ready'
      ? settings.template_order_ready || ''
      : settings.template_order_created || '';

  const message = renderWaTemplate(template, {
    nama: order.customer_name,
    kode_nota: order.code,
    total: formatRupiah(order.total),
    status_bayar: order.payment_status,
    estimasi: formatDateTimeId(order.estimated_at),
    link_nota: `${baseUrl}/nota/${order.code}`,
    nama_laundry: settings.store_name || 'BersihKilat Laundry',
  });

  return { phone: order.customer_phone, message };
}

export function createApp({ db, wa }: AppDeps): Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  const loginLimiter = createRateLimiter({
    windowMs: 15 * 60_000,
    max: 10,
    keyPrefix: 'login',
    message: 'Terlalu banyak percobaan login. Silakan coba lagi dalam 15 menit.',
  });
  const publicReceiptLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 30,
    keyPrefix: 'public-receipt',
    message: 'Terlalu banyak permintaan nota publik. Silakan tunggu sebentar.',
  });
  const waSendLimiter = createRateLimiter({
    windowMs: 10 * 60_000,
    max: 15,
    keyPrefix: 'wa-send',
    message: 'Batas pengiriman pesan WhatsApp demo tercapai. Coba lagi beberapa menit lagi.',
  });
  const waConnectLimiter = createRateLimiter({
    windowMs: 10 * 60_000,
    max: 10,
    keyPrefix: 'wa-connect',
    message: 'Terlalu banyak permintaan koneksi WhatsApp. Tunggu sebentar.',
  });
  const orderCreateLimiter = createRateLimiter({
    windowMs: 10 * 60_000,
    max: 30,
    keyPrefix: 'order-create',
    message: 'Terlalu banyak order dibuat dalam waktu singkat. Coba lagi sebentar.',
  });

  // --- Auth ---
  app.get('/api/auth/me', (req, res) => {
    const user = getUserFromRequest(req);
    res.json({ user });
  });

  app.post('/api/auth/login', loginLimiter, (req, res) => {
    const { username, password } = req.body ?? {};
    if (typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Username dan password wajib diisi' });
      return;
    }
    const row = db
      .prepare('SELECT id, username, password_hash, name, role FROM users WHERE username = ?')
      .get(username.trim()) as
      | {
          id: number;
          username: string;
          password_hash: string;
          name: string;
          role: 'owner' | 'demo' | 'kasir';
        }
      | undefined;

    if (!row || !verifyPassword(password, row.password_hash)) {
      res.status(401).json({ error: 'Username atau password salah' });
      return;
    }
    const user = { id: row.id, username: row.username, name: row.name, role: row.role };
    setSessionCookie(req, res, user);
    res.json({ user });
  });

  app.post('/api/auth/logout', (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // --- Public Receipt / Tracking (PII masked/omitted) ---
  app.get('/api/public/receipt/:code', publicReceiptLimiter, (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    if (!code) {
      res.status(400).json({ error: 'Kode nota wajib diisi' });
      return;
    }
    const order = db
      .prepare(
        `SELECT o.id, o.code, o.status, o.subtotal, o.discount_amount, o.delivery_fee,
                o.is_delivery, '' as delivery_address, o.total, o.paid_amount,
                o.payment_status, o.payment_method, o.notes, o.estimated_at,
                o.created_at, o.updated_at, c.name as customer_name
         FROM orders o
         JOIN customers c ON c.id = o.customer_id
         WHERE UPPER(o.code) = ?`
      )
      .get(code) as Record<string, unknown> | undefined;

    if (!order) {
      res.status(404).json({ error: 'Nota tidak ditemukan' });
      return;
    }

    const items = db
      .prepare(
        'SELECT id, order_id, service_id, service_name, unit, unit_price, quantity, subtotal FROM order_items WHERE order_id = ?'
      )
      .all(order.id as number);
    const settings = getPublicSettingsMap(db);

    res.json({
      order,
      items,
      store: {
        name: settings.store_name,
        tagline: settings.store_tagline,
        phone: settings.store_phone,
        address: settings.store_address,
        hours: settings.store_hours,
      },
    });
  });

  // Protected routes below
  app.use('/api', requireAuth);

  app.post('/api/auth/change-password', requireRole('owner'), (req, res) => {
    const authUser = (req as AuthenticatedRequest).user;
    const targetRole = req.body?.targetRole === 'demo' ? 'demo' : 'owner';
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (newPassword.length < 8) {
      res.status(400).json({ error: 'Password baru minimal 8 karakter' });
      return;
    }

    if (targetRole === 'owner') {
      const ownerRow = db
        .prepare('SELECT id, password_hash FROM users WHERE id = ?')
        .get(authUser.id) as { id: number; password_hash: string } | undefined;
      if (!ownerRow || !verifyPassword(currentPassword, ownerRow.password_hash)) {
        res.status(401).json({ error: 'Password owner saat ini salah' });
        return;
      }
    }

    const targetRow = db
      .prepare('SELECT id FROM users WHERE role = ? LIMIT 1')
      .get(targetRole) as { id: number } | undefined;
    if (!targetRow) {
      res.status(404).json({ error: `Akun ${targetRole} tidak ditemukan` });
      return;
    }

    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
      hashPassword(newPassword),
      targetRow.id
    );
    res.json({ ok: true });
  });

  // --- Orders ---
  app.get('/api/orders', (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    const clauses: string[] = [];
    const params: (string | number)[] = [];
    if (status && status !== 'Semua') {
      clauses.push('o.status = ?');
      params.push(status);
    }
    if (q) {
      clauses.push('(o.code LIKE ? OR c.name LIKE ? OR c.phone LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const orders = db
      .prepare(
        `SELECT o.*, c.name as customer_name, c.phone as customer_phone,
                (SELECT status FROM wa_logs w WHERE w.order_id = o.id ORDER BY w.id DESC LIMIT 1) as last_wa_status
         FROM orders o
         JOIN customers c ON c.id = o.customer_id
         ${whereSql}
         ORDER BY o.id DESC`
      )
      .all(...params);

    res.json({ orders });
  });

  app.get('/api/orders/:id', (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID order tidak valid' });
      return;
    }
    const order = db
      .prepare(
        `SELECT o.*, c.name as customer_name, c.phone as customer_phone, c.address as customer_address
         FROM orders o
         JOIN customers c ON c.id = o.customer_id
         WHERE o.id = ?`
      )
      .get(id);
    if (!order) {
      res.status(404).json({ error: 'Order tidak ditemukan' });
      return;
    }
    const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(id);
    const waLogs = db
      .prepare('SELECT * FROM wa_logs WHERE order_id = ? ORDER BY id DESC')
      .all(id);
    res.json({ order, items, waLogs });
  });

  app.post('/api/orders', orderCreateLimiter, async (req, res) => {
    const body = req.body ?? {};
    const itemsInput = Array.isArray(body.items) ? body.items : [];
    if (itemsInput.length === 0) {
      res.status(400).json({ error: 'Pilih minimal 1 layanan cucian' });
      return;
    }

    let customerId = parsePositiveId(body.customerId) ?? 0;
    if (customerId) {
      const exists = db.prepare('SELECT id FROM customers WHERE id = ?').get(customerId);
      if (!exists) {
        res.status(400).json({ error: 'Pelanggan tidak ditemukan' });
        return;
      }
    } else {
      const custName = String(body.customerName || '').trim();
      const custPhone = normalizePhone(String(body.customerPhone || ''));
      const custAddress = String(body.customerAddress || '').trim();
      if (!custName || !custPhone) {
        res.status(400).json({ error: 'Nama dan nomor WhatsApp pelanggan wajib diisi' });
        return;
      }
      const existingCust = db
        .prepare('SELECT id FROM customers WHERE phone = ?')
        .get(custPhone) as { id: number } | undefined;
      if (existingCust) {
        customerId = existingCust.id;
      } else {
        customerId = Number(
          db
            .prepare('INSERT INTO customers (name, phone, address) VALUES (?, ?, ?)')
            .run(custName, custPhone, custAddress).lastInsertRowid
        );
      }
    }

    const resolvedItems: Array<{
      serviceId: number;
      name: string;
      unit: string;
      price: number;
      quantity: number;
      subtotal: number;
    }> = [];
    let maxHours = 24;

    for (const rawItem of itemsInput) {
      const serviceId = parsePositiveId(rawItem?.serviceId);
      const quantity = Number(rawItem?.quantity);
      if (!serviceId || !Number.isFinite(quantity) || quantity <= 0 || quantity > 10000) {
        res.status(400).json({ error: 'Item layanan dan jumlah harus valid (> 0)' });
        return;
      }
      const svc = db
        .prepare(
          'SELECT id, name, unit, price, estimated_hours FROM services WHERE id = ? AND is_active = 1'
        )
        .get(serviceId) as
        | { id: number; name: string; unit: string; price: number; estimated_hours: number }
        | undefined;
      if (!svc) {
        res.status(400).json({ error: `Layanan ID ${serviceId} tidak ditemukan atau nonaktif` });
        return;
      }
      if (svc.estimated_hours > maxHours) maxHours = svc.estimated_hours;
      resolvedItems.push({
        serviceId: svc.id,
        name: svc.name,
        unit: svc.unit,
        price: svc.price,
        quantity,
        subtotal: Math.round(svc.price * quantity),
      });
    }

    const subtotal = resolvedItems.reduce((sum, it) => sum + it.subtotal, 0);

    const rawDiscount = body.discountAmount === undefined ? 0 : Number(body.discountAmount);
    if (!Number.isFinite(rawDiscount) || rawDiscount < 0) {
      res.status(400).json({ error: 'Nominal diskon tidak valid' });
      return;
    }
    const discountAmount = Math.round(rawDiscount);
    if (discountAmount > subtotal) {
      res.status(400).json({ error: 'Diskon tidak boleh melebihi subtotal' });
      return;
    }

    const isDelivery = body.isDelivery ? 1 : 0;
    const rawDeliveryFee =
      !isDelivery || body.deliveryFee === undefined ? 0 : Number(body.deliveryFee);
    if (!Number.isFinite(rawDeliveryFee) || rawDeliveryFee < 0) {
      res.status(400).json({ error: 'Ongkos antar-jemput tidak valid' });
      return;
    }
    const deliveryFee = isDelivery ? Math.round(rawDeliveryFee) : 0;
    const deliveryAddress = isDelivery ? String(body.deliveryAddress || '').trim() : '';
    const total = Math.max(0, subtotal - discountAmount + deliveryFee);

    let paymentStatus: PaymentStatus = ['Belum Lunas', 'DP', 'Lunas'].includes(body.paymentStatus)
      ? body.paymentStatus
      : 'Belum Lunas';

    const rawPaid = body.paidAmount === undefined ? 0 : Number(body.paidAmount);
    if (!Number.isFinite(rawPaid) || rawPaid < 0) {
      res.status(400).json({ error: 'Nominal pembayaran tidak valid' });
      return;
    }
    let paidAmount = Math.round(rawPaid);
    if (paymentStatus === 'Lunas') {
      paidAmount = total;
    } else if (paymentStatus === 'Belum Lunas') {
      paidAmount = 0;
    } else {
      if (paidAmount >= total) {
        paidAmount = total;
        paymentStatus = 'Lunas';
      } else if (paidAmount <= 0) {
        paidAmount = 0;
        paymentStatus = 'Belum Lunas';
      }
    }

    const paymentMethod = ['Tunai', 'QRIS', 'Transfer'].includes(body.paymentMethod)
      ? body.paymentMethod
      : 'Tunai';
    const notes = String(body.notes || '').trim();
    const rawEstHours = body.estimatedHours === undefined ? maxHours : Number(body.estimatedHours);
    const estimatedHours =
      Number.isFinite(rawEstHours) && rawEstHours > 0 ? rawEstHours : maxHours;
    const estimatedAt = new Date(Date.now() + estimatedHours * 3600_000)
      .toISOString()
      .slice(0, 19)
      .replace('T', ' ');

    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, '0');

    let orderId = 0;
    let orderCode = '';
    db.exec('BEGIN');
    try {
      const nextRow = db.prepare('SELECT COALESCE(MAX(id), 0) + 1 as n FROM orders').get() as {
        n: number;
      };
      orderCode = `BK-${yy}${mm}-${String(nextRow.n).padStart(3, '0')}`;
      orderId = Number(
        db
          .prepare(
            `INSERT INTO orders (
              code, customer_id, status, subtotal, discount_amount, delivery_fee,
              is_delivery, delivery_address, total, paid_amount, payment_status,
              payment_method, notes, estimated_at
            ) VALUES (?, ?, 'Diterima', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            orderCode,
            customerId,
            subtotal,
            discountAmount,
            deliveryFee,
            isDelivery,
            deliveryAddress,
            total,
            paidAmount,
            paymentStatus,
            paymentMethod,
            notes,
            estimatedAt
          ).lastInsertRowid
      );

      const insertItem = db.prepare(`
        INSERT INTO order_items (order_id, service_id, service_name, unit, unit_price, quantity, subtotal)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      for (const it of resolvedItems) {
        insertItem.run(orderId, it.serviceId, it.name, it.unit, it.price, it.quantity, it.subtotal);
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    let waResult: WaSendResult | null = null;
    const msgPayload = buildOrderMessage(db, orderId, 'order_created', getPublicBaseUrl(req));
    if (msgPayload) {
      waResult = await wa.sendAndLog(orderId, msgPayload.phone, 'order_created', msgPayload.message);
    }

    const created = db
      .prepare(
        `SELECT o.*, c.name as customer_name, c.phone as customer_phone
         FROM orders o JOIN customers c ON c.id = o.customer_id WHERE o.id = ?`
      )
      .get(orderId);
    res.status(201).json({ order: created, waResult });
  });

  app.patch('/api/orders/:id/status', async (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID order tidak valid' });
      return;
    }
    const nextStatus = req.body?.status as OrderStatus;
    if (!ORDER_STATUSES.includes(nextStatus)) {
      res.status(400).json({ error: 'Status cucian tidak valid' });
      return;
    }

    const existing = db.prepare('SELECT id, status FROM orders WHERE id = ?').get(id) as
      | { id: number; status: OrderStatus }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Order tidak ditemukan' });
      return;
    }

    db.prepare(
      "UPDATE orders SET status = ?, updated_at = datetime('now', 'localtime') WHERE id = ?"
    ).run(nextStatus, id);

    let waResult: WaSendResult | null = null;
    if (nextStatus === 'Siap Ambil' && existing.status !== 'Siap Ambil') {
      const msgPayload = buildOrderMessage(db, id, 'order_ready', getPublicBaseUrl(req));
      if (msgPayload) {
        waResult = await wa.sendAndLog(id, msgPayload.phone, 'order_ready', msgPayload.message);
      }
    }

    const updated = db
      .prepare(
        `SELECT o.*, c.name as customer_name, c.phone as customer_phone
         FROM orders o JOIN customers c ON c.id = o.customer_id WHERE o.id = ?`
      )
      .get(id);
    res.json({ order: updated, waResult });
  });

  app.patch('/api/orders/:id/payment', (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID order tidak valid' });
      return;
    }
    const existing = db.prepare('SELECT id, total FROM orders WHERE id = ?').get(id) as
      | { id: number; total: number }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Order tidak ditemukan' });
      return;
    }

    const paymentMethod = ['Tunai', 'QRIS', 'Transfer'].includes(req.body?.paymentMethod)
      ? req.body.paymentMethod
      : 'Tunai';
    const rawPaid =
      req.body?.paidAmount === undefined ? existing.total : Number(req.body.paidAmount);
    if (!Number.isFinite(rawPaid) || rawPaid < 0) {
      res.status(400).json({ error: 'Nominal pembayaran tidak valid' });
      return;
    }
    let paidAmount = Math.round(rawPaid);
    let paymentStatus: PaymentStatus = 'DP';
    if (paidAmount >= existing.total) {
      paidAmount = existing.total;
      paymentStatus = 'Lunas';
    } else if (paidAmount <= 0) {
      paidAmount = 0;
      paymentStatus = 'Belum Lunas';
    }

    db.prepare(
      `UPDATE orders
       SET paid_amount = ?, payment_status = ?, payment_method = ?, updated_at = datetime('now', 'localtime')
       WHERE id = ?`
    ).run(paidAmount, paymentStatus, paymentMethod, id);

    const updated = db
      .prepare(
        `SELECT o.*, c.name as customer_name, c.phone as customer_phone
         FROM orders o JOIN customers c ON c.id = o.customer_id WHERE o.id = ?`
      )
      .get(id);
    res.json({ order: updated });
  });

  app.post('/api/orders/:id/resend-wa', waSendLimiter, async (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID order tidak valid' });
      return;
    }
    const order = db.prepare('SELECT id, status FROM orders WHERE id = ?').get(id) as
      | { id: number; status: OrderStatus }
      | undefined;
    if (!order) {
      res.status(404).json({ error: 'Order tidak ditemukan' });
      return;
    }
    const trigger =
      order.status === 'Siap Ambil' || order.status === 'Selesai' ? 'order_ready' : 'order_created';
    const payload = buildOrderMessage(db, id, trigger, getPublicBaseUrl(req));
    if (!payload) {
      res.status(404).json({ error: 'Pelanggan tidak ditemukan' });
      return;
    }
    const waResult = await wa.sendAndLog(id, payload.phone, trigger, payload.message);
    res.json({ waResult });
  });

  // --- Customers ---
  app.get('/api/customers', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const like = `%${q}%`;
    const customers = db
      .prepare(
        `SELECT c.*,
                COUNT(o.id) as total_orders,
                COALESCE(SUM(o.total), 0) as total_spend
         FROM customers c
         LEFT JOIN orders o ON o.customer_id = c.id
         ${q ? 'WHERE c.name LIKE ? OR c.phone LIKE ?' : ''}
         GROUP BY c.id
         ORDER BY c.id DESC`
      )
      .all(...(q ? [like, like] : []));
    res.json({ customers });
  });

  app.post('/api/customers', (req, res) => {
    const name = String(req.body?.name || '').trim();
    const phone = normalizePhone(String(req.body?.phone || ''));
    const address = String(req.body?.address || '').trim();
    const notes = String(req.body?.notes || '').trim();
    if (!name || !phone) {
      res.status(400).json({ error: 'Nama dan nomor WhatsApp wajib diisi' });
      return;
    }
    const id = Number(
      db
        .prepare('INSERT INTO customers (name, phone, address, notes) VALUES (?, ?, ?, ?)')
        .run(name, phone, address, notes).lastInsertRowid
    );
    const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(id);
    res.status(201).json({ customer });
  });

  app.patch('/api/customers/:id', (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID pelanggan tidak valid' });
      return;
    }
    const name = String(req.body?.name || '').trim();
    const phone = normalizePhone(String(req.body?.phone || ''));
    const address = String(req.body?.address || '').trim();
    const notes = String(req.body?.notes || '').trim();
    if (!name || !phone) {
      res.status(400).json({ error: 'Nama dan nomor WhatsApp wajib diisi' });
      return;
    }
    db.prepare('UPDATE customers SET name = ?, phone = ?, address = ?, notes = ? WHERE id = ?').run(
      name,
      phone,
      address,
      notes,
      id
    );
    const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(id);
    res.json({ customer });
  });

  // --- Services ---
  app.get('/api/services', (_req, res) => {
    const services = db.prepare('SELECT * FROM services ORDER BY is_active DESC, id ASC').all();
    res.json({ services });
  });

  app.post('/api/services', (req, res) => {
    const name = String(req.body?.name || '').trim();
    const unit = req.body?.unit === 'pcs' ? 'pcs' : 'kg';
    const rawPrice = Number(req.body?.price);
    const rawHours = req.body?.estimatedHours === undefined ? 24 : Number(req.body.estimatedHours);
    if (!name || !Number.isFinite(rawPrice) || rawPrice <= 0) {
      res.status(400).json({ error: 'Nama layanan dan harga valid wajib diisi' });
      return;
    }
    const price = Math.round(rawPrice);
    const estimatedHours = Number.isFinite(rawHours) && rawHours >= 1 ? Math.round(rawHours) : 24;
    const id = Number(
      db
        .prepare(
          'INSERT INTO services (name, unit, price, estimated_hours, is_active) VALUES (?, ?, ?, ?, 1)'
        )
        .run(name, unit, price, estimatedHours).lastInsertRowid
    );
    const service = db.prepare('SELECT * FROM services WHERE id = ?').get(id);
    res.status(201).json({ service });
  });

  app.patch('/api/services/:id', (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID layanan tidak valid' });
      return;
    }
    const existing = db.prepare('SELECT * FROM services WHERE id = ?').get(id) as
      | { id: number; name: string; unit: string; price: number; estimated_hours: number; is_active: number }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Layanan tidak ditemukan' });
      return;
    }
    const name = String(req.body?.name ?? existing.name).trim();
    const unit = req.body?.unit === 'pcs' || req.body?.unit === 'kg' ? req.body.unit : existing.unit;
    const rawPrice = Number(req.body?.price ?? existing.price);
    const rawHours = Number(req.body?.estimatedHours ?? existing.estimated_hours);
    if (!name || !Number.isFinite(rawPrice) || rawPrice <= 0) {
      res.status(400).json({ error: 'Nama layanan dan harga valid wajib diisi' });
      return;
    }
    const price = Math.round(rawPrice);
    const estimatedHours =
      Number.isFinite(rawHours) && rawHours >= 1 ? Math.round(rawHours) : existing.estimated_hours;
    const isActive = req.body?.isActive === undefined ? existing.is_active : req.body.isActive ? 1 : 0;
    db.prepare(
      'UPDATE services SET name = ?, unit = ?, price = ?, estimated_hours = ?, is_active = ? WHERE id = ?'
    ).run(name, unit, price, estimatedHours, isActive, id);
    const service = db.prepare('SELECT * FROM services WHERE id = ?').get(id);
    res.json({ service });
  });

  app.delete('/api/services/:id', (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID layanan tidak valid' });
      return;
    }
    db.prepare('UPDATE services SET is_active = 0 WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  // --- Reports ---
  app.get('/api/reports/summary', (_req, res) => {
    const todayOrders = db
      .prepare("SELECT COUNT(*) as count FROM orders WHERE date(created_at) = date('now', 'localtime')")
      .get() as { count: number };
    const todayRevenue = db
      .prepare(
        "SELECT COALESCE(SUM(paid_amount), 0) as total FROM orders WHERE date(created_at) = date('now', 'localtime')"
      )
      .get() as { total: number };
    const monthRevenue = db
      .prepare(
        "SELECT COALESCE(SUM(paid_amount), 0) as total FROM orders WHERE strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now', 'localtime')"
      )
      .get() as { total: number };
    const readyCount = db
      .prepare("SELECT COUNT(*) as count FROM orders WHERE status = 'Siap Ambil'")
      .get() as { count: number };
    const receivables = db
      .prepare(
        `SELECT o.id, o.code, o.total, o.paid_amount, (o.total - o.paid_amount) as remaining,
                o.payment_status, o.status, o.created_at, c.name as customer_name, c.phone as customer_phone
         FROM orders o
         JOIN customers c ON c.id = o.customer_id
         WHERE o.payment_status != 'Lunas' AND o.total > o.paid_amount
         ORDER BY o.id DESC`
      )
      .all() as Array<{ remaining: number }>;
    const byPaymentMethod = db
      .prepare(
        `SELECT payment_method as method, COUNT(*) as count, COALESCE(SUM(paid_amount), 0) as total
         FROM orders
         WHERE paid_amount > 0
         GROUP BY payment_method`
      )
      .all();

    const totalReceivables = receivables.reduce((sum, r) => sum + Number(r.remaining || 0), 0);

    res.json({
      todayOrders: todayOrders.count,
      todayRevenue: todayRevenue.total,
      monthRevenue: monthRevenue.total,
      readyCount: readyCount.count,
      totalReceivables,
      receivables,
      byPaymentMethod,
    });
  });

  // --- Settings & Owner-Only Demo Reset ---
  app.get('/api/settings', (_req, res) => {
    res.json({ settings: getPublicSettingsMap(db) });
  });

  app.patch('/api/settings', (req, res) => {
    const updates = req.body?.settings;
    if (!updates || typeof updates !== 'object') {
      res.status(400).json({ error: 'Format pengaturan tidak valid' });
      return;
    }
    const upsert = db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    );
    for (const [k, v] of Object.entries(updates)) {
      if (PUBLIC_SETTING_KEY_SET.has(k) && typeof v === 'string') {
        upsert.run(k, v);
      }
    }
    res.json({ settings: getPublicSettingsMap(db) });
  });

  app.post('/api/demo/reset', requireRole('owner'), (_req, res) => {
    seedDemoData(db, { preserveUsersAndWhitelist: true });
    res.json({ ok: true });
  });

  // --- WhatsApp Bot ---
  app.get('/api/whatsapp/status', (_req, res) => {
    res.json(wa.getStatus());
  });

  app.get('/api/whatsapp/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const send = (snapshot: unknown) => {
      res.write(`data: ${JSON.stringify(snapshot)}\n\n`);
    };
    send(wa.getStatus());

    const onStatus = (snapshot: unknown) => send(snapshot);
    wa.on('status', onStatus);
    req.on('close', () => {
      wa.off('status', onStatus);
    });
  });

  app.post('/api/whatsapp/connect', requireRole('owner'), waConnectLimiter, async (_req, res) => {
    await wa.connect();
    res.json(wa.getStatus());
  });

  app.post('/api/whatsapp/disconnect', requireRole('owner'), async (_req, res) => {
    await wa.disconnect();
    res.json(wa.getStatus());
  });

  app.post('/api/whatsapp/logout', requireRole('owner'), async (_req, res) => {
    await wa.logout();
    res.json(wa.getStatus());
  });

  app.get('/api/whatsapp/whitelist', requireRole('owner'), (_req, res) => {
    res.json(getWaWhitelist(db));
  });

  app.put('/api/whatsapp/whitelist', requireRole('owner'), (req, res) => {
    const rawList = Array.isArray(req.body?.phones)
      ? req.body.phones.map(String)
      : typeof req.body?.text === 'string'
        ? req.body.text.split(/[\s,;]+/)
        : null;

    if (!rawList) {
      res.status(400).json({ error: 'Format whitelist tidak valid' });
      return;
    }

    const normalized = Array.from(
      new Set(
        rawList
          .map((p: string) => normalizePhone(p.trim()))
          .filter((p: string) => p.length >= 8)
      )
    );

    db.prepare(
      "INSERT INTO settings (key, value) VALUES ('wa_whitelist', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
    ).run(normalized.join(','));

    res.json(getWaWhitelist(db));
  });

  app.post('/api/whatsapp/test', waSendLimiter, async (req, res) => {
    const phone = String(req.body?.phone || '').trim();
    const message = String(
      req.body?.message || 'Tes notifikasi otomatis dari BersihKilat Laundry!'
    ).trim();
    const result = await wa.sendAndLog(null, phone, 'manual_test', message);
    res.json({ result });
  });

  app.get('/api/whatsapp/logs', (_req, res) => {
    const logs = db
      .prepare(
        `SELECT w.*, o.code as order_code, c.name as customer_name
         FROM wa_logs w
         LEFT JOIN orders o ON o.id = w.order_id
         LEFT JOIN customers c ON c.id = o.customer_id
         ORDER BY w.id DESC
         LIMIT 100`
      )
      .all();
    res.json({ logs });
  });

  app.post('/api/whatsapp/logs/:id/retry', waSendLimiter, async (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID log tidak valid' });
      return;
    }
    const result = await wa.retryLog(id);
    if (!result) {
      res.status(404).json({ error: 'Log WA tidak ditemukan' });
      return;
    }
    res.json({ result });
  });

  return app;
}
