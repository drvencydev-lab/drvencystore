'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';

export default function BrandsPage() {
  const [brands, setBrands] = useState<any[]>([]);

  useEffect(() => {
    apiFetch('/api/v1/catalog/brands').then((r) => setBrands(r.brands || [])).catch(() => {});
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 mb-2">Trusted Pet Care Brands</h1>
      <p className="text-sm text-slate-500 mb-6">100% authentic, authorised distributor stock stored in climate-controlled shelves.</p>
      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-4">
        {brands.map((b) => (
          <Link
            key={b.id}
            href={`/shop?brand=${b.slug}`}
            className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col items-center justify-center gap-2 hover:border-brand-green hover:shadow-md transition"
          >
            {b.logo_url && <img src={b.logo_url} alt={b.name} className="h-14 w-full object-contain" />}
            <span className="text-xs font-bold text-slate-800 text-center">{b.name}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
