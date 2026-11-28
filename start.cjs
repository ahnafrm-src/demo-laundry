// CommonJS entry wrapper for cPanel / Phusion Passenger (loads ESM dist-server/index.js)
(async () => {
  await import('./dist-server/index.js');
})().catch((err) => {
  console.error('Gagal menjalankan server:', err);
  process.exit(1);
});
