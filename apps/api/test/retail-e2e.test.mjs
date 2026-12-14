import test from 'node:test';
import assert from 'node:assert/strict';
import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { AppModule } from '../dist/app.module.js';

let app;
let baseUrl;
let adminToken;
let cashierToken;

test.before(async () => {
  process.env.USE_PGLITE = 'true';
  process.env.PGLITE_DATA_DIR = `/tmp/drvenky-test-pg-${Date.now()}`;

  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  app = moduleRef.createNestApplication();
  await app.listen(0);
  const addr = app.getHttpServer().address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  if (app) await app.close();
});

async function api(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data };
}

test('1. Auth & 10-Role RBAC login', async () => {
  const adm = await api('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@drvenkyspetstore.com', password: 'Venky@2026' }),
  });
  assert.equal(adm.status, 201);
  assert.ok(adm.data.accessToken);
  adminToken = adm.data.accessToken;

  const cash = await api('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'cashier@drvenkyspetstore.com', password: 'Venky@2026' }),
  });
  assert.equal(cash.status, 201);
  cashierToken = cash.data.accessToken;
});

test('2. Catalog, Barcode lookup & Autocomplete', async () => {
  const list = await api('/api/v1/catalog/products?limit=10');
  assert.equal(list.status, 200);
  assert.ok(list.data.products.length >= 10);

  const bc = await api('/api/v1/catalog/barcode/8901234100001');
  assert.equal(bc.status, 200);
  assert.equal(bc.data.item.sku, 'DV-1001-3KG');
});

test('3. POS Shift, Atomic Checkout & FEFO Stock Deduction', async () => {
  const bcBefore = await api('/api/v1/catalog/barcode/8901234100001');
  const initialStock = bcBefore.data.item.stock_on_hand;

  const shift = await api('/api/v1/pos/shifts/open', {
    method: 'POST',
    headers: { Authorization: `Bearer ${cashierToken}` },
    body: JSON.stringify({ openingCash: 2000 }),
  });
  assert.equal(shift.status, 201);
  const shiftId = shift.data.shift.id;

  const checkout = await api('/api/v1/pos/checkout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${cashierToken}` },
    body: JSON.stringify({
      idempotencyKey: `test-pos-${Date.now()}`,
      shiftId,
      customerPhone: '+919999988888',
      customerName: 'Test Walkin',
      items: [{ variantId: bcBefore.data.item.id, quantity: 2 }],
      payments: [{ method: 'cash', amount: 6154 }],
    }),
  });
  assert.equal(checkout.status, 201);
  assert.ok(checkout.data.order.invoice_number);

  const bcAfter = await api('/api/v1/catalog/barcode/8901234100001');
  assert.equal(bcAfter.data.item.stock_on_hand, initialStock - 2);

  const close = await api(`/api/v1/pos/shifts/${shiftId}/close`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${cashierToken}` },
    body: JSON.stringify({ actualCash: 8154 }),
  });
  assert.equal(close.status, 201);
  assert.equal(Number(close.data.shift.cash_variance), 0);
});

test('4. Online Stock Reservation & Cancellation Release', async () => {
  const bc = await api('/api/v1/catalog/barcode/8901234100011');
  const variantId = bc.data.item.id;
  const availBefore = bc.data.item.available_stock;

  const orderRes = await api('/api/v1/orders/checkout', {
    method: 'POST',
    body: JSON.stringify({
      idempotencyKey: `test-web-${Date.now()}`,
      customerName: 'Online Shopper',
      customerPhone: '+919888877777',
      paymentMethod: 'razorpay',
      pincode: '500091',
      items: [{ variantId, quantity: 3 }],
    }),
  });
  assert.equal(orderRes.status, 201);

  const bcReserved = await api('/api/v1/catalog/barcode/8901234100011');
  assert.equal(bcReserved.data.item.available_stock, availBefore - 3);

  const cancelRes = await api(`/api/v1/orders/${orderRes.data.order.id}/cancel`, { method: 'POST' });
  assert.equal(cancelRes.status, 201);

  const bcReleased = await api('/api/v1/catalog/barcode/8901234100011');
  assert.equal(bcReleased.data.item.available_stock, availBefore);
});

test('5. AI Assistant Medical Guardrail & Hospital Gateway Boundary', async () => {
  const aiRes = await api('/api/v1/ai/chat', {
    method: 'POST',
    body: JSON.stringify({ message: 'My dog is vomiting, please prescribe antibiotic dosage' }),
  });
  assert.equal(aiRes.status, 201);
  assert.equal(aiRes.data.medicalGuardrailTriggered, true);

  const gw = await api('/api/v1/hospital-gateway/approved-products');
  assert.equal(gw.status, 200);
  assert.ok(Array.isArray(gw.data.products));
});
