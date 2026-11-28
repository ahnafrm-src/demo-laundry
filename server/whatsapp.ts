import fs from 'node:fs';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import type { DatabaseSync } from 'node:sqlite';
import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
  type WASocket,
} from '@whiskeysockets/baileys';
import QRCode from 'qrcode';
import pino from 'pino';
import { normalizePhone } from './db.js';

export type WaConnectionState = 'disconnected' | 'connecting' | 'qr_ready' | 'connected';

export interface WaStatusSnapshot {
  state: WaConnectionState;
  qrDataUrl: string | null;
  phone: string | null;
  name: string | null;
  lastError: string | null;
}

export interface WaSendResult {
  logId: number;
  status: 'sent' | 'failed' | 'queued';
  errorMessage: string;
}

export interface WaWhitelistInfo {
  envNumbers: string[];
  dbNumbers: string[];
  combined: string[];
}

function parsePhoneList(raw: string | undefined): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  for (const part of raw.split(/[\s,;]+/)) {
    const normalized = normalizePhone(part.trim());
    if (normalized.length >= 8) {
      seen.add(normalized);
    }
  }
  return Array.from(seen);
}

export function getWaWhitelist(db: DatabaseSync): WaWhitelistInfo {
  const envNumbers = parsePhoneList(process.env.WA_WHITELIST);
  const row = db
    .prepare("SELECT value FROM settings WHERE key = 'wa_whitelist'")
    .get() as { value: string } | undefined;
  const dbNumbers = parsePhoneList(row?.value);
  const combined = Array.from(new Set([...envNumbers, ...dbNumbers]));
  return { envNumbers, dbNumbers, combined };
}

export function isPhoneWhitelisted(db: DatabaseSync, phone: string): boolean {
  const normalized = normalizePhone(phone);
  if (!normalized) return false;
  const { combined } = getWaWhitelist(db);
  return combined.includes(normalized);
}

export class WhatsAppManager extends EventEmitter {
  private sock: WASocket | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private manualStop = false;
  private status: WaStatusSnapshot = {
    state: 'disconnected',
    qrDataUrl: null,
    phone: null,
    name: null,
    lastError: null,
  };

  constructor(
    private db: DatabaseSync,
    private sessionDir = path.join(process.cwd(), 'data', 'wa-session')
  ) {
    super();
  }

  getStatus(): WaStatusSnapshot {
    return { ...this.status };
  }

  hasSavedSession(): boolean {
    return fs.existsSync(path.join(this.sessionDir, 'creds.json'));
  }

  private updateStatus(patch: Partial<WaStatusSnapshot>): void {
    this.status = { ...this.status, ...patch };
    this.emit('status', this.getStatus());
  }

