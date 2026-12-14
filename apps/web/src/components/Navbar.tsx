'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Award,
  Bird,
  Bone,
  Cat,
  Dog,
  Flame,
  Heart,
  HeartPulse,
  LayoutDashboard,
  Menu,
  PhoneCall,
  Scale,
  Scissors,
  Search,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Store,
  Truck,
  User,
  X,
} from 'lucide-react';
import { apiFetch, FALLBACK_LOGO, formatINR, LOGO_FULL_SRC } from '@/lib/api';
import { useStore } from '@/lib/store';

const NAV_LINKS = [
  { label: 'Shop All', href: '/shop', icon: ShoppingBag },
  { label: 'Dogs', href: '/dogs', icon: Dog },
  { label: 'Cats', href: '/cats', icon: Cat },
  { label: 'Birds', href: '/birds', icon: Bird },
  { label: 'Vet Diets', href: '/veterinary-diets', icon: HeartPulse },
  { label: 'Treats', href: '/treats', icon: Bone },
  { label: 'Grooming', href: '/grooming', icon: Scissors },
  { label: 'Healthcare', href: '/healthcare', icon: ShieldCheck },
  { label: 'Brands', href: '/brands', icon: Award },
  { label: 'Offers', href: '/offers', icon: Flame, highlight: true },
];

