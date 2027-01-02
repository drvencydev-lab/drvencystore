'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StaffLoginForm } from '@/components/StaffLoginForm';
import {
  AlertTriangle,
  Barcode,
  Camera,
  CheckCircle2,
  Clock,
  CloudOff,
  CreditCard,
  Download,
  FileText,
  History,
  LogOut,
  MessageCircle,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingBag,
  Tag,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  Wifi,
  X,
} from 'lucide-react';
import { API_BASE, apiFetch, FAVICON_MARK_SRC, formatINR } from '@/lib/api';
import { toast } from 'sonner';
import { useStore } from '@/lib/store';
import {
  enqueueOfflineBill,
  listQueuedBills,
  QueuedPosBill,
  removeQueuedBill,
} from '@/lib/pos-offline';
import {
  buildEscPosReceipt,
  DetectedPrinter,
  detectSerialPrinter,
  detectUsbPrinter,
  getAuthorizedUsbPrinters,
  isWebSerialSupported,
  isWebUsbSupported,
  loadPrinterConfig,
  openCashDrawer,
  PaperWidth,
  printRawEscPos,
  SavedPrinterConfig,
  savePrinterConfig,
} from '@/lib/pos-printer';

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
  prescriptionCheck?: boolean;
}

const isRxRequired = (val: any): boolean => {
  if (!val) return false;
  if (typeof val === 'boolean') return val;
  return !/^(no|none|not required|false|0)$/i.test(String(val).trim());
};

