'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Eye,
  Plus,
  Scale,
  Search,
  ShieldCheck,
  ShoppingCart,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { apiFetch, FALLBACK_LOGO, formatINR } from '@/lib/api';
import { useStore } from '@/lib/store';

export default function ComparePage() {
  const { compareIds, toggleCompare, addToCart } = useStore();
  const [allProducts, setAllProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [onlyDifferences, setOnlyDifferences] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');
  const [addedId, setAddedId] = useState<string | null>(null);

  useEffect(() => {
    apiFetch('/api/v1/catalog/products?limit=100')
      .then((res) => setAllProducts(res.products || []))
      .catch(() => setAllProducts([]))
      .finally(() => setLoading(false));
  }, []);

  const products = useMemo(
    () => allProducts.filter((p) => compareIds.includes(p.id)),
    [allProducts, compareIds],
  );

  const lowestPrice = useMemo(() => {
    if (products.length < 2) return null;
    return Math.min(...products.map((p) => Number(p.sale_price ?? p.selling_price)));
  }, [products]);

  const specKeys = useMemo(() => {
    const keys = new Set<string>();
    products.forEach((p) => {
      Object.keys(p.specifications || {}).forEach((k) => {
        if (k.trim().toLowerCase() !== 'brand') keys.add(k);
      });
    });
    return Array.from(keys);
  }, [products]);

  const nutritionKeys = useMemo(() => {
    const keys = new Set<string>();
    products.forEach((p) => {
      Object.keys(p.nutritional_info || {}).forEach((k) => keys.add(k));
    });
    return Array.from(keys);
  }, [products]);

  const quickAddList = useMemo(() => {
    const q = quickSearch.trim().toLowerCase();
    return allProducts
      .filter((p) => !compareIds.includes(p.id))
      .filter((p) =>
        !q ? true : p.name.toLowerCase().includes(q) || (p.brand_name || '').toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [allProducts, compareIds, quickSearch]);

  const clearAll = () => {
    compareIds.forEach((id) => toggleCompare(id));
  };

  const handleAddToCart = (p: any) => {
    const v = p.variants?.[0];
    if (!v) return;
    const price = Number(v.sale_price ?? v.selling_price ?? p.sale_price ?? p.selling_price);
    const mrp = Number(v.selling_price ?? p.selling_price);
    addToCart({
      productId: p.id,
      variantId: v.id,
      slug: p.slug,
      name: p.name,
      variantName: v.variant_name || v.size_label || 'Standard',
      sku: v.sku || p.sku,
      price,
      mrp,
      image: (Array.isArray(p.images) && p.images[0]) || FALLBACK_LOGO,
    });
    setAddedId(p.id);
    setTimeout(() => setAddedId(null), 1500);
  };

  const rowDiffers = (vals: string[]) => new Set(vals.map((v) => v.trim().toLowerCase())).size > 1;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
      {/* Breadcrumb & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500 flex items-center gap-2 mb-1.5">
            <Link href="/" className="hover:text-brand-green">Home</Link>
            <span>/</span>
            <span className="text-slate-900 font-semibold">Compare Products</span>
          </div>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-2.5">
              <Scale className="w-7 h-7 text-brand-blue" /> Compare Products
            </h1>
            <span className="px-3 py-1 rounded-full bg-sky-50 border border-sky-200 text-xs font-bold text-brand-blue">
              {products.length} / 4 Selected
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {products.length > 1 && (
            <button
              type="button"
              onClick={() => setOnlyDifferences((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold border transition ${
                onlyDifferences
                  ? 'bg-brand-blue text-white border-brand-blue shadow-sm'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-sky-50'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              {onlyDifferences ? 'Showing Differences Only' : 'Highlight Differences'}
            </button>
          )}
          {products.length > 0 && (
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear All
            </button>
          )}
          <Link
            href="/shop"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-brand-orange hover:bg-brand-orange-dark text-white text-xs font-bold shadow-sm transition"
          >
            Browse Shop →
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="h-64 rounded-3xl bg-slate-100 animate-pulse" />
      ) : products.length === 0 ? (
        <div className="bg-gradient-to-br from-sky-50/80 via-white to-emerald-50/70 rounded-3xl border border-slate-200 p-10 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-white border border-sky-200 shadow-sm mx-auto flex items-center justify-center">
            <Scale className="w-7 h-7 text-brand-blue" />
          </div>
          <h2 className="font-display text-xl font-extrabold text-slate-900">No products selected for comparison</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Click the scale icon on any product card in the shop, or pick products below to compare prices, nutrition, and specifications side-by-side.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto bg-white rounded-3xl border border-slate-200 shadow-sm">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/60 align-top">
                <th className="p-5 min-w-[170px] w-48 sticky left-0 bg-slate-50 z-10 border-r border-slate-200">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Product Overview</div>
                  <p className="text-[11px] font-normal text-slate-400 mt-1">Side-by-side nutrition, specs &amp; value</p>
                </th>
                {products.map((p) => {
                  const price = Number(p.sale_price ?? p.selling_price);
                  const mrp = Number(p.selling_price);
                  const discPct = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
                  const isBestPrice = lowestPrice !== null && price === lowestPrice;
                  const img = (Array.isArray(p.images) && p.images[0]) || FALLBACK_LOGO;

                  return (
                    <th key={p.id} className="p-5 min-w-[240px] max-w-[280px] align-top border-r border-slate-100 last:border-r-0">
                      <div className="relative space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          {isBestPrice ? (
                            <span className="px-2.5 py-0.5 rounded-full bg-brand-orange text-white text-[10px] font-extrabold uppercase">
                              Best Price
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold text-slate-400 uppercase">{p.brand_name}</span>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleCompare(p.id)}
                            className="p-1.5 rounded-full bg-slate-100 hover:bg-rose-50 text-slate-500 hover:text-rose-600 transition"
                            title="Remove from comparison"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <Link href={`/product/${p.slug}`} className="block aspect-[4/3] rounded-2xl bg-slate-50 border border-slate-100 p-3 hover:border-brand-green transition">
                          <img src={img} alt={p.name} className="w-full h-full object-contain" />
                        </Link>

                        <Link href={`/product/${p.slug}`} className="block font-display font-bold text-sm text-slate-900 hover:text-brand-green line-clamp-2 leading-snug">
                          {p.name}
                        </Link>

                        <div className="flex items-baseline gap-2 flex-wrap">
                          <span className="text-lg font-extrabold text-slate-900 tabular-nums">{formatINR(price)}</span>
                          {mrp > price && (
                            <>
                              <span className="text-xs text-slate-400 line-through tabular-nums">{formatINR(mrp)}</span>
                              <span className="px-2 py-0.5 rounded-full bg-orange-50 text-brand-orange-dark text-[10px] font-bold">
                                {discPct}% OFF
                              </span>
                            </>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleAddToCart(p)}
                          className="w-full py-2.5 rounded-full bg-brand-green hover:bg-brand-green-dark text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-sm transition"
                        >
                          {addedId === p.id ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" /> Added to Cart
                            </>
                          ) : (
                            <>
                              <ShoppingCart className="w-3.5 h-3.5" /> Add to Cart
                            </>
                          )}
                        </button>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {[
                {
                  label: 'Brand',
                  values: products.map((p) => p.brand_name || "Dr. Venky's"),
                },
                {
                  label: 'Pet Type',
                  values: products.map((p) => (p.pet_type || 'all').toUpperCase()),
                },
                {
                  label: 'Vet Recommended',
                  values: products.map((p) => (p.is_vet_recommended ? 'Yes — Vet Curated' : 'Standard Nutrition')),
                  render: (p: any) =>
                    p.is_vet_recommended ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-brand-green-dark text-xs font-bold">
                        <ShieldCheck className="w-3.5 h-3.5" /> Vet Recommended
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">Standard</span>
                    ),
                },
                {
                  label: 'Customer Rating',
                  values: products.map((p) => Number(p.rating_avg || 4.8).toFixed(1)),
                  render: (p: any) => (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> {Number(p.rating_avg || 4.8).toFixed(1)} / 5
                    </span>
                  ),
                },
                {
                  label: 'Pack Sizes',
                  values: products.map((p) =>
                    (p.variants || []).map((v: any) => v.size_label || v.variant_name).join(', ') || 'Standard',
                  ),
                },
                ...specKeys.map((k) => ({
                  key: `spec-${k}`,
                  label: k,
                  values: products.map((p) => String(p.specifications?.[k] ?? '—')),
                })),
                ...nutritionKeys.map((k) => ({
                  key: `nutr-${k}`,
                  label: `Nutrition: ${k}`,
                  values: products.map((p) => String(p.nutritional_info?.[k] ?? '—')),
                })),
                {
                  label: 'Ingredients',
                  values: products.map((p) => p.ingredients || 'See packaging'),
                },
                {
                  label: 'Feeding Guide',
                  values: products.map((p) => p.feeding_guide || 'Follow pack instructions or vet advice'),
                },
              ]
                .filter((row) => !onlyDifferences || rowDiffers(row.values))
                .map((row: any, rowIdx) => {
                  const differs = products.length > 1 && rowDiffers(row.values);
                  return (
                    <tr key={row.key || `row-${rowIdx}-${row.label}`} className={differs && onlyDifferences ? 'bg-sky-50/40' : 'hover:bg-slate-50/70'}>
                      <td className="p-4 font-semibold text-slate-700 text-xs sticky left-0 bg-white border-r border-slate-200">
                        {row.label}
                      </td>
                      {products.map((p, idx) => (
                        <td key={p.id} className="p-4 text-xs text-slate-700 leading-relaxed border-r border-slate-100 last:border-r-0">
                          {row.render ? row.render(p) : row.values[idx]}
                        </td>
                      ))}
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      )}

      {/* Quick-Add Product Picker (when < 4 products selected) */}
      {compareIds.length < 4 && allProducts.length > 0 && (
        <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-extrabold text-slate-900">
                Add Products to Compare ({4 - compareIds.length} slot{4 - compareIds.length === 1 ? '' : 's'} left)
              </h2>
              <p className="text-xs text-slate-500">Quickly add another food, treat, or veterinary diet to compare side-by-side.</p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Filter by product or brand..."
                className="w-full pl-9 pr-3 py-2 rounded-full border border-slate-200 bg-slate-50 text-xs focus:bg-white focus:border-brand-blue focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {quickAddList.map((p) => (
              <div key={p.id} className="flex items-center gap-3 p-3 rounded-2xl border border-slate-200 hover:border-brand-blue transition bg-slate-50/50">
                <img
                  src={(Array.isArray(p.images) && p.images[0]) || FALLBACK_LOGO}
                  alt={p.name}
                  className="w-12 h-12 rounded-xl object-contain bg-white border border-slate-100 p-1 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-900 truncate">{p.name}</div>
                  <div className="text-[11px] text-slate-500">
                    {p.brand_name} • <span className="font-bold text-brand-green">{formatINR(p.sale_price ?? p.selling_price)}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleCompare(p.id)}
                  className="px-3 py-1.5 rounded-full bg-brand-blue hover:bg-brand-blue-dark text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition"
                >
                  <Plus className="w-3.5 h-3.5" /> Compare
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
