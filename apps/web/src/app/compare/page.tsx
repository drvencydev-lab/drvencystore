'use client';

import React, { useEffect, useState } from 'react';
import { apiFetch, formatINR } from '@/lib/api';
import { useStore } from '@/lib/store';

export default function ComparePage() {
  const { compareIds, toggleCompare } = useStore();
  const [products, setProducts] = useState<any[]>([]);

  useEffect(() => {
    apiFetch('/api/v1/catalog/products?limit=100')
      .then((res) => setProducts((res.products || []).filter((p: any) => compareIds.includes(p.id))))
      .catch(() => setProducts([]));
  }, [compareIds]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 mb-6">Compare Products</h1>
      {products.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center text-slate-500 text-sm">
          Select up to 4 products using the scale icon to compare prices, ingredients, and specifications side-by-side.
        </div>
      ) : (
        <div className="overflow-x-auto bg-white rounded-3xl border border-slate-200">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="p-4 text-slate-500 font-semibold">Feature</th>
                {products.map((p) => (
                  <th key={p.id} className="p-4 min-w-[200px]">
                    <div className="font-display font-bold text-slate-900">{p.name}</div>
                    <button onClick={() => toggleCompare(p.id)} className="text-xs text-rose-600 mt-1">Remove</button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="p-4 font-semibold text-slate-600">Price</td>
                {products.map((p) => <td key={p.id} className="p-4 font-bold text-brand-green">{formatINR(p.sale_price ?? p.selling_price)}</td>)}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-600">Brand</td>
                {products.map((p) => <td key={p.id} className="p-4">{p.brand_name}</td>)}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-600">Pet Type</td>
                {products.map((p) => <td key={p.id} className="p-4 uppercase">{p.pet_type}</td>)}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-600">Vet Recommended</td>
                {products.map((p) => <td key={p.id} className="p-4">{p.is_vet_recommended ? 'Yes' : 'Standard'}</td>)}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-600">Ingredients</td>
                {products.map((p) => <td key={p.id} className="p-4 text-xs text-slate-600">{p.ingredients}</td>)}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
