import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { assertProductionAuthConfig } from './auth.js';
import { createDatabase } from './db.js';
import { WhatsAppManager } from './whatsapp.js';
import { createApp } from './app.js';

const envFile = path.join(process.cwd(), '.env');
if (fs.existsSync(envFile) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envFile);
}

assertProductionAuthConfig();

const PORT = process.env.PORT || 3000;
const db = createDatabase();
const wa = new WhatsAppManager(db);
const app = createApp({ db, wa });

// Serve built Vite SPA in production when dist/ exists, otherwise expose API health root (split deploy)
const distDir = path.join(process.cwd(), 'dist');
if (process.env.NODE_ENV !== 'development' && fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*path}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.json({ ok: true, service: 'BersihKilat Laundry API' });
  });
}

if (wa.hasSavedSession()) {
  void wa.connect();
}

app.listen(PORT, () => {
  console.log(`BersihKilat Laundry server berjalan di port ${PORT}`);
});