export default function PosPage() {
  const { session, setSession } = useStore();
  const [dash, setDash] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [barcode, setBarcode] = useState('');
  const [cart, setCart] = useState<PosCartItem[]>([]);
  const [heldBills, setHeldBills] = useState<any[]>([]);

  // Customer state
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

  // PWA & Connectivity / Offline Queue
  const [deferredPwaPrompt, setDeferredPwaPrompt] = useState<any>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showPwaHelp, setShowPwaHelp] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [offlineQueue, setOfflineQueue] = useState<QueuedPosBill[]>([]);
  const [syncingQueue, setSyncingQueue] = useState(false);

  // Discounts, Coupons, Store Credit & Payments
  const [billDiscount, setBillDiscount] = useState(0);
  const [deliveryCharge, setDeliveryCharge] = useState(0);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; title: string; discountAmount: number } | null>(null);
  const [useStoreCredit, setUseStoreCredit] = useState(false);
  const [payMethod, setPayMethod] = useState<'cash' | 'upi' | 'debit_card' | 'credit_card' | 'split'>('upi');
  const [cashTendered, setCashTendered] = useState<number>(0);
  const [upiId, setUpiId] = useState('7386090707@ybl');
  const [editingUpi, setEditingUpi] = useState(false);
  const [splitCash, setSplitCash] = useState(0);
  const [splitUpi, setSplitUpi] = useState(0);
  const [splitCard, setSplitCard] = useState(0);
  const [payReference, setPayReference] = useState('');

  // Modals & Reports
  const [receipt, setReceipt] = useState<any>(null);
  const [shiftReport, setShiftReport] = useState<any>(null);
  const [shiftModal, setShiftModal] = useState<'open' | 'close' | null>(null);
  const [shiftCash, setShiftCash] = useState(2000);
  const [showCashMove, setShowCashMove] = useState(false);
  const [cashMoveType, setCashMoveType] = useState<'expense' | 'withdrawal' | 'deposit'>('expense');
  const [cashMoveAmt, setCashMoveAmt] = useState(0);
  const [cashMoveReason, setCashMoveReason] = useState('');

  // Partial & Full Returns
  const [showReturn, setShowReturn] = useState(false);
  const [selectedReturnBillId, setSelectedReturnBillId] = useState('');
  const [returnOrderId, setReturnOrderId] = useState('');
  const [returnBillItems, setReturnBillItems] = useState<Array<{ variantId: string; productName: string; variantName: string; maxQty: number; returnQty: number; unitPrice: number }>>([]);
  const [returnReason, setReturnReason] = useState('Customer exchange');
  const [returnRefundAmt, setReturnRefundAmt] = useState(0);
  const [returnMethod, setReturnMethod] = useState<'cash' | 'upi' | 'debit_card' | 'store_credit'>('cash');
  const [returnRestock, setReturnRestock] = useState(true);

  const [liveConnected, setLiveConnected] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [holdingBill, setHoldingBill] = useState(false);
  const [mobileTab, setMobileTab] = useState<'catalog' | 'bill'>('catalog');
  const [rxVerified, setRxVerified] = useState(false);
  const [rxRef, setRxRef] = useState('');
  const [msg, setMsg] = useState<{ text: string; tone: 'info' | 'ok' | 'error' } | null>(null);

  // Client-Side Printer Auto-Detection & ESC/POS Printing
  const [printerConfig, setPrinterConfig] = useState<SavedPrinterConfig>({
    printer: null,
    paperWidth: '80mm',
    autoPrint: false,
    autoOpenDrawer: true,
  });
  const [detectedPrinters, setDetectedPrinters] = useState<DetectedPrinter[]>([]);
  const [showPrinterModal, setShowPrinterModal] = useState(false);
  const [detectingPrinter, setDetectingPrinter] = useState(false);
  const [printingReceipt, setPrintingReceipt] = useState(false);

  // Camera Barcode Scanner
  const [showCameraScanner, setShowCameraScanner] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);

  // Bill History, Edit Bill & Held Bills Drawer
  const [showBillHistory, setShowBillHistory] = useState(false);
  const [billHistory, setBillHistory] = useState<any[]>([]);
  const [billHistoryLoading, setBillHistoryLoading] = useState(false);
  const [billHistorySearch, setBillHistorySearch] = useState('');
  const [billHistoryRange, setBillHistoryRange] = useState<'today' | 'yesterday' | '7d' | 'all'>('all');
  const [showHeldModal, setShowHeldModal] = useState(false);

  // POS Customers Directory & Purchase History Modal
  const [showCustomersModal, setShowCustomersModal] = useState(false);
  const [crmCustomers, setCrmCustomers] = useState<any[]>([]);
  const [crmCustomersLoading, setCrmCustomersLoading] = useState(false);
  const [crmCustomerSearch, setCrmCustomerSearch] = useState('');

  // POS Live Sales & Payment Breakdown Report Modal
  const [showSalesReportModal, setShowSalesReportModal] = useState(false);
  const [posReportRange, setPosReportRange] = useState<'today' | 'yesterday' | '7d' | '30d' | 'all'>('today');
  const [posSalesReport, setPosSalesReport] = useState<any>(null);
  const [posSalesReportLoading, setPosSalesReportLoading] = useState(false);

  const [editingBill, setEditingBill] = useState<any>(null);
  const [editBillItems, setEditBillItems] = useState<Array<{ variantId: string; sku: string; productName: string; variantName: string; quantity: number; unitPrice: number }>>([]);
  const [editDiscountAmt, setEditDiscountAmt] = useState(0);
  const [editAddSearch, setEditAddSearch] = useState('');
  const [editReason, setEditReason] = useState('Customer item exchange / edit');
  const [editAdjMethod, setEditAdjMethod] = useState<'cash' | 'upi' | 'debit_card' | 'credit_card' | 'store_credit'>('cash');
  const [editAdjRef, setEditAdjRef] = useState('');
  const [savingBillEdit, setSavingBillEdit] = useState(false);
  const [compareRevisionBill, setCompareRevisionBill] = useState<any>(null);

  const barcodeRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const holdRef = useRef<() => void>(() => {});
  const checkoutRef = useRef<() => void>(() => {});

  const token = session?.token;
  const isPosStaff = Boolean(
    session && session.user.roles.some((r) => ['super_admin', 'business_owner', 'store_manager', 'cashier'].includes(r)),
  );

  const showToast = (text: string, tone: 'info' | 'ok' | 'error' = 'info') => {
    setMsg({ text, tone });
    if (tone === 'error') toast.error(text);
    else if (tone === 'ok') toast.success(text);
    else toast.message(text);
  };

  const loadPosData = async () => {
    if (!token || !isPosStaff) return;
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
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setIsOnline(false);
      } else {
        showToast(e.message, 'error');
      }
    }
  };

  const refreshOfflineQueue = async () => {
    const q = await listQueuedBills();
    setOfflineQueue(q);
  };

  const syncOfflineQueue = async () => {
    if (!token || syncingQueue) return;
    const queued = await listQueuedBills();
    if (!queued.length) return;
    setSyncingQueue(true);
    let synced = 0;
    for (const bill of queued) {
      try {
        await apiFetch('/api/v1/pos/checkout', {
          method: 'POST',
          token,
          body: JSON.stringify(bill.payload),
        });
        await removeQueuedBill(bill.idempotencyKey);
        synced += 1;
      } catch {
        break;
      }
    }
    await refreshOfflineQueue();
    setSyncingQueue(false);
    if (synced > 0) {
      showToast(`Synced ${synced} offline bill${synced > 1 ? 's' : ''} to server.`, 'ok');
      loadPosData();
    }
  };

  useEffect(() => {
    loadPosData();
    refreshOfflineQueue();
    if (typeof window !== 'undefined') {
      const savedUpi = window.localStorage.getItem('drvenky_pos_upi_id');
      if (savedUpi) setUpiId(savedUpi);
      setIsOnline(navigator.onLine);
      const savedPrinter = loadPrinterConfig();
      setPrinterConfig(savedPrinter);
      getAuthorizedUsbPrinters().then((usbList) => {
        if (usbList.length > 0) {
          setDetectedPrinters((prev) => {
            const ids = new Set(prev.map((p) => p.id));
            return [...prev, ...usbList.filter((p) => !ids.has(p.id))];
          });
          if (!savedPrinter.printer) {
            const next = { ...savedPrinter, printer: usbList[0] };
            setPrinterConfig(next);
            savePrinterConfig(next);
          }
        }
      });
    }
  }, [token]);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      syncOfflineQueue();
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [token]);

  // Real-time SSE sync across POS counters & online orders
  useEffect(() => {
    if (!token) return;
    const es = new EventSource(`${API_BASE}/api/v1/events/stream`);
    es.onopen = () => setLiveConnected(true);
    es.onmessage = () => loadPosData();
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

  // Counter Keyboard Shortcuts (F2/Alt+S Search, F4/Alt+H Hold, F8/Alt+P Pay, F9/Alt+B Scan, Esc Close Modal)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (e.key === 'F2' || (e.altKey && k === 's')) { e.preventDefault(); searchRef.current?.focus(); }
      if (e.key === 'F4' || (e.altKey && k === 'h')) { e.preventDefault(); holdRef.current(); }
      if (e.key === 'F8' || (e.altKey && k === 'p')) { e.preventDefault(); checkoutRef.current(); }
      if (e.key === 'F9' || (e.altKey && k === 'b')) { e.preventDefault(); barcodeRef.current?.focus(); }
      if (e.key === 'Escape') {
        setShowNewCustomer(false);
        setShowCashMove(false);
        setShowReturn(false);
        setSelectedReturnBillId('');
        setShiftModal(null);
        setShowPwaHelp(false);
        setShowPrinterModal(false);
        setShowCameraScanner(false);
        setShowBillHistory(false);
        setShowHeldModal(false);
        setShowCustomersModal(false);
        setShowSalesReportModal(false);
        setEditingBill(null);
        setCompareRevisionBill(null);
        setShiftReport(null);
        setCustomerMatches([]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Camera Barcode Scanner lifecycle
  useEffect(() => {
    if (!showCameraScanner) return;
    let active = true;
    let stream: MediaStream | null = null;
    let rafId = 0;

    const startScanner = async () => {
      setCameraError('');
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera access is not supported in this browser or requires HTTPS.');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        const DetectorCtor = (window as any).BarcodeDetector;
        if (!DetectorCtor) {
          setCameraError('Live barcode decoding requires Chrome/Edge on Android or Desktop. You can still type or scan with a USB scanner.');
          return;
        }
        const detector = new DetectorCtor({
          formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code'],
        });
        const tick = async () => {
          if (!active || !videoRef.current) return;
          try {
            if (videoRef.current.readyState >= 2) {
              const codes = await detector.detect(videoRef.current);
              if (codes && codes.length > 0 && codes[0].rawValue) {
                const codeVal = String(codes[0].rawValue).trim();
                if (codeVal) {
                  active = false;
                  setShowCameraScanner(false);
                  try {
                    const res = await apiFetch(`/api/v1/catalog/barcode/${encodeURIComponent(codeVal)}`);
                    addVariantToCart(res.item, res.item.product_name, res.item.prescription_check);
                    showToast(`Scanned: ${res.item.product_name} (${codeVal})`, 'ok');
                  } catch (err: any) {
                    setBarcode(codeVal);
                    showToast(err.message || `Barcode ${codeVal} not found`, 'error');
                  }
                  return;
                }
              }
            }
          } catch {}
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      } catch (err: any) {
        setCameraError(err?.message || 'Unable to access camera. Check browser camera permissions.');
      }
    };

    startScanner();
    return () => {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [showCameraScanner]);

  const categoryFilters = useMemo(() => {
    const cats = new Map<string, string>();
    cats.set('all', 'All Items');
    cats.set('dog', 'Dog');
    cats.set('cat', 'Cat');
    cats.set('rx', 'Vet / Rx');
    for (const p of products) {
      if (p.category_name && cats.size < 10) {
        cats.set(`cat:${p.category_name}`, p.category_name);
      }
    }
    return Array.from(cats.entries());
  }, [products]);

  const loadBillHistory = async (searchVal = billHistorySearch, rangeVal = billHistoryRange) => {
    if (!token || !isPosStaff) return;
    setBillHistoryLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchVal.trim()) params.set('search', searchVal.trim());
      if (rangeVal && rangeVal !== 'all') params.set('range', rangeVal);
      params.set('limit', '60');
      const res = await apiFetch(`/api/v1/pos/bills?${params.toString()}`, { token });
      setBillHistory(res.bills || []);
    } catch (err: any) {
      showToast(err.message || 'Could not load bill history', 'error');
    } finally {
      setBillHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (!showSalesReportModal || !token || !isPosStaff) return;
    setPosSalesReportLoading(true);
    apiFetch(`/api/v1/analytics/sales-report?range=${posReportRange}&source=pos`, { token })
      .then(setPosSalesReport)
      .catch(() => setPosSalesReport(null))
      .finally(() => setPosSalesReportLoading(false));
  }, [showSalesReportModal, posReportRange, token, isPosStaff]);

  useEffect(() => {
    if (!showCustomersModal || !token || !isPosStaff) return;
    setCrmCustomersLoading(true);
    const t = setTimeout(async () => {
      try {
        const q = crmCustomerSearch.trim();
        const url = q ? `/api/v1/crm/customers?search=${encodeURIComponent(q)}` : '/api/v1/crm/customers';
        const res = await apiFetch(url, { token });
        setCrmCustomers(res.customers || []);
      } catch {
        setCrmCustomers([]);
      } finally {
        setCrmCustomersLoading(false);
      }
    }, 180);
    return () => clearTimeout(t);
  }, [showCustomersModal, crmCustomerSearch, token, isPosStaff]);

  useEffect(() => {
    if (!showBillHistory || !token || !isPosStaff) return;
    const t = setTimeout(() => {
      loadBillHistory(billHistorySearch, billHistoryRange);
    }, 180);
    return () => clearTimeout(t);
  }, [showBillHistory, billHistorySearch, billHistoryRange, token, isPosStaff]);

  if (!session || !isPosStaff) {
    return (
      <StaffLoginForm
        title="Retail POS Counter Login"
        subtitle="Sign in with a Cashier, Store Manager, or Admin account to open the billing counter."
      />
    );
  }

  const resetCurrentBill = (announce?: string) => {
    setCart([]);
    setSelectedCustomer(null);
    setCustomerName('');
    setCustomerPhone('');
    setCustomerMatches([]);
    setBillDiscount(0);
    setDeliveryCharge(0);
    setCouponInput('');
    setAppliedCoupon(null);
    setUseStoreCredit(false);
    setCashTendered(0);
    setSplitCash(0);
    setSplitUpi(0);
    setSplitCard(0);
    setPayReference('');
    setRxVerified(false);
    setRxRef('');
    setMobileTab('catalog');
    if (announce) showToast(announce, 'info');
    setTimeout(() => barcodeRef.current?.focus(), 50);
  };

  const handleCancelWalkaway = () => {
    if (!cart.length && !selectedCustomer && !customerName && !customerPhone) return;
    resetCurrentBill('Bill cancelled & customer unlinked. Ready for next customer.');
  };

  const addVariantToCart = (v: any, productName: string, productRx?: boolean) => {
    const unitPrice = Number(v.effective_pos_price ?? v.pos_price ?? v.sale_price ?? v.selling_price);
    const maxQty =
      v.stock_on_hand !== undefined
        ? Math.max(0, Number(v.stock_on_hand) - Number(v.stock_reserved || 0))
        : undefined;
    if (maxQty !== undefined && maxQty <= 0) {
      showToast(`${productName} (${v.variant_name}) is out of available stock.`, 'error');
      return;
    }
    const taxRate = Number(v.gst_rate ?? 0);
    const taxInclusive = v.tax_inclusive !== false;
    const prescriptionCheck = isRxRequired(v.prescription_check) || isRxRequired(productRx);
    setCart((prev) => {
      const idx = prev.findIndex((x) => x.variantId === v.id);
      if (idx >= 0) {
        const nextQty = prev[idx].quantity + 1;
        if (maxQty !== undefined && nextQty > maxQty) {
          showToast(`Only ${maxQty} available for ${productName} (${v.variant_name}).`, 'error');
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
          prescriptionCheck,
        },
      ];
    });
  };

  const handleBarcodeScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!barcode.trim()) return;
    try {
      const res = await apiFetch(`/api/v1/catalog/barcode/${encodeURIComponent(barcode.trim())}`);
      addVariantToCart(res.item, res.item.product_name, res.item.prescription_check);
      setBarcode('');
      setMsg(null);
    } catch (err: any) {
      showToast(err.message, 'error');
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
  const couponDiscount = appliedCoupon ? Math.min(subtotal, appliedCoupon.discountAmount) : 0;
  const totalDiscount = Number((itemDiscountTotal + billDiscount + couponDiscount).toFixed(2));
  const grandTotal = Math.max(0, Number((subtotal + exclusiveTax - billDiscount - couponDiscount + deliveryCharge).toFixed(2)));
  const estimatedTax = Number((inclusiveTax + exclusiveTax).toFixed(2));

  const availStoreCredit = Number(selectedCustomer?.store_credit || 0);
  const storeCreditApplied = useStoreCredit && availStoreCredit > 0 ? Math.min(availStoreCredit, grandTotal) : 0;
  const amountDueAfterCredit = Math.max(0, Number((grandTotal - storeCreditApplied).toFixed(2)));
  const cashChangeDue = payMethod === 'cash' && cashTendered > 0 ? Number((cashTendered - amountDueAfterCredit).toFixed(2)) : 0;
  const hasRxItems = cart.some((i) => i.prescriptionCheck);

  const upiUri =
    amountDueAfterCredit > 0 && upiId.trim()
      ? `upi://pay?pa=${encodeURIComponent(upiId.trim())}&pn=${encodeURIComponent(dash?.storeSettings?.store_name || "Dr. Venky's Pet Store")}&am=${amountDueAfterCredit.toFixed(2)}&cu=INR&tn=${encodeURIComponent(`POS Bill ${customerName || 'Walk-in'}`)}`
      : '';

  const maxStaffDisc =
    session.user.roles.includes('super_admin') || session.user.roles.includes('business_owner')
      ? 100
      : Number(session.user.maxDiscountPercent || 0);

  const handleApplyCoupon = async () => {
    if (!couponInput.trim() || subtotal <= 0) return;
    try {
      const res = await apiFetch(
        `/api/v1/pos/coupons/validate?code=${encodeURIComponent(couponInput.trim())}&subtotal=${subtotal.toFixed(2)}`,
        { token },
      );
      setAppliedCoupon({
        code: res.coupon.code,
        title: res.coupon.title,
        discountAmount: Number(res.discountAmount || 0),
      });
      showToast(`Coupon ${res.coupon.code} applied (-${formatINR(res.discountAmount)}).`, 'ok');
    } catch (err: any) {
      setAppliedCoupon(null);
      showToast(err.message, 'error');
    }
  };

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
    setMsg(null);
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
      showToast(`Customer ${res.customer.full_name} saved & attached to bill.`, 'ok');
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setNewCustSaving(false);
    }
  };

  const handleHoldBill = async () => {
    if (!cart.length || holdingBill) {
      if (!cart.length) showToast('Add at least one item before holding a bill.', 'info');
      return;
    }
    setHoldingBill(true);
    try {
      const label = customerName.trim() || customerPhone.trim() || `Hold ${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`;
      const res = await apiFetch('/api/v1/pos/held-bills', {
        method: 'POST',
        token,
        body: JSON.stringify({
          label,
          shiftId: dash?.activeShift?.id,
          customerId: selectedCustomer?.id || undefined,
          payload: {
            cart,
            customerName,
            customerPhone,
            selectedCustomer,
            billDiscount,
            deliveryCharge,
            appliedCoupon,
            grandTotal,
          },
        }),
      });
      if (res?.heldBill) {
        setHeldBills((prev) => [res.heldBill, ...prev.filter((x) => x.id !== res.heldBill.id)]);
      }
      resetCurrentBill(`Bill "${label}" put on hold (${cart.length} item${cart.length > 1 ? 's' : ''}).`);
      loadPosData();
    } catch (err: any) {
      showToast(err.message || 'Unable to hold bill', 'error');
    } finally {
      setHoldingBill(false);
    }
  };

  const parseHeldPayload = (raw: any) => {
    if (!raw) return {};
    if (typeof raw === 'string') {
      try { return JSON.parse(raw); } catch { return {}; }
    }
    return raw;
  };

  const resumeHeldBill = async (hb: any) => {
    // Safe switch: if cashier already has items in the current bill, auto-hold them first so nothing is lost
    if (cart.length > 0) {
      const autoLabel =
        customerName.trim() ||
        customerPhone.trim() ||
        `Auto-Hold ${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`;
      try {
        const saved = await apiFetch('/api/v1/pos/held-bills', {
          method: 'POST',
          token,
          body: JSON.stringify({
            label: autoLabel,
            shiftId: dash?.activeShift?.id,
            customerId: selectedCustomer?.id || undefined,
            payload: {
              cart,
              customerName,
              customerPhone,
              selectedCustomer,
              billDiscount,
              deliveryCharge,
              appliedCoupon,
              grandTotal,
            },
          }),
        });
        if (saved?.heldBill) {
          setHeldBills((prev) => [saved.heldBill, ...prev.filter((x) => x.id !== hb.id && x.id !== saved.heldBill.id)]);
        }
      } catch {}
    } else {
      setHeldBills((prev) => prev.filter((x) => x.id !== hb.id));
    }

    const p = parseHeldPayload(hb.payload);
    setCart(Array.isArray(p.cart) ? p.cart : []);
    setSelectedCustomer(p.selectedCustomer || null);
    setCustomerName(p.customerName || '');
    setCustomerPhone(p.customerPhone || '');
    setBillDiscount(Number(p.billDiscount || 0));
    setDeliveryCharge(Number(p.deliveryCharge || 0));
    setAppliedCoupon(p.appliedCoupon || null);
    setCouponInput(p.appliedCoupon?.code || '');
    setShowHeldModal(false);
    setMobileTab('bill');
    showToast(
      cart.length > 0
        ? `Previous bill auto-held. Resumed "${hb.label}".`
        : `Resumed held bill "${hb.label}".`,
      'ok',
    );
    try {
      await apiFetch(`/api/v1/pos/held-bills/${hb.id}`, { method: 'DELETE', token });
      loadPosData();
    } catch {}
  };

  const exportPosReportCsv = () => {
    if (!posSalesReport?.orders?.length) return;
    const header = 'Invoice,Status,Customer,Phone,Cashier,Payment Methods,Discount,Tax,Total,Date';
    const rows = posSalesReport.orders.map((o: any) =>
      [
        o.invoice_number || o.order_number || '',
        o.status || '',
        `"${String(o.customer_name || 'Walk-in').replace(/"/g, '""')}"`,
        o.customer_phone || '',
        `"${String(o.cashier_name || '').replace(/"/g, '""')}"`,
        `"${String(o.payment_methods || '').replace(/"/g, '""')}"`,
        Number(o.discount_amount || 0).toFixed(2),
        Number(o.tax_amount || 0).toFixed(2),
        Number(o.total_amount || 0).toFixed(2),
        new Date(o.created_at).toISOString(),
      ].join(','),
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `drvenky-pos-report-${posReportRange}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openEditBillModal = (bill: any) => {
    setEditingBill(bill);
    setEditBillItems(
      (bill.items || []).map((it: any) => ({
        variantId: it.variantId,
        sku: it.sku,
        productName: it.productName,
        variantName: it.variantName || 'Standard',
        quantity: Number(it.quantity || 1),
        unitPrice: Number(it.unitPrice || 0),
      })),
    );
    setEditDiscountAmt(Number(bill.discount_amount || 0));
    setEditAddSearch('');
    setEditReason('Customer item exchange / edit');
    setEditAdjMethod('cash');
    setEditAdjRef('');
  };

  const handleSaveEditedBill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBill || !editBillItems.length || savingBillEdit) return;
    setSavingBillEdit(true);
    try {
      const res = await apiFetch(`/api/v1/pos/bills/${editingBill.id}/edit`, {
        method: 'POST',
        token,
        body: JSON.stringify({
          items: editBillItems.map((it) => ({
            variantId: it.variantId,
            sku: it.sku,
            quantity: it.quantity,
          })),
          discountAmount: Number(editDiscountAmt || 0),
          reason: editReason.trim() || 'POS bill edited',
          adjustmentMethod: editAdjMethod,
          adjustmentReference: editAdjRef.trim() || undefined,
          shiftId: dash?.activeShift?.id,
        }),
      });
      const diffTxt =
        res.diff > 0
          ? `Collected +${formatINR(res.diff)}`
          : res.diff < 0
            ? `Refunded ${formatINR(Math.abs(res.diff))}`
            : 'Even exchange';
      showToast(`Bill ${res.order.invoice_number} updated (${diffTxt}).`, 'ok');
      setEditingBill(null);
      setShowBillHistory(false);
      setReceipt(res);
      loadPosData();
    } catch (err: any) {
      showToast(err.message || 'Could not update bill', 'error');
    } finally {
      setSavingBillEdit(false);
    }
  };

  const deleteHeldBill = async (hb: any) => {
    setHeldBills((prev) => prev.filter((x) => x.id !== hb.id));
    try {
      await apiFetch(`/api/v1/pos/held-bills/${hb.id}`, { method: 'DELETE', token });
      showToast(`Removed held bill "${hb.label}".`, 'info');
    } catch (err: any) {
      showToast(err.message || 'Could not remove held bill', 'error');
      loadPosData();
    }
  };

  const updatePrinterConfig = (patch: Partial<SavedPrinterConfig>) => {
    setPrinterConfig((prev) => {
      const next = { ...prev, ...patch };
      savePrinterConfig(next);
      return next;
    });
  };

  const scanLocalSystemPrinters = async (): Promise<DetectedPrinter[]> => {
    if (!token) return [];
    try {
      const res = await apiFetch('/api/v1/pos/printers', { token });
      return Array.isArray(res?.printers) ? res.printers : [];
    } catch {
      return [];
    }
  };

  const handleDetectMyPrinter = async () => {
    setDetectingPrinter(true);
    try {
      const found: DetectedPrinter[] = [];
      // 1. Check local OS printer queue (if API runs locally on the POS counter)
      const sysPrinters = await scanLocalSystemPrinters();
      found.push(...sysPrinters);

      // 2. Prompt WebUSB thermal printer discovery on client browser
      let usbPicked: DetectedPrinter | null = null;
      if (isWebUsbSupported()) {
        try {
          usbPicked = await detectUsbPrinter();
          found.unshift(usbPicked);
        } catch (usbErr: any) {
          if (sysPrinters.length === 0) {
            // Fall back cleanly to System/Browser printer if user cancels USB chooser or no USB printer is plugged in
            const browserFallback: DetectedPrinter = {
              id: 'system:browser-default',
              name: 'System Default Printer (Browser Dialog)',
              transport: 'system',
              isDefault: true,
              status: 'Ready via Browser Print',
            };
            found.push(browserFallback);
            showToast(
              usbErr?.message || 'No direct USB printer selected — switched to System Default Printer.',
              'info',
            );
          }
        }
      } else if (sysPrinters.length === 0) {
        found.push({
          id: 'system:browser-default',
          name: 'System Default Printer (Browser Dialog)',
          transport: 'system',
          isDefault: true,
          status: 'Ready via Browser Print',
        });
      }

      const unique = Array.from(new Map(found.map((p) => [p.id, p])).values());
      setDetectedPrinters(unique);

      const preferred = usbPicked || unique.find((p) => p.isDefault) || unique[0] || null;
      if (preferred) {
        updatePrinterConfig({ printer: preferred });
        if (usbPicked || sysPrinters.length > 0) {
          showToast(`Printer detected: ${preferred.name}`, 'ok');
        }
      }
    } finally {
      setDetectingPrinter(false);
    }
  };

  const handleDetectSerialPrinter = async () => {
    setDetectingPrinter(true);
    try {
      const sp = await detectSerialPrinter();
      setDetectedPrinters((prev) => [sp, ...prev.filter((p) => p.id !== sp.id)]);
      updatePrinterConfig({ printer: sp });
      showToast(`Serial/Bluetooth printer connected: ${sp.name}`, 'ok');
    } catch (err: any) {
      showToast(err.message || 'Unable to connect serial printer', 'error');
    } finally {
      setDetectingPrinter(false);
    }
  };

  const handlePrintReceipt = async (rec: any) => {
    if (!rec) return;
    const active = printerConfig.printer;
    if (active && (active.transport === 'webusb' || active.transport === 'webserial')) {
      setPrintingReceipt(true);
      try {
        const bytes = buildEscPosReceipt(rec, printerConfig.paperWidth);
        await printRawEscPos(bytes, active.transport);
        showToast(`Printed receipt on ${active.name}`, 'ok');
        return;
      } catch (err: any) {
        showToast(`${err.message || 'Direct print failed'} — opening browser print dialog.`, 'error');
      } finally {
        setPrintingReceipt(false);
      }
    }
    window.print();
  };

  const handleTestPrint = async () => {
    const sample = {
      store: dash?.storeSettings || {
        store_name: "Dr. Venky's Pet Store",
        address_line1: 'Sun City, Hydershakote, Hyderabad',
        phone: '+91 73860 90707',
      },
      order: {
        invoice_number: 'TEST-PRINT',
        created_at: new Date().toISOString(),
        customer_name: 'Printer Check',
        subtotal: 0,
        total_amount: 0,
      },
      items: [{ productName: 'POS Thermal Printer Test Line', quantity: 1, lineTotal: 0 }],
      payments: [{ method: 'cash', amount: 0 }],
    };
    const active = printerConfig.printer;
    if (active && (active.transport === 'webusb' || active.transport === 'webserial')) {
      await handlePrintReceipt(sample);
    } else {
      setReceipt(sample);
      setShowPrinterModal(false);
      setTimeout(() => window.print(), 150);
    }
  };

  const handleOpenCashDrawer = async () => {
    const active = printerConfig.printer;
    if (!active || (active.transport !== 'webusb' && active.transport !== 'webserial')) {
      showToast('Connect a USB or Serial thermal printer first to kick the cash drawer.', 'info');
      return;
    }
    try {
      await openCashDrawer(active.transport);
      showToast('Cash drawer opened.', 'ok');
    } catch (err: any) {
      showToast(err.message || 'Could not open cash drawer', 'error');
    }
  };

  const handleCheckout = async () => {
    if (!cart.length || checkingOut) return;
    if (hasRxItems && !rxVerified) {
      showToast('Please verify the vet prescription checkbox before billing Rx items.', 'error');
      return;
    }
    setMsg(null);

    const refClean = payReference.trim() || undefined;
    const payments: Array<{ method: string; amount: number; reference?: string }> = [];
    if (storeCreditApplied > 0) {
      payments.push({ method: 'store_credit', amount: storeCreditApplied });
    }
    if (amountDueAfterCredit > 0) {
      if (payMethod === 'split') {
        if (splitCash > 0) payments.push({ method: 'cash', amount: splitCash });
        if (splitUpi > 0) payments.push({ method: 'upi', amount: splitUpi, reference: refClean });
        if (splitCard > 0) payments.push({ method: 'debit_card', amount: splitCard, reference: refClean });
        const splitPaid = splitCash + splitUpi + splitCard;
        if (splitPaid + 0.01 < amountDueAfterCredit) {
          showToast(`Split total (${formatINR(splitPaid)}) is less than Amount Due (${formatINR(amountDueAfterCredit)}).`, 'error');
          return;
        }
      } else {
        if (payMethod === 'cash' && cashTendered > 0 && cashTendered + 0.01 < amountDueAfterCredit) {
          showToast(`Cash tendered (${formatINR(cashTendered)}) is less than Amount Due (${formatINR(amountDueAfterCredit)}).`, 'error');
          return;
        }
        payments.push({
          method: payMethod,
          amount: amountDueAfterCredit,
          reference: payMethod !== 'cash' ? refClean : undefined,
        });
      }
    } else if (payments.length === 0) {
      payments.push({ method: payMethod === 'split' ? 'cash' : payMethod, amount: 0 });
    }

    const idempotencyKey = `pos-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const payload = {
      idempotencyKey,
      shiftId: dash?.activeShift?.id,
      customerId: selectedCustomer?.id || undefined,
      customerPhone: customerPhone.trim() || undefined,
      customerName: customerName.trim() || undefined,
      items: cart.map((c) => ({ variantId: c.variantId, sku: c.sku, quantity: c.quantity, discountPercent: c.discountPercent })),
      discountAmount: billDiscount,
      couponCode: appliedCoupon?.code || undefined,
      deliveryCharge,
      payments,
      prescriptionVerified: hasRxItems ? rxVerified : undefined,
      prescriptionRef: hasRxItems && rxRef.trim() ? rxRef.trim() : undefined,
    };

    setCheckingOut(true);
    try {
      const res = await apiFetch('/api/v1/pos/checkout', {
        method: 'POST',
        token,
        body: JSON.stringify(payload),
      });
      const hasCashPayment = payments.some((p) => p.method === 'cash' && Number(p.amount) > 0);
      setReceipt(res);
      resetCurrentBill();
      loadPosData();
      if (
        hasCashPayment &&
        printerConfig.autoOpenDrawer &&
        printerConfig.printer &&
        (printerConfig.printer.transport === 'webusb' || printerConfig.printer.transport === 'webserial')
      ) {
        openCashDrawer(printerConfig.printer.transport).catch(() => undefined);
      }
      if (printerConfig.autoPrint) {
        setTimeout(() => {
          handlePrintReceipt(res);
        }, 120);
      }
    } catch (err: any) {
      const isNetworkErr =
        (typeof navigator !== 'undefined' && !navigator.onLine) ||
        err?.name === 'TypeError' ||
        /failed to fetch|network/i.test(String(err?.message || ''));
      if (isNetworkErr) {
        await enqueueOfflineBill({
          idempotencyKey,
          queuedAt: new Date().toISOString(),
          grandTotal,
          customerLabel: customerName || customerPhone || 'Walk-in',
          payload,
        });
        await refreshOfflineQueue();
        resetCurrentBill(`Offline — bill queued locally (${formatINR(grandTotal)}). Will auto-sync when online.`);
      } else {
        showToast(err.message, 'error');
      }
    } finally {
      setCheckingOut(false);
    }
  };
  holdRef.current = handleHoldBill;
  checkoutRef.current = handleCheckout;

  const openShiftReport = async (shiftId?: string) => {
    const id = shiftId || dash?.activeShift?.id;
    if (!id) return;
    try {
      const rep = await apiFetch(`/api/v1/pos/shifts/${id}/report`, { token });
      setShiftReport(rep);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleShiftSubmit = async () => {
    try {
      if (shiftModal === 'open') {
        await apiFetch('/api/v1/pos/shifts/open', { method: 'POST', token, body: JSON.stringify({ openingCash: shiftCash }) });
        showToast('Shift opened.', 'ok');
      } else if (shiftModal === 'close' && dash?.activeShift?.id) {
        const closedId = dash.activeShift.id;
        await apiFetch(`/api/v1/pos/shifts/${closedId}/close`, { method: 'POST', token, body: JSON.stringify({ actualCash: shiftCash }) });
        showToast('Shift closed & reconciled.', 'ok');
        await openShiftReport(closedId);
      }
      setShiftModal(null);
      loadPosData();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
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
      showToast('Cash movement recorded.', 'ok');
      loadPosData();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const reprintBill = async (orderId: string) => {
    try {
      const res = await apiFetch(`/api/v1/pos/bills/${orderId}`, { token });
      setReceipt(res);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const loadBillForReturn = async (billId: string) => {
    setSelectedReturnBillId(billId);
    try {
      const res = await apiFetch(`/api/v1/pos/bills/${billId}`, { token });
      setReturnOrderId(res.order.invoice_number || res.order.id);
      const mapped = (res.items || []).map((it: any) => ({
        variantId: it.variantId,
        productName: it.productName,
        variantName: it.variantName,
        maxQty: Number(it.quantity),
        returnQty: Number(it.quantity),
        unitPrice: Number(it.lineTotal) / Math.max(1, Number(it.quantity)),
      }));
      setReturnBillItems(mapped);
      setReturnRefundAmt(Number(res.order.total_amount || 0));
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const updateReturnItemQty = (variantId: string, qty: number) => {
    setReturnBillItems((prev) => {
      const next = prev.map((it) =>
        it.variantId === variantId ? { ...it, returnQty: Math.min(it.maxQty, Math.max(0, qty)) } : it,
      );
      const calcRefund = next.reduce((s, it) => s + it.returnQty * it.unitPrice, 0);
      setReturnRefundAmt(Number(calcRefund.toFixed(2)));
      return next;
    });
  };

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const selectedItems = returnBillItems
        .filter((it) => it.returnQty > 0)
        .map((it) => ({ variantId: it.variantId, quantity: it.returnQty }));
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
          items: selectedItems.length > 0 ? selectedItems : undefined,
        }),
      });
      showToast(
        `${res.partial ? 'Partial return' : 'Return'} ${res.returnRecord.return_number} processed (${formatINR(returnRefundAmt)} via ${returnMethod})${returnRestock ? ' & stock restocked' : ''}.`,
        'ok',
      );
      setSelectedReturnBillId('');
      setReturnOrderId('');
      setReturnBillItems([]);
      setReturnRefundAmt(0);
      setShowReturn(false);
      loadPosData();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const sendWhatsAppReceipt = (rec: any) => {
    const storeName = rec.store?.store_name || "Dr. Venky's Pet Store";
    const rawPhone = String(rec.order?.customer_phone || '').replace(/[^\d]/g, '');
    const waPhone = rawPhone.length === 10 ? `91${rawPhone}` : rawPhone;
    const itemLines = (rec.items || [])
      .map((it: any) => `• ${it.productName} (${it.variantName || ''}) x${it.quantity} = ${formatINR(it.lineTotal)}`)
      .join('\n');
    const text = [
      `*${storeName}*`,
      `Invoice: ${rec.order.invoice_number}`,
      `Date: ${new Date(rec.order.created_at).toLocaleString('en-IN')}`,
      rec.order.customer_name ? `Customer: ${rec.order.customer_name}` : '',
      '',
      itemLines,
      '',
      Number(rec.order.discount_amount || 0) > 0 ? `Discount: -${formatINR(rec.order.discount_amount)}` : '',
      Number(rec.order.tax_amount || 0) > 0 ? `GST: ${formatINR(rec.order.tax_amount)}` : '',
      `*TOTAL PAID: ${formatINR(rec.order.total_amount)}*`,
      '',
      'Thank you for shopping with us! 🐾',
    ]
      .filter(Boolean)
      .join('\n');
    const url = waPhone
      ? `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  const filteredProducts = products.filter((p) => {
    if (activeFilter === 'dog' && String(p.pet_type || '').toLowerCase() !== 'dog') return false;
    if (activeFilter === 'cat' && String(p.pet_type || '').toLowerCase() !== 'cat') return false;
    if (activeFilter === 'rx' && !isRxRequired(p.prescription_check)) return false;
    if (activeFilter.startsWith('cat:') && p.category_name !== activeFilter.slice(4)) return false;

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

  const totalCartUnits = cart.reduce((s, i) => s + i.quantity, 0);

  return (
    <div className="min-h-screen bg-slate-100 p-2 sm:p-3 lg:p-3.5 pb-24 lg:pb-3.5 space-y-2.5 overflow-x-hidden">
      {/* Top POS Dashboard Strip */}
      <div className="bg-brand-ink text-white rounded-2xl px-3 py-2.5 sm:px-4 sm:py-3 space-y-2 no-print">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <img src={FAVICON_MARK_SRC} alt="Dr. Venky's Pet Store" className="h-8 sm:h-9 w-auto object-contain rounded-xl bg-white px-1.5 py-0.5 shrink-0" />
            <div className="min-w-0">
              <div className="font-display font-bold text-sm sm:text-base flex items-center gap-2 flex-wrap">
                <span className="truncate">Dr. Venky&apos;s POS</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                    !isOnline
                      ? 'bg-rose-500/20 text-rose-300'
                      : liveConnected
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {!isOnline ? <CloudOff className="w-3 h-3" /> : <Wifi className="w-3 h-3" />}
                  {!isOnline ? 'Offline' : liveConnected ? 'Live' : 'Sync...'}
                </span>
                {offlineQueue.length > 0 && (
                  <button
                    type="button"
                    onClick={syncOfflineQueue}
                    disabled={syncingQueue || !isOnline}
                    className="px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-extrabold hover:bg-amber-400 disabled:opacity-50"
                  >
                    {syncingQueue ? 'Syncing...' : `Sync ${offlineQueue.length}`}
                  </button>
                )}
              </div>
              <div className="text-[11px] text-slate-300 truncate">
                {dash?.currentCashier || session.user.fullName} •{' '}
                {dash?.activeShift
                  ? `Shift Open (${formatINR(dash.activeShift.expected_cash)})`
                  : 'No Shift'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {!dash?.activeShift ? (
              <button onClick={() => setShiftModal('open')} className="px-3 py-2 rounded-xl bg-brand-green font-bold whitespace-nowrap">Open Shift</button>
            ) : (
              <>
                <button onClick={() => openShiftReport()} className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 font-semibold inline-flex items-center gap-1 whitespace-nowrap">
                  <FileText className="w-3.5 h-3.5" /> <span className="hidden sm:inline">X/Z</span> Report
                </button>
                <button onClick={() => setShowCashMove(!showCashMove)} className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 font-semibold whitespace-nowrap">
                  Cash In/Out
                </button>
                <button onClick={() => { setShiftCash(Number(dash.activeShift.expected_cash)); setShiftModal('close'); }} className="px-3 py-2 rounded-xl bg-brand-orange font-bold whitespace-nowrap">
                  Close Shift
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setShowBillHistory(true)}
              className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 font-semibold inline-flex items-center gap-1 whitespace-nowrap"
              title="Search past bills, reprint, or edit items"
            >
              <History className="w-3.5 h-3.5" /> Bill History
            </button>
            <button
              type="button"
              onClick={() => setShowSalesReportModal(true)}
              className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 font-semibold inline-flex items-center gap-1 whitespace-nowrap"
              title="Live POS sales summary, UPI/Cash/Card breakdown & CSV export"
            >
              <FileText className="w-3.5 h-3.5" /> Sales Report
            </button>
            <button
              type="button"
              onClick={() => setShowCustomersModal(true)}
              className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 font-semibold inline-flex items-center gap-1 whitespace-nowrap"
              title="Browse saved customers, pets, credit & purchase history"
            >
              <Users className="w-3.5 h-3.5" /> Customers
            </button>
            {heldBills.length > 0 && (
              <button
                type="button"
                onClick={() => setShowHeldModal(true)}
                className="px-2.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold inline-flex items-center gap-1 whitespace-nowrap shadow-xs"
                title="View all held bills & items"
              >
                <PauseCircle className="w-3.5 h-3.5" /> Held ({heldBills.length})
              </button>
            )}
            <button onClick={() => setShowReturn(!showReturn)} className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 inline-flex items-center gap-1 whitespace-nowrap">
              <RotateCcw className="w-3.5 h-3.5" /> Return
            </button>
            <button
              type="button"
              onClick={() => setShowPrinterModal(true)}
              className={`px-2.5 py-2 rounded-xl font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
                printerConfig.printer
                  ? 'bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30 border border-emerald-400/30'
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
              title="Detect & configure receipt printer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="max-w-[130px] truncate">
                {printerConfig.printer ? printerConfig.printer.name : 'Detect Printer'}
              </span>
            </button>
            {!isStandalone && (
              <button onClick={handleInstallPosPwa} className="hidden md:inline-flex px-3 py-2 rounded-xl bg-brand-blue hover:bg-brand-blue-dark font-bold items-center gap-1.5 whitespace-nowrap">
                <Download className="w-3.5 h-3.5" /> Install POS
              </button>
            )}
            <button onClick={loadPosData} className="p-2 rounded-xl bg-white/10 hover:bg-white/20 shrink-0" title="Refresh"><RefreshCw className="w-4 h-4" /></button>
            <button onClick={() => setSession(null)} className="p-2 rounded-xl bg-white/10 hover:bg-rose-500/30 text-slate-200 hover:text-rose-200 shrink-0" title="Sign Out"><LogOut className="w-4 h-4" /></button>
          </div>
        </div>

        {/* Scrollable KPI Strip */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar text-[11px] pt-1 border-t border-white/10">
          <div className="px-2.5 py-1 rounded-lg bg-white/10 whitespace-nowrap">Today: <strong>{formatINR(dash?.kpis?.todays_sales)}</strong></div>
          <div className="px-2.5 py-1 rounded-lg bg-white/10 whitespace-nowrap">Bills: <strong>{dash?.kpis?.total_transactions || 0}</strong></div>
          <div className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-200 whitespace-nowrap">Held: <strong>{heldBills.length}</strong></div>
          <div className="px-2.5 py-1 rounded-lg bg-white/10 whitespace-nowrap">Cash: <strong>{formatINR(dash?.collections?.cash)}</strong></div>
          <div className="px-2.5 py-1 rounded-lg bg-white/10 whitespace-nowrap">UPI: <strong>{formatINR(dash?.collections?.upi)}</strong></div>
          <div className="px-2.5 py-1 rounded-lg bg-white/10 whitespace-nowrap">Card: <strong>{formatINR(dash?.collections?.card)}</strong></div>
        </div>
      </div>

      {/* Dedicated Mobile & Tablet Touch Mode Switcher (< lg) */}
      <div className="lg:hidden sticky top-2 z-30 bg-white/95 backdrop-blur rounded-2xl border border-slate-200 p-1.5 grid grid-cols-2 gap-1.5 shadow-sm no-print">
        <button
          type="button"
          onClick={() => setMobileTab('catalog')}
          className={`py-2.5 px-3 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 ${
            mobileTab === 'catalog' ? 'bg-brand-ink text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Search className="w-3.5 h-3.5" /> Catalog ({filteredProducts.length})
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('bill')}
          className={`py-2.5 px-3 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 ${
            mobileTab === 'bill' ? 'bg-brand-green text-white shadow-xs' : 'text-slate-700 bg-emerald-50 hover:bg-emerald-100'
          }`}
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          Bill ({totalCartUnits}) • {formatINR(amountDueAfterCredit)}
          {heldBills.length > 0 && (
            <span className="ml-1 px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px]">
              {heldBills.length}H
            </span>
          )}
        </button>
      </div>

      {/* Keyboard Shortcuts (Desktop Only) */}
      <div className="hidden lg:flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 px-1 no-print">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-mono">F2 / Alt+S Search</span>
          <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-mono">F4 / Alt+H Hold</span>
          <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-mono">F8 / Alt+P Pay</span>
          <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-mono">F9 / Alt+B Scan</span>
          <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-mono">Esc Close</span>
        </div>
      </div>

      {/* Main Counter Grid */}
      <div className="grid lg:grid-cols-12 gap-3 items-start no-print">
        {/* Left: Barcode + Instant Search + Category Filters + Product Grid */}
        <div className={`lg:col-span-6 min-w-0 space-y-2.5 ${mobileTab === 'bill' ? 'hidden lg:block' : 'block'}`}>
          <div className="bg-white rounded-2xl border border-slate-200 p-2.5 space-y-2">
            <div className="grid sm:grid-cols-2 gap-2">
              <form onSubmit={handleBarcodeScan} className="relative">
                <Barcode className="w-4 h-4 text-brand-green absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  ref={barcodeRef}
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  placeholder="Scan barcode / SKU (F9)"
                  className="w-full pl-9 pr-10 py-2 rounded-xl bg-emerald-50/70 border border-brand-green/30 text-xs font-mono focus:outline-none focus:border-brand-green"
                />
                <button
                  type="button"
                  onClick={() => setShowCameraScanner(true)}
                  title="Scan barcode with camera"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-brand-green hover:bg-emerald-100 transition"
                >
                  <Camera className="w-4 h-4" />
                </button>
              </form>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  ref={searchRef}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, brand, SKU (F2)..."
                  className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:bg-white focus:border-brand-green focus:outline-none"
                />
                {search && (
                  <button type="button" onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Category / Quick Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {categoryFilters.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveFilter(key)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition ${
                    activeFilter === key
                      ? 'bg-brand-ink text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-2 gap-2.5 lg:max-h-[60vh] lg:overflow-y-auto pr-0.5">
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
                    onClick={() => addVariantToCart(v0, p.name, p.prescription_check)}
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
                        <div className="flex items-center gap-1">
                          {isRxRequired(p.prescription_check) && (
                            <span className="px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[9px] font-extrabold">Rx</span>
                          )}
                          {avail0 > 0 && avail0 <= 5 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-orange-100 text-orange-800 text-[9px] font-bold">Low</span>
                          )}
                          {Number(v0.stock_reserved || 0) > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[9px] font-bold">
                              Held: {v0.stock_reserved}
                            </span>
                          )}
                        </div>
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
                            onClick={() => addVariantToCart(vr, p.name, p.prescription_check)}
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
                        onClick={() => addVariantToCart(v0, p.name, p.prescription_check)}
                        className="w-full text-right text-sm font-extrabold text-brand-green tabular-nums"
                      >
                        {formatINR(v0.pos_price ?? v0.sale_price ?? v0.selling_price)}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {filteredProducts.length === 0 && (
              <div className="col-span-full bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">
                No matching products in this filter.
              </div>
            )}
          </div>

          {dash?.recentBills?.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-3">
              <div className="flex items-center justify-between mb-2">
                <div className="text-xs font-bold text-slate-700">Recent Counter Bills (1-Click Reprint)</div>
                <button
                  type="button"
                  onClick={() => setShowBillHistory(true)}
                  className="text-[11px] font-bold text-brand-blue hover:underline"
                >
                  View All / Edit Bills →
                </button>
              </div>
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                {dash.recentBills.slice(0, 8).map((b: any) => (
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
        </div>

        {/* Right: Smooth Counter Billing Panel */}
        <div className={`lg:col-span-6 min-w-0 bg-white rounded-3xl border-2 border-slate-200 p-3.5 flex flex-col justify-between space-y-2.5 shadow-sm lg:sticky lg:top-3 lg:max-h-[calc(100vh-145px)] lg:overflow-y-auto ${mobileTab === 'catalog' ? 'hidden lg:flex' : 'flex'}`}>
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="font-display font-extrabold text-lg text-slate-900 flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-brand-green" /> Current Bill ({cart.length})
              </h2>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={handleHoldBill}
                  disabled={!cart.length || holdingBill}
                  className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 disabled:opacity-40 text-amber-800 text-xs font-bold inline-flex items-center gap-1"
                >
                  <PauseCircle className="w-3.5 h-3.5" /> {holdingBill ? 'Holding...' : 'Hold (Alt+H)'}
                </button>
                <button
                  type="button"
                  onClick={handleCancelWalkaway}
                  disabled={!cart.length && !selectedCustomer && !customerName && !customerPhone}
                  className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 disabled:opacity-40 text-rose-700 text-xs font-bold inline-flex items-center gap-1"
                  title="Customer walked away — unlink customer and clear entire bill"
                >
                  <X className="w-3.5 h-3.5" /> Cancel / New Bill
                </button>
              </div>
            </div>

            {/* Active Held Bills Banner right in Billing Panel — with Item Preview & Total */}
            {heldBills.length > 0 && (
              <div className="rounded-2xl bg-amber-50 border border-amber-300 p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[11px] font-extrabold text-amber-950 uppercase tracking-wide flex items-center gap-1.5">
                    <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                    Held Bills ({heldBills.length})
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowHeldModal(true)}
                    className="text-[11px] font-bold text-amber-800 hover:underline"
                  >
                    Expand All
                  </button>
                </div>
                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {heldBills.map((hb) => {
                    const p = parseHeldPayload(hb.payload);
                    const heldCart: any[] = Array.isArray(p.cart) ? p.cart : [];
                    const totalUnits = heldCart.reduce((s, it) => s + Number(it.quantity || 1), 0);
                    const itemsSummary = heldCart
                      .slice(0, 3)
                      .map((it) => `${it.productName} ×${it.quantity}`)
                      .join(' • ');
                    const moreCount = Math.max(0, heldCart.length - 3);
                    const heldTime = hb.created_at
                      ? new Date(hb.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
                      : '';
                    return (
                      <div key={hb.id} className="rounded-xl bg-white border border-amber-200 p-2 flex items-center justify-between gap-2 text-xs shadow-2xs">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-slate-900 truncate">{hb.label}</span>
                            {p.customerPhone && <span className="text-[10px] font-mono text-slate-500">{p.customerPhone}</span>}
                            {heldTime && (
                              <span className="text-[10px] text-amber-700 inline-flex items-center gap-0.5">
                                <Clock className="w-2.5 h-2.5" /> {heldTime}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-600 truncate mt-0.5">
                            {itemsSummary || `${totalUnits} item(s)`}
                            {moreCount > 0 ? ` +${moreCount} more` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-extrabold text-brand-green tabular-nums">{formatINR(p.grandTotal || 0)}</span>
                          <button
                            type="button"
                            onClick={() => resumeHeldBill(hb)}
                            className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-[11px] inline-flex items-center gap-1"
                          >
                            <PlayCircle className="w-3 h-3" /> Resume
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteHeldBill(hb)}
                            title="Discard held bill"
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* CRM Customer Lookup + Unlink + Store Credit */}
            <div className="relative space-y-2">
              {selectedCustomer ? (
                <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <UserCheck className="w-4 h-4 text-brand-green shrink-0" />
                    <div className="truncate">
                      <span className="font-bold text-slate-900">{selectedCustomer.full_name}</span>
                      <span className="text-slate-600 ml-1.5">{selectedCustomer.phone}</span>
                      <span className="ml-2 px-1.5 py-0.5 rounded-full bg-white border border-emerald-200 text-[10px] font-bold uppercase text-brand-green-dark">
                        {selectedCustomer.segment || 'customer'} • Credit: {formatINR(selectedCustomer.store_credit || 0)}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCustomer(null);
                      setCustomerName('');
                      setCustomerPhone('');
                      setUseStoreCredit(false);
                    }}
                    className="px-2 py-1 rounded-lg bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                    title="Unlink customer from bill"
                  >
                    <X className="w-3 h-3" /> Unlink
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_auto] gap-2">
                  <input
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Phone / Search CRM"
                    className="min-w-0 px-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-brand-green focus:outline-none"
                  />
                  <input
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Walk-in Customer Name"
                    className="min-w-0 px-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-brand-green focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setNewCustPhone(customerPhone);
                      setNewCustName(customerName);
                      setShowNewCustomer(true);
                    }}
                    className="col-span-2 sm:col-span-1 px-3 py-2 rounded-xl bg-brand-blue hover:bg-brand-blue-dark text-white text-xs font-bold inline-flex items-center justify-center gap-1 shrink-0"
                  >
                    <UserPlus className="w-3.5 h-3.5" /> New Customer
                  </button>
                </div>
              )}

              {customerMatches.length > 0 && !selectedCustomer && (
                <div className="absolute left-0 right-0 top-full mt-1 bg-white rounded-2xl shadow-2xl ring-1 ring-slate-200 p-1.5 z-40 max-h-48 overflow-y-auto">
                  <div className="flex items-center justify-between px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-400 border-b border-slate-100 mb-1">
                    <span>Matching CRM Customers</span>
                    <button type="button" onClick={() => setCustomerMatches([])} className="text-slate-400 hover:text-slate-700" title="Dismiss"><X className="w-3 h-3" /></button>
                  </div>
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

            {hasRxItems && (
              <div className="px-3 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-900 space-y-2">
                <div className="font-bold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                  Prescription / Vet Diet item in cart — verification required
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rxVerified}
                      onChange={(e) => setRxVerified(e.target.checked)}
                    />
                    Vet Rx Verified
                  </label>
                  <input
                    value={rxRef}
                    onChange={(e) => setRxRef(e.target.value)}
                    placeholder="Vet Name / Rx Ref # (optional)"
                    className="flex-1 min-w-[160px] px-2.5 py-1 rounded-lg border border-rose-200 bg-white text-[11px]"
                  />
                </div>
              </div>
            )}

            {/* Cart Lines */}
            <div className="space-y-1.5 max-h-40 overflow-y-auto divide-y divide-slate-100">
              {cart.map((item) => {
                const rawLine = item.unitPrice * item.quantity;
                const netLine = rawLine * (1 - item.discountPercent / 100);
                return (
                  <div key={item.variantId} className="pt-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-slate-900 truncate flex items-center gap-1.5">
                        <span className="truncate">{item.productName}</span>
                        {item.prescriptionCheck && <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[9px] font-extrabold shrink-0">Rx</span>}
                      </div>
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
                      <button onClick={() => setCart((p) => p.map((x) => x.variantId === item.variantId ? { ...x, quantity: Math.max(1, x.quantity - 1) } : x))} className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold">-</button>
                      <span className="w-6 text-center font-bold">{item.quantity}</span>
                      <button
                        onClick={() =>
                          setCart((p) =>
                            p.map((x) => {
                              if (x.variantId !== item.variantId) return x;
                              const nextQty = x.quantity + 1;
                              if (x.maxQty !== undefined && nextQty > x.maxQty) {
                                showToast(`Only ${x.maxQty} available for ${x.productName} (${x.variantName}).`, 'error');
                                return x;
                              }
                              return { ...x, quantity: nextQty };
                            }),
                          )
                        }
                        className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold"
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
                    <button onClick={() => setCart((p) => p.filter((x) => x.variantId !== item.variantId))} className="text-slate-400 hover:text-rose-600 p-1"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                );
              })}
              {cart.length === 0 && <p className="text-center text-xs text-slate-400 py-5">Scan a barcode or tap a product to start billing.</p>}
            </div>
          </div>

          <div className="border-t border-slate-200 pt-2.5 space-y-2.5">
            {/* Coupon + Discount + Delivery */}
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="col-span-3 sm:col-span-1">
                <span className="text-slate-500 flex items-center gap-1"><Tag className="w-3 h-3" /> Coupon</span>
                <div className="flex gap-1 mt-1">
                  <input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="CODE"
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200 uppercase font-mono text-[11px]"
                  />
                  {appliedCoupon ? (
                    <button type="button" onClick={() => { setAppliedCoupon(null); setCouponInput(''); }} className="px-2 rounded-lg bg-rose-50 text-rose-700 font-bold text-[11px]">×</button>
                  ) : (
                    <button type="button" onClick={handleApplyCoupon} disabled={!couponInput.trim() || !cart.length} className="px-2.5 rounded-lg bg-brand-ink text-white font-bold text-[11px] disabled:opacity-40">Apply</button>
                  )}
                </div>
              </div>
              <label className="block">
                <span className="text-slate-500">Bill Discount (₹)</span>
                <input type="number" min={0} value={billDiscount} onChange={(e) => setBillDiscount(Math.max(0, Number(e.target.value) || 0))} className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-slate-200" />
              </label>
              <label className="block">
                <span className="text-slate-500">Delivery (₹)</span>
                <input type="number" min={0} value={deliveryCharge} onChange={(e) => setDeliveryCharge(Math.max(0, Number(e.target.value) || 0))} className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-slate-200" />
              </label>
            </div>

            {availStoreCredit > 0 && (
              <label className="flex items-center justify-between px-3 py-2 rounded-xl bg-blue-50 border border-blue-200 text-xs cursor-pointer">
                <span className="font-bold text-brand-blue inline-flex items-center gap-1.5">
                  <Wallet className="w-3.5 h-3.5" /> Redeem Store Credit ({formatINR(availStoreCredit)} available)
                </span>
                <input type="checkbox" checked={useStoreCredit} onChange={(e) => setUseStoreCredit(e.target.checked)} />
              </label>
            )}

            {/* Payment Method Selector */}
            <div className="flex flex-wrap gap-1.5 text-xs">
              {(['upi', 'cash', 'debit_card', 'credit_card', 'split'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPayMethod(m)}
                  className={`px-3 py-2 rounded-xl font-bold uppercase border transition ${payMethod === m ? 'bg-brand-blue text-white border-brand-blue shadow-sm' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'}`}
                >
                  {m.replace('_', ' ')}
                </button>
              ))}
            </div>

            {/* Dynamic UPI QR Code */}
            {payMethod === 'upi' && amountDueAfterCredit > 0 && (
              <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-2.5 flex items-center gap-3 text-xs">
                {upiUri && (
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=${encodeURIComponent(upiUri)}`}
                    alt="UPI QR"
                    className="w-16 h-16 rounded-xl bg-white p-1 border border-slate-200 shrink-0"
                  />
                )}
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="font-bold text-slate-900 flex items-center gap-1">
                    <QrCode className="w-3.5 h-3.5 text-brand-blue" /> Dynamic UPI QR ({formatINR(amountDueAfterCredit)})
                  </div>
                  {editingUpi ? (
                    <div className="flex gap-1">
                      <input
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                        placeholder="store@upi"
                        className="flex-1 px-2 py-1 rounded-lg border border-slate-300 text-[11px] bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          window.localStorage.setItem('drvenky_pos_upi_id', upiId.trim());
                          setEditingUpi(false);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-brand-blue text-white font-bold text-[11px]"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-600 flex items-center gap-2">
                      <span className="truncate font-mono">{upiId}</span>
                      <button type="button" onClick={() => setEditingUpi(true)} className="text-brand-blue underline font-semibold">Edit UPI</button>
                    </div>
                  )}
                  <p className="text-[10px] text-slate-500">Customer scans to pay exact amount automatically.</p>
                </div>
              </div>
            )}

            {/* Cash Tendered & Change Calculator */}
            {payMethod === 'cash' && amountDueAfterCredit > 0 && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-bold text-slate-700">Cash Tendered (₹)</span>
                  <div className="flex gap-1 flex-wrap">
                    {[amountDueAfterCredit, 500, 1000, 2000].map((amt, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setCashTendered(Number(amt.toFixed(2)))}
                        className="px-2.5 py-1 rounded-lg bg-white border border-emerald-300 text-emerald-800 font-bold text-[11px] hover:bg-emerald-100"
                      >
                        {i === 0 ? 'Exact' : formatINR(amt)}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min={0}
                    value={cashTendered || ''}
                    onChange={(e) => setCashTendered(Number(e.target.value) || 0)}
                    placeholder={`Enter cash received (Due: ${formatINR(amountDueAfterCredit)})`}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-bold"
                  />
                  {cashTendered > 0 && (
                    <div className={`px-3 py-2 rounded-xl font-extrabold text-sm tabular-nums ${cashChangeDue < 0 ? 'bg-rose-100 text-rose-700' : 'bg-brand-green text-white'}`}>
                      {cashChangeDue < 0 ? `Short: ${formatINR(Math.abs(cashChangeDue))}` : `Change: ${formatINR(cashChangeDue)}`}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Split Payment */}
            {payMethod === 'split' && (
              <div className="space-y-1.5 text-xs">
                <div className="grid grid-cols-3 gap-2">
                  <input type="number" min={0} value={splitCash || ''} onChange={(e) => setSplitCash(Number(e.target.value) || 0)} placeholder="Cash ₹" className="px-3 py-2 rounded-xl border border-slate-200" />
                  <input type="number" min={0} value={splitUpi || ''} onChange={(e) => setSplitUpi(Number(e.target.value) || 0)} placeholder="UPI ₹" className="px-3 py-2 rounded-xl border border-slate-200" />
                  <input type="number" min={0} value={splitCard || ''} onChange={(e) => setSplitCard(Number(e.target.value) || 0)} placeholder="Card ₹" className="px-3 py-2 rounded-xl border border-slate-200" />
                </div>
                <div className="flex justify-between px-1 text-[11px] font-semibold">
                  <span className="text-slate-500">Split Total: {formatINR(splitCash + splitUpi + splitCard)}</span>
                  <span className={splitCash + splitUpi + splitCard + 0.01 < amountDueAfterCredit ? 'text-rose-600' : 'text-emerald-700'}>
                    {splitCash + splitUpi + splitCard + 0.01 < amountDueAfterCredit
                      ? `Remaining: ${formatINR(amountDueAfterCredit - (splitCash + splitUpi + splitCard))}`
                      : `Change: ${formatINR(Math.max(0, splitCash + splitUpi + splitCard - amountDueAfterCredit))}`}
                  </span>
                </div>
              </div>
            )}

            {/* Optional UPI / Card UTR / Auth Reference for Bank Reconciliation */}
            {payMethod !== 'cash' && amountDueAfterCredit > 0 && (
              <div className="flex items-center gap-2 text-xs">
                <input
                  value={payReference}
                  onChange={(e) => setPayReference(e.target.value)}
                  placeholder={
                    payMethod === 'upi'
                      ? 'UPI UTR / Ref # (optional, for reconciliation)'
                      : 'Card Auth Code / Last 4 / Ref # (optional)'
                  }
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-blue focus:outline-none font-mono text-[11px]"
                />
              </div>
            )}

            {/* Totals Summary */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-2.5 space-y-1">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                <span>Gross Subtotal</span>
                <span className="tabular-nums">{formatINR(grossSubtotal)}</span>
              </div>
              {totalDiscount > 0 && (
                <div className="flex items-center justify-between text-sm font-bold text-brand-orange-dark">
                  <span>Total Discount {appliedCoupon ? `(${appliedCoupon.code})` : ''}</span>
                  <span className="tabular-nums">- {formatINR(totalDiscount)}</span>
                </div>
              )}
              {taxEnabled && estimatedTax > 0 && (
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>{exclusiveTax > 0 ? 'GST Tax' : 'Incl. GST Tax'}</span>
                  <span className="tabular-nums">{exclusiveTax > 0 ? `+ ${formatINR(exclusiveTax)}` : formatINR(estimatedTax)}</span>
                </div>
              )}
              {deliveryCharge > 0 && (
                <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                  <span>Delivery Charge</span>
                  <span className="tabular-nums">+ {formatINR(deliveryCharge)}</span>
                </div>
              )}
              {storeCreditApplied > 0 && (
                <div className="flex items-center justify-between text-xs font-bold text-brand-blue">
                  <span>Store Credit Redeemed</span>
                  <span className="tabular-nums">- {formatINR(storeCreditApplied)}</span>
                </div>
              )}
              <div className="pt-1.5 border-t border-slate-200 flex items-center justify-between">
                <span className="text-sm font-extrabold text-slate-900">
                  {storeCreditApplied > 0 ? 'BALANCE DUE' : 'GRAND TOTAL'}
                </span>
                <span className="text-2xl font-extrabold text-brand-green tabular-nums">{formatINR(amountDueAfterCredit)}</span>
              </div>
            </div>

            <button
              disabled={!cart.length || checkingOut || (hasRxItems && !rxVerified)}
              onClick={handleCheckout}
              className="w-full py-3 rounded-2xl bg-brand-green hover:bg-brand-green-dark disabled:bg-slate-300 text-white font-bold text-sm shadow-lg inline-flex items-center justify-center gap-2 transition"
            >
              <CreditCard className="w-4 h-4" />
              {checkingOut
                ? 'Processing Sale...'
                : hasRxItems && !rxVerified
                  ? 'Verify Vet Rx to Complete Sale'
                  : 'Complete Sale & Print Receipt (F8)'}
            </button>
          </div>
        </div>
      </div>

      {/* Sticky Floating Touch Pay Bar on Mobile & Tablet */}
      {mobileTab === 'catalog' && cart.length > 0 && (
        <div className="fixed bottom-3 inset-x-3 z-40 lg:hidden no-print">
          <button
            type="button"
            onClick={() => setMobileTab('bill')}
            className="w-full py-3.5 px-4 rounded-2xl bg-brand-green hover:bg-brand-green-dark text-white shadow-2xl flex items-center justify-between font-bold text-sm"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="w-4 h-4" />
              {totalCartUnits} item{totalCartUnits > 1 ? 's' : ''} • {formatINR(amountDueAfterCredit)}
            </span>
            <span className="px-3 py-1 rounded-xl bg-white/20 text-xs font-extrabold">View Bill &amp; Pay →</span>
          </button>
        </div>
      )}

      {/* Add New Customer CRM Modal */}
      {showNewCustomer && (
        <div className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-4 no-print">
          <form onSubmit={handleCreateCustomer} className="bg-white rounded-3xl p-6 max-w-md w-full space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-slate-900">Add New Customer to CRM</h3>
              <button type="button" onClick={() => setShowNewCustomer(false)} className="p-1 text-slate-400 hover:text-slate-700"><X className="w-5 h-5" /></button>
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
        <div className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-4 no-print">
          <form onSubmit={handleCashMovement} className="bg-white rounded-3xl border border-slate-200 p-6 max-w-md w-full space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base">Record Cash Register Movement</h3>
              <button type="button" onClick={() => setShowCashMove(false)} className="text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select value={cashMoveType} onChange={(e) => setCashMoveType(e.target.value as any)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white">
                <option value="expense">Petty Cash Expense</option>
                <option value="withdrawal">Owner Withdrawal</option>
                <option value="deposit">Cash Deposit</option>
              </select>
              <input required type="number" min={1} value={cashMoveAmt || ''} onChange={(e) => setCashMoveAmt(Number(e.target.value) || 0)} placeholder="Amount ₹" className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            </div>
            <input required value={cashMoveReason} onChange={(e) => setCashMoveReason(e.target.value)} placeholder="Reason (e.g. Courier tip, Bank deposit)" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowCashMove(false)} className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-bold">Cancel</button>
              <button type="submit" className="flex-1 py-2.5 rounded-xl bg-brand-green text-white text-xs font-bold">Save Movement</button>
            </div>
          </form>
        </div>
      )}

      {/* Return / Partial-Item Return Modal */}
      {showReturn && (
        <div className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-4 no-print">
          <form onSubmit={handleReturnSubmit} className="bg-white rounded-3xl border border-slate-200 p-6 max-w-lg w-full space-y-3 text-xs max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base">Process Sales Return / Partial Return</h3>
              <button type="button" onClick={() => setShowReturn(false)} className="text-slate-400 hover:text-slate-700"><X className="w-5 h-5" /></button>
            </div>
            {dash?.recentBills?.length > 0 && (
              <select
                value={selectedReturnBillId}
                onChange={(e) => {
                  if (e.target.value) loadBillForReturn(e.target.value);
                  else setSelectedReturnBillId('');
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50"
              >
                <option value="">Select a recent bill to load items...</option>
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

            {returnBillItems.length > 0 && (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-2">
                <div className="font-bold text-slate-700">Select Item Quantities to Return</div>
                {returnBillItems.map((it) => (
                  <div key={it.variantId} className="flex items-center justify-between gap-2">
                    <div className="truncate flex-1">
                      <span className="font-semibold text-slate-900">{it.productName}</span>
                      <span className="text-slate-500 ml-1">({it.variantName})</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button type="button" onClick={() => updateReturnItemQty(it.variantId, it.returnQty - 1)} className="w-6 h-6 rounded bg-white border border-slate-200 font-bold">-</button>
                      <span className="w-10 text-center font-bold">{it.returnQty}/{it.maxQty}</span>
                      <button type="button" onClick={() => updateReturnItemQty(it.variantId, it.returnQty + 1)} className="w-6 h-6 rounded bg-white border border-slate-200 font-bold">+</button>
                    </div>
                  </div>
                ))}
              </div>
            )}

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
                  <option value="store_credit">Store Credit (Wallet)</option>
                </select>
              </label>
            </div>
            <input required value={returnReason} onChange={(e) => setReturnReason(e.target.value)} placeholder="Return reason" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
            <label className="flex items-center gap-2 text-slate-700 font-semibold">
              <input type="checkbox" checked={returnRestock} onChange={(e) => setReturnRestock(e.target.checked)} />
              Restock returned items back into inventory
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowReturn(false)} className="flex-1 py-2.5 rounded-xl border border-slate-200 font-bold">Cancel</button>
              <button type="submit" className="flex-1 py-2.5 rounded-xl bg-brand-orange text-white font-bold">Submit Return</button>
            </div>
          </form>
        </div>
      )}

      {/* Printable X/Z Shift Report Modal */}
      {shiftReport && (
        <div className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-4 pos-print-modal">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full space-y-3 text-xs font-mono pos-receipt-print">
            <div className="text-center border-b border-dashed border-slate-300 pb-3">
              <div className="font-bold text-sm">{shiftReport.store?.store_name || "Dr. Venky's Pet Store"}</div>
              <div className="font-extrabold text-xs mt-1">{shiftReport.reportType} — SHIFT SUMMARY</div>
              <div>Cashier: {shiftReport.shift.cashier_name}</div>
              <div>Register: {shiftReport.shift.register_name}</div>
              <div>Opened: {new Date(shiftReport.shift.opened_at).toLocaleString('en-IN')}</div>
              {shiftReport.shift.closed_at && <div>Closed: {new Date(shiftReport.shift.closed_at).toLocaleString('en-IN')}</div>}
            </div>
            <div className="space-y-1 border-b border-dashed border-slate-300 pb-2">
              <div className="flex justify-between"><span>Total Bills</span><span>{shiftReport.sales.total_bills}</span></div>
              <div className="flex justify-between"><span>Gross Sales</span><span>{formatINR(shiftReport.sales.gross_sales)}</span></div>
              <div className="flex justify-between"><span>Discounts</span><span>- {formatINR(shiftReport.sales.total_discounts)}</span></div>
              <div className="flex justify-between"><span>GST Tax</span><span>{formatINR(shiftReport.sales.total_tax)}</span></div>
              <div className="flex justify-between font-bold"><span>Net Sales</span><span>{formatINR(shiftReport.sales.net_sales)}</span></div>
            </div>
            <div className="space-y-1 border-b border-dashed border-slate-300 pb-2">
              <div className="font-bold">Collections</div>
              <div className="flex justify-between"><span>Cash</span><span>{formatINR(shiftReport.paymentsByMethod.cash)}</span></div>
              <div className="flex justify-between"><span>UPI</span><span>{formatINR(shiftReport.paymentsByMethod.upi)}</span></div>
              <div className="flex justify-between"><span>Card</span><span>{formatINR((shiftReport.paymentsByMethod.debit_card || 0) + (shiftReport.paymentsByMethod.credit_card || 0))}</span></div>
              <div className="flex justify-between"><span>Store Credit</span><span>{formatINR(shiftReport.paymentsByMethod.store_credit)}</span></div>
            </div>
            <div className="space-y-1 border-b border-dashed border-slate-300 pb-2">
              <div className="flex justify-between"><span>Opening Cash</span><span>{formatINR(shiftReport.shift.opening_cash)}</span></div>
              <div className="flex justify-between"><span>Returns ({shiftReport.returns.return_count})</span><span>- {formatINR(shiftReport.returns.total_refunds)}</span></div>
              <div className="flex justify-between font-bold"><span>Expected Cash</span><span>{formatINR(shiftReport.shift.expected_cash)}</span></div>
              {shiftReport.shift.actual_cash !== null && shiftReport.shift.actual_cash !== undefined && (
                <>
                  <div className="flex justify-between"><span>Actual Counted</span><span>{formatINR(shiftReport.shift.actual_cash)}</span></div>
                  <div className="flex justify-between font-bold"><span>Variance</span><span>{formatINR(shiftReport.shift.cash_variance)}</span></div>
                </>
              )}
            </div>
            <div className="flex gap-2 pt-2 no-print">
              <button onClick={() => window.print()} className="flex-1 py-2 rounded-xl bg-brand-ink text-white font-sans font-bold inline-flex items-center justify-center gap-1">
                <Printer className="w-3.5 h-3.5" /> Print Report
              </button>
              <button onClick={() => setShiftReport(null)} className="flex-1 py-2 rounded-xl bg-brand-green text-white font-sans font-bold">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* POS Live Sales & Payment Breakdown Report Modal */}
      {showSalesReportModal && (
        <div className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-4 no-print">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 max-w-3xl w-full max-h-[88vh] flex flex-col space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display font-bold text-lg text-slate-900 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-brand-green" /> POS Sales &amp; Payment Report
                </h3>
                <p className="text-[11px] text-slate-500">Live store sales, held/suspended bills, and UPI / Cash / Card transaction counts.</p>
              </div>
              <button type="button" onClick={() => setShowSalesReportModal(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {([
                  ['today', 'Today'],
                  ['yesterday', 'Yesterday'],
                  ['7d', '7 Days'],
                  ['30d', '30 Days'],
                  ['all', 'All Time'],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPosReportRange(key)}
                    className={`px-3 py-1.5 rounded-xl font-bold border transition ${
                      posReportRange === key
                        ? 'bg-brand-ink text-white border-brand-ink'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={exportPosReportCsv}
                disabled={!posSalesReport?.orders?.length}
                className="px-3.5 py-1.5 rounded-xl bg-brand-green hover:bg-brand-green-dark disabled:opacity-40 text-white font-bold inline-flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
            </div>

            {posSalesReportLoading ? (
              <p className="text-center text-slate-400 py-8">Loading sales report...</p>
            ) : posSalesReport ? (
              <div className="flex-1 overflow-y-auto space-y-4 pr-1">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <div className="text-slate-500">Completed Sales</div>
                    <div className="text-lg font-extrabold text-slate-900">{posSalesReport.summary?.pos_orders || 0} bills</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
                    <div className="text-emerald-800 font-semibold">Total Revenue</div>
                    <div className="text-lg font-extrabold text-brand-green">{formatINR(posSalesReport.summary?.gross_sales)}</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
                    <div className="text-amber-800 font-semibold">Held / Suspended</div>
                    <div className="text-lg font-extrabold text-amber-700">{posSalesReport.summary?.held_count || 0} ({formatINR(posSalesReport.summary?.held_value)})</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200">
                    <div className="text-rose-700 font-semibold">Refunds</div>
                    <div className="text-lg font-extrabold text-rose-700">{formatINR(posSalesReport.summary?.refunds)}</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {(['upi', 'cash', 'debit_card', 'credit_card', 'store_credit'] as const).map((m) => {
                    const row = (posSalesReport.paymentBreakdown || []).find((x: any) => x.method === m);
                    return (
                      <div key={m} className="p-2.5 rounded-xl border border-slate-200 bg-white">
                        <div className="text-[10px] font-bold uppercase text-slate-400">{m.replace('_', ' ')}</div>
                        <div className="text-sm font-extrabold text-slate-900 tabular-nums">{formatINR(row?.total || 0)}</div>
                        <div className="text-[10px] text-slate-500">{row?.transactions || 0} txns</div>
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-2xl border border-slate-200 overflow-hidden">
                  <div className="bg-slate-50 px-3 py-2 font-bold text-slate-700 border-b border-slate-200">
                    Transactions ({posSalesReport.orders?.length || 0})
                  </div>
                  <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
                    {(posSalesReport.orders || []).map((o: any) => (
                      <div key={o.id} className="px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                        <div className="min-w-0">
                          <span className="font-mono font-bold text-slate-900">{o.invoice_number || o.order_number}</span>
                          <span className="text-slate-500 ml-2">{o.customer_name || 'Walk-in'}</span>
                          <span className="text-slate-400 ml-2 uppercase font-mono">({o.payment_methods})</span>
                        </div>
                        <span className="font-bold text-brand-green tabular-nums shrink-0">{formatINR(o.total_amount)}</span>
                      </div>
                    ))}
                    {(!posSalesReport.orders || posSalesReport.orders.length === 0) && (
                      <p className="p-6 text-center text-slate-400">No transactions in this period.</p>
                    )}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* POS Customers Directory & History Modal */}
      {showCustomersModal && (
        <div className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-4 no-print">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 max-w-3xl w-full max-h-[86vh] flex flex-col space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display font-bold text-lg text-slate-900 flex items-center gap-2">
                  <Users className="w-5 h-5 text-brand-blue" /> Customers Directory
                </h3>
                <p className="text-[11px] text-slate-500">All POS &amp; online customers with pets, store credit, spend &amp; bill history.</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowCustomersModal(false);
                    setShowNewCustomer(true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-brand-green hover:bg-brand-green-dark text-white font-bold inline-flex items-center gap-1"
                >
                  <UserPlus className="w-3.5 h-3.5" /> New Customer
                </button>
                <button type="button" onClick={() => setShowCustomersModal(false)} className="text-slate-400 hover:text-slate-700">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={crmCustomerSearch}
                onChange={(e) => setCrmCustomerSearch(e.target.value)}
                placeholder="Search customer by name, phone number, or email..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-blue focus:outline-none"
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {crmCustomersLoading ? (
                <p className="text-center text-slate-400 py-10">Loading customers...</p>
              ) : crmCustomers.length === 0 ? (
                <p className="text-center text-slate-400 py-10">No customers found. Click &ldquo;New Customer&rdquo; to add one.</p>
              ) : (
                crmCustomers.map((c) => {
                  const petsList = Array.isArray(c.pets) ? c.pets : [];
                  return (
                    <div key={c.id} className="rounded-2xl border border-slate-200 p-3.5 hover:border-brand-blue/60 transition flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-slate-900">{c.full_name}</span>
                          <span className="font-mono text-[11px] text-slate-600">{c.phone}</span>
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold uppercase text-slate-700">
                            {c.segment || 'customer'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2">
                          <span>Bills: <strong className="text-slate-800">{c.order_count || 0}</strong></span>
                          <span>• Spend: <strong className="text-brand-green">{formatINR(c.lifetime_value || 0)}</strong></span>
                          <span>• Credit: <strong className="text-brand-blue">{formatINR(c.store_credit || 0)}</strong></span>
                          {petsList.length > 0 && (
                            <span>• Pets: <strong className="text-slate-700">{petsList.map((pt: any) => pt.pet_name).join(', ')}</strong></span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCustomer(c);
                            setCustomerName(c.full_name);
                            setCustomerPhone(c.phone);
                            setCustomerMatches([]);
                            setShowCustomersModal(false);
                            showToast(`Selected customer: ${c.full_name}`, 'ok');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-brand-green hover:bg-brand-green-dark text-white font-bold inline-flex items-center gap-1"
                        >
                          <UserCheck className="w-3.5 h-3.5" /> Select for Bill
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowCustomersModal(false);
                            setBillHistorySearch(c.phone || c.full_name || '');
                            setBillHistoryRange('all');
                            setShowBillHistory(true);
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold inline-flex items-center gap-1"
                        >
                          <History className="w-3.5 h-3.5" /> Bills
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Held Bills Detailed Drawer / Modal */}
      {showHeldModal && (
        <div className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-4 no-print">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 max-w-2xl w-full max-h-[85vh] flex flex-col space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                  <PauseCircle className="w-4 h-4 text-amber-600" /> Held Bills ({heldBills.length})
                </h3>
                <p className="text-[11px] text-slate-500">Resuming a held bill automatically holds your active cart if it has items.</p>
              </div>
              <button type="button" onClick={() => setShowHeldModal(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-3">
              {heldBills.map((hb) => {
                const p = parseHeldPayload(hb.payload);
                const heldCart: any[] = Array.isArray(p.cart) ? p.cart : [];
                return (
                  <div key={hb.id} className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <div className="font-bold text-sm text-slate-900">{hb.label}</div>
                        <div className="text-[11px] text-slate-500">
                          {p.customerPhone ? `${p.customerPhone} • ` : ''}
                          Held at {new Date(hb.created_at).toLocaleString('en-IN')}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-extrabold text-brand-green tabular-nums">{formatINR(p.grandTotal || 0)}</span>
                        <button
                          type="button"
                          onClick={() => resumeHeldBill(hb)}
                          className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold inline-flex items-center gap-1"
                        >
                          <PlayCircle className="w-3.5 h-3.5" /> Resume Bill
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteHeldBill(hb)}
                          className="px-2.5 py-1.5 rounded-xl border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 font-bold"
                        >
                          Discard
                        </button>
                      </div>
                    </div>
                    <div className="rounded-xl bg-white border border-amber-100 divide-y divide-slate-100">
                      {heldCart.map((it, idx) => (
                        <div key={idx} className="px-3 py-1.5 flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-slate-800 truncate">{it.productName} ({it.variantName})</span>
                          <span className="shrink-0 text-slate-600 tabular-nums">
                            ×{it.quantity} • <strong>{formatINR(Number(it.unitPrice) * Number(it.quantity))}</strong>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
              {heldBills.length === 0 && (
                <p className="text-center text-slate-400 py-8">No held bills right now.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Searchable POS Bill History Modal (Today, Yesterday, 7 Days, All + Reprint / Edit / Return) */}
      {showBillHistory && (
        <div className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-4 no-print">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 max-w-4xl w-full max-h-[88vh] flex flex-col space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display font-bold text-lg text-slate-900 flex items-center gap-2">
                  <History className="w-5 h-5 text-brand-green" /> POS Bill History
                </h3>
                <p className="text-[11px] text-slate-500">Search past bills by invoice #, customer name, phone, or product — reprint, edit items, or process returns.</p>
              </div>
              <button type="button" onClick={() => setShowBillHistory(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={billHistorySearch}
                  onChange={(e) => setBillHistorySearch(e.target.value)}
                  placeholder="Search invoice # (POS-5022), customer name, phone, or item..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-green focus:outline-none"
                />
              </div>
              <div className="flex gap-1.5">
                {([
                  ['today', 'Today'],
                  ['yesterday', 'Yesterday'],
                  ['7d', 'Last 7 Days'],
                  ['all', 'All Bills'],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setBillHistoryRange(key)}
                    className={`px-3 py-2 rounded-xl font-bold border transition ${
                      billHistoryRange === key
                        ? 'bg-brand-ink text-white border-brand-ink'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {billHistoryLoading ? (
                <p className="text-center text-slate-400 py-10">Loading bills...</p>
              ) : billHistory.length === 0 ? (
                <p className="text-center text-slate-400 py-10">No bills match your search or date filter.</p>
              ) : (
                billHistory.map((b) => {
                  const wasEdited = String(b.notes || '').includes('Edited ');
                  const canEdit = b.status !== 'returned' && b.status !== 'cancelled';
                  const itemsPreview = (b.items || [])
                    .map((it: any) => `${it.productName} ×${it.quantity}`)
                    .join(' • ');
                  return (
                    <div key={b.id} className="rounded-2xl border border-slate-200 p-3.5 hover:border-brand-green/60 transition space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-extrabold text-sm text-slate-900">{b.invoice_number || b.order_number}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            b.status === 'returned'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            {b.status === 'returned' ? 'Returned' : 'Paid'}
                          </span>
                          {wasEdited && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-blue-100 text-brand-blue">
                              Edited
                            </span>
                          )}
                          <span className="text-[11px] text-slate-500">
                            {new Date(b.created_at).toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-base font-extrabold text-brand-green tabular-nums">{formatINR(b.total_amount)}</span>
                          {Array.isArray(b.revisions) && b.revisions.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setCompareRevisionBill(b)}
                              className="px-2.5 py-1.5 rounded-xl bg-blue-50 border border-blue-200 hover:bg-blue-100 text-brand-blue font-bold inline-flex items-center gap-1"
                            >
                              <FileText className="w-3.5 h-3.5" /> Old vs New ({b.revisions.length})
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setShowBillHistory(false);
                              reprintBill(b.id);
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold inline-flex items-center gap-1"
                          >
                            <Printer className="w-3.5 h-3.5" /> Reprint
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEditBillModal(b)}
                              className="px-2.5 py-1.5 rounded-xl bg-brand-blue hover:bg-brand-blue-dark text-white font-bold inline-flex items-center gap-1"
                            >
                              <Pencil className="w-3.5 h-3.5" /> Edit Bill
                            </button>
                          )}
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => {
                                setShowBillHistory(false);
                                setShowReturn(true);
                                loadBillForReturn(b.id);
                              }}
                              className="px-2.5 py-1.5 rounded-xl bg-orange-50 border border-orange-200 hover:bg-brand-orange hover:text-white text-brand-orange-dark font-bold inline-flex items-center gap-1"
                            >
                              <RotateCcw className="w-3.5 h-3.5" /> Return
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                        <span className="truncate">
                          <strong>{b.customer_name || 'Walk-in'}</strong>
                          {b.customer_phone ? ` (${b.customer_phone})` : ''}
                          {' — '}
                          {itemsPreview || 'No items'}
                        </span>
                        <span className="shrink-0 text-slate-500 uppercase font-mono">
                          {(b.payments || []).map((p: any) => `${String(p.method || '').replace('_', ' ')}: ${formatINR(p.amount)}`).join(' + ')}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit / Exchange Existing Bill Modal */}
      {editingBill && (() => {
        const origTotal = Number(editingBill.total_amount || 0);
        const origShip = Number(editingBill.shipping_charge || 0);
        const newSub = editBillItems.reduce((s, it) => s + it.unitPrice * it.quantity, 0);
        const newTotal = Math.max(0, Number((newSub - Math.min(Math.max(0, Number(editDiscountAmt || 0)), newSub) + origShip).toFixed(2)));
        const diff = Number((newTotal - origTotal).toFixed(2));
        const addMatches = editAddSearch.trim().length >= 1
          ? products
              .flatMap((p) =>
                (p.variants || []).map((v: any) => ({
                  variantId: v.id,
                  sku: v.sku,
                  productName: p.name,
                  variantName: v.variant_name,
                  unitPrice: Number(v.effective_pos_price ?? v.pos_price ?? v.sale_price ?? v.selling_price),
                  avail: Math.max(0, Number(v.stock_on_hand) - Number(v.stock_reserved || 0)),
                })),
              )
              .filter((x) => {
                const q = editAddSearch.trim().toLowerCase();
                return (
                  x.productName.toLowerCase().includes(q) ||
                  String(x.sku || '').toLowerCase().includes(q) ||
                  String(x.variantName || '').toLowerCase().includes(q)
                );
              })
              .slice(0, 6)
          : [];

        return (
          <div className="fixed inset-0 z-[60] bg-black/60 grid place-items-center p-4 no-print">
            <form onSubmit={handleSaveEditedBill} className="bg-white rounded-3xl border border-slate-200 p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto space-y-4 text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-display font-bold text-lg text-slate-900 flex items-center gap-2">
                    <Pencil className="w-4 h-4 text-brand-blue" /> Edit Bill {editingBill.invoice_number}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Customer: <strong>{editingBill.customer_name || 'Walk-in'}</strong> • Stock is automatically restocked/deducted on save.
                  </p>
                </div>
                <button type="button" onClick={() => setEditingBill(null)} className="text-slate-400 hover:text-slate-700">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Current Items on Bill */}
              <div className="space-y-2">
                <div className="font-bold text-slate-700">Items on This Bill</div>
                <div className="rounded-2xl border border-slate-200 divide-y divide-slate-100">
                  {editBillItems.map((it) => (
                    <div key={it.variantId} className="p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-slate-900 truncate">{it.productName}</div>
                        <div className="text-[11px] text-slate-500">{it.variantName} • {formatINR(it.unitPrice)} each</div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setEditBillItems((prev) =>
                              prev
                                .map((x) => (x.variantId === it.variantId ? { ...x, quantity: x.quantity - 1 } : x))
                                .filter((x) => x.quantity > 0),
                            )
                          }
                          className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold"
                        >
                          -
                        </button>
                        <span className="w-6 text-center font-bold">{it.quantity}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setEditBillItems((prev) =>
                              prev.map((x) => (x.variantId === it.variantId ? { ...x, quantity: x.quantity + 1 } : x)),
                            )
                          }
                          className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold"
                        >
                          +
                        </button>
                        <span className="w-20 text-right font-bold tabular-nums">{formatINR(it.unitPrice * it.quantity)}</span>
                        <button
                          type="button"
                          onClick={() => setEditBillItems((prev) => prev.filter((x) => x.variantId !== it.variantId))}
                          className="p-1 text-slate-400 hover:text-rose-600"
                          title="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {editBillItems.length === 0 && (
                    <p className="p-4 text-center text-rose-600 font-semibold">Add at least one replacement item below (or use Return for a full refund).</p>
                  )}
                </div>
              </div>

              {/* Add Replacement / Extra Item Picker */}
              <div className="space-y-1.5">
                <div className="font-bold text-slate-700">Add Replacement or Extra Item</div>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={editAddSearch}
                    onChange={(e) => setEditAddSearch(e.target.value)}
                    placeholder="Type product name or SKU to add to this bill..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-green focus:outline-none"
                  />
                </div>
                {addMatches.length > 0 && (
                  <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 max-h-40 overflow-y-auto shadow-sm">
                    {addMatches.map((m) => (
                      <button
                        key={m.variantId}
                        type="button"
                        disabled={m.avail <= 0}
                        onClick={() => {
                          setEditBillItems((prev) => {
                            const exists = prev.find((x) => x.variantId === m.variantId);
                            if (exists) {
                              return prev.map((x) => (x.variantId === m.variantId ? { ...x, quantity: x.quantity + 1 } : x));
                            }
                            return [...prev, { variantId: m.variantId, sku: m.sku, productName: m.productName, variantName: m.variantName, quantity: 1, unitPrice: m.unitPrice }];
                          });
                          setEditAddSearch('');
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-emerald-50 disabled:opacity-40 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 truncate">{m.productName} ({m.variantName})</div>
                          <div className="text-[10px] font-mono text-slate-500">{m.sku} • Avail: {m.avail}</div>
                        </div>
                        <span className="inline-flex items-center gap-1 font-bold text-brand-green shrink-0">
                          <Plus className="w-3.5 h-3.5" /> {formatINR(m.unitPrice)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Balance Difference & Settlement */}
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2">
                <div className="flex justify-between text-slate-600">
                  <span>Original Bill Total</span>
                  <span className="font-bold tabular-nums">{formatINR(origTotal)}</span>
                </div>
                <div className="flex justify-between text-slate-900 font-bold">
                  <span>New Bill Total</span>
                  <span className="tabular-nums">{formatINR(newTotal)}</span>
                </div>
                <div className={`pt-2 border-t border-slate-200 flex justify-between items-center font-extrabold text-sm ${
                  diff > 0 ? 'text-brand-blue' : diff < 0 ? 'text-brand-orange-dark' : 'text-emerald-700'
                }`}>
                  <span>{diff > 0 ? 'Collect Balance from Customer' : diff < 0 ? 'Refund Difference to Customer' : 'Even Exchange (No Balance)'}</span>
                  <span className="tabular-nums">{diff === 0 ? '₹0' : formatINR(Math.abs(diff))}</span>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-600">Bill Discount (₹)</span>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={editDiscountAmt}
                    onChange={(e) => setEditDiscountAmt(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </label>
                {diff !== 0 && (
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-600">{diff > 0 ? 'Balance Payment Method' : 'Refund Method'}</span>
                    <select
                      value={editAdjMethod}
                      onChange={(e) => setEditAdjMethod(e.target.value as any)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    >
                      <option value="cash">Cash</option>
                      <option value="upi">UPI</option>
                      <option value="debit_card">Debit Card</option>
                      <option value="credit_card">Credit Card</option>
                      {diff < 0 && <option value="store_credit">Store Credit (Wallet)</option>}
                    </select>
                  </label>
                )}
                {diff > 0 && editAdjMethod !== 'cash' && (
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-600">UTR / Auth Ref # (optional)</span>
                    <input
                      value={editAdjRef}
                      onChange={(e) => setEditAdjRef(e.target.value)}
                      placeholder="UTR / Ref #"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
                    />
                  </label>
                )}
                <label className="block space-y-1 sm:col-span-2">
                  <span className="font-semibold text-slate-600">Edit Reason</span>
                  <input
                    required
                    value={editReason}
                    onChange={(e) => setEditReason(e.target.value)}
                    placeholder="e.g. Customer swapped 1kg pack for 3kg pack"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </label>
              </div>

              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => setEditingBill(null)} className="flex-1 py-2.5 rounded-xl border border-slate-200 font-bold text-slate-700">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!editBillItems.length || savingBillEdit}
                  className="flex-1 py-2.5 rounded-xl bg-brand-green hover:bg-brand-green-dark disabled:bg-slate-300 text-white font-bold"
                >
                  {savingBillEdit ? 'Saving...' : 'Save Edited Bill & Print Receipt'}
                </button>
              </div>
            </form>
          </div>
        );
      })()}

      {/* Old Bill vs New Bill Revision Comparison Modal */}
      {compareRevisionBill && (
        <div className="fixed inset-0 z-[70] bg-black/60 grid place-items-center p-4 no-print">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 max-w-3xl w-full max-h-[88vh] overflow-y-auto space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display font-bold text-lg text-slate-900">
                  Saved Bill Revisions — {compareRevisionBill.invoice_number}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Both the original (old) bill and revised (new) bill are permanently preserved for audit &amp; accounting.
                </p>
              </div>
              <button type="button" onClick={() => setCompareRevisionBill(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            {(compareRevisionBill.revisions || []).map((rev: any, idx: number) => {
              const oldV = rev.oldValues || {};
              const newV = rev.newValues || {};
              return (
                <div key={rev.id || idx} className="rounded-2xl border border-slate-200 p-4 space-y-3 bg-slate-50/50">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                    <span>
                      Edited by <strong className="text-slate-900">{rev.editedBy || 'Staff'}</strong> on{' '}
                      {new Date(rev.editedAt).toLocaleString('en-IN')}
                    </span>
                    <span className="font-semibold text-brand-blue">{newV.reason || 'Bill edited'}</span>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-2">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                        <span className="font-extrabold uppercase text-[10px] text-slate-500">Old Bill (Before)</span>
                        <span className="font-extrabold text-slate-800 tabular-nums">{formatINR(oldV.totalAmount || 0)}</span>
                      </div>
                      <div className="space-y-1 text-[11px]">
                        {(oldV.items || []).map((it: any, i: number) => (
                          <div key={i} className="flex justify-between gap-2">
                            <span className="truncate">{it.productName || it.product_name} ×{it.quantity}</span>
                            <span className="font-semibold tabular-nums shrink-0">{formatINR(it.lineTotal ?? it.line_total ?? 0)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="rounded-xl bg-emerald-50/50 border border-emerald-200 p-3 space-y-2">
                      <div className="flex items-center justify-between border-b border-emerald-200/60 pb-1.5">
                        <span className="font-extrabold uppercase text-[10px] text-emerald-800">New Bill (After)</span>
                        <span className="font-extrabold text-brand-green tabular-nums">{formatINR(newV.totalAmount || 0)}</span>
                      </div>
                      <div className="space-y-1 text-[11px]">
                        {(newV.items || []).map((it: any, i: number) => (
                          <div key={i} className="flex justify-between gap-2">
                            <span className="truncate">{it.productName || it.product_name} ×{it.quantity}</span>
                            <span className="font-semibold tabular-nums shrink-0">{formatINR(it.lineTotal ?? it.line_total ?? 0)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
            <div className="flex justify-end">
              <button type="button" onClick={() => setCompareRevisionBill(null)} className="px-5 py-2 rounded-xl bg-brand-ink text-white font-bold">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Client-Side Printer Auto-Detection & Configuration Modal */}
      {showPrinterModal && (
        <div className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-4 no-print">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 max-w-md w-full space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                <Printer className="w-4 h-4 text-brand-green" /> Receipt Printer Setup
              </h3>
              <button type="button" onClick={() => setShowPrinterModal(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase text-slate-400">Active Printer</div>
                <div className="font-bold text-slate-900 truncate">
                  {printerConfig.printer ? printerConfig.printer.name : 'No printer detected yet'}
                </div>
                {printerConfig.printer?.status && (
                  <div className="text-[11px] text-emerald-700 font-medium">{printerConfig.printer.status}</div>
                )}
              </div>
              {printerConfig.printer && (
                <button
                  type="button"
                  onClick={() => updatePrinterConfig({ printer: null })}
                  className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] text-slate-600 hover:text-rose-600"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={handleDetectMyPrinter}
                disabled={detectingPrinter}
                className="w-full py-2.5 px-4 rounded-xl bg-brand-green hover:bg-brand-green-dark disabled:opacity-50 text-white font-bold text-xs inline-flex items-center justify-center gap-2 shadow-sm"
              >
                <Printer className="w-4 h-4" />
                {detectingPrinter ? 'Detecting Printer...' : 'Detect My Printer'}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleDetectSerialPrinter}
                  disabled={detectingPrinter || !isWebSerialSupported()}
                  className="py-2 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 font-semibold text-slate-700"
                >
                  Pair Bluetooth / Serial
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const fallback: DetectedPrinter = {
                      id: 'system:browser-default',
                      name: 'System Default Printer (Browser)',
                      transport: 'system',
                      isDefault: true,
                      status: 'Ready via Browser Print',
                    };
                    setDetectedPrinters((prev) => [fallback, ...prev.filter((p) => p.id !== fallback.id)]);
                    updatePrinterConfig({ printer: fallback });
                    showToast('Using System Default Printer.', 'ok');
                  }}
                  className="py-2 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 font-semibold text-slate-700"
                >
                  Use System Printer
                </button>
              </div>
            </div>

            {detectedPrinters.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-slate-600">Detected Printers</div>
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {detectedPrinters.map((p) => {
                    const isSelected = printerConfig.printer?.id === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => updatePrinterConfig({ printer: p })}
                        className={`w-full text-left px-3 py-2 rounded-xl border flex items-center justify-between transition ${
                          isSelected ? 'bg-emerald-50 border-brand-green text-slate-900' : 'bg-white border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-bold truncate">{p.name}</div>
                          <div className="text-[10px] text-slate-500 uppercase">{p.transport} • {p.status || 'Ready'}</div>
                        </div>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-brand-green shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
              <div className="col-span-2">
                <div className="text-[11px] font-bold text-slate-600 mb-1">Paper Size</div>
                <div className="flex gap-1">
                  {(['80mm', '58mm', 'a4'] as PaperWidth[]).map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => updatePrinterConfig({ paperWidth: w })}
                      className={`flex-1 py-1.5 rounded-lg font-bold uppercase text-[10px] border ${
                        printerConfig.paperWidth === w
                          ? 'bg-brand-ink text-white border-brand-ink'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      {w}
                    </button>
                  ))}
                </div>
              </div>
              <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                <span className="font-semibold text-slate-700 text-[11px]">Auto-Print on Sale</span>
                <input
                  type="checkbox"
                  checked={printerConfig.autoPrint}
                  onChange={(e) => updatePrinterConfig({ autoPrint: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                <span className="font-semibold text-slate-700 text-[11px]">Auto-Open Drawer</span>
                <input
                  type="checkbox"
                  checked={printerConfig.autoOpenDrawer}
                  onChange={(e) => updatePrinterConfig({ autoOpenDrawer: e.target.checked })}
                />
              </label>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={handleTestPrint}
                disabled={printingReceipt}
                className="flex-1 py-2.5 rounded-xl bg-brand-ink text-white font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Printer className="w-3.5 h-3.5" /> Test Print
              </button>
              <button
                type="button"
                onClick={handleOpenCashDrawer}
                className="flex-1 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 hover:bg-amber-100 font-bold"
              >
                Open Drawer
              </button>
              <button
                type="button"
                onClick={() => setShowPrinterModal(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 font-bold text-slate-700"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Camera Barcode Scanner Modal */}
      {showCameraScanner && (
        <div className="fixed inset-0 z-50 bg-black/70 grid place-items-center p-4 no-print">
          <div className="bg-white rounded-3xl p-5 max-w-md w-full space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                <Camera className="w-4 h-4 text-brand-green" /> Camera Barcode Scanner
              </h3>
              <button type="button" onClick={() => setShowCameraScanner(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-video">
              <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
              <div className="pointer-events-none absolute inset-x-8 top-1/2 -translate-y-1/2 h-16 border-2 border-brand-green rounded-xl shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
            </div>
            {cameraError ? (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-semibold">
                {cameraError}
              </div>
            ) : (
              <p className="text-slate-500 text-center">Point camera at product barcode (EAN-13, UPC, Code-128, or QR) to add automatically.</p>
            )}
            <button
              type="button"
              onClick={() => setShowCameraScanner(false)}
              className="w-full py-2.5 rounded-xl border border-slate-200 font-bold text-slate-700"
            >
              Close Scanner
            </button>
          </div>
        </div>
      )}

      {/* Printable 80mm Thermal / A4 Receipt + WhatsApp Share */}
      {receipt && (
        <div className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-4 pos-print-modal">
          <div className={`bg-white rounded-2xl p-6 w-full space-y-3 text-xs font-mono pos-receipt-print ${printerConfig.paperWidth === '58mm' ? 'max-w-[260px]' : printerConfig.paperWidth === 'a4' ? 'max-w-lg' : 'max-w-sm'}`}>
            <div className="text-center border-b border-dashed border-slate-300 pb-3">
              <div className="font-bold text-sm">{receipt.store?.store_name || "Dr. Venky's Pet Store"}</div>
              <div>{receipt.store?.address_line1 || 'Sun City, Hydershakote, Hyderabad'}</div>
              <div>Ph: {receipt.store?.phone || '+91 73860 90707'}</div>
              {receipt.store?.tax_registration_number && <div>GSTIN: {receipt.store.tax_registration_number}</div>}
              <div className="mt-1 font-bold">INVOICE: {receipt.order.invoice_number}</div>
              <div>Date: {new Date(receipt.order.created_at).toLocaleString('en-IN')}</div>
              {(receipt.order.customer_name || receipt.order.customer_phone) && (
                <div className="mt-1 text-[11px] text-slate-700">
                  Customer: {receipt.order.customer_name || 'Walk-in'} {receipt.order.customer_phone ? `(${receipt.order.customer_phone})` : ''}
                </div>
              )}
            </div>
            <div className="space-y-1.5 border-b border-dashed border-slate-300 pb-2">
              {receipt.items?.map((it: any, idx: number) => (
                <div key={idx} className="flex items-start justify-between gap-2">
                  <span className="min-w-0 flex-1 break-words">{it.productName}</span>
                  <span className="shrink-0 text-slate-500">×{it.quantity}</span>
                  <span className="shrink-0 font-semibold tabular-nums">{formatINR(it.lineTotal)}</span>
                </div>
              ))}
            </div>
            <div className="space-y-1 border-b border-dashed border-slate-300 pb-2 text-[11px]">
              {Number(receipt.order.subtotal || 0) > 0 && (
                <div className="flex justify-between"><span>Subtotal</span><span>{formatINR(receipt.order.subtotal)}</span></div>
              )}
              {Number(receipt.order.discount_amount || 0) > 0 && (
                <div className="flex justify-between">
                  <span>Discount {receipt.order.coupon_code ? `(${receipt.order.coupon_code})` : ''}</span>
                  <span>- {formatINR(receipt.order.discount_amount)}</span>
                </div>
              )}
              {Number(receipt.order.tax_amount || 0) > 0 && (
                <>
                  <div className="flex justify-between"><span>CGST (50%)</span><span>{formatINR(Number(receipt.order.tax_amount) / 2)}</span></div>
                  <div className="flex justify-between"><span>SGST (50%)</span><span>{formatINR(Number(receipt.order.tax_amount) / 2)}</span></div>
                </>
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
                  <div key={idx} className="space-y-0.5">
                    <div className="flex justify-between uppercase">
                      <span>Paid ({String(p.method || '').replace('_', ' ')})</span>
                      <span>{formatINR(p.amount)}</span>
                    </div>
                    {p.reference && (
                      <div className="text-[10px] text-slate-500">Ref / UTR: {p.reference}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div className="text-center text-[10px] text-slate-500">Thank you for shopping at Dr. Venky&apos;s Pet Store!</div>
            <div className="grid grid-cols-3 gap-2 pt-2 no-print">
              <button onClick={() => handlePrintReceipt(receipt)} disabled={printingReceipt} className="py-2 rounded-xl bg-brand-ink text-white font-sans font-bold inline-flex items-center justify-center gap-1 disabled:opacity-50">
                <Printer className="w-3.5 h-3.5" /> {printingReceipt ? 'Printing...' : 'Print'}
              </button>
              <button onClick={() => sendWhatsAppReceipt(receipt)} className="py-2 rounded-xl bg-[#25D366] text-white font-sans font-bold inline-flex items-center justify-center gap-1">
                <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
              </button>
              <button onClick={() => setReceipt(null)} className="py-2 rounded-xl bg-brand-green text-white font-sans font-bold inline-flex items-center justify-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
