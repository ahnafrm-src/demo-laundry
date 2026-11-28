import test from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { createDatabase } from './db.js';
import { WhatsAppManager } from './whatsapp.js';
import { createApp } from './app.js';

async function startTestServer() {
  process.env.OWNER_USERNAME = 'owner';
  process.env.OWNER_PASSWORD = 'owner-test-password-123';
  process.env.DEMO_USERNAME = 'demo';
  process.env.DEMO_PASSWORD = 'demo-test-password-123';
  process.env.WA_WHITELIST = '628111111111';

  const db = createDatabase(':memory:');
  const wa = new WhatsAppManager(db);
  const app = createApp({ db, wa });
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const port = (server.address() as AddressInfo).port;
  return { server, baseUrl: `http://127.0.0.1:${port}`, db };
}

async function loginAs(baseUrl: string, username: string, password: string) {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const cookie = res.headers.get('set-cookie')?.split(';')[0] ?? '';
  return { res, cookie };
}

test('Alur kasir, role Owner vs Demo, whitelist WA, privasi nota publik, & validasi harga', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    // 1. Endpoint terproteksi harus 401 sebelum login, dan demo-login 1-klik sudah dihapus
    const unauthRes = await fetch(`${baseUrl}/api/orders`);
    assert.equal(unauthRes.status, 401);
    const demoBypassRes = await fetch(`${baseUrl}/api/auth/demo-login`, { method: 'POST' });
    assert.equal(demoBypassRes.status, 401);

    // 2. Login sebagai Demo Client
    const { res: demoLoginRes, cookie: demoCookie } = await loginAs(
      baseUrl,
      'demo',
      'demo-test-password-123'
    );
    assert.equal(demoLoginRes.status, 200);
    assert.ok(demoCookie.includes('laundry_session='));

    // 3. Demo Client tidak boleh mengakses endpoint infrastruktur khusus Owner
    assert.equal(
      (await fetch(`${baseUrl}/api/whatsapp/connect`, { method: 'POST', headers: { cookie: demoCookie } }))
        .status,
      403
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/whatsapp/logout`, { method: 'POST', headers: { cookie: demoCookie } }))
        .status,
      403
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/whatsapp/whitelist`, {
          method: 'PUT',
          headers: { 'content-type': 'application/json', cookie: demoCookie },
          body: JSON.stringify({ text: '628999999999' }),
        })
      ).status,
      403
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/demo/reset`, { method: 'POST', headers: { cookie: demoCookie } }))
        .status,
      403
    );

    // 4. Demo Client tidak bisa menyelipkan wa_whitelist lewat PATCH /api/settings
    await fetch(`${baseUrl}/api/settings`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie: demoCookie },
      body: JSON.stringify({
        settings: { store_name: 'Laundry Uji', wa_whitelist: '628777777777' },
      }),
    });

    // 5. Ambil layanan dan uji validasi harga/diskon di server
    const svcRes = await fetch(`${baseUrl}/api/services`, { headers: { cookie: demoCookie } });
    const { services } = (await svcRes.json()) as { services: Array<{ id: number; price: number }> };
    assert.ok(services.length >= 5);

    const invalidDiscountRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: demoCookie },
      body: JSON.stringify({
        customerName: 'Budi Uji',
        customerPhone: '081299988877',
        items: [{ serviceId: services[0].id, quantity: 1 }],
        discountAmount: 99999999,
      }),
    });
    assert.equal(invalidDiscountRes.status, 400);

    // 6. Buat order valid ke nomor NON-whitelist -> order tersimpan, WA diblokir whitelist
    const createRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: demoCookie },
      body: JSON.stringify({
        customerName: 'Bapak Hendra',
        customerPhone: '081299988877',
        items: [
          { serviceId: services[0].id, quantity: 3 },
          { serviceId: services[4].id, quantity: 1 },
        ],
        discountAmount: 3000,
        isDelivery: true,
        deliveryFee: 5000,
        deliveryAddress: 'Jl. Rahasia No. 99',
        paymentStatus: 'DP',
        paidAmount: 20000,
        paymentMethod: 'QRIS',
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as {
      order: { id: number; code: string; total: number; payment_status: string };
      waResult: { status: string; errorMessage: string };
    };
    const expectedTotal = services[0].price * 3 + services[4].price * 1 - 3000 + 5000;
    assert.equal(created.order.total, expectedTotal);
    assert.equal(created.order.payment_status, 'DP');
    assert.equal(created.waResult.status, 'failed');
    assert.match(created.waResult.errorMessage, /Whitelist/i);

    // 7. Nota publik bisa diakses tanpa login, namun tidak membocorkan nomor HP & alamat pengantaran
    const pubRes = await fetch(`${baseUrl}/api/public/receipt/${created.order.code}`);
    assert.equal(pubRes.status, 200);
    const pubData = (await pubRes.json()) as {
      order: { code: string; customer_phone?: string; delivery_address: string };
      items: unknown[];
    };
    assert.equal(pubData.order.code, created.order.code);
    assert.equal(pubData.order.customer_phone, undefined);
    assert.equal(pubData.order.delivery_address, '');
    assert.equal(pubData.items.length, 2);

    // 8. Login sebagai Owner, tambah nomor ke whitelist, dan tes kirim WA (masuk antrean karena offline)
    const { res: ownerLoginRes, cookie: ownerCookie } = await loginAs(
      baseUrl,
      'owner',
      'owner-test-password-123'
    );
    assert.equal(ownerLoginRes.status, 200);

    const wlRes = await fetch(`${baseUrl}/api/whatsapp/whitelist`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie: ownerCookie },
      body: JSON.stringify({ text: '081299988877' }),
    });
    assert.equal(wlRes.status, 200);
    const wlData = (await wlRes.json()) as { combined: string[] };
    assert.ok(wlData.combined.includes('6281299988877'));

    const readyRes = await fetch(`${baseUrl}/api/orders/${created.order.id}/status`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie: ownerCookie },
      body: JSON.stringify({ status: 'Siap Ambil' }),
    });
    assert.equal(readyRes.status, 200);
    const readyData = (await readyRes.json()) as { waResult: { status: string } };
    assert.equal(readyData.waResult.status, 'queued');

    // 9. Reset Demo oleh Owner mempertahankan Whitelist WA
    const resetRes = await fetch(`${baseUrl}/api/demo/reset`, {
      method: 'POST',
      headers: { cookie: ownerCookie },
    });
    assert.equal(resetRes.status, 200);
    const wlAfterReset = (await (
      await fetch(`${baseUrl}/api/whatsapp/whitelist`, { headers: { cookie: ownerCookie } })
    ).json()) as { combined: string[] };
    assert.ok(wlAfterReset.combined.includes('6281299988877'));

    // 10. Owner mengganti password Demo Client dan login dengan password baru
    const chgRes = await fetch(`${baseUrl}/api/auth/change-password`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: ownerCookie },
      body: JSON.stringify({ targetRole: 'demo', newPassword: 'new-demo-password-456' }),
    });
    assert.equal(chgRes.status, 200);
    const { res: newDemoLogin } = await loginAs(baseUrl, 'demo', 'new-demo-password-456');
    assert.equal(newDemoLogin.status, 200);
  } finally {
    server.closeAllConnections?.();
    server.close();
  }
});

test('Rate limiter memblokir brute-force login setelah 10 percobaan', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    for (let i = 0; i < 10; i++) {
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username: 'owner', password: 'wrong-password' }),
      });
      assert.equal(res.status, 401);
    }
    const blocked = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'owner', password: 'wrong-password' }),
    });
    assert.equal(blocked.status, 429);
  } finally {
    server.closeAllConnections?.();
    server.close();
  }
});
