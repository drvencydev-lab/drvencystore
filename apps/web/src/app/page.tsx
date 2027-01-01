'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  Cat,
  CheckCircle2,
  Dog,
  ExternalLink,
  HeartPulse,
  Instagram,
  MessageCircle,
  PawPrint,
  Quote,
  ShieldCheck,
  ShoppingBag,
  Star,
  Stethoscope,
  Tag,
} from 'lucide-react';
import { apiFetch, formatINR } from '@/lib/api';
import { ProductCard } from '@/components/ProductCard';
import { useStore } from '@/lib/store';

const FILTER_TABS = [
  { label: 'All', slug: 'all' },
  { label: 'Dog Food', slug: 'dog-food' },
  { label: 'Cat Food', slug: 'cat-food' },
  { label: 'Vet Diets', slug: 'veterinary-diets' },
  { label: 'Treats', slug: 'treats' },
  { label: 'Grooming', slug: 'grooming' },
  { label: 'Medicine', slug: 'healthcare' },
];

export default function HomePage() {
  const { addToCart, recentlyViewed } = useStore();
  const [products, setProducts] = useState<any[]>([]);
  const [brands, setBrands] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [catPetFilter, setCatPetFilter] = useState<'all' | 'dog' | 'cat'>('all');
  const [cms, setCms] = useState<any>(null);
  const [activeFilter, setActiveFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');
  const [spotVariantIdx, setSpotVariantIdx] = useState(0);
  const [spotQty, setSpotQty] = useState(1);
  const [reviewPage, setReviewPage] = useState(0);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [reviewPaused, setReviewPaused] = useState(false);
  const [heroSlide, setHeroSlide] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [loading, setLoading] = useState(true);

  const HERO_SLIDES = [
    {
      badge: 'Vet Spotlight',
      title: 'Royal Canin Breed & Vet Diets',
      subtitle: 'Labrador, Golden, Maxi & Hypoallergenic',
      cta: 'Shop Vet Diets',
      href: '/veterinary-diets',
      image: 'https://drvenkys.b-cdn.net/uploads/products/1794985042107_354062.webp',
      bg: 'from-sky-50 via-white to-emerald-50',
    },
    {
      badge: 'Feline Favourites',
      title: 'Sheba & Whiskas Cat Nutrition',
      subtitle: 'Complete dry kibble & hydration gravies',
      cta: 'Shop Cat Store',
      href: '/cats',
      image: 'https://drvenkys.b-cdn.net/uploads/products/1782213189125_551860.webp',
      bg: 'from-orange-50 via-white to-amber-50',
    },
    {
      badge: 'Comfort & Care',
      title: 'Orthopedic Beds & Grooming',
      subtitle: 'Memory foam comfort & aloe wipes',
      cta: 'Explore Comfort',
      href: '/beds',
      image: '/images/pet-bed.jpg',
      bg: 'from-amber-50 via-white to-orange-50',
    },
  ];

  useEffect(() => {
    if (heroPaused) return;
    const id = setInterval(() => {
      setHeroSlide((s) => (s + 1) % HERO_SLIDES.length);
    }, 4000);
    return () => clearInterval(id);
  }, [heroPaused, HERO_SLIDES.length]);

  const TESTIMONIALS = [
    {
      name: 'Priya Sharma',
      initials: 'PS',
      pet: 'Bruno • Labrador',
      city: 'Banjara Hills, Hyderabad',
      quote: 'Ordered Royal Canin Labrador Adult at 11 AM and received it the same evening. Fresh batch with long expiry and sealed packaging!',
    },
    {
      name: 'Karthik Reddy',
      initials: 'KR',
      pet: 'Rocky • Golden Retriever',
      city: 'Bandlaguda Jagir, Hyderabad',
      quote: 'Having Dr. Venky’s Animal Hospital right alongside the store gives total peace of mind for veterinary diets and skin care.',
    },
    {
      name: 'Ananya Nair',
      initials: 'AN',
      pet: 'Kiwi • Cockatiel',
      city: 'Jubilee Hills, Hyderabad',
      quote: 'Finally a store in Hyderabad that stocks clean, dust-free budgie & cockatiel seed mixes alongside dog and cat essentials!',
    },
    {
      name: 'Rohit Verma',
      initials: 'RV',
      pet: 'Milo • Persian Cat',
      city: 'Gachibowli, Hyderabad',
      quote: 'Whiskas & Sheba pouches are always in stock with great combo pricing. Same-day Hydershakote dispatch is super reliable.',
    },
    {
      name: 'Sneha Kulkarni',
      initials: 'SK',
      pet: 'Coco • Shih Tzu',
      city: 'Attapur, Hyderabad',
      quote: 'Picked up Dermichlor spray and Farmina N&D right from the Sun City counter. Billing was instant and staff were so helpful.',
    },
    {
      name: 'Vikram Rao',
      initials: 'VR',
      pet: 'Max • German Shepherd',
      city: 'Kondapur, Hyderabad',
      quote: 'The orthopedic memory foam bed and Royal Canin Hypoallergenic diet arrived in 24 hours. Authentic products you can trust.',
    },
  ];
  const reviewPages = Math.ceil(TESTIMONIALS.length / 3);

  useEffect(() => {
    if (reviewPaused) return;
    const id = setInterval(() => {
      setReviewPage((p) => (p + 1) % reviewPages);
      setReviewIndex((i) => (i + 1) % TESTIMONIALS.length);
    }, 5000);
    return () => clearInterval(id);
  }, [reviewPaused, reviewPages, TESTIMONIALS.length]);

  useEffect(() => {
    Promise.all([
      apiFetch('/api/v1/catalog/products?limit=40').catch(() => ({ products: [] })),
      apiFetch('/api/v1/catalog/brands').catch(() => ({ brands: [] })),
      apiFetch('/api/v1/catalog/categories').catch(() => ({ categories: [] })),
      apiFetch('/api/v1/cms/bootstrap').catch(() => null),
    ]).then(([p, b, c, cmsData]) => {
      setProducts(p.products || []);
      setBrands(b.brands || []);
      setCategories(c.categories || []);
      setCms(cmsData);
      setLoading(false);
    });
  }, []);

  const filteredBestsellers = products
    .filter((p) => (activeFilter === 'all' ? true : p.category_slug === activeFilter))
    .sort((a, b) => {
      const pa = Number(a.sale_price ?? a.selling_price);
      const pb = Number(b.sale_price ?? b.selling_price);
      if (sortBy === 'price_asc') return pa - pb;
      if (sortBy === 'price_desc') return pb - pa;
      return (b.is_best_seller ? 1 : 0) - (a.is_best_seller ? 1 : 0);
    })
    .slice(0, 8);

  const spotlightProduct = products.find((p) => p.is_vet_recommended) || products[0];
  const spotVariants = spotlightProduct?.variants || [];
  const spotVariant = spotVariants[spotVariantIdx] || spotVariants[0];
  const spotPrice = Number(spotVariant?.sale_price ?? spotVariant?.selling_price ?? spotlightProduct?.sale_price ?? 0);
  const spotMrp = Number(spotVariant?.selling_price ?? spotlightProduct?.selling_price ?? 0);
  const spotImg = spotlightProduct?.images?.[0] || 'https://drvenkys.b-cdn.net/uploads/products/1794985042107_354062.webp';

  const recentProds = products.filter((p) => recentlyViewed.includes(p.slug)).slice(0, 4);
  const heroBanner = cms?.banners?.find((b: any) => b.placement === 'hero');

  return (
    <div className="bg-white text-slate-900">
      {/* 1. LIGHT EDITORIAL HERO BANNER */}
      <section className="max-w-7xl mx-auto px-4 pt-5 pb-8">
        <div className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-emerald-100/90 via-teal-50/90 to-orange-100/80 border border-emerald-300/80 text-slate-900 p-7 sm:p-11 lg:p-14 shadow-lg shadow-emerald-900/5">
          {/* Subtle decorative paw watermarks */}
          <PawPrint className="w-40 h-40 text-brand-green/[0.06] absolute -top-6 -left-6 -rotate-12 pointer-events-none" />
          <PawPrint className="w-56 h-56 text-brand-orange/[0.05] absolute bottom-2 left-1/3 rotate-12 pointer-events-none" />

          <div className="relative grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 min-w-0 space-y-5 sm:space-y-6">
              <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-2xl sm:rounded-full bg-white border border-emerald-200 text-[11px] sm:text-xs font-semibold text-brand-green-dark shadow-sm max-w-full">
                <ShieldCheck className="w-4 h-4 text-brand-orange shrink-0" />
                <span>Veterinary-Curated • Dr. Venky&apos;s Animal Hospital, Hyderabad</span>
              </div>

              <h1 className="font-display text-3xl sm:text-5xl lg:text-[52px] font-extrabold tracking-tight leading-[1.08] text-slate-900">
                {heroBanner?.title || 'Everything Your Pet Needs For A Happier & Healthier Life'}
              </h1>

              <p className="text-slate-600 text-sm sm:text-base max-w-xl leading-relaxed">
                {heroBanner?.subtitle ||
                  'We believe pets deserve more than just care — they deserve authentic nutrition, veterinary-trusted essentials, and same-day Hyderabad delivery.'}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href={heroBanner?.cta_href || '/shop'}
                  className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-brand-orange hover:bg-brand-orange-dark text-white font-bold text-sm shadow-lg shadow-orange-500/25 transition active:scale-95"
                >
                  {heroBanner?.cta_label || 'Shop Premium Collection'} <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/veterinary-diets"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white hover:bg-emerald-50 border border-emerald-200 text-brand-green-dark font-semibold text-sm shadow-sm transition"
                >
                  <HeartPulse className="w-4 h-4 text-brand-orange" /> Vet Diets
                </Link>
              </div>

              {/* Social proof avatar stack + 4.9/5 */}
              <div className="flex items-center gap-3 pt-2 min-w-0">
                <div className="flex -space-x-2.5 shrink-0">
                  {['PS', 'KR', 'AR', 'MK'].map((initials, i) => (
                    <div
                      key={initials}
                      className={`w-9 h-9 rounded-full border-2 border-white flex items-center justify-center text-[11px] font-bold shadow-sm ${
                        ['bg-amber-200 text-slate-900', 'bg-sky-200 text-slate-900', 'bg-orange-200 text-slate-900', 'bg-emerald-200 text-slate-900'][i]
                      }`}
                    >
                      {initials}
                    </div>
                  ))}
                </div>
                <div className="text-xs min-w-0">
                  <div className="flex items-center gap-1 font-bold text-slate-900">
                    <Star className="w-3.5 h-3.5 fill-brand-orange text-brand-orange shrink-0" /> Rated 4.9/5
                  </div>
                  <div className="text-slate-500 leading-snug">Loved by 12,000+ Hyderabad Pet Parents</div>
                </div>
              </div>
            </div>

            {/* Right Editorial Interactive Hero Carousel */}
            <div
              className="lg:col-span-5 min-w-0 relative flex items-center justify-center"
              onMouseEnter={() => setHeroPaused(true)}
              onMouseLeave={() => setHeroPaused(false)}
            >
              <div className="relative w-full max-w-md">
                {/* Warm yellow organic backdrop */}
                <div className="absolute -inset-3 rounded-[32px] bg-[#FACC15]/90 rotate-2" />
                <div className="relative rounded-[28px] overflow-hidden bg-white p-3 shadow-2xl">
                  <div className={`relative rounded-[22px] bg-gradient-to-br ${HERO_SLIDES[heroSlide].bg} p-5 h-72 sm:h-80 flex flex-col justify-between overflow-hidden`}>
                    <div className="flex items-center justify-between z-10">
                      <span className="px-3 py-1 rounded-full bg-[#FACC15] text-slate-900 text-[11px] font-extrabold shadow-sm inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#0B6B44]" /> {HERO_SLIDES[heroSlide].badge}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label="Previous slide"
                          onClick={() => setHeroSlide((s) => (s - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
                          className="w-8 h-8 rounded-full bg-white/90 hover:bg-[#0B6B44] hover:text-white text-slate-700 flex items-center justify-center shadow-sm transition"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Next slide"
                          onClick={() => setHeroSlide((s) => (s + 1) % HERO_SLIDES.length)}
                          className="w-8 h-8 rounded-full bg-white/90 hover:bg-[#0B6B44] hover:text-white text-slate-700 flex items-center justify-center shadow-sm transition"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex-1 flex items-center justify-center py-2">
                      <img
                        src={HERO_SLIDES[heroSlide].image}
                        alt={HERO_SLIDES[heroSlide].title}
                        className="max-h-40 sm:max-h-44 w-auto object-contain drop-shadow-lg transition-transform duration-500"
                      />
                    </div>

                    <div className="bg-white/95 backdrop-blur rounded-2xl p-3 shadow-md border border-slate-100 flex items-center justify-between gap-2 z-10">
                      <div className="min-w-0">
                        <div className="font-display font-bold text-xs sm:text-sm text-slate-900 truncate">
                          {HERO_SLIDES[heroSlide].title}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {HERO_SLIDES[heroSlide].subtitle}
                        </div>
                      </div>
                      <Link
                        href={HERO_SLIDES[heroSlide].href}
                        className="px-3.5 py-2 rounded-full bg-brand-orange hover:bg-brand-orange-dark text-white text-[11px] font-bold shrink-0 transition"
                      >
                        {HERO_SLIDES[heroSlide].cta} →
                      </Link>
                    </div>
                  </div>

                  {/* Carousel Dots */}
                  <div className="flex items-center justify-center gap-1.5 pt-2.5 pb-1">
                    {HERO_SLIDES.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        aria-label={`Hero slide ${idx + 1}`}
                        onClick={() => setHeroSlide(idx)}
                        className={`h-1.5 rounded-full transition-all ${
                          heroSlide === idx ? 'w-6 bg-[#0B6B44]' : 'w-1.5 bg-slate-300 hover:bg-slate-400'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. SHOP BY PET (DOGS & CATS) */}
      <section className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-brand-orange">Start Here</p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">Shop by Pet</h2>
          </div>
          <Link href="/shop" className="text-xs font-bold text-brand-green hover:underline">
            Explore All Pets →
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 gap-5">
          <Link
            href="/dogs"
            className="group relative overflow-hidden rounded-[28px] bg-gradient-to-br from-emerald-100/85 via-emerald-50/90 to-sky-100/75 border border-emerald-300/80 p-6 flex items-center justify-between gap-4 hover:shadow-xl hover:border-brand-green transition"
          >
            <div className="space-y-2 z-10">
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white border border-emerald-200 text-[11px] font-bold text-brand-green-dark">
                <Dog className="w-3.5 h-3.5" /> Canines
              </span>
              <h3 className="font-display text-2xl font-extrabold text-slate-900 group-hover:text-brand-green transition">Dogs</h3>
              <p className="text-xs text-slate-600 max-w-[210px]">Dry &amp; wet food, puppy nutrition, treats, grooming &amp; joint care.</p>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-brand-orange pt-1">
                Shop Dogs <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
            <img
              src="/images/pet-dog.jpg"
              alt="Shop for Dogs"
              className="w-32 h-32 sm:w-36 sm:h-36 rounded-2xl object-cover shadow-md group-hover:scale-105 transition-transform duration-300 shrink-0"
            />
          </Link>

          <Link
            href="/cats"
            className="group relative overflow-hidden rounded-[28px] bg-gradient-to-br from-orange-100/85 via-amber-50/90 to-orange-100/75 border border-orange-300/80 p-6 flex items-center justify-between gap-4 hover:shadow-xl hover:border-brand-orange transition"
          >
            <div className="space-y-2 z-10">
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white border border-orange-200 text-[11px] font-bold text-brand-orange-dark">
                <Cat className="w-3.5 h-3.5" /> Felines
              </span>
              <h3 className="font-display text-2xl font-extrabold text-slate-900 group-hover:text-brand-orange transition">Cats</h3>
              <p className="text-xs text-slate-600 max-w-[210px]">Kitten &amp; adult kibble, hydration gravies, litter &amp; urinary diets.</p>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-brand-orange pt-1">
                Shop Cats <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
            <img
              src="/images/pet-cat.jpg"
              alt="Shop for Cats"
              className="w-32 h-32 sm:w-36 sm:h-36 rounded-2xl object-cover shadow-md group-hover:scale-105 transition-transform duration-300 shrink-0"
            />
          </Link>
        </div>
      </section>

      {/* 3. OUR BESTSELLERS (4 TO 8 PRODUCTS + VIEW ALL) */}
      <section className="max-w-7xl mx-auto px-4 py-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-brand-green">Most Loved</p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900">Our Bestsellers</h2>
            <p className="text-sm text-slate-500 mt-1">
              Hand-picked, batch-verified nutrition and everyday essentials loved across India.
            </p>
          </div>
          <Link
            href="/shop"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-brand-orange hover:bg-brand-orange-dark text-white text-xs font-bold shadow-sm transition shrink-0 w-fit"
          >
            View All Products <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 md:mx-0 md:px-0">
            {FILTER_TABS.map((t) => {
              const count = t.slug === 'all' ? products.length : products.filter((p) => p.category_slug === t.slug).length;
              return (
                <button
                  key={t.slug}
                  onClick={() => setActiveFilter(t.slug)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition active:scale-95 ${
                    activeFilter === t.slug
                      ? 'bg-brand-green text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <span>{t.label}</span>
                  {count > 0 && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                        activeFilter === t.slug ? 'bg-white/20 text-white' : 'bg-white text-slate-500'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="self-end md:self-auto px-4 py-2 rounded-full border border-slate-200 text-xs font-semibold bg-white text-slate-700 shrink-0"
          >
            <option value="featured">Sort: Best Matches</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => <div key={i} className="h-80 rounded-2xl bg-slate-100 animate-pulse" />)}
          </div>
        ) : filteredBestsellers.length === 0 ? (
          <div className="rounded-3xl bg-slate-50 border border-slate-200 p-10 text-center text-sm text-slate-500">
            No products in this filter yet. <button onClick={() => setActiveFilter('all')} className="text-brand-green font-bold underline">Show all bestsellers</button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {filteredBestsellers.slice(0, 8).map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        )}
      </section>

      {/* 4. OFFERS & PROMOTIONS (MOVED BELOW BESTSELLERS, LIGHT PALETTE + ORANGE HIGHLIGHTS) */}
      <section className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-brand-orange">Offers &amp; Promotions</p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">Best Deals for Happy Pets</h2>
          </div>
          <Link href="/offers" className="text-xs font-bold text-brand-orange hover:underline">
            All Offers →
          </Link>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {/* Deal 1: Warm Cream & Orange */}
          <Link href="/dog-food" className="group relative overflow-hidden rounded-[24px] bg-gradient-to-br from-amber-50 to-orange-100/80 border border-amber-200 p-6 text-slate-900 flex flex-col justify-between min-h-[205px] hover:shadow-xl transition">
            <PawPrint className="w-24 h-24 text-brand-orange/[0.08] absolute -top-4 left-1/3 -rotate-12 pointer-events-none" />
            <img
              src="/images/pet-dog.jpg"
              alt="Premium Dog Food"
              className="w-28 h-28 object-cover absolute right-3 bottom-3 opacity-95 group-hover:scale-105 transition-transform duration-300 pointer-events-none shadow-md rounded-2xl"
            />
            <div className="relative z-10 flex items-start justify-between gap-4">
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-brand-orange text-white text-[10px] font-extrabold uppercase mb-2">
                  Offer
                </span>
                <h3 className="font-display text-xl font-extrabold leading-tight">Premium Pet<br />Essentials</h3>
                <p className="text-xs font-medium text-slate-600 mt-1 max-w-[160px]">Royal Canin, Farmina &amp; VetLife</p>
              </div>
              <div className="w-14 h-14 rounded-full bg-white border border-amber-200 flex flex-col items-center justify-center shadow-sm shrink-0">
                <span className="text-base font-extrabold leading-none text-brand-orange">20%</span>
                <span className="text-[9px] font-bold uppercase text-slate-600">Off</span>
              </div>
            </div>
            <span className="relative z-10 mt-5 inline-flex w-fit items-center gap-1.5 px-4 py-2 rounded-full bg-brand-orange text-white text-xs font-bold group-hover:bg-brand-orange-dark">
              Shop Now <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          {/* Deal 2: Soft Mint */}
          <Link href="/beds" className="group relative overflow-hidden rounded-[24px] bg-gradient-to-br from-emerald-50 to-teal-100/70 border border-emerald-200 p-6 text-slate-900 flex flex-col justify-between min-h-[205px] hover:shadow-xl transition">
            <PawPrint className="w-24 h-24 text-brand-green/[0.08] absolute -top-4 left-1/3 -rotate-12 pointer-events-none" />
            <img
              src="/images/pet-bed.jpg"
              alt="Orthopedic Pet Bed"
              className="w-28 h-28 object-cover absolute right-3 bottom-3 opacity-95 group-hover:scale-105 transition-transform duration-300 pointer-events-none shadow-md rounded-2xl"
            />
            <div className="relative z-10 flex items-start justify-between gap-4">
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-brand-green text-white text-[10px] font-extrabold uppercase mb-2">
                  Comfort
                </span>
                <h3 className="font-display text-xl font-extrabold leading-tight">Sleep Better,<br />Every Day</h3>
                <p className="text-xs text-slate-600 mt-1 max-w-[165px]">Orthopedic beds &amp; soft comfort</p>
              </div>
              <div className="w-14 h-14 rounded-full bg-white border border-emerald-200 text-brand-green flex flex-col items-center justify-center shadow-sm shrink-0">
                <span className="text-base font-extrabold leading-none">30%</span>
                <span className="text-[9px] font-bold uppercase text-slate-600">Off</span>
              </div>
            </div>
            <span className="relative z-10 mt-5 inline-flex w-fit items-center gap-1.5 px-4 py-2 rounded-full bg-brand-orange text-white text-xs font-bold group-hover:bg-brand-orange-dark">
              Shop Now <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          {/* Deal 3: Brand Orange Highlight */}
          <Link href="/offers" className="group relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#FD7101] to-[#FB923C] p-6 text-white flex flex-col justify-between min-h-[205px] hover:shadow-xl transition">
            <PawPrint className="w-24 h-24 text-white/[0.10] absolute -top-4 left-1/3 -rotate-12 pointer-events-none" />
            <img
              src="/images/pet-cat.jpg"
              alt="Cat & Dog Offers"
              className="w-28 h-28 object-cover absolute right-3 bottom-3 opacity-95 group-hover:scale-105 transition-transform duration-300 pointer-events-none shadow-md rounded-2xl"
            />
            <div className="relative z-10 flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-xl font-extrabold leading-tight">Limited-Time<br />Offers</h3>
                <p className="text-xs text-orange-50 mt-1 max-w-[165px]">Code VENKY10 • Free Ship ₹999+</p>
              </div>
              <div className="w-14 h-14 rounded-full bg-white/25 border border-white/40 flex items-center justify-center shrink-0">
                <Tag className="w-5 h-5 text-white" />
              </div>
            </div>
            <span className="relative z-10 mt-5 inline-flex w-fit items-center gap-1.5 px-4 py-2 rounded-full bg-white text-brand-orange-dark text-xs font-extrabold group-hover:bg-orange-50">
              Explore Deals <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </div>
      </section>

      {/* 5. SHOP BY HEALTH CONDITION (AFTER OFFERS, WITH VET GUIDANCE NOTE) */}
      <section className="max-w-7xl mx-auto px-4 py-8">
        <div className="rounded-[28px] bg-gradient-to-br from-sky-50/80 via-white to-emerald-50/70 border border-sky-200/70 p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-brand-blue">Therapeutic &amp; Clinical Nutrition</p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">Shop by Health Condition</h2>
            </div>
            <Link href="/veterinary-diets" className="text-xs font-bold text-brand-blue hover:underline">
              All Veterinary Diets →
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {[
              { title: 'Mobility & Joints', sub: 'Omega-3 & Glucosamine', href: '/shop?search=mobility', bg: 'bg-emerald-50 border-emerald-200 text-brand-green-dark' },
              { title: 'Satiety & Weight', sub: 'High-fiber calorie control', href: '/shop?search=satiety', bg: 'bg-orange-50 border-orange-200 text-brand-orange-dark' },
              { title: 'Renal & Kidney', sub: 'Low phosphorus support', href: '/shop?search=renal', bg: 'bg-sky-50 border-sky-200 text-brand-blue' },
              { title: 'Digestive & GI', sub: 'Prebiotics & gentle protein', href: '/shop?search=gastro', bg: 'bg-amber-50 border-amber-200 text-amber-800' },
              { title: 'Skin & Coat', sub: 'Hypoallergenic & EPA/DHA', href: '/shop?search=hypoallergenic', bg: 'bg-rose-50 border-rose-200 text-rose-700' },
              { title: 'Urinary Care', sub: 'Struvite & oxalate balance', href: '/shop?search=urinary', bg: 'bg-indigo-50 border-indigo-200 text-indigo-700' },
            ].map((cond) => (
              <Link
                key={cond.title}
                href={cond.href}
                className="group bg-white rounded-2xl border border-slate-200 p-4 hover:border-brand-blue hover:shadow-md transition flex flex-col justify-between gap-2"
              >
                <div className={`w-9 h-9 rounded-xl border flex items-center justify-center ${cond.bg}`}>
                  <HeartPulse className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-display font-bold text-sm text-slate-900 group-hover:text-brand-blue">{cond.title}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{cond.sub}</div>
                </div>
              </Link>
            ))}
          </div>

          <div className="rounded-2xl bg-white/90 border border-emerald-200 px-4 py-3 flex items-start gap-3 text-xs text-slate-700">
            <Stethoscope className="w-4 h-4 text-brand-green shrink-0 mt-0.5" />
            <p>
              <strong>Veterinary Guidance Note:</strong> Therapeutic diets support specific organ and metabolic needs. Please consult your veterinarian or Dr. Venky&apos;s Animal Hospital team before starting or switching a prescription diet.
            </p>
          </div>
        </div>
      </section>

      {/* 6. LIGHT VET SPOTLIGHT SPLIT FEATURE + INTERACTIVE QUICK-BUY CARD */}
      {spotlightProduct && (
        <section className="relative overflow-hidden bg-gradient-to-br from-emerald-100/85 via-teal-50/90 to-orange-100/75 border-y border-emerald-300/80 text-slate-900 py-14">
          <PawPrint className="w-36 h-36 text-brand-green/[0.06] absolute -top-6 -left-6 -rotate-12 pointer-events-none" />
          <PawPrint className="w-40 h-40 text-brand-orange/[0.06] absolute -bottom-8 right-10 -rotate-12 pointer-events-none" />

          <div className="relative z-10 max-w-7xl mx-auto px-4 grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-emerald-200 text-xs font-bold text-brand-green-dark shadow-sm">
                <Award className="w-4 h-4 text-brand-orange" /> Vet Spotlight
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold leading-tight text-slate-900">
                Everything Your Pet Needs — All in One Place
              </h2>
              <p className="text-slate-600 text-sm leading-relaxed max-w-lg">
                From breed-specific diets and prescription veterinary nutrition to gentle grooming and enrichment toys — every item is stored in climate-controlled shelves with strict FEFO batch tracking.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link href="/shop" className="px-6 py-3 rounded-full bg-brand-orange hover:bg-brand-orange-dark text-white font-bold text-xs shadow-md">
                  Browse Full Catalogue →
                </Link>
                <a href="https://drvenkysanimalhospital.com/" target="_blank" rel="noreferrer" className="px-6 py-3 rounded-full bg-white hover:bg-emerald-50 border border-emerald-200 text-brand-green-dark font-semibold text-xs shadow-sm">
                  Visit Animal Hospital
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="bg-white text-slate-900 rounded-[28px] p-6 shadow-xl border border-slate-200/80 max-w-md mx-auto">
                <div className="flex items-center justify-between mb-3">
                  <span className="px-3 py-1 rounded-full bg-brand-orange-soft text-brand-orange-dark text-[11px] font-extrabold">
                    Vet Pick
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-500">
                    <Star className="w-3.5 h-3.5 fill-amber-400" /> {Number(spotlightProduct.rating_avg || 4.9).toFixed(1)} (Verified)
                  </span>
                </div>

                <Link href={`/product/${spotlightProduct.slug}`} className="block aspect-[4/3] bg-slate-50 rounded-2xl p-4 mb-4">
                  <img src={spotImg} alt={spotlightProduct.name} className="w-full h-full object-contain" />
                </Link>

                {spotVariants.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {spotVariants.map((v: any, idx: number) => (
                      <button
                        key={v.id}
                        onClick={() => setSpotVariantIdx(idx)}
                        className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
                          idx === spotVariantIdx ? 'bg-brand-green text-white border-brand-green' : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {v.size_label || v.variant_name}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-start justify-between gap-3 mb-4">
                  <div>
                    <Link href={`/product/${spotlightProduct.slug}`} className="font-display font-bold text-base text-slate-900 hover:text-brand-green">
                      {spotlightProduct.name}
                    </Link>
                    <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">{spotlightProduct.short_description}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-lg font-extrabold text-slate-900 tabular-nums">{formatINR(spotPrice)}</div>
                    {spotMrp > spotPrice && <div className="text-xs text-slate-400 line-through tabular-nums">{formatINR(spotMrp)}</div>}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center border border-slate-200 rounded-full bg-slate-50 px-2">
                    <button onClick={() => setSpotQty(Math.max(1, spotQty - 1))} className="px-2.5 py-2 font-bold text-sm">-</button>
                    <span className="px-2 text-xs font-bold">{spotQty}</span>
                    <button onClick={() => setSpotQty(spotQty + 1)} className="px-2.5 py-2 font-bold text-sm">+</button>
                  </div>
                  <button
                    onClick={() =>
                      spotVariant &&
                      addToCart(
                        {
                          productId: spotlightProduct.id,
                          variantId: spotVariant.id,
                          slug: spotlightProduct.slug,
                          name: spotlightProduct.name,
                          variantName: spotVariant.variant_name,
                          sku: spotVariant.sku,
                          price: spotPrice,
                          mrp: spotMrp,
                          image: spotImg,
                        },
                        spotQty,
                      )
                    }
                    className="flex-1 py-3 rounded-full bg-brand-orange hover:bg-brand-orange-dark text-white font-bold text-xs shadow-md inline-flex items-center justify-center gap-2 transition"
                  >
                    <ShoppingBag className="w-4 h-4" /> Add to Cart
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 5. WARM CREAM EDITORIAL BAND: SHOP BY CATEGORY + TRUSTED BY PET OWNERS */}
      <section className="bg-[#F6EFE6] py-14 space-y-14">
        {/* Shop by Category — Visual Product Medallions + Pet Filter */}
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#0B6B44]">Curated Aisles</p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">Shop by Category</h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {([
                ['all', 'All Pets'],
                ['dog', 'Dogs'],
                ['cat', 'Cats'],
              ] as const).map(([key, lbl]) => (
                <button
                  key={key}
                  onClick={() => setCatPetFilter(key)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
                    catPetFilter === key
                      ? 'bg-[#0B6B44] text-white shadow-sm'
                      : 'bg-white text-slate-700 border border-amber-900/10 hover:border-[#0B6B44]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
              <Link href="/shop" className="ml-2 text-xs font-bold text-[#0B6B44] hover:underline">
                View all →
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4">
            {[
              {
                slug: 'dog-food',
                name: 'Dog Food',
                sub: 'Breed & Puppy',
                pet: 'dog',
                img: '/images/pet-dog.jpg',
                ring: 'bg-sky-50 group-hover:ring-brand-blue/40',
              },
              {
                slug: 'cat-food',
                name: 'Cat Food',
                sub: 'Dry & Gravies',
                pet: 'cat',
                img: '/images/pet-cat.jpg',
                ring: 'bg-orange-50 group-hover:ring-brand-orange/40',
              },
              {
                slug: 'veterinary-diets',
                name: 'Vet Diets',
                sub: 'Clinical Care',
                pet: 'all',
                img: '/images/vet-hospital.jpg',
                ring: 'bg-teal-50 group-hover:ring-teal-500/40',
              },
              {
                slug: 'treats',
                name: 'Treats',
                sub: 'Real Meat Jerky',
                pet: 'dog',
                img: '/images/pet-dog.jpg',
                ring: 'bg-amber-50 group-hover:ring-amber-500/40',
              },
              {
                slug: 'grooming',
                name: 'Grooming',
                sub: 'Wipes & Shampoos',
                pet: 'all',
                img: '/images/pet-cat.jpg',
                ring: 'bg-purple-50 group-hover:ring-purple-400/40',
              },
              {
                slug: 'healthcare',
                name: 'Medicine',
                sub: 'Sprays & Tonics',
                pet: 'all',
                img: '/images/vet-hospital.jpg',
                ring: 'bg-rose-50 group-hover:ring-rose-400/40',
              },
              {
                slug: 'beds',
                name: 'Beds & Gear',
                sub: 'Beds, Toys & Bowls',
                pet: 'all',
                img: '/images/pet-bed.jpg',
                ring: 'bg-indigo-50 group-hover:ring-indigo-400/40',
              },
            ]
              .filter((c) => catPetFilter === 'all' || c.pet === catPetFilter || c.pet === 'all')
              .map((cat) => {
                const liveCat = categories.find((x) => x.slug === cat.slug);
                return (
                  <Link
                    key={cat.slug}
                    href={`/${cat.slug}`}
                    className="group bg-white rounded-3xl p-4 border border-amber-900/10 hover:border-brand-green hover:shadow-lg transition-all duration-300 flex flex-col items-center text-center"
                  >
                    <div className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full ${cat.ring} ring-2 ring-transparent p-1 flex items-center justify-center overflow-hidden transition-all duration-300 group-hover:scale-105`}>
                      <img src={cat.img} alt={cat.name} className="w-full h-full object-cover rounded-full" loading="lazy" />
                    </div>
                    <span className="font-display font-bold text-xs sm:text-sm text-slate-900 group-hover:text-[#0B6B44] mt-3">
                      {cat.name}
                    </span>
                    <span className="text-[11px] text-slate-500 mt-0.5">{cat.sub}</span>
                    {liveCat?.product_count ? (
                      <span className="mt-2 px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold text-slate-600 group-hover:bg-brand-green-soft group-hover:text-brand-green-dark transition">
                        {liveCat.product_count} {liveCat.product_count === 1 ? 'item' : 'items'}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
          </div>
        </div>

        {/* Trusted by Pet Owners — Interactive Carousel */}
        <div
          className="max-w-7xl mx-auto px-4"
          onMouseEnter={() => setReviewPaused(true)}
          onMouseLeave={() => setReviewPaused(false)}
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-amber-900/10 text-[11px] font-bold text-[#0B6B44] mb-2">
                <Star className="w-3.5 h-3.5 fill-[#FACC15] text-[#FACC15]" /> 4.9 / 5 Average Rating • Verified Pet Parents
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">Trusted by Pet Owners</h2>
              <p className="text-xs text-slate-600 mt-1">Real stories from dog, cat, and bird parents across Hyderabad and India.</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous reviews"
                onClick={() => {
                  setReviewPage((p) => (p - 1 + reviewPages) % reviewPages);
                  setReviewIndex((i) => (i - 1 + TESTIMONIALS.length) % TESTIMONIALS.length);
                }}
                className="w-10 h-10 rounded-full bg-white border border-amber-900/15 flex items-center justify-center text-slate-700 hover:bg-[#0B6B44] hover:text-white transition shadow-sm"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next reviews"
                onClick={() => {
                  setReviewPage((p) => (p + 1) % reviewPages);
                  setReviewIndex((i) => (i + 1) % TESTIMONIALS.length);
                }}
                className="w-10 h-10 rounded-full bg-white border border-amber-900/15 flex items-center justify-center text-slate-700 hover:bg-[#0B6B44] hover:text-white transition shadow-sm"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mobile & Tablet: 1-by-1 Carousel */}
          <div className="lg:hidden">
            {(() => {
              const t = TESTIMONIALS[reviewIndex];
              return (
                <div className="bg-white rounded-3xl p-6 shadow-sm border border-amber-900/10 flex flex-col justify-between space-y-5">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <Quote className="w-7 h-7 text-[#0B6B44]" />
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                        Verified Buyer
                      </span>
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
                  </div>
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-full bg-[#0B6B44] text-white font-bold text-xs flex items-center justify-center shrink-0">
                        {t.initials}
                      </div>
                      <div>
                        <div className="font-display font-bold text-xs text-slate-900">{t.name}</div>
                        <div className="text-[11px] text-slate-500">{t.pet} • {t.city.split(',')[0]}</div>
                      </div>
                    </div>
                    <div className="flex text-brand-orange shrink-0">
                      {[1, 2, 3, 4, 5].map((s) => <Star key={s} className="w-3.5 h-3.5 fill-current" />)}
                    </div>
                  </div>
                </div>
              );
            })()}
            <div className="flex items-center justify-center gap-2 mt-5">
              {TESTIMONIALS.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Review ${idx + 1}`}
                  onClick={() => setReviewIndex(idx)}
                  className={`h-2 rounded-full transition-all ${
                    reviewIndex === idx ? 'w-7 bg-[#0B6B44]' : 'w-2 bg-amber-900/20 hover:bg-amber-900/40'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Desktop: 3-up Carousel */}
          <div className="hidden lg:block">
            <div className="grid grid-cols-3 gap-5 transition-all duration-300">
              {TESTIMONIALS.slice(reviewPage * 3, reviewPage * 3 + 3).map((t, i) => (
                <div
                  key={`${reviewPage}-${i}`}
                  className="bg-white rounded-3xl p-6 shadow-sm border border-amber-900/10 hover:border-[#0B6B44]/40 hover:shadow-md transition flex flex-col justify-between space-y-5"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <Quote className="w-7 h-7 text-[#0B6B44]" />
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                        Verified Buyer
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-full bg-[#0B6B44] text-white font-bold text-xs flex items-center justify-center shrink-0">
                        {t.initials}
                      </div>
                      <div>
                        <div className="font-display font-bold text-xs text-slate-900">{t.name}</div>
                        <div className="text-[11px] text-slate-500">{t.pet} • {t.city.split(',')[0]}</div>
                      </div>
                    </div>
                    <div className="flex text-brand-orange shrink-0">
                      {[1, 2, 3, 4, 5].map((s) => <Star key={s} className="w-3.5 h-3.5 fill-current" />)}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-center gap-2 mt-6">
              {Array.from({ length: reviewPages }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Review page ${idx + 1}`}
                  onClick={() => setReviewPage(idx)}
                  className={`h-2 rounded-full transition-all ${
                    reviewPage === idx ? 'w-7 bg-[#0B6B44]' : 'w-2 bg-amber-900/20 hover:bg-amber-900/40'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 6. POPULAR BRANDS */}
      <section className="max-w-7xl mx-auto px-4 py-12">
        <div className="flex items-end justify-between mb-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-brand-blue">100% Authentic Sourcing</p>
            <h2 className="font-display text-2xl font-bold text-slate-900">Popular Brands</h2>
          </div>
          <Link href="/brands" className="text-sm font-semibold text-brand-blue hover:underline">All {brands.length} brands →</Link>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-8 gap-3">
          {brands.slice(0, 16).map((b) => (
            <Link
              key={b.id}
              href={`/shop?brand=${b.slug}`}
              className="bg-white rounded-2xl border border-slate-200 p-3 flex items-center justify-center hover:border-[#0B6B44] hover:shadow-md transition"
            >
              {b.logo_url ? (
                <img src={b.logo_url} alt={b.name} className="h-11 w-full object-contain" loading="lazy" />
              ) : (
                <span className="text-xs font-bold text-slate-700">{b.name}</span>
              )}
            </Link>
          ))}
        </div>
      </section>

      {/* 7. MOMENTS FROM OUR COMMUNITY (@drvenkyspetstore_) */}
      <section className="max-w-7xl mx-auto px-4 py-8">
        <div className="text-center space-y-2 mb-8">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">Moments from Our Community</h2>
          <p className="text-xs text-slate-500">Share your pet&apos;s happy moments with us on Instagram</p>
          <a
            href="https://instagram.com/drvenkyspetstore_"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-brand-orange text-white text-xs font-bold shadow-sm hover:bg-brand-orange-dark transition"
          >
            <Instagram className="w-3.5 h-3.5" /> @drvenkyspetstore_
          </a>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="rounded-3xl overflow-hidden bg-slate-100 aspect-square">
            <img src="https://drvenkys.b-cdn.net/uploads/products/1794985042107_354062.webp" alt="Community" className="w-full h-full object-cover" />
          </div>
          <div className="relative overflow-hidden rounded-3xl bg-[#0B6B44] text-white p-6 flex flex-col justify-between aspect-square">
            <PawPrint className="w-24 h-24 text-white/[0.07] absolute -top-4 -right-4 -rotate-12 pointer-events-none" />
            <PawPrint className="w-20 h-20 text-white/[0.06] absolute -bottom-4 -left-4 rotate-12 pointer-events-none" />
            <Quote className="relative z-10 w-7 h-7 text-[#FACC15]" />
            <p className="relative z-10 text-sm font-display font-bold leading-snug">
              &ldquo;Switching to vet-curated nutrition made a visible difference in Bruno&apos;s coat and energy in just 3 weeks.&rdquo;
            </p>
            <span className="relative z-10 text-xs text-emerald-200">— Hyderabad Pet Parent</span>
          </div>
          <div className="rounded-3xl overflow-hidden bg-slate-100 aspect-square">
            <img src="https://drvenkys.b-cdn.net/uploads/products/1792321381941_901565.webp" alt="Community" className="w-full h-full object-cover" />
          </div>
          <div className="rounded-3xl overflow-hidden bg-slate-100 aspect-square">
            <img src="https://drvenkys.b-cdn.net/uploads/products/1771479683253_772298.webp" alt="Community" className="w-full h-full object-cover" />
          </div>
        </div>
      </section>

      {/* 8. RECENTLY VIEWED & PET CARE GUIDES */}
      {recentProds.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 py-8">
          <h2 className="font-display text-2xl font-bold text-slate-900 mb-5">Recently Viewed</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {recentProds.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}

      <section className="max-w-7xl mx-auto px-4 py-8">
        <div className="bg-slate-50 rounded-3xl border border-slate-200 p-6 md:p-8">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#0B6B44]" />
              <h2 className="font-display text-xl font-bold text-slate-900">Vet-Reviewed Pet Care Guides</h2>
            </div>
            <Link href="/blogs" className="text-xs font-bold text-brand-blue hover:underline">All guides →</Link>
          </div>
          <div className="grid md:grid-cols-3 gap-4">
            {(cms?.blogs || []).slice(0, 3).map((b: any) => (
              <Link key={b.id} href={`/blogs/${b.slug}`} className="group rounded-2xl bg-white border border-slate-200 p-5 hover:border-[#0B6B44] transition">
                <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-brand-green-soft text-brand-green-dark uppercase mb-2">
                  {b.pet_type}
                </span>
                <h3 className="font-display font-bold text-sm text-slate-900 group-hover:text-[#0B6B44] line-clamp-2">{b.title}</h3>
                <p className="text-xs text-slate-500 mt-1.5 line-clamp-2">{b.excerpt}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 9. VETERINARY EXPERTISE & PRODUCT SELECTION BLOCK (ABOVE FOOTER) */}
      <section className="max-w-7xl mx-auto px-4 py-8">
        <div className="rounded-[32px] bg-gradient-to-br from-[#F8FAFC] via-white to-emerald-50/70 border border-emerald-200/80 p-6 sm:p-10 shadow-sm">
          <div className="grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 grid grid-cols-2 gap-3">
              <div className="col-span-2 overflow-hidden rounded-2xl border border-slate-200 shadow-sm">
                <img
                  src="/images/vet-hospital.jpg"
                  alt="Dr. Venky's Animal Hospital & Pet Store Interior"
                  className="w-full h-52 sm:h-60 object-cover"
                  loading="lazy"
                />
              </div>
              <div className="overflow-hidden rounded-2xl border border-slate-200 shadow-sm">
                <img
                  src="/images/pet-dog.jpg"
                  alt="Healthy Canine Care"
                  className="w-full h-44 sm:h-48 object-cover object-top"
                  loading="lazy"
                />
              </div>
              <div className="overflow-hidden rounded-2xl border border-slate-200 shadow-sm">
                <img
                  src="/images/pet-cat.jpg"
                  alt="Healthy Feline Care"
                  className="w-full h-44 sm:h-48 object-cover object-top"
                  loading="lazy"
                />
              </div>
            </div>

            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-brand-green-dark">
                <Stethoscope className="w-4 h-4 text-brand-orange" /> Veterinary Expertise &amp; Clinical Standards
              </div>

              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight">
                Guided by Dr. Venky&apos;s Animal Hospital — Trusted Clinical Nutrition
              </h2>

              <p className="text-sm text-slate-600 leading-relaxed">
                Led by qualified veterinary practitioners (<strong>BVSc &amp; AH, MVSc</strong>) at Dr. Venky&apos;s Animal Hospital in Sun City, Hyderabad, our store bridges clinical veterinary medicine and everyday pet care.
              </p>

              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-1">
                  <div className="font-bold text-slate-900 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-brand-green" /> How We Select Products
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    Every diet, supplement, and grooming formula is vetted for AAFCO/FEDIAF standards, authentic manufacturer sourcing, and transparent ingredient labels.
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-1">
                  <div className="font-bold text-slate-900 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-brand-orange" /> Freshness &amp; FEFO Storage
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    Stored in climate-controlled hospital-adjacent shelves with First-Expired-First-Out (FEFO) batch tracking so your pet always receives fresh stock.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="https://drvenkysanimalhospital.com/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-brand-green hover:bg-brand-green-dark text-white text-xs font-bold shadow-md transition"
                >
                  <Building2 className="w-4 h-4" /> Visit Dr. Venky&apos;s Animal Hospital <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <Link
                  href="/veterinary-diets"
                  className="inline-flex items-center gap-1.5 px-5 py-3 rounded-full bg-orange-50 hover:bg-orange-100 border border-orange-200 text-brand-orange-dark text-xs font-bold transition"
                >
                  Browse Vet Diets →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 10. WHATSAPP SUPPORT CTA (LIGHT PALETTE) */}
      <section className="max-w-7xl mx-auto px-4 pb-8">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-emerald-100/90 via-teal-50/90 to-orange-100/85 border border-emerald-300/80 text-slate-900 p-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <PawPrint className="w-32 h-32 text-brand-green/[0.06] absolute -top-6 -left-4 -rotate-12 pointer-events-none" />
          <PawPrint className="w-36 h-36 text-brand-orange/[0.06] absolute -bottom-8 -right-6 rotate-12 pointer-events-none" />
          <div className="relative z-10">
            <h2 className="font-display text-2xl font-bold text-slate-900">Need help picking the right food or checking store stock?</h2>
            <p className="text-slate-600 text-sm mt-1">Message our Hyderabad pet store team directly on WhatsApp (9:00 AM – 9:00 PM IST).</p>
          </div>
          <a
            href="https://wa.me/917386090707"
            target="_blank"
            rel="noreferrer"
            className="relative z-10 inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-brand-orange hover:bg-brand-orange-dark text-white font-bold text-sm shadow-md transition shrink-0"
          >
            <MessageCircle className="w-4 h-4" /> WhatsApp +91 73860 90707
          </a>
        </div>
      </section>
    </div>
  );
}
