import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type { UserRole } from './auth.js';

export type OrderStatus = 'Diterima' | 'Dicuci' | 'Disetrika' | 'Siap Ambil' | 'Selesai';
export type PaymentStatus = 'Belum Lunas' | 'DP' | 'Lunas';

export const ORDER_STATUSES: OrderStatus[] = [
  'Diterima',
  'Dicuci',
  'Disetrika',
  'Siap Ambil',
  'Selesai',
];

export const PUBLIC_SETTING_KEYS = [
  'store_name',
  'store_tagline',
  'store_phone',
  'store_address',
  'store_hours',
  'template_order_created',
  'template_order_ready',
] as const;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

function envSignature(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function getAccountCredentialsFromEnv(): {
  ownerUsername: string;
  ownerPassword: string;
  ownerFromEnv: boolean;
  demoUsername: string;
  demoPassword: string;
  demoFromEnv: boolean;
} {
  const isProd = process.env.NODE_ENV === 'production';
  const ownerUsername = (process.env.OWNER_USERNAME || 'owner').trim();
  const demoUsername = (process.env.DEMO_USERNAME || 'demo').trim();
  const envOwnerPassword = process.env.OWNER_PASSWORD || '';
  const envDemoPassword = process.env.DEMO_PASSWORD || '';

  if (isProd) {
    if (envOwnerPassword.length < 8) {
      throw new Error('OWNER_PASSWORD wajib diset minimal 8 karakter saat NODE_ENV=production');
    }
    if (envDemoPassword.length < 8) {
      throw new Error('DEMO_PASSWORD wajib diset minimal 8 karakter saat NODE_ENV=production');
    }
    if (ownerUsername === demoUsername) {
      throw new Error('OWNER_USERNAME dan DEMO_USERNAME tidak boleh sama');
    }
  }

  return {
    ownerUsername,
    ownerPassword: envOwnerPassword || 'dev-owner-local-only',
    ownerFromEnv: Boolean(envOwnerPassword),
    demoUsername,
    demoPassword: envDemoPassword || 'dev-demo-local-only',
    demoFromEnv: Boolean(envDemoPassword),
  };
}

function migrateUsersRoleConstraint(db: DatabaseSync): void {
  const row = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'")
    .get() as { sql?: string } | undefined;
  if (!row?.sql || row.sql.includes("'demo'")) return;

  db.exec(`
    PRAGMA foreign_keys = OFF;
    BEGIN;
    CREATE TABLE users_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('owner', 'demo', 'kasir'))
    );
    INSERT INTO users_new (id, username, password_hash, name, role)
    SELECT id, username, password_hash, name, role FROM users;
    DROP TABLE users;
    ALTER TABLE users_new RENAME TO users;
    COMMIT;
    PRAGMA foreign_keys = ON;
  `);
}

function upsertManagedAccount(
  db: DatabaseSync,
  role: UserRole,
  username: string,
  displayName: string,
  password: string,
  fromEnv: boolean,
  sigSettingKey: string
): void {
  const existing = db
    .prepare('SELECT id, username, password_hash FROM users WHERE role = ? LIMIT 1')
    .get(role) as { id: number; username: string; password_hash: string } | undefined;

  const sigRow = db
    .prepare('SELECT value FROM settings WHERE key = ?')
    .get(sigSettingKey) as { value: string } | undefined;
  const currentSig = fromEnv ? envSignature(`${username}:${password}`) : '';

  if (!existing) {
    db.prepare('INSERT INTO users (username, password_hash, name, role) VALUES (?, ?, ?, ?)').run(
      username,
      hashPassword(password),
      displayName,
      role
    );
    if (fromEnv) {
      db.prepare(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
      ).run(sigSettingKey, currentSig);
    }
    return;
  }

  // Only overwrite password from .env when .env value itself changed since last sync,
  // or when the existing account still uses a legacy weak demo password.
  const hasLegacyWeakPassword =
    verifyPassword('demo1234', existing.password_hash) ||
    verifyPassword('kasir1234', existing.password_hash);

  if (fromEnv && (sigRow?.value !== currentSig || hasLegacyWeakPassword)) {
    db.prepare('UPDATE users SET username = ?, password_hash = ?, name = ? WHERE id = ?').run(
      username,
      hashPassword(password),
      displayName,
      existing.id
    );
    db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    ).run(sigSettingKey, currentSig);
  }
}

