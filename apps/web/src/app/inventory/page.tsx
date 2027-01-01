'use client';

import React, { useEffect, useState } from 'react';
import { StaffLoginForm } from '@/components/StaffLoginForm';
import {
  AlertTriangle,
  ArrowDownUp,
  Boxes,
  CheckCircle2,
  ClipboardList,
  LogOut,
  PackagePlus,
  RefreshCw,
  Search,
  Truck,
} from 'lucide-react';
import { API_BASE, apiFetch, FAVICON_MARK_SRC, formatINR } from '@/lib/api';
import { useStore } from '@/lib/store';

type InvTab = 'stock' | 'batches' | 'low_stock' | 'movements' | 'grn' | 'opening_stock';

export default function InventoryPage() {
  const { session, setSession } = useStore();
  const [tab, setTab] = useState<InvTab>('stock');
  const [summary, setSummary] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [movements, setMovements] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [expiryFilter, setExpiryFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [liveConnected, setLiveConnected] = useState(false);

  // Stock adjustment modal state
  const [adjVariant, setAdjVariant] = useState<any>(null);
  const [adjType, setAdjType] = useState('adjustment_in');
  const [adjDelta, setAdjDelta] = useState(10);
  const [adjBatch, setAdjBatch] = useState('');
  const [adjExpiry, setAdjExpiry] = useState('');
  const [adjNotes, setAdjNotes] = useState('');

  // GRN state
  const [grns, setGrns] = useState<any[]>([]);
  const [openingEntries, setOpeningEntries] = useState<any[]>([]);
  const [grnSupplierId, setGrnSupplierId] = useState('');
  const [grnInvoice, setGrnInvoice] = useState('');
  const [grnLocation, setGrnLocation] = useState('STORE-01');
  const [grnShelfBin, setGrnShelfBin] = useState('');
  const [grnVariantId, setGrnVariantId] = useState('');
  const [grnBatch, setGrnBatch] = useState('');
  const [grnMfgDate, setGrnMfgDate] = useState('');
  const [grnExpiry, setGrnExpiry] = useState('');
  const [grnQty, setGrnQty] = useState(20);
  const [grnFreeQty, setGrnFreeQty] = useState(0);
  const [grnRejectedQty, setGrnRejectedQty] = useState(0);
  const [grnCost, setGrnCost] = useState(500);
  const [grnTaxAmt, setGrnTaxAmt] = useState(0);
  const [grnBatchMrp, setGrnBatchMrp] = useState('');
  const [grnStatus, setGrnStatus] = useState<'draft' | 'posted'>('posted');
  // Opening stock state
  const [openVariantId, setOpenVariantId] = useState('');
  const [openLocation, setOpenLocation] = useState('STORE-01');
  const [openBatch, setOpenBatch] = useState('');
  const [openExpiry, setOpenExpiry] = useState('');
  const [openQty, setOpenQty] = useState(10);
  const [openReserved, setOpenReserved] = useState(0);
  const [openCost, setOpenCost] = useState(0);
  const [openAsOf, setOpenAsOf] = useState(new Date().toISOString().slice(0, 10));
  const [msg, setMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const token = session?.token;
  const hasInventoryRole = Boolean(
    session?.user?.roles?.some((r) => ['super_admin', 'business_owner', 'store_manager', 'inventory_manager', 'purchase_manager'].includes(r)),
  );

  const loadData = async () => {
    if (!token || !hasInventoryRole) return;
    setErrorMsg('');
    try {
      const batchUrl = expiryFilter !== 'all' && expiryFilter !== 'expired'
        ? `/api/v1/inventory/batches?expiringDays=${expiryFilter}`
        : '/api/v1/inventory/batches';

      const [sum, pr, bat, mov, sup, grnRes, openRes] = await Promise.all([
        apiFetch('/api/v1/inventory/summary', { token }),
        apiFetch('/api/v1/catalog/products?limit=200&includeAll=true', { token }),
        apiFetch(batchUrl, { token }),
        apiFetch('/api/v1/inventory/movements?limit=60', { token }),
        apiFetch('/api/v1/procurement/suppliers', { token }).catch(() => ({ suppliers: [] })),
        apiFetch('/api/v1/procurement/grns', { token }).catch(() => ({ grns: [] })),
        apiFetch('/api/v1/inventory/opening-stock', { token }).catch(() => ({ entries: [] })),
      ]);
      setSummary(sum);
      setProducts(pr.products || []);
      setBatches(bat.batches || []);
      setMovements(mov.movements || []);
      setSuppliers(sup.suppliers || []);
      setGrns(grnRes.grns || []);
      setOpeningEntries(openRes.entries || []);
      if (!grnSupplierId && sup.suppliers?.[0]?.id) setGrnSupplierId(sup.suppliers[0].id);
      if (!grnVariantId && pr.products?.[0]?.variants?.[0]?.id) setGrnVariantId(pr.products[0].variants[0].id);
      if (!openVariantId && pr.products?.[0]?.variants?.[0]?.id) setOpenVariantId(pr.products[0].variants[0].id);
    } catch (e: any) {
      setErrorMsg(e.message);
    }
  };

  useEffect(() => {
    loadData();
  }, [token, hasInventoryRole, expiryFilter]);

  useEffect(() => {
    if (!token || !hasInventoryRole) return;
    const es = new EventSource(`${API_BASE}/api/v1/events/stream`);
    es.onopen = () => setLiveConnected(true);
    es.onmessage = () => loadData();
    es.onerror = () => setLiveConnected(false);
    return () => es.close();
  }, [token, hasInventoryRole]);

  if (!hasInventoryRole) {
    return (
      <StaffLoginForm
        title="Inventory Management Login"
        subtitle="Sign in as Inventory Manager, Store Manager, or Owner."
      />
    );
  }

  const submitAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjVariant) return;
    const signedDelta = ['adjustment_out', 'damage_writeoff', 'expiry_writeoff', 'transfer_out'].includes(adjType)
      ? -Math.abs(adjDelta)
      : Math.abs(adjDelta);
    try {
      await apiFetch('/api/v1/inventory/adjust', {
        method: 'POST',
        token,
        body: JSON.stringify({
          variantId: adjVariant.id,
          delta: signedDelta,
          movementType: adjType,
          batchNumber: adjBatch.trim() || undefined,
          expiryDate: adjExpiry || undefined,
          notes: adjNotes.trim() || undefined,
        }),
      });
      setMsg(`Stock adjusted (${signedDelta > 0 ? `+${signedDelta}` : signedDelta}) for ${adjVariant.sku}.`);
      setAdjVariant(null);
      setAdjBatch('');
      setAdjExpiry('');
      setAdjNotes('');
      loadData();
    } catch (err: any) {
      setMsg(err.message);
    }
  };

  const quickRestock = async (variantId: string, sku: string) => {
    await apiFetch('/api/v1/inventory/adjust', {
      method: 'POST',
      token,
      body: JSON.stringify({ variantId, delta: 10, movementType: 'adjustment_in', notes: 'Quick reorder restock +10' }),
    });
    setMsg(`Restocked +10 units for ${sku}.`);
    loadData();
  };

  const submitGrn = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/v1/procurement/grns', {
        method: 'POST',
        token,
        body: JSON.stringify({
          supplierId: grnSupplierId,
          supplierInvoiceNo: grnInvoice,
          status: grnStatus,
          items: [
            {
              variantId: grnVariantId,
              locationCode: grnLocation,
              shelfBin: grnShelfBin || undefined,
              batchNumber: grnBatch || `BATCH-${Date.now().toString().slice(-5)}`,
              manufacturingDate: grnMfgDate || undefined,
              expiryDate: grnExpiry || undefined,
              billedQty: grnQty,
              freeQtyAccepted: grnFreeQty,
              rejectedQty: grnRejectedQty,
              acceptedStockQty: Math.max(0, grnQty - grnRejectedQty + grnFreeQty),
              invoiceUnitCost: grnCost,
              taxAmount: grnTaxAmt,
              batchMrp: grnBatchMrp ? Number(grnBatchMrp) : undefined,
            },
          ],
        }),
      });
      setMsg(`GRN ${res.grn.grn_number} saved (${res.grn.status})!`);
      setGrnInvoice('');
      setGrnBatch('');
      loadData();
    } catch (err: any) {
      setMsg(err.message);
    }
  };

  const submitOpeningStock = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/inventory/opening-stock', {
        method: 'POST',
        token,
        body: JSON.stringify({
          variantId: openVariantId,
          locationCode: openLocation,
          batchNumber: openBatch,
          expiryDate: openExpiry || undefined,
          openingQty: openQty,
          reservedQty: openReserved,
          unitCost: openCost,
          asOfDate: openAsOf,
        }),
      });
      setMsg(`Opening stock cutover recorded for batch ${openBatch}.`);
      setOpenBatch('');
      loadData();
    } catch (err: any) {
      setMsg(err.message);
    }
  };

  const allVariants = products.flatMap((p) =>
    (p.variants || []).map((v: any) => ({ ...v, productName: p.name, brandName: p.brand_name, isExpiryTracked: p.is_expiry_tracked })),
  );
  const filteredVariants = allVariants.filter((v) =>
    !search.trim() ? true : v.productName.toLowerCase().includes(search.toLowerCase()) || v.sku.toLowerCase().includes(search.toLowerCase()),
  );
  const filteredBatches = expiryFilter === 'expired' ? batches.filter((b) => b.is_expired) : batches;

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      {/* Header */}
      <div className="bg-brand-ink text-white rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <img src={FAVICON_MARK_SRC} alt="Dr. Venky's Pet Store" className="h-9 sm:h-10 w-auto object-contain rounded-xl bg-white px-1.5 py-0.5 shrink-0" />
          <div className="min-w-0">
            <h1 className="font-display text-lg sm:text-2xl font-extrabold flex flex-wrap items-center gap-2">
              <span>Inventory &amp; FEFO Control</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap shrink-0 ${liveConnected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                {liveConnected ? '● Live Sync' : '○ Offline'}
              </span>
            </h1>
            <p className="text-xs text-slate-300">Shared real-time stock across Storefront &amp; Retail POS</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={loadData} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button onClick={() => setSession(null)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-rose-500/30 text-xs font-bold text-slate-200 hover:text-rose-200">
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 min-w-0">
          <div className="text-[11px] sm:text-xs text-slate-500">Total On-Hand Units</div>
          <div className="text-lg sm:text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">{summary?.valuation?.total_units || 0}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 min-w-0">
          <div className="text-[11px] sm:text-xs text-slate-500">Cost Valuation</div>
          <div className="text-base sm:text-2xl font-extrabold text-brand-green mt-1 tabular-nums break-words">{formatINR(summary?.valuation?.cost_valuation)}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 min-w-0">
          <div className="text-[11px] sm:text-xs text-slate-500">Retail Valuation</div>
          <div className="text-base sm:text-2xl font-extrabold text-brand-blue mt-1 tabular-nums break-words">{formatINR(summary?.valuation?.retail_valuation)}</div>
        </div>
        <div className="bg-amber-50 rounded-2xl border border-amber-200 p-3.5 sm:p-4 min-w-0">
          <div className="text-[11px] sm:text-xs font-bold text-amber-800">Low Stock Alerts</div>
          <div className="text-lg sm:text-2xl font-extrabold text-amber-900 mt-1 tabular-nums">{summary?.lowStock?.length || 0} SKUs</div>
        </div>
        <div className="bg-rose-50 rounded-2xl border border-rose-200 p-3.5 sm:p-4 min-w-0 col-span-2 lg:col-span-1">
          <div className="text-[11px] sm:text-xs font-bold text-rose-700">Expiring ≤ 30d / Expired</div>
          <div className="text-lg sm:text-2xl font-extrabold text-rose-900 mt-1 tabular-nums">
            {(summary?.expiryAlerts?.within30Days || 0) + (summary?.expiryAlerts?.expired || 0)}
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4" /> {errorMsg}
        </div>
      )}
      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {msg}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          ['stock', 'Live Stock & Adjustments', Boxes],
          ['batches', 'FEFO Batches & Expiry', AlertTriangle],
          ['low_stock', `Low-Stock Reorder (${summary?.lowStock?.length || 0})`, ArrowDownUp],
          ['grn', 'Stock Receipts (GRN)', PackagePlus],
          ['opening_stock', 'Opening Stock Cutover', Truck],
          ['movements', 'Stock Movement Ledger', ClipboardList],
        ].map(([id, label, Icon]: any) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition ${
              tab === id ? 'bg-brand-green text-white shadow-sm' : 'bg-white border border-slate-200 text-slate-700 hover:border-brand-green'
            }`}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
      </div>

      {/* TAB 1: LIVE STOCK */}
      {tab === 'stock' && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by SKU or product name..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs"
            />
          </div>
          {/* Mobile Touch Cards (< sm) */}
          <div className="sm:hidden space-y-2.5">
            {filteredVariants.map((v) => {
              const avail = Number(v.stock_on_hand - v.stock_reserved);
              const isLow = avail <= v.reorder_level;
              return (
                <div key={v.id} className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-2.5 shadow-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono text-slate-400">{v.sku}</div>
                      <div className="font-semibold text-xs text-slate-900 line-clamp-2">{v.productName}</div>
                      <div className="text-[11px] text-slate-500">{v.variant_name}</div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums shrink-0 ${isLow ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>
                      Avail: {avail}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
                    <div className="flex gap-3 text-slate-500 tabular-nums">
                      <span>On Hand: <strong className="text-slate-900">{v.stock_on_hand}</strong></span>
                      <span>Held: <strong className="text-amber-700">{v.stock_reserved}</strong></span>
                    </div>
                    <button
                      onClick={() => { setAdjVariant(v); setAdjDelta(10); setAdjType('adjustment_in'); }}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold"
                    >
                      Adjust Stock
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop / Tablet Stock Table (sm+) */}
          <div className="hidden sm:block bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-xs">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="p-3">SKU</th>
                  <th className="p-3">Product &amp; Variant</th>
                  <th className="p-3">On Hand</th>
                  <th className="p-3">Reserved</th>
                  <th className="p-3">Available</th>
                  <th className="p-3">Reorder Level</th>
                  <th className="p-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVariants.map((v) => {
                  const avail = Number(v.stock_on_hand - v.stock_reserved);
                  return (
                    <tr key={v.id}>
                      <td className="p-3 font-mono">{v.sku}</td>
                      <td className="p-3 font-semibold text-slate-900">{v.productName} — <span className="text-slate-500">{v.variant_name}</span></td>
                      <td className="p-3 font-bold">{v.stock_on_hand}</td>
                      <td className="p-3 text-amber-700">{v.stock_reserved}</td>
                      <td className={`p-3 font-extrabold ${avail <= v.reorder_level ? 'text-rose-600' : 'text-brand-green'}`}>{avail}</td>
                      <td className="p-3">{v.reorder_level}</td>
                      <td className="p-3">
                        <button
                          onClick={() => { setAdjVariant(v); setAdjDelta(10); setAdjType('adjustment_in'); }}
                          className="px-3 py-1.5 rounded-lg bg-brand-blue-soft text-brand-blue font-bold hover:bg-brand-blue hover:text-white transition"
                        >
                          Adjust / Transfer
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: FEFO BATCHES */}
      {tab === 'batches' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {[
              ['all', 'All Active Batches'],
              ['30', 'Expiring ≤ 30 Days'],
              ['60', 'Expiring ≤ 60 Days'],
              ['90', 'Expiring ≤ 90 Days'],
              ['expired', 'Expired (Sale Blocked)'],
            ].map(([val, lbl]) => (
              <button
                key={val}
                onClick={() => setExpiryFilter(val)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border ${
                  expiryFilter === val ? 'bg-brand-ink text-white border-brand-ink' : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-xs">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="p-3">Batch #</th>
                  <th className="p-3">Product / Variant</th>
                  <th className="p-3">Expiry Date</th>
                  <th className="p-3">Available Qty</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBatches.map((b) => (
                  <tr key={b.id}>
                    <td className="p-3 font-mono">{b.batch_number}</td>
                    <td className="p-3 font-semibold">{b.product_name} ({b.variant_name})</td>
                    <td className="p-3">{b.expiry_date ? String(b.expiry_date).slice(0, 10) : 'Non-perishable'}</td>
                    <td className="p-3 font-bold">{b.available_qty}</td>
                    <td className="p-3">
                      {b.is_expired ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 font-bold">EXPIRED</span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-bold">Active FEFO</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: LOW STOCK */}
      {tab === 'low_stock' && (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="p-3">SKU</th>
                <th className="p-3">Product</th>
                <th className="p-3">Available</th>
                <th className="p-3">Reorder Level</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(summary?.lowStock || []).map((item: any) => (
                <tr key={item.id}>
                  <td className="p-3 font-mono">{item.sku}</td>
                  <td className="p-3 font-semibold">{item.product_name} ({item.variant_name})</td>
                  <td className="p-3 font-bold text-rose-600">{item.stock_on_hand - item.stock_reserved}</td>
                  <td className="p-3">{item.reorder_level}</td>
                  <td className="p-3">
                    <button onClick={() => quickRestock(item.id, item.sku)} className="px-3 py-1.5 rounded-lg bg-brand-green text-white font-bold">
                      +10 Quick Restock
                    </button>
                  </td>
                </tr>
              ))}
              {(summary?.lowStock || []).length === 0 && (
                <tr><td colSpan={5} className="p-8 text-center text-slate-400">All SKUs are above reorder levels.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 4: RECEIVE GRN */}
      {tab === 'grn' && (
        <div className="space-y-6">
          <form onSubmit={submitGrn} className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 font-display font-bold text-base text-slate-900">
                <Truck className="w-5 h-5 text-brand-green" /> Goods Receipt &amp; Batch Entry (GRN)
              </div>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
                Accepted Stock Qty: {Math.max(0, grnQty - grnRejectedQty + grnFreeQty)} units
              </span>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Supplier *</label>
                <select value={grnSupplierId} onChange={(e) => setGrnSupplierId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                  {suppliers.map((s) => <option key={s.id} value={s.id}>{s.supplier_code ? `${s.supplier_code} — ` : ''}{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Supplier Invoice No. *</label>
                <input required value={grnInvoice} onChange={(e) => setGrnInvoice(e.target.value)} placeholder="INV-2026-001" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Location ID</label>
                <input value={grnLocation} onChange={(e) => setGrnLocation(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Shelf / Bin</label>
                <input value={grnShelfBin} onChange={(e) => setGrnShelfBin(e.target.value)} placeholder="A-03" className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono" />
              </div>
              <div className="sm:col-span-2">
                <label className="font-semibold block mb-1">SKU / Product Variant *</label>
                <select value={grnVariantId} onChange={(e) => setGrnVariantId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                  {allVariants.map((v) => <option key={v.id} value={v.id}>{v.sku} — {v.productName} ({v.variant_name})</option>)}
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Batch / Lot *</label>
                <input required value={grnBatch} onChange={(e) => setGrnBatch(e.target.value)} placeholder="BATCH-2026-A" className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Receipt Status</label>
                <select value={grnStatus} onChange={(e) => setGrnStatus(e.target.value as any)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                  <option value="posted">Posted (Update Stock Immediately)</option>
                  <option value="draft">Draft (Hold for Inspection)</option>
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Manufacture Date</label>
                <input type="date" value={grnMfgDate} onChange={(e) => setGrnMfgDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Expiry Date</label>
                <input type="date" value={grnExpiry} onChange={(e) => setGrnExpiry(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Billed Qty *</label>
                <input required type="number" min={1} value={grnQty} onChange={(e) => setGrnQty(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Free Qty / Rejected Qty</label>
                <div className="flex gap-2">
                  <input type="number" min={0} value={grnFreeQty} onChange={(e) => setGrnFreeQty(Number(e.target.value))} className="w-1/2 px-3 py-2 rounded-xl border border-slate-200" title="Free Qty Accepted" />
                  <input type="number" min={0} value={grnRejectedQty} onChange={(e) => setGrnRejectedQty(Number(e.target.value))} className="w-1/2 px-3 py-2 rounded-xl border border-slate-200" title="Rejected Qty" />
                </div>
              </div>
              <div>
                <label className="font-semibold block mb-1">Invoice Unit Cost (₹) *</label>
                <input required type="number" min={0} step="any" value={grnCost} onChange={(e) => setGrnCost(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Line Tax Amount (₹)</label>
                <input type="number" min={0} step="any" value={grnTaxAmt} onChange={(e) => setGrnTaxAmt(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Batch MRP (₹)</label>
                <input type="number" min={0} step="any" value={grnBatchMrp} onChange={(e) => setGrnBatchMrp(e.target.value)} placeholder="Pack label MRP" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
            </div>
            <button type="submit" className="px-6 py-3 rounded-full bg-brand-green text-white font-bold text-xs">
              {grnStatus === 'draft' ? 'Save GRN as Draft' : 'Post GRN & Update FEFO Stock'}
            </button>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-xs">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="p-3">GRN #</th>
                  <th className="p-3">Supplier / Invoice</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Total</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {grns.map((g) => (
                  <tr key={g.id}>
                    <td className="p-3 font-mono font-bold">{g.grn_number}</td>
                    <td className="p-3">{g.supplier_name} • <span className="font-mono">{g.supplier_invoice_no || '—'}</span></td>
                    <td className="p-3 uppercase font-bold">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] ${g.status === 'posted' ? 'bg-emerald-50 text-emerald-700' : g.status === 'draft' ? 'bg-amber-50 text-amber-800' : 'bg-rose-50 text-rose-700'}`}>
                        {g.status}
                      </span>
                    </td>
                    <td className="p-3 font-bold">{formatINR(g.total_amount)}</td>
                    <td className="p-3 flex gap-2">
                      {g.status === 'draft' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/v1/procurement/grns/${g.id}/post`, { method: 'POST', token });
                            setMsg(`GRN ${g.grn_number} posted to stock!`);
                            loadData();
                          }}
                          className="px-2.5 py-1 rounded-lg bg-brand-green text-white font-bold"
                        >
                          Post
                        </button>
                      )}
                      {g.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await apiFetch(`/api/v1/procurement/grns/${g.id}/cancel`, { method: 'POST', token, body: JSON.stringify({ reason: 'Cancelled from Inventory UI' }) });
                              setMsg(`GRN ${g.grn_number} cancelled with reversal ledger.`);
                              loadData();
                            } catch (e: any) {
                              setMsg(e.message);
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-bold"
                        >
                          Cancel / Reverse
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: ONE-TIME OPENING STOCK CUTOVER */}
      {tab === 'opening_stock' && (
        <div className="space-y-6">
          <form onSubmit={submitOpeningStock} className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 text-xs">
            <div className="font-display font-bold text-base text-slate-900">One-Time Opening Stock Cutover</div>
            <p className="text-slate-500">Load reconciled starting inventory once per SKU + Location + Batch. Expired batches are blocked automatically.</p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label className="font-semibold block mb-1">SKU / Variant *</label>
                <select value={openVariantId} onChange={(e) => setOpenVariantId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                  {allVariants.map((v) => <option key={v.id} value={v.id}>{v.sku} — {v.productName}</option>)}
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Location ID *</label>
                <input required value={openLocation} onChange={(e) => setOpenLocation(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Batch / Lot *</label>
                <input required value={openBatch} onChange={(e) => setOpenBatch(e.target.value)} placeholder="OPEN-BATCH-01" className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Expiry Date</label>
                <input type="date" value={openExpiry} onChange={(e) => setOpenExpiry(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Opening Qty *</label>
                <input required type="number" min={1} value={openQty} onChange={(e) => setOpenQty(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Reserved Qty</label>
                <input type="number" min={0} value={openReserved} onChange={(e) => setOpenReserved(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Unit Cost (₹) / As Of Date</label>
                <div className="flex gap-2">
                  <input type="number" min={0} step="any" value={openCost} onChange={(e) => setOpenCost(Number(e.target.value))} className="w-1/2 px-3 py-2 rounded-xl border border-slate-200" />
                  <input type="date" value={openAsOf} onChange={(e) => setOpenAsOf(e.target.value)} className="w-1/2 px-3 py-2 rounded-xl border border-slate-200" />
                </div>
              </div>
            </div>
            <button type="submit" className="px-6 py-2.5 rounded-full bg-slate-900 text-white font-bold">
              Record One-Time Opening Stock
            </button>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-xs">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="p-3">SKU</th>
                  <th className="p-3">Location / Batch</th>
                  <th className="p-3">Expiry</th>
                  <th className="p-3">Opening / Reserved</th>
                  <th className="p-3">As Of Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {openingEntries.map((e) => (
                  <tr key={e.id}>
                    <td className="p-3 font-mono font-bold">{e.sku}</td>
                    <td className="p-3">{e.location_code} / <span className="font-mono">{e.batch_number}</span></td>
                    <td className="p-3">{e.expiry_date || 'N/A'}</td>
                    <td className="p-3 font-bold">{e.opening_qty} (res: {e.reserved_qty})</td>
                    <td className="p-3">{e.as_of_date}</td>
                  </tr>
                ))}
                {openingEntries.length === 0 && (
                  <tr><td colSpan={5} className="p-6 text-center text-slate-400">No opening stock cutover records yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: MOVEMENTS LEDGER */}
      {tab === 'movements' && (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="p-3">Time</th>
                <th className="p-3">SKU &amp; Product</th>
                <th className="p-3">Type</th>
                <th className="p-3">Delta</th>
                <th className="p-3">Balance After</th>
                <th className="p-3">Reference / Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className="p-3 text-slate-500">{new Date(m.created_at).toLocaleString('en-IN')}</td>
                  <td className="p-3 font-semibold">{m.sku} — {m.product_name}</td>
                  <td className="p-3 uppercase font-mono">{m.movement_type}</td>
                  <td className={`p-3 font-bold ${m.quantity_delta > 0 ? 'text-brand-green' : 'text-rose-600'}`}>
                    {m.quantity_delta > 0 ? `+${m.quantity_delta}` : m.quantity_delta}
                  </td>
                  <td className="p-3 font-bold">{m.balance_after}</td>
                  <td className="p-3 text-slate-500">{m.reference_id || m.notes || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {adjVariant && (
        <div className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-4">
          <form onSubmit={submitAdjustment} className="bg-white rounded-3xl p-6 max-w-md w-full space-y-3 text-xs">
            <h3 className="font-display font-bold text-base text-slate-900">Adjust Stock: {adjVariant.productName}</h3>
            <p className="text-slate-500">SKU: {adjVariant.sku} • Current On-Hand: {adjVariant.stock_on_hand}</p>
            <select value={adjType} onChange={(e) => setAdjType(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
              <option value="adjustment_in">Stock Addition (+)</option>
              <option value="adjustment_out">Stock Deduction (-)</option>
              <option value="damage_writeoff">Damaged Goods Write-Off (-)</option>
              <option value="expiry_writeoff">Expired Goods Write-Off (-)</option>
              <option value="transfer_in">Store Transfer In (+)</option>
              <option value="transfer_out">Store Transfer Out (-)</option>
              <option value="quarantine">Quarantine Hold (-)</option>
              <option value="reversal">Ledger Reversal (-)</option>
            </select>
            <input required type="number" min={1} value={adjDelta} onChange={(e) => setAdjDelta(Number(e.target.value))} placeholder="Quantity" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
            <input value={adjBatch} onChange={(e) => setAdjBatch(e.target.value)} placeholder="Batch # (optional for additions)" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
            <input type="date" value={adjExpiry} onChange={(e) => setAdjExpiry(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
            <input value={adjNotes} onChange={(e) => setAdjNotes(e.target.value)} placeholder="Reason / Audit Note" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setAdjVariant(null)} className="flex-1 py-2.5 rounded-xl border border-slate-200 font-bold">Cancel</button>
              <button type="submit" className="flex-1 py-2.5 rounded-xl bg-brand-green text-white font-bold">Save Adjustment</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
