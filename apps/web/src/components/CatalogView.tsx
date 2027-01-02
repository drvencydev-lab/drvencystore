'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Filter, Search } from 'lucide-react';
import { apiFetch, trackEvent } from '@/lib/api';
import { ProductCard } from './ProductCard';

interface CatalogViewProps {
  title: string;
  subtitle?: string;
  defaultPetType?: string;
  defaultCategory?: string;
  menuType?: 'veterinary_diets' | 'pharmacy';
  offersOnly?: boolean;
  vetOnly?: boolean;
}

export function CatalogView({
  title,
  subtitle,
  defaultPetType = 'all',
  defaultCategory = '',
  menuType,
  offersOnly = false,
  vetOnly = false,
}: CatalogViewProps) {
  const searchParams = useSearchParams();
  const [products, setProducts] = useState<any[]>([]);
  const [brands, setBrands] = useState<any[]>([]);
  const [taxonomy, setTaxonomy] = useState<any>(null);

  const initialSpecies = searchParams.get('species');
  const [petType, setPetType] = useState(
    initialSpecies === 'Dogs' ? 'dog' : initialSpecies === 'Cats' ? 'cat' : defaultPetType,
  );
  const [subcategoryCode, setSubcategoryCode] = useState(
    searchParams.get('sub') || (defaultCategory.startsWith('DOG-') || defaultCategory.startsWith('CAT-') ? defaultCategory : ''),
  );
  const [leafId, setLeafId] = useState(searchParams.get('leaf') || '');
  const [collectionSlug, setCollectionSlug] = useState(searchParams.get('collection') || '');
  const [category, setCategory] = useState(
    defaultCategory && !defaultCategory.startsWith('DOG-') && !defaultCategory.startsWith('CAT-') ? defaultCategory : '',
  );
  const [lifeStage, setLifeStage] = useState('');
  const [foodFormat, setFoodFormat] = useState('');
  const [brand, setBrand] = useState(searchParams.get('brand') || '');
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [sort, setSort] = useState('featured');
  const [loading, setLoading] = useState(true);

  // Sync URL query params when navigating between dropdown items
  useEffect(() => {
    const sp = searchParams.get('species');
    if (sp === 'Dogs') setPetType('dog');
    else if (sp === 'Cats') setPetType('cat');
    else if (defaultPetType) setPetType(defaultPetType);

    const subParam = searchParams.get('sub');
    if (subParam !== null) {
      setSubcategoryCode(subParam);
      setLeafId('');
    }
    const leafParam = searchParams.get('leaf');
    if (leafParam !== null) setLeafId(leafParam);

    const colParam = searchParams.get('collection');
    if (colParam !== null) setCollectionSlug(colParam);

    const qParam = searchParams.get('search');
    if (qParam !== null) setSearch(qParam);
  }, [searchParams, defaultPetType]);

  useEffect(() => {
    Promise.all([
      apiFetch('/api/v1/catalog/brands').catch(() => ({ brands: [] })),
      apiFetch('/api/v1/catalog/taxonomy').catch(() => null),
    ]).then(([b, t]) => {
      setBrands(b.brands || []);
      setTaxonomy(t);
    });
  }, []);

  const activeRoot = useMemo(() => {
    if (!taxonomy?.tree) return null;
    if (petType === 'dog') return taxonomy.tree.find((r: any) => r.code === 'DOG');
    if (petType === 'cat') return taxonomy.tree.find((r: any) => r.code === 'CAT');
    return null;
  }, [taxonomy, petType]);

  const activeSubcategory = useMemo(() => {
    if (!activeRoot || !subcategoryCode) return null;
    return (activeRoot.subcategories || []).find((s: any) => s.code === subcategoryCode) || null;
  }, [activeRoot, subcategoryCode]);

  const activeCollections = useMemo(() => {
    if (menuType === 'veterinary_diets') return taxonomy?.veterinaryDiets || [];
    if (menuType === 'pharmacy') return taxonomy?.pharmacy || [];
    return [];
  }, [taxonomy, menuType]);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (petType && petType !== 'all') {
      params.set('petType', petType);
      if (petType === 'dog') params.set('species', 'Dogs');
      if (petType === 'cat') params.set('species', 'Cats');
    }
    if (menuType) params.set('menuType', menuType);
    if (collectionSlug) params.set('collectionSlug', collectionSlug);
    if (subcategoryCode) params.set('subcategoryCode', subcategoryCode);
    if (leafId) params.set('leafId', leafId);
    if (category) params.set('category', category);
    if (lifeStage) params.set('lifeStage', lifeStage);
    if (foodFormat) params.set('foodFormat', foodFormat);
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
  }, [petType, menuType, collectionSlug, subcategoryCode, leafId, category, lifeStage, foodFormat, brand, search, sort, offersOnly, vetOnly]);

  const resetAll = () => {
    setPetType(defaultPetType);
    setSubcategoryCode('');
    setLeafId('');
    setCollectionSlug('');
    setCategory('');
    setLifeStage('');
    setFoodFormat('');
    setBrand('');
    setSearch('');
    setSort('featured');
  };

  const sidebarCategories = useMemo(() => {
    const roots = taxonomy?.tree || [];
    const targetRoots = activeRoot ? [activeRoot] : roots;
    return targetRoots.flatMap((r: any) =>
      (r.subcategories || []).map((s: any) => ({
        code: s.code,
        label: activeRoot ? s.name : `${r.name} — ${s.name}`,
      })),
    );
  }, [taxonomy, activeRoot]);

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
              placeholder="Search product, SKU, barcode..."
              className="w-64 sm:w-72 pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-green"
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

      {/* Combined Menu Collection Pills (14 Veterinary Diets or 15 Pharmacy Groups) */}
      {activeCollections.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
          <div className="text-xs font-bold uppercase text-slate-500">
            {menuType === 'veterinary_diets' ? 'Browse by Health Condition (14 Collections)' : 'Browse by Medicine Group (15 Collections)'}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCollectionSlug('')}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                !collectionSlug ? 'bg-brand-green text-white border-brand-green' : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-brand-green'
              }`}
            >
              All {menuType === 'veterinary_diets' ? 'Vet Diets' : 'Pharmacy'}
            </button>
            {activeCollections.map((c: any) => (
              <button
                key={c.slug}
                type="button"
                onClick={() => setCollectionSlug(c.slug)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                  collectionSlug === c.slug
                    ? 'bg-brand-green text-white border-brand-green'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-brand-green'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Species Subcategory Strip (Dogs 11 groups / Cats 13 groups) */}
      {!menuType && activeRoot?.subcategories?.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
          <div className="text-xs font-bold uppercase text-slate-500">
            {activeRoot.name} Categories ({activeRoot.subcategories.length} Groups)
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => { setSubcategoryCode(''); setLeafId(''); }}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                !subcategoryCode ? 'bg-brand-green text-white border-brand-green' : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-brand-green'
              }`}
            >
              All {activeRoot.name}
            </button>
            {activeRoot.subcategories.map((s: any) => (
              <button
                key={s.code}
                type="button"
                onClick={() => { setSubcategoryCode(s.code); setLeafId(''); }}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                  subcategoryCode === s.code
                    ? 'bg-brand-green text-white border-brand-green'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-brand-green'
                }`}
              >
                {s.name}
              </button>
            ))}
          </div>
          {activeSubcategory?.leaves?.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setLeafId('')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                  !leafId ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                All {activeSubcategory.name}
              </button>
              {activeSubcategory.leaves.map((l: any) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => setLeafId(l.code)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                    leafId === l.code ? 'bg-brand-blue text-white border-brand-blue' : 'bg-white text-slate-600 border-slate-200 hover:border-brand-blue'
                  }`}
                >
                  {l.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Filters Sidebar */}
        <aside className="lg:col-span-3 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-display font-bold text-sm text-slate-900">
                <Filter className="w-4 h-4 text-brand-green" /> Filters
              </div>
              <button type="button" onClick={resetAll} className="text-[11px] font-bold text-brand-blue hover:underline">
                Reset
              </button>
            </div>

            <div>
              <label className="text-xs font-bold uppercase text-slate-500 block mb-2">Species</label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  ['all', 'All'],
                  ['dog', 'Dogs'],
                  ['cat', 'Cats'],
                ].map(([val, lbl]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => { setPetType(val); setSubcategoryCode(''); setLeafId(''); }}
                    className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                      petType === val ? 'bg-brand-green text-white border-brand-green' : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {!menuType && sidebarCategories.length > 0 && (
              <div>
                <label className="text-xs font-bold uppercase text-slate-500 block mb-2">Category</label>
                <select
                  value={subcategoryCode}
                  onChange={(e) => {
                    setSubcategoryCode(e.target.value);
                    setLeafId('');
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50"
                >
                  <option value="">All Categories</option>
                  {sidebarCategories.map((c: any) => (
                    <option key={c.code} value={c.code}>{c.label}</option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="text-xs font-bold uppercase text-slate-500 block mb-2">Life Stage</label>
              <select
                value={lifeStage}
                onChange={(e) => setLifeStage(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50"
              >
                <option value="">All Life Stages</option>
                <option value="Puppy / Kitten">Puppy / Kitten</option>
                <option value="Adult">Adult</option>
                <option value="Senior">Senior</option>
                <option value="All Stages">All Stages</option>
              </select>
            </div>

            {menuType !== 'pharmacy' && (
              <div>
                <label className="text-xs font-bold uppercase text-slate-500 block mb-2">Food Format</label>
                <select
                  value={foodFormat}
                  onChange={(e) => setFoodFormat(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50"
                >
                  <option value="">All Formats</option>
                  <option value="Dry">Dry</option>
                  <option value="Wet">Wet</option>
                  <option value="Semi-Moist">Semi-Moist</option>
                  <option value="Fresh">Fresh</option>
                  <option value="Freeze-Dried">Freeze-Dried</option>
                </select>
              </div>
            )}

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
              <p className="text-sm text-slate-500 mt-1">Try clearing filters or selecting another subcategory / condition.</p>
              <button
                type="button"
                onClick={resetAll}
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
