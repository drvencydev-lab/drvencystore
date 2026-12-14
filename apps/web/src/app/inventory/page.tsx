'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownUp,
  Boxes,
  CheckCircle2,
  ClipboardList,
  PackagePlus,
  RefreshCw,
  Search,
  Truck,
} from 'lucide-react';
import { API_BASE, apiFetch, FAVICON_MARK_SRC, formatINR } from '@/lib/api';
import { useStore } from '@/lib/store';

type InvTab = 'stock' | 'batches' | 'low_stock' | 'movements' | 'grn';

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
  const [grnSupplierId, setGrnSupplierId] = useState('');
  const [grnInvoice, setGrnInvoice] = useState('');
  const [grnVariantId, setGrnVariantId] = useState('');
  const [grnBatch, setGrnBatch] = useState('');
  const [grnExpiry, setGrnExpiry] = useState('');
  const [grnQty, setGrnQty] = useState(20);
  const [grnCost, setGrnCost] = useState(500);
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

      const [sum, pr, bat, mov, sup] = await Promise.all([
        apiFetch('/api/v1/inventory/summary', { token }),
        apiFetch('/api/v1/catalog/products?limit=200&includeAll=true', { token }),
        apiFetch(batchUrl, { token }),
        apiFetch('/api/v1/inventory/movements?limit=60', { token }),
        apiFetch('/api/v1/procurement/suppliers', { token }).catch(() => ({ suppliers: [] })),
      ]);
      setSummary(sum);
      setProducts(pr.products || []);
      setBatches(bat.batches || []);
      setMovements(mov.movements || []);
      setSuppliers(sup.suppliers || []);
      if (!grnSupplierId && sup.suppliers?.[0]?.id) setGrnSupplierId(sup.suppliers[0].id);
      if (!grnVariantId && pr.products?.[0]?.variants?.[0]?.id) setGrnVariantId(pr.products[0].variants[0].id);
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

  const quickLogin = async (email: string) => {
    const res = await apiFetch('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password: 'Venky@2026' }),
    });
    setSession({ token: res.accessToken, user: res.user });
  };

  if (!hasInventoryRole) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-4">
          <img src={FAVICON_MARK_SRC} alt="" className="w-14 h-14 mx-auto rounded-2xl" />
          <h1 className="font-display text-2xl font-extrabold text-slate-900">Inventory Management Login</h1>
          <p className="text-xs text-slate-500">Sign in as Inventory Manager, Store Manager, or Owner.</p>
          <button onClick={() => quickLogin('inventory@drvenkyspetstore.com')} className="w-full py-3 rounded-full bg-brand-green text-white font-bold text-sm">
            Sign in as Inventory Manager (Kiran Kumar)
          </button>
          <button onClick={() => quickLogin('admin@drvenkyspetstore.com')} className="w-full py-3 rounded-full bg-brand-ink text-white font-bold text-sm">
            Sign in as Owner / Super Admin
          </button>
        </div>
      </div>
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
          items: [
            {
              variantId: grnVariantId,
              batchNumber: grnBatch || `BATCH-${Date.now().toString().slice(-5)}`,
              expiryDate: grnExpiry || undefined,
              receivedQty: grnQty,
              unitCost: grnCost,
            },
          ],
        }),
      });
      setMsg(`GRN ${res.grn.grn_number} received & FEFO batch added!`);
      setGrnInvoice('');
      setGrnBatch('');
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
      <div className="bg-brand-ink text-white rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src={FAVICON_MARK_SRC} alt="" className="w-10 h-10 rounded-xl bg-white p-0.5" />
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold flex items-center gap-2">
              Inventory &amp; FEFO Warehouse Control
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${liveConnected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                {liveConnected ? '● Live Sync' : '○ Offline'}
              </span>
            </h1>
            <p className="text-xs text-slate-300">Shared real-time stock across Storefront &amp; Retail POS</p>
          </div>
        </div>
        <button onClick={loadData} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold">
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Total On-Hand Units</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{summary?.valuation?.total_units || 0}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Cost Valuation</div>
          <div className="text-2xl font-extrabold text-brand-green mt-1">{formatINR(summary?.valuation?.cost_valuation)}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Retail Valuation</div>
          <div className="text-2xl font-extrabold text-brand-blue mt-1">{formatINR(summary?.valuation?.retail_valuation)}</div>
        </div>
        <div className="bg-amber-50 rounded-2xl border border-amber-200 p-4">
          <div className="text-xs font-bold text-amber-800">Low Stock Alerts</div>
          <div className="text-2xl font-extrabold text-amber-900 mt-1">{summary?.lowStock?.length || 0} SKUs</div>
        </div>
        <div className="bg-rose-50 rounded-2xl border border-rose-200 p-4">
          <div className="text-xs font-bold text-rose-700">Expiring ≤ 30d / Expired</div>
          <div className="text-2xl font-extrabold text-rose-900 mt-1">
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
          ['grn', 'Receive Stock (GRN)', PackagePlus],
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
          <div className="bg-white rounded-3xl border border-slate-200 overflow-x-auto">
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

          <div className="bg-white rounded-3xl border border-slate-200 overflow-x-auto">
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
        <form onSubmit={submitGrn} className="bg-white rounded-3xl border border-slate-200 p-6 max-w-2xl space-y-4">
          <div className="flex items-center gap-2 font-display font-bold text-base text-slate-900">
            <Truck className="w-5 h-5 text-brand-green" /> Receive Goods Received Note (GRN)
          </div>
          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-semibold block mb-1">Supplier</label>
              <select value={grnSupplierId} onChange={(e) => setGrnSupplierId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="font-semibold block mb-1">Supplier Invoice #</label>
              <input value={grnInvoice} onChange={(e) => setGrnInvoice(e.target.value)} placeholder="INV-2026-001" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
            </div>
            <div className="sm:col-span-2">
              <label className="font-semibold block mb-1">Product Variant</label>
              <select value={grnVariantId} onChange={(e) => setGrnVariantId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                {allVariants.map((v) => <option key={v.id} value={v.id}>{v.sku} — {v.productName} ({v.variant_name})</option>)}
              </select>
            </div>
            <div>
              <label className="font-semibold block mb-1">Batch Number</label>
              <input value={grnBatch} onChange={(e) => setGrnBatch(e.target.value)} placeholder="BATCH-2026-A" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
            </div>
            <div>
              <label className="font-semibold block mb-1">Expiry Date</label>
              <input type="date" value={grnExpiry} onChange={(e) => setGrnExpiry(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
            </div>
            <div>
              <label className="font-semibold block mb-1">Received Qty</label>
              <input required type="number" min={1} value={grnQty} onChange={(e) => setGrnQty(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
            </div>
            <div>
              <label className="font-semibold block mb-1">Unit Purchase Cost (₹)</label>
              <input required type="number" min={1} value={grnCost} onChange={(e) => setGrnCost(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
            </div>
          </div>
          <button type="submit" className="px-6 py-3 rounded-full bg-brand-green text-white font-bold text-xs">
            Post GRN &amp; Update FEFO Stock
          </button>
        </form>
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
