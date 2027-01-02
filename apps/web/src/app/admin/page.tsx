'use client';

import React, { useEffect, useState } from 'react';
import { StaffLoginForm } from '@/components/StaffLoginForm';
import { AdminProductMasterPanel } from '@/components/AdminProductMasterPanel';
import {
  BarChart,
  Bar,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Link from 'next/link';
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Package,
  Plus,
  RefreshCw,
  Share2,
  Shield,
  ShoppingCart,
  Store,
  Truck,
  Upload,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { API_BASE, apiFetch, FAVICON_MARK_SRC, formatINR } from '@/lib/api';
import { useStore } from '@/lib/store';

type AdminTab = 'overview' | 'accounts' | 'products' | 'inventory' | 'procurement' | 'orders' | 'crm' | 'cms' | 'integrations' | 'rbac';

export default function AdminDashboardPage() {
  const { session, setSession } = useStore();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [openAddProductTrigger, setOpenAddProductTrigger] = useState(false);
  const [productInitialSubView, setProductInitialSubView] = useState<'master' | 'import' | 'supplier_links'>('master');
  const [overview, setOverview] = useState<any>(null);
  const [salesReportRange, setSalesReportRange] = useState<'today' | 'yesterday' | '7d' | '30d' | 'all'>('today');
  const [salesReport, setSalesReport] = useState<any>(null);
  const [salesReportLoading, setSalesReportLoading] = useState(false);

  // CA-Ready GST Filing Report (GSTR-1 / GSTR-3B / HSN Summary)
  const [gstMonth, setGstMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [gstReport, setGstReport] = useState<any>(null);
  const [gstReportLoading, setGstReportLoading] = useState(false);

  // Admin Accounts & Bookkeeping Ledger
  const [accountsRange, setAccountsRange] = useState<'today' | '7d' | '30d' | 'all'>('30d');
  const [accountsLedger, setAccountsLedger] = useState<any>(null);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [selectedEditedAudit, setSelectedEditedAudit] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [invSummary, setInvSummary] = useState<any>(null);
  const [batches, setBatches] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [posList, setPosList] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [rolesList, setRolesList] = useState<any[]>([]);
  const [categoriesList, setCategoriesList] = useState<any[]>([]);
  const [storeName, setStoreName] = useState('');
  const [storePhone, setStorePhone] = useState('');
  const [whatsappNum, setWhatsappNum] = useState('');
  const [instagramHandle, setInstagramHandle] = useState('');
  const [facebookUrl, setFacebookUrl] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [gaId, setGaId] = useState('');
  const [gtmId, setGtmId] = useState('');
  const [metaPixelId, setMetaPixelId] = useState('');
  const [hospitalUrl, setHospitalUrl] = useState('');
  const [freeShipMin, setFreeShipMin] = useState(999);
  const [flatShipFee, setFlatShipFee] = useState(49);
  const [taxRegEnabled, setTaxRegEnabled] = useState(false);
  const [taxRegNum, setTaxRegNum] = useState('');
  const [waApiEnabled, setWaApiEnabled] = useState(true);
  const [posPwaEnabled, setPosPwaEnabled] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffPhone, setNewStaffPhone] = useState('');
  const [newStaffPassword, setNewStaffPassword] = useState('');
  const [newStaffRole, setNewStaffRole] = useState('cashier');
  const [newStaffDiscount, setNewStaffDiscount] = useState(5);
  const [rbacSaving, setRbacSaving] = useState(false);
  const [cmsData, setCmsData] = useState<any>(null);
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerImg, setBannerImg] = useState('https://drvenkys.b-cdn.net/uploads/carousels/1769271857826_750723.webp');
  const [newProdName, setNewProdName] = useState('');
  const [newProdSku, setNewProdSku] = useState('');
  const [newProdPrice, setNewProdPrice] = useState(499);
  const [rzpEnabled, setRzpEnabled] = useState(false);
  const [rzpMode, setRzpMode] = useState<'test' | 'live'>('test');
  const [rzpKeyId, setRzpKeyId] = useState('');
  const [rzpKeySecret, setRzpKeySecret] = useState('');
  const [rzpWebhookSecret, setRzpWebhookSecret] = useState('');
  const [rzpMasked, setRzpMasked] = useState('');
  const [liveConnected, setLiveConnected] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  // Vendor & Purchase Order states
  const [supName, setSupName] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supTerms, setSupTerms] = useState('Net 30');
  const [poSupplierId, setPoSupplierId] = useState('');
  const [poVariantId, setPoVariantId] = useState('');
  const [poQty, setPoQty] = useState(20);
  const [poCost, setPoCost] = useState(500);
  const [poModal, setPoModal] = useState<any>(null);

  // Order Management & Invoice states
  const [orderFilterSource, setOrderFilterSource] = useState('all');
  const [invoiceModal, setInvoiceModal] = useState<any>(null);

  // CRM & Coupon states
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [petCustId, setPetCustId] = useState('');
  const [petName, setPetName] = useState('');
  const [petSpecies, setPetSpecies] = useState('dog');
  const [couponCode, setCouponCode] = useState('');
  const [couponVal, setCouponVal] = useState(10);

  const token = session?.token;
  const hasAdminRole = Boolean(
    session?.user?.roles?.some((r) =>
      ['super_admin', 'business_owner', 'store_manager', 'purchase_manager', 'order_manager', 'marketing_manager', 'accountant'].includes(r),
    ),
  );

  useEffect(() => {
    if (!token || tab !== 'overview') return;
    setSalesReportLoading(true);
    apiFetch(`/api/v1/analytics/sales-report?range=${salesReportRange}`, { token })
      .then(setSalesReport)
      .catch(() => setSalesReport(null))
      .finally(() => setSalesReportLoading(false));
  }, [token, tab, salesReportRange, overview]);

  useEffect(() => {
    if (!token || (tab !== 'overview' && tab !== 'accounts')) return;
    setGstReportLoading(true);
    apiFetch(`/api/v1/analytics/gst-report?month=${gstMonth}`, { token })
      .then(setGstReport)
      .catch(() => setGstReport(null))
      .finally(() => setGstReportLoading(false));
  }, [token, tab, gstMonth, overview]);

  useEffect(() => {
    if (!token || tab !== 'accounts') return;
    setAccountsLoading(true);
    apiFetch(`/api/v1/analytics/accounts-ledger?range=${accountsRange}`, { token })
      .then(setAccountsLedger)
      .catch(() => setAccountsLedger(null))
      .finally(() => setAccountsLoading(false));
  }, [token, tab, accountsRange, overview]);

  const downloadCsvFile = (filename: string, lines: string[]) => {
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportGstSalesRegisterCsv = () => {
    if (!gstReport?.invoices?.length) return;
    const header = 'Invoice Number,Invoice Date,Channel,Status,Customer Name,Phone,Place of Supply,Taxable Value,CGST,SGST,IGST,Total Invoice Value';
    const rows = gstReport.invoices.map((i: any) =>
      [
        i.invoice_number || i.order_number || '',
        new Date(i.created_at).toLocaleDateString('en-IN'),
        i.source || '',
        i.status || '',
        `"${String(i.customer_name || 'Walk-in').replace(/"/g, '""')}"`,
        i.customer_phone || '',
        `"${String(i.place_of_supply || 'Telangana').replace(/"/g, '""')}"`,
        Number(i.taxable_value || 0).toFixed(2),
        Number(i.cgst || 0).toFixed(2),
        Number(i.sgst || 0).toFixed(2),
        Number(i.igst || 0).toFixed(2),
        Number(i.total_amount || 0).toFixed(2),
      ].join(','),
    );
    downloadCsvFile(`GSTR1-Sales-Register-${gstMonth}.csv`, [header, ...rows]);
  };

  const exportGstHsnCsv = () => {
    if (!gstReport?.hsnSummary?.length) return;
    const header = 'HSN Code,UQC,GST Rate (%),Total Quantity,Total Value,Taxable Value,CGST,SGST,IGST,Total Tax';
    const rows = gstReport.hsnSummary.map((h: any) =>
      [
        h.hsn_code,
        'NOS',
        Number(h.gst_rate || 0).toFixed(2),
        h.total_qty,
        Number(h.total_value || 0).toFixed(2),
        Number(h.taxable_value || 0).toFixed(2),
        Number(h.cgst || 0).toFixed(2),
        Number(h.sgst || 0).toFixed(2),
        Number(h.igst || 0).toFixed(2),
        Number(h.total_tax || 0).toFixed(2),
      ].join(','),
    );
    downloadCsvFile(`GSTR1-HSN-Summary-${gstMonth}.csv`, [header, ...rows]);
  };

  const exportGstCreditNotesCsv = () => {
    if (!gstReport?.creditNotes?.length) return;
    const header = 'Credit Note / Return #,Original Invoice #,Date,Customer,Refund Method,Refund Amount,Reason';
    const rows = gstReport.creditNotes.map((r: any) =>
      [
        r.return_number,
        r.invoice_number || r.order_number || '',
        new Date(r.created_at).toLocaleDateString('en-IN'),
        `"${String(r.customer_name || 'Walk-in').replace(/"/g, '""')}"`,
        r.refund_method || '',
        Number(r.refund_amount || 0).toFixed(2),
        `"${String(r.reason || '').replace(/"/g, '""')}"`,
      ].join(','),
    );
    downloadCsvFile(`GSTR1-Credit-Notes-${gstMonth}.csv`, [header, ...rows]);
  };

  const exportSalesReportCsv = () => {
    if (!salesReport?.orders?.length) return;
    const header = 'Invoice,Order Number,Channel,Status,Customer,Phone,Cashier,Payment Methods,Discount,Tax,Total,Date';
    const rows = salesReport.orders.map((o: any) =>
      [
        o.invoice_number || '',
        o.order_number || '',
        o.source || '',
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
    a.download = `drvenky-sales-report-${salesReportRange}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const loadAll = async () => {
    if (!token || !hasAdminRole) return;
    try {
      const [ov, pr, cats, inv, bat, sup, po, ord, cust, usr, rls, cms] = await Promise.all([
        apiFetch('/api/v1/analytics/overview', { token }).catch(() => null),
        apiFetch('/api/v1/catalog/products?limit=100&includeAll=true', { token }).catch(() => ({ products: [] })),
        apiFetch('/api/v1/catalog/categories?includeAll=true', { token }).catch(() => ({ categories: [] })),
        apiFetch('/api/v1/inventory/summary', { token }).catch(() => null),
        apiFetch('/api/v1/inventory/batches', { token }).catch(() => ({ batches: [] })),
        apiFetch('/api/v1/procurement/suppliers', { token }).catch(() => ({ suppliers: [] })),
        apiFetch('/api/v1/procurement/purchase-orders', { token }).catch(() => ({ purchaseOrders: [] })),
        apiFetch('/api/v1/orders', { token }).catch(() => ({ orders: [] })),
        apiFetch('/api/v1/crm/customers', { token }).catch(() => ({ customers: [] })),
        apiFetch('/api/v1/auth/users', { token }).catch(() => ({ users: [] })),
        apiFetch('/api/v1/auth/roles', { token }).catch(() => ({ roles: [] })),
        apiFetch('/api/v1/cms/bootstrap').catch(() => null),
        apiFetch('/api/v1/cms/payment-config', { token }).catch(() => null),
      ]);
      setOverview(ov);
      setProducts(pr.products || []);
      setCategoriesList(cats.categories || []);
      setInvSummary(inv);
      setBatches(bat.batches || []);
      setSuppliers(sup.suppliers || []);
      setPosList(po.purchaseOrders || []);
      setOrders(ord.orders || []);
      setCustomers(cust.customers || []);
      setUsers(usr.users || []);
      setRolesList(rls.roles || []);
      setCmsData(cms);
      if (cms?.settings) {
        const s = cms.settings;
        setStoreName(s.store_name || '');
        setStorePhone(s.phone || '');
        setWhatsappNum(s.whatsapp_number || '');
        setInstagramHandle(s.instagram_handle || '@drvenkyspetstore_');
        setFacebookUrl(s.facebook_page_url || '');
        setYoutubeUrl(s.youtube_url || '');
        setGaId(s.google_analytics_id || '');
        setGtmId(s.gtm_id || '');
        setMetaPixelId(s.meta_pixel_id || '');
        setHospitalUrl(s.hospital_portal_url || 'https://drvenkysanimalhospital.com/');
        setFreeShipMin(Number(s.free_shipping_threshold ?? 999));
        setFlatShipFee(Number(s.flat_shipping_fee ?? 49));
        setTaxRegEnabled(Boolean(s.tax_registration_enabled));
        setTaxRegNum(s.tax_registration_number || '');
        setWaApiEnabled(s.whatsapp_api_enabled !== false);
        setPosPwaEnabled(s.pos_pwa_enabled !== false);
      }
      if (!poSupplierId && sup.suppliers?.[0]?.id) setPoSupplierId(sup.suppliers[0].id);
      if (!poVariantId && pr.products?.[0]?.variants?.[0]?.id) setPoVariantId(pr.products[0].variants[0].id);
      if (!petCustId && cust.customers?.[0]?.id) setPetCustId(cust.customers[0].id);
    } catch {}
  };

  const loadPaymentConfig = async () => {
    if (!token || !hasAdminRole) return;
    try {
      const res = await apiFetch('/api/v1/cms/payment-config', { token });
      if (res?.config) {
        setRzpEnabled(Boolean(res.config.razorpay_enabled));
        setRzpMode(res.config.razorpay_mode || 'test');
        setRzpKeyId(res.config.razorpay_key_id || '');
        setRzpMasked(res.config.razorpay_key_secret_masked || '');
      }
    } catch {}
  };

  useEffect(() => {
    loadAll();
    loadPaymentConfig();
  }, [token, hasAdminRole]);

  useEffect(() => {
    if (!token || !hasAdminRole) return;
    const es = new EventSource(`${API_BASE}/api/v1/events/stream`);
    es.onopen = () => setLiveConnected(true);
    es.onmessage = () => loadAll();
    es.onerror = () => setLiveConnected(false);
    return () => es.close();
  }, [token, hasAdminRole]);

  if (!session || !hasAdminRole) {
    return (
      <StaffLoginForm
        title="Admin & CMS Portal"
        subtitle="Sign in with Owner, Store Manager, Inventory, or Marketing credentials."
      />
    );
  }

  const createQuickProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/catalog/products', {
        method: 'POST',
        token,
        body: JSON.stringify({ name: newProdName, sku: newProdSku, sellingPrice: newProdPrice, salePrice: newProdPrice, stockOnHand: 20 }),
      });
      setNewProdName('');
      setNewProdSku('');
      setStatusMsg('Product created successfully.');
      loadAll();
    } catch (err: any) {
      setStatusMsg(err.message);
    }
  };

  const createBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/v1/cms/banners', {
      method: 'POST',
      token,
      body: JSON.stringify({ title: bannerTitle, imageUrl: bannerImg, placement: 'hero' }),
    });
    setBannerTitle('');
    setStatusMsg('CMS Banner published live to storefront.');
    loadAll();
  };

  const saveRazorpayConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/cms/payment-config', {
        method: 'PATCH',
        token,
        body: JSON.stringify({
          razorpayEnabled: rzpEnabled,
          razorpayMode: rzpMode,
          razorpayKeyId: rzpKeyId.trim(),
          razorpayKeySecret: rzpKeySecret.trim() || undefined,
          razorpayWebhookSecret: rzpWebhookSecret.trim() || undefined,
        }),
      });
      setRzpKeySecret('');
      setRzpWebhookSecret('');
      setStatusMsg('Razorpay payment gateway configuration saved securely.');
      loadPaymentConfig();
      loadAll();
    } catch (err: any) {
      setStatusMsg(err.message);
    }
  };

  const createSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/v1/procurement/suppliers', {
      method: 'POST',
      token,
      body: JSON.stringify({ name: supName, phone: supPhone, paymentTerms: supTerms }),
    });
    setSupName('');
    setSupPhone('');
    setStatusMsg('Vendor added.');
    loadAll();
  };

  const createPO = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!poSupplierId || !poVariantId) return;
    const res = await apiFetch('/api/v1/procurement/purchase-orders', {
      method: 'POST',
      token,
      body: JSON.stringify({ supplierId: poSupplierId, items: [{ variantId: poVariantId, orderedQty: poQty, unitCost: poCost }] }),
    });
    setStatusMsg(`Purchase Order ${res.purchaseOrder.po_number} created.`);
    loadAll();
  };

  const openPoPrint = async (poId: string) => {
    const res = await apiFetch(`/api/v1/procurement/purchase-orders/${poId}`, { token });
    setPoModal(res);
  };

  const openInvoice = async (orderId: string) => {
    const res = await apiFetch(`/api/v1/orders/${orderId}/invoice`, { token });
    setInvoiceModal(res);
  };

  const updateOrderStatus = async (orderId: string, status: string) => {
    await apiFetch(`/api/v1/orders/${orderId}/status`, {
      method: 'PATCH',
      token,
      body: JSON.stringify({ status }),
    });
    setStatusMsg(`Order status updated to ${status}.`);
    loadAll();
  };

  const createCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/v1/crm/customers', {
      method: 'POST',
      token,
      body: JSON.stringify({ fullName: custName, phone: custPhone, whatsappOptIn: true }),
    });
    setCustName('');
    setCustPhone('');
    setStatusMsg('Customer saved to CRM.');
    loadAll();
  };

  const addPet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!petCustId) return;
    await apiFetch(`/api/v1/crm/customers/${petCustId}/pets`, {
      method: 'POST',
      token,
      body: JSON.stringify({ petName, species: petSpecies }),
    });
    setPetName('');
    setStatusMsg('Pet profile added.');
    loadAll();
  };

  const createCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/v1/crm/coupons', {
      method: 'POST',
      token,
      body: JSON.stringify({ code: couponCode, title: `${couponVal}% Off`, discountType: 'percent', discountValue: couponVal }),
    });
    setCouponCode('');
    setStatusMsg('Coupon created and active for checkout!');
    loadAll();
  };

  const navGroups: Array<{
    heading: string;
    items: Array<{ id: AdminTab; label: string; icon: any; badge?: number }>;
  }> = [
    {
      heading: 'Operations',
      items: [
        { id: 'overview', label: 'Executive Overview', icon: LayoutDashboard },
        { id: 'accounts', label: 'Accounts & Ledger', icon: Wallet },
        { id: 'orders', label: 'Orders & Invoices', icon: ShoppingCart, badge: orders.length },
      ],
    },
    {
      heading: 'Catalog & Supply',
      items: [
        { id: 'products', label: 'Products & Catalog', icon: Package, badge: products.length },
        { id: 'inventory', label: 'FEFO Inventory', icon: Boxes },
        { id: 'procurement', label: 'Suppliers & PO', icon: Truck, badge: posList.length },
      ],
    },
    {
      heading: 'Growth & Storefront',
      items: [
        { id: 'crm', label: 'CRM & Marketing', icon: Users, badge: customers.length },
        { id: 'cms', label: 'Website CMS', icon: Megaphone },
        { id: 'integrations', label: 'Razorpay & Hub', icon: Share2 },
      ],
    },
    {
      heading: 'Administration',
      items: [{ id: 'rbac', label: 'Staff & RBAC', icon: Shield, badge: users.length }],
    },
  ];

  const activeSectionMeta: Record<AdminTab, { title: string; subtitle: string }> = {
    overview: { title: 'Executive Overview', subtitle: 'Real-time omnichannel revenue, order velocity, and inventory health.' },
    accounts: { title: 'Accounts, Cashflow & Audit Ledger', subtitle: 'Track revenue, payment modes, cash register shifts, petty expenses, edited bills (Old vs New), supplier payables & GST exports.' },
    products: { title: 'Products & Catalog', subtitle: 'Manage SKUs, pricing, channel visibility, and bulk CSV imports/exports.' },
    inventory: { title: 'FEFO Inventory & Batches', subtitle: 'Track expiry dates, batch stock, and storefront category visibility.' },
    procurement: { title: 'Suppliers & Purchase Orders', subtitle: 'Manage vendor directory, raise purchase orders, and print PO slips.' },
    orders: { title: 'Orders & Invoices', subtitle: 'Filter POS, Website, and WhatsApp orders, update fulfillment, and print invoices.' },
    crm: { title: 'CRM, Pets & Promotions', subtitle: 'Customer profiles, pet records, and active discount coupons.' },
    cms: { title: 'Website CMS & Store Settings', subtitle: 'Store identity, GST registration, shipping rules, and homepage banners.' },
    integrations: { title: 'Payments, Razorpay & Social Hub', subtitle: 'Live/Test payment gateway credentials, analytics tags, and social channels.' },
    rbac: { title: 'Staff Accounts & RBAC', subtitle: 'Create staff logins, assign role permissions, and control cashier discount caps.' },
  };

  const jumpToAddProduct = () => {
    setProductInitialSubView('master');
    setOpenAddProductTrigger(true);
    setTab('products');
    setMobileNavOpen(false);
  };

  const jumpToCsvImport = () => {
    setOpenAddProductTrigger(false);
    setProductInitialSubView('import');
    setTab('products');
    setMobileNavOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Mobile Sidebar Overlay */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setMobileNavOpen(false)} />
      )}

      {/* Corporate Left Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-slate-950 text-slate-200 flex flex-col justify-between border-r border-slate-800 transition-transform no-print ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="overflow-y-auto p-4 space-y-5">
          {/* Brand Header */}
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2.5 min-w-0">
              <img src={FAVICON_MARK_SRC} alt="Dr. Venky's" className="h-9 w-auto object-contain rounded-lg bg-white px-1.5 py-0.5 shrink-0" />
              <div className="min-w-0">
                <div className="font-display font-bold text-sm text-white truncate">Dr. Venky&apos;s ERP</div>
                <div className="flex items-center gap-1.5 text-[10px]">
                  <span className={`w-1.5 h-1.5 rounded-full ${liveConnected ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                  <span className="text-slate-400">{liveConnected ? 'Live Sync Active' : 'Connecting...'}</span>
                </div>
              </div>
            </div>
            <button type="button" onClick={() => setMobileNavOpen(false)} className="lg:hidden p-1 text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Grouped Navigation */}
          <nav className="space-y-4">
            {navGroups.map((grp) => (
              <div key={grp.heading} className="space-y-1">
                <div className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {grp.heading}
                </div>
                {grp.items.map((n) => {
                  const Icon = n.icon;
                  const active = tab === n.id;
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setTab(n.id);
                        setMobileNavOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition ${
                        active
                          ? 'bg-brand-green text-white shadow-sm'
                          : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5 truncate">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{n.label}</span>
                      </span>
                      {n.badge !== undefined && n.badge > 0 && (
                        <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${active ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-400'}`}>
                          {n.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          {/* Direct App Links */}
          <div className="pt-3 border-t border-slate-800 space-y-1">
            <div className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">Workspaces</div>
            <Link href="/pos" className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-emerald-300 hover:bg-slate-900 transition">
              <span className="inline-flex items-center gap-2"><Store className="w-4 h-4" /> Retail POS Counter</span>
              <ExternalLink className="w-3 h-3 opacity-60" />
            </Link>
            <Link href="/inventory" className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-amber-300 hover:bg-slate-900 transition">
              <span className="inline-flex items-center gap-2"><Boxes className="w-4 h-4" /> Inventory Console</span>
              <ExternalLink className="w-3 h-3 opacity-60" />
            </Link>
            <Link href="/" className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:bg-slate-900 transition">
              <span className="inline-flex items-center gap-2"><Globe className="w-4 h-4" /> Live Storefront</span>
              <ExternalLink className="w-3 h-3 opacity-60" />
            </Link>
          </div>
        </div>

        {/* User Footer */}
        <div className="p-3 border-t border-slate-800 bg-slate-900/60 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">{session.user.fullName}</div>
            <div className="text-[10px] text-slate-400 truncate uppercase">{session.user.roles[0]?.replace('_', ' ')}</div>
          </div>
          <button
            type="button"
            onClick={() => setSession(null)}
            title="Sign Out"
            className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top Command Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display font-extrabold text-lg sm:text-xl text-slate-900 truncate">
                {activeSectionMeta[tab].title}
              </h1>
              <p className="text-xs text-slate-500 truncate hidden sm:block">{activeSectionMeta[tab].subtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={jumpToAddProduct}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-green hover:bg-brand-green-dark text-white text-xs font-bold shadow-sm transition"
            >
              <Plus className="w-3.5 h-3.5" /> Add Product
            </button>
            <button
              type="button"
              onClick={jumpToCsvImport}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-bold transition"
            >
              <Upload className="w-3.5 h-3.5" /> Import CSV
            </button>
            <a
              href={`${API_BASE}/api/v1/catalog/export/csv`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-50 border border-sky-200 hover:bg-sky-100 text-brand-blue text-xs font-bold transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> Export CSV
            </a>
            <button
              type="button"
              onClick={loadAll}
              title="Refresh data"
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="p-4 sm:p-6 space-y-6 max-w-[1400px] w-full mx-auto">
      {statusMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center justify-between gap-2">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg('')} className="text-emerald-600 hover:text-emerald-900"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* 1. OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {/* Corporate Quick-Action Strip */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <button type="button" onClick={jumpToAddProduct} className="bg-white hover:border-brand-green border border-slate-200 rounded-2xl p-4 text-left transition flex items-center gap-3 shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-brand-green grid place-items-center shrink-0"><Plus className="w-5 h-5" /></div>
              <div>
                <div className="font-bold text-xs text-slate-900">Add New Product</div>
                <div className="text-[11px] text-slate-500">Create SKU with POS &amp; Web pricing</div>
              </div>
            </button>
            <button type="button" onClick={jumpToCsvImport} className="bg-white hover:border-brand-blue border border-slate-200 rounded-2xl p-4 text-left transition flex items-center gap-3 shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-sky-50 text-brand-blue grid place-items-center shrink-0"><Upload className="w-5 h-5" /></div>
              <div>
                <div className="font-bold text-xs text-slate-900">Bulk Import / Template</div>
                <div className="text-[11px] text-slate-500">Upload .CSV or download template</div>
              </div>
            </button>
            <a href={`${API_BASE}/api/v1/catalog/export/csv`} className="bg-white hover:border-slate-400 border border-slate-200 rounded-2xl p-4 text-left transition flex items-center gap-3 shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 grid place-items-center shrink-0"><FileSpreadsheet className="w-5 h-5" /></div>
              <div>
                <div className="font-bold text-xs text-slate-900">Export Full Catalog</div>
                <div className="text-[11px] text-slate-500">Download all {products.length} SKUs as CSV</div>
              </div>
            </a>
            <Link href="/pos" className="bg-brand-ink hover:bg-slate-800 border border-slate-900 rounded-2xl p-4 text-left transition flex items-center gap-3 shadow-xs text-white">
              <div className="w-10 h-10 rounded-xl bg-brand-green text-white grid place-items-center shrink-0"><Store className="w-5 h-5" /></div>
              <div>
                <div className="font-bold text-xs">Launch Retail POS</div>
                <div className="text-[11px] text-slate-300">Open live counter billing terminal</div>
              </div>
            </Link>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs text-slate-500">Gross Sales</div>
              <div className="text-2xl font-extrabold text-slate-900 mt-1">{formatINR(overview?.summary?.gross_sales)}</div>
              <div className="text-[11px] text-emerald-700 font-semibold mt-1">Today: {formatINR(overview?.todaySummary?.today_sales)}</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs text-slate-500">Total Sales (POS + Web)</div>
              <div className="text-2xl font-extrabold text-brand-blue mt-1">{overview?.summary?.total_orders || 0}</div>
              <div className="text-[11px] text-slate-500 mt-1">Today POS: {overview?.todaySummary?.today_pos_orders || 0} bills</div>
            </div>
            <div className="bg-white rounded-2xl border border-amber-200 p-5">
              <div className="text-xs text-amber-800 font-semibold">Held / Suspended Bills</div>
              <div className="text-2xl font-extrabold text-amber-600 mt-1">{overview?.heldSummary?.held_count || 0}</div>
              <div className="text-[11px] text-slate-500 mt-1">Value: {formatINR(overview?.heldSummary?.held_value)}</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs text-slate-500">Inventory Cost Valuation</div>
              <div className="text-2xl font-extrabold text-brand-green mt-1">{formatINR(invSummary?.valuation?.cost_valuation)}</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs text-slate-500">Expiring Within 30 Days</div>
              <div className="text-2xl font-extrabold text-brand-orange mt-1">{invSummary?.expiryAlerts?.within30Days || 0} batches</div>
            </div>
          </div>

          {/* Detailed Store Sales & Payment Mode Report */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-base text-slate-900">Store Sales &amp; Payment Mode Report</h2>
                <p className="text-xs text-slate-500">Live breakdown of completed sales, held bills, and UPI / Cash / Card transactions.</p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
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
                    onClick={() => setSalesReportRange(key)}
                    className={`px-3 py-1.5 rounded-xl font-bold border transition ${
                      salesReportRange === key
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={exportSalesReportCsv}
                  disabled={!salesReport?.orders?.length}
                  className="px-3 py-1.5 rounded-xl bg-brand-green hover:bg-brand-green-dark disabled:opacity-40 text-white font-bold"
                >
                  Export CSV
                </button>
              </div>
            </div>

            {salesReportLoading ? (
              <p className="text-xs text-slate-400 py-4">Loading sales report...</p>
            ) : salesReport ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                    <div className="text-slate-500">Completed Sales</div>
                    <div className="text-lg font-extrabold text-slate-900 mt-0.5">{salesReport.summary?.total_orders || 0} bills</div>
                    <div className="text-[11px] text-slate-500">POS: {salesReport.summary?.pos_orders || 0} • Web: {salesReport.summary?.online_orders || 0}</div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
                    <div className="text-emerald-800 font-semibold">Period Revenue</div>
                    <div className="text-lg font-extrabold text-brand-green mt-0.5">{formatINR(salesReport.summary?.gross_sales)}</div>
                    <div className="text-[11px] text-emerald-700">Discounts: {formatINR(salesReport.summary?.total_discounts)}</div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200">
                    <div className="text-amber-800 font-semibold">Suspended / Held</div>
                    <div className="text-lg font-extrabold text-amber-700 mt-0.5">{salesReport.summary?.held_count || 0} bills</div>
                    <div className="text-[11px] text-amber-700">Pending: {formatINR(salesReport.summary?.held_value)}</div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200">
                    <div className="text-rose-700 font-semibold">Refunds / Returns</div>
                    <div className="text-lg font-extrabold text-rose-700 mt-0.5">{formatINR(salesReport.summary?.refunds)}</div>
                    <div className="text-[11px] text-rose-600">GST: {formatINR(salesReport.summary?.total_tax)}</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                  {(['upi', 'cash', 'debit_card', 'credit_card', 'store_credit'] as const).map((m) => {
                    const row = (salesReport.paymentBreakdown || []).find((x: any) => x.method === m);
                    return (
                      <div key={m} className="p-3 rounded-2xl border border-slate-200 bg-white">
                        <div className="text-[10px] font-bold uppercase text-slate-400">{m.replace('_', ' ')}</div>
                        <div className="text-base font-extrabold text-slate-900 mt-0.5 tabular-nums">{formatINR(row?.total || 0)}</div>
                        <div className="text-[11px] text-slate-500">{row?.transactions || 0} txns</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>

          {/* CA-Ready GST Filing Pack (GSTR-1 / GSTR-3B / HSN Summary) */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-base text-slate-900">CA-Ready GST Filing Report (GSTR-1 / GSTR-3B)</h2>
                <p className="text-xs text-slate-500">
                  Monthly taxable value, CGST/SGST/IGST breakup, HSN Table-12 summary &amp; Credit Notes ready to email to your CA or upload to Tally/ClearTax.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <input
                  type="month"
                  value={gstMonth}
                  onChange={(e) => setGstMonth(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 font-mono font-bold text-slate-800"
                />
                <button
                  type="button"
                  onClick={exportGstSalesRegisterCsv}
                  disabled={!gstReport?.invoices?.length}
                  className="px-3 py-1.5 rounded-xl bg-brand-blue hover:bg-brand-blue-dark disabled:opacity-40 text-white font-bold"
                >
                  GSTR-1 Sales CSV
                </button>
                <button
                  type="button"
                  onClick={exportGstHsnCsv}
                  disabled={!gstReport?.hsnSummary?.length}
                  className="px-3 py-1.5 rounded-xl bg-brand-green hover:bg-brand-green-dark disabled:opacity-40 text-white font-bold"
                >
                  HSN Summary CSV
                </button>
                <button
                  type="button"
                  onClick={exportGstCreditNotesCsv}
                  disabled={!gstReport?.creditNotes?.length}
                  className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 hover:bg-amber-100 disabled:opacity-40 text-amber-900 font-bold"
                >
                  Credit Notes CSV ({gstReport?.creditNotes?.length || 0})
                </button>
              </div>
            </div>

            {gstReportLoading ? (
              <p className="text-xs text-slate-400 py-4">Computing GST report for {gstMonth}...</p>
            ) : gstReport ? (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <div className="text-slate-500">Taxable Value</div>
                    <div className="text-base font-extrabold text-slate-900 tabular-nums">{formatINR(gstReport.summary?.taxableValue)}</div>
                    <div className="text-[10px] text-slate-500">{gstReport.summary?.invoiceCount || 0} invoices</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200">
                    <div className="text-brand-blue font-semibold">CGST Output</div>
                    <div className="text-base font-extrabold text-brand-blue tabular-nums">{formatINR(gstReport.summary?.cgst)}</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200">
                    <div className="text-brand-blue font-semibold">SGST Output</div>
                    <div className="text-base font-extrabold text-brand-blue tabular-nums">{formatINR(gstReport.summary?.sgst)}</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
                    <div className="text-emerald-800 font-semibold">Total GST</div>
                    <div className="text-base font-extrabold text-brand-green tabular-nums">{formatINR(gstReport.summary?.totalGst)}</div>
                    <div className="text-[10px] text-emerald-700">GSTIN: {gstReport.store?.gstin}</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
                    <div className="text-amber-800 font-semibold">Credit Notes</div>
                    <div className="text-base font-extrabold text-amber-700 tabular-nums">{formatINR(gstReport.summary?.creditNotesValue)}</div>
                    <div className="text-[10px] text-amber-700">{gstReport.summary?.creditNotesCount || 0} returns</div>
                  </div>
                </div>

                {gstReport.hsnSummary?.length > 0 && (
                  <div className="overflow-x-auto rounded-2xl border border-slate-200">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                        <tr>
                          <th className="p-2.5">HSN Code</th>
                          <th className="p-2.5 text-right">GST %</th>
                          <th className="p-2.5 text-right">Qty</th>
                          <th className="p-2.5 text-right">Taxable</th>
                          <th className="p-2.5 text-right">CGST</th>
                          <th className="p-2.5 text-right">SGST</th>
                          <th className="p-2.5 text-right">Total Value</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 tabular-nums">
                        {gstReport.hsnSummary.slice(0, 8).map((h: any, idx: number) => (
                          <tr key={idx}>
                            <td className="p-2.5 font-mono font-bold text-slate-900">{h.hsn_code}</td>
                            <td className="p-2.5 text-right">{Number(h.gst_rate || 0)}%</td>
                            <td className="p-2.5 text-right">{h.total_qty}</td>
                            <td className="p-2.5 text-right">{formatINR(h.taxable_value)}</td>
                            <td className="p-2.5 text-right">{formatINR(h.cgst)}</td>
                            <td className="p-2.5 text-right">{formatINR(h.sgst)}</td>
                            <td className="p-2.5 text-right font-bold text-slate-900">{formatINR(h.total_value)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : null}
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl border border-slate-200 p-6">
              <h2 className="font-display font-bold text-base mb-4">Category Revenue Performance</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={(overview?.categoryPerformance || []).map((c: any) => ({ ...c, revenue: Number(c.revenue || 0) }))}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v: any) => formatINR(Number(v))} />
                    <Bar dataKey="revenue" fill="#079501" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="bg-white rounded-3xl border border-slate-200 p-6">
              <h2 className="font-display font-bold text-base mb-4">Sales Channel Comparison (POS vs Website)</h2>
              <div className="space-y-3">
                {(overview?.channelBreakdown || []).map((c: any) => (
                  <div key={c.source} className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex justify-between items-center">
                    <div>
                      <div className="font-bold uppercase text-xs text-slate-800">{c.source}</div>
                      <div className="text-xs text-slate-500">{c.orders} orders</div>
                    </div>
                    <div className="text-lg font-extrabold text-brand-green">{formatINR(c.revenue)}</div>
                  </div>
                ))}
                {(overview?.channelBreakdown || []).length === 0 && <p className="text-xs text-slate-400">Complete a POS or online order to see live channel comparison.</p>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 1B. ACCOUNTS & LEDGER */}
      {tab === 'accounts' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {([
                ['today', 'Today'],
                ['7d', 'Last 7 Days'],
                ['30d', 'Last 30 Days'],
                ['all', 'All Time'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setAccountsRange(key)}
                  className={`px-3.5 py-2 rounded-xl font-bold border transition ${
                    accountsRange === key
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                type="month"
                value={gstMonth}
                onChange={(e) => setGstMonth(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 font-mono font-bold"
              />
              <button
                type="button"
                onClick={exportGstSalesRegisterCsv}
                disabled={!gstReport?.invoices?.length}
                className="px-3 py-2 rounded-xl bg-brand-blue hover:bg-brand-blue-dark disabled:opacity-40 text-white font-bold"
              >
                GSTR-1 Sales CSV
              </button>
              <button
                type="button"
                onClick={exportGstHsnCsv}
                disabled={!gstReport?.hsnSummary?.length}
                className="px-3 py-2 rounded-xl bg-brand-green hover:bg-brand-green-dark disabled:opacity-40 text-white font-bold"
              >
                HSN Summary CSV
              </button>
            </div>
          </div>

          {accountsLoading ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center text-xs text-slate-400">
              Loading accounts ledger...
            </div>
          ) : accountsLedger ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between min-w-0 shadow-2xs">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Revenue</div>
                  <div className="text-xl lg:text-2xl font-extrabold text-brand-green mt-2 tabular-nums tracking-tight">{formatINR(accountsLedger.summary?.totalRevenue)}</div>
                  <div className="text-[11px] text-slate-500 mt-2 pt-2 border-t border-slate-100 truncate">
                    POS: {formatINR(accountsLedger.summary?.posRevenue)} • Web: {formatINR(accountsLedger.summary?.onlineRevenue)}
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-emerald-200 p-5 flex flex-col justify-between min-w-0 shadow-2xs">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Net Cash Flow</div>
                  <div className="text-xl lg:text-2xl font-extrabold text-slate-900 mt-2 tabular-nums tracking-tight">{formatINR(accountsLedger.summary?.netCashFlow)}</div>
                  <div className="text-[11px] text-slate-500 mt-2 pt-2 border-t border-slate-100">
                    {accountsLedger.summary?.totalBills || 0} completed {(accountsLedger.summary?.totalBills || 0) === 1 ? 'bill' : 'bills'}
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-rose-200 p-5 flex flex-col justify-between min-w-0 shadow-2xs">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-rose-600">Refunds &amp; Expenses</div>
                  <div className="text-xl lg:text-2xl font-extrabold text-rose-700 mt-2 tabular-nums tracking-tight">
                    {formatINR(Number(accountsLedger.summary?.totalRefunds || 0) + Number(accountsLedger.summary?.cashExpenses || 0))}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-2 pt-2 border-t border-slate-100 truncate">
                    Refunds: {formatINR(accountsLedger.summary?.totalRefunds)} • Petty: {formatINR(accountsLedger.summary?.cashExpenses)}
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-amber-200 p-5 flex flex-col justify-between min-w-0 shadow-2xs">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Supplier Payables</div>
                  <div className="text-xl lg:text-2xl font-extrabold text-amber-700 mt-2 tabular-nums tracking-tight">{formatINR(accountsLedger.summary?.supplierPayables)}</div>
                  <div className="text-[11px] text-slate-500 mt-2 pt-2 border-t border-slate-100 truncate">
                    Held bills: {accountsLedger.summary?.heldCount || 0} ({formatINR(accountsLedger.summary?.heldValue)})
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-sky-200 p-5 flex flex-col justify-between min-w-0 shadow-2xs">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-brand-blue">Edited Bills (Audit)</div>
                  <div className="text-xl lg:text-2xl font-extrabold text-brand-blue mt-2 tabular-nums tracking-tight">{accountsLedger.summary?.editedBillsCount || 0}</div>
                  <div className="text-[11px] text-slate-500 mt-2 pt-2 border-t border-slate-100">Old &amp; New snapshots saved</div>
                </div>
              </div>

              {/* Payment Mode Breakdown */}
              {(() => {
                const modeMeta: Array<{ key: string; label: string; bar: string; badge: string }> = [
                  { key: 'upi', label: 'UPI', bar: 'bg-brand-blue', badge: 'bg-sky-50 text-brand-blue border-sky-200' },
                  { key: 'cash', label: 'Cash', bar: 'bg-brand-green', badge: 'bg-emerald-50 text-brand-green-dark border-emerald-200' },
                  { key: 'debit_card', label: 'Debit Card', bar: 'bg-indigo-500', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
                  { key: 'credit_card', label: 'Credit Card', bar: 'bg-violet-500', badge: 'bg-violet-50 text-violet-700 border-violet-200' },
                  { key: 'store_credit', label: 'Store Credit', bar: 'bg-amber-500', badge: 'bg-amber-50 text-amber-800 border-amber-200' },
                  { key: 'razorpay', label: 'Razorpay Online', bar: 'bg-cyan-600', badge: 'bg-cyan-50 text-cyan-800 border-cyan-200' },
                ];
                const grandCollected = (accountsLedger.paymentBreakdown || []).reduce((s: number, r: any) => s + Number(r.total || 0), 0);
                return (
                  <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-2xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="font-display font-bold text-base text-slate-900">Collections by Payment Mode</h2>
                        <p className="text-xs text-slate-500">Captured settlements grouped by payment channel</p>
                      </div>
                      <div className="px-3 py-1.5 rounded-xl bg-slate-100 text-xs font-bold text-slate-700 tabular-nums">
                        Total Collected: <span className="text-slate-950">{formatINR(grandCollected)}</span>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {modeMeta.map((m) => {
                        const row = (accountsLedger.paymentBreakdown || []).find((x: any) => x.method === m.key);
                        const amt = Number(row?.total || 0);
                        const txns = Number(row?.transactions || 0);
                        const sharePct = grandCollected > 0 ? Math.round((amt / grandCollected) * 100) : 0;
                        return (
                          <div key={m.key} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 hover:bg-white hover:shadow-xs transition flex flex-col justify-between gap-3 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border whitespace-nowrap ${m.badge}`}>
                                {m.label}
                              </span>
                              <span className="text-[11px] font-bold text-slate-400 tabular-nums">{sharePct}%</span>
                            </div>
                            <div>
                              <div className="text-2xl font-extrabold text-slate-900 tabular-nums tracking-tight">
                                {formatINR(amt)}
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5">
                                {txns} {txns === 1 ? 'transaction' : 'transactions'}
                              </div>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                              <div className={`h-full rounded-full transition-all ${m.bar}`} style={{ width: `${sharePct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Old vs New Edited Bills Audit Table */}
              <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display font-bold text-base text-slate-900">Edited POS Bills Ledger (Old vs New Saved)</h2>
                    <p className="text-xs text-slate-500">Every edited bill preserves both the original and revised line items and totals.</p>
                  </div>
                </div>
                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                      <tr>
                        <th className="p-3">Invoice #</th>
                        <th className="p-3">Customer</th>
                        <th className="p-3">Edited By / Date</th>
                        <th className="p-3">Reason</th>
                        <th className="p-3 text-right">Old Total</th>
                        <th className="p-3 text-right">New Total</th>
                        <th className="p-3 text-right">Diff</th>
                        <th className="p-3 text-right">Compare</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(accountsLedger.editedBills || []).map((eb: any) => {
                        const oldV = eb.old_values || {};
                        const newV = eb.new_values || {};
                        const diff = Number(newV.diff ?? Number(newV.totalAmount || 0) - Number(oldV.totalAmount || 0));
                        return (
                          <tr key={eb.id} className="hover:bg-slate-50/70">
                            <td className="p-3 font-mono font-bold text-slate-900">{eb.invoice_number || oldV.invoiceNumber || eb.order_id}</td>
                            <td className="p-3 text-slate-700">{eb.customer_name || 'Walk-in'}</td>
                            <td className="p-3 text-slate-600">
                              <div className="font-semibold text-slate-800">{eb.edited_by || 'Staff'}</div>
                              <div className="text-[10px] text-slate-400">{new Date(eb.created_at).toLocaleString('en-IN')}</div>
                            </td>
                            <td className="p-3 text-slate-600 max-w-[200px] truncate">{newV.reason || 'Bill edited'}</td>
                            <td className="p-3 text-right tabular-nums text-slate-600">{formatINR(oldV.totalAmount || 0)}</td>
                            <td className="p-3 text-right tabular-nums font-bold text-slate-900">{formatINR(newV.totalAmount || 0)}</td>
                            <td className={`p-3 text-right tabular-nums font-bold ${diff > 0 ? 'text-brand-blue' : diff < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                              {diff > 0 ? `+${formatINR(diff)}` : diff < 0 ? `-${formatINR(Math.abs(diff))}` : '₹0'}
                            </td>
                            <td className="p-3 text-right">
                              <button
                                type="button"
                                onClick={() => setSelectedEditedAudit(eb)}
                                className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 hover:bg-blue-100 text-brand-blue font-bold text-[11px]"
                              >
                                Old vs New
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      {(!accountsLedger.editedBills || accountsLedger.editedBills.length === 0) && (
                        <tr>
                          <td colSpan={8} className="p-6 text-center text-slate-400">No edited bills in this period.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Shifts Reconciliation, Cash Movements & Supplier Payables */}
              <div className="grid lg:grid-cols-3 gap-6">
                <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3 shadow-2xs">
                  <h2 className="font-display font-bold text-base text-slate-900">POS Cash Register Shifts</h2>
                  <div className="space-y-2 text-xs max-h-72 overflow-y-auto">
                    {(accountsLedger.shifts || []).map((s: any) => (
                      <div key={s.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 truncate">{s.register_name} • {s.cashier_name || 'Cashier'}</div>
                          <div className="text-[11px] text-slate-500">
                            {new Date(s.opened_at).toLocaleDateString('en-IN')} • <strong className="uppercase">{s.status}</strong>
                          </div>
                        </div>
                        <div className="text-right tabular-nums shrink-0">
                          <div className="font-bold text-brand-green">{formatINR(s.expected_cash)}</div>
                          {s.cash_variance !== null && s.cash_variance !== undefined && (
                            <div className={`text-[11px] font-bold ${Number(s.cash_variance) === 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                              Var: {formatINR(s.cash_variance)}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                    {(!accountsLedger.shifts || accountsLedger.shifts.length === 0) && (
                      <p className="text-slate-400 text-center py-6">No POS shifts recorded yet.</p>
                    )}
                  </div>
                </div>

                <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3 shadow-2xs">
                  <h2 className="font-display font-bold text-base text-slate-900">Petty Cash Movements</h2>
                  <div className="space-y-2 text-xs max-h-72 overflow-y-auto">
                    {(accountsLedger.cashMovements || []).map((m: any) => (
                      <div key={m.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 capitalize truncate">{m.movement_type} — {m.reason}</div>
                          <div className="text-[11px] text-slate-500">{m.actor_name || 'Staff'} • {new Date(m.created_at).toLocaleDateString('en-IN')}</div>
                        </div>
                        <span className={`font-extrabold tabular-nums shrink-0 ${m.movement_type === 'deposit' ? 'text-brand-green' : 'text-rose-600'}`}>
                          {m.movement_type === 'deposit' ? '+' : '-'}{formatINR(m.amount)}
                        </span>
                      </div>
                    ))}
                    {(!accountsLedger.cashMovements || accountsLedger.cashMovements.length === 0) && (
                      <p className="text-slate-400 text-center py-6">No petty cash movements in this period.</p>
                    )}
                  </div>
                </div>

                <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display font-bold text-base text-slate-900">Supplier Payables</h2>
                    <button type="button" onClick={() => setTab('procurement')} className="text-[11px] font-bold text-brand-blue hover:underline">
                      Manage →
                    </button>
                  </div>
                  <div className="space-y-2 text-xs max-h-72 overflow-y-auto">
                    {(accountsLedger.suppliers || []).map((sup: any) => (
                      <div key={sup.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 truncate">{sup.company_name || sup.name}</div>
                          <div className="text-[11px] text-slate-500">{sup.payment_terms || 'Net 30'} • {sup.phone}</div>
                        </div>
                        <span className={`font-extrabold tabular-nums shrink-0 ${Number(sup.outstanding_balance || 0) > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                          {formatINR(sup.outstanding_balance || 0)}
                        </span>
                      </div>
                    ))}
                    {(!accountsLedger.suppliers || accountsLedger.suppliers.length === 0) && (
                      <p className="text-slate-400 text-center py-6">No suppliers added yet.</p>
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : null}

          {/* Admin Old vs New Bill Comparison Modal */}
          {selectedEditedAudit && (
            <div className="fixed inset-0 z-50 bg-black/60 grid place-items-center p-4">
              <div className="bg-white rounded-3xl border border-slate-200 p-6 max-w-3xl w-full space-y-4 text-xs shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="font-display font-bold text-lg text-slate-900">
                      Bill Audit: {selectedEditedAudit.invoice_number || selectedEditedAudit.old_values?.invoiceNumber}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Edited by {selectedEditedAudit.edited_by || 'Staff'} on {new Date(selectedEditedAudit.created_at).toLocaleString('en-IN')} • {selectedEditedAudit.new_values?.reason || 'Bill edited'}
                    </p>
                  </div>
                  <button type="button" onClick={() => setSelectedEditedAudit(null)} className="text-slate-400 hover:text-slate-700">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-slate-200 p-4 space-y-2">
                    <div className="flex justify-between font-extrabold border-b border-slate-100 pb-2">
                      <span className="uppercase text-[10px] text-slate-500">Old Bill (Original)</span>
                      <span className="tabular-nums text-slate-900">{formatINR(selectedEditedAudit.old_values?.totalAmount || 0)}</span>
                    </div>
                    {(selectedEditedAudit.old_values?.items || []).map((it: any, idx: number) => (
                      <div key={idx} className="flex justify-between gap-2 text-[11px]">
                        <span className="truncate">{it.productName || it.product_name} ×{it.quantity}</span>
                        <span className="font-semibold tabular-nums shrink-0">{formatINR(it.lineTotal ?? it.line_total ?? 0)}</span>
                      </div>
                    ))}
                    {Number(selectedEditedAudit.old_values?.discountAmount || 0) > 0 && (
                      <div className="flex justify-between gap-2 text-[11px] text-amber-700 pt-1 border-t border-slate-100">
                        <span>Bill Discount</span>
                        <span className="font-semibold tabular-nums">- {formatINR(selectedEditedAudit.old_values.discountAmount)}</span>
                      </div>
                    )}
                  </div>
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-2">
                    <div className="flex justify-between font-extrabold border-b border-emerald-200/60 pb-2">
                      <span className="uppercase text-[10px] text-emerald-800">New Bill (Revised)</span>
                      <span className="tabular-nums text-brand-green">{formatINR(selectedEditedAudit.new_values?.totalAmount || 0)}</span>
                    </div>
                    {(selectedEditedAudit.new_values?.items || []).map((it: any, idx: number) => (
                      <div key={idx} className="flex justify-between gap-2 text-[11px]">
                        <span className="truncate">{it.productName || it.product_name} ×{it.quantity}</span>
                        <span className="font-semibold tabular-nums shrink-0">{formatINR(it.lineTotal ?? it.line_total ?? 0)}</span>
                      </div>
                    ))}
                    {Number(selectedEditedAudit.new_values?.discountAmount || 0) > 0 && (
                      <div className="flex justify-between gap-2 text-[11px] text-amber-800 pt-1 border-t border-emerald-200/60">
                        <span>Bill Discount</span>
                        <span className="font-semibold tabular-nums">- {formatINR(selectedEditedAudit.new_values.discountAmount)}</span>
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex justify-end">
                  <button type="button" onClick={() => setSelectedEditedAudit(null)} className="px-5 py-2 rounded-xl bg-slate-900 text-white font-bold">
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. PRODUCTS & CSV */}
      {tab === 'products' && (
        <div className="space-y-6">
          <AdminProductMasterPanel
            token={token || ''}
            products={products}
            suppliers={suppliers}
            onRefresh={loadAll}
            onStatus={setStatusMsg}
            initialShowAdd={openAddProductTrigger}
            initialSubView={productInitialSubView}
          />
        </div>
      )}

      {/* 3. FEFO INVENTORY */}
      {tab === 'inventory' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-xs">
              <div className="font-bold text-rose-700 flex items-center gap-1"><AlertTriangle className="w-4 h-4" /> Expired</div>
              <div className="text-2xl font-extrabold mt-1">{invSummary?.expiryAlerts?.expired || 0}</div>
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs">
              <div className="font-bold text-amber-800">Expiring &lt; 30 Days</div>
              <div className="text-2xl font-extrabold mt-1">{invSummary?.expiryAlerts?.within30Days || 0}</div>
            </div>
            <div className="bg-sky-50 border border-sky-200 rounded-2xl p-4 text-xs">
              <div className="font-bold text-sky-800">Expiring &lt; 60 Days</div>
              <div className="text-2xl font-extrabold mt-1">{invSummary?.expiryAlerts?.within60Days || 0}</div>
            </div>
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-xs">
              <div className="font-bold text-emerald-800">Expiring &lt; 90 Days</div>
              <div className="text-2xl font-extrabold mt-1">{invSummary?.expiryAlerts?.within90Days || 0}</div>
            </div>
          </div>

          {/* Storefront Categories Visibility Control */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display font-bold text-base text-slate-900">Storefront Categories (Enable / Disable)</h2>
                <p className="text-xs text-slate-500">Disabled categories and their products are automatically hidden from the storefront.</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {categoriesList.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/api/v1/catalog/categories/${cat.id}`, {
                      method: 'PATCH',
                      token,
                      body: JSON.stringify({ isActive: !cat.is_active }),
                    });
                    setStatusMsg(`Category "${cat.name}" ${!cat.is_active ? 'enabled' : 'disabled'}.`);
                    loadAll();
                  }}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl border text-xs font-bold transition ${
                    cat.is_active
                      ? 'bg-emerald-50 border-emerald-200 text-brand-green-dark hover:bg-emerald-100'
                      : 'bg-slate-100 border-slate-200 text-slate-500 line-through hover:bg-slate-200'
                  }`}
                >
                  <span>{cat.name}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white border border-slate-200">
                    {cat.is_active ? 'Active' : 'Disabled'}
                  </span>
                </button>
              ))}
            </div>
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
                {batches.map((b) => (
                  <tr key={b.id}>
                    <td className="p-3 font-mono">{b.batch_number}</td>
                    <td className="p-3 font-semibold">{b.product_name} ({b.variant_name})</td>
                    <td className="p-3">{b.expiry_date ? String(b.expiry_date).slice(0, 10) : 'N/A'}</td>
                    <td className="p-3 font-bold">{b.available_qty}</td>
                    <td className="p-3">{b.is_expired ? <span className="text-rose-600 font-bold">EXPIRED (Blocked)</span> : <span className="text-emerald-700 font-semibold">Active FEFO</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. VENDOR MANAGEMENT & PURCHASE ORDERS */}
      {tab === 'procurement' && (
        <div className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            <form onSubmit={createSupplier} className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3 text-xs">
              <h2 className="font-display font-bold text-base">Add Vendor / Supplier</h2>
              <input required value={supName} onChange={(e) => setSupName(e.target.value)} placeholder="Supplier / Company Name" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              <div className="grid grid-cols-2 gap-2">
                <input required value={supPhone} onChange={(e) => setSupPhone(e.target.value)} placeholder="Phone (+91...)" className="px-3 py-2 rounded-xl border border-slate-200" />
                <input value={supTerms} onChange={(e) => setSupTerms(e.target.value)} placeholder="Payment Terms (e.g. Net 30)" className="px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <button type="submit" className="px-5 py-2.5 rounded-xl bg-brand-green text-white font-bold">+ Add Vendor</button>
            </form>

            <form onSubmit={createPO} className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3 text-xs">
              <h2 className="font-display font-bold text-base">Create Purchase Order (PO)</h2>
              <select value={poSupplierId} onChange={(e) => setPoSupplierId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <select value={poVariantId} onChange={(e) => setPoVariantId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                {products.flatMap((p) => (p.variants || []).map((v: any) => <option key={v.id} value={v.id}>{v.sku} — {p.name} ({v.variant_name})</option>))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" min={1} value={poQty} onChange={(e) => setPoQty(Number(e.target.value))} placeholder="Order Qty" className="px-3 py-2 rounded-xl border border-slate-200" />
                <input type="number" min={1} value={poCost} onChange={(e) => setPoCost(Number(e.target.value))} placeholder="Unit Cost ₹" className="px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <button type="submit" className="px-5 py-2.5 rounded-xl bg-brand-blue text-white font-bold">Issue Purchase Order</button>
            </form>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl border border-slate-200 p-6">
              <h2 className="font-display font-bold text-base mb-3">Vendors ({suppliers.length})</h2>
              <div className="space-y-2 text-xs">
                {suppliers.map((s) => (
                  <div key={s.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex justify-between items-center">
                    <div>
                      <div className="font-bold text-slate-900">{s.name}</div>
                      <div className="text-slate-500">{s.phone} • {s.payment_terms}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-slate-700">Bal: {formatINR(s.outstanding_balance)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-white rounded-3xl border border-slate-200 p-6">
              <h2 className="font-display font-bold text-base mb-3">Purchase Orders ({posList.length})</h2>
              <div className="space-y-2 text-xs">
                {posList.map((po) => (
                  <div key={po.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex justify-between items-center">
                    <div>
                      <div className="font-bold">{po.po_number} — {po.supplier_name}</div>
                      <div className="text-slate-500">Status: {po.status} • {formatINR(po.total_amount)}</div>
                    </div>
                    <button onClick={() => openPoPrint(po.id)} className="px-3 py-1.5 rounded-lg bg-brand-ink text-white font-bold">
                      View / Print PO
                    </button>
                  </div>
                ))}
                {posList.length === 0 && <p className="text-slate-400">No purchase orders created yet.</p>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. ORDER MANAGEMENT & INVOICES */}
      {tab === 'orders' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {['all', 'website', 'pos', 'whatsapp'].map((src) => (
              <button
                key={src}
                onClick={() => setOrderFilterSource(src)}
                className={`px-4 py-1.5 rounded-full text-xs font-bold uppercase ${orderFilterSource === src ? 'bg-brand-green text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
              >
                {src}
              </button>
            ))}
          </div>
          {/* Storefront Categories Visibility Control */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display font-bold text-base text-slate-900">Storefront Categories (Enable / Disable)</h2>
                <p className="text-xs text-slate-500">Disabled categories and their products are automatically hidden from the storefront.</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {categoriesList.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/api/v1/catalog/categories/${cat.id}`, {
                      method: 'PATCH',
                      token,
                      body: JSON.stringify({ isActive: !cat.is_active }),
                    });
                    setStatusMsg(`Category "${cat.name}" ${!cat.is_active ? 'enabled' : 'disabled'}.`);
                    loadAll();
                  }}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl border text-xs font-bold transition ${
                    cat.is_active
                      ? 'bg-emerald-50 border-emerald-200 text-brand-green-dark hover:bg-emerald-100'
                      : 'bg-slate-100 border-slate-200 text-slate-500 line-through hover:bg-slate-200'
                  }`}
                >
                  <span>{cat.name}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white border border-slate-200">
                    {cat.is_active ? 'Active' : 'Disabled'}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="p-3">Order #</th>
                  <th className="p-3">Source</th>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Total</th>
                  <th className="p-3">Actions (Invoice / WhatsApp)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders
                  .filter((o) => orderFilterSource === 'all' || o.source === orderFilterSource)
                  .map((o) => {
                    const waPhone = (o.customer_phone || '').replace(/[^0-9]/g, '');
                    const waText = `Hi ${o.customer_name || 'Customer'}, update for your Dr. Venky's Pet Store order ${o.order_number} (${formatINR(o.total_amount)}): Status is now ${o.status.toUpperCase()}.`;
                    return (
                      <tr key={o.id}>
                        <td className="p-3 font-mono font-bold">{o.order_number}</td>
                        <td className="p-3 uppercase font-semibold">{o.source}</td>
                        <td className="p-3">{o.customer_name || 'Walk-in'} <div className="text-[10px] text-slate-400">{o.customer_phone}</div></td>
                        <td className="p-3">
                          <select
                            value={o.status}
                            onChange={(e) => updateOrderStatus(o.id, e.target.value)}
                            className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                          >
                            {['new', 'confirmed', 'processing', 'packed', 'ready_for_pickup', 'dispatched', 'out_for_delivery', 'delivered', 'cancelled', 'returned'].map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                        </td>
                        <td className="p-3 font-bold text-brand-green">{formatINR(o.total_amount)}</td>
                        <td className="p-3 flex flex-wrap gap-1.5">
                          <button onClick={() => openInvoice(o.id)} className="px-2.5 py-1 rounded-lg bg-brand-ink text-white font-bold">
                            Invoice
                          </button>
                          {waPhone && (
                            <a
                              href={`https://wa.me/${waPhone.startsWith('91') ? waPhone : `91${waPhone}`}?text=${encodeURIComponent(waText)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="px-2.5 py-1 rounded-lg bg-[#25D366] text-white font-bold"
                            >
                              WhatsApp
                            </a>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. CRM, PET PROFILES & E-COMMERCE COUPONS */}
      {tab === 'crm' && (
        <div className="space-y-6">
          <div className="grid md:grid-cols-3 gap-4">
            <form onSubmit={createCustomer} className="bg-white rounded-3xl border border-slate-200 p-5 space-y-2.5 text-xs">
              <h3 className="font-display font-bold text-sm">Add CRM Customer</h3>
              <input required value={custName} onChange={(e) => setCustName(e.target.value)} placeholder="Customer Name" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              <input required value={custPhone} onChange={(e) => setCustPhone(e.target.value)} placeholder="Phone (+91...)" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              <button type="submit" className="w-full py-2 rounded-xl bg-brand-green text-white font-bold">Save Customer</button>
            </form>

            <form onSubmit={addPet} className="bg-white rounded-3xl border border-slate-200 p-5 space-y-2.5 text-xs">
              <h3 className="font-display font-bold text-sm">Add Pet Profile</h3>
              <select value={petCustId} onChange={(e) => setPetCustId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                {customers.map((c) => <option key={c.id} value={c.id}>{c.full_name} ({c.phone})</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input required value={petName} onChange={(e) => setPetName(e.target.value)} placeholder="Pet Name" className="px-3 py-2 rounded-xl border border-slate-200" />
                <select value={petSpecies} onChange={(e) => setPetSpecies(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
                  <option value="dog">Dog</option>
                  <option value="cat">Cat</option>
                  <option value="bird">Bird</option>
                </select>
              </div>
              <button type="submit" className="w-full py-2 rounded-xl bg-brand-blue text-white font-bold">Save Pet Profile</button>
            </form>

            <form onSubmit={createCoupon} className="bg-white rounded-3xl border border-slate-200 p-5 space-y-2.5 text-xs">
              <h3 className="font-display font-bold text-sm">Create E-Commerce Coupon</h3>
              <input required value={couponCode} onChange={(e) => setCouponCode(e.target.value)} placeholder="Code (e.g. VENKY15)" className="w-full px-3 py-2 rounded-xl border border-slate-200 uppercase" />
              <input required type="number" min={1} max={80} value={couponVal} onChange={(e) => setCouponVal(Number(e.target.value))} placeholder="Discount %" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              <button type="submit" className="w-full py-2 rounded-xl bg-brand-orange text-white font-bold">Activate Coupon</button>
            </form>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-display font-bold text-base">Customer Profiles, Pet Records &amp; WhatsApp Outreach ({customers.length})</h2>
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              {customers.map((c) => {
                const phoneClean = (c.phone || '').replace(/[^0-9]/g, '');
                const waMsg = `Hi ${c.full_name}! Dr. Venky's Pet Store has fresh stock & offers ready for your pet. Use code VENKY10 at drvenkyspetstore.com or reply here to order!`;
                return (
                  <div key={c.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-2">
                    <div>
                      <div className="flex justify-between font-bold text-slate-900">
                        <span>{c.full_name}</span>
                        <span className="text-brand-green">{formatINR(c.lifetime_value)} LTV</span>
                      </div>
                      <div className="text-slate-500 mt-0.5">{c.phone} • {c.order_count} orders • Segment: {c.segment}</div>
                      {c.pets?.length > 0 && (
                        <div className="mt-1.5 text-brand-blue font-semibold">
                          Pets: {c.pets.map((p: any) => `${p.pet_name} (${p.species})`).join(', ')}
                        </div>
                      )}
                    </div>
                    {c.whatsapp_opt_in && phoneClean && (
                      <a
                        href={`https://wa.me/${phoneClean.startsWith('91') ? phoneClean : `91${phoneClean}`}?text=${encodeURIComponent(waMsg)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="w-fit px-3 py-1.5 rounded-full bg-[#25D366] text-white font-bold text-[11px]"
                      >
                        Send WhatsApp Reminder
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 7. 100% WEBSITE CMS & PAYMENT GATEWAY */}
      {tab === 'cms' && (
        <div className="grid md:grid-cols-2 gap-6">
          <form onSubmit={saveRazorpayConfig} className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 md:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-base text-slate-900">Razorpay Payment Gateway</h2>
                <p className="text-xs text-slate-500">Configure Test or Live Razorpay credentials for server-verified online checkout.</p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input type="checkbox" checked={rzpEnabled} onChange={(e) => setRzpEnabled(e.target.checked)} className="w-4 h-4 accent-brand-green" />
                <span>{rzpEnabled ? 'Gateway Enabled' : 'Gateway Disabled'}</span>
              </label>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Environment Mode</label>
                <select value={rzpMode} onChange={(e) => setRzpMode(e.target.value as any)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                  <option value="test">Test Mode (Sandbox)</option>
                  <option value="live">Live Mode (Production)</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Razorpay Key ID</label>
                <input value={rzpKeyId} onChange={(e) => setRzpKeyId(e.target.value)} placeholder="rzp_test_... or rzp_live_..." className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono" />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Key Secret {rzpMasked ? `(Saved: ${rzpMasked})` : ''}</label>
                <input type="password" value={rzpKeySecret} onChange={(e) => setRzpKeySecret(e.target.value)} placeholder={rzpMasked ? 'Leave blank to keep existing' : 'Enter Key Secret'} className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono" />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Webhook Secret</label>
                <input type="password" value={rzpWebhookSecret} onChange={(e) => setRzpWebhookSecret(e.target.value)} placeholder="Optional webhook secret" className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono" />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-[11px] text-slate-500">
                Webhook URL: <code className="bg-slate-100 px-2 py-0.5 rounded">{API_BASE || (typeof window !== 'undefined' ? window.location.origin : '')}/api/v1/orders/webhooks/razorpay</code>
              </div>
              <button type="submit" className="px-6 py-2.5 rounded-xl bg-brand-blue hover:bg-brand-blue-dark text-white text-xs font-bold">
                Save Razorpay Settings
              </button>
            </div>
          </form>

          <form onSubmit={createBanner} className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3">
            <h2 className="font-display font-bold text-base">Publish Storefront Hero Banner</h2>
            <input required value={bannerTitle} onChange={(e) => setBannerTitle(e.target.value)} placeholder="Banner Headline" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input required value={bannerImg} onChange={(e) => setBannerImg(e.target.value)} placeholder="Image URL" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-brand-green text-white text-xs font-bold">Publish Banner</button>
          </form>

          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-2 text-xs">
            <h2 className="font-display font-bold text-base">Active Storefront Settings &amp; Feeds</h2>
            <div>Store: <strong>{cmsData?.settings?.store_name}</strong></div>
            <div>Tax Registration Enabled: <strong>{cmsData?.settings?.tax_registration_enabled ? 'Yes' : 'No (Configurable)'}</strong></div>
            <div>Free Shipping Above: <strong>{formatINR(cmsData?.settings?.free_shipping_threshold)}</strong></div>
            <div>Razorpay Status: <strong>{rzpEnabled ? `Enabled (${rzpMode.toUpperCase()})` : 'Disabled'}</strong></div>
            <a href={`${API_BASE}/api/v1/cms/merchant-feed.xml`} target="_blank" rel="noreferrer" className="inline-block text-brand-blue font-bold hover:underline pt-2">
              Open Google Merchant Center XML Feed →
            </a>
          </div>
        </div>
      )}

      {/* 8. SOCIAL MEDIA, STORE SETTINGS & INTEGRATIONS HUB */}
      {tab === 'integrations' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSavingSettings(true);
              try {
                await apiFetch('/api/v1/cms/settings', {
                  method: 'PATCH',
                  token,
                  body: JSON.stringify({
                    storeName,
                    phone: storePhone,
                    whatsappNumber: whatsappNum,
                    instagramHandle,
                    facebookPageUrl: facebookUrl,
                    youtubeUrl,
                    googleAnalyticsId: gaId,
                    gtmId,
                    metaPixelId,
                    hospitalPortalUrl: hospitalUrl,
                    freeShippingThreshold: Number(freeShipMin),
                    flatShippingFee: Number(flatShipFee),
                    taxRegistrationEnabled: taxRegEnabled,
                    taxRegistrationNumber: taxRegNum || null,
                    whatsappApiEnabled: waApiEnabled,
                    posPwaEnabled,
                  }),
                });
                setStatusMsg('Store, Social Media & ERP Integration settings saved!');
                loadAll();
              } catch (err: any) {
                setStatusMsg(`Save failed: ${err.message}`);
              } finally {
                setSavingSettings(false);
              }
            }}
            className="bg-white rounded-3xl border border-slate-200 p-6 space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-lg text-slate-900">Connected Social Media, Analytics &amp; ERP Settings</h2>
                <p className="text-xs text-slate-500">Connect your storefront, social channels, ad pixels, hospital gateway, and shipping/tax rules.</p>
              </div>
              <button
                type="submit"
                disabled={savingSettings}
                className="px-6 py-2.5 rounded-full bg-brand-green hover:bg-brand-green-dark text-white text-xs font-bold shadow-sm disabled:opacity-50"
              >
                {savingSettings ? 'Saving...' : 'Save All Connections'}
              </button>
            </div>

            <div className="grid md:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="font-bold text-slate-900 text-sm">Social Media &amp; WhatsApp</div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">Instagram Handle</label>
                  <input value={instagramHandle} onChange={(e) => setInstagramHandle(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">WhatsApp Business Number</label>
                  <input value={whatsappNum} onChange={(e) => setWhatsappNum(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">Facebook Page URL</label>
                  <input value={facebookUrl} onChange={(e) => setFacebookUrl(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">YouTube Channel URL</label>
                  <input value={youtubeUrl} onChange={(e) => setYoutubeUrl(e.target.value)} placeholder="https://youtube.com/@..." className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" />
                </div>
                <label className="flex items-center gap-2 font-semibold text-slate-700 pt-1">
                  <input type="checkbox" checked={waApiEnabled} onChange={(e) => setWaApiEnabled(e.target.checked)} className="w-4 h-4 accent-brand-green" />
                  WhatsApp Order &amp; CRM Alerts Enabled
                </label>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="font-bold text-slate-900 text-sm">Agency Analytics &amp; Ad Pixels</div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">Google Analytics 4 (GA4 ID)</label>
                  <input value={gaId} onChange={(e) => setGaId(e.target.value)} placeholder="G-XXXXXXXXXX" className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono" />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">Google Tag Manager (GTM ID)</label>
                  <input value={gtmId} onChange={(e) => setGtmId(e.target.value)} placeholder="GTM-XXXXXXX" className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono" />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">Meta / Facebook Pixel ID</label>
                  <input value={metaPixelId} onChange={(e) => setMetaPixelId(e.target.value)} placeholder="123456789012345" className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono" />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">Animal Hospital Portal URL</label>
                  <input value={hospitalUrl} onChange={(e) => setHospitalUrl(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" />
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="font-bold text-slate-900 text-sm">Storefront, Shipping &amp; GST</div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">Store Name</label>
                  <input value={storeName} onChange={(e) => setStoreName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-semibold text-slate-600 block mb-1">Free Ship Above (₹)</label>
                    <input type="number" value={freeShipMin} onChange={(e) => setFreeShipMin(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-600 block mb-1">Flat Ship Fee (₹)</label>
                    <input type="number" value={flatShipFee} onChange={(e) => setFlatShipFee(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" />
                  </div>
                </div>
                <label className="flex items-center gap-2 font-semibold text-slate-700 pt-1">
                  <input type="checkbox" checked={taxRegEnabled} onChange={(e) => setTaxRegEnabled(e.target.checked)} className="w-4 h-4 accent-brand-green" />
                  GST / Tax Registration Enabled
                </label>
                {taxRegEnabled && (
                  <input value={taxRegNum} onChange={(e) => setTaxRegNum(e.target.value)} placeholder="GSTIN Number" className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono" />
                )}
                <label className="flex items-center gap-2 font-semibold text-slate-700">
                  <input type="checkbox" checked={posPwaEnabled} onChange={(e) => setPosPwaEnabled(e.target.checked)} className="w-4 h-4 accent-brand-green" />
                  POS Installable PWA Mode Active
                </label>
              </div>
            </div>
          </form>

          {/* Live Connected Ecosystem Cards */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">Google Merchant Feed</span>
                <CheckCircle2 className="w-4 h-4 text-brand-green" />
              </div>
              <p className="text-slate-500">Real-time XML product feed for Google Shopping Ads.</p>
              <a href={`${API_BASE}/api/v1/cms/merchant-feed.xml`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-blue font-bold hover:underline">
                Open XML Feed <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">Hospital Gateway API</span>
                <CheckCircle2 className="w-4 h-4 text-brand-green" />
              </div>
              <p className="text-slate-500">Approved vet diets &amp; referral codes synced with hospital.</p>
              <a href={`${API_BASE}/api/v1/hospital-gateway/approved-products`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-blue font-bold hover:underline">
                Inspect JSON <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">Retail POS PWA</span>
                <CheckCircle2 className="w-4 h-4 text-brand-green" />
              </div>
              <p className="text-slate-500">Installable offline-ready counter billing with live SSE sync.</p>
              <Link href="/pos" className="inline-flex items-center gap-1 text-brand-green font-bold hover:underline">
                Launch POS Counter →
              </Link>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">Razorpay Payments</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${rzpEnabled ? 'bg-emerald-50 text-brand-green' : 'bg-amber-50 text-amber-700'}`}>
                  {rzpEnabled ? rzpMode.toUpperCase() : 'TEST/OFF'}
                </span>
              </div>
              <p className="text-slate-500">UPI, Cards &amp; Netbanking checkout signature verification.</p>
              <button type="button" onClick={() => setTab('cms')} className="text-brand-blue font-bold hover:underline">
                Configure Keys →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 9. RBAC & AUDIT */}
      {tab === 'rbac' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newStaffName.trim() || !newStaffEmail.trim() || newStaffPassword.length < 6) {
                setStatusMsg('Name, valid email, and password (min 6 chars) are required.');
                return;
              }
              setRbacSaving(true);
              try {
                await apiFetch('/api/v1/auth/users', {
                  method: 'POST',
                  token,
                  body: JSON.stringify({
                    fullName: newStaffName.trim(),
                    email: newStaffEmail.trim(),
                    phone: newStaffPhone.trim() || undefined,
                    password: newStaffPassword,
                    roleSlug: newStaffRole,
                    maxDiscountPercent: Number(newStaffDiscount || 0),
                  }),
                });
                setNewStaffName('');
                setNewStaffEmail('');
                setNewStaffPhone('');
                setNewStaffPassword('');
                setStatusMsg('Staff user created successfully!');
                await loadAll();
              } catch (err: any) {
                setStatusMsg(`Failed to create user: ${err.message}`);
              } finally {
                setRbacSaving(false);
              }
            }}
            className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4"
          >
            <h2 className="font-display font-bold text-base">Create Staff / User Account</h2>
            <div className="grid sm:grid-cols-3 gap-3 text-xs">
              <input required value={newStaffName} onChange={(e) => setNewStaffName(e.target.value)} placeholder="Full Name" className="px-3 py-2 rounded-xl border border-slate-200" />
              <input required type="email" value={newStaffEmail} onChange={(e) => setNewStaffEmail(e.target.value)} placeholder="Email Address" className="px-3 py-2 rounded-xl border border-slate-200" />
              <input value={newStaffPhone} onChange={(e) => setNewStaffPhone(e.target.value)} placeholder="Phone (optional)" className="px-3 py-2 rounded-xl border border-slate-200" />
              <input required minLength={6} type="password" value={newStaffPassword} onChange={(e) => setNewStaffPassword(e.target.value)} placeholder="Password (min 6 chars)" className="px-3 py-2 rounded-xl border border-slate-200" />
              <select value={newStaffRole} onChange={(e) => setNewStaffRole(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
                {(rolesList.length ? rolesList : [
                  { slug: 'super_admin', name: 'Super Admin' },
                  { slug: 'business_owner', name: 'Business Owner' },
                  { slug: 'store_manager', name: 'Store Manager' },
                  { slug: 'cashier', name: 'Cashier' },
                  { slug: 'inventory_manager', name: 'Inventory Manager' },
                  { slug: 'purchase_manager', name: 'Purchase Manager' },
                  { slug: 'order_manager', name: 'Order Manager' },
                  { slug: 'marketing_manager', name: 'Marketing Manager' },
                  { slug: 'accountant', name: 'Accountant' },
                  { slug: 'customer', name: 'Customer' },
                ]).map((r) => (
                  <option key={r.slug} value={r.slug}>{r.name} ({r.slug})</option>
                ))}
              </select>
              <input type="number" min={0} max={100} value={newStaffDiscount} onChange={(e) => setNewStaffDiscount(Number(e.target.value))} placeholder="Max Discount %" className="px-3 py-2 rounded-xl border border-slate-200" />
            </div>
            <button disabled={rbacSaving} type="submit" className="px-5 py-2.5 rounded-full bg-brand-green text-white text-xs font-bold disabled:opacity-50">
              {rbacSaving ? 'Creating...' : '+ Create User'}
            </button>
          </form>

          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-display font-bold text-base">Staff &amp; Role-Based Access Control ({users.length} users)</h2>
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              {users.map((u) => {
                const currentRole = u.roles?.[0] || 'customer';
                return (
                  <div key={u.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <div className="font-bold text-slate-900 flex items-center gap-2">
                          {u.full_name}
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${u.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                            {u.is_active ? 'Active' : 'Disabled'}
                          </span>
                        </div>
                        <div className="text-slate-500">{u.email}</div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await apiFetch(`/api/v1/auth/users/${u.id}/role`, {
                              method: 'PATCH',
                              token,
                              body: JSON.stringify({ roleSlug: currentRole, isActive: !u.is_active }),
                            });
                            setStatusMsg(`${u.full_name} ${u.is_active ? 'disabled' : 'activated'}.`);
                            await loadAll();
                          } catch (err: any) {
                            setStatusMsg(`Update failed: ${err.message}`);
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 font-bold text-[11px]"
                      >
                        {u.is_active ? 'Disable' : 'Activate'}
                      </button>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <select
                        value={currentRole}
                        onChange={async (e) => {
                          const nextRole = e.target.value;
                          try {
                            await apiFetch(`/api/v1/auth/users/${u.id}/role`, {
                              method: 'PATCH',
                              token,
                              body: JSON.stringify({ roleSlug: nextRole }),
                            });
                            setStatusMsg(`Updated ${u.full_name} role to ${nextRole}.`);
                            await loadAll();
                          } catch (err: any) {
                            setStatusMsg(`Role update failed: ${err.message}`);
                          }
                        }}
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold"
                      >
                        {(rolesList.length ? rolesList : [
                          { slug: 'super_admin', name: 'Super Admin' },
                          { slug: 'business_owner', name: 'Business Owner' },
                          { slug: 'store_manager', name: 'Store Manager' },
                          { slug: 'cashier', name: 'Cashier' },
                          { slug: 'inventory_manager', name: 'Inventory Manager' },
                          { slug: 'purchase_manager', name: 'Purchase Manager' },
                          { slug: 'order_manager', name: 'Order Manager' },
                          { slug: 'marketing_manager', name: 'Marketing Manager' },
                          { slug: 'accountant', name: 'Accountant' },
                          { slug: 'customer', name: 'Customer' },
                        ]).map((r) => (
                          <option key={r.slug} value={r.slug}>{r.name}</option>
                        ))}
                      </select>
                      <span className="text-[11px] text-slate-500 whitespace-nowrap">Max Disc: {u.max_discount_percent}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Printable Invoice Modal */}
      {invoiceModal && (
        <div className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full space-y-4 text-xs">
            <div className="flex justify-between items-start border-b border-slate-200 pb-3">
              <div>
                <div className="font-display font-bold text-lg text-slate-900">{invoiceModal.store?.store_name || "Dr. Venky's Pet Store"}</div>
                <div className="text-slate-500">{invoiceModal.store?.address_line1}</div>
                <div className="text-slate-500">Phone: {invoiceModal.store?.phone}</div>
              </div>
              <div className="text-right font-mono">
                <div className="font-bold text-sm">INVOICE</div>
                <div>{invoiceModal.order.invoice_number || invoiceModal.order.order_number}</div>
                <div>{new Date(invoiceModal.order.created_at).toLocaleDateString('en-IN')}</div>
              </div>
            </div>
            <div>
              <strong>Billed To:</strong> {invoiceModal.order.customer_name || 'Walk-in'} ({invoiceModal.order.customer_phone || '-'})
            </div>
            <table className="w-full text-left border-t border-b border-slate-200">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2">Item</th>
                  <th className="py-2">Qty</th>
                  <th className="py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {invoiceModal.items.map((it: any) => (
                  <tr key={it.id} className="border-b border-slate-100">
                    <td className="py-1.5">{it.product_name} ({it.variant_name})</td>
                    <td className="py-1.5">{it.quantity}</td>
                    <td className="py-1.5 text-right font-bold">{formatINR(it.line_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex justify-between font-extrabold text-base">
              <span>Grand Total</span>
              <span className="text-brand-green">{formatINR(invoiceModal.order.total_amount)}</span>
            </div>
            <div className="flex gap-2 no-print">
              <button onClick={() => window.print()} className="flex-1 py-2.5 rounded-xl bg-brand-ink text-white font-bold">Print / Save PDF</button>
              <button onClick={() => setInvoiceModal(null)} className="flex-1 py-2.5 rounded-xl border border-slate-200 font-bold">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Purchase Order Modal */}
      {poModal && (
        <div className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full space-y-4 text-xs">
            <div className="flex justify-between border-b border-slate-200 pb-3">
              <div>
                <div className="font-display font-bold text-lg">PURCHASE ORDER</div>
                <div className="font-mono font-bold">{poModal.purchaseOrder?.po_number}</div>
              </div>
              <div className="text-right">
                <div className="font-bold">{poModal.purchaseOrder?.supplier_name}</div>
                <div className="text-slate-500">{poModal.purchaseOrder?.supplier_phone}</div>
              </div>
            </div>
            <table className="w-full text-left border-b border-slate-200">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2">SKU / Product</th>
                  <th className="py-2">Qty</th>
                  <th className="py-2 text-right">Unit Cost</th>
                </tr>
              </thead>
              <tbody>
                {poModal.items?.map((it: any) => (
                  <tr key={it.id} className="border-b border-slate-100">
                    <td className="py-1.5">{it.sku} — {it.product_name}</td>
                    <td className="py-1.5">{it.ordered_qty}</td>
                    <td className="py-1.5 text-right font-bold">{formatINR(it.unit_cost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex justify-between font-extrabold text-base">
              <span>Total PO Value</span>
              <span>{formatINR(poModal.purchaseOrder?.total_amount)}</span>
            </div>
            <div className="flex gap-2 no-print">
              <button onClick={() => window.print()} className="flex-1 py-2.5 rounded-xl bg-brand-ink text-white font-bold">Print / Save PDF</button>
              <button onClick={() => setPoModal(null)} className="flex-1 py-2.5 rounded-xl border border-slate-200 font-bold">Close</button>
            </div>
          </div>
        </div>
      )}
        </main>
      </div>
    </div>
  );
}
