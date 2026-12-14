'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bird,
  BookOpen,
  Cat,
  CheckCircle2,
  Dog,
  HeartPulse,
  Instagram,
  MessageCircle,
  PawPrint,
  Quote,
  ShieldCheck,
  ShoppingBag,
  Star,
  Tag,
} from 'lucide-react';
import { apiFetch, formatINR } from '@/lib/api';
import { ProductCard } from '@/components/ProductCard';
import { useStore } from '@/lib/store';

const FILTER_TABS = [
  { label: 'All', slug: 'all' },
  { label: 'Dog Food', slug: 'dog-food' },
  { label: 'Cat Food', slug: 'cat-food' },
  { label: 'Bird Food', slug: 'bird-food' },
  { label: 'Vet Diets', slug: 'veterinary-diets' },
  { label: 'Treats', slug: 'treats' },
  { label: 'Grooming', slug: 'grooming' },
  { label: 'Healthcare', slug: 'healthcare' },
];

export default function HomePage() {
  const { addToCart, recentlyViewed } = useStore();
  const [products, setProducts] = useState<any[]>([]);
  const [brands, setBrands] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [catPetFilter, setCatPetFilter] = useState<'all' | 'dog' | 'cat' | 'bird'>('all');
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
      image: 'https://drvenkys.b-cdn.net/uploads/products/1793797451458_228701.webp',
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
      badge: 'Avian Care',
      title: 'Dust-Free Bird Seed & Pellets',
      subtitle: 'Budgies, Cockatiels & Lovebirds',
      cta: 'Shop Bird Supplies',
      href: '/birds',
      image: '/images/bird-food.jpg',
      bg: 'from-emerald-50 via-white to-teal-50',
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
      {/* 1. CONTAINED FOREST-GREEN EDITORIAL HERO */}
      <section className="max-w-7xl mx-auto px-4 pt-5 pb-10">
        <div className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-[#0B6B44] via-[#095E3B] to-[#06472C] text-white p-7 sm:p-11 lg:p-14 shadow-2xl shadow-emerald-950/15">
          {/* Subtle decorative paw watermarks */}
          <PawPrint className="w-40 h-40 text-white/[0.05] absolute -top-6 -left-6 -rotate-12 pointer-events-none" />
          <PawPrint className="w-56 h-56 text-white/[0.04] absolute bottom-2 left-1/3 rotate-12 pointer-events-none" />

          <div className="relative grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-emerald-100">
                <ShieldCheck className="w-4 h-4 text-[#FACC15]" />
                Veterinary-Curated • Dr. Venky&apos;s Animal Hospital, Hyderabad
              </div>

              <h1 className="font-display text-3xl sm:text-5xl lg:text-[52px] font-extrabold tracking-tight leading-[1.08]">
                {heroBanner?.title || 'Everything Your Pet Needs For A Happier & Healthier Life'}
              </h1>

              <p className="text-emerald-100/90 text-sm sm:text-base max-w-xl leading-relaxed">
                {heroBanner?.subtitle ||
                  'We believe pets deserve more than just care — they deserve authentic nutrition, veterinary-trusted essentials, and same-day Hyderabad delivery.'}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href={heroBanner?.cta_href || '/shop'}
                  className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-brand-orange hover:bg-brand-orange-dark text-white font-bold text-sm shadow-lg shadow-orange-950/30 transition active:scale-95"
                >
                  {heroBanner?.cta_label || 'Shop Premium Collection'} <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/veterinary-diets"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-sm transition"
                >
                  <HeartPulse className="w-4 h-4 text-[#FACC15]" /> Vet Diets
                </Link>
              </div>

              {/* Social proof avatar stack + 4.9/5 */}
              <div className="flex items-center gap-3.5 pt-2">
                <div className="flex -space-x-2.5">
                  {['PS', 'KR', 'AR', 'MK'].map((initials, i) => (
                    <div
                      key={initials}
                      className={`w-9 h-9 rounded-full border-2 border-[#095E3B] flex items-center justify-center text-[11px] font-bold ${
                        ['bg-amber-300 text-slate-900', 'bg-sky-300 text-slate-900', 'bg-orange-300 text-slate-900', 'bg-emerald-300 text-slate-900'][i]
                      }`}
                    >
                      {initials}
                    </div>
                  ))}
                </div>
                <div className="text-xs">
                  <div className="flex items-center gap-1 font-bold text-white">
                    <Star className="w-3.5 h-3.5 fill-[#FACC15] text-[#FACC15]" /> Rated 4.9/5
                  </div>
                  <div className="text-emerald-100/80">Loved by 12,000+ Hyderabad Pet Parents</div>
                </div>
              </div>
            </div>

            {/* Right Editorial Interactive Hero Carousel */}
            <div
              className="lg:col-span-5 relative flex items-center justify-center"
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

      {/* 2. BEST DEALS FOR HAPPY PETS — 3-CARD PROMO STRIP */}
      <section className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">Best Deals for Happy Pets</h2>
          <div className="hidden sm:flex items-center gap-2">
            <Link href="/offers" className="w-9 h-9 rounded-full border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100">
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <Link href="/offers" className="w-9 h-9 rounded-full border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100">
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {/* Deal 1: Sunny Yellow */}
          <Link href="/dog-food" className="group relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#FACC15] to-[#F59E0B] p-6 text-slate-900 flex flex-col justify-between min-h-[205px] hover:shadow-xl transition">
            <PawPrint className="w-24 h-24 text-slate-900/[0.06] absolute -top-4 left-1/3 -rotate-12 pointer-events-none" />
            <PawPrint className="w-20 h-20 text-slate-900/[0.05] absolute -bottom-4 left-6 rotate-12 pointer-events-none" />
            <img
              src="https://drvenkys.b-cdn.net/uploads/products/1793797451458_228701.webp"
              alt="Premium Dog Food"
              className="w-28 h-28 object-contain absolute right-3 bottom-3 opacity-85 group-hover:scale-105 transition-transform duration-300 pointer-events-none drop-shadow-md rounded-xl"
            />
            <div className="relative z-10 flex items-start justify-between gap-4">
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-brand-orange text-white text-[10px] font-extrabold uppercase mb-2">
                  Discount
                </span>
                <h3 className="font-display text-xl font-extrabold leading-tight">Premium Pet<br />Essentials</h3>
                <p className="text-xs font-medium text-slate-800/85 mt-1 max-w-[160px]">Royal Canin, Farmina &amp; VetLife</p>
              </div>
              <div className="w-14 h-14 rounded-full bg-white/95 flex flex-col items-center justify-center shadow-sm shrink-0">
                <span className="text-base font-extrabold leading-none">20%</span>
                <span className="text-[9px] font-bold uppercase">Off</span>
              </div>
            </div>
            <span className="relative z-10 mt-5 inline-flex w-fit items-center gap-1.5 px-4 py-2 rounded-full bg-slate-900 text-white text-xs font-bold group-hover:bg-slate-800">
              Shop Now <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          {/* Deal 2: Forest Green */}
          <Link href="/beds" className="group relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#0D6E48] to-[#06472C] p-6 text-white flex flex-col justify-between min-h-[205px] hover:shadow-xl transition">
            <PawPrint className="w-24 h-24 text-white/[0.07] absolute -top-4 left-1/3 -rotate-12 pointer-events-none" />
            <PawPrint className="w-20 h-20 text-white/[0.06] absolute -bottom-4 left-6 rotate-12 pointer-events-none" />
            <img
              src="/images/pet-bed.jpg"
              alt="Orthopedic Pet Bed"
              className="w-28 h-28 object-cover absolute right-3 bottom-3 opacity-95 group-hover:scale-105 transition-transform duration-300 pointer-events-none drop-shadow-md rounded-2xl"
            />
            <div className="relative z-10 flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-xl font-extrabold leading-tight">Sleep Better,<br />Every Day</h3>
                <p className="text-xs text-emerald-100/90 mt-1 max-w-[165px]">Orthopedic beds &amp; soft comfort</p>
              </div>
              <div className="w-14 h-14 rounded-full bg-[#FACC15] text-slate-900 flex flex-col items-center justify-center shadow-sm shrink-0">
                <span className="text-base font-extrabold leading-none">30%</span>
                <span className="text-[9px] font-bold uppercase">Off</span>
              </div>
            </div>
            <span className="relative z-10 mt-5 inline-flex w-fit items-center gap-1.5 px-4 py-2 rounded-full bg-brand-orange text-white text-xs font-bold group-hover:bg-brand-orange-dark">
              Shop Now <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          {/* Deal 3: Brand Orange */}
          <Link href="/offers" className="group relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#FD7101] to-[#EA580C] p-6 text-white flex flex-col justify-between min-h-[205px] hover:shadow-xl transition">
            <PawPrint className="w-24 h-24 text-white/[0.08] absolute -top-4 left-1/3 -rotate-12 pointer-events-none" />
            <PawPrint className="w-20 h-20 text-white/[0.07] absolute -bottom-4 left-6 rotate-12 pointer-events-none" />
            <img
              src="https://drvenkys.b-cdn.net/uploads/products/1782213189125_551860.webp"
              alt="Cat & Dog Offers"
              className="w-28 h-28 object-contain absolute right-3 bottom-3 opacity-90 group-hover:scale-105 transition-transform duration-300 pointer-events-none drop-shadow-md rounded-xl"
            />
            <div className="relative z-10 flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-xl font-extrabold leading-tight">Limited-Time<br />Offers</h3>
                <p className="text-xs text-orange-100 mt-1 max-w-[165px]">Code VENKY10 • Free Ship ₹999+</p>
              </div>
              <div className="w-14 h-14 rounded-full bg-white/20 border border-white/30 flex items-center justify-center shrink-0">
                <Tag className="w-5 h-5 text-[#FACC15]" />
              </div>
            </div>
            <span className="relative z-10 mt-5 inline-flex w-fit items-center gap-1.5 px-4 py-2 rounded-full bg-[#FACC15] text-slate-900 text-xs font-extrabold group-hover:bg-yellow-300">
              Explore Deals <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </div>
      </section>

      {/* 3. OUR BESTSELLERS WITH INTERACTIVE FILTER PILLS */}
      <section className="max-w-7xl mx-auto px-4 py-10">
        <div className="text-center max-w-2xl mx-auto mb-7">
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900">Our Bestsellers</h2>
          <p className="text-sm text-slate-500 mt-1.5">
            Hand-picked, batch-verified nutrition and everyday essentials loved by dogs, cats, and birds across India.
          </p>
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
                      ? 'bg-[#0B6B44] text-white shadow-sm'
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
            {filteredBestsellers.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        )}
      </section>

      {/* 4. FOREST GREEN SPLIT FEATURE + INTERACTIVE QUICK-BUY CARD */}
      {spotlightProduct && (
        <section className="relative overflow-hidden bg-[#0B6B44] text-white py-14">
          {/* Subtle decorative paw-print background pattern */}
          <PawPrint className="w-36 h-36 text-white/[0.06] absolute -top-6 -left-6 -rotate-12 pointer-events-none" />
          <PawPrint className="w-28 h-28 text-white/[0.05] absolute top-10 left-1/3 rotate-12 pointer-events-none" />
          <PawPrint className="w-48 h-48 text-white/[0.05] absolute -bottom-10 left-16 rotate-45 pointer-events-none" />
          <PawPrint className="w-40 h-40 text-white/[0.06] absolute -top-8 right-10 -rotate-12 pointer-events-none" />
          <PawPrint className="w-32 h-32 text-white/[0.05] absolute bottom-4 right-1/4 -rotate-45 pointer-events-none" />

          <div className="relative z-10 max-w-7xl mx-auto px-4 grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-xs font-bold text-[#FACC15]">
                <Award className="w-4 h-4" /> Vet Spotlight
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold leading-tight">
                Everything Your Pet Needs — All in One Place
              </h2>
              <p className="text-emerald-100/90 text-sm leading-relaxed max-w-lg">
                From breed-specific diets and prescription veterinary nutrition to gentle grooming and enrichment toys — every item is stored in climate-controlled shelves with strict FEFO batch tracking.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link href="/shop" className="px-6 py-3 rounded-full bg-brand-orange hover:bg-brand-orange-dark text-white font-bold text-xs shadow-lg">
                  Browse Full Catalogue →
                </Link>
                <a href="https://drvenkysanimalhospital.com/" target="_blank" rel="noreferrer" className="px-6 py-3 rounded-full bg-white/10 hover:bg-white/20 text-white font-semibold text-xs">
                  Visit Animal Hospital
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="bg-white text-slate-900 rounded-[28px] p-6 shadow-2xl max-w-md mx-auto">
                <div className="flex items-center justify-between mb-3">
                  <span className="px-3 py-1 rounded-full bg-[#FACC15] text-slate-900 text-[11px] font-extrabold">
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
                          idx === spotVariantIdx ? 'bg-[#0B6B44] text-white border-[#0B6B44]' : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {v.size_label || v.variant_name}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-start justify-between gap-3 mb-4">
                  <div>
                    <Link href={`/product/${spotlightProduct.slug}`} className="font-display font-bold text-base text-slate-900 hover:text-[#0B6B44]">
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
                ['bird', 'Birds'],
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

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-4">
            {[
              {
                slug: 'dog-food',
                name: 'Dog Food',
                sub: 'Breed & Puppy',
                pet: 'dog',
                img: 'https://drvenkys.b-cdn.net/uploads/products/1793797451458_228701.webp',
                ring: 'bg-sky-50 group-hover:ring-brand-blue/40',
              },
              {
                slug: 'cat-food',
                name: 'Cat Food',
                sub: 'Dry & Gravies',
                pet: 'cat',
                img: 'https://drvenkys.b-cdn.net/uploads/products/1782213189125_551860.webp',
                ring: 'bg-orange-50 group-hover:ring-brand-orange/40',
              },
              {
                slug: 'bird-food',
                name: 'Bird Food',
                sub: 'Seeds & Pellets',
                pet: 'bird',
                img: '/images/bird-food.jpg',
                ring: 'bg-emerald-50 group-hover:ring-brand-green/40',
              },
              {
                slug: 'veterinary-diets',
                name: 'Vet Diets',
                sub: 'Clinical Care',
                pet: 'all',
                img: 'https://drvenkys.b-cdn.net/uploads/products/1793797451458_228701.webp',
                ring: 'bg-teal-50 group-hover:ring-teal-500/40',
              },
              {
                slug: 'treats',
                name: 'Treats',
                sub: 'Real Meat Jerky',
                pet: 'dog',
                img: 'https://drvenkys.b-cdn.net/uploads/products/1782213595364_668287.webp',
                ring: 'bg-amber-50 group-hover:ring-amber-500/40',
              },
              {
                slug: 'grooming',
                name: 'Grooming',
                sub: 'Wipes & Shampoos',
                pet: 'all',
                img: 'https://drvenkys.b-cdn.net/uploads/products/1784202797495_167275.webp',
                ring: 'bg-purple-50 group-hover:ring-purple-400/40',
              },
              {
                slug: 'healthcare',
                name: 'Healthcare',
                sub: 'Sprays & Tonics',
                pet: 'all',
                img: 'https://drvenkys.b-cdn.net/uploads/products/1787119446384_176454.webp',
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
                    className="group bg-white rounded-3xl p-4 border border-amber-900/10 hover:border-[#0B6B44] hover:shadow-lg transition-all duration-300 flex flex-col items-center text-center"
                  >
                    <div className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full ${cat.ring} ring-2 ring-transparent p-2.5 flex items-center justify-center overflow-hidden transition-all duration-300 group-hover:scale-105`}>
                      <img src={cat.img} alt={cat.name} className="w-full h-full object-contain" loading="lazy" />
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
            <img src="https://drvenkys.b-cdn.net/uploads/products/1793797451458_228701.webp" alt="Community" className="w-full h-full object-cover" />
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
            <img src="https://drvenkys.b-cdn.net/uploads/products/1795773104188_978243.webp" alt="Community" className="w-full h-full object-cover" />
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

      {/* 9. WHATSAPP SUPPORT CTA */}
      <section className="max-w-7xl mx-auto px-4 pb-8">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0B6B44] to-emerald-800 text-white p-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <PawPrint className="w-32 h-32 text-white/[0.06] absolute -top-6 -left-4 -rotate-12 pointer-events-none" />
          <PawPrint className="w-24 h-24 text-white/[0.05] absolute -bottom-6 left-1/3 rotate-12 pointer-events-none" />
          <PawPrint className="w-28 h-28 text-white/[0.06] absolute -top-4 right-1/4 -rotate-45 pointer-events-none" />
          <PawPrint className="w-36 h-36 text-white/[0.05] absolute -bottom-8 -right-6 rotate-12 pointer-events-none" />
          <div className="relative z-10">
            <h2 className="font-display text-2xl font-bold">Need help picking the right food or checking store stock?</h2>
            <p className="text-emerald-100 text-sm mt-1">Message our Hyderabad pet store team directly on WhatsApp (9:00 AM – 9:00 PM IST).</p>
          </div>
          <a
            href="https://wa.me/917386090707"
            target="_blank"
            rel="noreferrer"
            className="relative z-10 inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white text-[#0B6B44] font-bold text-sm shadow-lg hover:bg-emerald-50 transition shrink-0"
          >
            <MessageCircle className="w-4 h-4" /> WhatsApp +91 73860 90707
          </a>
        </div>
      </section>
    </div>
  );
}
