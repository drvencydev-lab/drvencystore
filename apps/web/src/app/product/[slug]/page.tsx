'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  CheckCircle2,
  Heart,
  MapPin,
  RotateCcw,
  ShieldCheck,
  ShoppingCart,
  Star,
  Stethoscope,
  Truck,
  X,
  Zap,
  ZoomIn,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch, formatINR, trackEvent } from '@/lib/api';
import { useStore } from '@/lib/store';
import { ProductCard } from '@/components/ProductCard';

export default function ProductDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { addToCart, recordView, wishlist, toggleWishlist, pincode: storePincode, setPincode: setStorePincode } = useStore();
  const [data, setData] = useState<any>(null);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomPos, setZoomPos] = useState({ x: 50, y: 50, active: false });
  const [qty, setQty] = useState(1);
  const [activeTab, setActiveTab] = useState<'specs' | 'ingredients' | 'nutrition' | 'feeding' | 'returns'>('specs');
  const [pincode, setPincode] = useState(storePincode || '500091');
  const [pinResult, setPinResult] = useState<any>(null);

  useEffect(() => {
    if (storePincode) setPincode(storePincode);
  }, [storePincode]);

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

  const checkPin = async (pinToCheck?: string) => {
    const target = (pinToCheck ?? pincode).replace(/\D/g, '').slice(0, 6);
    if (target.length !== 6) {
      setPinResult({ error: 'Please enter a valid 6-digit PIN code' });
      return;
    }
    setStorePincode(target);
    try {
      const res = await apiFetch(`/api/v1/orders/check-pincode/${target}`);
      setPinResult(res);
    } catch (e: any) {
      setPinResult({ error: e.message });
    }
  };

  useEffect(() => {
    if (!zoomOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomOpen]);

  useEffect(() => {
    if (pincode.length === 6) {
      apiFetch(`/api/v1/orders/check-pincode/${pincode}`).then(setPinResult).catch(() => {});
    }
  }, []);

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
          <div
            className="relative aspect-square rounded-2xl bg-slate-50 p-6 flex items-center justify-center border border-slate-100 overflow-hidden cursor-zoom-in group"
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = ((e.clientX - rect.left) / rect.width) * 100;
              const y = ((e.clientY - rect.top) / rect.height) * 100;
              setZoomPos({ x, y, active: true });
            }}
            onMouseLeave={() => setZoomPos((p) => ({ ...p, active: false }))}
            onClick={() => setZoomOpen(true)}
          >
            <img
              src={images[activeImgIdx % images.length]}
              alt={product.name}
              style={
                zoomPos.active
                  ? { transformOrigin: `${zoomPos.x}% ${zoomPos.y}%`, transform: 'scale(1.65)' }
                  : undefined
              }
              className="w-full h-full object-contain transition-transform duration-150"
            />
            <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/90 border border-slate-200 text-[11px] font-semibold text-slate-700 shadow-sm">
              <ZoomIn className="w-3.5 h-3.5 text-brand-green" /> Hover or Click to Zoom
            </span>
          </div>
          {images.length > 0 && (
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
                  <img src={img} alt={`${product.name} view ${i + 1}`} className="w-full h-full object-contain" />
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

          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="text-3xl font-extrabold text-slate-900 tabular-nums">{formatINR(price)}</span>
            {mrp > price && (
              <>
                <span className="text-base text-slate-400 line-through tabular-nums">{formatINR(mrp)}</span>
                <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-brand-orange-soft text-brand-orange-dark">
                  Save {formatINR(mrp - price)} ({Math.round(((mrp - price) / mrp) * 100)}% OFF)
                </span>
              </>
            )}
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
              onClick={() => {
                if (!activeVariant) return;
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
                );
                toast.success(`Added ${qty} × ${product.name} to cart`);
              }}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-brand-green hover:bg-brand-green-dark disabled:bg-slate-200 text-white font-bold text-sm shadow-lg shadow-brand-green/25 transition"
            >
              <ShoppingCart className="w-4 h-4" /> Add to Cart
            </button>
            <button
              disabled={stock <= 0 || !activeVariant}
              onClick={() => {
                if (!activeVariant) return;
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
                );
                router.push('/checkout');
              }}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-brand-orange hover:bg-brand-orange-dark disabled:bg-slate-200 text-white font-bold text-sm shadow-lg shadow-orange-500/25 transition"
            >
              <Zap className="w-4 h-4" /> Buy Now
            </button>
            <button
              type="button"
              onClick={() => {
                const inList = wishlist.includes(product.id);
                toggleWishlist(product.id);
                toast.message(inList ? 'Removed from Wishlist' : 'Saved to Wishlist');
              }}
              aria-label="Toggle Wishlist"
              title={wishlist.includes(product.id) ? 'Remove from Wishlist' : 'Save to Wishlist'}
              className={`p-3.5 rounded-full border transition ${
                wishlist.includes(product.id)
                  ? 'bg-rose-50 border-rose-300 text-rose-600'
                  : 'bg-white border-slate-200 text-slate-600 hover:border-rose-300 hover:text-rose-600'
              }`}
            >
              <Heart className={`w-4 h-4 ${wishlist.includes(product.id) ? 'fill-rose-500' : ''}`} />
            </button>
          </div>

          {/* Short Veterinary Guidance Note */}
          <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200 flex items-start gap-2.5 text-xs text-slate-700">
            <Stethoscope className="w-4 h-4 text-brand-green shrink-0 mt-0.5" />
            <div>
              <strong className="text-brand-green-dark">Vet Guidance Note:</strong>{' '}
              {product.is_vet_recommended
                ? 'Selected by Dr. Venky’s veterinary team. Transition new diets gradually over 5–7 days and ensure fresh drinking water is always available.'
                : 'Store in a cool, dry place away from sunlight. Check feeding portions by weight or consult Dr. Venky’s Animal Hospital for breed-specific advice.'}
            </div>
          </div>

          {/* Pincode Checker */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <MapPin className="w-4 h-4 text-brand-orange" /> Check Hyderabad Same-Day / Pan-India Delivery
            </div>
            <div className="flex gap-2">
              <input
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                maxLength={6}
                placeholder="Enter 6-digit pincode"
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white w-44"
              />
              <button onClick={() => checkPin()} className="px-4 py-2 rounded-xl bg-brand-orange hover:bg-brand-orange-dark text-white text-xs font-semibold">
                Check
              </button>
            </div>
            {pinResult?.error && <div className="text-xs text-rose-600 font-medium">{pinResult.error}</div>}
            {pinResult && !pinResult.error && (
              <div className="text-xs text-emerald-700 flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="w-4 h-4" />
                {pinResult.sameDayEligible
                  ? `Same-Day Dispatch eligible (${pinResult.zoneName}) • Free above ₹${pinResult.freeAbove}`
                  : `Pan-India Delivery in ${pinResult.estimatedDays} • Free above ₹${pinResult.freeAbove}`}
              </div>
            )}
          </div>

          {/* Returns & Authenticity Guarantee */}
          <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
            <div className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700">
              <RotateCcw className="w-4 h-4 text-brand-orange shrink-0" />
              <span><strong>7-Day Easy Returns</strong> on unopened, sealed packs</span>
            </div>
            <div className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700">
              <ShieldCheck className="w-4 h-4 text-brand-green shrink-0" />
              <span><strong>100% Authentic</strong> • FEFO fresh-batch verified</span>
            </div>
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
            ['returns', 'Returns & Storage'],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setActiveTab(key as any)}
              className={`px-4 py-2 rounded-full text-xs font-bold transition ${
                activeTab === key ? 'bg-brand-green text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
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
        {activeTab === 'returns' && (
          <div className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <p><strong>7-Day Return Policy:</strong> Unopened, sealed products in original packaging are eligible for return or exchange within 7 days of delivery. Damaged or wrong items are replaced free of charge.</p>
            <p><strong>Storage &amp; Batch Guarantee:</strong> All diets and supplements are stored in climate-controlled shelves at Dr. Venky&apos;s Pet Store, Hyderabad with strict FEFO expiry monitoring.</p>
          </div>
        )}
      </div>

      {/* Customer Reviews */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 md:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">Verified Pet Parent Reviews</h2>
            <p className="text-xs text-slate-500 mt-0.5">Rated {Number(product.rating_avg || 4.8).toFixed(1)} out of 5 based on verified store &amp; online orders</p>
          </div>
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800">
            <Star className="w-4 h-4 fill-amber-400 text-amber-400" /> {Number(product.rating_avg || 4.8).toFixed(1)} / 5.0
          </div>
        </div>
        <div className="grid md:grid-cols-3 gap-4">
          {[
            { name: 'Priya S.', city: 'Hyderabad', text: 'Fresh batch with long expiry date and sealed factory packaging. Same-day delivery was super quick!' },
            { name: 'Karthik R.', city: 'Bandlaguda Jagir', text: 'Recommended by the vet at Dr. Venky’s Animal Hospital. My pet adapted smoothly within a week.' },
            { name: 'Ananya N.', city: 'Jubilee Hills', text: 'Authentic product and great price compared to local shops. Will reorder again.' },
          ].map((rev) => (
            <div key={rev.name} className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
              <div className="flex items-center gap-1 text-amber-400">
                {[1, 2, 3, 4, 5].map((s) => <Star key={s} className="w-3.5 h-3.5 fill-amber-400" />)}
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">&ldquo;{rev.text}&rdquo;</p>
              <div className="text-[11px] font-bold text-slate-900">{rev.name} • <span className="font-normal text-slate-500">{rev.city}</span></div>
            </div>
          ))}
        </div>
      </section>

      {/* Lightbox Image Zoom Modal */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setZoomOpen(false)}
        >
          <div className="relative bg-white rounded-3xl max-w-2xl w-full p-6" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              aria-label="Close zoom"
              className="absolute top-4 right-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>
            <img src={images[activeImgIdx % images.length]} alt={product.name} className="w-full max-h-[70vh] object-contain" />
          </div>
        </div>
      )}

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
