'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Heart, Scale, ShieldCheck, ShoppingBag, Star } from 'lucide-react';
import { formatINR } from '@/lib/api';
import { useStore } from '@/lib/store';

export function ProductCard({ product }: { product: any }) {
  const { addToCart, wishlist, toggleWishlist, compareIds, toggleCompare } = useStore();
  const variants = Array.isArray(product.variants) && product.variants.length > 0 ? product.variants : [];
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [imgIdx, setImgIdx] = useState(0);
  const activeVariant = variants[selectedVariantIdx] || null;

  const price = Number(activeVariant?.sale_price ?? activeVariant?.selling_price ?? product.sale_price ?? product.selling_price);
  const mrp = Number(activeVariant?.selling_price ?? product.selling_price);
  const discountPct = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
  const availableStock = Number(activeVariant?.available_stock ?? activeVariant?.stock_on_hand ?? 15);
  const images: string[] =
    Array.isArray(product.images) && product.images.length > 0
      ? product.images
      : ['https://drvenkys.b-cdn.net/uploads/products/1794985042107_354062.webp'];
  const currentImage = images[imgIdx % images.length] || images[0];

  const isWishlisted = wishlist.includes(product.id);
  const isCompared = compareIds.includes(product.id);

  const handleAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!activeVariant) return;
    addToCart({
      productId: product.id,
      variantId: activeVariant.id,
      slug: product.slug,
      name: product.name,
      variantName: activeVariant.variant_name,
      sku: activeVariant.sku,
      price,
      mrp,
      image: currentImage,
    });
  };

  return (
    <div className="group bg-white rounded-2xl border border-slate-200/80 hover:border-brand-green/40 hover:shadow-xl hover:shadow-slate-200/60 transition-all duration-300 flex flex-col overflow-hidden">
      <Link href={`/product/${product.slug}`} className="relative block aspect-square bg-slate-50 pt-9 px-4 pb-3 overflow-hidden">
        <img
          src={currentImage}
          alt={product.name}
          className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
          loading="lazy"
        />

        {/* Multi-image carousel controls */}
        {images.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous product image"
              onClick={(e) => {
                e.preventDefault();
                setImgIdx((i) => (i - 1 + images.length) % images.length);
              }}
              className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/90 border border-slate-200 shadow-sm flex items-center justify-center text-slate-700 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 hover:bg-brand-green hover:text-white transition"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Next product image"
              onClick={(e) => {
                e.preventDefault();
                setImgIdx((i) => (i + 1) % images.length);
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/90 border border-slate-200 shadow-sm flex items-center justify-center text-slate-700 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 hover:bg-brand-green hover:text-white transition"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-white/85 backdrop-blur px-2 py-1 rounded-full border border-slate-200/80 shadow-sm">
              {images.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Image ${idx + 1}`}
                  onClick={(e) => {
                    e.preventDefault();
                    setImgIdx(idx);
                  }}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === imgIdx % images.length ? 'w-4 bg-brand-green' : 'w-1.5 bg-slate-300'
                  }`}
                />
              ))}
            </div>
          </>
        )}

        <div className="absolute top-3 left-3 flex flex-col gap-1.5">
          {product.is_vet_recommended && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-brand-green text-white shadow-sm">
              <ShieldCheck className="w-3 h-3" /> Vet Pick
            </span>
          )}
          {discountPct > 0 && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-brand-orange text-white shadow-sm">
              {discountPct}% OFF
            </span>
          )}
        </div>
        <div className="absolute top-3 right-3 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              toggleWishlist(product.id);
            }}
            aria-label="Toggle wishlist"
            className={`w-8 h-8 rounded-full flex items-center justify-center border shadow-sm transition ${
              isWishlisted ? 'bg-rose-50 border-rose-200 text-rose-600' : 'bg-white/90 border-slate-200 text-slate-500 hover:text-rose-500'
            }`}
          >
            <Heart className="w-4 h-4" fill={isWishlisted ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              toggleCompare(product.id);
            }}
            aria-label="Compare product"
            className={`w-8 h-8 rounded-full flex items-center justify-center border shadow-sm transition ${
              isCompared ? 'bg-brand-blue-soft border-brand-blue/30 text-brand-blue' : 'bg-white/90 border-slate-200 text-slate-500 hover:text-brand-blue'
            }`}
          >
            <Scale className="w-4 h-4" />
          </button>
        </div>
      </Link>

      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
          <span className="font-semibold text-brand-blue truncate">{product.brand_name || "Dr. Venky's"}</span>
          <span className="inline-flex items-center gap-0.5 text-amber-500 font-semibold">
            <Star className="w-3.5 h-3.5 fill-amber-400" /> {Number(product.rating_avg || 4.8).toFixed(1)}
          </span>
        </div>

        <Link href={`/product/${product.slug}`} className="font-display font-semibold text-slate-900 text-sm leading-snug line-clamp-2 hover:text-brand-green transition mb-2">
          {product.name}
        </Link>

        {variants.length > 1 && (
          <div className="flex flex-wrap gap-1.5 mb-3">
            {variants.slice(0, 3).map((v: any, idx: number) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setSelectedVariantIdx(idx)}
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium border transition ${
                  idx === selectedVariantIdx
                    ? 'bg-brand-green-soft border-brand-green text-brand-green-dark'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300'
                }`}
              >
                {v.size_label || v.variant_name}
              </button>
            ))}
          </div>
        )}

        <div className="mt-auto pt-2 flex items-end justify-between gap-2">
          <div>
            <div className="text-lg font-bold text-slate-900 tabular-nums">{formatINR(price)}</div>
            {mrp > price && <div className="text-xs text-slate-400 line-through tabular-nums">{formatINR(mrp)}</div>}
          </div>

          <button
            type="button"
            disabled={availableStock <= 0}
            onClick={handleAdd}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-green hover:bg-brand-green-dark disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-semibold shadow-sm transition active:scale-95"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            {availableStock > 0 ? 'Add' : 'Out'}
          </button>
        </div>
      </div>
    </div>
  );
}