export function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { cartCount, wishlist, compareIds, session } = useStore();
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<any>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoSrc, setLogoSrc] = useState(LOGO_FULL_SRC);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setSuggestions(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch(`/api/v1/catalog/autocomplete?q=${encodeURIComponent(q)}`);
        setSuggestions(res);
      } catch {}
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSuggestions(null);
    router.push(`/shop?search=${encodeURIComponent(query.trim())}`);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200/80 no-print">
      {/* Top utility strip */}
      <div className="bg-brand-ink text-white text-[11px] sm:text-xs py-1.5 px-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <p className="truncate">
            Free Pan-India Shipping above ₹999 • Same-Day Hyderabad Dispatch before 2 PM IST
          </p>
          <div className="hidden md:flex items-center gap-4 shrink-0">
            <a href="tel:+917386090707" className="inline-flex items-center gap-1 hover:text-brand-orange transition">
              <PhoneCall className="w-3.5 h-3.5" /> +91 73860 90707
            </a>
            <Link href="/pos" className="inline-flex items-center gap-1 text-emerald-300 hover:text-white font-semibold">
              <Store className="w-3.5 h-3.5" /> Retail POS
            </Link>
            <Link href="/inventory" className="inline-flex items-center gap-1 text-amber-300 hover:text-white font-semibold">
              Inventory
            </Link>
            <Link href="/admin" className="inline-flex items-center gap-1 text-sky-300 hover:text-white font-semibold">
              <LayoutDashboard className="w-3.5 h-3.5" /> Admin CMS
            </Link>
          </div>
        </div>
      </div>

      {/* Main bar */}
      <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700"
            aria-label="Toggle menu"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <Link href="/" className="flex items-center shrink-0">
            <img
              src={logoSrc}
              onError={() => setLogoSrc(FALLBACK_LOGO)}
              alt="Dr. Venky's Pet Store"
              className="h-10 sm:h-12 w-auto object-contain rounded-lg"
            />
          </Link>
        </div>

        {/* Autocomplete Search */}
        <div className="relative flex-1 max-w-xl hidden md:block">
          <form onSubmit={handleSearch} className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Royal Canin, Farmina, cat litter, bird food, vet diets..."
              className="w-full pl-10 pr-24 py-2.5 rounded-full bg-slate-100/90 border border-slate-200 focus:bg-white focus:border-brand-green focus:outline-none text-sm"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 px-4 py-1.5 rounded-full bg-brand-green hover:bg-brand-green-dark text-white text-xs font-semibold transition"
            >
              Search
            </button>
          </form>

          {suggestions && (suggestions.products?.length > 0 || suggestions.brands?.length > 0) && (
            <div className="absolute left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-slate-200 p-3 z-50 max-h-96 overflow-y-auto">
              {suggestions.products?.map((p: any) => (
                <Link
                  key={p.id}
                  href={`/product/${p.slug}`}
                  onClick={() => setSuggestions(null)}
                  className="flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50 transition"
                >
                  <img
                    src={(Array.isArray(p.images) && p.images[0]) || FALLBACK_LOGO}
                    alt={p.name}
                    className="w-10 h-10 object-contain rounded-lg bg-slate-50"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">{p.name}</div>
                    <div className="text-xs text-slate-500">{p.brand_name}</div>
                  </div>
                  <div className="text-sm font-bold text-brand-green">{formatINR(p.sale_price ?? p.selling_price)}</div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          <Link href="/compare" className="hidden sm:inline-flex relative p-2.5 rounded-xl hover:bg-slate-100 text-slate-700" title="Compare">
            <Scale className="w-5 h-5" />
            {compareIds.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-brand-blue text-white text-[10px] font-bold grid place-items-center">
                {compareIds.length}
              </span>
            )}
          </Link>

          <Link href="/wishlist" className="relative p-2.5 rounded-xl hover:bg-slate-100 text-slate-700" title="Wishlist">
            <Heart className="w-5 h-5" />
            {wishlist.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold grid place-items-center">
                {wishlist.length}
              </span>
            )}
          </Link>

          <Link href="/account" className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl hover:bg-slate-100 text-slate-700 text-sm font-medium">
            <User className="w-4 h-4" />
            <span>{session ? session.user.fullName.split(' ')[0] : 'Account'}</span>
          </Link>

          <Link
            href="/cart"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-brand-orange hover:bg-brand-orange-dark text-white text-sm font-semibold shadow-sm transition"
          >
            <ShoppingCart className="w-4 h-4" />
            <span className="hidden sm:inline">Cart</span>
            <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-xs font-bold">{cartCount}</span>
          </Link>
        </div>
      </div>

      {/* Mobile & Tablet Native-App Search + Quick Swipe Pills */}
      <div className="md:hidden border-t border-slate-100 px-4 py-2.5 space-y-2 bg-white">
        <form onSubmit={handleSearch} className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Royal Canin, cat food, bird seeds..."
            className="w-full pl-10 pr-20 py-2.5 rounded-full bg-slate-100 border border-slate-200/80 text-sm focus:bg-white focus:border-[#0B6B44] focus:outline-none"
          />
          <button
            type="submit"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3.5 py-1.5 rounded-full bg-[#0B6B44] text-white text-xs font-bold"
          >
            Go
          </button>
        </form>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {NAV_LINKS.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 border ${
                  isActive
                    ? 'bg-[#0B6B44] text-white border-[#0B6B44]'
                    : item.highlight
                    ? 'bg-brand-orange text-white border-brand-orange'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Category nav bar (Desktop & Tablet Landscape) */}
      <nav className="hidden lg:block border-t border-slate-100 bg-slate-50/70">
        <div className="max-w-7xl mx-auto px-4 flex items-center justify-between gap-4 py-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {NAV_LINKS.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6B44]/40 ${
                    isActive
                      ? 'bg-[#0B6B44] text-white shadow-sm'
                      : item.highlight
                      ? 'bg-brand-orange text-white shadow-sm hover:bg-brand-orange-dark'
                      : 'text-slate-700 hover:bg-white hover:text-[#0B6B44] hover:shadow-sm'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>

          <div className="hidden xl:flex items-center gap-2 text-[11px] font-semibold text-[#0B6B44] bg-emerald-50 border border-emerald-200/70 px-3 py-1 rounded-full shrink-0">
            <Truck className="w-3.5 h-3.5" />
            <span>Free Delivery ₹999+</span>
          </div>
        </div>
      </nav>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3">
          <form onSubmit={handleSearch} className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search pet food, treats, vet diets..."
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-100 text-sm"
            />
          </form>
          <div className="grid grid-cols-2 gap-2">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="px-3 py-2 rounded-xl bg-slate-50 text-sm font-semibold text-slate-800"
              >
                {item.label}
              </Link>
            ))}
            <Link href="/pos" onClick={() => setMenuOpen(false)} className="px-3 py-2 rounded-xl bg-brand-green-soft text-sm font-semibold text-brand-green-dark">
              Retail POS
            </Link>
            <Link href="/admin" onClick={() => setMenuOpen(false)} className="px-3 py-2 rounded-xl bg-brand-blue-soft text-sm font-semibold text-brand-blue">
              Admin CMS
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
