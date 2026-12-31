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
  process.env.PGLITE_DATA_DIR = `/tmp/drvenky-master-accept-${Date.now()}`;

  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  app = moduleRef.createNestApplication();
  await app.listen(0);
  const addr = app.getHttpServer().address();
  baseUrl = `http://127.0.0.1:${addr.port}`;

  const adm = await api('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@drvenkyspetstore.com', password: 'Venky@2026' }),
  });
  adminToken = adm.data.accessToken;

  const cash = await api('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'cashier@drvenkyspetstore.com', password: 'Venky@2026' }),
  });
  cashierToken = cash.data.accessToken;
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
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

test('1. Full Workbook Taxonomy & Menu Collections Seeded Accurately', async () => {
  const res = await api('/api/v1/catalog/taxonomy');
  assert.equal(res.status, 200);
  const dog = res.data.tree.find((r) => r.code === 'DOG');
  const cat = res.data.tree.find((r) => r.code === 'CAT');
  assert.ok(dog && cat);
  assert.equal(dog.subcategories.length, 11);
  assert.equal(dog.subcategories.reduce((s, x) => s + x.leaves.length, 0), 109);
  assert.equal(cat.subcategories.length, 13);
  assert.equal(cat.subcategories.reduce((s, x) => s + x.leaves.length, 0), 120);
  assert.equal(res.data.veterinaryDiets.length, 14);
  assert.equal(res.data.pharmacy.length, 15);
});

