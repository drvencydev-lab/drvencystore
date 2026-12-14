'use client';

import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Filter, Search } from 'lucide-react';
import { apiFetch, trackEvent } from '@/lib/api';
import { ProductCard } from './ProductCard';

interface CatalogViewProps {
  title: string;
  subtitle?: string;
  defaultPetType?: string;
  defaultCategory?: string;
  offersOnly?: boolean;
  vetOnly?: boolean;
}

export function CatalogView({
  title,
  subtitle,
  defaultPetType = 'all',
  defaultCategory = '',
  offersOnly = false,
  vetOnly = false,
}: CatalogViewProps) {
  const searchParams = useSearchParams();
  const [products, setProducts] = useState<any[]>([]);
  const [brands, setBrands] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [petType, setPetType] = useState(defaultPetType);
  const [category, setCategory] = useState(defaultCategory);
  const [brand, setBrand] = useState(searchParams.get('brand') || '');
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [sort, setSort] = useState('featured');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch('/api/v1/catalog/brands').catch(() => ({ brands: [] })),
      apiFetch('/api/v1/catalog/categories').catch(() => ({ categories: [] })),
    ]).then(([b, c]) => {
      setBrands(b.brands || []);
      setCategories(c.categories || []);
    });
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (petType && petType !== 'all') params.set('petType', petType);
    if (category) params.set('category', category);
    if (brand) params.set('brand', brand);
    if (search.trim()) {
      params.set('search', search.trim());
      trackEvent('search', { search_term: search.trim() });
    }
    if (offersOnly) params.set('offersOnly', 'true');
    if (vetOnly) params.set('vetRecommended', 'true');
    params.set('sort', sort);
    params.set('limit', '60');

    apiFetch(`/api/v1/catalog/products?${params.toString()}`)
      .then((res) => setProducts(res.products || []))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, [petType, category, brand, search, sort, offersOnly, vetOnly]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">{title}</h1>
          {subtitle && <p className="text-sm text-slate-500 mt-1">{subtitle}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by product or SKU..."
              className="pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-green"
            />
          </div>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="newest">Newest Arrivals</option>
          </select>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Filters Sidebar */}
        <aside className="lg:col-span-3 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
            <div className="flex items-center gap-2 font-display font-bold text-sm text-slate-900">
              <Filter className="w-4 h-4 text-brand-green" /> Filters
            </div>

            <div>
              <label className="text-xs font-bold uppercase text-slate-500 block mb-2">Pet Type</label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  ['all', 'All'],
                  ['dog', 'Dogs'],
                  ['cat', 'Cats'],
                  ['bird', 'Birds'],
                ].map(([val, lbl]) => (
                  <button
                    key={val}
                    onClick={() => setPetType(val)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                      petType === val ? 'bg-brand-green text-white border-brand-green' : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold uppercase text-slate-500 block mb-2">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50"
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>{c.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-bold uppercase text-slate-500 block mb-2">Brand</label>
              <select
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50"
              >
                <option value="">All Brands</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.slug}>{b.name}</option>
                ))}
              </select>
            </div>
          </div>
        </aside>

        {/* Products Grid */}
        <div className="lg:col-span-9">
          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="h-80 rounded-2xl bg-slate-200/70 animate-pulse" />)}
            </div>
          ) : products.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center">
              <p className="font-display font-bold text-lg text-slate-900">No matching products found</p>
              <p className="text-sm text-slate-500 mt-1">Try clearing filters or searching another keyword.</p>
              <button
                onClick={() => { setPetType('all'); setCategory(''); setBrand(''); setSearch(''); }}
                className="mt-4 px-5 py-2 rounded-full bg-brand-green text-white text-xs font-semibold"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {products.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