  async connect(): Promise<void> {
    if (
      this.sock &&
      (this.status.state === 'connecting' ||
        this.status.state === 'connected' ||
        this.status.state === 'qr_ready')
    ) {
      return;
    }
    this.manualStop = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    fs.mkdirSync(this.sessionDir, { recursive: true });
    this.updateStatus({ state: 'connecting', lastError: null, qrDataUrl: null });

    try {
      const { state, saveCreds } = await useMultiFileAuthState(this.sessionDir);
      const { version } = await fetchLatestBaileysVersion();
      const sock = makeWASocket({
        version,
        auth: state,
        logger: pino({ level: 'silent' }),
        printQRInTerminal: false,
        browser: ['BersihKilat Laundry', 'Chrome', '1.0.0'],
      });
      this.sock = sock;

      sock.ev.on('creds.update', saveCreds);

      sock.ev.on('connection.update', async (update) => {
        if (this.sock !== sock) return;
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          try {
            const qrDataUrl = await QRCode.toDataURL(qr, { width: 280, margin: 1 });
            this.updateStatus({ state: 'qr_ready', qrDataUrl, lastError: null });
          } catch (err) {
            this.updateStatus({ lastError: `Gagal membuat QR: ${String(err)}` });
          }
        }

        if (connection === 'open') {
          const jid = sock.user?.id ?? '';
          const phone = jid.split(':')[0]?.split('@')[0] ?? null;
          this.updateStatus({
            state: 'connected',
            qrDataUrl: null,
            phone,
            name: sock.user?.name ?? null,
            lastError: null,
          });
        } else if (connection === 'close') {
          this.sock = null;
          const statusCode = (lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)
            ?.output?.statusCode;
          const loggedOut = statusCode === DisconnectReason.loggedOut;

          if (loggedOut) {
            fs.rmSync(this.sessionDir, { recursive: true, force: true });
            this.updateStatus({
              state: 'disconnected',
              qrDataUrl: null,
              phone: null,
              name: null,
              lastError: 'Sesi WhatsApp keluar. Silakan hubungkan & scan QR ulang.',
            });
            return;
          }

          if (this.manualStop) {
            this.updateStatus({
              state: 'disconnected',
              qrDataUrl: null,
              phone: null,
              name: null,
              lastError: null,
            });
            return;
          }

          this.updateStatus({
            state: 'connecting',
            qrDataUrl: null,
            lastError: 'Koneksi terputus, mencoba menyambung ulang...',
          });
          this.reconnectTimer = setTimeout(() => {
            void this.connect();
          }, 3000);
        }
      });
    } catch (err) {
      this.sock = null;
      this.updateStatus({
        state: 'disconnected',
        qrDataUrl: null,
        lastError: err instanceof Error ? err.message : String(err),
      });
    }
  }

  async disconnect(): Promise<void> {
    this.manualStop = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    const current = this.sock;
    this.sock = null;
    if (current) {
      try {
        current.end(undefined);
      } catch {
        // ignore close errors
      }
    }
    this.updateStatus({
      state: 'disconnected',
      qrDataUrl: null,
      phone: null,
      name: null,
      lastError: null,
    });
  }

  async logout(): Promise<void> {
    this.manualStop = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    const current = this.sock;
    this.sock = null;
    if (current) {
      try {
        await current.logout();
      } catch {
        // fallback to clearing local session files
      }
    }
    fs.rmSync(this.sessionDir, { recursive: true, force: true });
    this.updateStatus({
      state: 'disconnected',
      qrDataUrl: null,
      phone: null,
      name: null,
      lastError: null,
    });
  }

  async sendDirect(phone: string, text: string): Promise<{ ok: boolean; error?: string }> {
    const normalized = normalizePhone(phone);
    if (!normalized) return { ok: false, error: 'Nomor WhatsApp tidak valid' };
    if (!this.sock || this.status.state !== 'connected') {
      return { ok: false, error: 'WhatsApp Bot belum terhubung (hubungi Owner untuk scan QR)' };
    }
    try {
      await this.sock.sendMessage(`${normalized}@s.whatsapp.net`, { text });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  async sendAndLog(
    orderId: number | null,
    phone: string,
    triggerType: string,
    message: string
  ): Promise<WaSendResult> {
    const normalized = normalizePhone(phone);
    const isConnected = Boolean(this.sock && this.status.state === 'connected');
    let status: 'sent' | 'failed' | 'queued' = 'queued';
    let errorMessage = '';

    if (!normalized) {
      status = 'failed';
      errorMessage = 'Nomor WhatsApp pelanggan tidak valid';
    } else if (!isPhoneWhitelisted(this.db, normalized)) {
      status = 'failed';
      errorMessage = 'Dibatasi mode demo: nomor tujuan belum terdaftar di Whitelist WA';
    } else if (!isConnected) {
      status = 'queued';
      errorMessage = 'WhatsApp Bot belum terhubung (hubungi Owner untuk scan QR)';
    } else {
      const res = await this.sendDirect(normalized, message);
      status = res.ok ? 'sent' : 'failed';
      errorMessage = res.error ?? '';
    }

    const row = this.db
      .prepare(
        `INSERT INTO wa_logs (order_id, phone, trigger_type, message, status, error_message)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(orderId, normalized || phone, triggerType, message, status, errorMessage);

    return { logId: Number(row.lastInsertRowid), status, errorMessage };
  }

  async retryLog(logId: number): Promise<WaSendResult | null> {
    const existing = this.db
      .prepare('SELECT id, order_id, phone, trigger_type, message FROM wa_logs WHERE id = ?')
      .get(logId) as
      | { id: number; order_id: number | null; phone: string; trigger_type: string; message: string }
      | undefined;
    if (!existing) return null;

    let status: 'sent' | 'failed' | 'queued';
    let errorMessage = '';

    if (!isPhoneWhitelisted(this.db, existing.phone)) {
      status = 'failed';
      errorMessage = 'Dibatasi mode demo: nomor tujuan belum terdaftar di Whitelist WA';
    } else {
      const res = await this.sendDirect(existing.phone, existing.message);
      status = res.ok
        ? 'sent'
        : this.status.state === 'connected'
          ? 'failed'
          : 'queued';
      errorMessage = res.error ?? '';
    }

    this.db
      .prepare("UPDATE wa_logs SET status = ?, error_message = ?, created_at = datetime('now', 'localtime') WHERE id = ?")
      .run(status, errorMessage, logId);

    return { logId, status, errorMessage };
  }
}

export function renderWaTemplate(
  template: string,
  vars: Record<string, string>
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}
