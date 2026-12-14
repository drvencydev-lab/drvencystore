'use client';

import React, { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useStore } from '@/lib/store';
import { ProductCard } from '@/components/ProductCard';

export default function WishlistPage() {
  const { wishlist } = useStore();
  const [products, setProducts] = useState<any[]>([]);

  useEffect(() => {
    apiFetch('/api/v1/catalog/products?limit=100')
      .then((res) => setProducts((res.products || []).filter((p: any) => wishlist.includes(p.id))))
      .catch(() => setProducts([]));
  }, [wishlist]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 mb-6">Your Wishlist ({products.length})</h1>
      {products.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center text-slate-500 text-sm">
          Tap the heart icon on any product to save it here for quick reordering.
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {products.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      )}
    </div>
  );
}
