import test from 'node:test';
import assert from 'node:assert/strict';
import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { AppModule } from '../dist/app.module.js';

let app;
let baseUrl;
let adminToken;
let cashierToken;
let purchaseToken;
let orderToken;
let marketingToken;
let customerToken;

test.before(async () => {
  process.env.USE_PGLITE = 'true';
  process.env.PGLITE_DATA_DIR = `/tmp/drvenky-qa-pg-${Date.now()}`;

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

test('QA-1: Create dummy Customer & Staff accounts + verify RBAC boundaries', async () => {
  const adm = await api('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@drvenkyspetstore.com', password: 'Venky@2026' }),
  });
  assert.equal(adm.status, 201);
  adminToken = adm.data.accessToken;

  const cash = await api('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'cashier@drvenkyspetstore.com', password: 'Venky@2026' }),
  });
  assert.equal(cash.status, 201);
  cashierToken = cash.data.accessToken;

  // Register dummy customer
  const reg = await api('/api/v1/auth/register', {
    method: 'POST',
    body: JSON.stringify({ fullName: 'QA Dummy Customer', email: 'qa.cust@test.local', phone: '+919000011111', password: 'QaPass@2026' }),
  });
  assert.equal(reg.status, 201);
  customerToken = reg.data.accessToken;

  // Create dummy staff accounts for Purchase, Order & Marketing roles
  for (const [email, role, setter] of [
    ['qa.purchase@test.local', 'purchase_manager', (t) => { purchaseToken = t; }],
    ['qa.order@test.local', 'order_manager', (t) => { orderToken = t; }],
    ['qa.marketing@test.local', 'marketing_manager', (t) => { marketingToken = t; }],
  ]) {
    const cr = await api('/api/v1/auth/users', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ email, fullName: `QA ${role}`, password: 'QaPass@2026', roleSlug: role }),
    });
    assert.equal(cr.status, 201);
    const lg = await api('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password: 'QaPass@2026' }),
    });
    assert.equal(lg.status, 201);
    setter(lg.data.accessToken);
  }

  // Verify RBAC blocks Customer from Admin users list & blocks Cashier from RBAC user creation
  const custBlocked = await api('/api/v1/auth/users', { headers: { Authorization: `Bearer ${customerToken}` } });
  assert.equal(custBlocked.status, 403);
  const cashBlocked = await api('/api/v1/auth/users', {
    method: 'POST',
    headers: { Authorization: `Bearer ${cashierToken}` },
    body: JSON.stringify({ email: 'x@y.com', fullName: 'X', password: '123', roleSlug: 'cashier' }),
  });
  assert.equal(cashBlocked.status, 403);
});

test('QA-2: Catalog Creation, Bulk CSV Import & CSV Export', async () => {
  const imp = await api('/api/v1/catalog/import/csv', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      rows: [
        { sku: 'QA-SKU-101', barcode: '899999000101', name: 'QA Imported Dog Biscuit', petType: 'dog', purchasePrice: 120, sellingPrice: 199, salePrice: 179, stockOnHand: 40, isExpiryTracked: true },
      ],
    }),
  });
  assert.equal(imp.status, 201);
  assert.equal(imp.data.imported, 1);

  const exp = await api('/api/v1/catalog/export/csv', { headers: { Authorization: `Bearer ${adminToken}` } });
  assert.equal(exp.status, 200);
  assert.ok(String(exp.data).includes('QA-SKU-101'));
});