export function syncAccountsFromEnv(db: DatabaseSync): void {
  const creds = getAccountCredentialsFromEnv();

  // Remove old insecure seeded 'kasir' account if present so it cannot be abused in production
  const legacyKasir = db
    .prepare("SELECT id, password_hash FROM users WHERE username = 'kasir' AND role = 'kasir'")
    .get() as { id: number; password_hash: string } | undefined;
  if (legacyKasir && verifyPassword('kasir1234', legacyKasir.password_hash)) {
    db.prepare('DELETE FROM users WHERE id = ?').run(legacyKasir.id);
  }

  upsertManagedAccount(
    db,
    'owner',
    creds.ownerUsername,
    'Owner Laundry',
    creds.ownerPassword,
    creds.ownerFromEnv,
    '_env_owner_sig'
  );
  upsertManagedAccount(
    db,
    'demo',
    creds.demoUsername,
    'Akun Demo Client',
    creds.demoPassword,
    creds.demoFromEnv,
    '_env_demo_sig'
  );
}

export function createDatabase(dbPath?: string): DatabaseSync {
  const target = dbPath ?? process.env.LAUNDRY_DB_PATH ?? path.join(process.cwd(), 'data', 'laundry.db');
  if (target !== ':memory:') {
    fs.mkdirSync(path.dirname(target), { recursive: true });
  }
  const db = new DatabaseSync(target);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('owner', 'demo', 'kasir'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      unit TEXT NOT NULL CHECK(unit IN ('kg', 'pcs')),
      price INTEGER NOT NULL,
      estimated_hours INTEGER NOT NULL DEFAULT 24,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      address TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      customer_id INTEGER NOT NULL REFERENCES customers(id),
      status TEXT NOT NULL CHECK(status IN ('Diterima', 'Dicuci', 'Disetrika', 'Siap Ambil', 'Selesai')),
      subtotal INTEGER NOT NULL,
      discount_amount INTEGER NOT NULL DEFAULT 0,
      delivery_fee INTEGER NOT NULL DEFAULT 0,
      is_delivery INTEGER NOT NULL DEFAULT 0,
      delivery_address TEXT NOT NULL DEFAULT '',
      total INTEGER NOT NULL,
      paid_amount INTEGER NOT NULL DEFAULT 0,
      payment_status TEXT NOT NULL CHECK(payment_status IN ('Belum Lunas', 'DP', 'Lunas')),
      payment_method TEXT NOT NULL CHECK(payment_method IN ('Tunai', 'QRIS', 'Transfer')),
      notes TEXT NOT NULL DEFAULT '',
      estimated_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      service_id INTEGER REFERENCES services(id) ON DELETE SET NULL,
      service_name TEXT NOT NULL,
      unit TEXT NOT NULL,
      unit_price INTEGER NOT NULL,
      quantity REAL NOT NULL,
      subtotal INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS wa_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
      phone TEXT NOT NULL,
      trigger_type TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('sent', 'failed', 'queued')),
      error_message TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );
  `);

  migrateUsersRoleConstraint(db);

  const orderCount = db.prepare('SELECT COUNT(*) as count FROM orders').get() as { count: number };
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  if (userCount.count === 0 && orderCount.count === 0) {
    seedDemoData(db, { preserveUsersAndWhitelist: false });
  }
  syncAccountsFromEnv(db);
  return db;
}

const DEFAULT_SETTINGS: Record<string, string> = {
  store_name: 'BersihKilat Laundry',
  store_tagline: 'Cepat, Wangi, Rapi & Notifikasi WA Otomatis',
  store_phone: '6281234567890',
  store_address: 'Jl. Merdeka No. 45, Bandung',
  store_hours: '07.00 - 21.00 WIB',
  template_order_created:
    'Halo *{nama}* 👋\nTerima kasih sudah laundry di *{nama_laundry}*!\n\nNo. Nota: *{kode_nota}*\nTotal: *Rp {total}*\nStatus Bayar: *{status_bayar}*\nEstimasi Selesai: {estimasi}\n\nPantau status cucian & lihat nota digital:\n{link_nota}',
  template_order_ready:
    'Halo *{nama}* ✨\nKabar baik! Cucian Anda (*{kode_nota}*) di *{nama_laundry}* sudah *SIAP AMBIL*.\n\nTotal Tagihan: *Rp {total}*\nStatus Bayar: *{status_bayar}*\n\nLihat rincian nota:\n{link_nota}\n\nTerima kasih sudah mempercayakan cucian Anda kepada kami! 🙏',
};

export interface SeedOptions {
  preserveUsersAndWhitelist?: boolean;
}

export function seedDemoData(db: DatabaseSync, options: SeedOptions = {}): void {
  const preserveInfra = options.preserveUsersAndWhitelist ?? true;

  db.exec('BEGIN');
  try {
    db.exec(`
      DELETE FROM wa_logs;
      DELETE FROM order_items;
      DELETE FROM orders;
      DELETE FROM customers;
      DELETE FROM services;
    `);

    if (preserveInfra) {
      db.exec(`
        DELETE FROM settings
        WHERE key NOT IN ('wa_whitelist', '_env_owner_sig', '_env_demo_sig');
      `);
    } else {
      db.exec(`
        DELETE FROM settings;
        DELETE FROM users;
      `);
    }

    const insertSetting = db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    );
    for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
      insertSetting.run(k, v);
    }

    const insertService = db.prepare(
      'INSERT INTO services (name, unit, price, estimated_hours, is_active) VALUES (?, ?, ?, ?, 1)'
    );
    const serviceIds = [
      insertService.run('Cuci Komplit (Cuci + Setrika)', 'kg', 7000, 48).lastInsertRowid,
      insertService.run('Cuci Express 6 Jam', 'kg', 14000, 6).lastInsertRowid,
      insertService.run('Cuci Kering Lipat', 'kg', 5000, 24).lastInsertRowid,
      insertService.run('Setrika Uap Saja', 'kg', 5000, 24).lastInsertRowid,
      insertService.run('Bedcover Besar', 'pcs', 25000, 48).lastInsertRowid,
      insertService.run('Selimut / Sprei', 'pcs', 15000, 48).lastInsertRowid,
      insertService.run('Cuci Sepatu', 'pcs', 30000, 72).lastInsertRowid,
    ].map(Number);

    const insertCustomer = db.prepare(
      'INSERT INTO customers (name, phone, address, notes) VALUES (?, ?, ?, ?)'
    );
    const customerIds = [
      insertCustomer.run('Ibu Nisa', '6281234001101', 'Jl. Anggrek No. 12', 'Suka parfum Sakura').lastInsertRowid,
      insertCustomer.run('Mas Dimas', '6281234002202', 'Kost Melati Kamar 4', '').lastInsertRowid,
      insertCustomer.run('Mba Tari', '6281234003303', 'Komplek Griya Indah B3', 'Pisah baju putih').lastInsertRowid,
      insertCustomer.run('Pak Budi', '6281234004404', 'Jl. Kenanga No. 8', '').lastInsertRowid,
      insertCustomer.run('Kak Aurel', '6281234005505', 'Apartemen Sky Lt. 7', 'Antar sore').lastInsertRowid,
    ].map(Number);

    const now = Date.now();
    const fmtIso = (offsetHours: number) =>
      new Date(now + offsetHours * 3600_000).toISOString().slice(0, 19).replace('T', ' ');

    const demoOrders = [
      {
        code: 'BK-2611-001',
        customerId: customerIds[0],
        status: 'Siap Ambil',
        items: [
          { idx: 0, name: 'Cuci Komplit (Cuci + Setrika)', unit: 'kg', price: 7000, qty: 4.5 },
          { idx: 4, name: 'Bedcover Besar', unit: 'pcs', price: 25000, qty: 1 },
        ],
        discount: 5000,
        isDelivery: 0,
        deliveryFee: 0,
        deliveryAddress: '',
        paidAmount: 0,
        paymentStatus: 'Belum Lunas',
        paymentMethod: 'Tunai',
        notes: 'Parfum Sakura, lipat rapi',
        createdOffset: -20,
        estOffset: 2,
      },
      {
        code: 'BK-2611-002',
        customerId: customerIds[1],
        status: 'Dicuci',
        items: [{ idx: 1, name: 'Cuci Express 6 Jam', unit: 'kg', price: 14000, qty: 3 }],
        discount: 0,
        isDelivery: 1,
        deliveryFee: 5000,
        deliveryAddress: 'Kost Melati Kamar 4',
        paidAmount: 47000,
        paymentStatus: 'Lunas',
        paymentMethod: 'QRIS',
        notes: 'Butuh dipakai malam ini',
        createdOffset: -2,
        estOffset: 4,
      },
      {
        code: 'BK-2611-003',
        customerId: customerIds[2],
        status: 'Disetrika',
        items: [{ idx: 0, name: 'Cuci Komplit (Cuci + Setrika)', unit: 'kg', price: 7000, qty: 6 }],
        discount: 0,
        isDelivery: 0,
        deliveryFee: 0,
        deliveryAddress: '',
        paidAmount: 20000,
        paymentStatus: 'DP',
        paymentMethod: 'Transfer',
        notes: 'Baju kerja digantung',
        createdOffset: -14,
        estOffset: 10,
      },
      {
        code: 'BK-2611-004',
        customerId: customerIds[3],
        status: 'Diterima',
        items: [{ idx: 6, name: 'Cuci Sepatu', unit: 'pcs', price: 30000, qty: 2 }],
        discount: 0,
        isDelivery: 0,
        deliveryFee: 0,
        deliveryAddress: '',
        paidAmount: 60000,
        paymentStatus: 'Lunas',
        paymentMethod: 'Tunai',
        notes: 'Sneakers putih, bersihkan sol',
        createdOffset: -1,
        estOffset: 71,
      },
      {
        code: 'BK-2611-005',
        customerId: customerIds[4],
        status: 'Selesai',
        items: [
          { idx: 2, name: 'Cuci Kering Lipat', unit: 'kg', price: 5000, qty: 5 },
          { idx: 5, name: 'Selimut / Sprei', unit: 'pcs', price: 15000, qty: 2 },
        ],
        discount: 0,
        isDelivery: 1,
        deliveryFee: 7000,
        deliveryAddress: 'Apartemen Sky Lt. 7',
        paidAmount: 62000,
        paymentStatus: 'Lunas',
        paymentMethod: 'QRIS',
        notes: '',
        createdOffset: -30,
        estOffset: -4,
      },
    ];

    const insertOrder = db.prepare(`
      INSERT INTO orders (
        code, customer_id, status, subtotal, discount_amount, delivery_fee,
        is_delivery, delivery_address, total, paid_amount, payment_status,
        payment_method, notes, estimated_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertItem = db.prepare(`
      INSERT INTO order_items (order_id, service_id, service_name, unit, unit_price, quantity, subtotal)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const insertLog = db.prepare(`
      INSERT INTO wa_logs (order_id, phone, trigger_type, message, status, error_message, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    for (const o of demoOrders) {
      const subtotal = o.items.reduce((sum, it) => sum + Math.round(it.price * it.qty), 0);
      const total = Math.max(0, subtotal - o.discount + o.deliveryFee);
      const createdAt = fmtIso(o.createdOffset);
      const estimatedAt = fmtIso(o.estOffset);
      const orderId = Number(
        insertOrder.run(
          o.code,
          o.customerId,
          o.status,
          subtotal,
          o.discount,
          o.deliveryFee,
          o.isDelivery,
          o.deliveryAddress,
          total,
          o.paidAmount,
          o.paymentStatus,
          o.paymentMethod,
          o.notes,
          estimatedAt,
          createdAt,
          createdAt
        ).lastInsertRowid
      );

      for (const it of o.items) {
        insertItem.run(
          orderId,
          serviceIds[it.idx],
          it.name,
          it.unit,
          it.price,
          it.qty,
          Math.round(it.price * it.qty)
        );
      }

      const cust = db.prepare('SELECT name, phone FROM customers WHERE id = ?').get(o.customerId) as {
        name: string;
        phone: string;
      };
      insertLog.run(
        orderId,
        cust.phone,
        'order_created',
        `Halo *${cust.name}* 👋 Nota ${o.code} (Rp ${total.toLocaleString('id-ID')}) telah dicatat di BersihKilat Laundry.`,
        'sent',
        '',
        createdAt
      );
      if (o.status === 'Siap Ambil' || o.status === 'Selesai') {
        insertLog.run(
          orderId,
          cust.phone,
          'order_ready',
          `Halo *${cust.name}* ✨ Cucian ${o.code} sudah SIAP AMBIL!`,
          'sent',
          '',
          fmtIso(o.createdOffset + 12)
        );
      }
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  if (!preserveInfra) {
    syncAccountsFromEnv(db);
  }
}
