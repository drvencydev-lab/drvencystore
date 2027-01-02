'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Eye,
  EyeOff,
  FileText,
  LogOut,
  Package,
  PawPrint,
  Plus,
  Printer,
  RotateCcw,
  ShoppingBag,
  Truck,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch, formatINR } from '@/lib/api';
import { useStore } from '@/lib/store';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export default function AccountPage() {
  const router = useRouter();
  const { session, setSession, addToCart } = useStore();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [profile, setProfile] = useState<{ customer: any; pets: any[]; orders: any[] } | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [showAddPet, setShowAddPet] = useState(false);
  const [petName, setPetName] = useState('');
  const [petSpecies, setPetSpecies] = useState<'dog' | 'cat' | 'bird' | 'small_pet'>('dog');
  const [petBreed, setPetBreed] = useState('');
  const [savingPet, setSavingPet] = useState(false);

  const loadProfile = () => {
    if (!session?.token) {
      setProfile(null);
      return;
    }
    apiFetch('/api/v1/crm/me', { token: session.token })
      .then((res) => setProfile(res))
      .catch(() => setProfile({ customer: null, pets: [], orders: [] }));
  };

  useEffect(() => {
    loadProfile();
  }, [session?.token]);

  const handleReorder = (order: any) => {
    const items = Array.isArray(order.items) ? order.items : [];
    if (!items.length) {
      toast.message('No items available to reorder');
      return;
    }
    for (const it of items) {
      addToCart(
        {
          productId: it.productId,
          variantId: it.variantId,
          slug: it.slug || 'shop',
          name: it.productName,
          variantName: it.variantName || 'Standard',
          sku: it.sku,
          price: Number(it.unitPrice || 0),
          mrp: Number(it.unitPrice || 0),
          image: it.image || '/brand/favicon-mark.png',
        },
        Number(it.quantity || 1),
      );
    }
    toast.success(`Added ${items.length} item${items.length > 1 ? 's' : ''} to cart`);
    router.push('/cart');
  };

  const handleAddPet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session?.token || !petName.trim()) return;
    setSavingPet(true);
    try {
      await apiFetch('/api/v1/crm/me/pets', {
        method: 'POST',
        token: session.token,
        body: JSON.stringify({ petName: petName.trim(), species: petSpecies, breed: petBreed.trim() || undefined }),
      });
      toast.success(`Added ${petName.trim()} to your Pet Profiles`);
      setPetName('');
      setPetBreed('');
      setShowAddPet(false);
      loadProfile();
    } catch (err: any) {
      toast.error(err.message || 'Could not add pet profile');
    } finally {
      setSavingPet(false);
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/v1/auth/login' : '/api/v1/auth/register';
      const body =
        mode === 'login'
          ? { email: email.trim(), password }
          : { email: email.trim(), password, fullName: fullName.trim(), phone: phone.trim() || undefined };
      const res = await apiFetch(endpoint, { method: 'POST', body: JSON.stringify(body) });
      setSession({ token: res.accessToken, user: res.user });
      toast.success(mode === 'login' ? `Welcome back, ${res.user.fullName}` : 'Account created successfully');
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  if (!session) {
    return (
      <div className="max-w-md mx-auto px-4 py-12">
        <Card className="p-7 space-y-5 rounded-2xl">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-brand-green grid place-items-center">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900">
                {mode === 'login' ? 'Sign In' : 'Create Account'}
              </h1>
              <p className="text-xs text-slate-500">Track orders, pets &amp; store credit</p>
            </div>
          </div>
          <div className="flex gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
            <button type="button" onClick={() => { setMode('login'); setError(''); }} className={`flex-1 py-2 rounded-lg transition ${mode === 'login' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-500'}`}>Sign In</button>
            <button type="button" onClick={() => { setMode('register'); setError(''); }} className={`flex-1 py-2 rounded-lg transition ${mode === 'register' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-500'}`}>Register</button>
          </div>
          <form onSubmit={handleAuth} className="space-y-3">
            {mode === 'register' && (
              <>
                <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-slate-900 focus:outline-none" />
                <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (+91...)" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-slate-900 focus:outline-none" />
              </>
            )}
            <input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-slate-900 focus:outline-none" />
            <div className="relative">
              <input
                required
                minLength={mode === 'register' ? 6 : undefined}
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Password (min 6 characters)' : 'Password'}
                className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 text-sm focus:border-slate-900 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {error && <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold">{error}</div>}
            <Button disabled={loading} type="submit" variant="brand" size="lg" className="w-full rounded-xl">
              {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </Button>
          </form>
        </Card>
      </div>
    );
  }

  const isStaff = session.user.roles.some((r) => r !== 'customer');
  const orders = profile?.orders || [];
  const pets = profile?.pets || [];
  const storeCredit = Number(profile?.customer?.store_credit || 0);

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      {/* Header Card */}
      <Card className="p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Welcome, {session.user.fullName}</h1>
          <p className="text-xs text-slate-500 mt-0.5">{session.user.email}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isStaff && (
            <>
              {session.user.roles.some((r) => ['super_admin', 'business_owner', 'store_manager', 'cashier'].includes(r)) && (
                <Link href="/pos" className="px-3.5 py-2 rounded-lg bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-dark transition">Open Retail POS</Link>
              )}
              {session.user.roles.some((r) => ['super_admin', 'business_owner', 'store_manager', 'inventory_manager', 'purchase_manager'].includes(r)) && (
                <Link href="/inventory" className="px-3.5 py-2 rounded-lg bg-brand-orange text-white text-xs font-semibold hover:bg-brand-orange-dark transition">Open Inventory</Link>
              )}
              {session.user.roles.some((r) => ['super_admin', 'business_owner', 'store_manager'].includes(r)) && (
                <Link href="/admin" className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition">Open Admin ERP</Link>
              )}
            </>
          )}
          <Button variant="outline" onClick={() => setSession(null)}>
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </Button>
        </div>
      </Card>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardHeader>
            <CardDescription className="flex items-center gap-1.5"><Wallet className="w-3.5 h-3.5 text-brand-blue" /> Store Credit Wallet</CardDescription>
            <CardTitle className="text-2xl font-bold tabular-nums text-brand-blue">{formatINR(storeCredit)}</CardTitle>
          </CardHeader>
          <CardContent className="text-[11px] text-slate-500">Redeemable at checkout &amp; POS counter</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription className="flex items-center gap-1.5"><Package className="w-3.5 h-3.5 text-brand-green" /> Total Orders</CardDescription>
            <CardTitle className="text-2xl font-bold tabular-nums">{orders.length}</CardTitle>
          </CardHeader>
          <CardContent className="text-[11px] text-slate-500">Online &amp; Hyderabad store purchases</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription className="flex items-center gap-1.5"><PawPrint className="w-3.5 h-3.5 text-brand-orange" /> Pet Profiles</CardDescription>
            <CardTitle className="text-2xl font-bold tabular-nums">{pets.length}</CardTitle>
          </CardHeader>
          <CardContent className="text-[11px] text-slate-500">Personalized vet diet &amp; nutrition tracking</CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Recent Orders */}
        <Card className="lg:col-span-8">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>My Recent Orders</CardTitle>
              <CardDescription>Live order status and invoice references</CardDescription>
            </div>
            <Link href="/shop" className="text-xs font-semibold text-brand-green hover:underline inline-flex items-center gap-1">
              <ShoppingBag className="w-3.5 h-3.5" /> Shop Again
            </Link>
          </CardHeader>
          <CardContent>
            {orders.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 space-y-3">
                <p>You haven&apos;t placed any orders yet.</p>
                <Link href="/shop" className="inline-flex px-4 py-2 rounded-lg bg-brand-green text-white font-semibold">Explore Pet Store</Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {orders.map((o) => (
                  <div key={o.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-mono font-semibold text-slate-900">{o.invoice_number || o.order_number}</div>
                      <div className="text-[11px] text-slate-500">
                        {new Date(o.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} • {String(o.source || 'web').toUpperCase()}
                        {o.tracking_number ? ` • Track: ${o.tracking_number}` : ''}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={o.status === 'delivered' || o.status === 'confirmed' ? 'success' : o.status === 'cancelled' ? 'danger' : 'warning'}>
                        {String(o.status || '').replace('_', ' ')}
                      </Badge>
                      <span className="font-bold tabular-nums text-slate-900">{formatINR(o.total_amount)}</span>
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(o)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:border-slate-900 text-slate-700 font-semibold text-[11px] transition"
                      >
                        <FileText className="w-3 h-3" /> Invoice
                      </button>
                      {Array.isArray(o.items) && o.items.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleReorder(o)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-brand-green hover:text-white text-brand-green-dark font-semibold text-[11px] transition"
                        >
                          <RotateCcw className="w-3 h-3" /> Reorder
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pet Profiles */}
        <Card className="lg:col-span-4">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-1.5"><PawPrint className="w-4 h-4 text-brand-green" /> My Pets</CardTitle>
              <CardDescription>Registered with Dr. Venky&apos;s Store</CardDescription>
            </div>
            <button
              type="button"
              onClick={() => setShowAddPet((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-brand-green hover:text-white text-brand-green-dark text-[11px] font-bold transition"
            >
              {showAddPet ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
              {showAddPet ? 'Close' : 'Add Pet'}
            </button>
          </CardHeader>
          <CardContent className="space-y-3">
            {showAddPet && (
              <form onSubmit={handleAddPet} className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-2 text-xs">
                <input
                  required
                  value={petName}
                  onChange={(e) => setPetName(e.target.value)}
                  placeholder="Pet Name (e.g. Coco)"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={petSpecies}
                    onChange={(e) => setPetSpecies(e.target.value as any)}
                    className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="dog">Dog</option>
                    <option value="cat">Cat</option>
                    <option value="bird">Bird</option>
                    <option value="small_pet">Small Pet</option>
                  </select>
                  <input
                    value={petBreed}
                    onChange={(e) => setPetBreed(e.target.value)}
                    placeholder="Breed (optional)"
                    className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingPet}
                  className="w-full py-2 rounded-lg bg-brand-green hover:bg-brand-green-dark text-white font-bold disabled:opacity-50"
                >
                  {savingPet ? 'Saving...' : 'Save Pet Profile'}
                </button>
              </form>
            )}
            {pets.length === 0 ? (
              <p className="text-xs text-slate-500 leading-relaxed">
                Add your pet&apos;s breed &amp; species for personalized vet diet and nutrition recommendations.
              </p>
            ) : (
              <div className="space-y-2.5">
                {pets.map((p: any) => (
                  <div key={p.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
                    <div className="font-semibold text-slate-900">{p.pet_name || p.name}</div>
                    <div className="text-[11px] text-slate-500 capitalize">
                      {p.species || 'Pet'} {p.breed ? `• ${p.breed}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Printable Order Invoice & Tracking Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 max-w-md w-full space-y-4 text-xs shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display font-bold text-base text-slate-900">Order Invoice &amp; Tracking</h3>
                <p className="font-mono text-[11px] text-slate-500">{selectedOrder.invoice_number || selectedOrder.order_number}</p>
              </div>
              <button type="button" onClick={() => setSelectedOrder(null)} className="p-1 text-slate-400 hover:text-slate-700 no-print">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 bg-slate-50 rounded-2xl p-3">
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Status</div>
                <div className="font-bold text-slate-900 capitalize">{String(selectedOrder.status || '').replace('_', ' ')}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Date</div>
                <div className="font-semibold text-slate-800">{new Date(selectedOrder.created_at).toLocaleDateString('en-IN')}</div>
              </div>
              {selectedOrder.tracking_number && (
                <div className="col-span-2 flex items-center gap-1.5 text-emerald-800 font-semibold pt-1 border-t border-slate-200">
                  <Truck className="w-3.5 h-3.5 text-brand-green" />
                  <span>{selectedOrder.delivery_partner || 'Courier'}: {selectedOrder.tracking_number}</span>
                </div>
              )}
            </div>

            <div className="space-y-1.5 border-y border-slate-100 py-3">
              {(selectedOrder.items || []).map((it: any, idx: number) => (
                <div key={idx} className="flex items-start justify-between gap-2">
                  <span className="min-w-0 flex-1 text-slate-700">{it.productName} ({it.variantName}) × {it.quantity}</span>
                  <span className="font-bold tabular-nums shrink-0">{formatINR(it.lineTotal)}</span>
                </div>
              ))}
              {(!selectedOrder.items || selectedOrder.items.length === 0) && (
                <p className="text-slate-400 text-center py-2">No line items recorded.</p>
              )}
            </div>

            <div className="space-y-1 text-xs">
              {Number(selectedOrder.discount_amount || 0) > 0 && (
                <div className="flex justify-between text-slate-600"><span>Discount</span><span>- {formatINR(selectedOrder.discount_amount)}</span></div>
              )}
              {Number(selectedOrder.shipping_charge || 0) > 0 && (
                <div className="flex justify-between text-slate-600"><span>Shipping</span><span>{formatINR(selectedOrder.shipping_charge)}</span></div>
              )}
              <div className="flex justify-between font-extrabold text-sm text-slate-900 pt-1">
                <span>Total</span>
                <span className="text-brand-green tabular-nums">{formatINR(selectedOrder.total_amount)}</span>
              </div>
            </div>

            <div className="flex gap-2 pt-1 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2.5 rounded-xl bg-brand-ink text-white font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" /> Print Invoice
              </button>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 font-bold text-slate-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
