'use client';

import React, { useEffect, useRef, useState } from 'react';
import { StaffLoginForm } from '@/components/StaffLoginForm';
import Link from 'next/link';
import {
  Barcode,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Download,
  PauseCircle,
  PlayCircle,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingBag,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { API_BASE, apiFetch, FAVICON_MARK_SRC, formatINR } from '@/lib/api';
import { useStore } from '@/lib/store';

interface PosCartItem {
  variantId: string;
  productName: string;
  variantName: string;
  sku: string;
  unitPrice: number;
  quantity: number;
  discountPercent: number;
  maxQty?: number;
  taxRate?: number;
  taxInclusive?: boolean;
}

export default function PosPage() {
  const { session, setSession } = useStore();
  const [dash, setDash] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [barcode, setBarcode] = useState('');
  const [cart, setCart] = useState<PosCartItem[]>([]);
  const [heldBills, setHeldBills] = useState<any[]>([]);
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [customerMatches, setCustomerMatches] = useState<any[]>([]);
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');
  const [newCustPetName, setNewCustPetName] = useState('');
  const [newCustSpecies, setNewCustSpecies] = useState<'dog' | 'cat'>('dog');
  const [newCustBreed, setNewCustBreed] = useState('');
  const [newCustSaving, setNewCustSaving] = useState(false);
  const [deferredPwaPrompt, setDeferredPwaPrompt] = useState<any>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showPwaHelp, setShowPwaHelp] = useState(false);
  const [billDiscount, setBillDiscount] = useState(0);
  const [deliveryCharge, setDeliveryCharge] = useState(0);
  const [payMethod, setPayMethod] = useState<'cash' | 'upi' | 'debit_card' | 'credit_card' | 'split'>('upi');
  const [splitCash, setSplitCash] = useState(0);
  const [splitUpi, setSplitUpi] = useState(0);
  const [splitCard, setSplitCard] = useState(0);
  const [receipt, setReceipt] = useState<any>(null);
  const [shiftModal, setShiftModal] = useState<'open' | 'close' | null>(null);
  const [shiftCash, setShiftCash] = useState(2000);
  const [returnOrderId, setReturnOrderId] = useState('');
  const [returnReason, setReturnReason] = useState('Customer exchange');
  const [returnRefundAmt, setReturnRefundAmt] = useState(0);
  const [returnMethod, setReturnMethod] = useState<'cash' | 'upi' | 'debit_card' | 'store_credit'>('cash');
  const [returnRestock, setReturnRestock] = useState(true);
  const [showReturn, setShowReturn] = useState(false);
  const [showCashMove, setShowCashMove] = useState(false);
  const [cashMoveType, setCashMoveType] = useState<'expense' | 'withdrawal' | 'deposit'>('expense');
  const [cashMoveAmt, setCashMoveAmt] = useState(0);
  const [cashMoveReason, setCashMoveReason] = useState('');
  const [liveConnected, setLiveConnected] = useState(false);
  const [msg, setMsg] = useState('');
  const barcodeRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const token = session?.token;

  const loadPosData = async () => {
    if (!token) return;
    try {
      const [d, p, h] = await Promise.all([
        apiFetch('/api/v1/pos/dashboard', { token }),
        apiFetch('/api/v1/catalog/products?limit=200&channel=pos', { token }),
        apiFetch('/api/v1/pos/held-bills', { token }),
      ]);
      setDash(d);
      setProducts(p.products || []);
      setHeldBills(h.heldBills || []);
    } catch (e: any) {
      setMsg(e.message);
    }
  };

  useEffect(() => {
    loadPosData();
  }, [token]);

  // Real-time SSE sync across POS counters & online orders
  useEffect(() => {
    if (!token) return;
    const es = new EventSource(`${API_BASE}/api/v1/events/stream`);
    es.onopen = () => setLiveConnected(true);
    es.onmessage = () => {
      loadPosData();
    };
    es.onerror = () => setLiveConnected(false);
    return () => es.close();
  }, [token]);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
    setIsStandalone(window.matchMedia?.('(display-mode: standalone)').matches || false);
    const onPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPwaPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  useEffect(() => {
    const q = customerPhone.trim() || customerName.trim();
    if (!token || selectedCustomer || q.length < 2) {
      setCustomerMatches([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch(`/api/v1/crm/customers?search=${encodeURIComponent(q)}`, { token });
        setCustomerMatches((res.customers || []).slice(0, 5));
      } catch {
        setCustomerMatches([]);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [customerPhone, customerName, token, selectedCustomer]);

  // Counter Keyboard Shortcuts (F2 Search, F4 Hold, F8 Checkout, F9 Barcode)
  const holdRef = useRef<() => void>(() => {});
  const checkoutRef = useRef<() => void>(() => {});
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F2') { e.preventDefault(); searchRef.current?.focus(); }
      if (e.key === 'F4') { e.preventDefault(); holdRef.current(); }
      if (e.key === 'F8') { e.preventDefault(); checkoutRef.current(); }
      if (e.key === 'F9') { e.preventDefault(); barcodeRef.current?.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!session || !session.user.roles.some((r) => ['super_admin', 'business_owner', 'store_manager', 'cashier'].includes(r))) {
    return (
      <StaffLoginForm
        title="Retail POS Counter Login"
        subtitle="Sign in with a Cashier, Store Manager, or Admin account to open the billing counter."
      />
    );
  }

  const addVariantToCart = (v: any, productName: string) => {
    const unitPrice = Number(v.effective_pos_price ?? v.pos_price ?? v.sale_price ?? v.selling_price);
    const maxQty =
      v.stock_on_hand !== undefined
        ? Math.max(0, Number(v.stock_on_hand) - Number(v.stock_reserved || 0))
        : undefined;
    if (maxQty !== undefined && maxQty <= 0) {
      setMsg(`${productName} (${v.variant_name}) has no available stock.`);
      return;
    }
    const taxRate = Number(v.gst_rate ?? 0);
    const taxInclusive = v.tax_inclusive !== false;
    setCart((prev) => {
      const idx = prev.findIndex((x) => x.variantId === v.id);
      if (idx >= 0) {
        const nextQty = prev[idx].quantity + 1;
        if (maxQty !== undefined && nextQty > maxQty) {
          setMsg(`Only ${maxQty} available for ${productName} (${v.variant_name}).`);
          return prev;
        }
        return prev.map((x, i) => (i === idx ? { ...x, quantity: nextQty, maxQty } : x));
      }
      return [
        ...prev,
        {
          variantId: v.id,
          productName,
          variantName: v.variant_name,
          sku: v.sku,
          unitPrice,
          quantity: 1,
          discountPercent: 0,
          maxQty,
          taxRate,
          taxInclusive,
        },
      ];
    });
  };

  const handleBarcodeScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!barcode.trim()) return;
    try {
      const res = await apiFetch(`/api/v1/catalog/barcode/${encodeURIComponent(barcode.trim())}`);
      addVariantToCart(res.item, res.item.product_name);
      setBarcode('');
      setMsg('');
    } catch (err: any) {
      setMsg(err.message);
    }
  };

  const grossSubtotal = cart.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const itemDiscountTotal = cart.reduce((s, i) => s + i.unitPrice * i.quantity * (i.discountPercent / 100), 0);
  const subtotal = grossSubtotal - itemDiscountTotal;
  const taxEnabled = Boolean(dash?.taxEnabled);
  const taxBreakdown = cart.reduce(
    (acc, i) => {
      const rate = taxEnabled ? Number(i.taxRate || 0) : 0;
      if (rate <= 0) return acc;
      const netLine = i.unitPrice * i.quantity * (1 - i.discountPercent / 100);
      if (i.taxInclusive !== false) {
        acc.inclusive += netLine - netLine / (1 + rate / 100);
      } else {
        acc.exclusive += (netLine * rate) / 100;
      }
      return acc;
    },
    { inclusive: 0, exclusive: 0 },
  );
  const inclusiveTax = Number(taxBreakdown.inclusive.toFixed(2));
  const exclusiveTax = Number(taxBreakdown.exclusive.toFixed(2));
  const totalDiscount = Number((itemDiscountTotal + billDiscount).toFixed(2));
  const grandTotal = Math.max(0, Number((subtotal + exclusiveTax - billDiscount + deliveryCharge).toFixed(2)));
  const estimatedTax = Number((inclusiveTax + exclusiveTax).toFixed(2));

  const maxStaffDisc =
    session.user.roles.includes('super_admin') || session.user.roles.includes('business_owner')
      ? 100
      : Number(session.user.maxDiscountPercent || 0);

  const handleInstallPosPwa = async () => {
    if (deferredPwaPrompt) {
      deferredPwaPrompt.prompt();
      await deferredPwaPrompt.userChoice;
      setDeferredPwaPrompt(null);
    } else {
      setShowPwaHelp(true);
    }
  };

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustName.trim() || !newCustPhone.trim()) return;
    setNewCustSaving(true);
    setMsg('');
    try {
      const res = await apiFetch('/api/v1/crm/customers', {
        method: 'POST',
        token,
        body: JSON.stringify({
          fullName: newCustName.trim(),
          phone: newCustPhone.trim(),
          email: newCustEmail.trim() || undefined,
          petName: newCustPetName.trim() || undefined,
          species: newCustSpecies,
          breed: newCustBreed.trim() || undefined,
          whatsappOptIn: true,
        }),
      });
      setSelectedCustomer(res.customer);
      setCustomerName(res.customer.full_name);
      setCustomerPhone(res.customer.phone);
      setCustomerMatches([]);
      setShowNewCustomer(false);
      setNewCustName('');
      setNewCustPhone('');
      setNewCustEmail('');
      setNewCustPetName('');
      setNewCustBreed('');
      setMsg(`Customer ${res.customer.full_name} saved to CRM & attached to bill.`);
    } catch (err: any) {
      setMsg(err.message);
    } finally {
      setNewCustSaving(false);
    }
  };

  const handleHoldBill = async () => {
    if (!cart.length) return;
    await apiFetch('/api/v1/pos/held-bills', {
      method: 'POST',
      token,
      body: JSON.stringify({
        label: customerName || customerPhone || `Hold ${new Date().toLocaleTimeString()}`,
        shiftId: dash?.activeShift?.id,
        customerId: selectedCustomer?.id || undefined,
        payload: { cart, customerName, customerPhone, selectedCustomer, billDiscount, deliveryCharge },
      }),
    });
    setCart([]);
    setSelectedCustomer(null);
    setCustomerName('');
    setCustomerPhone('');
    setBillDiscount(0);
    setDeliveryCharge(0);
    loadPosData();
  };

  const resumeHeldBill = async (hb: any) => {
    const p = hb.payload;
    setCart(p.cart || []);
    setSelectedCustomer(p.selectedCustomer || null);
    setCustomerName(p.customerName || '');
    setCustomerPhone(p.customerPhone || '');
    setBillDiscount(p.billDiscount || 0);
    setDeliveryCharge(p.deliveryCharge || 0);
    await apiFetch(`/api/v1/pos/held-bills/${hb.id}`, { method: 'DELETE', token });
    loadPosData();
  };

  const handleCheckout = async () => {
    if (!cart.length) return;
    setMsg('');
    try {
      const payments =
        payMethod === 'split'
          ? [
              ...(splitCash > 0 ? [{ method: 'cash', amount: splitCash }] : []),
              ...(splitUpi > 0 ? [{ method: 'upi', amount: splitUpi }] : []),
              ...(splitCard > 0 ? [{ method: 'debit_card', amount: splitCard }] : []),
            ]
          : [{ method: payMethod, amount: grandTotal }];

      if (payMethod === 'split') {
        const splitTotal = payments.reduce((sum, p) => sum + Number(p.amount), 0);
        if (splitTotal + 0.01 < grandTotal) {
          setMsg(`Split total (${formatINR(splitTotal)}) is less than Grand Total (${formatINR(grandTotal)}).`);
          return;
        }
      }

      const res = await apiFetch('/api/v1/pos/checkout', {
        method: 'POST',
        token,
        body: JSON.stringify({
          idempotencyKey: `pos-${Date.now()}`,
          shiftId: dash?.activeShift?.id,
          customerId: selectedCustomer?.id || undefined,
          customerPhone: customerPhone.trim() || undefined,
          customerName: customerName.trim() || undefined,
          items: cart.map((c) => ({ variantId: c.variantId, quantity: c.quantity, discountPercent: c.discountPercent })),
          discountAmount: billDiscount,
          deliveryCharge,
          payments,
        }),
      });
      setReceipt(res);
      setCart([]);
      setSelectedCustomer(null);
      setCustomerName('');
      setCustomerPhone('');
      setBillDiscount(0);
      setDeliveryCharge(0);
      setSplitCash(0);
      setSplitUpi(0);
      setSplitCard(0);
      loadPosData();
    } catch (err: any) {
      setMsg(err.message);
    }
  };
  holdRef.current = handleHoldBill;
  checkoutRef.current = handleCheckout;

  const handleShiftSubmit = async () => {
    if (shiftModal === 'open') {
      await apiFetch('/api/v1/pos/shifts/open', { method: 'POST', token, body: JSON.stringify({ openingCash: shiftCash }) });
    } else if (shiftModal === 'close' && dash?.activeShift?.id) {
      await apiFetch(`/api/v1/pos/shifts/${dash.activeShift.id}/close`, { method: 'POST', token, body: JSON.stringify({ actualCash: shiftCash }) });
    }
    setShiftModal(null);
    loadPosData();
  };

  const handleCashMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dash?.activeShift?.id) return;
    try {
      await apiFetch(`/api/v1/pos/shifts/${dash.activeShift.id}/cash-movement`, {
        method: 'POST',
        token,
        body: JSON.stringify({ movementType: cashMoveType, amount: cashMoveAmt, reason: cashMoveReason }),
      });
      setShowCashMove(false);
      setCashMoveAmt(0);
      setCashMoveReason('');
      loadPosData();
    } catch (err: any) {
      setMsg(err.message);
    }
  };

  const reprintBill = async (orderId: string) => {
    try {
      const res = await apiFetch(`/api/v1/pos/bills/${orderId}`, { token });
      setReceipt(res);
    } catch (err: any) {
      setMsg(err.message);
    }
  };

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/v1/pos/returns', {
        method: 'POST',
        token,
        body: JSON.stringify({
          orderId: returnOrderId.trim(),
          returnType: 'return',
          reason: returnReason,
          refundAmount: Number(returnRefundAmt || 0),
          refundMethod: returnMethod,
          restockInventory: returnRestock,
          shiftId: dash?.activeShift?.id,
        }),
      });
      setMsg(`Return ${res.returnRecord.return_number} processed (${formatINR(returnRefundAmt)} via ${returnMethod})${returnRestock ? ' & stock restocked' : ''}.`);
      setReturnOrderId('');
      setReturnRefundAmt(0);
      setShowReturn(false);
      loadPosData();
    } catch (err: any) {
      setMsg(err.message);
    }
  };

  const filteredProducts = products.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const tokens = q.split(/\s+/).filter(Boolean);
    const haystack = [
      p.name,
      p.sku,
      p.brand_name,
      p.category_name,
      ...(p.variants || []).map((v: any) => `${v.sku || ''} ${v.variant_name || ''} ${v.barcode || ''}`),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return tokens.every((t) => haystack.includes(t));
  });

  return (
    <div className="min-h-screen bg-slate-100 p-3 md:p-5 space-y-4">
      {/* Top POS Dashboard Strip */}
      <div className="bg-brand-ink text-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-3">
          <img src={FAVICON_MARK_SRC} alt="" className="w-9 h-9 rounded-xl bg-white p-0.5" />
          <div>
            <div className="font-display font-bold text-base flex items-center gap-2">
              Dr. Venky&apos;s Retail POS
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${liveConnected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                {liveConnected ? '● Live Sync' : '○ Connecting'}
              </span>
            </div>
            <div className="text-[11px] text-slate-300">
              Cashier: {dash?.currentCashier || session.user.fullName} •{' '}
              {dash?.activeShift ? `Shift Open (Expected Cash: ${formatINR(dash.activeShift.expected_cash)})` : 'No Active Shift'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="px-3 py-1.5 rounded-xl bg-white/10">Today: <strong>{formatINR(dash?.kpis?.todays_sales)}</strong></div>
          <div className="px-3 py-1.5 rounded-xl bg-white/10">Bills: <strong>{dash?.kpis?.total_transactions || 0}</strong></div>
          <div className="px-3 py-1.5 rounded-xl bg-white/10">Cash: <strong>{formatINR(dash?.collections?.cash)}</strong></div>
          <div className="px-3 py-1.5 rounded-xl bg-white/10">UPI: <strong>{formatINR(dash?.collections?.upi)}</strong></div>
          <div className="px-3 py-1.5 rounded-xl bg-white/10">Card: <strong>{formatINR(dash?.collections?.card)}</strong></div>

          {!dash?.activeShift ? (
            <button onClick={() => setShiftModal('open')} className="px-3.5 py-2 rounded-xl bg-brand-green font-bold">Open Shift</button>
          ) : (
            <>
              <button onClick={() => setShowCashMove(!showCashMove)} className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 font-semibold">
                Cash In/Out
              </button>
              <button onClick={() => { setShiftCash(Number(dash.activeShift.expected_cash)); setShiftModal('close'); }} className="px-3.5 py-2 rounded-xl bg-brand-orange font-bold">
                Close Shift
              </button>
            </>
          )}
          <button onClick={() => setShowReturn(!showReturn)} className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 inline-flex items-center gap-1">
            <RotateCcw className="w-3.5 h-3.5" /> Return
          </button>
          {!isStandalone && (
            <button onClick={handleInstallPosPwa} className="px-3 py-2 rounded-xl bg-brand-blue hover:bg-brand-blue-dark font-bold inline-flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5" /> Install POS App
            </button>
          )}
          <button onClick={loadPosData} className="p-2 rounded-xl bg-white/10 hover:bg-white/20"><RefreshCw className="w-4 h-4" /></button>
        </div>
      </div>

      {msg && <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs font-semibold text-amber-900 no-print">{msg}</div>}

      {/* Main Counter Grid */}
      <div className="grid lg:grid-cols-12 gap-4 no-print">
        {/* Left: Barcode + Instant Search + Product Grid with Thumbnails */}
        <div className="lg:col-span-6 space-y-3">
          <div className="bg-white rounded-2xl border border-slate-200 p-3 grid sm:grid-cols-2 gap-2.5">
            <form onSubmit={handleBarcodeScan} className="relative">
              <Barcode className="w-4 h-4 text-brand-green absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                ref={barcodeRef}
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="Scan Barcode or Enter SKU + Enter"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-emerald-50/70 border border-brand-green/30 text-sm font-mono focus:outline-none"
              />
            </form>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                ref={searchRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Type 2+ letters: name, brand, SKU (F2)..."
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-brand-green focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[65vh] overflow-y-auto pr-1">
            {filteredProducts.map((p) => {
              const variants = p.variants || [];
              if (!variants.length) return null;
              const v0 = variants[0];
              const avail0 = Number(v0.stock_on_hand - v0.stock_reserved);
              const thumb = (Array.isArray(p.images) && p.images[0]) || FAVICON_MARK_SRC;
              return (
                <div
                  key={p.id}
                  className="bg-white rounded-2xl border border-slate-200 p-3 hover:border-brand-green hover:shadow-md transition flex flex-col justify-between gap-2"
                >
                  <button
                    type="button"
                    disabled={avail0 <= 0}
                    onClick={() => addVariantToCart(v0, p.name)}
                    className="flex items-start gap-2.5 text-left disabled:opacity-50"
                  >
                    <img
                      src={thumb}
                      alt={p.name}
                      className="w-12 h-12 rounded-xl object-contain bg-slate-50 border border-slate-100 p-1 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1 flex-wrap">
                        <span className="text-[10px] font-mono text-slate-400 truncate">
                          {v0.sku} • Avail: {avail0}
                        </span>
                        {Number(v0.stock_reserved || 0) > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[9px] font-bold">
                            Held: {v0.stock_reserved}
                          </span>
                        )}
                      </div>
                      <div className="font-display font-bold text-xs text-slate-900 line-clamp-2 mt-0.5">{p.name}</div>
                    </div>
                  </button>
                  <div className="space-y-1.5">
                    {variants.length > 1 ? (
                      <div className="flex flex-wrap gap-1">
                        {variants.map((vr: any) => (
                          <button
                            key={vr.id}
                            type="button"
                            disabled={vr.stock_on_hand - vr.stock_reserved <= 0}
                            onClick={() => addVariantToCart(vr, p.name)}
                            className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-brand-green hover:text-white text-[10px] font-bold transition disabled:opacity-50"
                          >
                            {vr.size_label || vr.variant_name} • {formatINR(vr.pos_price ?? vr.sale_price ?? vr.selling_price)}
                            {Number(vr.stock_reserved || 0) > 0 ? ` (${vr.stock_reserved} held)` : ''}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={avail0 <= 0}
                        onClick={() => addVariantToCart(v0, p.name)}
                        className="w-full text-right text-sm font-extrabold text-brand-green tabular-nums"
                      >
                        {formatINR(v0.pos_price ?? v0.sale_price ?? v0.selling_price)}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {dash?.recentBills?.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-3">
              <div className="text-xs font-bold text-slate-700 mb-2">Recent Counter Bills (1-Click Reprint)</div>
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                {dash.recentBills.slice(0, 6).map((b: any) => (
                  <button
                    key={b.id}
                    onClick={() => reprintBill(b.id)}
                    className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-brand-green text-[11px] font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5"
                  >
                    <Printer className="w-3 h-3 text-slate-500" />
                    <span className="font-mono">{b.invoice_number}</span>
                    <span className="font-bold text-brand-green">{formatINR(b.total_amount)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {heldBills.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-3">
              <div className="text-xs font-bold text-slate-700 mb-2">Held Bills ({heldBills.length})</div>
              <div className="flex flex-wrap gap-2">
                {heldBills.map((hb) => (
                  <button key={hb.id} onClick={() => resumeHeldBill(hb)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900">
                    <PlayCircle className="w-3.5 h-3.5" /> {hb.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Larger, Clearer Billing Panel */}
        <div className="lg:col-span-6 bg-white rounded-3xl border-2 border-slate-200 p-5 flex flex-col justify-between space-y-4 shadow-sm">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-extrabold text-lg text-slate-900 flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-brand-green" /> Current Bill ({cart.length} items)
              </h2>
              <div className="flex gap-1.5">
                <button onClick={handleHoldBill} disabled={!cart.length} className="px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 text-xs font-semibold inline-flex items-center gap-1">
                  <PauseCircle className="w-3.5 h-3.5" /> Hold
                </button>
                <button onClick={() => setCart([])} disabled={!cart.length} className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-semibold">
                  Clear
                </button>
              </div>
            </div>

            {/* CRM Customer Lookup + Add New Customer */}
            <div className="relative space-y-2">
              {selectedCustomer ? (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <UserCheck className="w-4 h-4 text-brand-green shrink-0" />
                    <div className="truncate">
                      <span className="font-bold text-slate-900">{selectedCustomer.full_name}</span>
                      <span className="text-slate-600 ml-1.5">{selectedCustomer.phone}</span>
                      <span className="ml-2 px-1.5 py-0.5 rounded-full bg-white border border-emerald-200 text-[10px] font-bold uppercase text-brand-green-dark">
                        {selectedCustomer.segment || 'customer'} • {selectedCustomer.loyalty_points || 0} pts
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCustomer(null);
                      setCustomerName('');
                      setCustomerPhone('');
                    }}
                    className="p-1 text-slate-500 hover:text-rose-600"
                    title="Clear customer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Phone / Search CRM"
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-brand-green focus:outline-none"
                  />
                  <input
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Customer Name"
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-brand-green focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setNewCustPhone(customerPhone);
                      setNewCustName(customerName);
                      setShowNewCustomer(true);
                    }}
                    className="px-3 py-2 rounded-xl bg-brand-blue hover:bg-brand-blue-dark text-white text-xs font-bold inline-flex items-center gap-1 shrink-0"
                    title="Add New Customer to CRM"
                  >
                    <UserPlus className="w-3.5 h-3.5" /> New
                  </button>
                </div>
              )}

              {customerMatches.length > 0 && !selectedCustomer && (
                <div className="absolute left-0 right-0 top-full mt-1 bg-white rounded-2xl shadow-xl border border-slate-200 p-1.5 z-30 max-h-48 overflow-y-auto">
                  {customerMatches.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelectedCustomer(c);
                        setCustomerName(c.full_name);
                        setCustomerPhone(c.phone);
                        setCustomerMatches([]);
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-emerald-50 flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-bold text-slate-900">{c.full_name}</div>
                        <div className="text-[11px] text-slate-500">{c.phone} {c.email ? `• ${c.email}` : ''}</div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold uppercase text-slate-700">
                        {c.segment} • {formatINR(c.lifetime_value)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto divide-y divide-slate-100">
              {cart.map((item) => {
                const rawLine = item.unitPrice * item.quantity;
                const netLine = rawLine * (1 - item.discountPercent / 100);
                return (
                  <div key={item.variantId} className="pt-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-slate-900 truncate">{item.productName}</div>
                      <div className="text-[11px] text-slate-500">{item.variantName} • {formatINR(item.unitPrice)}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0" title={`Item Discount % (Max ${maxStaffDisc}%)`}>
                      <input
                        type="number"
                        min={0}
                        max={maxStaffDisc}
                        value={item.discountPercent}
                        onChange={(e) => {
                          const val = Math.min(maxStaffDisc, Math.max(0, Number(e.target.value) || 0));
                          setCart((p) => p.map((x) => x.variantId === item.variantId ? { ...x, discountPercent: val } : x));
                        }}
                        className="w-12 px-1.5 py-1 rounded-lg border border-orange-200 bg-orange-50/70 text-center font-bold text-brand-orange-dark text-[11px]"
                      />
                      <span className="text-[10px] font-bold text-slate-500">%</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button onClick={() => setCart((p) => p.map((x) => x.variantId === item.variantId ? { ...x, quantity: Math.max(1, x.quantity - 1) } : x))} className="w-6 h-6 rounded bg-slate-100 font-bold">-</button>
                      <span className="w-6 text-center font-bold">{item.quantity}</span>
                      <button
                        onClick={() =>
                          setCart((p) =>
                            p.map((x) => {
                              if (x.variantId !== item.variantId) return x;
                              const nextQty = x.quantity + 1;
                              if (x.maxQty !== undefined && nextQty > x.maxQty) {
                                setMsg(`Only ${x.maxQty} available for ${x.productName} (${x.variantName}).`);
                                return x;
                              }
                              return { ...x, quantity: nextQty };
                            }),
                          )
                        }
                        className="w-6 h-6 rounded bg-slate-100 font-bold"
                      >
                        +
                      </button>
                    </div>
                    <div className="w-20 text-right shrink-0">
                      <div className="font-bold tabular-nums text-slate-900">{formatINR(netLine)}</div>
                      {item.discountPercent > 0 && (
                        <div className="text-[10px] text-slate-400 line-through tabular-nums">{formatINR(rawLine)}</div>
                      )}
                    </div>
                    <button onClick={() => setCart((p) => p.filter((x) => x.variantId !== item.variantId))} className="text-slate-400 hover:text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                );
              })}
              {cart.length === 0 && <p className="text-center text-xs text-slate-400 py-8">Scan a barcode or tap a product to start billing.</p>}
            </div>
          </div>

          <div className="border-t border-slate-200 pt-3 space-y-3">
            <div className="grid grid-cols-2 gap-2 text-xs">
              <label className="block">
                <span className="text-slate-500">Bill Discount (₹)</span>
                <input type="number" min={0} value={billDiscount} onChange={(e) => setBillDiscount(Number(e.target.value))} className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-slate-200" />
              </label>
              <label className="block">
                <span className="text-slate-500">Delivery Charge (₹)</span>
                <input type="number" min={0} value={deliveryCharge} onChange={(e) => setDeliveryCharge(Number(e.target.value))} className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-slate-200" />
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5 text-xs">
              {(['upi', 'cash', 'debit_card', 'credit_card', 'split'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setPayMethod(m)}
                  className={`px-3 py-1.5 rounded-xl font-bold uppercase border ${payMethod === m ? 'bg-brand-blue text-white border-brand-blue' : 'bg-slate-50 text-slate-700 border-slate-200'}`}
                >
                  {m.replace('_', ' ')}
                </button>
              ))}
            </div>

            {payMethod === 'split' && (
              <div className="space-y-1.5 text-xs">
                <div className="grid grid-cols-3 gap-2">
                  <input type="number" min={0} value={splitCash} onChange={(e) => setSplitCash(Number(e.target.value))} placeholder="Cash ₹" className="px-3 py-2 rounded-xl border border-slate-200" />
                  <input type="number" min={0} value={splitUpi} onChange={(e) => setSplitUpi(Number(e.target.value))} placeholder="UPI ₹" className="px-3 py-2 rounded-xl border border-slate-200" />
                  <input type="number" min={0} value={splitCard} onChange={(e) => setSplitCard(Number(e.target.value))} placeholder="Card ₹" className="px-3 py-2 rounded-xl border border-slate-200" />
                </div>
                <div className="flex justify-between px-1 text-[11px] font-semibold">
                  <span className="text-slate-500">Split Total: {formatINR(splitCash + splitUpi + splitCard)}</span>
                  <span className={splitCash + splitUpi + splitCard + 0.01 < grandTotal ? 'text-rose-600' : 'text-emerald-700'}>
                    {splitCash + splitUpi + splitCard + 0.01 < grandTotal
                      ? `Remaining: ${formatINR(grandTotal - (splitCash + splitUpi + splitCard))}`
                      : `Change: ${formatINR(Math.max(0, splitCash + splitUpi + splitCard - grandTotal))}`}
                  </span>
                </div>
              </div>
            )}

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
              <div className="flex items-center justify-between text-sm font-semibold text-slate-700">
                <span>Gross Subtotal</span>
                <span className="tabular-nums">{formatINR(grossSubtotal)}</span>
              </div>
              <div className="flex items-center justify-between text-base font-bold text-brand-orange-dark">
                <span>Total Discount (Item + Bill)</span>
                <span className="tabular-nums">- {formatINR(totalDiscount)}</span>
              </div>
              {taxEnabled && estimatedTax > 0 && (
                <div className="flex items-center justify-between text-sm font-bold text-slate-700">
                  <span>{exclusiveTax > 0 ? 'GST Tax' : 'Incl. GST Tax'}</span>
                  <span className="tabular-nums">{exclusiveTax > 0 ? `+ ${formatINR(exclusiveTax)}` : formatINR(estimatedTax)}</span>
                </div>
              )}
              {deliveryCharge > 0 && (
                <div className="flex items-center justify-between text-sm font-semibold text-slate-700">
                  <span>Delivery Charge</span>
                  <span className="tabular-nums">+ {formatINR(deliveryCharge)}</span>
                </div>
              )}
              <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between">
                <span className="text-lg font-extrabold text-slate-900">GRAND TOTAL</span>
                <span className="text-3xl font-extrabold text-brand-green tabular-nums">{formatINR(grandTotal)}</span>
              </div>
            </div>

            <button
              disabled={!cart.length}
              onClick={handleCheckout}
              className="w-full py-3.5 rounded-2xl bg-brand-green hover:bg-brand-green-dark disabled:bg-slate-300 text-white font-bold text-sm shadow-lg inline-flex items-center justify-center gap-2"
            >
              <CreditCard className="w-4 h-4" /> Complete Sale &amp; Print Receipt
            </button>
          </div>
        </div>
      </div>

      {/* Add New Customer CRM Modal */}
      {showNewCustomer && (
        <div className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-4 no-print">
          <form onSubmit={handleCreateCustomer} className="bg-white rounded-3xl p-6 max-w-md w-full space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-slate-900">Add New Customer to CRM</h3>
              <button type="button" onClick={() => setShowNewCustomer(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              <input required value={newCustName} onChange={(e) => setNewCustName(e.target.value)} placeholder="Customer Full Name *" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200" />
              <input required value={newCustPhone} onChange={(e) => setNewCustPhone(e.target.value)} placeholder="Phone Number (+91...) *" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200" />
              <input type="email" value={newCustEmail} onChange={(e) => setNewCustEmail(e.target.value)} placeholder="Email (optional)" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200" />
              <div className="pt-2 border-t border-slate-100">
                <div className="font-bold text-slate-700 mb-2">Pet Profile (Optional)</div>
                <div className="grid grid-cols-3 gap-2">
                  <input value={newCustPetName} onChange={(e) => setNewCustPetName(e.target.value)} placeholder="Pet Name" className="px-3 py-2 rounded-xl border border-slate-200" />
                  <select value={newCustSpecies} onChange={(e) => setNewCustSpecies(e.target.value as any)} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
                    <option value="dog">Dog</option>
                    <option value="cat">Cat</option>
                  </select>
                  <input value={newCustBreed} onChange={(e) => setNewCustBreed(e.target.value)} placeholder="Breed" className="px-3 py-2 rounded-xl border border-slate-200" />
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowNewCustomer(false)} className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-bold">Cancel</button>
              <button type="submit" disabled={newCustSaving} className="flex-1 py-2.5 rounded-xl bg-brand-green text-white text-xs font-bold disabled:opacity-50">
                {newCustSaving ? 'Saving...' : 'Save & Attach to Bill'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Install POS PWA Help Modal */}
      {showPwaHelp && (
        <div className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-4 no-print">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full space-y-3 text-xs">
            <h3 className="font-display font-bold text-base text-slate-900">Install Retail POS as App</h3>
            <p className="text-slate-600 leading-relaxed">
              In Chrome or Edge on desktop/Android, click the <strong>Install app</strong> icon in the address bar (or browser menu → <em>Install Dr. Venky&apos;s Pet Store</em>). On iPad/iPhone Safari, tap <strong>Share → Add to Home Screen</strong>.
            </p>
            <button onClick={() => setShowPwaHelp(false)} className="w-full py-2.5 rounded-xl bg-brand-green text-white font-bold">Got it</button>
          </div>
        </div>
      )}

      {/* Shift Modal */}
      {shiftModal && (
        <div className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-4 no-print">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full space-y-4">
            <h3 className="font-display font-bold text-lg">{shiftModal === 'open' ? 'Open Cash Register Shift' : 'Close & Reconcile Shift'}</h3>
            <label className="block text-xs text-slate-600">
              {shiftModal === 'open' ? 'Opening Cash Balance (₹)' : 'Actual Counted Cash (₹)'}
              <input type="number" value={shiftCash} onChange={(e) => setShiftCash(Number(e.target.value))} className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 text-sm" />
            </label>
            <div className="flex gap-2">
              <button onClick={() => setShiftModal(null)} className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-bold">Cancel</button>
              <button onClick={handleShiftSubmit} className="flex-1 py-2.5 rounded-xl bg-brand-green text-white text-xs font-bold">Confirm</button>
            </div>
          </div>
        </div>
      )}

      {/* Cash Movement Modal */}
      {showCashMove && (
        <form onSubmit={handleCashMovement} className="bg-white rounded-2xl border border-slate-200 p-4 max-w-lg space-y-3 no-print">
          <h3 className="font-display font-bold text-sm">Record Cash Register Movement</h3>
          <div className="grid grid-cols-2 gap-2">
            <select value={cashMoveType} onChange={(e) => setCashMoveType(e.target.value as any)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs">
              <option value="expense">Petty Cash Expense</option>
              <option value="withdrawal">Owner Withdrawal</option>
              <option value="deposit">Cash Deposit</option>
            </select>
            <input required type="number" min={1} value={cashMoveAmt} onChange={(e) => setCashMoveAmt(Number(e.target.value))} placeholder="Amount ₹" className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <input required value={cashMoveReason} onChange={(e) => setCashMoveReason(e.target.value)} placeholder="Reason (e.g. Courier tip, Bank deposit)" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          <div className="flex gap-2">
            <button type="button" onClick={() => setShowCashMove(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-brand-green text-white text-xs font-bold">Save Movement</button>
          </div>
        </form>
      )}

      {/* Return Modal */}
      {showReturn && (
        <form onSubmit={handleReturnSubmit} className="bg-white rounded-2xl border border-slate-200 p-4 max-w-lg space-y-3 no-print text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm">Process Sales Return / Exchange</h3>
            <button type="button" onClick={() => setShowReturn(false)} className="text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
          </div>
          {dash?.recentBills?.length > 0 && (
            <select
              value=""
              onChange={(e) => {
                const bill = dash.recentBills.find((b: any) => b.id === e.target.value);
                if (bill) {
                  setReturnOrderId(bill.invoice_number || bill.id);
                  setReturnRefundAmt(Number(bill.total_amount || 0));
                }
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
            >
              <option value="">Select a recent bill (or enter below)...</option>
              {dash.recentBills
                .filter((b: any) => b.status !== 'returned')
                .map((b: any) => (
                  <option key={b.id} value={b.id}>
                    {b.invoice_number} — {b.customer_name || 'Walk-in'} ({formatINR(b.total_amount)})
                  </option>
                ))}
            </select>
          )}
          <input required value={returnOrderId} onChange={(e) => setReturnOrderId(e.target.value)} placeholder="Invoice Number (e.g. POS-1001) or Order UUID" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-slate-500">Refund Amount (₹)</span>
              <input required type="number" min={0} step="0.01" value={returnRefundAmt} onChange={(e) => setReturnRefundAmt(Number(e.target.value))} className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200" />
            </label>
            <label className="block">
              <span className="text-slate-500">Refund Method</span>
              <select value={returnMethod} onChange={(e) => setReturnMethod(e.target.value as any)} className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 bg-white">
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="debit_card">Card</option>
                <option value="store_credit">Store Credit</option>
              </select>
            </label>
          </div>
          <input required value={returnReason} onChange={(e) => setReturnReason(e.target.value)} placeholder="Return reason" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
          <label className="flex items-center gap-2 text-slate-700 font-semibold">
            <input type="checkbox" checked={returnRestock} onChange={(e) => setReturnRestock(e.target.checked)} />
            Restock returned items back into inventory
          </label>
          <button type="submit" className="px-4 py-2 rounded-xl bg-brand-orange text-white font-bold">Submit Return</button>
        </form>
      )}

      {/* Printable Thermal / A4 Receipt */}
      {receipt && (
        <div className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full space-y-3 text-xs font-mono">
            <div className="text-center border-b border-dashed border-slate-300 pb-3">
              <div className="font-bold text-sm">{receipt.store?.store_name || "Dr. Venky's Pet Store"}</div>
              <div>{receipt.store?.address_line1 || 'Sun City, Hydershakote, Hyderabad'}</div>
              <div>Ph: {receipt.store?.phone || '+91 73860 90707'}</div>
              <div className="mt-1 font-bold">INVOICE: {receipt.order.invoice_number}</div>
              <div>Date: {new Date(receipt.order.created_at).toLocaleString('en-IN')}</div>
              {(receipt.order.customer_name || receipt.order.customer_phone) && (
                <div className="mt-1 text-[11px] text-slate-700">
                  Customer: {receipt.order.customer_name || 'Walk-in'} {receipt.order.customer_phone ? `(${receipt.order.customer_phone})` : ''}
                </div>
              )}
            </div>
            <div className="space-y-1 border-b border-dashed border-slate-300 pb-2">
              {receipt.items?.map((it: any, idx: number) => (
                <div key={idx} className="flex justify-between">
                  <span className="truncate pr-2">{it.productName} x{it.quantity}</span>
                  <span>{formatINR(it.lineTotal)}</span>
                </div>
              ))}
            </div>
            <div className="space-y-1 border-b border-dashed border-slate-300 pb-2 text-[11px]">
              {Number(receipt.order.subtotal || 0) > 0 && (
                <div className="flex justify-between"><span>Subtotal</span><span>{formatINR(receipt.order.subtotal)}</span></div>
              )}
              {Number(receipt.order.discount_amount || 0) > 0 && (
                <div className="flex justify-between"><span>Discount</span><span>- {formatINR(receipt.order.discount_amount)}</span></div>
              )}
              {Number(receipt.order.tax_amount || 0) > 0 && (
                <div className="flex justify-between"><span>GST Tax</span><span>{formatINR(receipt.order.tax_amount)}</span></div>
              )}
              {Number(receipt.order.shipping_charge || 0) > 0 && (
                <div className="flex justify-between"><span>Delivery</span><span>{formatINR(receipt.order.shipping_charge)}</span></div>
              )}
            </div>
            <div className="flex justify-between font-bold text-sm">
              <span>TOTAL</span>
              <span>{formatINR(receipt.order.total_amount)}</span>
            </div>
            {receipt.payments?.length > 0 && (
              <div className="space-y-0.5 text-[11px] text-slate-600 border-t border-dashed border-slate-300 pt-2">
                {receipt.payments.map((p: any, idx: number) => (
                  <div key={idx} className="flex justify-between uppercase">
                    <span>Paid ({String(p.method || '').replace('_', ' ')})</span>
                    <span>{formatINR(p.amount)}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="text-center text-[10px] text-slate-500">Thank you for shopping at Dr. Venky&apos;s Pet Store!</div>
            <div className="flex gap-2 pt-2 no-print">
              <button onClick={() => window.print()} className="flex-1 py-2 rounded-xl bg-brand-ink text-white font-sans font-bold inline-flex items-center justify-center gap-1">
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
              <button onClick={() => setReceipt(null)} className="flex-1 py-2 rounded-xl bg-brand-green text-white font-sans font-bold inline-flex items-center justify-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