test('QA-3: Vendor Management, Purchase Order, GRN Stock Receipt & Supplier Payment', async () => {
  const sup = await api('/api/v1/procurement/suppliers', {
    method: 'POST',
    headers: { Authorization: `Bearer ${purchaseToken}` },
    body: JSON.stringify({ name: 'QA Pet Distributors', phone: '+919111122222', paymentTerms: 'Net 15' }),
  });
  assert.equal(sup.status, 201);
  const supplierId = sup.data.supplier.id;

  const bc = await api('/api/v1/catalog/barcode/8901234100001');
  const variantId = bc.data.item.id;
  const stockBefore = bc.data.item.stock_on_hand;

  const po = await api('/api/v1/procurement/purchase-orders', {
    method: 'POST',
    headers: { Authorization: `Bearer ${purchaseToken}` },
    body: JSON.stringify({ supplierId, items: [{ variantId, orderedQty: 15, unitCost: 2000 }] }),
  });
  assert.equal(po.status, 201);

  const poDetail = await api(`/api/v1/procurement/purchase-orders/${po.data.purchaseOrder.id}`, {
    headers: { Authorization: `Bearer ${purchaseToken}` },
  });
  assert.equal(poDetail.status, 200);
  assert.equal(poDetail.data.items.length, 1);

  const grn = await api('/api/v1/procurement/grns', {
    method: 'POST',
    headers: { Authorization: `Bearer ${purchaseToken}` },
    body: JSON.stringify({
      poId: po.data.purchaseOrder.id,
      supplierId,
      supplierInvoiceNo: 'SUP-INV-99',
      items: [{ variantId, batchNumber: 'QA-BATCH-01', expiryDate: '2027-12-31', receivedQty: 15, unitCost: 2000 }],
    }),
  });
  assert.equal(grn.status, 201);

  const bcAfter = await api('/api/v1/catalog/barcode/8901234100001');
  assert.equal(bcAfter.data.item.stock_on_hand, stockBefore + 15);

  const pay = await api(`/api/v1/procurement/suppliers/${supplierId}/payment`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${purchaseToken}` },
    body: JSON.stringify({ amount: 10000 }),
  });
  assert.equal(pay.status, 201);
  assert.equal(Number(pay.data.supplier.outstanding_balance), 20000);
});

test('QA-4: POS Shift, Hold Bill, Split Payment Checkout, Reprint, Return & Close Shift', async () => {
  const bc = await api('/api/v1/catalog/barcode/8901234100001');
  const variantId = bc.data.item.id;
  const unitPrice = Number(bc.data.item.sale_price ?? bc.data.item.selling_price);

  const shift = await api('/api/v1/pos/shifts/open', {
    method: 'POST',
    headers: { Authorization: `Bearer ${cashierToken}` },
    body: JSON.stringify({ openingCash: 1000 }),
  });
  assert.equal(shift.status, 201);
  const shiftId = shift.data.shift.id;

  const held = await api('/api/v1/pos/held-bills', {
    method: 'POST',
    headers: { Authorization: `Bearer ${cashierToken}` },
    body: JSON.stringify({ label: 'QA Hold Bill', shiftId, payload: { items: [{ variantId, quantity: 1 }] } }),
  });
  assert.equal(held.status, 201);

  // Split payment: 1000 cash + remainder UPI
  const total = unitPrice;
  const upiAmt = Number((total - 1000).toFixed(2));
  const checkout = await api('/api/v1/pos/checkout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${cashierToken}` },
    body: JSON.stringify({
      idempotencyKey: `qa-pos-${Date.now()}`,
      shiftId,
      customerPhone: '+919777766666',
      customerName: 'QA Walkin',
      items: [{ variantId, quantity: 1 }],
      payments: [{ method: 'cash', amount: 1000 }, { method: 'upi', amount: upiAmt }],
    }),
  });
  assert.equal(checkout.status, 201);
  const orderId = checkout.data.order.id;

  const reprint = await api(`/api/v1/pos/bills/${orderId}`, { headers: { Authorization: `Bearer ${cashierToken}` } });
  assert.equal(reprint.status, 200);
  assert.equal(reprint.data.items.length, 1);

  const ret = await api('/api/v1/pos/returns', {
    method: 'POST',
    headers: { Authorization: `Bearer ${cashierToken}` },
    body: JSON.stringify({ orderId, returnType: 'return', reason: 'QA return test', refundAmount: total, refundMethod: 'cash', restockInventory: true }),
  });
  assert.equal(ret.status, 201);

  const close = await api(`/api/v1/pos/shifts/${shiftId}/close`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${cashierToken}` },
    body: JSON.stringify({ actualCash: 2000 - total }),
  });
  assert.equal(close.status, 201);
  assert.equal(Number(close.data.shift.cash_variance), 0);
});

test('QA-5: WhatsApp Order (No Business API), Coupon, Invoice, Order Status & CRM/Razorpay Admin', async () => {
  const coupon = await api('/api/v1/crm/coupons', {
    method: 'POST',
    headers: { Authorization: `Bearer ${marketingToken}` },
    body: JSON.stringify({ code: 'QA20', title: 'QA 20% Off', discountType: 'percent', discountValue: 20 }),
  });
  assert.equal(coupon.status, 201);

  const bc = await api('/api/v1/catalog/barcode/8901234100011');
  const waOrder = await api('/api/v1/orders/checkout', {
    method: 'POST',
    body: JSON.stringify({
      idempotencyKey: `qa-wa-${Date.now()}`,
      source: 'whatsapp',
      customerName: 'QA WhatsApp Buyer',
      customerPhone: '+919666655555',
      couponCode: 'QA20',
      paymentMethod: 'cod',
      pincode: '500091',
      items: [{ variantId: bc.data.item.id, quantity: 1 }],
    }),
  });
  assert.equal(waOrder.status, 201);
  assert.equal(waOrder.data.order.source, 'whatsapp');

  const inv = await api(`/api/v1/orders/${waOrder.data.order.id}/invoice`, {
    headers: { Authorization: `Bearer ${orderToken}` },
  });
  assert.equal(inv.status, 200);
  assert.ok(inv.data.order.invoice_number);

  const upd = await api(`/api/v1/orders/${waOrder.data.order.id}/status`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${orderToken}` },
    body: JSON.stringify({ status: 'dispatched', trackingNumber: 'DTDC-QA-123', deliveryPartner: 'DTDC' }),
  });
  assert.equal(upd.status, 200);
  assert.equal(upd.data.order.status, 'dispatched');

  // Admin Razorpay Payment Gateway Config
  const rzpSave = await api('/api/v1/cms/payment-config', {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ razorpayEnabled: true, razorpayMode: 'test', razorpayKeyId: 'rzp_test_qa12345', razorpayKeySecret: 'secret_qa_9876' }),
  });
  assert.equal(rzpSave.status, 200);

  const rzpGet = await api('/api/v1/cms/payment-config', { headers: { Authorization: `Bearer ${adminToken}` } });
  assert.equal(rzpGet.status, 200);
  assert.equal(rzpGet.data.config.razorpay_enabled, true);
  assert.equal(rzpGet.data.config.razorpay_key_secret_masked, '••••9876');
});
