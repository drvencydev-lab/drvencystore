'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, MapPin, ShieldCheck, ShoppingCart, Star, Truck } from 'lucide-react';
import { apiFetch, formatINR, trackEvent } from '@/lib/api';
import { useStore } from '@/lib/store';
import { ProductCard } from '@/components/ProductCard';

export default function ProductDetailPage() {
  const params = useParams<{ slug: string }>();
  const { addToCart, recordView } = useStore();
  const [data, setData] = useState<any>(null);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [activeTab, setActiveTab] = useState<'specs' | 'ingredients' | 'nutrition' | 'feeding'>('specs');
  const [pincode, setPincode] = useState('500091');
  const [pinResult, setPinResult] = useState<any>(null);

  useEffect(() => {
    if (!params?.slug) return;
    recordView(params.slug);
    apiFetch(`/api/v1/catalog/products/${params.slug}`)
      .then((res) => {
        setData(res);
        trackEvent('view_item', {
          currency: 'INR',
          value: Number(res.product.sale_price ?? res.product.selling_price),
          items: [{ item_id: res.product.sku, item_name: res.product.name }],
        });
      })
      .catch(() => setData(null));
  }, [params?.slug]);

  const checkPin = async () => {
    try {
      const res = await apiFetch(`/api/v1/orders/check-pincode/${pincode}`);
      setPinResult(res);
    } catch (e: any) {
      setPinResult({ error: e.message });
    }
  };

  if (!data?.product) {
    return <div className="max-w-7xl mx-auto px-4 py-16 text-center text-slate-500">Loading product details...</div>;
  }

  const { product, related = [] } = data;
  const variants = product.variants || [];
  const activeVariant = variants[selectedIdx] || null;
  const price = Number(activeVariant?.sale_price ?? activeVariant?.selling_price ?? product.sale_price ?? product.selling_price);
  const mrp = Number(activeVariant?.selling_price ?? product.selling_price);
  const stock = Number(activeVariant ? activeVariant.stock_on_hand - activeVariant.stock_reserved : 10);
  const images: string[] = Array.isArray(product.images) && product.images.length ? product.images : ['https://drvenkys.b-cdn.net/uploads/products/1794985042107_354062.webp'];

  const productSchema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    sku: activeVariant?.sku || product.sku,
    image: images,
    description: product.short_description || product.description,
    brand: { '@type': 'Brand', name: product.brand_name || "Dr. Venky's" },
    offers: {
      '@type': 'Offer',
      priceCurrency: 'INR',
      price: price.toFixed(2),
      availability: stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }} />

      {/* Breadcrumb */}
      <div className="text-xs text-slate-500 flex items-center gap-2">
        <Link href="/" className="hover:text-brand-green">Home</Link>
        <span>/</span>
        <Link href="/shop" className="hover:text-brand-green">Shop</Link>
        <span>/</span>
        <span className="text-slate-900 font-semibold truncate">{product.name}</span>
      </div>

      {/* Main Product Grid */}
      <div className="grid lg:grid-cols-12 gap-8 bg-white rounded-3xl border border-slate-200 p-6 md:p-8">
        <div className="lg:col-span-5 space-y-3">
          <div className="aspect-square rounded-2xl bg-slate-50 p-6 flex items-center justify-center border border-slate-100">
            <img src={images[activeImgIdx % images.length]} alt={product.name} className="w-full h-full object-contain" />
          </div>
          {images.length > 1 && (
            <div className="grid grid-cols-4 gap-2">
              {images.slice(0, 4).map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveImgIdx(i)}
                  className={`aspect-square rounded-xl bg-slate-50 border p-2 transition ${
                    i === activeImgIdx % images.length ? 'border-brand-green ring-2 ring-brand-green/20' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <img src={img} alt="" className="w-full h-full object-contain" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-brand-blue-soft text-brand-blue text-xs font-bold">
              {product.brand_name || "Dr. Venky's"}
            </span>
            {product.is_vet_recommended && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-brand-green-soft text-brand-green-dark text-xs font-bold">
                <ShieldCheck className="w-3.5 h-3.5" /> Vet-Recommended
              </span>
            )}
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 ml-auto">
              <Star className="w-4 h-4 fill-amber-400" /> {Number(product.rating_avg || 4.8).toFixed(1)}
            </span>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">{product.name}</h1>
          <p className="text-sm text-slate-600 leading-relaxed">{product.description}</p>

          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-extrabold text-slate-900 tabular-nums">{formatINR(price)}</span>
            {mrp > price && <span className="text-base text-slate-400 line-through tabular-nums">{formatINR(mrp)}</span>}
            <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${stock > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
              {stock > 0 ? `In Stock (${stock} units)` : 'Out of Stock'}
            </span>
          </div>

          {variants.length > 0 && (
            <div>
              <div className="text-xs font-bold uppercase text-slate-500 mb-2">Select Pack / Variant</div>
              <div className="flex flex-wrap gap-2">
                {variants.map((v: any, idx: number) => (
                  <button
                    key={v.id}
                    onClick={() => setSelectedIdx(idx)}
                    className={`px-4 py-2 rounded-xl border text-xs font-semibold transition ${
                      idx === selectedIdx
                        ? 'bg-brand-green-soft border-brand-green text-brand-green-dark'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {v.variant_name} — {formatINR(v.sale_price ?? v.selling_price)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="flex items-center border border-slate-200 rounded-xl bg-slate-50">
              <button onClick={() => setQty(Math.max(1, qty - 1))} className="px-3.5 py-2.5 font-bold">-</button>
              <span className="px-3 text-sm font-bold tabular-nums">{qty}</span>
              <button onClick={() => setQty(qty + 1)} className="px-3.5 py-2.5 font-bold">+</button>
            </div>
            <button
              disabled={stock <= 0 || !activeVariant}
              onClick={() =>
                activeVariant &&
                addToCart(
                  {
                    productId: product.id,
                    variantId: activeVariant.id,
                    slug: product.slug,
                    name: product.name,
                    variantName: activeVariant.variant_name,
                    sku: activeVariant.sku,
                    price,
                    mrp,
                    image: images[0],
                  },
                  qty,
                )
              }
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full bg-brand-green hover:bg-brand-green-dark disabled:bg-slate-200 text-white font-bold text-sm shadow-lg shadow-brand-green/25 transition"
            >
              <ShoppingCart className="w-4 h-4" /> Add to Cart
            </button>
          </div>

          {/* Pincode Checker */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <MapPin className="w-4 h-4 text-brand-orange" /> Check Hyderabad Same-Day / Pan-India Delivery
            </div>
            <div className="flex gap-2">
              <input
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                maxLength={6}
                placeholder="Enter 6-digit pincode"
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white w-44"
              />
              <button onClick={checkPin} className="px-4 py-2 rounded-xl bg-brand-ink text-white text-xs font-semibold">
                Check
              </button>
            </div>
            {pinResult && !pinResult.error && (
              <div className="text-xs text-emerald-700 flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="w-4 h-4" />
                {pinResult.sameDayEligible
                  ? `Same-Day Dispatch eligible (${pinResult.zoneName}) • Free above ₹${pinResult.freeAbove}`
                  : `Pan-India Delivery in ${pinResult.estimatedDays} • Free above ₹${pinResult.freeAbove}`}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Specs / Ingredients / Nutrition / Feeding Guide */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 md:p-8">
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-4 mb-5">
          {[
            ['specs', 'Specifications'],
            ['ingredients', 'Ingredients'],
            ['nutrition', 'Nutritional Analysis'],
            ['feeding', 'Feeding & Usage Guide'],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setActiveTab(key as any)}
              className={`px-4 py-2 rounded-full text-xs font-bold transition ${
                activeTab === key ? 'bg-brand-ink text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {activeTab === 'specs' && (
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            {Object.entries(product.specifications || {}).map(([k, v]) => (
              <div key={k} className="flex justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="font-semibold text-slate-600">{k}</span>
                <span className="font-bold text-slate-900">{String(v)}</span>
              </div>
            ))}
          </div>
        )}
        {activeTab === 'ingredients' && <p className="text-sm text-slate-700 leading-relaxed">{product.ingredients || 'See product packaging for full ingredient list.'}</p>}
        {activeTab === 'nutrition' && (
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            {Object.entries(product.nutritional_info || {}).length ? (
              Object.entries(product.nutritional_info).map(([k, v]) => (
                <div key={k} className="flex justify-between p-3 rounded-xl bg-brand-blue-soft/60 border border-brand-blue/15">
                  <span className="font-semibold text-slate-700">{k}</span>
                  <span className="font-bold text-brand-blue">{String(v)}</span>
                </div>
              ))
            ) : (
              <p className="text-slate-500">Not applicable for this product category.</p>
            )}
          </div>
        )}
        {activeTab === 'feeding' && <p className="text-sm text-slate-700 leading-relaxed">{product.feeding_guide || 'Follow packaging guidelines or consult your veterinarian.'}</p>}
      </div>

      {/* Frequently Bought Together / Related */}
      {related.length > 0 && (
        <section>
          <div className="flex items-center gap-2 mb-5">
            <Truck className="w-5 h-5 text-brand-orange" />
            <h2 className="font-display text-xl font-bold text-slate-900">Frequently Bought Together</h2>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {related.map((p: any) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}
    </div>
  );
}