test('2. Channel Controls: POS-Only Product, Verification Gate & Leading-Zero Barcode', async () => {
  // Unverified website publish must be rejected
  const badPub = await api('/api/v1/catalog/products', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      sku: 'POS-ONLY-2KG',
      parentProductId: 'POS-ONLY',
      barcode: '00890123499999',
      name: 'In-Store Renal Trial Pack',
      brandName: 'Royal Canin',
      primaryCategoryCode: 'DOG',
      subcategoryCode: 'DOG-VD',
      mrp: 1500,
      posPrice: 1350,
      websitePrice: 1400,
      productVerified: false,
      websiteVisible: true,
      posVisible: true,
    }),
  });
  assert.equal(badPub.status, 400);

  // Save as POS-only (websiteVisible=false)
  const created = await api('/api/v1/catalog/products', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      sku: 'POS-ONLY-2KG',
      parentProductId: 'POS-ONLY',
      barcode: '00890123499999',
      name: 'In-Store Renal Trial Pack',
      brandName: 'Royal Canin',
      primaryCategoryCode: 'DOG',
      subcategoryCode: 'DOG-VD',
      applicableSpeciesTags: ['Dogs'],
      healthConditionTags: ['Renal & Kidney'],
      packSizeValue: 2,
      packUnit: 'kg',
      mrp: 1500,
      posPrice: 1350,
      websitePrice: 1400,
      productVerified: false,
      websiteVisible: false,
      posVisible: true,
      stockOnHand: 5,
    }),
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.product.primary_leaf_id, 'DOG-VD');
  assert.equal(created.data.product.barcode, '00890123499999');

  // Hidden on website channel, visible on POS channel
  const webList = await api('/api/v1/catalog/products?search=POS-ONLY-2KG');
  assert.equal(webList.data.products.length, 0);

  const posList = await api('/api/v1/catalog/products?channel=pos&search=POS-ONLY-2KG');
  assert.equal(posList.data.products.length, 1);
  assert.equal(Number(posList.data.products[0].variants[0].pos_price), 1350);

  // Verify barcode lookup preserves leading zeros
  const bc = await api('/api/v1/catalog/barcode/00890123499999?channel=pos');
  assert.equal(bc.status, 200);
  assert.equal(bc.data.item.sku, 'POS-ONLY-2KG');

  // Verify skipped-leaf Veterinary Diet matching once verified & published
  const pub = await api(`/api/v1/catalog/products/${created.data.product.id}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      productVerified: true,
      websiteVisible: true,
      images: ['https://drvenkys.b-cdn.net/uploads/products/1794985042744_121957.webp'],
    }),
  });
  assert.equal(pub.status, 200);

  const vdRenal = await api('/api/v1/catalog/products?collectionSlug=vd-renal-and-kidney&species=Dogs');
  assert.ok(vdRenal.data.products.some((p) => p.sku === 'POS-ONLY-2KG'));
  // Ensure Cat Renal filter does NOT infer suitability for a Dog-only diet
  const vdRenalCat = await api('/api/v1/catalog/products?collectionSlug=vd-renal-and-kidney&species=Cats');
  assert.equal(vdRenalCat.data.products.some((p) => p.sku === 'POS-ONLY-2KG'), false);
});

test('3. Multi-Supplier SKU Links, GRN Draft/Post/Duplicate/Reversal & Opening Stock', async () => {
  const sups = await api('/api/v1/procurement/suppliers', {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.ok(sups.data.suppliers.length >= 2);
  const [supA, supB] = sups.data.suppliers;

  const bc = await api('/api/v1/catalog/barcode/8901234100001?channel=pos');
  const variantId = bc.data.item.id;
  const stockStart = bc.data.item.stock_on_hand;

  // Link same SKU to two suppliers; setting supB preferred clears supA preferred
  const l1 = await api('/api/v1/procurement/supplier-skus', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ supplierId: supA.id, variantId, quotedUnitCost: 2200, isPreferred: true }),
  });
  assert.equal(l1.status, 201);
  const l2 = await api('/api/v1/procurement/supplier-skus', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ supplierId: supB.id, variantId, quotedUnitCost: 2150, isPreferred: true }),
  });
  assert.equal(l2.status, 201);

  const links = await api(`/api/v1/procurement/supplier-skus?variantId=${variantId}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const preferredCount = links.data.links.filter((l) => l.is_preferred).length;
  assert.equal(preferredCount, 1);

  // Draft GRN does not increment stock until posted
  const draftGrn = await api('/api/v1/procurement/grns', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      supplierId: supA.id,
      supplierInvoiceNo: 'INV-ACCEPT-001',
      status: 'draft',
      items: [
        {
          variantId,
          locationCode: 'STORE-01',
          shelfBin: 'A-01',
          batchNumber: 'BATCH-ACCEPT-01',
          expiryDate: '2028-06-30',
          billedQty: 10,
          freeQtyAccepted: 1,
          rejectedQty: 0,
          invoiceUnitCost: 2100,
          batchMrp: 3446,
        },
      ],
    }),
  });
  assert.equal(draftGrn.status, 201);
  assert.equal(draftGrn.data.grn.status, 'draft');

  // Duplicate invoice rejected
  const dupGrn = await api('/api/v1/procurement/grns', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      supplierId: supA.id,
      supplierInvoiceNo: 'INV-ACCEPT-001',
      items: [{ variantId, batchNumber: 'BATCH-DUP', billedQty: 1, invoiceUnitCost: 2100 }],
    }),
  });
  assert.equal(dupGrn.status, 400);

  // Post draft GRN -> adds 11 accepted units (10 billed + 1 free)
  const posted = await api(`/api/v1/procurement/grns/${draftGrn.data.grn.id}/post`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(posted.status, 201);
  const afterPost = await api('/api/v1/catalog/barcode/8901234100001?channel=pos');
  assert.equal(afterPost.data.item.stock_on_hand, stockStart + 11);

  // Cancel posted GRN -> reverses stock back to start
  const cancelled = await api(`/api/v1/procurement/grns/${draftGrn.data.grn.id}/cancel`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ reason: 'Acceptance test reversal' }),
  });
  assert.equal(cancelled.status, 201);
  const afterCancel = await api('/api/v1/catalog/barcode/8901234100001?channel=pos');
  assert.equal(afterCancel.data.item.stock_on_hand, stockStart);

  // Opening Stock: rejects expired batch, accepts valid batch once, rejects repeat
  const expiredOpen = await api('/api/v1/inventory/opening-stock', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ variantId, batchNumber: 'OPEN-EXP', expiryDate: '2020-01-01', openingQty: 5 }),
  });
  assert.equal(expiredOpen.status, 400);

  const validOpen = await api('/api/v1/inventory/opening-stock', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ variantId, batchNumber: 'OPEN-VALID-01', expiryDate: '2028-12-31', openingQty: 4, unitCost: 2000 }),
  });
  assert.equal(validOpen.status, 201);

  const repeatOpen = await api('/api/v1/inventory/opening-stock', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ variantId, batchNumber: 'OPEN-VALID-01', expiryDate: '2028-12-31', openingQty: 4 }),
  });
  assert.equal(repeatOpen.status, 400);
});

test('4. Governed Import Preview & Rejects Report', async () => {
  const prev = await api('/api/v1/catalog/import/preview', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      rows: [
        {
          SKU: 'IMP-OK-01',
          'Product Name': 'Imported Valid Diet',
          'Primary Category': 'DOG',
          Subcategory: 'DOG-VD',
          'Sub-subcategory': 'DOG-VD-001',
          'MRP (INR)': 1200,
          'POS Price (INR)': 1150,
          'Website Price (INR)': 1150,
          'Product Verified': 'No',
          'Website Visible': 'No',
          'POS Visible': 'Yes',
        },
        {
          SKU: 'IMP-BAD-01',
          'Product Name': 'Unverified Website Row',
          'Primary Category': 'DOG',
          Subcategory: 'DOG-VD',
          'Product Verified': 'No',
          'Website Visible': 'Yes',
        },
      ],
    }),
  });
  assert.equal(prev.status, 201);
  assert.equal(prev.data.validCount, 1);
  assert.equal(prev.data.rejectCount, 1);
});
