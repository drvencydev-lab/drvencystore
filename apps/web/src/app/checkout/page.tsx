'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Lock, MapPin, ShieldCheck } from 'lucide-react';
import { apiFetch, formatINR, trackEvent } from '@/lib/api';
import { useStore } from '@/lib/store';

export default function CheckoutPage() {
  const { cart, cartSubtotal, clearCart, session } = useStore();
  const [name, setName] = useState(session?.user?.fullName || '');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState(session?.user?.email || '');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Hyderabad');
  const [state, setState] = useState('Telangana');
  const [pincode, setPincode] = useState('500091');
  const [deliveryType, setDeliveryType] = useState<'delivery' | 'store_pickup'>('delivery');
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'razorpay'>('cod');
  const [couponCode, setCouponCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<any>(null);

  const shipping = deliveryType === 'store_pickup' || cartSubtotal >= 999 ? 0 : 49;

  const loadRazorpayScript = () =>
    new Promise<boolean>((resolve) => {
      if (typeof window === 'undefined') return resolve(false);
      if ((window as any).Razorpay) return resolve(true);
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });

  const openRazorpayModal = async (orderRes: any) => {
    const rzp = orderRes?.razorpay;
    if (!rzp?.configured || !rzp?.keyId || !rzp?.gatewayOrderId) return;
    setError('');
    const loaded = await loadRazorpayScript();
    if (!loaded || !(window as any).Razorpay) {
      setError('Unable to load Razorpay Checkout SDK. Please check your connection and try again.');
      return;
    }

    const rzpModal = new (window as any).Razorpay({
      key: rzp.keyId,
      amount: rzp.amountPaise,
      currency: rzp.currency || 'INR',
      name: "Dr. Venky's Pet Store",
      description: `Order ${orderRes.order.order_number}`,
      order_id: rzp.gatewayOrderId,
      prefill: { name, email, contact: phone },
      theme: { color: '#16a34a' },
      handler: async (response: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => {
        setVerifying(true);
        setError('');
        try {
          await apiFetch('/api/v1/orders/verify-payment', {
            method: 'POST',
            body: JSON.stringify({
              orderId: orderRes.order.id,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            }),
          });
          clearCart();
          trackEvent('purchase', {
            transaction_id: orderRes.order.order_number,
            value: Number(orderRes.order.total_amount),
            currency: 'INR',
          });
          setResult({
            ...orderRes,
            paymentRequired: false,
            order: { ...orderRes.order, status: 'confirmed', payment_status: 'paid' },
          });
        } catch (verifyErr: any) {
          setError(verifyErr.message || 'Payment verification failed. Please contact support with your payment ID.');
        } finally {
          setVerifying(false);
        }
      },
      modal: {
        ondismiss: () => {
          setError('Payment window closed. Your stock is reserved for 15 minutes — click Retry Payment to complete.');
        },
      },
    });
    rzpModal.open();
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cart.length) return;
    setSubmitting(true);
    setError('');
    try {
      trackEvent('begin_checkout', { currency: 'INR', value: cartSubtotal + shipping });
      const res = await apiFetch('/api/v1/orders/checkout', {
        method: 'POST',
        body: JSON.stringify({
          idempotencyKey: `web-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          customerName: name,
          customerPhone: phone,
          customerEmail: email,
          deliveryType,
          pincode,
          couponCode: couponCode.trim() || undefined,
          paymentMethod,
          shippingAddress: { line1: address, city, state, pincode },
          items: cart.map((c) => ({ variantId: c.variantId, sku: c.sku, quantity: c.quantity })),
        }),
      });
      setResult(res);
      if (!res.paymentRequired) {
        clearCart();
        trackEvent('purchase', { transaction_id: res.order.order_number, value: Number(res.order.total_amount), currency: 'INR' });
      } else if (res.razorpay?.configured && res.razorpay?.keyId) {
        await openRazorpayModal(res);
      }
    } catch (err: any) {
      setError(err.message || 'Checkout failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-4">
          <CheckCircle2 className="w-14 h-14 text-brand-green mx-auto" />
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            {result.paymentRequired ? 'Order Created — Complete Razorpay Payment' : 'Order Confirmed!'}
          </h1>
          <p className="text-sm text-slate-600">
            Order Number: <strong className="text-slate-900">{result.order.order_number}</strong>
          </p>
          <p className="text-lg font-extrabold text-brand-green">{formatINR(result.order.total_amount)}</p>
          {error && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold">{error}</div>}
          {result.paymentRequired && (
            <div className="space-y-3">
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-800 text-left">
                Stock is atomically reserved for 15 minutes against order <strong>{result.order.order_number}</strong>.
                {result.razorpay?.configured
                  ? ` Razorpay Order ID: ${result.razorpay.gatewayOrderId}.`
                  : ' Configure RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET in Admin → Settings or backend .env to launch the live Razorpay modal.'}
              </div>
              {result.razorpay?.configured && (
                <button
                  type="button"
                  disabled={verifying}
                  onClick={() => openRazorpayModal(result)}
                  className="w-full py-3 rounded-full bg-brand-blue hover:bg-brand-blue-dark disabled:bg-slate-300 text-white font-bold text-sm"
                >
                  {verifying ? 'Verifying Payment...' : 'Pay Now with Razorpay'}
                </button>
              )}
            </div>
          )}
          <Link href="/shop" className="inline-block px-6 py-3 rounded-full bg-brand-green text-white font-bold text-sm">
            Continue Shopping
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 mb-6">Secure Checkout</h1>
      <form onSubmit={handleCheckout} className="grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6 bg-white rounded-3xl border border-slate-200 p-6">
          <h2 className="font-display font-bold text-lg text-slate-900">1. Contact &amp; Delivery Details</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Name" className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm" />
            <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (+91...)" className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm" />
            <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email (optional)" className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm sm:col-span-2" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={() => setDeliveryType('delivery')} className={`p-3 rounded-2xl border text-left text-xs font-semibold ${deliveryType === 'delivery' ? 'border-brand-green bg-brand-green-soft text-brand-green-dark' : 'border-slate-200'}`}>
              Home Delivery (Hyderabad / Pan-India)
            </button>
            <button type="button" onClick={() => setDeliveryType('store_pickup')} className={`p-3 rounded-2xl border text-left text-xs font-semibold ${deliveryType === 'store_pickup' ? 'border-brand-green bg-brand-green-soft text-brand-green-dark' : 'border-slate-200'}`}>
              <MapPin className="w-3.5 h-3.5 inline mr-1" /> Free Store Pickup (Hydershakote)
            </button>
          </div>

          {deliveryType === 'delivery' && (
            <div className="grid sm:grid-cols-3 gap-3">
              <input required value={address} onChange={(e) => setAddress(e.target.value)} placeholder="House / Flat / Street" className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm sm:col-span-3" />
              <input required value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm" />
              <input required value={state} onChange={(e) => setState(e.target.value)} placeholder="State" className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm" />
              <input required value={pincode} onChange={(e) => setPincode(e.target.value)} maxLength={6} placeholder="Pincode" className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm" />
            </div>
          )}

          <h2 className="font-display font-bold text-lg text-slate-900 pt-2">2. Payment Method</h2>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={() => setPaymentMethod('cod')} className={`p-3.5 rounded-2xl border text-left text-xs font-semibold ${paymentMethod === 'cod' ? 'border-brand-green bg-brand-green-soft text-brand-green-dark' : 'border-slate-200'}`}>
              Cash / UPI on Delivery (or Store Counter)
            </button>
            <button type="button" onClick={() => setPaymentMethod('razorpay')} className={`p-3.5 rounded-2xl border text-left text-xs font-semibold ${paymentMethod === 'razorpay' ? 'border-brand-blue bg-brand-blue-soft text-brand-blue' : 'border-slate-200'}`}>
              Razorpay (UPI / Cards / NetBanking)
            </button>
          </div>

          {error && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold">{error}</div>}
        </div>

        <div className="lg:col-span-5">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-display font-bold text-lg text-slate-900">Order Summary ({cart.length} items)</h2>
            <div className="space-y-2 max-h-56 overflow-y-auto text-xs">
              {cart.map((c) => (
                <div key={c.variantId} className="flex justify-between gap-2 py-1 border-b border-slate-100">
                  <span className="truncate">{c.name} ({c.variantName}) × {c.quantity}</span>
                  <span className="font-bold shrink-0">{formatINR(c.price * c.quantity)}</span>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <input value={couponCode} onChange={(e) => setCouponCode(e.target.value)} placeholder="Coupon code (e.g. VENKY10)" className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs uppercase" />
            </div>

            <div className="space-y-1.5 text-sm pt-2">
              <div className="flex justify-between text-slate-600"><span>Subtotal</span><span>{formatINR(cartSubtotal)}</span></div>
              <div className="flex justify-between text-slate-600"><span>Shipping</span><span>{shipping === 0 ? 'FREE' : formatINR(shipping)}</span></div>
              <div className="flex justify-between text-base font-extrabold text-slate-900 pt-2 border-t border-slate-200">
                <span>Estimated Total</span>
                <span>{formatINR(cartSubtotal + shipping)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || cart.length === 0}
              className="w-full py-3.5 rounded-full bg-brand-green hover:bg-brand-green-dark disabled:bg-slate-300 text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-lg"
            >
              <Lock className="w-4 h-4" /> {submitting ? 'Processing...' : 'Place Order'}
            </button>
            <p className="text-[11px] text-slate-400 flex items-center justify-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-brand-green" /> Atomic Stock Lock &amp; Server-Verified Checkout
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}
