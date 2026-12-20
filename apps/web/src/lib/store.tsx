'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch, trackEvent } from './api';

export interface CartItem {
  productId: string;
  variantId: string;
  slug: string;
  name: string;
  variantName: string;
  sku: string;
  price: number;
  mrp: number;
  image: string;
  quantity: number;
}

export interface AuthSession {
  token: string;
  user: {
    sub: string;
    email: string;
    fullName: string;
    roles: string[];
    maxDiscountPercent: number;
  };
}

interface StoreContextType {
  cart: CartItem[];
  wishlist: string[];
  compareIds: string[];
  recentlyViewed: string[];
  session: AuthSession | null;
  pincode: string;
  setPincode: (pin: string) => void;
  addToCart: (item: Omit<CartItem, 'quantity'>, qty?: number) => void;
  updateCartQty: (variantId: string, qty: number) => void;
  removeFromCart: (variantId: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => void;
  toggleCompare: (productId: string) => void;
  recordView: (slug: string) => void;
  setSession: (s: AuthSession | null) => void;
  cartCount: number;
  cartSubtotal: number;
}

const StoreContext = createContext<StoreContextType | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<string[]>([]);
  const [session, setSessionState] = useState<AuthSession | null>(null);
  const [pincode, setPincodeState] = useState<string>('500091');

  useEffect(() => {
    try {
      const c = localStorage.getItem('dv_cart');
      const w = localStorage.getItem('dv_wishlist');
      const cmp = localStorage.getItem('dv_compare');
      const rv = localStorage.getItem('dv_recent');
      const auth = localStorage.getItem('dv_auth');
      const pin = localStorage.getItem('dv_pincode');
      if (c) setCart(JSON.parse(c));
      if (w) setWishlist(JSON.parse(w));
      if (cmp) setCompareIds(JSON.parse(cmp));
      if (rv) setRecentlyViewed(JSON.parse(rv));
      if (auth) {
        const parsed: AuthSession = JSON.parse(auth);
        setSessionState(parsed);
        if (parsed?.token) {
          apiFetch('/api/v1/auth/me', { token: parsed.token })
            .then((res) => {
              if (res?.user) {
                const refreshed = { token: parsed.token, user: res.user };
                setSessionState(refreshed);
                persist('dv_auth', refreshed);
              }
            })
            .catch(() => {
              setSessionState(null);
              localStorage.removeItem('dv_auth');
            });
        }
      }
      if (pin) setPincodeState(pin);
    } catch {}

    const onExpired = () => {
      setSessionState(null);
    };
    window.addEventListener('dv_auth_expired', onExpired);
    return () => window.removeEventListener('dv_auth_expired', onExpired);
  }, []);

  const setPincode = (pin: string) => {
    const clean = pin.replace(/\D/g, '').slice(0, 6) || '500091';
    setPincodeState(clean);
    try {
      localStorage.setItem('dv_pincode', clean);
    } catch {}
  };

  const persist = (key: string, val: any) => {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {}
  };

  const addToCart = (item: Omit<CartItem, 'quantity'>, qty = 1) => {
    setCart((prev) => {
      const idx = prev.findIndex((x) => x.variantId === item.variantId);
      const next =
        idx >= 0
          ? prev.map((x, i) => (i === idx ? { ...x, quantity: x.quantity + qty } : x))
          : [...prev, { ...item, quantity: qty }];
      persist('dv_cart', next);
      return next;
    });
    trackEvent('add_to_cart', { currency: 'INR', value: item.price * qty, items: [{ item_id: item.sku, item_name: item.name, price: item.price, quantity: qty }] });
  };

  const updateCartQty = (variantId: string, qty: number) => {
    setCart((prev) => {
      const next = qty <= 0 ? prev.filter((x) => x.variantId !== variantId) : prev.map((x) => (x.variantId === variantId ? { ...x, quantity: qty } : x));
      persist('dv_cart', next);
      return next;
    });
  };

  const removeFromCart = (variantId: string) => {
    setCart((prev) => {
      const item = prev.find((x) => x.variantId === variantId);
      if (item) trackEvent('remove_from_cart', { item_id: item.sku, item_name: item.name });
      const next = prev.filter((x) => x.variantId !== variantId);
      persist('dv_cart', next);
      return next;
    });
  };

  const clearCart = () => {
    setCart([]);
    persist('dv_cart', []);
  };

  const toggleWishlist = (productId: string) => {
    setWishlist((prev) => {
      const next = prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId];
      persist('dv_wishlist', next);
      trackEvent('add_to_wishlist', { product_id: productId });
      return next;
    });
  };

  const toggleCompare = (productId: string) => {
    setCompareIds((prev) => {
      const next = prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev.slice(-3), productId];
      persist('dv_compare', next);
      return next;
    });
  };

  const recordView = (slug: string) => {
    setRecentlyViewed((prev) => {
      const next = [slug, ...prev.filter((s) => s !== slug)].slice(0, 8);
      persist('dv_recent', next);
      return next;
    });
  };

  const setSession = (s: AuthSession | null) => {
    setSessionState(s);
    if (s) persist('dv_auth', s);
    else localStorage.removeItem('dv_auth');
  };

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const cartSubtotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);

  return (
    <StoreContext.Provider
      value={{
        cart,
        wishlist,
        compareIds,
        recentlyViewed,
        session,
        pincode,
        setPincode,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        toggleWishlist,
        toggleCompare,
        recordView,
        setSession,
        cartCount,
        cartSubtotal,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
