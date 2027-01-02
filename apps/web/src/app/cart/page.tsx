'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, MessageCircle, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { apiFetch, formatINR } from '@/lib/api';
import { useStore } from '@/lib/store';

export default function CartPage() {
  const { cart, cartSubtotal, updateCartQty, removeFromCart, clearCart, session } = useStore();
  const freeShippingThreshold = 999;
  const shipping = cartSubtotal >= freeShippingThreshold || cartSubtotal === 0 ? 0 : 49;
  const [waName, setWaName] = useState(session?.user?.fullName || '');
  const [waPhone, setWaPhone] = useState('');
  const [waLoading, setWaLoading] = useState(false);
  const [waDone, setWaDone] = useState('');

  const handleWhatsAppOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cart.length || !waName.trim() || !waPhone.trim()) return;
    setWaLoading(true);
    try {
      const res = await apiFetch('/api/v1/orders/checkout', {
        method: 'POST',
        body: JSON.stringify({
          idempotencyKey: `wa-${Date.now()}`,
          source: 'whatsapp',
          customerName: waName.trim(),
          customerPhone: waPhone.trim(),
          deliveryType: 'delivery',
          pincode: '500091',
          paymentMethod: 'cod',
          items: cart.map((c) => ({ variantId: c.variantId, sku: c.sku, quantity: c.quantity })),
        }),
      });
      const lines = cart.map((c) => `• ${c.name} (${c.variantName}) x${c.quantity} = ${formatINR(c.price * c.quantity)}`).join('\n');
      const text = `Hello Dr. Venky's Pet Store!\nOrder #: ${res.order.order_number}\nCustomer: ${waName} (${waPhone})\n\nItems:\n${lines}\n\nTotal: ${formatINR(res.order.total_amount)}\nPlease confirm my order.`;
      clearCart();
      setWaDone(res.order.order_number);
      window.open(`https://wa.me/917386090707?text=${encodeURIComponent(text)}`, '_blank');
    } catch {}
    setWaLoading(false);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 mb-6">Your Shopping Cart</h1>

      {cart.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4">
          <ShoppingBag className="w-12 h-12 text-slate-300 mx-auto" />
          <p className="font-display font-bold text-lg text-slate-900">Your cart is empty</p>
          <p className="text-sm text-slate-500">Explore dog food, cat food, bird supplies &amp; veterinary diets.</p>
          <Link href="/shop" className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-brand-green text-white font-bold text-sm">
            Start Shopping <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-3">
            {cart.map((item) => (
              <div key={item.variantId} className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center gap-4">
                <img src={item.image} alt={item.name} className="w-20 h-20 object-contain rounded-xl bg-slate-50 p-1" />
                <div className="flex-1 min-w-0">
                  <Link href={`/product/${item.slug}`} className="font-display font-bold text-sm text-slate-900 hover:text-brand-green line-clamp-1">
                    {item.name}
                  </Link>
                  <div className="text-xs text-slate-500 mt-0.5">{item.variantName} • SKU: {item.sku}</div>
                  <div className="text-sm font-bold text-slate-900 mt-1 tabular-nums">{formatINR(item.price)}</div>
                </div>
                <div className="flex items-center border border-slate-200 rounded-xl bg-slate-50">
                  <button onClick={() => updateCartQty(item.variantId, item.quantity - 1)} className="p-2"><Minus className="w-3.5 h-3.5" /></button>
                  <span className="px-2.5 text-xs font-bold tabular-nums">{item.quantity}</span>
                  <button onClick={() => updateCartQty(item.variantId, item.quantity + 1)} className="p-2"><Plus className="w-3.5 h-3.5" /></button>
                </div>
                <button onClick={() => removeFromCart(item.variantId)} className="p-2 text-slate-400 hover:text-rose-600">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="lg:col-span-4">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 sticky top-24">
              <h2 className="font-display font-bold text-lg text-slate-900">Order Summary</h2>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-semibold text-slate-900 tabular-nums">{formatINR(cartSubtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Shipping</span>
                  <span className={`font-semibold tabular-nums ${shipping === 0 ? 'text-emerald-700' : 'text-slate-900'}`}>
                    {shipping === 0 ? 'FREE' : formatINR(shipping)}
                  </span>
                </div>
                {cartSubtotal < freeShippingThreshold && (
                  <p className="text-xs text-brand-orange bg-brand-orange-soft px-3 py-2 rounded-xl">
                    Add {formatINR(freeShippingThreshold - cartSubtotal)} more for FREE Pan-India shipping!
                  </p>
                )}
                <div className="border-t border-slate-200 pt-3 flex justify-between text-base font-extrabold text-slate-900">
                  <span>Total</span>
                  <span className="tabular-nums">{formatINR(cartSubtotal + shipping)}</span>
                </div>
              </div>

              <Link
                href="/checkout"
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-brand-green hover:bg-brand-green-dark text-white font-bold text-sm shadow-lg shadow-brand-green/25 transition"
              >
                Proceed to Checkout <ArrowRight className="w-4 h-4" />
              </Link>

              {/* Direct WhatsApp Order (No Business API required) */}
              <form onSubmit={handleWhatsAppOrder} className="pt-3 border-t border-slate-200 space-y-2">
                <div className="text-xs font-bold text-slate-700">Or Order Directly via WhatsApp</div>
                <div className="grid grid-cols-2 gap-2">
                  <input required value={waName} onChange={(e) => setWaName(e.target.value)} placeholder="Your Name" className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
                  <input required value={waPhone} onChange={(e) => setWaPhone(e.target.value)} placeholder="Phone (+91...)" className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
                </div>
                <button
                  type="submit"
                  disabled={waLoading}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#25D366] hover:bg-emerald-600 text-white font-bold text-xs shadow-sm transition"
                >
                  <MessageCircle className="w-4 h-4" /> {waLoading ? 'Creating Order...' : 'Send Order on WhatsApp'}
                </button>
                {waDone && <p className="text-[11px] text-emerald-700 font-semibold">Order {waDone} saved &amp; opened in WhatsApp!</p>}
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
